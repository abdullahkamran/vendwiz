import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import {
  products,
  productVariants,
  productAttributes,
  reviews,
  productOptionGroups,
  productOptionValues,
  productReels
} from '$lib/server/db/schema';
import { eq, and, ne, or, isNull, desc, asc } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { renderMarkdown } from '$lib/server/markdown';

export const load: PageServerLoad = async ({ locals, params }) => {
  const storeId = locals.store!.id;

  // Load product by slug + storeId
  const [product] = await db
    .select()
    .from(products)
    .where(and(eq(products.storeId, storeId), eq(products.slug, params.slug)))
    .limit(1);

  if (!product || !product.isPublished) {
    throw error(404, 'Product not found');
  }

  // Images are stored in products.images JSONB
  type ProductImage = { url: string; alt?: string; order: number };
  const images = ((product.images as ProductImage[]) ?? []).sort((a, b) => a.order - b.order);

  // Load variants, attributes, approved reviews, option groups
  const [variants, attributes, approvedReviews, optionGroups] = await Promise.all([
    db.select().from(productVariants).where(eq(productVariants.productId, product.id)),
    db.select().from(productAttributes).where(eq(productAttributes.productId, product.id)).orderBy(asc(productAttributes.sortOrder)),
    // Only what the page shows: reviewer emails and IPs must not reach public page data
    db
      .select({
        id: reviews.id,
        reviewerName: reviews.reviewerName,
        rating: reviews.rating,
        body: reviews.body,
        createdAt: reviews.createdAt
      })
      .from(reviews)
      .where(and(eq(reviews.productId, product.id), eq(reviews.status, 'approved')))
      .orderBy(desc(reviews.createdAt)),
    db.select().from(productOptionGroups).where(eq(productOptionGroups.productId, product.id)).orderBy(asc(productOptionGroups.sortOrder))
  ]);

  // Load option values for each group
  const groupsWithValues = await Promise.all(
    optionGroups.map(async (g) => {
      const vals = await db
        .select()
        .from(productOptionValues)
        .where(eq(productOptionValues.groupId, g.id))
        .orderBy(asc(productOptionValues.sortOrder));
      return { ...g, values: vals };
    })
  );

  // Related products: same category first, topped up with the store's newest other products
  const RELATED_LIMIT = 8;
  const relatedCols = {
    id: products.id,
    title: products.title,
    slug: products.slug,
    basePrice: products.basePrice,
    salePrice: products.salePrice,
    stockQty: products.stockQty,
    images: products.images
  };
  const published = and(eq(products.storeId, storeId), ne(products.id, product.id), eq(products.isPublished, true));
  const relatedRows = product.categoryId
    ? await db
        .select(relatedCols)
        .from(products)
        .where(and(published, eq(products.categoryId, product.categoryId)))
        .orderBy(desc(products.createdAt))
        .limit(RELATED_LIMIT)
    : [];
  if (relatedRows.length < RELATED_LIMIT) {
    const others = await db
      .select(relatedCols)
      .from(products)
      .where(
        product.categoryId
          ? and(published, or(ne(products.categoryId, product.categoryId), isNull(products.categoryId)))
          : published
      )
      .orderBy(desc(products.createdAt))
      .limit(RELATED_LIMIT - relatedRows.length);
    relatedRows.push(...others);
  }
  const related = relatedRows.map(({ images: imgs, ...p }) => ({
    ...p,
    imageUrl: ((imgs as ProductImage[]) ?? []).sort((a, b) => a.order - b.order)[0]?.url ?? null
  }));

  // Product video: the product's first published reel, else a YouTube link saved on the product
  // before videos moved to Reels
  const [reel] = await db
    .select({ videoUrl: productReels.videoUrl })
    .from(productReels)
    .where(and(eq(productReels.productId, product.id), eq(productReels.isPublished, true)))
    .orderBy(asc(productReels.sortOrder), desc(productReels.createdAt))
    .limit(1);
  const videoUrl = reel?.videoUrl ?? product.youtubeUrl ?? null;

  // Render description markdown server-side so the PDP can safely use {@html}
  const descriptionHtml = product.description ? renderMarkdown(product.description) : null;

  return { product: { ...product, descriptionHtml }, images, variants, attributes, optionGroups: groupsWithValues, reviews: approvedReviews, related, videoUrl };
};
