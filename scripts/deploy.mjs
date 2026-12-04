// Deploys to the server from this machine, without Docker:  pnpm deploy:server
//
// Settings live in two gitignored files:
//   .env.local   development (pnpm dev, db:migrate, db:seed, drizzle-kit)
//   .env.prod    production: the app's settings on the server, plus DEPLOY_HOST for this script
//
//   1. builds here with .env.prod (PUBLIC_APP_URL, VITE_* are baked into the build)
//   2. uploads the build, what the server needs to install and migrate (a few MB), and .env.prod
//   3. on the server: unpacks into ~/apps/vendwiz/releases/<id> with .env.prod as its .env,
//      installs production dependencies, runs migrations, points ~/apps/vendwiz/current at the
//      new release and (re)starts it with pm2 (deploy/ecosystem.config.cjs, `node build` on PORT).
//      If the app does not answer afterwards, it switches back to the previous release (and its
//      settings).
//
// Nothing changes on the server until install and migrations have succeeded, and the old release
// keeps serving until the switch. Keeps the 3 newest releases.
//
// Settings, from the environment or .env.prod:
//   DEPLOY_HOST      user@server, e.g. deploy@203.0.113.10   (required)
//   DEPLOY_SSH_KEY   private key file, if not your default ~/.ssh key
//   DEPLOY_SSH_PORT  SSH port of the server, if not 22
//   DEPLOY_PORT      port to health-check after the restart (default: PORT in .env.prod, else 3000)
//
// Flags: --skip-build  upload the existing build/ as it is
//        --dry-run     build and pack only (keeps .deploy/<release>.tgz), nothing is uploaded
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { parseEnv } from 'node:util';
import path from 'node:path';

const APP = 'vendwiz';
const PROD_ENV = '.env.prod';
const SHIP = [
	'build',
	'package.json',
	'pnpm-lock.yaml',
	'pnpm-workspace.yaml',
	'.npmrc',
	'drizzle',
	'scripts/migrate.mjs',
	'deploy/ecosystem.config.cjs'
];
// Baked into the build, so they must come from .env.prod
const BUILD_REQUIRED = ['PUBLIC_APP_URL', 'VITE_ROOT_DOMAIN'];

const fail = (msg) => {
	console.error(`\n✗ ${msg}`);
	process.exit(1);
};
const step = (msg) => console.log(`\n▸ ${msg}`);
const readEnvFile = (file) => (existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {});

if (!existsSync(PROD_ENV)) fail(`${PROD_ENV} is missing: create it with the production settings (see .env.example).`);
const prod = readEnvFile(PROD_ENV);
const setting = (name, fallback) => process.env[name] || prod[name] || fallback;
const host = setting('DEPLOY_HOST');
const key = setting('DEPLOY_SSH_KEY');
const port = setting('DEPLOY_PORT') || prod.PORT || '3000';
const dryRun = process.argv.includes('--dry-run');
const skipBuild = process.argv.includes('--skip-build');
if (!host && !dryRun) fail(`Set DEPLOY_HOST (e.g. deploy@203.0.113.10) in ${PROD_ENV}.`);
const sshPort = setting('DEPLOY_SSH_PORT');
const keyArgs = key ? ['-i', key] : [];
// ssh takes the port as -p, scp as -P
const sshArgs = [...keyArgs, ...(sshPort ? ['-p', sshPort] : [])];
const scpArgs = [...keyArgs, ...(sshPort ? ['-P', sshPort] : [])];

const run = (cmd, args, opts = {}) => {
	const r = spawnSync(cmd, args, { stdio: 'inherit', ...opts });
	if (r.error) fail(`${cmd}: ${r.error.message}`);
	if (r.status !== 0) fail(`${cmd} exited with ${r.status}`);
};

// Windows' own OpenSSH: it uses the Windows ssh-agent, where the server key is unlocked. Git
// Bash's ssh comes first on PATH there and can't reach that agent, so it fails with
// "Permission denied (publickey)" even though the server accepts the key.
const winSsh = (exe) => {
	const p = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'OpenSSH', exe);
	return existsSync(p) ? p : exe;
};
const ssh = process.platform === 'win32' ? winSsh('ssh.exe') : 'ssh';
const scp = process.platform === 'win32' ? winSsh('scp.exe') : 'scp';

// Check the connection before spending time on a build. BatchMode: never stop to ask for a
// passphrase or password, so a key that isn't loaded fails here, at once.
if (!dryRun) {
	step(`Checking SSH access to ${host}`);
	const r = spawnSync(ssh, [...sshArgs, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', host, 'true'], {
		stdio: ['ignore', 'ignore', 'pipe'],
		encoding: 'utf8'
	});
	if (r.error) fail(`${ssh}: ${r.error.message}`);
	if (r.status !== 0)
		fail(
			`Cannot log in to ${host} over SSH:\n  ${(r.stderr || '').trim().split('\n').pop()}\n` +
				`  Is the server's key loaded in ssh-agent (ssh-add -l)? A key with a passphrase must be added there first.`
		);
}

// Warn about code that would go live without being committed
try {
	const dirty = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim();
	if (dirty) console.warn(`⚠ Deploying with ${dirty.split('\n').length} uncommitted change(s) in the working tree.`);
} catch {
	/* not a git checkout */
}

if (!skipBuild) {
	const missing = BUILD_REQUIRED.filter((k) => !prod[k]);
	if (missing.length) fail(`${PROD_ENV} must set ${missing.join(', ')}.`);
	// Vite also reads .env.local during a build. Values in the environment win over it, so every
	// build-time key in .env.prod overrides the development one, but a VITE_/PUBLIC_ key that only
	// .env.local has would leak its development value into the production build.
	const leaks = Object.keys(readEnvFile('.env.local')).filter(
		(k) => /^(VITE_|PUBLIC_)/.test(k) && !(k in prod)
	);
	if (leaks.length) fail(`Add ${leaks.join(', ')} to ${PROD_ENV} (set in .env.local, would be baked into the build).`);

	step(`Building with ${PROD_ENV} (${BUILD_REQUIRED.map((k) => `${k}=${prod[k]}`).join(' ')})`);
	run('pnpm', ['build'], { env: { ...process.env, ...prod }, shell: process.platform === 'win32' });
}
for (const f of SHIP) if (!existsSync(f)) fail(`${f} is missing`);

const release = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
const archiveName = `${APP}-${release}.tgz`;
const archive = path.join('.deploy', archiveName); // relative: GNU tar reads "C:" as a host
mkdirSync('.deploy', { recursive: true });
step(`Packing release ${release}`);
// Windows' own bsdtar (Git's GNU tar mishandles Windows paths)
const tar = process.platform === 'win32' ? 'C:\\Windows\\System32\\tar.exe' : 'tar';
run(tar, ['-czf', archive, ...SHIP]);
if (dryRun) {
	console.log(`\n✓ Dry run: ${archive} is what would be uploaded, with ${PROD_ENV}.`);
	process.exit(0);
}

// Uploads go to a folder only the deploy user can read, since .env.prod holds secrets
const incoming = `apps/${APP}/incoming`;
step(`Uploading to ${host}`);
run(ssh, [...sshArgs, host, `mkdir -p apps/${APP} && mkdir -p -m 700 ${incoming}`]);
run(scp, [...scpArgs, '-q', archive, PROD_ENV, `${host}:${incoming}/`]);
rmSync(archive);

// Runs on the server (bash). Sent over stdin so Windows line endings in a checked-out file
// can never break it.
const remote = String.raw`
set -euo pipefail
APP="$1"; RELEASE="$2"; ARCHIVE_NAME="$3"; PORT="$4"
BASE="$HOME/apps/$APP"; DIR="$BASE/releases/$RELEASE"; IN="$BASE/incoming"

mkdir -p "$DIR"
# bsdtar archives from Windows carry extra headers GNU tar would warn about
tar --warning=no-unknown-keyword -xzf "$IN/$ARCHIVE_NAME" -C "$DIR"
rm -f "$IN/$ARCHIVE_NAME"
# Each release keeps its own settings, so switching back also restores the old ones.
# tr: a .env.prod saved on Windows may have CRLF line endings.
tr -d '\r' < "$IN/.env.prod" > "$DIR/.env"
chmod 600 "$DIR/.env"
rm -f "$IN/.env.prod"
cd "$DIR"

echo "· installing production dependencies"
pnpm install --prod --frozen-lockfile --reporter=silent

echo "· running migrations"
node scripts/migrate.mjs

PREV="$(readlink "$BASE/current" 2>/dev/null || true)"
ln -sfn "$DIR" "$BASE/current"

# Start the release with pm2. Deleting first makes pm2 take the new release's folder, script and
# settings; pm2 restart would keep the old ones.
start() {
  pm2 delete "$APP" >/dev/null 2>&1 || true
  pm2 start "$1/deploy/ecosystem.config.cjs" >/dev/null
  pm2 save >/dev/null
}
start "$DIR"

healthy() {
  for _ in $(seq 1 30); do
    code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/" || true)"
    if [ "$code" -ge 200 ] 2>/dev/null && [ "$code" -lt 500 ]; then return 0; fi
    sleep 1
  done
  return 1
}

if healthy; then
  echo "· app is up (HTTP $code)"
else
  echo "✗ app did not answer on port $PORT; recent logs:"
  pm2 logs "$APP" --lines 30 --nostream || true
  if [ -n "$PREV" ] && [ -d "$PREV" ]; then
    echo "· switching back to $(basename "$PREV")"
    ln -sfn "$PREV" "$BASE/current"
    start "$PREV"
  fi
  exit 1
fi

# keep the 3 newest releases
ls -1dt "$BASE"/releases/*/ | tail -n +4 | xargs -r rm -rf
`;

step('Installing, migrating and starting with pm2 on the server');
run(ssh, [...sshArgs, host, 'bash', '-s', '--', APP, release, archiveName, port], {
	input: remote,
	stdio: ['pipe', 'inherit', 'inherit']
});

console.log(`\n✓ Deployed release ${release}`);
