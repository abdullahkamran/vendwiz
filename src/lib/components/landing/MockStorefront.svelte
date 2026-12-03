<script lang="ts">
	import ProductTile from './ProductTile.svelte';
	const items = [
		{ name: 'Canvas Tote', price: 'Rs 2,400', hue: 28, shape: 'bag' },
		{ name: 'Ceramic Mug', price: 'Rs 1,150', hue: 200, shape: 'mug' },
		{ name: 'Glass Bottle', price: 'Rs 1,800', hue: 150, shape: 'bottle' },
		{ name: 'Desk Lamp', price: 'Rs 5,900', hue: 45, shape: 'lamp' }
	] as const;
</script>

<!-- A sample storefront home page -->
<div class="bg-white text-[#1a1a1a] select-none">
	<div class="bg-[#1a1a2e] py-1 text-center text-[9px] tracking-wide text-white">Free delivery on orders over Rs 3,000</div>
	<div class="flex items-center justify-between border-b border-gray-100 px-4 py-2.5">
		<span class="text-sm font-bold tracking-tight">Saffron&nbsp;&amp;&nbsp;Co.</span>
		<div class="hidden gap-4 text-[10px] text-gray-500 sm:flex"><span>Shop</span><span>Categories</span><span>Reels</span><span>Track order</span></div>
		<div class="flex items-center gap-2">
			<span class="h-5 w-20 rounded-full bg-gray-100"></span>
			<span class="relative flex size-5 items-center justify-center rounded-full bg-gray-900 text-[8px] text-white">2</span>
		</div>
	</div>
	<div class="grid grid-cols-5 items-center gap-3 bg-[#fdf2ec] px-5 py-5">
		<div class="col-span-3">
			<p class="text-[9px] font-semibold uppercase tracking-widest text-[#e94560]">New collection</p>
			<p class="mt-1 text-lg leading-tight font-bold">Everyday goods,<br />made by hand.</p>
			<span class="mt-3 inline-block rounded-full bg-[#1a1a2e] px-3 py-1 text-[9px] font-semibold text-white">Shop now</span>
		</div>
		<ProductTile hue={18} shape="bag" ratio="aspect-[4/3]" class="col-span-2 rounded-lg" />
	</div>
	<div class="px-4 pt-4 pb-5">
		<div class="mb-2 flex items-baseline justify-between"><span class="text-[11px] font-semibold">Featured</span><span class="text-[9px] text-gray-400">View all →</span></div>
		<div class="grid grid-cols-4 gap-2.5">
			{#each items as p}
				<div>
					<ProductTile hue={p.hue} shape={p.shape} class="rounded-md" />
					<p class="mt-1.5 truncate text-[10px] font-medium">{p.name}</p>
					<p class="text-[9px] text-gray-500">{p.price}</p>
				</div>
			{/each}
		</div>
	</div>
</div>
