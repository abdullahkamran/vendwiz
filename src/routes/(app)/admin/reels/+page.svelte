<script lang="ts">
	import type { PageData, ActionData } from './$types';
	import { enhance } from '$app/forms';
	import { parseVideoSource, videoSourceLabel, videoThumb } from '$lib/utils/video';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	type Reel = PageData['reels'][number];

	// Form state: editingId === null means "add new"
	let editingId = $state<string | null>(null);
	let productId = $state('');
	let videoUrl = $state('');
	let caption = $state('');
	let sortOrder = $state(0);
	let isPublished = $state(true);
	let saving = $state(false);
	let deleteConfirm = $state<string | null>(null);

	// Live feedback on the pasted link
	let linkSource = $derived(parseVideoSource(videoUrl));

	function resetForm() {
		editingId = null;
		productId = '';
		videoUrl = '';
		caption = '';
		sortOrder = data.reels.length;
		isPublished = true;
	}

	function startEdit(reel: Reel) {
		editingId = reel.id;
		productId = reel.productId;
		videoUrl = reel.videoUrl;
		caption = reel.caption ?? '';
		sortOrder = reel.sortOrder;
		isPublished = reel.isPublished;
		window.scrollTo({ top: 0, behavior: 'smooth' });
	}

	resetForm();
</script>

<div class="adm-page">
	<div class="adm-head">
		<div>
			<h1 class="adm-title">Reels</h1>
			<p class="adm-sub">
				Short product videos shown in your store's Reels feed. Paste a YouTube or YouTube Shorts link and pick the
				product it shows. Shoppers see the price and can jump straight to the product.
			</p>
		</div>
	</div>

	{#if form?.success}
		<div class="adm-alert adm-alert--green">{form.success}</div>
	{/if}
	{#if form?.error}
		<div class="adm-alert adm-alert--red">{form.error}</div>
	{/if}

	<!-- Add / edit form -->
	<form
		method="POST"
		action={editingId ? '?/update' : '?/create'}
		class="adm-card"
		use:enhance={() => {
			saving = true;
			return async ({ result, update }) => {
				await update({ reset: false });
				saving = false;
				if (result.type === 'success') resetForm();
			};
		}}
	>
		<div class="adm-card-head">
			<h2 class="adm-card-title">{editingId ? 'Edit reel' : 'Add a reel'}</h2>
			{#if editingId}<span class="adm-badge adm-badge--blue">Editing</span>{/if}
		</div>
		{#if editingId}<input type="hidden" name="id" value={editingId} />{/if}

		<div class="adm-card-body grid gap-4 md:grid-cols-2">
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

			<div class="md:col-span-2">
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

			<div>
				<label class="block text-sm font-semibold text-[var(--color-text)] mb-1" for="reel-order">Display order</label>
				<input id="reel-order" name="sortOrder" type="number" bind:value={sortOrder} class="w-32 text-sm" />
				<p class="adm-small mt-1">Lower numbers show first.</p>
			</div>

			<label class="flex items-center gap-2 text-sm self-center">
				<input type="checkbox" name="isPublished" bind:checked={isPublished} />
				Show on storefront
			</label>
		</div>

		<div class="flex gap-2 px-5 pb-5">
			<button type="submit" class="btn btn-primary" disabled={saving}>
				{saving ? 'Saving…' : editingId ? 'Save changes' : 'Add reel'}
			</button>
			{#if editingId}
				<button type="button" class="btn btn-secondary" onclick={resetForm}>Cancel</button>
			{/if}
		</div>
	</form>

	<!-- Reels list -->
	<div class="adm-table-wrap">
		{#if data.reels.length === 0}
			<div class="adm-empty">
				<span class="adm-empty-icon" aria-hidden="true">
					<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M10 9v6l5-3z" /></svg>
				</span>
				<p class="adm-empty-title">No reels yet</p>
				<p>Add your first product video above.</p>
			</div>
		{:else}
			<table class="adm-table">
				<thead>
					<tr>
						<th>Video</th>
						<th>Product</th>
						<th>Caption</th>
						<th class="adm-num">Order</th>
						<th>Status</th>
						<th class="adm-num"><span class="sr-only">Actions</span></th>
					</tr>
				</thead>
				<tbody>
					{#each data.reels as reel (reel.id)}
						{@const src = parseVideoSource(reel.videoUrl)}
						{@const thumb = src ? videoThumb(src) : null}
						<tr>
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
							<td class="adm-num adm-muted">{reel.sortOrder}</td>
							<td>
								<span class="adm-badge {reel.isPublished ? 'adm-badge--green' : 'adm-badge--gray'}">
									{reel.isPublished ? 'Live' : 'Hidden'}
								</span>
							</td>
							<td>
								<div class="adm-row-actions">
									<button type="button" class="btn btn-secondary btn-sm" onclick={() => startEdit(reel)}>Edit</button>
									<form method="POST" action="?/togglePublish" use:enhance>
										<input type="hidden" name="id" value={reel.id} />
										<input type="hidden" name="publish" value={reel.isPublished ? '0' : '1'} />
										<button type="submit" class="btn btn-secondary btn-sm">{reel.isPublished ? 'Hide' : 'Publish'}</button>
									</form>
									{#if deleteConfirm === reel.id}
										<form method="POST" action="?/delete" class="flex items-center gap-1" use:enhance={() => {
											return async ({ update }) => { deleteConfirm = null; if (editingId === reel.id) resetForm(); await update(); };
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
