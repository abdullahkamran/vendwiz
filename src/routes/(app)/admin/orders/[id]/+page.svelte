<script lang="ts">
	import { mediaUrl } from '$lib/media';
	import { enhance } from '$app/forms';
	import type { PageData, ActionData } from './$types';
	import { paymentLabel } from '$lib/paymentInfo';
	import { orderStatusBadge, titleCase } from '$lib/adminUi';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	type OrderStatus = 'pending' | 'processing' | 'dispatched' | 'completed' | 'cancelled';

	// All five statuses shown in the dropdown regardless of current status;
	// any status can move to any other.
	const ALL_STATUSES: OrderStatus[] = ['pending', 'processing', 'dispatched', 'completed', 'cancelled'];

	// Capture initial prop values in plain variables before passing to $state
	// to avoid the "captures initial value of data" warning.
	const _initStatus = data.order.status as OrderStatus;
	const _initNotes = data.order.notes ?? '';

	let selectedStatus = $state<OrderStatus>(_initStatus);
	let notes = $state(_initNotes);
	let showCancelConfirm = $state(false);

	let cur = $derived(data.store.currencySymbol);
	const money = (v: string | number) => `${cur} ${Number(v).toLocaleString()}`;
	const fmtDateTime = (d: string | Date) =>
		new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
	let itemCount = $derived(data.items.reduce((n, i) => n + i.quantity, 0));

	type OrderItemRow = typeof data.items[number];
	const items: OrderItemRow[] = data.items;

	function handleStatusChange(e: Event) {
		const val = (e.target as HTMLSelectElement).value as OrderStatus;
		selectedStatus = val;
		showCancelConfirm = val === 'cancelled';
	}
</script>

<div class="adm-page">
	<div class="adm-head">
		<div>
			<a href="/admin/orders" class="adm-back">← Back to orders</a>
			<div class="flex flex-wrap items-center gap-3">
				<h1 class="adm-title adm-mono" style="font-size:1.5rem;">#{data.order.orderNumber}</h1>
				<span class="adm-badge {orderStatusBadge(data.order.status)}">{titleCase(data.order.status)}</span>
			</div>
			<p class="adm-sub">
				Placed {fmtDateTime(data.order.createdAt)} · {paymentLabel(data.order.paymentMethod)} ·
				{itemCount} item{itemCount === 1 ? '' : 's'}
			</p>
		</div>
		<div class="adm-actions">
			<span class="adm-small">Order total</span>
			<span class="text-xl font-bold">{money(data.order.total)}</span>
		</div>
	</div>

	{#if form?.error}
		<div class="adm-alert adm-alert--red">{form.error}</div>
	{/if}
	{#if form && 'emailed' in form && form.emailed}
		<div class="adm-alert adm-alert--green">Email sent to the customer.</div>
	{:else if form?.success}
		<div class="adm-alert adm-alert--green">Order updated.</div>
	{/if}

	<div class="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
		<!-- Left column -->
		<div class="lg:col-span-2 flex flex-col gap-5">
			<!-- Customer -->
			<section class="adm-card">
				<div class="adm-card-head"><h2 class="adm-card-title">Customer</h2></div>
				<div class="adm-card-body">
					<dl class="adm-dl adm-dl--2">
						<div>
							<dt>Name</dt>
							<dd class="font-semibold">{data.order.customerName}</dd>
						</div>
						<div>
							<dt>Phone</dt>
							<dd><a href="tel:{data.order.customerPhone}" class="adm-link">{data.order.customerPhone}</a></dd>
						</div>
						<div class="adm-span-2">
							<dt>Email</dt>
							<dd>
								{#if data.order.customerEmail}
									<a href="mailto:{data.order.customerEmail}" class="adm-link">{data.order.customerEmail}</a>
								{:else}
									<span class="adm-muted">Not provided</span>
								{/if}
							</dd>
						</div>
						<div class="adm-span-2">
							<dt>Shipping address</dt>
							<dd class="whitespace-pre-line">{data.order.shippingAddress}</dd>
						</div>
					</dl>
				</div>
			</section>

			<!-- Items + totals -->
			<section class="adm-card">
				<div class="adm-card-head">
					<h2 class="adm-card-title">Items</h2>
					<span class="adm-small">{itemCount} item{itemCount === 1 ? '' : 's'}</span>
				</div>
				<ul class="divide-y divide-[var(--color-border)]">
					{#each items as item}
						<li class="flex items-center gap-4 px-5 py-3.5">
							{#if item.imageUrl}
								<img src={mediaUrl(item.imageUrl)} alt={item.productTitle} class="adm-thumb" style="width:52px;height:52px;" />
							{:else}
								<span class="adm-thumb adm-thumb--empty" style="width:52px;height:52px;">No image</span>
							{/if}
							<div class="flex-1 min-w-0">
								<div class="font-semibold truncate">{item.productTitle}</div>
								{#if item.variantLabel}<div class="adm-small">{item.variantLabel}</div>{/if}
								<div class="adm-small mt-0.5">{item.quantity} × {money(item.unitPrice)}</div>
							</div>
							<div class="font-semibold tabular-nums whitespace-nowrap">{money(item.subtotal)}</div>
						</li>
					{/each}
				</ul>
				<dl class="border-t border-[var(--color-border)] px-5 py-4 space-y-2 text-sm bg-[#fafafa] rounded-b-[10px]">
					<div class="flex justify-between">
						<dt class="adm-muted">Subtotal</dt>
						<dd class="tabular-nums">{money(data.order.subtotal)}</dd>
					</div>
					<div class="flex justify-between">
						<dt class="adm-muted">Shipping</dt>
						<dd class="tabular-nums">{money(data.order.shippingFee)}</dd>
					</div>
					<div class="flex justify-between">
						<dt class="adm-muted">{data.store.taxLabel || 'Tax'}</dt>
						<dd class="tabular-nums">{money(data.order.taxAmount)}</dd>
					</div>
					{#if parseFloat(data.order.discountAmount) > 0}
						<div class="flex justify-between text-green-700">
							<dt>Discount {data.order.discountCodeId ? `(${data.order.discountCodeId})` : ''}</dt>
							<dd class="tabular-nums">−{money(data.order.discountAmount)}</dd>
						</div>
					{/if}
					<div class="flex justify-between items-baseline font-bold text-base border-t border-[var(--color-border)] pt-3 mt-1">
						<dt>Total</dt>
						<dd class="tabular-nums">{money(data.order.total)}</dd>
					</div>
				</dl>
			</section>
		</div>

		<!-- Right column -->
		<div class="flex flex-col gap-5">
			<!-- Status + notes (one form so a single button saves both) -->
			<section class="adm-card">
				<div class="adm-card-head"><h2 class="adm-card-title">Update order</h2></div>
				<form
					method="POST"
					action="?/updateStatus"
					class="adm-card-body flex flex-col gap-3"
					use:enhance={() => {
						return async ({ result, update }) => {
							await update({ reset: false });
							// Sync dropdown to the newly saved status returned by the action
							if (result.type === 'success' && result.data && 'status' in result.data) {
								selectedStatus = result.data.status as OrderStatus;
								showCancelConfirm = false;
							}
						};
					}}
				>
					<div class="adm-field">
						<label for="order-status">Status</label>
						{#if data.order.status === 'cancelled'}
							<!-- A disabled select isn't submitted; keep the status in the form so notes can still be saved -->
							<input type="hidden" name="status" value="cancelled" />
						{/if}
						<select
							id="order-status"
							name="status"
							bind:value={selectedStatus}
							onchange={handleStatusChange}
							disabled={data.order.status === 'cancelled'}
							class="w-full text-sm disabled:bg-[var(--color-surface-2)] disabled:text-[var(--color-text-muted)]"
						>
							{#each ALL_STATUSES as s}
								<option value={s}>{titleCase(s)}</option>
							{/each}
						</select>
					</div>

					{#if data.order.status === 'cancelled'}
						<div class="adm-alert adm-alert--gray text-xs">
							This order is cancelled. Its items were returned to stock and the status can no longer be changed.
						</div>
					{:else if showCancelConfirm}
						<div class="adm-alert adm-alert--amber text-xs">
							Cancelling will return this order's items to stock, and a cancelled order can't be changed afterwards.
						</div>
					{/if}

					<div class="adm-field">
						<label for="order-notes">Internal notes</label>
						<textarea id="order-notes" name="notes" rows="4" bind:value={notes} class="w-full text-sm" placeholder="Only you can see these notes…"></textarea>
					</div>

					<button type="submit" class="btn btn-primary w-full">Save changes</button>
				</form>
			</section>

			<!-- Contact the customer -->
			<section class="adm-card">
				<div class="adm-card-head"><h2 class="adm-card-title">Contact customer</h2></div>
				<div class="adm-card-body flex flex-col gap-3">
					{#if data.waUrl}
						<a href={data.waUrl} target="_blank" rel="noopener noreferrer" class="btn btn-success w-full">
							<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.549 4.116 1.516 5.843L.057 23.428a.5.5 0 00.614.614l5.601-1.463A11.937 11.937 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.795 9.795 0 01-4.999-1.371l-.358-.213-3.716.971.991-3.625-.234-.372A9.796 9.796 0 012.182 12C2.182 6.566 6.566 2.182 12 2.182S21.818 6.566 21.818 12 17.434 21.818 12 21.818z"/></svg>
							Send WhatsApp confirmation
						</a>
					{/if}

					<!-- Email (manual; the owner decides if and when) -->
					{#if data.order.customerEmail}
						<form method="POST" action="?/emailCustomer" use:enhance>
							<button type="submit" class="btn btn-secondary w-full">
								<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
								Email current status
							</button>
						</form>
						<p class="adm-small">
							Sends the current status (<strong>{titleCase(data.order.status)}</strong>) to {data.order.customerEmail}.
							Nothing is sent automatically when you change the status.
						</p>
						{#if data.notifications.length}
							<div>
								<p class="adm-label mb-1.5">Emails sent</p>
								<ul class="flex flex-col gap-1.5 text-xs">
									{#each data.notifications as n (n.id)}
										<li class="flex items-center justify-between gap-2">
											<span class="adm-muted">{fmtDateTime(n.createdAt)} · {titleCase(n.status)}</span>
											{#if n.result === 'sent'}
												<span class="adm-badge adm-badge--green">Sent</span>
											{:else}
												<span class="adm-badge adm-badge--red" title={n.error ?? ''}>Failed</span>
											{/if}
										</li>
									{/each}
								</ul>
							</div>
						{/if}
					{:else}
						<p class="adm-small">The customer didn't provide an email address for this order.</p>
					{/if}
				</div>
			</section>

			<!-- Order metadata -->
			<section class="adm-card">
				<div class="adm-card-head"><h2 class="adm-card-title">Order info</h2></div>
				<div class="adm-card-body">
					<dl class="adm-dl">
						<div>
							<dt>Payment method</dt>
							<dd class="font-semibold">{paymentLabel(data.order.paymentMethod)}</dd>
						</div>
						<div>
							<dt>Placed</dt>
							<dd>{fmtDateTime(data.order.createdAt)}</dd>
						</div>
						<div>
							<dt>Last updated</dt>
							<dd>{fmtDateTime(data.order.updatedAt)}</dd>
						</div>
						<div>
							<dt>WhatsApp confirmation sent</dt>
							<dd>{data.order.whatsappSent ? 'Yes' : 'No'}</dd>
						</div>
					</dl>
				</div>
			</section>
		</div>
	</div>
</div>
