import { getStoreBySubdomain } from '$lib/server/stores';

// Accept only leading-slash paths composed of safe characters; anything else
// falls back to '' so the manifest scope defaults to the origin root.
export function normaliseBase(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || !/^\/([A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*)?$/.test(trimmed)) return '';
  return trimmed.replace(/\/+$/, '');
}

type Store = NonNullable<App.Locals['store']>;

/**
 * The store a PWA manifest/icon request is for. On subdomain access the hook has
 * already resolved it. On path-based access (/store/<slug>) the manifest itself is
 * served from /manifest.json, so the slug has to be recovered from the ?base= param.
 */
export async function resolvePwaStore(
  locals: App.Locals,
  base: string
): Promise<Store | null> {
  if (locals.isStorefront && locals.store) return locals.store;
  const m = base.match(/^\/store\/([^/]+)/);
  if (!m) return null;
  return getStoreBySubdomain(m[1]);
}
