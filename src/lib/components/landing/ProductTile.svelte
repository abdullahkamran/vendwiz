<script lang="ts">
	// A stand-in product photo: soft gradient with a simple object silhouette
	let { hue = 20, shape = 'bag', ratio = 'aspect-square', class: cls = '' }: { hue?: number; shape?: 'bag' | 'bottle' | 'shoe' | 'mug' | 'lamp' | 'shirt'; ratio?: string; class?: string } = $props();
</script>

<div
	class="relative flex {ratio} items-center justify-center overflow-hidden {cls}"
	style="background: radial-gradient(circle at 30% 25%, hsl({hue} 80% 92%), hsl({hue} 55% 80%));"
	aria-hidden="true"
>
	<svg viewBox="0 0 64 64" class="h-1/2 w-1/2 drop-shadow-md" style="color: hsl({hue} 45% 38%)">
		{#if shape === 'bag'}
			<path fill="currentColor" d="M14 22h36l-3 32H17z" /><path fill="none" stroke="currentColor" stroke-width="4" d="M24 24v-6a8 8 0 0 1 16 0v6" />
		{:else if shape === 'bottle'}
			<path fill="currentColor" d="M27 6h10v8l5 7v35a3 3 0 0 1-3 3H25a3 3 0 0 1-3-3V21l5-7z" />
		{:else if shape === 'shoe'}
			<path fill="currentColor" d="M6 40c0-6 2-14 6-18l10 8c6 4 14 6 22 7 8 1 14 4 14 9v4H6z" />
		{:else if shape === 'mug'}
			<path fill="currentColor" d="M12 18h32v28a8 8 0 0 1-8 8H20a8 8 0 0 1-8-8z" /><path fill="none" stroke="currentColor" stroke-width="5" d="M44 24h4a6 6 0 0 1 0 12h-4" />
		{:else if shape === 'lamp'}
			<path fill="currentColor" d="M20 8h24l8 22H12z" /><rect fill="currentColor" x="30" y="30" width="4" height="20" /><rect fill="currentColor" x="20" y="50" width="24" height="5" rx="2" />
		{:else}
			<path fill="currentColor" d="M22 8l-14 8 5 11 5-2v31h28V25l5 2 5-11-14-8a10 10 0 0 1-20 0z" />
		{/if}
	</svg>
</div>
