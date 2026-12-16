<script lang="ts">
  import { mediaUrl } from '$lib/media';
  import { cart, MAX_CART_QTY } from '$lib/stores/cart';
  import { untrack } from 'svelte';
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import Seo from '$lib/components/storefront/Seo.svelte';
  import { absUrl, breadcrumbJsonLd, canonicalBase, productIdentifiers, productJsonLd, stripHtml } from '$lib/seo';
  import { checkAllGroupsSelected, findFirstMissingGroup } from '$lib/utils/product-selection';
  import { combinedStockFromData } from '$lib/utils/stock';
  import { saleDiscount, applySale } from '$lib/utils/pricing';
  import { parseVideoSource, videoThumb } from '$lib/utils/video';
  import { nativeShare } from '$lib/utils/share';
  import VideoPlayer from '$lib/components/storefront/VideoPlayer.svelte';
  import ProductMedia from '$lib/components/storefront/ProductMedia.svelte';
  import { cartDrawerOpen } from '$lib/stores/ui';

  let { data }: { data: import('./$types').PageData } = $props();

  let product = $derived(data.product);
  let images = $derived(data.images as { url: string; alt?: string; order: number }[]);
  let variants = $derived(data.variants);
  let attributes = $derived(data.attributes);
  let optionGroups = $derived(data.optionGroups as { id: string; name: string; values: { id: string; value: string; label?: string | null; imageUrl?: string | null }[] }[]);
  let approvedReviews = $derived(data.reviews);
  let related = $derived(data.related);
  let store = $derived(data.store);
  let basePath = $derived(data.basePath ?? '');
  let videoSource = $derived(parseVideoSource(data.videoUrl));

  // Image gallery state (AC-8)
  let activeImageIdx = $state(0);
  // Image tied to the currently selected colour. null = none selected, or the colour has
  // no image of its own — in which case the default product image is shown.
  let colorImageUrl = $state<string | null>(null);
  let activeImage = $derived(colorImageUrl ?? images[activeImageIdx]?.url ?? null);
  // The product's reel (if any) is the gallery's last slide, after the images
  let galleryCount = $derived(images.length + (videoSource ? 1 : 0));
  let showingVideo = $derived(!!videoSource && !colorImageUrl && activeImageIdx === images.length);
  function nextImage() { colorImageUrl = null; activeImageIdx = (activeImageIdx + 1) % Math.max(galleryCount, 1); }
  function prevImage() { colorImageUrl = null; activeImageIdx = (activeImageIdx - 1 + Math.max(galleryCount, 1)) % Math.max(galleryCount, 1); }
  function selectThumb(i: number) { colorImageUrl = null; activeImageIdx = i; }

  // An option is sold out when its own variant row has no stock left.
  // Options without a variant row fall back to product-level stock, so they stay selectable.
  function isOptionSoldOut(valueId: string): boolean {
    const v = variants.find((x) => Array.isArray(x.optionValueIds) && (x.optionValueIds as string[]).includes(valueId));
    return !!v && v.stockQty === 0;
  }

  // Selecting a colour shows its image; a colour without one falls back to the default base image
  // Image each option group's current selection contributes (null = none)
  let optionImages = $state<Record<string, string | null>>({});
  function selectOption(groupId: string, val: { id: string; imageUrl?: string | null }) {
    if (isOptionSoldOut(val.id)) return;
    selections[groupId] = val.id;
    optionImages[groupId] = val.imageUrl || null;
    // This option's own image wins; otherwise fall back to an image from another selected
    // option, and finally to the default base image.
    colorImageUrl = val.imageUrl || Object.values(optionImages).find((u) => !!u) || null;
    activeImageIdx = 0;
  }

  // Preselect the first available (in-stock) colour whenever a product is opened
  let preselectedFor = '';
  $effect(() => {
    const pid = product.id;
    const groups = optionGroups;
    if (preselectedFor === pid) return;
    preselectedFor = pid;
    untrack(() => {
      selections = {};
      optionImages = {};
      colorImageUrl = null;
      for (const group of groups) {
        if (!isColorGroup(group.name)) continue;
        const first = group.values.find((v) => !isOptionSoldOut(v.id));
        if (first) selectOption(group.id, first);
      }
    });
  });

  // Option group selections: { groupId: selectedValueId }
  let selections = $state<Record<string, string>>({});

  // Guard: all option groups must have a selection before cart actions
  let allGroupsSelected = $derived(checkAllGroupsSelected(optionGroups, selections));
  let firstMissingGroup = $derived(findFirstMissingGroup(optionGroups, selections));

  // Find matching variant based on selections
  let matchedVariant = $derived((() => {
    const selectedIds = Object.values(selections).filter(Boolean);
    if (selectedIds.length === 0) return null;
    return variants.find((v) => {
      const ids = v.optionValueIds as string[];
      return selectedIds.every((id) => ids.includes(id));
    }) ?? null;
  })());

  // Regular price for the current choice (variant price overrides the base price) and the
  // sale-adjusted price the customer actually pays.
  let regularPrice = $derived(
    matchedVariant?.price !== null && matchedVariant?.price !== undefined
      ? Number(matchedVariant.price)
      : Number(product.basePrice)
  );
  let discount = $derived(saleDiscount(product.basePrice, product.salePrice));
  let onSale = $derived(discount > 0);
  let finalPrice = $derived(applySale(regularPrice, discount));

  // Quantity state
  let qty = $state(1);
  // Stock for the current choice: the scarcest of the selected options; with nothing selected,
  // the combined stock of all variants. Products without variants use their own stock.
  let combinedStock = $derived(
    combinedStockFromData(optionGroups, variants as { optionValueIds: unknown; stockQty: number }[])
  );
  let maxQty = $derived.by(() => {
    const picked = Object.values(selections)
      .filter(Boolean)
      .map((id) => variants.find((v) => Array.isArray(v.optionValueIds) && (v.optionValueIds as string[]).includes(id))?.stockQty)
      .filter((n): n is number => typeof n === 'number');
    if (picked.length > 0) return Math.min(...picked);
    return combinedStock ?? product.stockQty;
  });
  function decQty() { if (qty > 1) qty--; }
  function incQty() { if (qty < MAX_CART_QTY) qty++; }

  // Stock status
  // Nothing left in any option (or of the product itself): no point asking the shopper to pick one
  let productSoldOut = $derived((combinedStock ?? product.stockQty) === 0);

  let stockStatus = $derived(
    maxQty === 0 ? 'out'
    : maxQty <= product.lowStockThreshold ? 'low'
    : 'in'
  );

  // Toast
  let toastMsg = $state('');
  let toastTimeout: ReturnType<typeof setTimeout>;
  function showToast(msg: string) {
    clearTimeout(toastTimeout);
    toastMsg = msg;
    toastTimeout = setTimeout(() => (toastMsg = ''), 3000);
  }

  // ── Product video: our own controls on the YouTube player (muted autoplay, like Reels) ──
  // Both players try to play with sound. Browsers refuse sound before the shopper has tapped the
  // page; the player then reports it (onSoundBlocked) and shows as muted with the button to unmute.
  let videoMuted = $state(false);
  let videoPaused = $state(false);
  let videoProgress = $state(0);
  let videoPlayer = $state<VideoPlayer | undefined>();
  // The same reel as a gallery slide: its own sound / pause state. The video below pauses while
  // the gallery one is on screen, so the two never play at once.
  let galleryMuted = $state(false);
  let galleryPaused = $state(false);
  // Coming back to the video slide plays it again
  $effect(() => {
    if (!showingVideo) galleryPaused = false;
  });
  function onVideoProgress(t: number, d: number) {
    videoProgress = d > 0 ? Math.min(1, t / d) : 0;
  }
  function seekVideo(e: MouseEvent) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    videoPlayer?.seek((e.clientX - rect.left) / rect.width);
  }
  async function shareProduct() {
    const result = await nativeShare({ title: product.title, text: `${product.title} at ${store.name}`, url: location.href });
    if (result === 'copied') showToast('Link copied');
  }

  // Pulse animation: short-lived class added on CTA click (AC-12)
  let atcPulse = $state(false);
  let buyPulse = $state(false);
  function triggerPulse(which: 'atc' | 'buy') {
    if (which === 'atc') { atcPulse = true; setTimeout(() => (atcPulse = false), 300); }
    else { buyPulse = true; setTimeout(() => (buyPulse = false), 300); }
  }

  // openPanel: show the slide-in cart afterwards (Buy Now goes straight to the cart page instead)
  function addToCart(openPanel = true) {
    if (stockStatus === 'out') return;
    if (!allGroupsSelected) return;
    // Build human-readable variant selections: { groupName: label ?? value }
    // so the cart displays e.g. "Color: Red" rather than raw DB IDs.
    const variantSelections: Record<string, string> = {};
    for (const group of optionGroups) {
      const selectedValueId = selections[group.id];
      if (selectedValueId) {
        const val = group.values.find((v) => v.id === selectedValueId);
        if (val) variantSelections[group.name] = val.label ?? val.value;
      }
    }
    // Customers may add more than is in stock (stock is verified on "Proceed to Checkout"),
    // but a single line is limited to MAX_CART_QTY units.
    const sameLine = (i: { productId: string; variantSelections?: Record<string, string> }) =>
      i.productId === product.id &&
      JSON.stringify(i.variantSelections ?? {}) === JSON.stringify(variantSelections);
    const inCart = $cart.filter(sameLine).reduce((sum, i) => sum + i.quantity, 0);
    const remaining = MAX_CART_QTY - inCart;
    if (remaining <= 0) {
      showToast(`You already have the maximum of ${MAX_CART_QTY} of this item in your cart`);
      return false;
    }
    const addQty = Math.min(qty, remaining);
    triggerPulse('atc');
    cart.addItem({
      productId: product.id,
      title: product.title,
      slug: product.slug,
      imageUrl: colorImageUrl ?? images[0]?.url,
      price: finalPrice,
      quantity: addQty,
      variantSelections: Object.keys(variantSelections).length > 0 ? variantSelections : undefined
    });
    if (addQty < qty) showToast(`Limit is ${MAX_CART_QTY} per item — added ${addQty} to your cart`);
    else if (!openPanel) showToast(`${product.title} added to cart`);
    if (openPanel) cartDrawerOpen.set(true);
    return true;
  }

  function buyNow() {
    if (!allGroupsSelected) return;
    triggerPulse('buy');
    // Stay on the page when nothing could be added (the toast explains why)
    if (addToCart(false) === false) return;
    goto(`${basePath}/cart`);
  }

  // Active tab for details (AC-8)
  let activeTab = $state<'description' | 'material' | 'dimensions'>('description');

  // Review form (AC-8)
  let reviewName = $state('');
  let reviewEmail = $state('');
  let reviewRating = $state(5);
  let reviewText = $state('');
  let reviewSubmitting = $state(false);
  let reviewMsg = $state('');

  async function submitReview() {
    reviewSubmitting = true;
    reviewMsg = '';
    try {
      const res = await fetch(`${basePath}/api/storefront/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          reviewerName: reviewName,
          reviewerEmail: reviewEmail,
          rating: reviewRating,
          body: reviewText || undefined
        })
      });
      if (res.ok) {
        reviewMsg = 'Review submitted! It will appear after approval.';
        reviewName = '';
        reviewEmail = '';
        reviewRating = 5;
        reviewText = '';
      } else {
        const err = await res.json().catch(() => ({}));
        reviewMsg = (err as { error?: string }).error ?? 'Submission failed. Please try again.';
      }
    } finally {
      reviewSubmitting = false;
    }
  }

  let avgRating = $derived(
    approvedReviews.length > 0
      ? approvedReviews.reduce((s, r) => s + r.rating, 0) / approvedReviews.length
      : 0
  );

  function stars(n: number): string {
    return '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));
  }

  // Detect if a group is a "Color" type group (for swatch rendering)
  function isColorGroup(name: string): boolean {
    return /colou?r/i.test(name);
  }


  // Find material & dimensions from attributes
  let materialAttrRow = $derived(attributes.find((a) => /material/i.test(a.name)) ?? null);
  let dimAttrRow = $derived(attributes.find((a) => /dimension|size|weight|measurement/i.test(a.name)) ?? null);
  let materialAttr = $derived(materialAttrRow?.value ?? null);
  let dimAttr = $derived(dimAttrRow?.value ?? null);
  // Every other attribute (colour family, care instructions, origin…) is listed under the description,
  // so nothing the owner adds goes unseen. Material and dimensions already have their own tabs.
  let otherAttributes = $derived(attributes.filter((a) => a !== materialAttrRow && a !== dimAttrRow));

  // SEO: effective price for JSON-LD (sale price takes precedence)
  let ldPrice = $derived(finalPrice);
  // SEO: plain-text product description for meta / JSON-LD
  let ldDesc = $derived(
    product.seoDescription ||
    (product.description ? stripHtml(product.description) : null) ||
    store.seoDescription ||
    store.description ||
    `Shop at ${store.name}`
  );
  // The product's category (and its parent), for the breadcrumb
  let productCategory = $derived(
    product.categoryId ? ((data.categories ?? []).find((c) => c.id === product.categoryId) ?? null) : null
  );
  let parentCategory = $derived(
    productCategory?.parentId ? ((data.categories ?? []).find((c) => c.id === productCategory!.parentId) ?? null) : null
  );

  // SEO: Product and BreadcrumbList JSON-LD
  let ldBase = $derived(canonicalBase($page.url, store));
  let productLd = $derived.by(() => {
    const { brand, sku } = productIdentifiers(attributes, variants);
    return productJsonLd({
      origin: ldBase,
      slug: product.slug,
      title: product.seoTitle || product.title,
      description: ldDesc,
      image: images[0]?.url || store.logoUrl || store.faviconUrl || '/favicon.svg',
      images: images.map((i) => i.url),
      price: ldPrice,
      regularPrice,
      currency: store.currencyCode ?? 'PKR',
      inStock: stockStatus !== 'out',
      brand,
      sku,
      reviews: approvedReviews.map((r) => ({ author: r.reviewerName, rating: r.rating, body: r.body, date: r.createdAt })),
      store,
      returnPolicyUrl: data.policies?.includes('return') ? absUrl(ldBase, '/policies/return') : undefined
    });
  });
  let breadcrumbLd = $derived(
    breadcrumbJsonLd([
      { name: 'Home', url: absUrl(ldBase, '/') },
      ...[parentCategory, productCategory]
        .filter((c) => c !== null)
        .map((c) => ({ name: c.name, url: absUrl(ldBase, `/categories/${c.slug}`) })),
      { name: product.title, url: absUrl(ldBase, `/products/${product.slug}`) }
    ])
  );
</script>

<svelte:head>
  <title>{product.seoTitle || product.title} | {store.name}</title>
</svelte:head>

<Seo
  {store}
  title={product.seoTitle || product.title}
  description={ldDesc}
  image={images[0]?.url}
  imageAlt={images[0]?.alt || product.title}
  type="product"
  card="summary_large_image"
  price={{ amount: ldPrice, currency: store.currencyCode ?? 'PKR' }}
  jsonLd={[productLd, breadcrumbLd]}
/>

<!-- Toast -->
{#if toastMsg}
  <div class="pdp-toast">✓ {toastMsg}</div>
{/if}

<!-- Breadcrumb -->
<p class="pdp-breadcrumb">
  <a href="{basePath || '/'}">Home</a>
  <span> / </span>
  {#if productCategory}
    {#if parentCategory}
      <a href="{basePath}/categories/{parentCategory.slug}">{parentCategory.name}</a>
      <span> / </span>
    {/if}
    <a href="{basePath}/categories/{productCategory.slug}">{productCategory.name}</a>
  {:else}
    <a href="{basePath}/products">Products</a>
  {/if}
  <span> / </span>
  <span>{product.title}</span>
</p>

<!-- Desktop: gallery + info side-by-side; mobile: stacked -->
<div class="pdp-cols">

<!-- Image gallery (AC-8) -->
<section class="pdp-gallery">
  <div class="pdp-main-img-wrap" role="button" tabindex="0"
    onclick={() => { if (!showingVideo) nextImage(); }}
    onkeydown={(e) => e.key === 'Enter' && !showingVideo && nextImage()}
    aria-label="Next image"
  >
    {#if showingVideo && videoSource}
      <!-- Taps on the player pause / play it rather than moving to the next slide -->
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="pdp-gallery-video" onclick={(e) => e.stopPropagation()}>
        <VideoPlayer
          source={videoSource}
          title="{product.title} reel"
          muted={galleryMuted}
          paused={galleryPaused}
          onTogglePause={() => (galleryPaused = !galleryPaused)}
          onSoundBlocked={() => (galleryMuted = true)}
        />
        <div class="video-actions">
          <button class="video-btn" onclick={() => (galleryMuted = !galleryMuted)} aria-label={galleryMuted ? 'Unmute' : 'Mute'}>
            {#if galleryMuted}
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M11 5 6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>
              </svg>
            {:else}
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>
              </svg>
            {/if}
          </button>
        </div>
      </div>
    {:else}
      <ProductMedia
        src={activeImage}
        alt={product.title}
        shareUrl={$page.url.href}
        shareTitle="{product.title} | {store.name}"
      />
    {/if}
    {#if galleryCount > 1}
      <button class="pdp-gallery-prev" onclick={(e) => { e.stopPropagation(); prevImage(); }} aria-label="Previous image">‹</button>
      <button class="pdp-gallery-next" onclick={(e) => { e.stopPropagation(); nextImage(); }} aria-label="Next image">›</button>
    {/if}
  </div>
  {#if galleryCount > 1}
    <div class="pdp-thumbs">
      {#each images as img, i}
        <button
          class="pdp-thumb"
          class:pdp-thumb--active={!colorImageUrl && i === activeImageIdx}
          onclick={() => selectThumb(i)}
          aria-label="View image {i + 1}"
          style={!colorImageUrl && i === activeImageIdx ? `border-color:var(--sf-primary);` : ''}
        >
          <img src={mediaUrl(img.url)} alt="" />
        </button>
      {/each}
      {#if videoSource}
        <button
          class="pdp-thumb pdp-thumb--video"
          class:pdp-thumb--active={showingVideo}
          onclick={() => selectThumb(images.length)}
          aria-label="Play video"
          style={showingVideo ? `border-color:var(--sf-primary);` : ''}
        >
          <img src={videoThumb(videoSource)} alt="" />
          <span class="pdp-thumb-play" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          </span>
        </button>
      {/if}
    </div>
  {/if}
</section>

<!-- Product info -->
<section class="pdp-info">
  <h1 class="pdp-title">{product.title}</h1>

  <!-- Price -->
  <div class="pdp-pricing">
    {#if onSale}
      <span class="pdp-price-sale" style="color:var(--sf-primary);">{store.currencySymbol} {finalPrice.toLocaleString()}</span>
      <span class="pdp-price-orig">{store.currencySymbol} {regularPrice.toLocaleString()}</span>
    {:else}
      <span class="pdp-price" style="color:var(--sf-primary);">{store.currencySymbol} {finalPrice.toLocaleString()}</span>
    {/if}
  </div>

  <!-- Stock badge — hidden while option groups are unresolved -->
  {#if allGroupsSelected || productSoldOut}
    {#if stockStatus === 'out'}
      <span class="pdp-stock pdp-stock--out">Out of Stock</span>
    {:else if stockStatus === 'low'}
      <span class="pdp-stock pdp-stock--low">Low Stock — only {maxQty} left</span>
    {:else}
      <span class="pdp-stock pdp-stock--in">In Stock</span>
    {/if}
  {/if}

  <!-- Option group selectors (color swatches + size buttons) (AC-8) -->
  {#each optionGroups as group}
    <div class="pdp-option-group">
      <p class="pdp-option-label">
        {group.name}
        {#if selections[group.id]}
          {@const selVal = group.values.find((v) => v.id === selections[group.id])}
          <span class="pdp-option-selected">: {selVal ? (selVal.label ?? selVal.value) : ''}</span>
        {/if}
      </p>
      <div class="pdp-options">
        {#each group.values as val}
          {#if isColorGroup(group.name)}
            <!-- Color swatch (AC-8) -->
            <button
              class="pdp-swatch"
              class:pdp-swatch--active={selections[group.id] === val.id}
              class:pdp-swatch--soldout={isOptionSoldOut(val.id)}
              style="background:{val.value}; border-color:{selections[group.id] === val.id ? 'var(--sf-primary)' : 'transparent'};"
              onclick={() => selectOption(group.id, val)}
              disabled={isOptionSoldOut(val.id)}
              aria-label={isOptionSoldOut(val.id) ? `${val.label ?? val.value} (out of stock)` : (val.label ?? val.value)}
              title={isOptionSoldOut(val.id) ? `${val.label ?? val.value} — out of stock` : (val.label ?? val.value)}
            ></button>
          {:else}
            <!-- Size button (AC-8) -->
            <button
              class="pdp-size-btn"
              class:pdp-size-btn--active={selections[group.id] === val.id}
              onclick={() => selectOption(group.id, val)}
              style={selections[group.id] === val.id ? `background:var(--sf-primary); color:var(--sf-on-primary); border-color:var(--sf-primary);` : ''}
            >
              {val.label ?? val.value}
            </button>
          {/if}
        {/each}
      </div>
    </div>
  {/each}

  <!-- Variant fallback (legacy variants without option groups) -->
  {#if variants.length > 0 && optionGroups.length === 0}
    {#each variants as variant}
      <div class="pdp-option-group">
        <p class="pdp-option-label">{variant.label}</p>
        <div class="pdp-options">
          <button
            class="pdp-size-btn"
            class:pdp-size-btn--active={selections['legacy'] === variant.id}
            onclick={() => (selections['legacy'] = variant.id)}
            style={selections['legacy'] === variant.id ? `background:var(--sf-primary); color:var(--sf-on-primary); border-color:var(--sf-primary);` : ''}
          >
            {variant.label}
            {#if variant.price !== null}
              <span class="variant-price"> — {store.currencySymbol} {Number(variant.price).toLocaleString()}</span>
            {/if}
          </button>
        </div>
      </div>
    {/each}
  {/if}

  <!-- Quantity stepper (AC-8) -->
  <div class="pdp-qty">
    <span class="pdp-qty-label">Qty</span>
    <div class="pdp-qty-stepper">
      <button class="pdp-qty-btn" onclick={decQty} disabled={qty <= 1} aria-label="Decrease quantity">−</button>
      <span class="pdp-qty-val">{qty}</span>
      <button class="pdp-qty-btn" onclick={incQty} disabled={qty >= MAX_CART_QTY} aria-label="Increase quantity">+</button>
    </div>
  </div>

  <!-- Helper text: shown when option groups exist and not all are selected -->
  {#if optionGroups.length > 0 && !allGroupsSelected && !productSoldOut}
    <p class="pdp-select-hint">Select a {firstMissingGroup?.name ?? 'option'}</p>
  {/if}

  <!-- Add to Cart + Buy Now (AC-8) -->
  <div class="pdp-ctas">
    <button
      class="pdp-btn-atc"
      class:pdp-pulse={atcPulse}
      onclick={() => addToCart()}
      disabled={stockStatus === 'out' || !allGroupsSelected}
      style="background:var(--sf-primary); color:var(--sf-on-primary); border-radius:var(--sf-radius); font-weight:var(--sf-btn-weight); text-transform:var(--sf-btn-transform);"
    >
      {stockStatus === 'out' ? 'Out of Stock' : 'Add to Cart'}
    </button>
    {#if stockStatus !== 'out'}
      <button
        class="pdp-btn-buy"
        class:pdp-pulse={buyPulse}
        onclick={buyNow}
        disabled={!allGroupsSelected}
        style="border:2px solid var(--sf-primary); color:var(--sf-primary); border-radius:var(--sf-radius); font-weight:var(--sf-btn-weight);"
      >
        Buy Now
      </button>
    {/if}
  </div>
</section>

</div><!-- .pdp-cols -->

<!-- Tabs: Description / Material / Dimensions (AC-8) -->
<section class="pdp-tabs">
  <div class="tab-list" role="tablist">
    <button role="tab" aria-selected={activeTab === 'description'} class="tab-btn" class:tab-btn--active={activeTab === 'description'} onclick={() => (activeTab = 'description')} style={activeTab === 'description' ? 'border-bottom-color:var(--sf-primary); color:var(--sf-primary);' : ''}>Description</button>
    <button role="tab" aria-selected={activeTab === 'material'} class="tab-btn" class:tab-btn--active={activeTab === 'material'} onclick={() => (activeTab = 'material')} style={activeTab === 'material' ? 'border-bottom-color:var(--sf-primary); color:var(--sf-primary);' : ''}>Material</button>
    <button role="tab" aria-selected={activeTab === 'dimensions'} class="tab-btn" class:tab-btn--active={activeTab === 'dimensions'} onclick={() => (activeTab = 'dimensions')} style={activeTab === 'dimensions' ? 'border-bottom-color:var(--sf-primary); color:var(--sf-primary);' : ''}>Dimensions</button>
  </div>

  <div class="tab-panel">
    {#if activeTab === 'description'}
      {#if product.descriptionHtml}
        <div class="prose">{@html product.descriptionHtml}</div>
      {:else}
        <p class="tab-empty">No description provided.</p>
      {/if}
      {#if otherAttributes.length > 0}
        <h3 class="attr-heading">Product details</h3>
        <table class="attr-table">
          <tbody>
            {#each otherAttributes as a (a.id ?? a.name + a.value)}
              <tr>
                <td class="attr-name">{a.name}</td>
                <td>{a.value}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    {:else if activeTab === 'material'}
      {#if materialAttr}
        <p>{materialAttr}</p>
      {:else}
        <p class="tab-empty">No material information.</p>
      {/if}
    {:else if activeTab === 'dimensions'}
      {#if dimAttr}
        <p>{dimAttr}</p>
      {:else}
        <p class="tab-empty">No dimension information.</p>
      {/if}
    {/if}
  </div>
</section>

<!-- Product video (from Reels, or a legacy YouTube link) -->
{#if videoSource}
  <section class="pdp-video">
    <div class="video-wrap" class:video-short={videoSource.isShort}>
      <VideoPlayer
        bind:this={videoPlayer}
        source={videoSource}
        title="{product.title} video"
        muted={videoMuted}
        paused={videoPaused || showingVideo}
        onTogglePause={() => (videoPaused = !videoPaused)}
        onProgress={onVideoProgress}
        onSoundBlocked={() => (videoMuted = true)}
      />

      <div class="video-actions">
        <button class="video-btn" onclick={() => (videoMuted = !videoMuted)} aria-label={videoMuted ? 'Unmute' : 'Mute'}>
          {#if videoMuted}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M11 5 6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>
            </svg>
          {:else}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>
            </svg>
          {/if}
        </button>
        <button class="video-btn" onclick={shareProduct} aria-label="Share">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>
          </svg>
        </button>
      </div>

      <button class="video-progress" onclick={seekVideo} aria-label="Seek video" tabindex="-1">
        <span class="video-progress-track">
          <span class="video-progress-fill" style="width:{videoProgress * 100}%"></span>
        </span>
      </button>
    </div>
  </section>
{/if}

<!-- Reviews (AC-8) -->
<section class="pdp-reviews">
  <h2 class="pdp-reviews-title">
    Reviews
    {#if approvedReviews.length > 0}
      <span class="reviews-meta">
        ({approvedReviews.length}) {stars(avgRating)} {avgRating.toFixed(1)}
      </span>
    {/if}
  </h2>

  {#if approvedReviews.length === 0}
    <p class="tab-empty">No reviews yet. Be the first!</p>
  {:else}
    <div class="reviews-list">
      {#each approvedReviews as review}
        <div class="review-card" style="border:var(--sf-card-border); border-radius:var(--sf-radius-lg);">
          <div class="review-header">
            <span class="review-author">{review.reviewerName}</span>
            <span class="review-stars">{stars(review.rating)}</span>
            <span class="review-date">{new Date(review.createdAt).toLocaleDateString()}</span>
          </div>
          {#if review.body}
            <p class="review-body">{review.body}</p>
          {/if}
        </div>
      {/each}
    </div>
  {/if}

  <!-- Review form (AC-8) -->
  <div class="review-form-wrap" style="border:var(--sf-card-border); border-radius:var(--sf-radius-lg);">
    <h3 class="review-form-title">Write a Review</h3>
    <form onsubmit={(e) => { e.preventDefault(); submitReview(); }}>
      <div class="form-field">
        <label>Your Name</label>
        <input type="text" bind:value={reviewName} required minlength="2" placeholder="Jane Smith" />
      </div>
      <div class="form-field">
        <label for="review-email">Email <span style="font-weight:400; color:var(--sf-muted, #6c757d); font-size:0.8em;">(used to prevent duplicate reviews)</span></label>
        <input id="review-email" type="email" bind:value={reviewEmail} required placeholder="you@example.com" />
      </div>
      <div class="form-field">
        <label>Rating</label>
        <div class="star-picker">
          {#each [1,2,3,4,5] as star}
            <button type="button" onclick={() => (reviewRating = star)}
              class="star-btn"
              style="color:{star <= reviewRating ? '#f59e0b' : '#d1d5db'};"
              aria-label="Rate {star} star{star > 1 ? 's' : ''}"
            >★</button>
          {/each}
        </div>
      </div>
      <div class="form-field">
        <label>Comment (optional)</label>
        <textarea bind:value={reviewText} rows="3" placeholder="What did you think of this product?"></textarea>
      </div>
      {#if reviewMsg}
        <p class="review-msg" style="color:{reviewMsg.includes('submitted') ? '#16a34a' : '#dc2626'};">{reviewMsg}</p>
      {/if}
      <button type="submit" disabled={reviewSubmitting} class="btn-submit" style="background:var(--sf-primary); color:var(--sf-on-primary); border-radius:var(--sf-radius);">
        {reviewSubmitting ? 'Submitting…' : 'Submit Review'}
      </button>
    </form>
  </div>
</section>

<!-- Related products -->
{#if related.length > 0}
  <section class="pdp-related">
    <div class="pdp-related-head">
      <h2 class="pdp-related-title">You Might Also Like</h2>
      <a href="{basePath}/products" class="pdp-related-all">View All →</a>
    </div>
    <div class="related-row">
      {#each related as rp (rp.id)}
        {@const rpDiscount = saleDiscount(rp.basePrice, rp.salePrice)}
        <div class="related-card" style="border:var(--sf-card-border); border-radius:var(--sf-radius-lg); box-shadow:var(--sf-card-shadow);">
          <div class="related-img-wrap">
            <ProductMedia
              src={rp.imageUrl}
              alt={rp.title}
              href="{basePath}/products/{rp.slug}"
              shareUrl="{basePath}/products/{rp.slug}"
              shareTitle="{rp.title} | {store.name}"
            />
            {#if rp.stockQty === 0}<span class="related-oos">Out of Stock</span>{/if}
          </div>
          <a href="{basePath}/products/{rp.slug}" class="related-info">
            <p class="related-title">{rp.title}</p>
            <p class="related-price">
              <span style="color:var(--sf-primary);">{store.currencySymbol} {applySale(Number(rp.basePrice), rpDiscount).toLocaleString()}</span>
              {#if rpDiscount > 0}<span class="related-price-orig">{store.currencySymbol} {Number(rp.basePrice).toLocaleString()}</span>{/if}
            </p>
          </a>
        </div>
      {/each}
    </div>
  </section>
{/if}

<style>
  /* ── Toast ── */
  .pdp-toast {
    position: fixed;
    bottom: 24px;
    right: 16px;
    background: var(--sf-text, #212529);
    color: var(--sf-bg, #fff);
    padding: 10px 18px;
    border-radius: var(--sf-radius, 6px);
    font-size: 0.875rem;
    z-index: 9999;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    max-width: calc(100vw - 32px);
  }
  /* Clear the fixed mobile bottom nav */
  @media (max-width: 1023px) {
    .pdp-toast { bottom: calc(76px + env(safe-area-inset-bottom, 0px)); }
  }

  /* ── Desktop two-column layout: gallery (sticky) / info ── */
  .pdp-cols {
    display: block; /* stacked on mobile */
  }
  @media (min-width: 1024px) {
    .pdp-cols {
      display: grid;
      grid-template-columns: 1.1fr 1fr;
      gap: 56px;
      margin-top: 16px;
      align-items: start;
    }
    .pdp-gallery {
      position: sticky;
      top: 112px;
      margin-bottom: 0;
    }
  }

  /* ── Breadcrumb ── */
  .pdp-breadcrumb {
    font-size: 0.8rem;
    color: var(--sf-muted, #9ca3af);
    margin: 16px 0;
  }
  .pdp-breadcrumb a { color: var(--sf-muted, #9ca3af); text-decoration: none; }
  .pdp-breadcrumb a:hover { color: var(--sf-primary, #0d6efd); }

  /* ── Gallery ── */
  .pdp-gallery { margin-bottom: 24px; }
  .pdp-main-img-wrap {
    position: relative;
    aspect-ratio: 1;
    background: var(--sf-bg, #f8f9fa);
    border-radius: var(--sf-radius-lg, 12px);
    overflow: hidden;
    cursor: pointer;
    margin-bottom: 8px;
  }
  .pdp-gallery-prev, .pdp-gallery-next {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    background: rgba(0,0,0,0.45);
    color: #fff;
    border: none;
    border-radius: 50%;
    width: 36px;
    height: 36px;
    font-size: 1.25rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
    z-index: 2;
  }
  .pdp-gallery-prev { left: 8px; }
  .pdp-gallery-next { right: 8px; }
  .pdp-thumbs {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    scrollbar-width: none;
    padding-bottom: 4px;
  }
  .pdp-thumbs::-webkit-scrollbar { display: none; }
  .pdp-thumb {
    width: 60px;
    height: 60px;
    flex-shrink: 0;
    border-radius: var(--sf-radius, 6px);
    overflow: hidden;
    border: 2px solid transparent;
    padding: 0;
    cursor: pointer;
    background: none;
  }
  .pdp-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .pdp-thumb--video { position: relative; }
  .pdp-thumb-play {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    background: rgba(0, 0, 0, 0.3);
    filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.5));
  }
  .pdp-gallery-video { position: absolute; inset: 0; cursor: default; }

  /* ── Info ── */
  .pdp-info { margin-bottom: 24px; }
  .pdp-title {
    font-family: var(--sf-heading-font, system-ui);
    font-weight: var(--sf-heading-weight, 700);
    font-size: 1.5rem;
    margin: 0 0 12px;
    color: var(--sf-text, #212529);
  }
  .pdp-pricing { margin-bottom: 12px; display: flex; align-items: baseline; gap: 8px; }
  .pdp-price, .pdp-price-sale { font-size: 1.5rem; font-weight: 700; }
  .pdp-price-orig { font-size: 1rem; text-decoration: line-through; color: var(--sf-muted, #6c757d); }
  .pdp-stock {
    display: inline-block;
    padding: 4px 12px;
    border-radius: var(--sf-pill, 9999px);
    font-size: 0.8rem;
    font-weight: 600;
    margin-bottom: 16px;
  }
  .pdp-stock--in { background: #16a34a; color: #fff; } /* solid green badge, white text */
  .pdp-stock--low { background: #fef3c7; color: #d97706; }
  .pdp-stock--out { background: #fee2e2; color: #dc2626; }

  /* ── Option groups ── */
  .pdp-option-group { margin-bottom: 18px; }
  .pdp-option-label {
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--sf-text, #212529);
    margin: 0 0 10px;
  }
  .pdp-option-selected { font-weight: 400; color: var(--sf-muted, #6c757d); }
  .pdp-options { display: flex; flex-wrap: wrap; gap: 8px; }
  .pdp-swatch {
    position: relative;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 3px solid transparent;
    cursor: pointer;
    outline: 2px solid transparent;
    /* faint edge so white / very light colours still show against the page */
    box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.12);
    transition: outline 0.15s, transform 0.15s;
  }
  .pdp-swatch:not(:disabled):hover { transform: scale(1.08); }
  /* Sold-out colour: muted, ringed with a dashed line and struck through diagonally, not selectable.
     The strike line has a light halo so it reads on dark and light swatches alike. */
  .pdp-swatch--soldout {
    cursor: not-allowed;
    filter: saturate(0.45) brightness(1.05);
    opacity: 0.7;
    outline: 1.5px dashed var(--sf-muted, #9ca3af);
    outline-offset: 2px;
  }
  .pdp-swatch--soldout::after {
    content: '';
    position: absolute;
    inset: -3px;
    border-radius: 50%;
    pointer-events: none;
    background: linear-gradient(
      to top right,
      transparent calc(50% - 1.75px),
      rgba(255, 255, 255, 0.85) calc(50% - 1.75px) calc(50% - 0.75px),
      var(--sf-error, #dc2626) calc(50% - 0.75px) calc(50% + 0.75px),
      rgba(255, 255, 255, 0.85) calc(50% + 0.75px) calc(50% + 1.75px),
      transparent calc(50% + 1.75px)
    );
  }
  .pdp-swatch--active { outline: 2px solid var(--sf-primary, #0d6efd); outline-offset: 2px; }
  .pdp-size-btn {
    padding: 6px 16px;
    border: 2px solid var(--sf-border, #dee2e6);
    background: var(--sf-surface, #fff);
    color: var(--sf-text, #212529);
    border-radius: var(--sf-radius, 6px);
    font-size: 0.875rem;
    cursor: pointer;
    transition: all 0.15s;
  }
  .variant-price { font-size: 0.75rem; opacity: 0.8; }

  /* ── Qty stepper ── */
  .pdp-qty {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
  }
  .pdp-qty-label { font-size: 0.875rem; font-weight: 600; color: var(--sf-text, #212529); }
  .pdp-qty-stepper {
    display: flex;
    align-items: center;
    border: 1px solid var(--sf-border, #dee2e6);
    border-radius: var(--sf-radius, 6px);
    overflow: hidden;
  }
  .pdp-qty-btn {
    width: 36px;
    height: 36px;
    border: none;
    background: var(--sf-bg, #f8f9fa);
    cursor: pointer;
    font-size: 1.1rem;
    color: var(--sf-text, #212529);
  }
  .pdp-qty-btn:disabled { opacity: 0.4; cursor: not-allowed; }
  .pdp-qty-val {
    width: 40px;
    text-align: center;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--sf-text, #212529);
  }

  /* ── CTAs ── */
  .pdp-ctas {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-bottom: 24px;
  }
  .pdp-btn-atc {
    width: 100%;
    padding: 14px;
    border: none;
    font-size: 1rem;
    cursor: pointer;
    transition: opacity 0.2s;
  }
  .pdp-btn-atc:disabled { opacity: 0.4; cursor: not-allowed; }
  .pdp-btn-buy {
    width: 100%;
    padding: 13px;
    background: transparent;
    font-size: 1rem;
    cursor: pointer;
    transition: opacity 0.2s;
  }
  .pdp-btn-buy:hover { opacity: 0.8; }
  .pdp-btn-buy:disabled { opacity: 0.4; cursor: not-allowed; }

  /* ── Selection hint ── */
  .pdp-select-hint {
    display: inline-block;
    padding: 4px 12px;
    border-radius: var(--sf-pill, 9999px);
    font-size: 0.8rem;
    font-weight: 600;
    margin-bottom: 16px;
    background: #fef3c7;
    color: #d97706;
  }

  /* ── Pulse animation (AC-12) — scoped so no theme override can suppress it ── */
  @keyframes pdp-scale-pulse {
    0%   { transform: scale(1); }
    40%  { transform: scale(0.95); }
    100% { transform: scale(1); }
  }
  .pdp-pulse {
    animation: pdp-scale-pulse 0.3s ease-out;
  }

  /* ── Tabs ── */
  .pdp-tabs { margin-bottom: 24px; }
  .tab-list {
    display: flex;
    border-bottom: 2px solid var(--sf-border, #dee2e6);
    margin-bottom: 16px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tab-list::-webkit-scrollbar { display: none; }
  .tab-btn {
    padding: 10px 16px;
    border: none;
    border-bottom: 2px solid transparent;
    background: none;
    cursor: pointer;
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--sf-muted, #6c757d);
    white-space: nowrap;
    margin-bottom: -2px;
  }
  .tab-btn--active { color: var(--sf-primary, #0d6efd); }
  .tab-panel { font-size: 0.9375rem; color: var(--sf-text, #212529); line-height: 1.7; }
  .tab-empty { color: var(--sf-muted, #6c757d); font-size: 0.875rem; }
  .attr-heading { font-size: 1rem; font-weight: 700; margin: 28px 0 8px; color: var(--sf-text, #212529); }
  .attr-table { width: 100%; border-collapse: collapse; }
  .attr-table tr { border-bottom: 1px solid var(--sf-border, #f3f4f6); }
  .attr-table td { padding: 8px 4px; }
  .attr-name { color: var(--sf-muted, #6c757d); width: 40%; }

  /* ── Video ── */
  .pdp-video { margin-bottom: 24px; }
  .video-wrap { position: relative; aspect-ratio: 16/9; border-radius: var(--sf-radius-lg, 12px); overflow: hidden; background: #000; }
  .video-wrap.video-short { aspect-ratio: 9/16; max-width: 360px; margin-inline: auto; }
  .video-actions {
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 2;
    display: flex;
    gap: 8px;
  }
  .video-btn {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    border: 0;
    background: rgba(0, 0, 0, 0.5);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }
  .video-progress {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 2;
    height: 16px;
    padding: 0;
    background: none;
    border: 0;
    cursor: pointer;
    display: flex;
    align-items: flex-end;
  }
  .video-progress-track {
    position: relative;
    width: 100%;
    height: 4px;
    background: rgba(255, 255, 255, 0.35);
  }
  .video-progress-fill {
    position: absolute;
    inset: 0 auto 0 0;
    background: #fff;
    transition: width 0.25s linear;
  }

  /* ── Reviews ── */
  .pdp-reviews { margin-bottom: 24px; }
  .pdp-reviews-title {
    font-size: 1.125rem;
    font-weight: 700;
    margin: 0 0 16px;
    color: var(--sf-text, #212529);
  }
  .reviews-meta { font-size: 0.875rem; font-weight: 400; color: var(--sf-muted, #6c757d); }
  .reviews-list { display: flex; flex-direction: column; gap: 12px; margin-bottom: 24px; }
  .review-card { padding: 14px; }
  .review-header { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 6px; }
  .review-author { font-weight: 600; font-size: 0.875rem; }
  .review-stars { color: #f59e0b; font-size: 0.875rem; }
  .review-date { color: var(--sf-muted, #9ca3af); font-size: 0.75rem; }
  .review-body { font-size: 0.875rem; color: var(--sf-text, #374151); margin: 0; }

  /* ── Review form ── */
  .review-form-wrap { padding: 20px; margin-bottom: 24px; }
  .review-form-title { font-size: 1rem; font-weight: 700; margin: 0 0 16px; }
  .form-field { margin-bottom: 14px; display: flex; flex-direction: column; gap: 6px; }
  .form-field label { font-size: 0.875rem; font-weight: 600; color: var(--sf-text, #374151); }
  .form-field input, .form-field textarea {
    width: 100%;
    border: 1px solid var(--sf-border, #d1d5db);
    border-radius: var(--sf-radius, 6px);
    padding: 8px 12px;
    font-size: 0.875rem;
    font-family: inherit;
    background: var(--sf-bg, #fff);
    color: var(--sf-text, #212529);
  }
  .form-field textarea { resize: vertical; }
  .star-picker { display: flex; gap: 4px; }
  .star-btn { background: none; border: none; font-size: 1.5rem; cursor: pointer; padding: 0; line-height: 1; }
  .review-msg { font-size: 0.875rem; margin: 0 0 10px; }
  .btn-submit {
    padding: 10px 24px;
    border: none;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
  }
  .btn-submit:disabled { opacity: 0.5; cursor: not-allowed; }

  /* ── Related ── */
  /* One scrollable row: ~2 cards visible on mobile, 4 on desktop */
  .pdp-related {
    margin: 16px 0 32px;
    padding-top: 24px;
    border-top: 1px solid var(--sf-border, #dee2e6);
  }
  .pdp-related-head { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 16px; }
  .pdp-related-title {
    font-family: var(--sf-heading-font, system-ui);
    font-weight: var(--sf-heading-weight, 700);
    font-size: 1.25rem;
    margin: 0;
    color: var(--sf-text, #212529);
  }
  .pdp-related-all { font-size: 0.8125rem; font-weight: 600; color: var(--sf-primary, #0d6efd); text-decoration: none; }
  .related-row {
    display: flex;
    gap: 12px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
    padding-bottom: 4px;
  }
  .related-row::-webkit-scrollbar { display: none; }
  .related-card {
    display: flex;
    flex-direction: column;
    background: var(--sf-surface, #fff);
    overflow: hidden;
    flex: 0 0 160px;
    scroll-snap-align: start;
  }
  @media (min-width: 1024px) {
    .related-row { gap: 24px; scrollbar-width: thin; padding-bottom: 8px; }
    .related-card { flex-basis: calc((100% - 3 * 24px) / 4); }
  }
  .related-img-wrap { position: relative; aspect-ratio: 1; width: 100%; overflow: hidden; }
  .related-oos {
    position: absolute;
    left: 8px;
    bottom: 8px;
    z-index: 3;
    font-size: 0.65rem;
    font-weight: 700;
    background: #fee2e2;
    color: #dc2626;
    padding: 2px 8px;
    border-radius: var(--sf-pill, 9999px);
  }
  .related-info { display: block; padding: 10px; text-decoration: none; color: inherit; }
  .related-title {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--sf-text, #212529);
    margin: 0 0 4px;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .related-price { font-size: 0.875rem; font-weight: 700; margin: 0; display: flex; flex-wrap: wrap; gap: 6px; align-items: baseline; }
  .related-price-orig { font-size: 0.75rem; font-weight: 400; text-decoration: line-through; color: var(--sf-muted, #6c757d); }

  /* ── Prose ── */
  :global(.prose p) { margin: 0 0 12px; }
  :global(.prose ul) { padding-left: 20px; }
</style>
