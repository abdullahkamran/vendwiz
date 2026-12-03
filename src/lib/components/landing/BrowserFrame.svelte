<script lang="ts">
	import type { Snippet } from 'svelte';
	let { url, children, class: cls = '' }: { url: string; children: Snippet; class?: string } = $props();
</script>

<!-- Browser window chrome around a UI mockup -->
<div class="overflow-hidden rounded-xl border border-black/10 bg-white shadow-[0_30px_80px_-20px_rgba(26,26,46,0.35)] {cls}">
	<div class="flex items-center gap-3 border-b border-black/5 bg-[#f3f4f6] px-3 py-2">
		<div class="flex gap-1.5">
			<span class="size-2.5 rounded-full bg-[#ff5f57]"></span>
			<span class="size-2.5 rounded-full bg-[#febc2e]"></span>
			<span class="size-2.5 rounded-full bg-[#28c840]"></span>
		</div>
		<div class="mx-auto flex min-w-0 max-w-xs flex-1 items-center justify-center gap-1.5 truncate rounded-md bg-white px-3 py-1 text-[11px] text-gray-500">
			<svg class="size-3 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z" clip-rule="evenodd"/></svg>
			<span class="truncate">{url}</span>
		</div>
		<div class="w-10"></div>
	</div>
	{@render children()}
</div>
