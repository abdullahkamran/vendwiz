<script lang="ts">
  /**
   * Heading and short guide shown at the top of each step of a stepped admin form,
   * telling the store owner what the step is for and where it shows up for customers.
   */
  import type { Snippet } from 'svelte';

  let {
    number,
    total,
    title,
    optional = false,
    description,
    tips = [],
    children
  }: {
    number: number;
    total: number;
    title: string;
    optional?: boolean;
    description: string;
    /** Short extra pointers shown as a list under the description */
    tips?: string[];
    children?: Snippet;
  } = $props();
</script>

<div class="guide">
  <div class="icon" aria-hidden="true">
    <svg viewBox="0 0 20 20" width="18" height="18"><circle cx="10" cy="10" r="8.25" fill="none" stroke="currentColor" stroke-width="1.5" /><path d="M10 9v5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" /><circle cx="10" cy="6.3" r="1.05" fill="currentColor" /></svg>
  </div>
  <div class="body">
    <p class="eyebrow">
      Step {number} of {total}
      <span class="tag" class:opt={optional}>{optional ? 'Optional — you can skip this' : 'Required'}</span>
    </p>
    <h2>{title}</h2>
    <p class="desc">{description}</p>
    {#if tips.length}
      <ul>
        {#each tips as tip}<li>{tip}</li>{/each}
      </ul>
    {/if}
    {@render children?.()}
  </div>
</div>

<style>
  .guide {
    display: flex;
    gap: 0.75rem;
    padding: 0.9rem 1rem;
    border: 1px solid var(--color-border, #e5e7eb);
    border-left: 3px solid var(--color-accent);
    border-radius: 8px;
    background: #f9fafb;
  }
  .icon {
    color: var(--color-accent);
    padding-top: 0.15rem;
    flex-shrink: 0;
  }
  .body {
    min-width: 0;
  }
  .eyebrow {
    margin: 0 0 0.15rem;
    font-size: 0.72rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--color-text-muted, #6b7280);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }
  .tag {
    text-transform: none;
    letter-spacing: 0;
    font-weight: 600;
    font-size: 0.7rem;
    padding: 1px 8px;
    border-radius: 999px;
    background: #fde8e8;
    color: #b42318;
  }
  .tag.opt {
    background: #eef2f7;
    color: #475467;
  }
  h2 {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 700;
    color: var(--color-text);
  }
  .desc {
    margin: 0.3rem 0 0;
    font-size: 0.86rem;
    line-height: 1.5;
    color: #374151;
  }
  ul {
    margin: 0.45rem 0 0;
    padding-left: 1.1rem;
    font-size: 0.8rem;
    line-height: 1.5;
    color: var(--color-text-muted, #6b7280);
  }
  li {
    list-style: disc;
  }
</style>
