// pm2 process for the app on the server. `pnpm deploy:server` starts each release with
//   pm2 start <release>/deploy/ecosystem.config.cjs && pm2 save
// and the boot service from `pm2 startup` brings it back after a reboot (see docs/DEPLOY.md).
const path = require('node:path');

// Node resolves the symlink, so this is the release folder (…/releases/<id>), not …/current
const dir = path.resolve(__dirname, '..');

module.exports = {
	apps: [
		{
			name: 'vendwiz',
			cwd: dir,
			script: path.join(dir, 'build/index.js'),
			// PORT (5000 in production) and the app's other settings come from the release's .env.
			// The env below wins over the same names in .env (node --env-file never overrides).
			node_args: `--env-file=${path.join(dir, '.env')}`,
			exec_mode: 'fork',
			instances: 1,
			env: {
				NODE_ENV: 'production',
				// Only Caddy on this machine talks to the app
				HOST: '127.0.0.1',
				// The app allows images up to 10 MB; adapter-node's default body limit is 512K
				BODY_SIZE_LIMIT: '15M',
				// Caddy sets these; the app needs them for https URLs and the visitor's IP (reviews)
				PROTOCOL_HEADER: 'x-forwarded-proto',
				ADDRESS_HEADER: 'x-forwarded-for',
				XFF_DEPTH: '1'
			},
			autorestart: true,
			restart_delay: 3000,
			max_memory_restart: '1G',
			time: true
		}
	]
};
