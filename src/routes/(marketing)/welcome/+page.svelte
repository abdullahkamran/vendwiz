<script lang="ts">
	import type { PageData } from './$types';
	import BrowserFrame from '$lib/components/landing/BrowserFrame.svelte';
	import MockStorefront from '$lib/components/landing/MockStorefront.svelte';
	import MockDashboard from '$lib/components/landing/MockDashboard.svelte';
	import MockPhone from '$lib/components/landing/MockPhone.svelte';
	import MockProductEditor from '$lib/components/landing/MockProductEditor.svelte';
	import MockThemes from '$lib/components/landing/MockThemes.svelte';

	// Served at "/" on the main domain (see reroute in src/hooks.ts)
	let { data }: { data: PageData } = $props();
	let signedIn = $derived(!!data.user);

	const steps = [
		{ time: '30 sec', title: 'Create an account', body: 'Sign up with your email or Google. No credit card, no forms to fax.' },
		{ time: '30 sec', title: 'Claim your link', body: 'Pick your address, like yourstore.vendwiz.com. It’s live the moment you choose it.' },
		{ time: '1 min', title: 'Name it & pick a look', body: 'Add your store name and logo, then choose a theme. Your storefront is already built.' },
		{ time: '3 min', title: 'Add products & share', body: 'Upload photos, set a price, hit publish. Share the link on WhatsApp and Instagram.' }
	];

	const features = [
		{ icon: 'M3 5a2 2 0 0 1 2-2h3.28a1 1 0 0 1 .95.68l1.5 4.49a1 1 0 0 1-.5 1.21l-2.26 1.13a11 11 0 0 0 5.52 5.52l1.13-2.26a1 1 0 0 1 1.21-.5l4.49 1.5a1 1 0 0 1 .68.95V19a2 2 0 0 1-2 2h-1C9.72 21 3 14.28 3 6z', title: 'WhatsApp order confirmations', body: 'Every order sends the customer a WhatsApp confirmation, so you can close the sale in the chat they already use.' },
		{ icon: 'M17 9V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2m2 4h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2zm7-5a2 2 0 1 1-4 0 2 2 0 0 1 4 0z', title: 'No payment gateway needed', body: 'Customers place orders without paying online. You arrange cash on delivery or bank transfer directly.' },
		{ icon: 'M12 18h.01M8 21h8a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2z', title: 'Installs like an app', body: 'Your store is a fast mobile web app. Shoppers can add it to their home screen in one tap.' },
		{ icon: 'M7 7h.01M7 3h5c.51 0 1.02.2 1.41.59l7 7a2 2 0 0 1 0 2.82l-7 7a2 2 0 0 1-2.82 0l-7-7A2 2 0 0 1 3 12V7a4 4 0 0 1 4-4z', title: 'Discount codes', body: 'Create codes like EID20 with a fixed or percentage discount, and an announcement bar to promote them.' },
		{ icon: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4', title: 'Variants & stock tracking', body: 'Sizes, colours, and stock counts. Items sell out automatically, and you get warned when stock runs low.' },
		{ icon: 'M15 10l4.55-2.28A1 1 0 0 1 21 8.62v6.76a1 1 0 0 1-1.45.9L15 14M5 18h8a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2z', title: 'Shoppable reels', body: 'Show products in short videos that customers can swipe through and buy from.' },
		{ icon: 'M9 19v-6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2zm0 0V9a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v10m-6 0a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2m0 0V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z', title: 'Sales analytics', body: 'See orders, revenue, and your best sellers at a glance, for any date range.' },
		{ icon: 'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9l2 2 4-4', title: 'Order tracking for customers', body: 'Shoppers check their order status themselves, without making an account or messaging you.' }
	];

	const faqs = [
		{ q: 'Do I need technical skills?', a: 'No. If you can post on Instagram, you can run a VendWiz store. There is no code, hosting, or design work involved.' },
		{ q: 'How do customers pay?', a: 'VendWiz takes orders, not payments. Customers check out with their name, phone, and address, and you arrange payment directly: cash on delivery, bank transfer, or whatever you already use.' },
		{ q: 'Can I use my own logo and colours?', a: 'Yes. Upload your logo and favicon, pick one of the built-in themes, and set your own brand colours.' },
		{ q: 'What will my store’s address be?', a: 'You choose a free address on vendwiz.com, like yourstore.vendwiz.com, during sign-up.' },
		{ q: 'Does it work on phones?', a: 'It’s built for phones first. Your storefront loads fast on mobile data, and customers can install it like an app.' }
	];

	// Shared class strings (Tailwind only: no scoped <style>, matching the rest of the app)
	const btnPrimary = 'inline-flex items-center justify-center rounded-[0.6rem] bg-[#1a1a2e] px-4 py-2 text-sm font-semibold text-white transition hover:-translate-y-px hover:bg-[#e94560]';
	const btnPrimaryLg = 'inline-flex items-center justify-center rounded-xl bg-[#1a1a2e] px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-[#1a1a2e]/20 transition hover:-translate-y-px hover:bg-[#e94560]';
	const btnGhostLg = 'inline-flex items-center justify-center rounded-xl border border-black/10 bg-white px-6 py-3.5 text-base font-semibold transition hover:bg-gray-50';
	const btnLightLg = 'inline-flex items-center rounded-xl bg-white px-6 py-3.5 text-base font-bold text-[#1a1a2e] transition hover:-translate-y-px';
	const eyebrow = 'text-[0.8rem] font-bold uppercase tracking-[0.08em] text-[#e94560]';
	const eyebrowDark = 'text-[0.8rem] font-bold uppercase tracking-[0.08em] text-[#ff8fa3]';
	const sectionTitle = 'mt-3 text-[clamp(1.9rem,3.5vw,2.75rem)] leading-[1.1] font-extrabold tracking-[-0.025em]';
	const check = 'inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-[#e94560]/20 text-[0.7rem] text-[#ff8fa3]';
	const heroGlow = 'background: radial-gradient(40rem 22rem at 50% -4rem, rgb(233 69 96 / 0.13), transparent 70%), radial-gradient(30rem 20rem at 85% 30%, rgb(124 58 237 / 0.07), transparent 70%), radial-gradient(30rem 20rem at 15% 40%, rgb(13 110 253 / 0.06), transparent 70%);';
	const ctaBg = 'background: radial-gradient(30rem 18rem at 100% 0%, rgb(233 69 96 / 0.55), transparent 70%), radial-gradient(25rem 18rem at 0% 100%, rgb(124 58 237 / 0.35), transparent 70%), #1a1a2e;';
</script>

<svelte:head>
	<title>VendWiz — Create your online store in 5 minutes</title>
	<meta name="description" content="Launch a beautiful online store in 5 minutes. No code, no payment gateway. Take orders, confirm on WhatsApp, and grow your business with VendWiz." />
	<meta property="og:title" content="VendWiz — Create your online store in 5 minutes" />
	<meta property="og:description" content="Launch a beautiful online store in 5 minutes. No code, no payment gateway, orders confirmed on WhatsApp." />
	<meta property="og:type" content="website" />
</svelte:head>

<div class="bg-white text-[#1a1a2e] scroll-smooth">
	<!-- ── Nav ─────────────────────────────────────────────────────────── -->
	<header class="sticky top-0 z-40 border-b border-black/5 bg-white/80 backdrop-blur-md">
		<nav class="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
			<a href="/" class="flex items-center gap-2 text-lg font-extrabold tracking-tight">
				<img src="/vendwiz-logo.svg" alt="" class="size-7" />VendWiz
			</a>
			<div class="hidden items-center gap-7 text-sm text-gray-600 md:flex">
				<a href="#how" class="hover:text-[#1a1a2e]">How it works</a>
				<a href="#features" class="hover:text-[#1a1a2e]">Features</a>
				<a href="#faq" class="hover:text-[#1a1a2e]">FAQ</a>
			</div>
			<div class="flex items-center gap-2">
				{#if signedIn}
					<a href="/admin" class={btnPrimary}>Go to dashboard</a>
				{:else}
					<a href="/login" class="rounded-lg px-3.5 py-2 text-sm font-semibold hover:bg-gray-100">Log in</a>
					<a href="/register" class={btnPrimary}>Create your store</a>
				{/if}
			</div>
		</nav>
	</header>

	<!-- ── Hero ────────────────────────────────────────────────────────── -->
	<section class="relative overflow-hidden">
		<div class="pointer-events-none absolute inset-0" style={heroGlow} aria-hidden="true"></div>
		<div class="relative mx-auto max-w-6xl px-5 pt-16 pb-10 text-center md:pt-24">
			<span class="inline-flex items-center gap-2 rounded-full border border-[#e94560]/20 bg-[#e94560]/5 px-3 py-1 text-xs font-semibold text-[#e94560]">
				<svg class="size-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-13a.75.75 0 0 0-1.5 0v5c0 .2.08.39.22.53l3 3a.75.75 0 1 0 1.06-1.06l-2.78-2.78V5Z" clip-rule="evenodd"/></svg>
				From sign-up to first sale in 5 minutes
			</span>
			<h1 class="mx-auto mt-6 max-w-3xl text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-6xl">
				Create your online store in <span class="text-[#e94560]">5&nbsp;minutes.</span>
			</h1>
			<p class="mx-auto mt-5 max-w-xl text-lg text-gray-600">
				Pick a name, add your products, and share your link. VendWiz gives you a beautiful mobile store, an order dashboard,
				and WhatsApp confirmations. No code, no designer, no payment gateway.
			</p>
			<div class="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
				{#if signedIn}
					<a href="/admin" class={btnPrimaryLg}>Go to your dashboard →</a>
				{:else}
					<a href="/register" class={btnPrimaryLg}>Create your free store →</a>
					<a href="/login" class={btnGhostLg}>I already have a store</a>
				{/if}
			</div>
			<p class="mt-4 text-xs text-gray-500">No credit card needed · Your own link at <span class="font-medium text-gray-700">yourstore.vendwiz.com</span></p>
		</div>

		<!-- Product shots -->
		<div class="relative mx-auto max-w-5xl px-5 pb-20">
			<BrowserFrame url="saffron.vendwiz.com" class="mx-auto max-w-3xl">
				<MockStorefront />
			</BrowserFrame>
			<div class="absolute -bottom-6 left-0 hidden origin-bottom-left scale-90 rotate-[-5deg] md:block lg:-left-6">
				<MockPhone variant="product" />
			</div>
			<div class="absolute right-0 bottom-2 hidden origin-bottom-right scale-90 rotate-[5deg] md:block lg:-right-6">
				<MockPhone variant="whatsapp" />
			</div>
		</div>
	</section>

	<!-- ── Proof strip ─────────────────────────────────────────────────── -->
	<section class="border-y border-black/5 bg-[#fafafa]">
		<div class="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-5 py-8 text-center md:grid-cols-4">
			{#each [['5 min', 'to launch your store'], ['0', 'lines of code'], ['4', 'ready-made themes'], ['24/7', 'taking orders for you']] as [stat, label]}
				<div><p class="text-3xl font-extrabold tracking-tight">{stat}</p><p class="mt-1 text-sm text-gray-500">{label}</p></div>
			{/each}
		</div>
	</section>

	<!-- ── How it works ────────────────────────────────────────────────── -->
	<section id="how" class="scroll-mt-20">
		<div class="mx-auto max-w-6xl px-5 py-24">
			<div class="mx-auto max-w-2xl text-center">
				<p class={eyebrow}>How it works</p>
				<h2 class={sectionTitle}>Four steps. About five minutes.</h2>
				<p class="mt-4 text-gray-600">Setup is a short guided flow. When you finish, your store is live and ready to share.</p>
			</div>
			<ol class="relative mt-14 grid gap-5 md:grid-cols-4">
				<div class="absolute top-6 right-[12%] left-[12%] hidden h-px bg-gradient-to-r from-[#e94560]/0 via-[#e94560]/40 to-[#e94560]/0 md:block" aria-hidden="true"></div>
				{#each steps as step, i}
					<li class="relative rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
						<div class="flex items-center justify-between">
							<span class="flex size-12 items-center justify-center rounded-full bg-[#1a1a2e] text-lg font-bold text-white ring-8 ring-white">{i + 1}</span>
							<span class="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">~{step.time}</span>
						</div>
						<h3 class="mt-5 font-bold">{step.title}</h3>
						<p class="mt-2 text-sm leading-relaxed text-gray-600">{step.body}</p>
					</li>
				{/each}
			</ol>
			<div class="mt-10 text-center">
				<a href={signedIn ? '/admin' : '/register'} class={btnPrimary}>{signedIn ? 'Go to dashboard' : 'Start the 5-minute setup'} →</a>
			</div>
		</div>
	</section>

	<!-- ── Showcase rows ───────────────────────────────────────────────── -->
	<section class="bg-[#1a1a2e] text-white">
		<div class="mx-auto max-w-6xl space-y-24 px-5 py-24">
			<div class="grid items-center gap-12 lg:grid-cols-2">
				<div>
					<p class={eyebrowDark}>Add products in seconds</p>
					<h2 class={sectionTitle}>Snap a photo, set a price, publish.</h2>
					<p class="mt-4 text-white/70">Add sizes, colours, and stock in the same form. Your images are optimised automatically so the store stays fast on mobile data.</p>
					<ul class="mt-6 space-y-2.5 text-sm text-white/80">
						{#each ['Multiple images per product', 'Sizes, colours, and per-variant prices', 'Categories and SEO built in'] as li}
							<li class="flex items-center gap-2.5"><span class={check}>✓</span>{li}</li>
						{/each}
					</ul>
				</div>
				<BrowserFrame url="vendwiz.com/admin/products/new"><MockProductEditor /></BrowserFrame>
			</div>

			<div class="grid items-center gap-12 lg:grid-cols-2">
				<div class="lg:order-2">
					<p class={eyebrowDark}>Run it from one dashboard</p>
					<h2 class={sectionTitle}>Every order, in one place.</h2>
					<p class="mt-4 text-white/70">See new orders as they come in, move them from pending to dispatched, and keep an eye on sales and low stock. It works on your phone too.</p>
					<ul class="mt-6 space-y-2.5 text-sm text-white/80">
						{#each ['Order status workflow with customer details', 'WhatsApp confirmation sent on every order', 'Sales, top products, and low-stock alerts'] as li}
							<li class="flex items-center gap-2.5"><span class={check}>✓</span>{li}</li>
						{/each}
					</ul>
				</div>
				<BrowserFrame url="vendwiz.com/admin" class="lg:order-1"><MockDashboard /></BrowserFrame>
			</div>

			<div class="grid items-center gap-12 lg:grid-cols-2">
				<div>
					<p class={eyebrowDark}>Look like a brand on day one</p>
					<h2 class={sectionTitle}>Pick a theme. Make it yours.</h2>
					<p class="mt-4 text-white/70">Choose a theme, add your logo and colours, and write an announcement. You don’t need a designer, and you can change any of it later.</p>
					<ul class="mt-6 space-y-2.5 text-sm text-white/80">
						{#each ['Basic, Minimal, Bold, and Playful themes', 'Your logo, favicon, and brand colours', 'Light and dark mode for shoppers'] as li}
							<li class="flex items-center gap-2.5"><span class={check}>✓</span>{li}</li>
						{/each}
					</ul>
				</div>
				<BrowserFrame url="vendwiz.com/admin/settings"><MockThemes /></BrowserFrame>
			</div>
		</div>
	</section>

	<!-- ── Features ────────────────────────────────────────────────────── -->
	<section id="features" class="scroll-mt-20">
		<div class="mx-auto max-w-6xl px-5 py-24">
			<div class="mx-auto max-w-2xl text-center">
				<p class={eyebrow}>Everything included</p>
				<h2 class={sectionTitle}>Everything you need to sell online, already set up.</h2>
			</div>
			<div class="mt-14 grid gap-px overflow-hidden rounded-2xl border border-black/5 bg-black/5 sm:grid-cols-2 lg:grid-cols-4">
				{#each features as f}
					<div class="bg-white p-6">
						<span class="flex size-10 items-center justify-center rounded-xl bg-[#e94560]/10 text-[#e94560]">
							<svg class="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={f.icon} /></svg>
						</span>
						<h3 class="mt-4 font-bold">{f.title}</h3>
						<p class="mt-1.5 text-sm leading-relaxed text-gray-600">{f.body}</p>
					</div>
				{/each}
			</div>
		</div>
	</section>

	<!-- ── FAQ ─────────────────────────────────────────────────────────── -->
	<section id="faq" class="scroll-mt-20 bg-[#fafafa]">
		<div class="mx-auto max-w-3xl px-5 py-24">
			<h2 class="{sectionTitle} text-center">Questions, answered</h2>
			<div class="mt-10 divide-y divide-black/5 rounded-2xl border border-black/5 bg-white">
				{#each faqs as item}
					<details class="group px-6 py-5">
						<summary class="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
							{item.q}
							<span class="text-xl leading-none text-gray-400 transition-transform group-open:rotate-45">+</span>
						</summary>
						<p class="mt-3 text-sm leading-relaxed text-gray-600">{item.a}</p>
					</details>
				{/each}
			</div>
		</div>
	</section>

	<!-- ── Final CTA ───────────────────────────────────────────────────── -->
	<section class="px-5 py-20">
		<div style={ctaBg} class="relative mx-auto max-w-5xl overflow-hidden rounded-3xl px-6 py-16 text-center text-white">
			<h2 class="text-3xl font-extrabold tracking-tight sm:text-5xl">Your store could be live<br class="hidden sm:block" /> before your tea gets cold.</h2>
			<p class="mx-auto mt-4 max-w-lg text-white/75">Sign up, name your store, add a product. You can be sharing your link in five minutes.</p>
			<div class="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
				{#if signedIn}
					<a href="/admin" class={btnLightLg}>Go to your dashboard →</a>
				{:else}
					<a href="/register" class={btnLightLg}>Create your free store →</a>
					<a href="/login" class="rounded-xl px-5 py-3.5 font-semibold text-white/90 hover:bg-white/10">Log in</a>
				{/if}
			</div>
		</div>
	</section>

	<footer class="border-t border-black/5">
		<div class="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-gray-500 sm:flex-row">
			<a href="/" class="flex items-center gap-2 font-bold text-[#1a1a2e]"><img src="/vendwiz-logo.svg" alt="" class="size-5" />VendWiz</a>
			<div class="flex gap-6">
				<a href="#how" class="hover:text-[#1a1a2e]">How it works</a>
				<a href="#features" class="hover:text-[#1a1a2e]">Features</a>
				<a href="/login" class="hover:text-[#1a1a2e]">Log in</a>
			</div>
			<p>© {new Date().getFullYear()} VendWiz</p>
		</div>
	</footer>
</div>
