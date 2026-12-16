import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { storePolicies } from '$lib/server/db/schema';
import { and, eq } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { renderMarkdown } from '$lib/server/markdown';
import { stripHtml } from '$lib/seo';

/** Up to ~160 characters, cut at a word. */
function summarize(text: string, max = 160): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : cut.length)}…`;
}

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.store) throw error(404, 'Store not found');

  const [about] = await db
    .select()
    .from(storePolicies)
    .where(and(eq(storePolicies.storeId, locals.store.id), eq(storePolicies.type, 'about')))
    .limit(1);

  // The link is always in the nav; until the owner writes the page, show a friendly placeholder
  const hasContent = !!about?.content?.trim();
  // Markdown → HTML on the server (raw HTML in the content is escaped)
  const html = hasContent ? renderMarkdown(about!.content) : null;
  return {
    title: about?.title?.trim() || 'About Us',
    html,
    // The page's opening words as its search / share description
    description: html ? summarize(stripHtml(html)) : null
  };
};
