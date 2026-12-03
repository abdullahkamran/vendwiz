<script lang="ts">
	import ProductTile from './ProductTile.svelte';
</script>

<!-- Admin: adding a product -->
<div class="bg-white p-4 text-[#212529] select-none">
	<div class="mb-3 flex items-center justify-between">
		<p class="text-xs font-semibold">New product</p>
		<div class="flex gap-1.5">
			<span class="rounded-md border border-gray-200 px-2 py-1 text-[9px]">Save draft</span>
			<span class="rounded-md bg-[#e94560] px-2 py-1 text-[9px] font-semibold text-white">Publish</span>
		</div>
	</div>
	<div class="grid grid-cols-5 gap-3">
		<div class="col-span-3 space-y-2">
			<div><p class="mb-0.5 text-[9px] text-gray-500">Title</p><div class="rounded-md border border-[#e94560] px-2 py-1.5 text-[10px] ring-2 ring-[#e94560]/15">Canvas Tote<span class="animate-pulse">|</span></div></div>
			<div class="grid grid-cols-2 gap-2">
				<div><p class="mb-0.5 text-[9px] text-gray-500">Price</p><div class="rounded-md border border-gray-200 px-2 py-1.5 text-[10px]">Rs 2,400</div></div>
				<div><p class="mb-0.5 text-[9px] text-gray-500">Stock</p><div class="rounded-md border border-gray-200 px-2 py-1.5 text-[10px]">40</div></div>
			</div>
			<div><p class="mb-0.5 text-[9px] text-gray-500">Category</p><div class="rounded-md border border-gray-200 px-2 py-1.5 text-[10px]">Bags ▾</div></div>
			<div>
				<p class="mb-0.5 text-[9px] text-gray-500">Variants</p>
				<div class="flex gap-1">{#each ['Size: S', 'M', 'L', 'Colour: Sand', 'Olive'] as v}<span class="rounded-full bg-gray-100 px-2 py-0.5 text-[9px]">{v}</span>{/each}</div>
			</div>
		</div>
		<div class="col-span-2">
			<p class="mb-0.5 text-[9px] text-gray-500">Images</p>
			<ProductTile hue={28} shape="bag" class="rounded-md" />
			<div class="mt-1.5 grid grid-cols-3 gap-1">
				<ProductTile hue={90} shape="bag" class="rounded" />
				<ProductTile hue={340} shape="bag" class="rounded" />
				<div class="flex aspect-square items-center justify-center rounded border border-dashed border-gray-300 text-sm text-gray-400">+</div>
			</div>
		</div>
	</div>
</div>
