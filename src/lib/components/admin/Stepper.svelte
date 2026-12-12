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
    /** Accent colour for this step (current-step highlight); defaults to the admin accent */
    color?: string;
  };
</script>

<script lang="ts">
  /**
   * Numbered step indicator for multi-part admin forms (product editor, policies, settings).
   * Each step shows its number, or a green tick once done, a dash when skipped, and "!" when it
   * has errors. Steps are clickable so people can go back to any step.
   * `orientation="vertical"` renders it as a sidebar list with a progress header.
   */
  let {
    steps,
    current,
    onselect,
    onlinkclick,
    label = 'Steps',
    orientation = 'horizontal'
  }: {
    steps: Step[];
    current: string;
    onselect?: (key: string) => void;
    /** Called for href steps before navigating (e.g. to hold navigation while there are unsaved changes) */
    onlinkclick?: (e: MouseEvent, step: Step) => void;
    label?: string;
    orientation?: 'horizontal' | 'vertical';
  } = $props();

  let doneCount = $derived(steps.filter((s) => s.status === 'done').length);
  let percent = $derived(Math.round((doneCount / steps.length) * 100));
  let listEl: HTMLOListElement | null = $state(null);

  // Keep the current step in view when the horizontal bar scrolls sideways on small screens
  $effect(() => {
    current;
    if (orientation !== 'horizontal') return;
    const el = listEl?.querySelector<HTMLElement>('[aria-current="step"]');
    el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  });

  const statusText: Record<StepStatus, string> = {
    done: 'completed',
    skipped: 'skipped',
    error: 'needs attention',
    todo: 'not started'
  };

  // A connector is filled once the step above / before it is finished or skipped
  const filled = (s: Step) => s.status === 'done' || s.status === 'skipped';
</script>

<nav class="stepper {orientation}" aria-label={label}>
  {#if orientation === 'vertical'}
    <div class="v-head">
      <span class="v-title">Your progress</span>
      <span class="v-count">{doneCount}/{steps.length}</span>
    </div>
    <div class="v-bar" aria-hidden="true">
      <div class="v-bar-fill" style="width: {percent}%"></div>
    </div>
  {/if}

  <ol bind:this={listEl}>
    {#each steps as step, i (step.key)}
      {@const isCurrent = step.key === current}
      <li class="step {step.status}" class:current={isCurrent} style={step.color ? `--tone: ${step.color}` : undefined}>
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
        {#if orientation === 'vertical' && i < steps.length - 1}
          <span class="rail" aria-hidden="true"><span class="rail-fill" class:on={filled(step)}></span></span>
        {/if}
      </li>
    {/each}
  </ol>

  {#if orientation === 'horizontal'}
    <div class="progress" aria-hidden="true">
      <div class="progress-fill" style="width: {percent}%"></div>
    </div>
  {/if}
  <p class="sr-only" aria-live="polite">{doneCount} of {steps.length} steps completed</p>
</nav>

{#snippet body(step: Step, i: number)}
  <span class="circle" aria-hidden="true">
    {#if step.status === 'done'}
      <svg viewBox="0 0 20 20" width="14" height="14"><path class="tick" d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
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
    <span class="sub">{step.status === 'done' ? 'Completed' : step.status === 'skipped' ? 'Skipped' : step.status === 'error' ? 'Needs fixing' : step.optional ? 'Optional' : 'Required'}</span>
  </span>
  <span class="sr-only">, step {i + 1}, {statusText[step.status]}</span>
{/snippet}

<style>
  .stepper {
    --done: var(--color-success, #16a34a);
    --err: var(--color-error, #dc2626);
    --line: var(--color-border, #e5e7eb);
    --muted: var(--color-text-muted, #6b7280);
  }

  li {
    --tone: var(--color-accent);
    position: relative;
  }

  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .step-btn {
    background: none;
    border: none;
    cursor: pointer;
    text-decoration: none;
    color: inherit;
    font: inherit;
    border-radius: 10px;
  }
  .step-btn:focus-visible {
    outline: 2px solid var(--tone);
    outline-offset: 2px;
  }

  /* ── Circle (shared) ── */
  .circle {
    width: 30px;
    height: 30px;
    flex-shrink: 0;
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
    transition: background 0.25s, border-color 0.25s, color 0.25s, transform 0.2s;
  }
  .step-btn:hover .circle {
    border-color: var(--muted);
    transform: scale(1.06);
  }
  .done .circle {
    background: var(--done);
    border-color: var(--done);
    color: #fff;
    animation: pop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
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
    animation: shake 0.4s ease;
  }
  .current.todo .circle,
  .current.skipped .circle {
    background: var(--tone);
    border: 2px solid var(--tone);
    color: #fff;
  }
  /* Soft pulsing ring around the step being edited */
  .current .circle::after {
    content: '';
    position: absolute;
    inset: -2px;
    border-radius: 50%;
    border: 2px solid var(--tone);
    animation: pulse 1.8s ease-out infinite;
  }
  .current.done .circle::after {
    border-color: var(--done);
  }
  .current.error .circle::after {
    border-color: var(--err);
  }

  /* Tick draws itself when a step becomes done */
  .tick {
    stroke-dasharray: 20;
    stroke-dashoffset: 0;
    animation: draw 0.45s ease-out 0.1s both;
  }

  .text {
    display: flex;
    flex-direction: column;
    line-height: 1.25;
    min-width: 0;
  }
  .label {
    font-size: 0.82rem;
    font-weight: 500;
    color: var(--muted);
    white-space: nowrap;
    transition: color 0.2s;
  }
  .current .label {
    color: var(--color-text);
    font-weight: 700;
  }
  .done .label {
    color: var(--color-text);
  }
  .error .label,
  .error .sub {
    color: var(--err);
  }
  .sub {
    font-size: 0.68rem;
    color: var(--muted);
    opacity: 0.85;
  }
  .done .sub {
    color: var(--done);
    opacity: 1;
  }

  /* ── Horizontal ── */
  .horizontal {
    background: #fafafa;
    border-bottom: 1px solid var(--line);
  }
  .horizontal ol {
    display: flex;
    padding: 0.85rem 0.75rem 0.6rem;
    overflow-x: auto;
    scrollbar-width: thin;
  }
  .horizontal li {
    flex: 1 1 0;
    min-width: 96px;
  }
  .horizontal li + li::before {
    content: '';
    position: absolute;
    top: 0.95rem;
    right: calc(50% + 18px);
    left: calc(-50% + 18px);
    height: 2px;
    background: var(--line);
    border-radius: 2px;
    transition: background 0.4s;
  }
  .horizontal li.done + li::before,
  .horizontal li.skipped + li::before {
    background: color-mix(in srgb, var(--done) 55%, transparent);
  }
  .horizontal .step-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35rem;
    width: 100%;
    padding: 0.15rem 0.25rem 0.25rem;
  }
  .horizontal .text {
    align-items: center;
    text-align: center;
  }
  .horizontal .label {
    font-size: 0.8rem;
  }
  .progress {
    height: 3px;
    background: var(--line);
  }
  .progress-fill {
    height: 100%;
    background: var(--done);
    transition: width 0.5s cubic-bezier(0.22, 1, 0.36, 1);
  }

  /* ── Vertical ── */
  .vertical {
    padding: 1.1rem 0.85rem 1rem;
  }
  .v-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding: 0 0.35rem;
    margin-bottom: 0.45rem;
  }
  .v-title {
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
  }
  .v-count {
    font-size: 0.78rem;
    font-weight: 700;
    color: var(--done);
    font-variant-numeric: tabular-nums;
  }
  .v-bar {
    height: 6px;
    margin: 0 0.35rem 1rem;
    border-radius: 999px;
    background: var(--line);
    overflow: hidden;
  }
  .v-bar-fill {
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg, #34d399, var(--done), #34d399);
    background-size: 200% 100%;
    transition: width 0.6s cubic-bezier(0.22, 1, 0.36, 1);
    animation: shimmer 2.4s linear infinite;
  }
  .vertical li {
    padding-bottom: 0.55rem;
  }
  .vertical li:last-child {
    padding-bottom: 0;
  }
  .vertical .step-btn {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    width: 100%;
    padding: 0.45rem 0.5rem;
    text-align: left;
    transition: background 0.2s, transform 0.2s;
  }
  .vertical .step-btn:hover {
    background: color-mix(in srgb, var(--tone) 6%, transparent);
  }
  .vertical .current .step-btn {
    background: color-mix(in srgb, var(--tone) 10%, #fff);
    box-shadow: inset 3px 0 0 var(--tone);
  }
  .vertical .current.done .step-btn {
    box-shadow: inset 3px 0 0 var(--done);
  }
  .vertical .current.error .step-btn {
    background: #fff5f5;
    box-shadow: inset 3px 0 0 var(--err);
  }
  /* Connector between circles; fills top-to-bottom when the step above is finished */
  .rail {
    position: absolute;
    left: calc(0.5rem + 14px);
    top: calc(0.45rem + 32px);
    bottom: -0.45rem;
    width: 2px;
    border-radius: 2px;
    background: var(--line);
    overflow: hidden;
  }
  .rail-fill {
    position: absolute;
    inset: 0;
    background: var(--done);
    transform: scaleY(0);
    transform-origin: top;
    transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .rail-fill.on {
    transform: scaleY(1);
  }

  @keyframes pulse {
    0% {
      transform: scale(1);
      opacity: 0.55;
    }
    100% {
      transform: scale(1.6);
      opacity: 0;
    }
  }
  @keyframes pop {
    0% {
      transform: scale(0.6);
    }
    100% {
      transform: scale(1);
    }
  }
  @keyframes draw {
    from {
      stroke-dashoffset: 20;
    }
    to {
      stroke-dashoffset: 0;
    }
  }
  @keyframes shake {
    0%,
    100% {
      transform: translateX(0);
    }
    25% {
      transform: translateX(-3px);
    }
    75% {
      transform: translateX(3px);
    }
  }
  @keyframes shimmer {
    from {
      background-position: 200% 0;
    }
    to {
      background-position: 0 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .circle,
    .tick,
    .current .circle::after,
    .v-bar-fill,
    .rail-fill,
    .progress-fill {
      animation: none !important;
      transition: none !important;
    }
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
