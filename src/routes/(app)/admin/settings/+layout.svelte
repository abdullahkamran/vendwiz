<script lang="ts">
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import ConfirmDialog from '$lib/components/admin/ConfirmDialog.svelte';
	import Stepper, { type Step } from '$lib/components/admin/Stepper.svelte';
	import StepGuide, { type GuideIcon } from '$lib/components/admin/StepGuide.svelte';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: any } = $props();

	// Each settings page is one step, saved on its own. Only General is required.
	const sections: {
		key: string;
		href: string;
		label: string;
		exact?: boolean;
		optional: boolean;
		icon: GuideIcon;
		title: string;
		description: string;
		tips: string[];
	}[] = [
		{
			key: 'general',
			icon: 'store',
			href: '/admin/settings',
			label: 'General',
			exact: true,
			optional: false,
			title: 'Store details and look',
			description:
				'Set your store name, currency, logo and colours. These appear on every page of your storefront, and the SEO fields control how your store looks in Google results.',
			tips: ['Upload a logo and pick a theme so the store feels like your brand.']
		},
		{
			key: 'social',
			icon: 'share',
			href: '/admin/settings/social',
			label: 'Social',
			optional: true,
			title: 'Contact and social links',
			description:
				'Add your WhatsApp number, contact details and social media pages. Customers see them in your storefront footer and can reach you with one tap.',
			tips: ['Have a physical shop? Add it under “Our Stores” with a map link.']
		},
		{
			key: 'payments',
			icon: 'card',
			href: '/admin/settings/payments',
			label: 'Payments',
			optional: true,
			title: 'How customers pay',
			description:
				'Cash on delivery is always available. Add your bank details to also let customers pay by bank transfer; they are shown at checkout and in the order confirmation.',
			tips: []
		},
		{
			key: 'announcement',
			icon: 'megaphone',
			href: '/admin/settings/announcement',
			label: 'Announcement',
			optional: true,
			title: 'Announcement bar and slideshow',
			description:
				'Show a short message across the top of every page, such as “Free delivery this week”, and add large slideshow images to your home page.',
			tips: []
		},
		{
			key: 'shipping',
			icon: 'truck',
			href: '/admin/settings/shipping',
			label: 'Shipping & Tax',
			optional: true,
			title: 'Delivery charges and tax',
			description:
				'Set the delivery fee added to each order, an optional order amount for free delivery, and any tax. Customers see these in the cart and at checkout.',
			tips: ['Use the order total preview at the bottom to check what customers will pay.']
		},
		{
			key: 'policies',
			icon: 'file',
			href: '/admin/settings/policies',
			label: 'Policies',
			optional: true,
			title: 'About Us and store policies',
			description:
				'Write the pages customers check before buying: your About Us story, returns, shipping, terms, FAQ and privacy. Each one gets its own page linked from your storefront.',
			tips: ['Go through them one at a time below. Each page is saved separately.']
		},
		{
			key: 'domain',
			icon: 'globe',
			href: '/admin/settings/domain',
			label: 'Domain',
			optional: true,
			title: 'Your own web address',
			description:
				'Connect a domain you own, like www.yourshop.com, so customers can visit your store at your own address. Your free store address keeps working too.',
			tips: []
		}
	];

	function isActive(href: string, exact: boolean = false) {
		if (exact) return $page.url.pathname === href;
		return $page.url.pathname.startsWith(href);
	}

	let currentIndex = $derived(Math.max(0, sections.findIndex((s) => isActive(s.href, s.exact))));
	let current = $derived(sections[currentIndex]);
	let prev = $derived(currentIndex > 0 ? sections[currentIndex - 1] : null);
	let next = $derived(currentIndex < sections.length - 1 ? sections[currentIndex + 1] : null);

	let steps = $derived<Step[]>(
		sections.map((s) => ({
			key: s.key,
			label: s.label,
			optional: s.optional,
			href: s.href,
			status: data.setupDone[s.key] ? 'done' : 'todo'
		}))
	);

	// Steps sit in a sidebar on the left when there is room, and across the top on narrow screens
	let layoutWidth = $state(1000);
	let vertical = $derived(layoutWidth >= 820);

	let dirty = $state(false);
	let pendingHref = $state<string | null>(null);

	// Reset dirty whenever the route changes (back/forward, confirmed navigation, etc.)
	$effect(() => {
		$page.url.pathname;
		dirty = false;
	});

	function markDirty() {
		dirty = true;
	}

	function clearDirty() {
		dirty = false;
	}

	function handleNavClick(e: MouseEvent, href: string) {
		if (!dirty) return;
		if ($page.url.pathname === href) return;
		// Hold the click and ask first (dialog below)
		e.preventDefault();
		pendingHref = href;
	}

	onMount(() => {
		function beforeUnload(e: BeforeUnloadEvent) {
			if (dirty) {
				e.preventDefault();
			}
		}
		window.addEventListener('beforeunload', beforeUnload);
		return () => window.removeEventListener('beforeunload', beforeUnload);
	});
</script>

<div class="max-w-[1080px]">
	<h1 class="text-2xl font-bold text-[--color-text] mb-1">Store Settings</h1>
	<p class="text-sm text-[--color-text-muted] mb-5">
		Work through each step to set up your store. Only the first step is required; you can come back to any step at
		any time.
	</p>

	<div bind:clientWidth={layoutWidth} class="settings-steps" class:vertical>
		<aside class="steps-aside">
			<Stepper
				{steps}
				current={current.key}
				label="Settings steps"
				orientation={vertical ? 'vertical' : 'horizontal'}
				onlinkclick={(e, step) => step.href && handleNavClick(e, step.href)}
			/>
		</aside>

		<div class="min-w-0">
			<div class="mb-5">
				{#key current.key}
					<StepGuide
						number={currentIndex + 1}
						total={sections.length}
						title={current.title}
						optional={current.optional}
						description={current.description}
						tips={current.tips}
						icon={current.icon}
					/>
				{/key}
			</div>

			<!-- oninput/onchange marks the form dirty; onsubmit clears it -->
			{#key current.key}
				<div class="step-body" oninput={markDirty} onchange={markDirty} onsubmit={clearDirty}>
					{@render children()}
				</div>
			{/key}

			<!-- Step navigation: each page saves with its own button above, these just move between steps -->
			<div class="flex items-center gap-3 mt-6 pt-4 border-t border-[--color-border]">
				{#if prev}
					<a
						href={prev.href}
						onclick={(e) => handleNavClick(e, prev.href)}
						class="text-sm px-3 py-2 rounded-lg text-[--color-text-muted] hover:text-[--color-text] hover:bg-gray-100"
					>
						&larr; {prev.label}
					</a>
				{/if}
				<span class="flex-1"></span>
				{#if next}
					<a href={next.href} onclick={(e) => handleNavClick(e, next.href)} class="btn btn-secondary">
						{data.setupDone[current.key] ? 'Next' : current.optional ? 'Skip to' : 'Next'}: {next.label} &rarr;
					</a>
				{:else}
					<a href="/admin" class="btn btn-secondary">Finish &rarr;</a>
				{/if}
			</div>
		</div>
	</div>
</div>

<ConfirmDialog
	open={pendingHref !== null}
	title="Leave this step?"
	message="You have unsaved changes. If you leave now, they will be lost. Save first with the button on this page."
	confirmLabel="Leave without saving"
	cancelLabel="Keep editing"
	variant="danger"
	onconfirm={() => {
		const href = pendingHref;
		pendingHref = null;
		dirty = false;
		if (href) goto(href);
	}}
	oncancel={() => (pendingHref = null)}
/>

<style>
	.steps-aside {
		border: 1px solid var(--color-border);
		border-radius: 12px;
		background: #fafafa;
		overflow: hidden;
		margin-bottom: 1.25rem;
	}
	/* Wide: steps in a sticky sidebar on the left */
	.settings-steps.vertical {
		display: grid;
		grid-template-columns: 232px minmax(0, 1fr);
		gap: 1.5rem;
		align-items: start;
	}
	.vertical .steps-aside {
		position: sticky;
		top: 1rem;
		margin-bottom: 0;
	}
	/* Each step's page fades in when it opens */
	.step-body {
		animation: step-in 0.35s cubic-bezier(0.22, 1, 0.36, 1);
	}
	@keyframes step-in {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.step-body {
			animation: none;
		}
	}
</style>
