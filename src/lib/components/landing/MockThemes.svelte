<script lang="ts">
	// Mirrors the built-in storefront themes (src/lib/theme/tokens.ts)
	const themes = [
		{ name: 'Basic', bg: '#ffffff', fg: '#212529', primary: '#0d6efd', radius: '6px', font: 'system-ui' },
		{ name: 'Minimal', bg: '#fafafa', fg: '#111827', primary: '#111827', radius: '0px', font: 'Georgia, serif' },
		{ name: 'Bold', bg: '#0f172a', fg: '#f8fafc', primary: '#f97316', radius: '4px', font: 'system-ui' },
		{ name: 'Playful', bg: '#fdf4ff', fg: '#3b0764', primary: '#7c3aed', radius: '16px', font: 'system-ui' }
	];
</script>

<div class="grid grid-cols-2 gap-3 bg-[#f8f9fa] p-4 select-none">
	{#each themes as t, i}
		<div class="overflow-hidden rounded-lg border-2 {i === 2 ? 'border-[#e94560]' : 'border-transparent'} shadow-sm">
			<div class="p-3" style="background:{t.bg}; color:{t.fg}; font-family:{t.font}">
				<p class="text-[11px] font-bold">Your Store</p>
				<div class="mt-2 grid grid-cols-3 gap-1">
					{#each [0, 1, 2] as _}<div class="aspect-square opacity-25" style="background:{t.fg}; border-radius:{t.radius}"></div>{/each}
				</div>
				<span class="mt-2 inline-block px-2 py-0.5 text-[8px] font-semibold text-white" style="background:{t.primary}; border-radius:{t.radius}">Shop now</span>
			</div>
			<div class="flex items-center justify-between bg-white px-2.5 py-1.5 text-[10px] font-medium text-gray-700">
				{t.name}
				{#if i === 2}<span class="text-[9px] text-[#e94560]">✓ Active</span>{/if}
			</div>
		</div>
	{/each}
</div>
