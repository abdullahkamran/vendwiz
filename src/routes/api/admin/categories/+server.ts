import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { categories, stores } from '$lib/server/db/schema';
import { eq, and, asc, max } from 'drizzle-orm';
import { uniqueCategorySlug } from '$lib/server/productSlug';
import { nanoid } from 'nanoid';
import { categorySchema } from '$lib/schemas/catalog';

async function getStoreForUser(userId: string) {
  const store = await db
    .select()
    .from(stores)
    .where(eq(stores.ownerId, userId))
    .limit(1)
    .then((r) => r[0] ?? null);
  return store;
}

export const GET: RequestHandler = async ({ locals }) => {
  if (!locals.user) {
    return error(401, 'Unauthorized');
  }

  const store = await getStoreForUser(locals.user.id);
  if (!store) {
    return error(404, 'Store not found');
  }

  const rows = await db
    .select()
    .from(categories)
    .where(and(eq(categories.storeId, store.id), eq(categories.isDefault, false)))
    .orderBy(asc(categories.sortOrder), asc(categories.createdAt));

  return json(rows);
};

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!locals.user) {
    return error(401, 'Unauthorized');
  }

  const store = await getStoreForUser(locals.user.id);
  if (!store) {
    return error(404, 'Store not found');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error(400, 'Invalid JSON');
  }

  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: 'Validation failed', issues: parsed.error.issues }, { status: 400 });
  }

  const { name, parentId, imageUrl } = parsed.data;

  // The slug is made from the name (unique in the store); the category goes after all others
  const slug = parsed.data.slug ?? (await uniqueCategorySlug(store.id, name));
  const [last] = await db
    .select({ top: max(categories.sortOrder) })
    .from(categories)
    .where(and(eq(categories.storeId, store.id), eq(categories.isDefault, false)));
  const sortOrder = parsed.data.sortOrder ?? (last?.top ?? -1) + 1;

  const [created] = await db
    .insert(categories)
    .values({
      id: nanoid(),
      storeId: store.id,
      name,
      slug,
      sortOrder,
      parentId: parentId ?? null,
      imageUrl: imageUrl ?? null
    })
    .returning();

  return json(created, { status: 201 });
};
