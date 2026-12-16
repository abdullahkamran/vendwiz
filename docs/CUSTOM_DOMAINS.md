# Custom domains

A merchant can serve their storefront at a domain they own (`mystore.com`). Once it is verified it
becomes the store's only public address, so search engines index the store in one place:

- the other spelling (`www.mystore.com` ⇄ `mystore.com`) and the `<slug>.<root domain>` subdomain
  answer page GETs with a **301 to the domain exactly as saved** (`canonicalRedirect()` in
  `src/lib/customDomain.ts`). API calls, `/_app`, `/.well-known`, the manifest/PWA files and
  `/uploads` are not redirected, and `*.localhost` dev subdomains never are;
- every canonical, `og:url`, JSON-LD link, `sitemap.xml` and `robots.txt` names the custom domain
  (`canonicalUrl()` / `canonicalBase()` in `src/lib/seo.ts`);
- `/store/<slug>` is a testing address: it keeps working, is never redirected, and every response
  carries `X-Robots-Tag: noindex`.

Links the app generates (order emails, the admin's store link, the Android app check) use the
custom domain once it is verified. An Android app built against the subdomain before the domain
was added will open the domain outside its own origin: rebuild it for the domain.

## How it works

1. **Merchant**: Admin → Settings → Domain, enters `mystore.com` and presses *Save and check*.
2. **Merchant**: at their registrar (GoDaddy, Namecheap, …), points A records for `@` and `www` at
   the server's IP (shown on that page, from `SERVER_PUBLIC_IP`). No Cloudflare needed.
3. **App**: *Save and check* / *Check again* looks up the domain on public DNS (1.1.1.1, 8.8.8.8).
   When it resolves to `SERVER_PUBLIC_IP`, the store's `custom_domain_verified_at` is set.
4. **Visitor** opens `https://mystore.com`. Caddy has no certificate yet, so it asks the app
   (`GET /api/domain-check?domain=mystore.com`). The app answers 200 for a verified store domain,
   Caddy gets a Let's Encrypt certificate (a few seconds, once), and proxies the request.
5. **App**: `subdomainHook` (`src/hooks.server.ts`) sees a host the platform doesn't own,
   looks it up with `getStoreByDomain()` and serves that store. `www.` and the bare domain both
   match the one saved domain.

Code: `src/lib/customDomain.ts` (parsing, platform-host check), `src/lib/server/customDomain.ts`
(DNS check, `SERVER_PUBLIC_IP`), `src/lib/server/stores.ts` (cached lookup),
`src/routes/(app)/admin/settings/domain/`, `src/routes/api/domain-check/`.

## Server setup (once)

1. Make sure the server's IP is static. On DigitalOcean a droplet keeps its IP until it is
   destroyed; a **Reserved IP** can be moved to a new droplet, so prefer that. Every merchant's DNS
   points at this IP: if it changes, every custom domain breaks until each merchant edits DNS.
2. Add to `.env.prod` and redeploy (read at runtime, not baked into the build):
   ```
   SERVER_PUBLIC_IP=<the server's public IPv4>
   ```
3. In the main `/etc/caddy/Caddyfile`, add the global option (it must be the first block):
   ```
   {
   	on_demand_tls {
   		ask http://127.0.0.1:5000/api/domain-check
   	}
   }
   ```
4. Copy the updated `deploy/caddy/vendwiz.caddy` (it now has a catch-all `https://` block) to
   `/etc/caddy/sites/` and run `sudo systemctl reload caddy`.
5. Run the migration (`drizzle/0024_custom_domains.sql`), which `pnpm deploy:server` does.

## Risks and limits

### Domain claim squatting (accepted for now)

Ownership is proven only by DNS pointing at our IP, not by a per-store secret. So if merchant B
points `mystore.com` at the server **before** saving it in their admin, any other merchant who
types `mystore.com` first gets it: the DNS check passes for them too, and the unique constraint
then blocks B.

Today this is mitigated by:
- the admin page telling merchants to save the domain **before** changing DNS, which leaves no
  window for anyone else;
- domains being unique across stores (with and without `www.`), so a claim can't be duplicated,
  only taken first;
- support being able to release a domain: set `custom_domain` and `custom_domain_verified_at` to
  NULL on the wrong store, then the owner saves it on theirs.

**Proper fix, when needed**: a TXT ownership token. On save, generate a random token per store and
ask the merchant to add `TXT _vendwiz.mystore.com = <token>`; verify only when both the A record
and the TXT record match. Only the real domain owner can add that record.

### Other notes

- **Abuse of certificate issuance**: handled by the `ask` endpoint. Hostnames that aren't verified
  store domains get no certificate, so random names pointed (or sent) at the server can't use up
  Let's Encrypt limits. Let's Encrypt's limits are per registered domain, so merchants don't share
  a quota.
- **Verification is one-time.** If a merchant later points their domain elsewhere, the store row
  stays verified; it simply gets no traffic. A failed re-check never un-verifies a domain (so a DNS
  hiccup can't take a live store offline); *Remove* is how it's switched off. If a domain expires
  and someone else buys it and points it at us, they would see the old store until it's removed.
- **Cloudflare proxy (orange cloud)** makes the domain resolve to Cloudflare's IPs, so the check
  fails. Merchants on Cloudflare must use "DNS only".
- **IPv6**: only A records are checked and published. A merchant's stray AAAA record sends some
  visitors elsewhere; the instructions tell them to delete it.
- **Single server**: lookups are cached in-process (`storeCache.ts`), like subdomains. With
  several app instances, cache invalidation would need broadcasting.
- **Shopper accounts**: the storefront has no shopper login, so there are no cross-domain cookie
  issues. The admin stays on the main domain.
