<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let domainInput = $state(data.domain ?? '');
	let verificationInput = $state(data.googleSiteVerification ?? '');
	$effect(() => {
		verificationInput = data.googleSiteVerification ?? '';
	});
	const searchConsoleResult = $derived(form && 'action' in form && form.action === 'searchConsole' ? form : null);
	let busy = $state<string | null>(null);
	let copied = $state<string | null>(null);

	const verified = $derived(!!data.domain && !!data.verifiedAt);
	const checks = $derived(
		form && 'checks' in form && form.checks
			? (Object.entries(form.checks) as [string, { ok: boolean; addresses: string[]; error?: string }][])
			: []
	);

	function submitting(name: string) {
		return () => {
			busy = name;
			return async ({ update }: { update: (opts?: { reset?: boolean }) => Promise<void> }) => {
				await update({ reset: false });
				busy = null;
			};
		};
	}

	async function copy(text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = text;
			setTimeout(() => (copied = null), 1500);
		} catch {
			/* clipboard blocked: the value is on screen to copy by hand */
		}
	}

	const input =
		'w-full border border-[--color-border] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[--color-accent]';
	const card = 'border border-[--color-border] rounded-xl p-6 mb-6 bg-[--color-surface]';
</script>

{#if !data.serverIp}
	<section class={card}>
		<h2 class="text-lg font-semibold mb-2">Your Own Domain</h2>
		<p class="text-sm text-[--color-text-muted]">
			Custom domains aren't available on this server yet. Please contact support if you'd like to use your own
			domain.
		</p>
	</section>
{:else}
	<section class={card}>
		<h2 class="text-lg font-semibold mb-1">Your Own Domain</h2>
		<p class="text-sm text-[--color-text-muted] mb-4">
			Show your store at a domain you own, like <strong>mystore.com</strong>. Once it is connected, visitors to your
			current store address are sent to your domain, so search engines list your store there.
		</p>

		{#if data.domain}
			<div class="flex flex-wrap items-center gap-3 rounded-lg border border-[--color-border] px-4 py-3 mb-4">
				<span class="font-medium break-all">{data.domain}</span>
				{#if verified}
					<span class="text-xs font-semibold rounded-full px-2 py-0.5 bg-green-100 text-green-800">Connected</span>
					<a href="https://{data.domain}" target="_blank" rel="noopener" class="text-sm text-[--color-accent] underline">
						Open
					</a>
				{:else}
					<span class="text-xs font-semibold rounded-full px-2 py-0.5 bg-amber-100 text-amber-800">Waiting for DNS</span>
				{/if}
				<div class="ml-auto flex gap-2">
					{#if !verified}
						<form method="POST" action="?/verify" use:enhance={submitting('verify')}>
							<button class="btn btn-primary" disabled={busy !== null}>
								{busy === 'verify' ? 'Checking…' : 'Check again'}
							</button>
						</form>
					{/if}
					<form method="POST" action="?/remove" use:enhance={submitting('remove')}>
						<button class="btn btn-secondary" disabled={busy !== null}>
							{busy === 'remove' ? 'Removing…' : 'Remove'}
						</button>
					</form>
				</div>
			</div>
			{#if verified}
				<p class="text-sm text-[--color-text-muted] mb-4">
					Your store is live at <strong>{data.domain}</strong>. The first visit can take up to a minute while the
					secure (https) certificate is set up.
				</p>
			{/if}
		{/if}

		<form method="POST" action="?/save" use:enhance={submitting('save')}>
			<label class="block text-sm font-semibold text-[--color-text] mb-1" for="domain">
				{data.domain ? 'Change domain' : 'Domain'}
			</label>
			<div class="flex flex-col sm:flex-row gap-2">
				<input
					id="domain"
					name="domain"
					type="text"
					autocomplete="off"
					autocapitalize="off"
					spellcheck="false"
					bind:value={domainInput}
					class={input}
					placeholder="mystore.com"
				/>
				<button class="btn btn-primary shrink-0" disabled={busy !== null || !domainInput.trim()}>
					{busy === 'save' ? 'Saving…' : 'Save and check'}
				</button>
			</div>
			<p class="text-xs text-[--color-text-muted] mt-1">Without https:// or www, e.g. mystore.com</p>
		</form>

		{#if form && 'error' in form && form.error && !searchConsoleResult}
			<p class="text-sm text-red-600 mt-3">{form.error}</p>
		{/if}
		{#if form && 'removed' in form && form.removed}
			<p class="text-sm text-green-600 mt-3">Domain removed. Your store is still available at its usual address.</p>
		{/if}

		{#if checks.length}
			<div class="mt-4 rounded-lg border border-[--color-border] divide-y divide-[--color-border] text-sm">
				{#each checks as [host, check]}
					<div class="flex flex-wrap items-center gap-2 px-4 py-2">
						<span class={check.ok ? 'text-green-700' : 'text-amber-700'}>{check.ok ? '✓' : '•'}</span>
						<span class="font-medium break-all">{host}</span>
						<span class="text-[--color-text-muted]">
							{#if check.ok}
								points to this server
							{:else if check.error}
								{check.error}
							{:else}
								points to {check.addresses.join(', ')}, not {data.serverIp}
							{/if}
						</span>
					</div>
				{/each}
			</div>
			{#if form && 'verified' in form && !form.verified}
				<p class="text-sm text-[--color-text-muted] mt-2">
					Saved. Add the DNS records below, then press <strong>Check again</strong>. DNS changes usually show up within
					minutes but can take a few hours.
				</p>
			{/if}
		{/if}
	</section>

	<section class={card}>
		<h2 class="text-lg font-semibold mb-1">How To Connect Your Domain</h2>
		<p class="text-sm text-[--color-text-muted] mb-4">
			Do this where you bought your domain (GoDaddy, Namecheap, Hostinger, Cloudflare and others). You only need to do
			it once.
		</p>

		<ol class="list-decimal pl-5 space-y-2 text-sm mb-5">
			<li><strong>Save your domain above first</strong>, then change its DNS. This reserves it for your store.</li>
			<li>Open your domain's <strong>DNS settings</strong> (sometimes called "DNS Management" or "Manage DNS").</li>
			<li>Add or edit these two records:</li>
		</ol>

		<div class="overflow-x-auto mb-3">
			<table class="w-full text-sm border border-[--color-border] rounded-lg">
				<thead class="bg-[--color-bg] text-left">
					<tr>
						<th class="px-3 py-2 font-semibold">Type</th>
						<th class="px-3 py-2 font-semibold">Name / Host</th>
						<th class="px-3 py-2 font-semibold">Value / Points to</th>
						<th class="px-3 py-2 font-semibold">TTL</th>
					</tr>
				</thead>
				<tbody>
					{#each ['@', 'www'] as name}
						<tr class="border-t border-[--color-border]">
							<td class="px-3 py-2 font-mono">A</td>
							<td class="px-3 py-2 font-mono">{name}</td>
							<td class="px-3 py-2">
								<span class="font-mono">{data.serverIp}</span>
								<button
									type="button"
									class="ml-2 text-xs text-[--color-accent] underline"
									onclick={() => copy(data.serverIp!)}
								>
									{copied === data.serverIp ? 'Copied' : 'Copy'}
								</button>
							</td>
							<td class="px-3 py-2 text-[--color-text-muted]">Default (or 1 hour)</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<ul class="list-disc pl-5 space-y-1 text-sm text-[--color-text-muted] mb-6">
			<li><strong>@</strong> means the domain itself (mystore.com). Some providers want the Name left blank instead.</li>
			<li>
				<strong>Delete any other A records</strong> for @ or www that point somewhere else (for example a "Parked" or
				"Website builder" record), and any <strong>AAAA</strong> records for them. Otherwise some visitors will land on
				the old page.
			</li>
			<li>If <strong>www</strong> already exists as a CNAME pointing to @ (or to your domain), you can leave it as it is instead of adding the second A record.</li>
			<li>Using a subdomain such as shop.mystore.com? Add one A record with Name <strong>shop</strong>, and save <strong>shop.mystore.com</strong> above.</li>
			<li>Your domain's email (MX records) is not affected. Don't change those.</li>
		</ul>

		<details class="mb-3 rounded-lg border border-[--color-border] px-4 py-3">
			<summary class="cursor-pointer font-semibold text-sm">GoDaddy, step by step</summary>
			<ol class="list-decimal pl-5 space-y-1 text-sm mt-3">
				<li>Sign in at godaddy.com and open <strong>My Products</strong>.</li>
				<li>Next to your domain, choose <strong>DNS</strong> (or <strong>Manage DNS</strong>).</li>
				<li>
					Find the record with Type <strong>A</strong> and Name <strong>@</strong> (it often says "Parked"). Click the
					pencil icon, set <strong>Value</strong> to <span class="font-mono">{data.serverIp}</span> and save. If there
					is none, click <strong>Add New Record</strong>, choose Type A, Name @, Value
					<span class="font-mono">{data.serverIp}</span>.
				</li>
				<li>
					GoDaddy usually already has <strong>www</strong> as a CNAME pointing to <strong>@</strong>. Leave it. If
					there is no www record, add Type A, Name www, Value <span class="font-mono">{data.serverIp}</span>.
				</li>
				<li>Delete any other A or AAAA records for @, then come back here and press <strong>Check again</strong>.</li>
				<li>
					If GoDaddy shows <strong>Forwarding</strong> set up for the domain, remove it, as forwarding overrides these
					records.
				</li>
			</ol>
		</details>

		<details class="mb-3 rounded-lg border border-[--color-border] px-4 py-3">
			<summary class="cursor-pointer font-semibold text-sm">Namecheap</summary>
			<ol class="list-decimal pl-5 space-y-1 text-sm mt-3">
				<li>Go to <strong>Domain List</strong> → <strong>Manage</strong> → <strong>Advanced DNS</strong>.</li>
				<li>
					Under Host Records, add <strong>A Record</strong>, Host <strong>@</strong>, Value
					<span class="font-mono">{data.serverIp}</span>, and another with Host <strong>www</strong>.
				</li>
				<li>Delete the default "URL Redirect Record" and "CNAME Record" for www / @ if they are there.</li>
			</ol>
		</details>

		<details class="mb-3 rounded-lg border border-[--color-border] px-4 py-3">
			<summary class="cursor-pointer font-semibold text-sm">Cloudflare</summary>
			<ol class="list-decimal pl-5 space-y-1 text-sm mt-3">
				<li>Open your domain → <strong>DNS</strong> → <strong>Records</strong>.</li>
				<li>
					Add the two A records above and set <strong>Proxy status to "DNS only"</strong> (grey cloud). With the orange
					cloud on, the check here fails and the secure certificate can't be issued.
				</li>
			</ol>
		</details>

		<details class="rounded-lg border border-[--color-border] px-4 py-3">
			<summary class="cursor-pointer font-semibold text-sm">Any other provider</summary>
			<p class="text-sm mt-3">
				Look for "DNS", "DNS Zone" or "Name servers & DNS records" in your domain settings, then add the two A records
				from the table. If you can't find it, send your provider this message: <em>"Please point the A records for @
				and www to {data.serverIp}."</em>
			</p>
		</details>
	</section>
{/if}

<section class={card}>
	<h2 class="text-lg font-semibold mb-1">Google Search Console</h2>
	<p class="text-sm text-[--color-text-muted] mb-4">
		Search Console shows how your store appears in Google and lets you send Google your sitemap. To connect it:
	</p>
	<ol class="list-decimal pl-5 space-y-1 text-sm mb-4">
		<li>
			Open <a href="https://search.google.com/search-console" target="_blank" rel="noopener" class="text-[--color-accent] underline"
				>Search Console</a
			>, add a property and choose <strong>URL prefix</strong>. Enter your store's address{#if verified}
				(<strong>https://{data.domain}</strong>){/if}.
		</li>
		<li>Under "Other verification methods", pick <strong>HTML tag</strong> and copy the tag.</li>
		<li>Paste it below, save, then press <strong>Verify</strong> in Search Console.</li>
		<li>
			In Search Console, open <strong>Sitemaps</strong> and submit <strong>sitemap.xml</strong>.
		</li>
	</ol>
	<form method="POST" action="?/searchConsole" use:enhance={submitting('searchConsole')} class="flex flex-col sm:flex-row gap-2">
		<input
			name="googleSiteVerification"
			bind:value={verificationInput}
			class={input}
			placeholder={'<meta name="google-site-verification" content="…" />'}
			autocomplete="off"
			spellcheck="false"
		/>
		<button class="btn btn-primary shrink-0" disabled={busy !== null}>
			{busy === 'searchConsole' ? 'Saving…' : 'Save'}
		</button>
	</form>
	{#if searchConsoleResult && 'error' in searchConsoleResult && searchConsoleResult.error}
		<p class="text-sm text-red-600 mt-2">{searchConsoleResult.error}</p>
	{:else if searchConsoleResult && 'saved' in searchConsoleResult}
		<p class="text-sm text-green-700 mt-2">
			{data.googleSiteVerification ? 'Saved. Now press Verify in Search Console.' : 'Removed.'}
		</p>
	{/if}
</section>
