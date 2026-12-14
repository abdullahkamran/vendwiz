<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { enhance, deserialize } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { parseVideoSource, videoSourceLabel, videoThumb } from '$lib/utils/video';
	import { moveItem } from '$lib/utils/reorder';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	type Reel = PageData['reels'][number];

	// The list follows the server data, and is reordered locally while dragging
	let reels = $derived(data.reels);

	// Add / edit dialog: editingId === null means "add new"
	let dialogOpen = $state(false);
	let editingId = $state<string | null>(null);
	let productId = $state('');
	let videoUrl = $state('');
	let caption = $state('');
	let isPublished = $state(true);
	let saving = $state(false);
	let dialogError = $state('');
	let deleteConfirm = $state<string | null>(null);

	// Live feedback on the pasted link
	let linkSource = $derived(parseVideoSource(videoUrl));

	function openNew() {
		editingId = null;
		productId = '';
		videoUrl = '';
		caption = '';
		isPublished = true;
		dialogError = '';
		dialogOpen = true;
	}

	function openEdit(reel: Reel) {
		editingId = reel.id;
		productId = reel.productId;
		videoUrl = reel.videoUrl;
		caption = reel.caption ?? '';
		isPublished = reel.isPublished;
		dialogError = '';
		dialogOpen = true;
	}

	function closeDialog() {
		if (saving) return;
		dialogOpen = false;
	}

	// Drag a row by its handle to change the order reels play in the storefront feed
	let dragIndex = $state<number | null>(null);
	let overIndex = $state<number | null>(null);
	let orderError = $state('');

	async function dropAt(to: number) {
		const from = dragIndex;
		dragIndex = null;
		overIndex = null;
		if (from === null || from === to) return;
		const previous = reels;
		reels = moveItem(reels, from, to);
		orderError = '';
		const body = new FormData();
		body.append('ids', reels.map((r) => r.id).join(','));
		try {
			const res = await fetch('?/reorder', { method: 'POST', body, headers: { 'x-sveltekit-action': 'true' } });
			const result = deserialize(await res.text());
			if (result.type !== 'success') throw new Error();
			await invalidateAll();
		} catch {
			reels = previous;
			orderError = 'Could not save the new order. Please try again.';
		}
	}
</script>

<div class="adm-page">
	<div class="adm-head">
		<div>
			<h1 class="adm-title">Reels</h1>
			<p class="adm-sub">
				Short product videos shown in your store's Reels feed. Paste a YouTube or YouTube Shorts link and pick the
				product it shows. Shoppers see the price and can jump straight to the product. Drag a row by its handle to
				change the order.
			</p>
		</div>
		<div class="adm-actions">
			<button type="button" class="btn btn-primary" onclick={openNew}>+ Add reel</button>
		</div>
	</div>

	{#if form?.success && !dialogOpen}
		<div class="adm-alert adm-alert--green">{form.success}</div>
	{/if}
	{#if form?.error && !dialogOpen}
		<div class="adm-alert adm-alert--red">{form.error}</div>
	{/if}
	{#if orderError}
		<div class="adm-alert adm-alert--red">{orderError}</div>
	{/if}

	<!-- Reels list -->
	<div class="adm-table-wrap">
		{#if reels.length === 0}
			<div class="adm-empty">
				<span class="adm-empty-icon" aria-hidden="true">
					<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M10 9v6l5-3z" /></svg>
				</span>
				<p class="adm-empty-title">No reels yet</p>
				<p>Add your first product video.</p>
				<button type="button" class="btn btn-primary btn-sm" onclick={openNew}>+ Add reel</button>
			</div>
		{:else}
			<table class="adm-table">
				<thead>
					<tr>
						<th class="drag-col"><span class="sr-only">Drag to reorder</span></th>
						<th>Video</th>
						<th>Product</th>
						<th>Caption</th>
						<th>Status</th>
						<th class="adm-num"><span class="sr-only">Actions</span></th>
					</tr>
				</thead>
				<tbody>
					{#each reels as reel, i (reel.id)}
						{@const src = parseVideoSource(reel.videoUrl)}
						{@const thumb = src ? videoThumb(src) : null}
						<tr
							draggable="true"
							class:dragging={dragIndex === i}
							class:drop-target={overIndex === i && dragIndex !== i}
							ondragstart={(e) => { dragIndex = i; e.dataTransfer?.setData('text/plain', reel.id); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; }}
							ondragover={(e) => { e.preventDefault(); overIndex = i; }}
							ondragleave={() => { if (overIndex === i) overIndex = null; }}
							ondrop={(e) => { e.preventDefault(); dropAt(i); }}
							ondragend={() => { dragIndex = null; overIndex = null; }}
						>
							<td class="drag-col"><span class="drag-handle" title="Drag to reorder" aria-hidden="true">⠿</span></td>
							<td>
								<a href={reel.videoUrl} target="_blank" rel="noopener" class="flex items-center gap-3">
									{#if thumb}
										<img src={thumb} alt="" class="adm-thumb" style="width:40px;height:56px;" />
									{:else}
										<span class="adm-thumb adm-thumb--empty" style="width:40px;height:56px;font-size:1rem;">&#9654;</span>
									{/if}
									<span class="adm-small">{videoSourceLabel(src)}</span>
								</a>
							</td>
							<td class="adm-strong">{reel.productTitle ?? '—'}</td>
							<td class="adm-muted" style="max-width:20rem;"><p class="line-clamp-2 m-0">{reel.caption ?? '—'}</p></td>
							<td>
								<span class="adm-badge {reel.isPublished ? 'adm-badge--green' : 'adm-badge--gray'}">
									{reel.isPublished ? 'Live' : 'Hidden'}
								</span>
							</td>
							<td>
								<div class="adm-row-actions">
									<button type="button" class="btn btn-secondary btn-sm" onclick={() => openEdit(reel)}>Edit</button>
									<form method="POST" action="?/togglePublish" use:enhance>
										<input type="hidden" name="id" value={reel.id} />
										<input type="hidden" name="publish" value={reel.isPublished ? '0' : '1'} />
										<button type="submit" class="btn btn-secondary btn-sm">{reel.isPublished ? 'Hide' : 'Publish'}</button>
									</form>
									{#if deleteConfirm === reel.id}
										<form method="POST" action="?/delete" class="flex items-center gap-1" use:enhance={() => {
											return async ({ update }) => { deleteConfirm = null; await update(); };
										}}>
											<input type="hidden" name="id" value={reel.id} />
											<span class="text-red-600 text-xs">Sure?</span>
											<button type="submit" class="btn btn-danger btn-sm">Yes</button>
											<button type="button" class="btn btn-secondary btn-sm" onclick={() => (deleteConfirm = null)}>No</button>
										</form>
									{:else}
										<button type="button" class="btn btn-delete btn-sm" onclick={() => (deleteConfirm = reel.id)}>Delete</button>
									{/if}
								</div>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</div>
</div>

<!-- Add / edit dialog -->
{#if dialogOpen}
	<div class="modal-backdrop" onclick={closeDialog} onkeydown={(e) => e.key === 'Escape' && closeDialog()} role="presentation" tabindex="-1">
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="reel-dialog-title" tabindex="0" onclick={(e) => e.stopPropagation()}>
			<form
				method="POST"
				action={editingId ? '?/update' : '?/create'}
				use:enhance={() => {
					saving = true;
					dialogError = '';
					return async ({ result, update }) => {
						saving = false;
						if (result.type === 'failure') {
							dialogError = (result.data?.error as string) ?? 'Could not save the reel.';
							return;
						}
						if (result.type === 'success') dialogOpen = false;
						await update({ reset: false });
					};
				}}
			>
				<div class="modal-header">
					<h2 id="reel-dialog-title">{editingId ? 'Edit reel' : 'Add a reel'}</h2>
					<button type="button" class="btn-close" onclick={closeDialog} aria-label="Close">&times;</button>
				</div>
				{#if editingId}<input type="hidden" name="id" value={editingId} />{/if}

				<div class="modal-body">
					<div>
						<label class="block text-sm font-semibold text-[var(--color-text)] mb-1" for="reel-product">Product <span class="text-red-500">*</span></label>
						<select id="reel-product" name="productId" bind:value={productId} required class="w-full text-sm">
							<option value="" disabled>Select a product…</option>
							{#each data.products as p}
								<option value={p.id}>{p.title}</option>
							{/each}
						</select>
					</div>

					<div>
						<label class="block text-sm font-semibold text-[var(--color-text)] mb-1" for="reel-url">Video link <span class="text-red-500">*</span></label>
						<input
							id="reel-url"
							name="videoUrl"
							type="url"
							bind:value={videoUrl}
							required
							placeholder="https://www.youtube.com/shorts/…"
							class="w-full text-sm"
						/>
						{#if videoUrl.trim()}
							<p class="text-xs mt-1 {linkSource ? 'text-green-700' : 'text-red-600'}">
								{#if linkSource}
									✓ {videoSourceLabel(linkSource)} video detected
								{:else}
									Not a YouTube link. Use a youtube.com, youtu.be or YouTube Shorts link.
								{/if}
							</p>
						{/if}
					</div>

					<div>
						<label class="block text-sm font-semibold text-[var(--color-text)] mb-1" for="reel-caption">Caption <span class="font-normal adm-muted">(optional)</span></label>
						<input
							id="reel-caption"
							name="caption"
							type="text"
							maxlength="300"
							bind:value={caption}
							placeholder="e.g. New colours just dropped 🔥"
							class="w-full text-sm"
						/>
					</div>

					<label class="flex items-center gap-2 text-sm">
						<input type="checkbox" name="isPublished" bind:checked={isPublished} />
						Show on storefront
					</label>

					{#if dialogError}<p class="text-sm text-red-600 m-0">{dialogError}</p>{/if}
				</div>

				<div class="modal-footer">
					<button type="button" class="btn btn-secondary" onclick={closeDialog} disabled={saving}>Cancel</button>
					<button type="submit" class="btn btn-primary" disabled={saving}>
						{saving ? 'Saving…' : editingId ? 'Save changes' : 'Add reel'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}

<style>
	.drag-col { width: 2rem; padding-right: 0; }
	.drag-handle { cursor: grab; color: #9ca3af; font-size: 1.1rem; user-select: none; }
	tr[draggable='true']:active .drag-handle { cursor: grabbing; }
	tr.dragging { opacity: 0.4; }
	tr.drop-target td { box-shadow: inset 0 2px 0 var(--color-accent, #2563eb); }

	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.4);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 100;
		padding: 1rem;
	}
	.modal {
		background: #fff;
		border-radius: 10px;
		width: 520px;
		max-width: 100%;
		max-height: calc(100vh - 2rem);
		overflow-y: auto;
		box-shadow: 0 8px 32px rgba(0, 0, 0, 0.18);
	}
	.modal-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1.25rem 1.5rem 0;
	}
	.modal-header h2 { font-size: 1.1rem; font-weight: 700; margin: 0; }
	.btn-close {
		background: none;
		border: none;
		font-size: 1.5rem;
		color: var(--color-secondary);
		cursor: pointer;
		line-height: 1;
		padding: 0;
	}
	.modal-body {
		padding: 1.25rem 1.5rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	.modal-footer {
		padding: 1rem 1.5rem;
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
		border-top: 1px solid #f0f0f0;
	}
</style>
