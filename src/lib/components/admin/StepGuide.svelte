<script lang="ts" module>
  export type GuideIcon =
    | 'info' | 'tag' | 'image' | 'layers' | 'list' | 'box' | 'video'
    | 'store' | 'share' | 'file' | 'megaphone' | 'card' | 'truck' | 'globe' | 'refresh' | 'help' | 'shield';
</script>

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
    tone = '#16a34a',
    icon = 'info',
    children
  }: {
    number: number;
    total: number;
    title: string;
    optional?: boolean;
    description: string;
    /** Short extra pointers shown as a list under the description */
    tips?: string[];
    /** Colour of the card's icon, border and tint */
    tone?: string;
    icon?: GuideIcon;
    children?: Snippet;
  } = $props();

  // Simple line icons (24×24, stroke = currentColor)
  const ICONS: Record<GuideIcon, string> = {
    info: 'M12 16v-4M12 8h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z',
    tag: 'M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8zM7 7h.01',
    image: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21',
    layers: 'M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
    list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
    box: 'M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7zM3.3 7 12 12l8.7-5M12 22V12',
    video: 'M23 7l-7 5 7 5V7zM3 5h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
    store: 'M3 9l1.5-5h15L21 9M3 9h18M3 9v11h18V9M9 20v-6h6v6',
    share: 'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
    file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zM14 2v6h6M8 13h8M8 17h8',
    megaphone: 'M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1zM16 8.5a5 5 0 0 1 0 7M19 5.5a9 9 0 0 1 0 13',
    card: 'M3 5h18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM1 10h22',
    truck: 'M1 4h14v12H1zM15 9h4l3 3v4h-7M5.5 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18.5 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20',
    refresh: 'M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.8-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15',
    help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01',
    shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'
  };
</script>

<div class="guide" style="--tone: {tone}">
  <div class="badge" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d={ICONS[icon]} />
    </svg>
  </div>
  <div class="body">
    <div class="eyebrow">
      <span class="count">Step {number} of {total}</span>
      <span class="tag" class:opt={optional}>{optional ? 'Optional · you can skip this' : 'Required'}</span>
    </div>
    <h2>{title}</h2>
    <p class="desc">{description}</p>
    {#if tips.length}
      <ul>
        {#each tips as tip}
          <li>
            <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
            <span>{tip}</span>
          </li>
        {/each}
      </ul>
    {/if}
    {@render children?.()}
  </div>
</div>

<style>
  .guide {
    position: relative;
    display: flex;
    gap: 1rem;
    padding: 1.1rem 1.2rem;
    border-radius: 14px;
    border: 1px solid color-mix(in srgb, var(--tone) 22%, transparent);
    background:
      radial-gradient(120% 140% at 100% 0%, color-mix(in srgb, var(--tone) 14%, transparent) 0%, transparent 55%),
      linear-gradient(135deg, color-mix(in srgb, var(--tone) 7%, #fff) 0%, #fff 70%);
    overflow: hidden;
    animation: enter 0.35s cubic-bezier(0.22, 1, 0.36, 1);
  }
  /* Coloured strip along the left edge */
  .guide::before {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 4px;
    background: linear-gradient(180deg, var(--tone), color-mix(in srgb, var(--tone) 45%, #fff));
  }

  .badge {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    border-radius: 12px;
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(135deg, var(--tone), color-mix(in srgb, var(--tone) 65%, #000));
  }

  .body {
    min-width: 0;
  }
  .eyebrow {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
    margin-bottom: 0.25rem;
  }
  .count {
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--tone);
  }
  .tag {
    font-size: 0.68rem;
    font-weight: 600;
    padding: 2px 9px;
    border-radius: 999px;
    background: #fde8e8;
    color: #b42318;
  }
  .tag.opt {
    background: color-mix(in srgb, var(--tone) 12%, #fff);
    color: color-mix(in srgb, var(--tone) 80%, #000);
  }
  h2 {
    margin: 0;
    font-size: 1.1rem;
    font-weight: 700;
    color: var(--color-text);
  }
  .desc {
    margin: 0.35rem 0 0;
    font-size: 0.87rem;
    line-height: 1.55;
    color: #374151;
  }
  ul {
    margin: 0.7rem 0 0;
    padding: 0.55rem 0.75rem;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.75);
    border: 1px dashed color-mix(in srgb, var(--tone) 30%, transparent);
  }
  li {
    display: flex;
    gap: 0.45rem;
    align-items: flex-start;
    font-size: 0.8rem;
    line-height: 1.45;
    color: #4b5563;
  }
  li svg {
    flex-shrink: 0;
    margin-top: 2px;
    color: var(--tone);
  }

  @keyframes enter {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .guide {
      animation: none;
    }
  }
</style>
