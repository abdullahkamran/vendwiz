<script lang="ts">
  /**
   * Looping YouTube player driven by our own controls instead of YouTube's (so its share /
   * watch-later buttons are not reachable). Fills its positioned parent. A transparent tap layer sits
   * on top: it lets swipes scroll the page and toggles pause on tap.
   *
   * The parent owns `muted` / `paused` and draws the mute button and progress bar; playback time is
   * reported through `onProgress`, and `seek()` jumps to a point (0–1).
   *
   * `preload` loads the player before it is on screen (the reels either side of the current one), so it is ready the moment the
   * shopper swipes to it. A preloaded player plays silently in the background and does not report
   * progress; when it becomes active it restarts from the beginning with the parent's sound setting.
   *
   * The embed always starts muted (browsers only autoplay muted video) and is unmuted as soon as it is
   * ready. If the browser refuses sound (no earlier tap on the page), `onSoundBlocked` is called so the
   * parent can show the video as muted and the shopper can turn sound on with the mute button.
   *
   * YouTube always shows its own chrome (title bar with Share / Watch later at the top, logo at the
   * bottom) while a video starts and while it is paused, and there is no embed option to turn it off.
   * The player is made taller than the box (see `.vp-frame`), so those bars sit in the letterbox
   * outside the visible area; the thumbnail covers it until the video is actually playing, and
   * whenever it is paused (YouTube's big play button and "More videos" show then).
   */
  import { onMount } from 'svelte';
  import { reelEmbedUrl, videoThumb, youTubeCommand, YOUTUBE_ORIGIN, type VideoSource } from '$lib/utils/video';

  let {
    source,
    title,
    active = true,
    preload = false,
    muted,
    paused,
    onTogglePause,
    onProgress,
    onSoundBlocked
  }: {
    source: VideoSource;
    title: string;
    /** Only active (or preloaded) players load YouTube; the rest show the thumbnail. */
    active?: boolean;
    /** Load and buffer the video in the background, ready for when it becomes active. */
    preload?: boolean;
    muted: boolean;
    paused: boolean;
    onTogglePause: () => void;
    onProgress?: (currentTime: number, duration: number) => void;
    /** The browser would not play this video with sound. */
    onSoundBlocked?: () => void;
  } = $props();

  let loaded = $derived(active || preload);

  let frame = $state<HTMLIFrameElement | null>(null);
  let duration = 0;

  // Covered by the thumbnail until the video is playing. A short delay lets the first frames paint,
  // so the thumbnail doesn't fade into a black player. (This used to be 3 s, waiting for YouTube's
  // title bar to fade; that bar is now cropped off instead.)
  const REVEAL_MS = 250;
  let revealed = $state(false);
  let revealTimer: ReturnType<typeof setTimeout> | undefined;
  let heardFromPlayer = false;
  let lastTime = 0;
  function onPlayerState(state: number) {
    if (state === 1) {
      // playing: reveal once the first frames are on screen
      if (!revealed && !revealTimer) revealTimer = setTimeout(() => { revealed = true; revealTimer = undefined; }, REVEAL_MS);
    } else if (state === 2 || state === -1 || state === 5) {
      // paused / not started: YouTube's chrome is showing — cover it
      clearTimeout(revealTimer);
      revealTimer = undefined;
      revealed = false;
      if (state === 2) checkSoundBlocked();
    }
  }

  // ── Sound refused by the browser ──
  // Unmuting without an earlier tap on the page either pauses the video or leaves it muted.
  let unmutedAt = 0;
  let soundBlockedReported = false;
  function checkSoundBlocked(reportedMuted?: boolean) {
    if (!active || muted || paused || !unmutedAt || soundBlockedReported) return;
    const since = Date.now() - unmutedAt;
    const pausedByBrowser = reportedMuted === undefined && since < 2500;
    const stillMuted = reportedMuted === true && since > 2000;
    if (pausedByBrowser || stillMuted) {
      soundBlockedReported = true;
      onSoundBlocked?.();
    }
  }

  function send(func: string, args: unknown[] = []) {
    frame?.contentWindow?.postMessage(youTubeCommand(func, args), YOUTUBE_ORIGIN);
  }

  function applyState() {
    if (!active) {
      // Preloading: keep it silent and playing so it buffers and YouTube's start-up chrome fades
      send('mute');
      send('playVideo');
      return;
    }
    if (muted) {
      send('mute');
    } else {
      send('unMute');
      unmutedAt = Date.now();
    }
    send(paused ? 'pauseVideo' : 'playVideo');
  }

  // Push mute / pause changes to the player
  $effect(() => {
    void muted;
    void paused;
    if (frame) applyState();
  });

  // A preloaded player that comes on screen restarts from the beginning
  let wasActive = false;
  $effect(() => {
    if (active && !wasActive && frame) {
      lastTime = 0;
      send('seekTo', [0, true]);
      onProgress?.(0, duration);
      // Never leave the video covered if YouTube has sent no player events at all
      if (!heardFromPlayer) setTimeout(() => { if (active && !heardFromPlayer && !paused) revealed = true; }, 6000);
    }
    wasActive = active;
  });

  // A player that is unloaded starts from scratch next time
  $effect(() => {
    if (!loaded) {
      duration = 0;
      lastTime = 0;
      heardFromPlayer = false;
      unmutedAt = 0;
      soundBlockedReported = false;
      clearTimeout(revealTimer);
      revealTimer = undefined;
      revealed = false;
    }
  });
  // Cover immediately on pause rather than waiting for YouTube to report it
  $effect(() => {
    if (paused) onPlayerState(2);
  });

  function onFrameLoad() {
    // Ask YouTube to send player events (onReady, playback time) to this page. Repeated because
    // the player may not be listening yet when the frame's load event fires.
    for (const delay of [0, 400, 1000, 2000]) {
      setTimeout(() => {
        frame?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: title }), YOUTUBE_ORIGIN);
      }, delay);
    }
    // Fallback in case the ready event is missed
    setTimeout(applyState, 1200);
    // Never leave the video covered if YouTube sends no player events at all
    setTimeout(() => {
      if (active && !heardFromPlayer && !paused) revealed = true;
    }, 6000);
  }

  function onMessage(e: MessageEvent) {
    if (e.origin !== YOUTUBE_ORIGIN || !frame || e.source !== frame.contentWindow) return;
    let payload: {
      event?: string;
      info?: number | { currentTime?: number; duration?: number; playerState?: number; muted?: boolean };
    } | null = null;
    try {
      payload = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
    } catch {
      return;
    }
    heardFromPlayer = true;
    if (payload?.event === 'onReady' || payload?.event === 'initialDelivery') applyState();
    const info = payload?.info;
    if (payload?.event === 'onStateChange' && typeof info === 'number') onPlayerState(info);
    if (info && typeof info === 'object') {
      if (typeof info.playerState === 'number') onPlayerState(info.playerState);
      if (typeof info.muted === 'boolean') checkSoundBlocked(info.muted);
      if (typeof info.duration === 'number' && info.duration > 0) duration = info.duration;
      if (typeof info.currentTime === 'number') {
        // Time moving forward means it is playing, even if no state event arrived
        if (info.currentTime > lastTime && !paused) onPlayerState(1);
        lastTime = info.currentTime;
        if (active) onProgress?.(info.currentTime, duration);
      }
    }
  }

  /** Jump to a point in the video, as a fraction 0–1 of its length. */
  export function seek(fraction: number) {
    if (duration <= 0) return;
    const to = Math.max(0, Math.min(1, fraction)) * duration;
    onProgress?.(to, duration);
    send('seekTo', [to, true]);
  }

  onMount(() => {
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      clearTimeout(revealTimer);
    };
  });
</script>

<div class="vp">
  {#if loaded}
    <iframe
      bind:this={frame}
      src={reelEmbedUrl(source)}
      {title}
      class="vp-frame"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      onload={onFrameLoad}
    ></iframe>
  {/if}
  <!-- Thumbnail over the player while it starts or is paused, hiding YouTube's own buttons -->
  <img
    src={videoThumb(source)}
    alt=""
    class="vp-poster"
    class:vp-poster--hidden={active && revealed && !paused}
    loading={preload ? 'eager' : 'lazy'}
  />
  <button class="vp-tap" onclick={onTogglePause} aria-label={paused && active ? 'Play video' : 'Pause video'}>
    {#if active && paused}
      <span class="vp-paused" aria-hidden="true">
        <svg width="56" height="56" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
      </span>
    {:else if active && !revealed}
      <span class="vp-spinner" aria-label="Loading video"></span>
    {/if}
  </button>
</div>

<style>
  .vp,
  .vp-poster,
  .vp-frame,
  .vp-tap {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .vp { background: #000; overflow: hidden; }
  .vp-poster {
    object-fit: cover;
    filter: brightness(0.75);
    transition: opacity 0.3s ease;
  }
  .vp-poster--hidden { opacity: 0; }
  /* Taller than the box by YouTube's title bar (top) and logo (bottom), so both are cropped off by
     .vp's overflow: hidden. A vertical video in a tall box keeps its size (the extra height is
     letterbox); in a wider box it is zoomed slightly. */
  .vp-frame {
    --vp-crop: 60px;
    top: calc(-1 * var(--vp-crop));
    height: calc(100% + 2 * var(--vp-crop));
    border: 0;
    background: transparent;
    pointer-events: none; /* the tap layer handles gestures */
  }
  .vp-tap {
    z-index: 1;
    background: transparent;
    border: 0;
    padding: 0;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    -webkit-tap-highlight-color: transparent;
  }
  .vp-spinner {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: 3px solid rgba(255, 255, 255, 0.3);
    border-top-color: #fff;
    animation: vp-spin 0.8s linear infinite;
  }
  @keyframes vp-spin { to { transform: rotate(360deg); } }
  .vp-paused {
    color: rgba(255, 255, 255, 0.85);
    filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.5));
  }
</style>
