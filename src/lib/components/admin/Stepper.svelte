<script lang="ts" module>
  /** done = finished (green tick), skipped = optional step left empty, error = needs fixing, todo = not done yet */
  export type StepStatus = 'done' | 'skipped' | 'error' | 'todo';

  export type Step = {
    key: string;
    label: string;
    optional?: boolean;
    status: StepStatus;
    /** When set, the step is a link (route-based steps such as Settings) */
    href?: string;
  };
</script>

<script lang="ts">
  /**
   * Numbered step indicator for multi-part admin forms (product editor, policies, settings).
   * Each step shows its number, or a green tick once done, a dash when skipped, and "!" when it
   * has errors. Steps are clickable so people can go back to any step.
   */
  let {
    steps,
    current,
    onselect,
    onlinkclick,
    label = 'Steps'
  }: {
    steps: Step[];
    current: string;
    onselect?: (key: string) => void;
    /** Called for href steps before navigating (e.g. to hold navigation while there are unsaved changes) */
    onlinkclick?: (e: MouseEvent, step: Step) => void;
    label?: string;
  } = $props();

  let doneCount = $derived(steps.filter((s) => s.status === 'done').length);
  let listEl: HTMLOListElement | null = $state(null);

  // Keep the current step in view when the bar scrolls sideways on small screens
  $effect(() => {
    current;
    const el = listEl?.querySelector<HTMLElement>('[aria-current="step"]');
    el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  });

  const statusText: Record<StepStatus, string> = {
    done: 'completed',
    skipped: 'skipped',
    error: 'needs attention',
    todo: 'not started'
  };
</script>

<nav class="stepper" aria-label={label}>
  <ol bind:this={listEl}>
    {#each steps as step, i (step.key)}
      {@const isCurrent = step.key === current}
      <li class="step {step.status}" class:current={isCurrent}>
        {#if step.href}
          <a
            href={step.href}
            class="step-btn"
            aria-current={isCurrent ? 'step' : undefined}
            onclick={(e) => onlinkclick?.(e, step)}
          >
            {@render body(step, i)}
          </a>
        {:else}
          <button
            type="button"
            class="step-btn"
            aria-current={isCurrent ? 'step' : undefined}
            onclick={() => onselect?.(step.key)}
          >
            {@render body(step, i)}
          </button>
        {/if}
      </li>
    {/each}
  </ol>
  <div class="progress" aria-hidden="true">
    <div class="progress-fill" style="width: {(doneCount / steps.length) * 100}%"></div>
  </div>
  <p class="sr-only" aria-live="polite">{doneCount} of {steps.length} steps completed</p>
</nav>

{#snippet body(step: Step, i: number)}
  <span class="circle" aria-hidden="true">
    {#if step.status === 'done'}
      <svg viewBox="0 0 20 20" width="14" height="14"><path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
    {:else if step.status === 'error'}
      !
    {:else if step.status === 'skipped'}
      –
    {:else}
      {i + 1}
    {/if}
  </span>
  <span class="text">
    <span class="label">{step.label}</span>
    <span class="sub">{step.status === 'skipped' ? 'Skipped' : step.status === 'error' ? 'Needs fixing' : step.optional ? 'Optional' : 'Required'}</span>
  </span>
  <span class="sr-only">, step {i + 1}, {statusText[step.status]}</span>
{/snippet}

<style>
  .stepper {
    --done: var(--color-success, #16a34a);
    --err: var(--color-error, #dc2626);
    --line: var(--color-border, #e5e7eb);
    --muted: var(--color-text-muted, #6b7280);
    background: #fafafa;
    border-bottom: 1px solid var(--line);
  }

  ol {
    display: flex;
    list-style: none;
    margin: 0;
    padding: 0.85rem 0.75rem 0.6rem;
    overflow-x: auto;
    scrollbar-width: thin;
  }

  li {
    flex: 1 1 0;
    min-width: 96px;
    position: relative;
  }

  /* Connector line between circles */
  li + li::before {
    content: '';
    position: absolute;
    top: 0.95rem;
    right: calc(50% + 18px);
    left: calc(-50% + 18px);
    height: 2px;
    background: var(--line);
    border-radius: 2px;
  }
  li.done + li::before,
  li.skipped + li::before {
    background: var(--done);
    opacity: 0.55;
  }

  .step-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35rem;
    width: 100%;
    padding: 0.15rem 0.25rem 0.25rem;
    background: none;
    border: none;
    cursor: pointer;
    text-decoration: none;
    color: inherit;
    font: inherit;
    border-radius: 8px;
  }
  .step-btn:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  .circle {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 0.82rem;
    font-weight: 700;
    background: #fff;
    border: 2px solid var(--line);
    color: var(--muted);
    position: relative;
    z-index: 1;
    transition: background 0.15s, border-color 0.15s, color 0.15s, box-shadow 0.15s;
  }
  .step-btn:hover .circle {
    border-color: var(--muted);
  }

  .done .circle {
    background: var(--done);
    border-color: var(--done);
    color: #fff;
  }
  .skipped .circle {
    background: #f3f4f6;
    border-style: dashed;
    color: var(--muted);
  }
  .error .circle {
    background: #fff5f5;
    border-color: var(--err);
    color: var(--err);
  }
  .current .circle {
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-accent) 18%, transparent);
  }
  .current.todo .circle,
  .current.skipped .circle {
    background: var(--color-accent);
    border: 2px solid var(--color-accent);
    color: var(--color-accent-fg, #fff);
  }

  .text {
    display: flex;
    flex-direction: column;
    align-items: center;
    line-height: 1.2;
    text-align: center;
  }
  .label {
    font-size: 0.8rem;
    font-weight: 500;
    color: var(--muted);
    white-space: nowrap;
  }
  .current .label {
    color: var(--color-text);
    font-weight: 700;
  }
  .done .label {
    color: var(--color-text);
  }
  .error .label {
    color: var(--err);
  }
  .sub {
    font-size: 0.68rem;
    color: var(--muted);
    opacity: 0.85;
  }
  .error .sub {
    color: var(--err);
  }

  .progress {
    height: 3px;
    background: var(--line);
  }
  .progress-fill {
    height: 100%;
    background: var(--done);
    transition: width 0.3s ease;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
</style>
