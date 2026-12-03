<script lang="ts">
	import type { PageData } from './$types';
	import { orderStatusBadge, titleCase } from '$lib/adminUi';

	let { data }: { data: PageData } = $props();

	const STATUSES = ['all', 'pending', 'processing', 'dispatched', 'completed', 'cancelled'];

	let currentStatus = $derived(data.filters.status || 'all');
	let hasFilters = $derived(!!(data.filters.from || data.filters.to || data.filters.search));
	let currency = $derived(data.store?.currencySymbol ?? 'Rs.');

	function buildUrl(overrides: Record<string, string | number>) {
		const params = new URLSearchParams({
			status: data.filters.status,
			from: data.filters.from,
			to: data.filters.to,
			search: data.filters.search,
			page: String(data.page)
		});
		for (const [k, v] of Object.entries(overrides)) {
			if (v === '' || v === undefined) {
				params.delete(k);
			} else {
				params.set(k, String(v));
			}
		}
		for (const [k, v] of [...params.entries()]) if (v === '') params.delete(k);
		return `/admin/orders?${params.toString()}`;
	}
</script>

<div class="adm-page">
	<div class="adm-head">
		<div>
			<h1 class="adm-title">Orders</h1>
			<p class="adm-sub">Every order placed in your store. Open one to update its status or contact the customer.</p>
		</div>
	</div>

	<!-- Status tabs -->
	<nav class="adm-tabs" aria-label="Filter by status">
		{#each STATUSES as s}
			<a href={buildUrl({ status: s === 'all' ? '' : s, page: 1 })} class="adm-tab" class:adm-tab--on={currentStatus === s}
				aria-current={currentStatus === s ? 'page' : undefined}>
				{titleCase(s)}
			</a>
		{/each}
	</nav>

	<!-- Search + date filters -->
	<form method="GET" class="adm-toolbar">
		{#if data.filters.status}<input type="hidden" name="status" value={data.filters.status} />{/if}
		<div class="adm-field adm-search">
			<label for="search">Search</label>
			<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
				<circle cx="11" cy="11" r="7" /><line x1="20" y1="20" x2="16.65" y2="16.65" />
			</svg>
			<input type="text" id="search" name="search" value={data.filters.search} placeholder="Order ref or customer name" />
		</div>
		<div class="adm-field">
			<label for="from">From</label>
			<input type="date" id="from" name="from" value={data.filters.from} />
		</div>
		<div class="adm-field">
			<label for="to">To</label>
			<input type="date" id="to" name="to" value={data.filters.to} />
		</div>
		<div class="adm-toolbar-actions">
			{#if hasFilters}<a href={buildUrl({ from: '', to: '', search: '', page: 1 })} class="btn btn-secondary">Clear</a>{/if}
			<button type="submit" class="btn btn-primary">Apply</button>
		</div>
	</form>

	<!-- Table -->
	<div class="adm-table-wrap">
		<table class="adm-table">
			<thead>
				<tr>
					<th>Order</th>
					<th>Customer</th>
					<th>Date</th>
					<th>Status</th>
					<th class="adm-num">Total</th>
					<th class="adm-num"><span class="sr-only">Actions</span></th>
				</tr>
			</thead>
			<tbody>
				{#each data.orders as order}
					<tr>
						<td>
							<a href="/admin/orders/{order.id}" class="adm-link adm-mono">#{order.orderNumber}</a>
						</td>
						<td>
							<div class="adm-strong">{order.customerName}</div>
							{#if order.customerEmail}<div class="adm-small">{order.customerEmail}</div>{/if}
						</td>
						<td class="adm-muted">{new Date(order.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
						<td><span class="adm-badge {orderStatusBadge(order.status)}">{titleCase(order.status)}</span></td>
						<td class="adm-num adm-strong">{currency} {Number(order.total).toLocaleString()}</td>
						<td class="adm-num"><a href="/admin/orders/{order.id}" class="btn btn-secondary btn-sm">View</a></td>
					</tr>
				{:else}
					<tr>
						<td colspan="6">
							<div class="adm-empty">
								<span class="adm-empty-icon" aria-hidden="true">
									<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>
								</span>
								<p class="adm-empty-title">No orders found</p>
								<p>{currentStatus !== 'all' || hasFilters ? 'Try another status or clear the filters.' : 'Orders appear here as soon as customers check out.'}</p>
							</div>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<!-- Pagination -->
	{#if data.hasPrev || data.hasNext}
		<div class="adm-pager">
			<span>Page {data.page}</span>
			<div class="adm-pager-btns">
				{#if data.hasPrev}<a href={buildUrl({ page: data.page - 1 })} class="btn btn-secondary btn-sm">← Previous</a>{/if}
				{#if data.hasNext}<a href={buildUrl({ page: data.page + 1 })} class="btn btn-secondary btn-sm">Next →</a>{/if}
			</div>
		</div>
	{/if}
</div>
