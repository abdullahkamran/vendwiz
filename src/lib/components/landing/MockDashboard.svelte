<script lang="ts">
	const bars = [32, 45, 38, 60, 52, 74, 68, 88, 70, 95, 82, 100];
	const orders = [
		{ id: '#1042', name: 'Ayesha K.', total: 'Rs 4,550', status: 'Pending', tone: 'bg-amber-100 text-amber-700' },
		{ id: '#1041', name: 'Bilal R.', total: 'Rs 2,400', status: 'Dispatched', tone: 'bg-blue-100 text-blue-700' },
		{ id: '#1040', name: 'Sara M.', total: 'Rs 7,050', status: 'Completed', tone: 'bg-green-100 text-green-700' }
	];
	const nav = ['Dashboard', 'Orders', 'Products', 'Categories', 'Discounts', 'Analytics', 'Settings'];
</script>

<!-- The store owner's admin dashboard -->
<div class="flex bg-[#f8f9fa] text-[#212529] select-none">
	<aside class="hidden w-32 shrink-0 border-r border-gray-200 bg-white p-3 sm:block">
		<p class="mb-3 text-[11px] font-bold">VendWiz</p>
		{#each nav as item, i}
			<div class="mb-0.5 rounded-md px-2 py-1 text-[10px] {i === 0 ? 'bg-[#1a1a2e] text-white' : 'text-gray-500'}">{item}</div>
		{/each}
	</aside>
	<div class="min-w-0 flex-1 p-4">
		<div class="mb-3 flex items-center justify-between">
			<p class="text-xs font-semibold">Good morning, Saffron &amp; Co.</p>
			<span class="rounded-md bg-[#e94560] px-2 py-1 text-[9px] font-semibold text-white">+ Add product</span>
		</div>
		<div class="grid grid-cols-3 gap-2">
			{#each [['Orders today', '18', '+12%'], ['Sales this week', 'Rs 84,300', '+8%'], ['Low stock', '3 items', '']] as [k, v, d]}
				<div class="rounded-lg border border-gray-200 bg-white p-2.5">
					<p class="text-[9px] text-gray-500">{k}</p>
					<p class="mt-0.5 text-sm font-bold">{v}</p>
					{#if d}<p class="text-[9px] font-medium text-green-600">{d}</p>{:else}<p class="text-[9px] font-medium text-amber-600">Restock soon</p>{/if}
				</div>
			{/each}
		</div>
		<div class="mt-2 grid grid-cols-5 gap-2">
			<div class="col-span-2 rounded-lg border border-gray-200 bg-white p-2.5">
				<p class="text-[9px] text-gray-500">Sales, last 12 days</p>
				<div class="mt-2 flex h-16 items-end gap-1">
					{#each bars as h}<div class="flex-1 rounded-sm bg-[#1a1a2e]/80" style="height:{h}%"></div>{/each}
				</div>
			</div>
			<div class="col-span-3 rounded-lg border border-gray-200 bg-white p-2.5">
				<p class="mb-1.5 text-[9px] text-gray-500">Recent orders</p>
				{#each orders as o}
					<div class="flex items-center justify-between border-t border-gray-100 py-1 text-[9px]">
						<span class="w-9 font-medium">{o.id}</span><span class="flex-1 text-gray-600">{o.name}</span>
						<span class="w-14 text-right">{o.total}</span>
						<span class="ml-2 w-16 rounded-full px-1.5 py-0.5 text-center text-[8px] font-medium {o.tone}">{o.status}</span>
					</div>
				{/each}
			</div>
		</div>
	</div>
</div>
