<script lang="ts">
	import { navigating } from '$app/state';

	// Thin bar at the top of the page while a client-side navigation waits for its data.
	// It appears only after a short delay, so fast navigations don't flash it.
	const SHOW_AFTER_MS = 120;

	let visible = $state(false);
	let done = $state(false);

	$effect(() => {
		if (navigating.to) {
			done = false;
			const timer = setTimeout(() => (visible = true), SHOW_AFTER_MS);
			return () => clearTimeout(timer);
		}
		if (visible) {
			// Finish the bar, then hide it
			done = true;
			const timer = setTimeout(() => {
				visible = false;
				done = false;
			}, 250);
			return () => clearTimeout(timer);
		}
	});
</script>

{#if visible}
	<div class="nav-progress" class:done role="progressbar" aria-label="Loading page"></div>
{/if}

<style>
	.nav-progress {
		position: fixed;
		inset: 0 auto auto 0;
		z-index: 9999;
		height: 3px;
		width: 0;
		background: var(--color-primary, #2563eb);
		box-shadow: 0 0 8px var(--color-primary, #2563eb);
		pointer-events: none;
		/* Creeps towards 90% while waiting; never reaches the end on its own */
		animation: nav-progress-creep 8s cubic-bezier(0.1, 0.7, 0.2, 1) forwards;
	}
	.nav-progress.done {
		width: 100%;
		animation: none;
		opacity: 0;
		transition:
			width 0.15s ease-out,
			opacity 0.2s ease 0.1s;
	}
	@keyframes nav-progress-creep {
		from {
			width: 0;
		}
		to {
			width: 90%;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.nav-progress {
			animation: none;
			width: 100%;
			opacity: 0.6;
		}
	}
</style>
