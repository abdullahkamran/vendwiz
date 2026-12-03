<script lang="ts">
	import ProductTile from './ProductTile.svelte';
	let { variant = 'product' }: { variant?: 'product' | 'whatsapp' } = $props();
</script>

<!-- A phone showing either a product page or the WhatsApp order confirmation -->
<div class="w-[200px] rounded-[2rem] border-[6px] border-[#1a1a2e] bg-[#1a1a2e] shadow-[0_30px_60px_-15px_rgba(26,26,46,0.5)] select-none">
	<div class="relative overflow-hidden rounded-[1.6rem] bg-white">
		<div class="absolute top-1.5 left-1/2 z-10 h-4 w-16 -translate-x-1/2 rounded-full bg-[#1a1a2e]"></div>
		{#if variant === 'product'}
			<ProductTile hue={28} shape="bag" />
			<div class="p-3">
				<p class="text-[9px] text-gray-400">Bags</p>
				<p class="text-xs font-bold">Canvas Tote</p>
				<div class="mt-0.5 flex items-center gap-1 text-[9px]"><span class="text-amber-500">★★★★★</span><span class="text-gray-400">(24)</span></div>
				<p class="mt-1 text-sm font-bold">Rs 2,400</p>
				<div class="mt-2 flex gap-1">
					{#each ['S', 'M', 'L'] as s, i}<span class="rounded border px-2 py-0.5 text-[9px] {i === 1 ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200'}">{s}</span>{/each}
				</div>
				<div class="mt-3 rounded-full bg-[#1a1a2e] py-2 text-center text-[10px] font-semibold text-white">Add to cart</div>
			</div>
		{:else}
			<div class="bg-[#075e54] px-3 pt-7 pb-2 text-[10px] font-semibold text-white">Saffron &amp; Co.</div>
			<div class="space-y-2 bg-[#ece5dd] p-2.5 pb-6">
				<div class="max-w-[90%] rounded-lg rounded-tl-none bg-white p-2 text-[9px] leading-snug shadow-sm">
					Hi Ayesha! 👋 Thanks for your order <b>#1042</b>.<br /><br />
					1× Canvas Tote (M)<br />1× Ceramic Mug<br /><b>Total: Rs 4,550</b><br /><br />
					We'll confirm delivery shortly.
					<span class="block text-right text-[8px] text-gray-400">10:42</span>
				</div>
				<div class="ml-auto max-w-[70%] rounded-lg rounded-tr-none bg-[#dcf8c6] p-2 text-[9px] shadow-sm">
					Perfect, thank you! 🙌<span class="block text-right text-[8px] text-gray-400">10:43 ✓✓</span>
				</div>
				<div class="max-w-[80%] rounded-lg rounded-tl-none bg-white p-2 text-[9px] shadow-sm">
					Your order is on its way 🚚<span class="block text-right text-[8px] text-gray-400">14:05</span>
				</div>
			</div>
		{/if}
	</div>
</div>
