<script lang="ts">
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let selected = $state<string[]>([]);
	let deleteConfirm = $state<string | null>(null);
	let deleteAllConfirm = $state(false);

	const TABS = ['all', 'pending', 'approved', 'hidden'] as const;

	function tabLabel(t: string) {
		if (t === 'pending') return 'Pending Approval';
		if (t === 'hidden') return 'Hidden';
		return t.charAt(0).toUpperCase() + t.slice(1);
	}

	function tabHref(t: string) {
		return `/admin/reviews?status=${t === 'hidden' ? 'pending' : t}`;
	}

	// Map API hidden=pending logic: "hidden" tab shows pending (not approved)
	const currentTab = $derived(data.status === 'pending' ? 'hidden' : data.status);

	function toggleAll(e: Event) {
		const checked = (e.target as HTMLInputElement).checked;
		selected = checked ? data.reviews.map((r) => r.id) : [];
	}

	function toggleOne(id: string) {
		if (selected.includes(id)) {
			selected = selected.filter((x) => x !== id);
		} else {
			selected = [...selected, id];
		}
	}

	function stars(rating: number) {
		return '★'.repeat(rating) + '☆'.repeat(5 - rating);
	}
</script>

<div class="adm-page">
	<div class="adm-head">
		<div>
			<h1 class="adm-title">Reviews</h1>
			<p class="adm-sub">Customer reviews appear on your product pages once you approve them.</p>
		</div>
	</div>

	{#if form?.success}
		<div class="adm-alert adm-alert--green">Done.</div>
	{/if}

	<!-- Status tabs -->
	<nav class="adm-tabs" aria-label="Filter by status">
		{#each TABS as tab}
			<a href={tabHref(tab)} class="adm-tab" class:adm-tab--on={currentTab === tab} aria-current={currentTab === tab ? 'page' : undefined}>
				{tabLabel(tab)}
			</a>
		{/each}
	</nav>

	<!-- Bulk actions -->
	{#if selected.length > 0}
		<div class="adm-toolbar" style="align-items:center;">
			<span class="adm-strong text-sm">{selected.length} selected</span>
			<div class="adm-toolbar-actions">
				{#if deleteAllConfirm}
					<form method="POST" action="?/deleteAll" class="flex items-center gap-2">
						{#each selected as id}
							<input type="hidden" name="ids" value={id} />
						{/each}
						<span class="text-sm text-red-700">Delete {selected.length} review{selected.length === 1 ? '' : 's'}?</span>
						<button type="submit" class="btn btn-danger btn-sm">Yes, delete</button>
						<button type="button" onclick={() => (deleteAllConfirm = false)} class="btn btn-secondary btn-sm">Cancel</button>
					</form>
				{:else}
					<form method="POST" action="?/approveAll">
						{#each selected as id}
							<input type="hidden" name="ids" value={id} />
						{/each}
						<button type="submit" class="btn btn-success btn-sm">Approve selected</button>
					</form>
					<button type="button" onclick={() => (deleteAllConfirm = true)} class="btn btn-delete btn-sm">Delete selected</button>
				{/if}
			</div>
		</div>
	{/if}

	<div class="adm-table-wrap">
		<table class="adm-table">
			<thead>
				<tr>
					<th style="width:1%;">
						<input
							type="checkbox"
							aria-label="Select all"
							onchange={toggleAll}
							checked={selected.length === data.reviews.length && data.reviews.length > 0}
						/>
					</th>
					<th>Product</th>
					<th>Customer</th>
					<th>Rating</th>
					<th>Review</th>
					<th>Date</th>
					<th>Status</th>
					<th class="adm-num"><span class="sr-only">Actions</span></th>
				</tr>
			</thead>
			<tbody>
				{#each data.reviews as review}
					<tr>
						<td>
							<input
								type="checkbox"
								aria-label="Select review by {review.reviewerName}"
								checked={selected.includes(review.id)}
								onchange={() => toggleOne(review.id)}
							/>
						</td>
						<td class="adm-strong">{review.productTitle ?? '—'}</td>
						<td>{review.reviewerName}</td>
						<td class="whitespace-nowrap" style="color:#f59e0b;" aria-label="{review.rating} out of 5">{stars(review.rating)}</td>
						<td class="adm-muted" style="max-width:22rem;"><p class="line-clamp-2 m-0">{review.body ?? '—'}</p></td>
						<td class="adm-muted whitespace-nowrap">{new Date(review.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
						<td>
							<span class="adm-badge {review.status === 'approved' ? 'adm-badge--green' : 'adm-badge--gray'}">
								{review.status === 'approved' ? 'Approved' : 'Hidden'}
							</span>
						</td>
						<td>
							<div class="adm-row-actions">
								{#if review.status !== 'approved'}
									<form method="POST" action="?/approve">
										<input type="hidden" name="id" value={review.id} />
										<button type="submit" class="btn btn-success btn-sm">Approve</button>
									</form>
								{:else}
									<form method="POST" action="?/hide">
										<input type="hidden" name="id" value={review.id} />
										<button type="submit" class="btn btn-secondary btn-sm">Hide</button>
									</form>
								{/if}

								{#if deleteConfirm === review.id}
									<form method="POST" action="?/delete" class="flex items-center gap-1">
										<input type="hidden" name="id" value={review.id} />
										<span class="text-red-600 text-xs">Sure?</span>
										<button type="submit" class="btn btn-danger btn-sm">Yes</button>
										<button type="button" onclick={() => (deleteConfirm = null)} class="btn btn-secondary btn-sm">No</button>
									</form>
								{:else}
									<button type="button" onclick={() => (deleteConfirm = review.id)} class="btn btn-delete btn-sm">Delete</button>
								{/if}
							</div>
						</td>
					</tr>
				{:else}
					<tr>
						<td colspan="8">
							<div class="adm-empty">
								<span class="adm-empty-icon" aria-hidden="true">
									<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
								</span>
								<p class="adm-empty-title">No reviews here</p>
								<p>New reviews from customers will show up in this list.</p>
							</div>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
