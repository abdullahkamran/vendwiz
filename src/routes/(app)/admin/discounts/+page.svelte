<script lang="ts">
	import { enhance } from '$app/forms';
	import ConfirmDialog from '$lib/components/admin/ConfirmDialog.svelte';
	import type { PageData, ActionData } from './$types';
	import type { DiscountCode } from '$lib/types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// Deleting asks first; the dialog's confirm button submits the single hidden delete form below
	let deleteTarget = $state<DiscountCode | null>(null);
	let deleteForm = $state<HTMLFormElement | null>(null);

	function getStatus(d: DiscountCode): { label: string; cls: string } {
		if (!d.isActive) return { label: 'Inactive', cls: 'adm-badge--gray' };
		if (d.expiresAt && new Date(d.expiresAt) < new Date())
			return { label: 'Expired', cls: 'adm-badge--red' };
		return { label: 'Active', cls: 'adm-badge--green' };
	}

	function formatDate(d: Date | null | undefined): string {
		if (!d) return '—';
		return new Date(d).toLocaleDateString('en-PK', { year: 'numeric', month: 'short', day: 'numeric' });
	}
</script>

<div class="adm-page" style="max-width:1000px;">
	<div class="adm-head">
		<div>
			<h1 class="adm-title">Discount codes</h1>
			<p class="adm-sub">Codes customers can enter at checkout for money off their order.</p>
		</div>
		<div class="adm-actions">
			<a href="/admin/discounts/new" class="btn btn-primary">+ New discount</a>
		</div>
	</div>

	{#if form?.error}
		<div class="adm-alert adm-alert--red">{form.error}</div>
	{/if}

	<div class="adm-table-wrap">
		{#if data.discounts.length === 0}
			<div class="adm-empty">
				<span class="adm-empty-icon" aria-hidden="true">
					<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><line x1="7" y1="7" x2="7.01" y2="7" /></svg>
				</span>
				<p class="adm-empty-title">No discount codes yet</p>
				<p>Create a code to run a sale or reward loyal customers.</p>
				<a href="/admin/discounts/new" class="btn btn-primary btn-sm">Create your first discount</a>
			</div>
		{:else}
			<table class="adm-table">
				<thead>
					<tr>
						<th>Code</th>
						<th>Discount</th>
						<th>Min order</th>
						<th>Used</th>
						<th>Status</th>
						<th>Expires</th>
						<th class="adm-num"><span class="sr-only">Actions</span></th>
					</tr>
				</thead>
				<tbody>
					{#each data.discounts as d (d.id)}
						{@const status = getStatus(d)}
						<tr>
							<td><span class="adm-mono adm-strong">{d.code}</span></td>
							<td>
								<span class="adm-strong">
									{d.type === 'percentage'
										? `${parseFloat(d.value)}% off`
										: `${data.store.currencySymbol} ${parseFloat(d.value).toLocaleString()} off`}
								</span>
							</td>
							<td class="adm-muted">
								{d.minOrderAmount ? `${data.store.currencySymbol} ${parseFloat(d.minOrderAmount).toLocaleString()}` : '—'}
							</td>
							<td class="adm-muted">{d.usageCount}{d.usageLimit ? ` / ${d.usageLimit}` : ''}</td>
							<td><span class="adm-badge {status.cls}">{status.label}</span></td>
							<td class="adm-muted">{formatDate(d.expiresAt)}</td>
							<td>
								<div class="adm-row-actions">
									<!-- Toggle active -->
									<form method="POST" action="?/toggleDiscount" use:enhance>
										<input type="hidden" name="id" value={d.id} />
										<input type="hidden" name="isActive" value={String(d.isActive)} />
										<button type="submit" class="btn btn-secondary btn-sm" title={d.isActive ? 'Deactivate' : 'Activate'}>
											{d.isActive ? 'Deactivate' : 'Activate'}
										</button>
									</form>
									<a href="/admin/discounts/{d.id}" class="btn btn-secondary btn-sm">Edit</a>
									<button type="button" class="btn btn-delete btn-sm" onclick={() => (deleteTarget = d)}>Delete</button>
								</div>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</div>
</div>

<!-- One shared form does the actual delete once the dialog is confirmed -->
<form method="POST" action="?/deleteDiscount" use:enhance bind:this={deleteForm} class="hidden">
	<input type="hidden" name="id" value={deleteTarget?.id ?? ''} />
</form>

<ConfirmDialog
	open={deleteTarget !== null}
	title="Delete discount code"
	message={deleteTarget
		? `Delete ${deleteTarget.code}? Past orders that used it keep their discount amount. This cannot be undone.`
		: ''}
	confirmLabel="Delete"
	variant="danger"
	onconfirm={() => {
		deleteForm?.requestSubmit();
		deleteTarget = null;
	}}
	oncancel={() => (deleteTarget = null)}
/>
