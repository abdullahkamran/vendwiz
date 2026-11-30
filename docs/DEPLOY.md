# Deploying VendWiz

Production runs on one Oracle Cloud **Always Free** ARM server with Docker Compose
([docker-compose.yml](../docker-compose.yml)). The database is Neon and images are on Cloudflare R2, so
the server holds no data and can be rebuilt at any time.

Current setup:

| | |
|---|---|
| App | `https://vendwiz.11devs.com`, Oracle Cloud Always Free, region Singapore (`ap-singapore-1`) |
| Stores | `https://vendwiz.11devs.com/store/<slug>` (`VITE_STORE_URLS=path`) |
| HTTPS | Caddy with Let's Encrypt (`COMPOSE_PROFILES=caddy`) |
| DNS | Vercel (`11devs.com`, registered at GoDaddy): one `A` record for `vendwiz` |
| Database | Neon, `ap-southeast-1` (Singapore) |

The app and the database are both in Singapore on purpose: a storefront page runs several queries,
and each one pays the round trip between them.

## 1. Oracle account

1. Sign up at oracle.com/cloud/free. **Home region: Singapore.** It cannot be changed later, and
   Always Free resources only exist in the home region.
2. Billing & Cost Management → **Budgets** → create a budget of **$1** with an email alert at 100%.
3. Billing → **Upgrade to Pay As You Go**. Oracle reclaims idle Always Free servers on free
   accounts; upgraded accounts keep them, and usage within the Always Free limits still costs $0.

Charges start only past the Always Free limits: more than 4 ARM cores / 24 GB RAM in total, more
than 200 GB of disk (boot volumes count), more than 10 TB outbound a month, a shape not marked
"Always Free-eligible", or a paid service.

## 2. Server

Compute → Instances → **Create instance**:

- Image: **Canonical Ubuntu 24.04**
- Shape: Ampere → **VM.Standard.A1.Flex**, **4 OCPU, 24 GB**. Check it says "Always Free-eligible".
- SSH keys: **Generate a key pair** and download the private key. It cannot be downloaded again.
- Boot volume: **100 GB** (leaves 100 GB of the free 200 GB).
- "Out of capacity": retry later, or pick another availability domain.

Note the instance's **public IP**.

### Open ports 80 and 443

Caddy needs both: 80 for the Let's Encrypt check and the redirect to HTTPS, 443 for the site.

1. Instance → subnet → **Security List** → **Add Ingress Rules**, source `0.0.0.0/0`:
   - TCP, destination port `80`
   - TCP, destination port `443`
   - UDP, destination port `443` (HTTP/3, optional)
2. Oracle's Ubuntu image also has its own firewall. After logging in (next step):

   ```bash
   sudo iptables -I INPUT 6 -p tcp --dport 80 -m state --state NEW -j ACCEPT
   sudo iptables -I INPUT 6 -p tcp --dport 443 -m state --state NEW -j ACCEPT
   sudo iptables -I INPUT 6 -p udp --dport 443 -j ACCEPT
   sudo netfilter-persistent save
   ```

### Install Docker

From your PC:

```powershell
ssh -i C:\path\to\ssh-key.key ubuntu@<PUBLIC_IP>
```

On the server:

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
exit   # log in again so the docker group applies
```

### Get the code

The repository is private, so give the server a read-only deploy key:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/github -N ""
cat ~/.ssh/github.pub
```

GitHub → repository → Settings → **Deploy keys** → Add, paste the key, leave write access off. Then:

```bash
printf "Host github.com\n  IdentityFile ~/.ssh/github\n" >> ~/.ssh/config
mkdir -p ~/apps && cd ~/apps
git clone git@github.com:abdullahkamran/vendwiz.git
```

## 3. DNS (Vercel)

Vercel → **Domains → 11devs.com → DNS Records → Add**:

| Name | Type | Value | TTL |
|---|---|---|---|
| `vendwiz` | `A` | `<PUBLIC_IP>` | 60 |

`11devs.com` has a wildcard record (`*.11devs.com`) pointing at Vercel. The specific record above
takes precedence over it, so leave the wildcard alone. Check before starting Caddy:

```bash
nslookup vendwiz.11devs.com 1.1.1.1   # must show the Oracle IP
```

## 4. Production `.env`

Copy your `.env` up (it is never committed):

```powershell
scp -i C:\path\to\ssh-key.key .env ubuntu@<PUBLIC_IP>:~/apps/vendwiz/.env
```

Then edit it on the server (`nano ~/apps/vendwiz/.env`). Values that differ from local:

```bash
# Compiled into the build: must be right before `docker compose up --build`
PUBLIC_APP_URL=https://vendwiz.11devs.com
VITE_ROOT_DOMAIN=vendwiz.11devs.com
VITE_STORE_URLS=path

# Front door: Caddy on 80/443
COMPOSE_PROFILES=caddy
APP_HOST=vendwiz.11devs.com
# Real visitor IP from Caddy (used by reviews). Production only: set locally without a proxy,
# the app fails because the header is missing.
ADDRESS_HEADER=x-forwarded-for
XFF_DEPTH=1

# Images on R2, not the server disk
STORAGE_DRIVER=s3

# Daily database dumps: a PRIVATE R2 bucket, never the public media bucket.
# Empty = the backup container keeps restarting.
BACKUP_S3_BUCKET=<private bucket>
```

Keep `DATABASE_URL` (Neon pooled) and `DATABASE_URL_UNPOOLED` (Neon direct) as they are. Leave
`NODE_ENV` unset; the Dockerfile sets it.

## 5. Start

```bash
cd ~/apps/vendwiz
docker compose up -d --build   # first build takes a few minutes on ARM
docker compose ps              # migrate: exited (0); app: healthy; caddy, backup: running
docker compose logs -f caddy app
```

Caddy logs `certificate obtained successfully` once Let's Encrypt has issued the certificate. Then
open https://vendwiz.11devs.com and https://vendwiz.11devs.com/store/basictest.

## Updating

```bash
cd ~/apps/vendwiz && git pull && docker compose up -d --build
```

Migrations run automatically before the new app container starts; if one fails, the old container
keeps running.

## Later

- **Store subdomains** (`<store>.<domain>`): needs wildcard DNS and a wildcard certificate. Easiest on
  a dedicated domain with DNS on Cloudflare: set `COMPOSE_PROFILES=tunnel` with
  `CLOUDFLARE_TUNNEL_TOKEN` and `ADDRESS_HEADER=cf-connecting-ip`, add public hostnames for the
  domain and `*.<domain>` → `http://app:3000`, and remove `VITE_STORE_URLS`. All subdomain routing
  is still in the code.
- **Image CDN**: images load from the `pub-….r2.dev` URL, which Cloudflare rate-limits and does
  not support for production. A custom domain (e.g. `cdn.11devs.com`) needs that domain's DNS on
  Cloudflare. Changing `CDN_BUCKET_BASE_URL` is all it takes, because the database stores paths only.
- **More apps on this server**: only one container can own ports 80 and 443. When a second app
  arrives, move Caddy out of this compose file into a shared `~/apps/edge` project with one
  Caddyfile entry per hostname, joined to each app over a shared Docker network.
- **Limits to watch**: Neon's free compute hours run out first (the database is suspended until
  the next month, not billed). Then server CPU/RAM. Oracle's 10 TB egress is far away, since images
  are served by R2.
