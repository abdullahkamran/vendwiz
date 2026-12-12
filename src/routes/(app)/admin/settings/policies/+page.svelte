<script lang="ts">
	import { enhance } from '$app/forms';
	import MarkdownEditor from '$lib/components/admin/MarkdownEditor.svelte';
	import ConfirmDialog from '$lib/components/admin/ConfirmDialog.svelte';
	import Stepper, { type Step } from '$lib/components/admin/Stepper.svelte';
	import StepGuide, { type GuideIcon } from '$lib/components/admin/StepGuide.svelte';
	import type { PageData, ActionData } from './$types';
	import type { StorePolicy } from '$lib/types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// Every page here is optional: an empty one is simply not shown (privacy falls back to a standard text)
	const policyTypes: { id: string; label: string; icon: GuideIcon; description: string; tips: string[] }[] = [
		{
			id: 'about',
			icon: 'info',
			label: 'About Us',
			description:
				'Tell customers who you are and why they should buy from you. This becomes your store’s About Us page, linked from the menu and the footer.',
			tips: ['Share your story, what makes your products special and how to reach you.']
		},
		{
			id: 'return_refund',
			icon: 'refresh',
			label: 'Return & Refund',
			description:
				'Explain whether customers can return or exchange items, within how many days, and how refunds are paid. Clear terms build trust and prevent disputes.',
			tips: ['Mention who pays return shipping and the condition items must be in.']
		},
		{
			id: 'shipping',
			icon: 'truck',
			label: 'Shipping Info',
			description:
				'Tell customers where you deliver, how long delivery takes and what it costs. This is the page customers read; the fees charged at checkout are set under Shipping & Tax.',
			tips: ['Include delivery times for different cities or regions if they differ.']
		},
		{
			id: 'terms',
			icon: 'file',
			label: 'Terms of Service',
			description:
				'The rules for buying from your store: how orders and payments work, what happens with pricing mistakes or cancelled orders, and your responsibilities.',
			tips: []
		},
		{
			id: 'faq',
			icon: 'help',
			label: 'FAQ',
			description:
				'Answer the questions customers ask most, such as sizing, payment methods or delivery. Each question is shown as an expandable item on your FAQ page.',
			tips: []
		},
		{
			id: 'privacy',
			icon: 'shield',
			label: 'Privacy Policy',
			description:
				'Explain what customer data your store collects and how it is used. If you leave this empty, a standard privacy policy describing your store’s data is shown instead.',
			tips: []
		}
	];

	let activeTab = $state('about');
	// Steps sit in a sidebar on the left when there is room, and across the top on narrow screens
	let cardWidth = $state(1000);
	let vertical = $derived(cardWidth >= 700);
	let saving = $state(false);
	// Step the user asked to open while the current one had unsaved changes (waiting for their answer)
	let pendingTab = $state<string | null>(null);
	// Set by "Save & continue" so a successful save moves on to the next step
	let advanceAfterSave = $state(false);
	let savedMessage = $state('');
	// Steps the owner chose to skip this visit (only shown while the page is still empty)
	let skipped = $state<Set<string>>(new Set());

	function getPolicy(type: string): StorePolicy | undefined {
		return data.policies.find((p: StorePolicy) => p.type === type);
	}

	// Per-step form state
	let titles: Record<string, string> = $state(
		Object.fromEntries(
			policyTypes.map((t) => {
				const p = getPolicy(t.id);
				return [t.id, p?.title ?? t.label];
			})
		)
	);

	let contents: Record<string, string> = $state(
		Object.fromEntries(
			policyTypes.map((t) => {
				const p = getPolicy(t.id);
				return [t.id, p?.content ?? ''];
			})
		)
	);

	// Saved values derived from server data — update after each save without resetting user input
	const savedTitles: Record<string, string> = $derived(
		Object.fromEntries(
			policyTypes.map((t) => {
				const p = data.policies.find((pp: StorePolicy) => pp.type === t.id);
				return [t.id, p?.title ?? t.label];
			})
		)
	);
	const savedContents: Record<string, string> = $derived(
		Object.fromEntries(
			policyTypes.map((t) => {
				const p = data.policies.find((pp: StorePolicy) => pp.type === t.id);
				return [t.id, p?.content ?? ''];
			})
		)
	);

	let currentIndex = $derived(policyTypes.findIndex((t) => t.id === activeTab));
	let current = $derived(policyTypes[currentIndex]);
	let isLast = $derived(currentIndex === policyTypes.length - 1);

	function isDirty(id: string) {
		return titles[id].trim() !== savedTitles[id].trim() || contents[id].trim() !== savedContents[id].trim();
	}

	let steps = $derived<Step[]>(
		policyTypes.map((t) => ({
			key: t.id,
			label: t.label,
			optional: true,
			status: savedContents[t.id].trim() ? 'done' : skipped.has(t.id) ? 'skipped' : 'todo'
		}))
	);

	/** Opens another step, asking first when the current one has unsaved changes */
	function requestStep(id: string) {
		if (id === activeTab) return;
		if (isDirty(activeTab)) {
			pendingTab = id; // ask first (dialog below)
			return;
		}
		openStep(id);
	}

	function openStep(id: string) {
		activeTab = id;
		savedMessage = '';
	}

	function skip() {
		if (!savedContents[activeTab].trim()) skipped = new Set([...skipped, activeTab]);
		if (!isLast) requestStep(policyTypes[currentIndex + 1].id);
	}
</script>

<section
	bind:clientWidth={cardWidth}
	class="policies-card border border-[--color-border] rounded-xl bg-[--color-surface]"
	class:vertical
>
	<aside class="steps-aside">
		<div class="steps-sticky">
			<Stepper
				{steps}
				current={activeTab}
				label="Store pages"
				orientation={vertical ? 'vertical' : 'horizontal'}
				onselect={requestStep}
			/>
		</div>
	</aside>

	<div class="min-w-0">

	{#each policyTypes as pt, i}
		{#if activeTab === pt.id}
			<form
				method="POST"
				action="?/savePolicy"
				use:enhance={() => {
					saving = true;
					savedMessage = '';
					return async ({ result, update }) => {
						await update({ reset: false });
						saving = false;
						if (result.type === 'success') {
							skipped.delete(pt.id);
							skipped = new Set(skipped);
							savedMessage = `${pt.label} saved.`;
							if (advanceAfterSave && i < policyTypes.length - 1) openStep(policyTypes[i + 1].id);
						}
						advanceAfterSave = false;
					};
				}}
				class="p-6 step-body"
			>
				<input type="hidden" name="type" value={pt.id} />

				<div class="mb-5">
					<StepGuide
						number={i + 1}
						total={policyTypes.length}
						title={pt.label}
						optional
						description={pt.description}
						tips={pt.tips}
						icon={pt.icon}
					>
						{#if pt.id === 'privacy'}
							<p class="text-xs text-[--color-text-muted] mt-2 leading-relaxed">
								<a href="{data.storeUrl}/policies/privacy" target="_blank" rel="noopener" class="underline">Preview the standard policy</a>.
								Google Play requires one if you publish an Android app.
							</p>
						{/if}
						{#if pt.id === 'faq'}
							<p class="text-xs text-[--color-text-muted] mt-2 leading-relaxed">
								<strong>How to write it:</strong> start each question with
								<code class="bg-[--color-border] px-1 rounded">## Your question here</code>. The lines under it become the
								answer and can use lists, bold text, tables and more.
							</p>
						{/if}
					</StepGuide>
				</div>

				<div class="space-y-4">
					<div>
						<label class="block text-sm font-semibold text-[--color-text] mb-1" for="title-{pt.id}">
							Page title
						</label>
						<input
							id="title-{pt.id}"
							name="title"
							type="text"
							bind:value={titles[pt.id]}
							class="w-full border border-[--color-border] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[--color-accent]"
							placeholder="{pt.label} Policy"
						/>
					</div>

					<div>
						<label class="block text-sm font-semibold text-[--color-text] mb-1" for="content-{pt.id}">
							Content
						</label>
						<MarkdownEditor
							id="content-{pt.id}"
							name="content"
							rows={14}
							bind:value={contents[pt.id]}
							placeholder={pt.id === 'about'
								? 'Our story, what makes your products special, how you work…'
								: `Write your ${pt.label.toLowerCase()} here…`}
						/>
					</div>
				</div>

				<div class="flex flex-wrap items-center gap-3 mt-5 pt-4 border-t border-[--color-border]">
					<button
						type="button"
						class="text-sm px-3 py-2 rounded-lg text-[--color-text-muted] hover:text-[--color-text] hover:bg-gray-100 disabled:opacity-40 disabled:hover:bg-transparent"
						disabled={i === 0}
						onclick={() => requestStep(policyTypes[i - 1].id)}
					>
						&larr; Back
					</button>

					<div class="flex-1 min-w-0 text-sm">
						{#if form?.error}
							<span class="text-red-600">{form.error}</span>
						{:else if savedMessage}
							<span class="text-green-600">{savedMessage}</span>
						{:else if isDirty(pt.id)}
							<span class="text-[--color-text-muted]">Unsaved changes</span>
						{/if}
					</div>

					{#if !isLast}
						<button
							type="button"
							class="text-sm px-3 py-2 rounded-lg text-[--color-text-muted] hover:text-[--color-text] hover:bg-gray-100"
							onclick={skip}
						>
							Skip for now
						</button>
					{/if}

					<button
						type="submit"
						disabled={saving}
						class="btn {isLast ? 'btn-primary' : 'btn-secondary'}"
						onclick={() => (advanceAfterSave = false)}
					>
						{saving && !advanceAfterSave ? 'Saving…' : 'Save'}
					</button>

					{#if !isLast}
						<button
							type="submit"
							disabled={saving}
							class="btn btn-primary"
							onclick={() => (advanceAfterSave = true)}
						>
							{saving && advanceAfterSave ? 'Saving…' : 'Save & continue →'}
						</button>
					{/if}
				</div>
			</form>
		{/if}
	{/each}
	</div>
</section>

<ConfirmDialog
	open={pendingTab !== null}
	title="Leave this step?"
	message="You have unsaved changes on this page. If you leave now, they will be lost."
	confirmLabel="Leave without saving"
	cancelLabel="Keep editing"
	variant="danger"
	onconfirm={() => {
		if (pendingTab) {
			// Drop the unsaved edits so the step shows what is actually saved when reopened
			titles[activeTab] = savedTitles[activeTab];
			contents[activeTab] = savedContents[activeTab];
			openStep(pendingTab);
		}
		pendingTab = null;
	}}
	oncancel={() => (pendingTab = null)}
/>

<style>
	/* clip (not hidden) so the sticky steps panel still sticks to the page */
	.policies-card {
		overflow: clip;
	}
	.steps-aside {
		background: #fafafa;
	}
	/* Wide: steps in a sidebar on the left */
	.policies-card.vertical {
		display: grid;
		grid-template-columns: 220px minmax(0, 1fr);
	}
	.vertical .steps-aside {
		border-right: 1px solid var(--color-border);
	}
	.vertical .steps-sticky {
		position: sticky;
		top: 1rem;
	}
	/* Each page's editor fades in when its step opens */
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
