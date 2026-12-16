<script lang="ts">
  import { page } from '$app/stores';
  import { buildSeo } from '$lib/seo';
  import type { SeoProps } from '$lib/seo';

  let {
    store,
    title = null,
    description = null,
    image = null,
    imageAlt = null,
    type = 'website',
    card = 'summary',
    price = null,
    noindex = false,
    jsonLd = null
  }: {
    store: SeoProps['store'];
    title?: string | null;
    description?: string | null;
    image?: string | null;
    imageAlt?: string | null;
    type?: string;
    card?: 'summary' | 'summary_large_image';
    /** A product's current price, shown by Facebook / WhatsApp previews that support it. */
    price?: { amount: number; currency: string } | null;
    noindex?: boolean;
    /** One JSON-LD block, or several (null entries are skipped). */
    jsonLd?: string | (string | null)[] | null;
  } = $props();

  let jsonLdBlocks = $derived((Array.isArray(jsonLd) ? jsonLd : [jsonLd]).filter((b): b is string => !!b));

  let tags = $derived(
    buildSeo({ url: $page.url, store, title, description, image, imageAlt, type, card })
  );
</script>

<svelte:head>
  <link rel="canonical" href={tags.canonical} />
  <meta name="description" content={tags.description} />
  {#if noindex}
    <meta name="robots" content="noindex" />
  {/if}
  <meta property="og:title" content={tags.ogTitle} />
  <meta property="og:description" content={tags.ogDescription} />
  <meta property="og:url" content={tags.ogUrl} />
  <meta property="og:type" content={tags.ogType} />
  <meta property="og:site_name" content={tags.ogSiteName} />
  {#if tags.ogImage}
    <meta property="og:image" content={tags.ogImage.url} />
    <meta property="og:image:secure_url" content={tags.ogImage.url} />
    {#if tags.ogImage.type}
      <meta property="og:image:type" content={tags.ogImage.type} />
    {/if}
    {#if tags.ogImage.width && tags.ogImage.height}
      <meta property="og:image:width" content={String(tags.ogImage.width)} />
      <meta property="og:image:height" content={String(tags.ogImage.height)} />
    {/if}
    <meta property="og:image:alt" content={tags.ogImageAlt} />
  {/if}
  {#if price}
    <meta property="product:price:amount" content={String(price.amount)} />
    <meta property="product:price:currency" content={price.currency} />
  {/if}
  <meta name="twitter:card" content={tags.twitterCard} />
  <meta name="twitter:title" content={tags.twitterTitle} />
  <meta name="twitter:description" content={tags.twitterDescription} />
  {#if tags.ogImage}
    <meta name="twitter:image" content={tags.ogImage.url} />
    <meta name="twitter:image:alt" content={tags.ogImageAlt} />
  {/if}
  {#each jsonLdBlocks as block}
    {@html `<script type="application/ld+json">${block}<\/script>`}
  {/each}
</svelte:head>
