<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageData, ActionData } from './$types';
	import { calcShipping, perItemRuleNote, type ShippingRules } from '$lib/utils/shipping';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let shippingFee = $state(parseFloat(data.store.shippingFee) || 0);
	let freeShippingThreshold = $state(
		data.store.freeShippingThreshold ? parseFloat(data.store.freeShippingThreshold) : ''
	);
	// Tax rate stored as decimal, display as percent
	let taxRatePercent = $state(
		data.store.taxRate ? parseFloat(data.store.taxRate) * 100 : 0
	);
	let taxLabel = $state(data.store.taxLabel ?? 'Tax');
	// Per-item charge for large orders (blank = off)
	let perItemMinItems = $state<number | ''>(data.store.perItemShippingMinItems ?? '');
	let perItemFee = $state<number | ''>(
		data.store.perItemShippingFee ? parseFloat(data.store.perItemShippingFee) : ''
	);
	let showPerItemRule = $state(data.store.showPerItemShippingRule);
	let saving = $state(false);

	// Re-sync inputs from the server-refreshed data after enhance calls update().
	// Without this, the $state vars keep their pre-save values when data.store changes.
	$effect(() => {
		shippingFee = parseFloat(data.store.shippingFee) || 0;
		freeShippingThreshold = data.store.freeShippingThreshold
			? parseFloat(data.store.freeShippingThreshold)
			: '';
		taxRatePercent = data.store.taxRate ? parseFloat(data.store.taxRate) * 100 : 0;
		taxLabel = data.store.taxLabel ?? 'Tax';
		perItemMinItems = data.store.perItemShippingMinItems ?? '';
		perItemFee = data.store.perItemShippingFee ? parseFloat(data.store.perItemShippingFee) : '';
		showPerItemRule = data.store.showPerItemShippingRule;
	});

	const exampleSubtotal = 1500;
	let exampleItems = $state(6);
	// Same calculation the storefront and checkout use
	let previewRules = $derived<ShippingRules>({
		flatRate: Number(shippingFee) || 0,
		freeShippingThreshold: freeShippingThreshold === '' ? null : Number(freeShippingThreshold),
		perItemMinItems: perItemMinItems === '' ? null : Number(perItemMinItems),
		perItemFee: perItemFee === '' ? null : Number(perItemFee),
		showPerItemRule
	});
	let previewShipping = $derived(calcShipping(previewRules, exampleSubtotal, Number(exampleItems) || 0));
	let isFreeShipping = $derived(previewShipping.free);
	let appliedShipping = $derived(previewShipping.fee);
	let customerNote = $derived(
		perItemRuleNote(previewRules, Number(exampleItems) || 0, exampleSubtotal, data.store.currencySymbol)
	);
	let taxAmount = $derived((exampleSubtotal * taxRatePercent) / 100);
	let previewTotal = $derived(exampleSubtotal + appliedShipping + taxAmount);
</script>

<div class="max-w-[700px]">
	<h1 class="text-2xl font-bold text-[--color-text] mb-6">Shipping & Tax</h1>

	{#if form?.error}
		<div class="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
			{form.error}
		</div>
	{/if}
	{#if form?.success}
		<div class="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
			Shipping & tax settings saved successfully.
		</div>
	{/if}

	<form
		method="POST"
		action="?/update"
		use:enhance={() => {
			saving = true;
			return async ({ update }) => {
				await update({ reset: false });
				saving = false;
			};
		}}
	>
		<!-- Shipping -->
		<section class="border border-[--color-border] rounded-xl p-6 mb-6 bg-[--color-surface]">
			<h2 class="text-lg font-semibold mb-4">Shipping</h2>
			<div class="space-y-4">
				<div>
					<label class="block text-sm font-medium text-[--color-text] mb-1" for="shippingFee">
						Flat Shipping Fee ({data.store.currencySymbol})
					</label>
					<input
						id="shippingFee"
						name="shippingFee"
						type="number"
						min="0"
						step="0.01"
						bind:value={shippingFee}
						class="w-full border border-[--color-border] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
						placeholder="0"
					/>
					<p class="text-xs text-[--color-text-muted] mt-1">Applied to every order. Set to 0 for free shipping on all orders.</p>
				</div>

				<div>
					<label class="block text-sm font-medium text-[--color-text] mb-1" for="freeShippingThreshold">
						Free Shipping Threshold ({data.store.currencySymbol}, optional)
					</label>
					<input
						id="freeShippingThreshold"
						name="freeShippingThreshold"
						type="number"
						min="0"
						step="0.01"
						bind:value={freeShippingThreshold}
						class="w-full border border-[--color-border] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
						placeholder="Leave blank to disable free shipping threshold"
					/>
					<p class="text-xs text-[--color-text-muted] mt-1">Orders above this amount get free shipping. Leave blank to disable.</p>
				</div>

				<div class="border-t border-[--color-border] pt-4">
					<p class="text-sm font-medium text-[--color-text] mb-1">Extra charge per item for large orders <span class="font-normal text-[--color-text-muted]">(optional)</span></p>
					<p class="text-xs text-[--color-text-muted] mb-3">
						Larger orders are heavier and cost more to deliver. When a customer orders more than a set number of items, each item over that number adds a charge on top of the flat fee.
						Example: flat fee {data.store.currencySymbol} 350, more than 5 items, {data.store.currencySymbol} 100 per item. An order of 7 items has 2 extra items, so shipping is 350 + 200 = {data.store.currencySymbol} 550.
						Leave both blank to turn it off. Free shipping (above) still makes the whole order free.
					</p>
					<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
						<div>
							<label class="block text-sm font-medium text-[--color-text] mb-1" for="perItemShippingMinItems">
								When items are more than
							</label>
							<input
								id="perItemShippingMinItems"
								name="perItemShippingMinItems"
								type="number"
								min="0"
								step="1"
								bind:value={perItemMinItems}
								class="w-full border border-[--color-border] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
								placeholder="e.g. 5"
							/>
						</div>
						<div>
							<label class="block text-sm font-medium text-[--color-text] mb-1" for="perItemShippingFee">
								Charge per item ({data.store.currencySymbol})
							</label>
							<input
								id="perItemShippingFee"
								name="perItemShippingFee"
								type="number"
								min="0"
								step="0.01"
								bind:value={perItemFee}
								class="w-full border border-[--color-border] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
								placeholder="e.g. 10"
							/>
						</div>
					</div>
					<label class="flex items-start gap-2 mt-3 text-sm text-[--color-text] cursor-pointer">
						<input type="checkbox" name="showPerItemShippingRule" bind:checked={showPerItemRule} class="mt-0.5" />
						<span>
							Show this rule to customers in the cart and at checkout
							<span class="block text-xs text-[--color-text-muted]">The charge is added either way; this only controls whether the explanation is shown under Shipping.</span>
						</span>
					</label>
				</div>
			</div>
		</section>

		<!-- Tax -->
		<section class="border border-[--color-border] rounded-xl p-6 mb-6 bg-[--color-surface]">
			<h2 class="text-lg font-semibold mb-4">Tax</h2>
			<div class="space-y-4">
				<div>
					<label class="block text-sm font-medium text-[--color-text] mb-1" for="taxRate">
						Tax Rate (%)
					</label>
					<input
						id="taxRate"
						name="taxRate"
						type="number"
						min="0"
						max="100"
						step="0.01"
						bind:value={taxRatePercent}
						class="w-full border border-[--color-border] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
						placeholder="e.g. 17 for 17% GST"
					/>
					<p class="text-xs text-[--color-text-muted] mt-1">Enter as percentage (e.g. 17 for 17%). Set to 0 to disable tax.</p>
				</div>

				<div>
					<label class="block text-sm font-medium text-[--color-text] mb-1" for="taxLabel">
						Tax Label
					</label>
					<input
						id="taxLabel"
						name="taxLabel"
						type="text"
						bind:value={taxLabel}
						class="w-full border border-[--color-border] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
						placeholder="GST / VAT / Sales Tax"
						maxlength="30"
					/>
					<p class="text-xs text-[--color-text-muted] mt-1">Displayed at checkout (e.g. "GST", "VAT", "Sales Tax").</p>
				</div>
			</div>
		</section>

		<!-- Preview -->
		<section class="border border-[--color-border] rounded-xl p-6 mb-6 bg-[--color-surface]">
			<h2 class="text-lg font-semibold mb-4">Order Total Preview</h2>
			<div class="text-sm space-y-2 max-w-xs">
				<div class="flex justify-between items-center text-[--color-text-muted]">
					<label for="exampleItems">Items in cart (example)</label>
					<input id="exampleItems" type="number" min="1" step="1" bind:value={exampleItems}
						class="w-20 border border-[--color-border] rounded-lg px-2 py-1 text-sm text-right" />
				</div>
				<div class="flex justify-between text-[--color-text-muted]">
					<span>Subtotal (example {data.store.currencySymbol} 1,500)</span>
					<span>{data.store.currencySymbol} {exampleSubtotal.toLocaleString()}</span>
				</div>
				<div class="flex justify-between text-[--color-text-muted]">
					<span>
						Shipping{isFreeShipping ? ' (free!)' : ''}
						{#if customerNote}<span class="block text-xs">{customerNote}</span>{/if}
					</span>
					<span>{data.store.currencySymbol} {appliedShipping.toLocaleString()}</span>
				</div>
				{#if taxRatePercent > 0}
					<div class="flex justify-between text-[--color-text-muted]">
						<span>{taxLabel} ({taxRatePercent}%)</span>
						<span>{data.store.currencySymbol} {taxAmount.toFixed(2)}</span>
					</div>
				{/if}
				<div class="flex justify-between font-semibold border-t border-[--color-border] pt-2 mt-2">
					<span>Total</span>
					<span>{data.store.currencySymbol} {previewTotal.toFixed(2)}</span>
				</div>
			</div>
		</section>

		<div class="flex justify-end">
			<button
				type="submit"
				disabled={saving}
				class="btn btn-primary"
			>
				{saving ? 'Saving…' : 'Save Shipping & Tax'}
			</button>
		</div>
	</form>
</div>
