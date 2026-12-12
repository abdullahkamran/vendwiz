<script lang="ts">
  import type { Category } from '$lib/server/db/schema';
  import ImageUploader from './ImageUploader.svelte';
  import VariantsEditor from './VariantsEditor.svelte';
  import { validateProductForm, TAB_ORDER, type ProductTab } from './productFormValidation';
  import Stepper, { type Step, type StepStatus } from './Stepper.svelte';
  import StepGuide from './StepGuide.svelte';
  import { parseVideoSource, videoThumb } from '$lib/utils/video';
  import { sumFirstGroupStock } from '$lib/utils/stock';
  import AttributesTable from './AttributesTable.svelte';
  import { productSlugBase } from '$lib/utils/slug';

  // Textarea DOM ref for the description field (used by markdown toolbar)
  let descriptionEl: HTMLTextAreaElement | null = $state(null);

  function wrapDescription(before: string, after: string, placeholder = 'text') {
    const el = descriptionEl;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const sel = el.value.slice(start, end) || placeholder;
    description = el.value.slice(0, start) + before + sel + after + el.value.slice(end);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + sel.length);
    }, 0);
  }

  function insertDescription(text: string) {
    const el = descriptionEl;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    description = el.value.slice(0, start) + text + el.value.slice(end);
    setTimeout(() => {
      const pos = start + text.length;
      el.focus();
      el.setSelectionRange(pos, pos);
    }, 0);
  }

  type ImageRow = { id?: string; url: string; sortOrder: number };
  type VariantOption = { label: string; price_modifier: number; stockQty?: number; colorHex?: string; imageUrl?: string | null };
  type VariantRow = { id?: string; name: string; options: VariantOption[]; sizeChartUrl?: string };
  type AttributeRow = { id?: string; name: string; value: string };

  type ProductData = {
    id?: string;
    title: string;
    slug: string;
    categoryId: string | null;
    basePrice: string | number;
    salePrice?: string | number | null;
    description: string | null;
    seoTitle: string | null;
    seoDescription: string | null;
    youtubeUrl?: string | null;
    isPublished: boolean;
    stockQty: number;
    lowStockThreshold: number;
  };

  // Optional YouTube reels for the storefront Reels feed (also managed under Admin -> Reels)
  type ReelRow = { id?: string; videoUrl: string; caption: string; sortOrder: number };

  let {
    product = null,
    categories = [],
    images: initialImages = [],
    variants: initialVariants = [],
    attributes: initialAttributes = [],
    reels: initialReels = [],
    onSave
  }: {
    product?: ProductData | null;
    categories: Category[];
    images?: ImageRow[];
    variants?: VariantRow[];
    attributes?: AttributeRow[];
    reels?: ReelRow[];
    onSave: (data: Record<string, unknown>) => Promise<void>;
  } = $props();

  // Current step
  let activeTab = $state<ProductTab>('basic');

  // Form state
  let title = $state(product?.title ?? '');
  let categoryId = $state(product?.categoryId ?? '');
  let basePrice = $state(Number(product?.basePrice ?? 0));
  // Optional sale price (empty = not on sale)
  let salePrice = $state<number | null>(product?.salePrice != null ? Number(product.salePrice) : null);
  let description = $state(product?.description ?? '');
  let isPublished = $state(product?.isPublished ?? true);
  let stockQty = $state(product?.stockQty ?? 0);
  let lowStockThreshold = $state(product?.lowStockThreshold ?? 5);
  let seoTitle = $state(product?.seoTitle ?? '');
  let seoDescription = $state(product?.seoDescription ?? '');

  let images = $state<ImageRow[]>(initialImages.map((i) => ({ ...i })));
  let variants = $state<VariantRow[]>(
    initialVariants.map((v) => ({
      id: v.id,
      name: v.name,
      // Spread each option so stockQty is preserved alongside label/price_modifier
      options: Array.isArray(v.options) ? (v.options as VariantOption[]).map((o) => ({ ...o })) : [],
      sizeChartUrl: v.sizeChartUrl ?? ''
    }))
  );
  let attributes = $state<AttributeRow[]>(initialAttributes.map((a) => ({ ...a })));

  let saving = $state(false);
  let saveError = $state('');
  let unsaved = $state(false);
  // Set after a failed save attempt so invalid / missing fields show in red
  let showErrors = $state(false);

  let reels = $state<ReelRow[]>(initialReels.map((r) => ({ ...r })));
  function addReel() {
    const next = reels.length ? Math.max(...reels.map((r) => Number(r.sortOrder) || 0)) + 1 : 0;
    reels = [...reels, { videoUrl: '', caption: '', sortOrder: next }];
  }
  function removeReel(i: number) {
    reels = reels.filter((_, idx) => idx !== i);
  }

  // Mark unsaved on any change
  $effect(() => {
    title; categoryId; basePrice; salePrice; description; isPublished; reels;
    stockQty; lowStockThreshold; seoTitle; seoDescription;
    unsaved = true;
  });

  function handleTitleInput(e: Event) {
    title = (e.target as HTMLInputElement).value;
  }

  // Product address: made from the title when the product is first saved, then kept so links stay valid
  let urlSlug = $derived(product?.slug || productSlugBase(title || 'product'));

  let metaTitleCount = $derived(seoTitle.length);
  let metaDescCount = $derived(seoDescription.length);

  // With variants, inventory is the combined stock of all variant options (read-only here)
  let variantStock = $derived(sumFirstGroupStock(variants));
  let effectiveStock = $derived(variantStock ?? stockQty);

  function stockStatus(): { label: string; cls: string } {
    if (effectiveStock === 0) return { label: 'Out of Stock', cls: 'badge-red' };
    if (effectiveStock <= lowStockThreshold) return { label: 'Low Stock', cls: 'badge-yellow' };
    return { label: 'In Stock', cls: 'badge-green' };
  }

  // Turns raw server validation text (e.g. "variants.1.name: Too small…") into something a person can act on
  function friendlyError(msg: string): string {
    const m = msg.match(/variants.(d+).name/);
    if (m) return `Variant ${Number(m[1]) + 1} needs a name. Please fill in the highlighted field.`;
    return msg;
  }

  let validation = $derived(
    validateProductForm({
      title, basePrice, salePrice, stockQty: effectiveStock, lowStockThreshold, seoTitle, seoDescription,
      variants, attributes, reels
    })
  );
  let fe = $derived(validation.fields);

  async function handleSave() {
    saveError = '';
    if (!validation.valid) {
      showErrors = true;
      activeTab = TAB_ORDER.find((t) => validation.tabs.has(t)) ?? activeTab;
      saveError = 'Please fix the fields highlighted in red.';
      return;
    }
    saving = true;
    try {
      await onSave({
        title,
        categoryId: categoryId || null,
        basePrice,
        salePrice: salePrice ?? null,
        description,
        isPublished,
        stockQty: effectiveStock,
        lowStockThreshold,
        seoTitle,
        seoDescription,
        images: images.map((img, i) => ({ url: img.url, sortOrder: i })),
        variants,
        attributes,
        reels: reels.map((r) => ({ id: r.id, videoUrl: r.videoUrl.trim(), caption: r.caption.trim() || null, sortOrder: Number(r.sortOrder) || 0 }))
      });
      unsaved = false;
    } catch (err) {
      saveError = err instanceof Error ? friendlyError(err.message) : 'Save failed';
    } finally {
      saving = false;
    }
  }

  // ── Steps ──────────────────────────────────────────────────────────────────
  type StepMeta = { key: ProductTab; label: string; optional: boolean; title: string; description: string; tips: string[] };

  const STEPS: StepMeta[] = [
    {
      key: 'basic', label: 'Basic info', optional: false, title: 'Name, price and description',
      description: 'Start with what customers see first. The title and price appear on product cards and at the top of the product page, and the description is shown on the product page to explain what they are buying.',
      tips: ['Add a sale price to show the regular price crossed out.', 'Untick “Published” to keep the product hidden from customers while you finish it.']
    },
    {
      key: 'images', label: 'Images', optional: true, title: 'Product photos',
      description: 'Upload photos of the product. Customers see them in the gallery on the product page, and the first photo is the cover used on product cards and when the link is shared.',
      tips: ['Drag photos to change their order. The first one is the cover.', 'Clear, well-lit photos on a plain background sell best.']
    },
    {
      key: 'variants', label: 'Variants', optional: true, title: 'Options like size or colour',
      description: 'Add the choices a customer picks before adding to cart, such as Size (S, M, L) or Colour. Each option can have its own extra price, stock and photo.',
      tips: ['Skip this step if the product comes in only one version.', 'Once you add variants, stock is counted per option instead of for the whole product.']
    },
    {
      key: 'attributes', label: 'Attributes', optional: true, title: 'Product details',
      description: 'List facts about the product as a name and a value, for example “Material: Cotton” or “Weight: 250 g”. They are shown in the details section of the product page.',
      tips: ['Material and size or weight details get their own spot on the product page.']
    },
    {
      key: 'inventory', label: 'Inventory', optional: false, title: 'Stock',
      description: 'Enter how many you have. When stock reaches 0 the product shows as “Out of Stock” and can’t be added to cart. You are warned when it drops to the low-stock level.',
      tips: []
    },
    {
      key: 'seo', label: 'SEO', optional: true, title: 'Search engines and link previews',
      description: 'Choose how this product looks in Google results and when its link is shared. If you leave these empty, the product title and your store description are used.',
      tips: ['Keep the title under 60 characters and the description under 160.']
    },
    {
      key: 'reels', label: 'Reels', optional: true, title: 'Product videos',
      description: 'Add YouTube or YouTube Shorts videos of this product. They play in your storefront’s Reels feed with the price and an Add to cart button.',
      tips: ['You can also manage every reel under Admin → Reels.']
    }
  ];

  const isEdit = !!product?.id;
  const stepIndex = (k: ProductTab) => STEPS.findIndex((s) => s.key === k);
  let currentIndex = $derived(stepIndex(activeTab));
  let currentStep = $derived(STEPS[currentIndex]);
  let isLast = $derived(currentIndex === STEPS.length - 1);

  // Whether the store owner has put anything into an optional step
  function hasContent(k: ProductTab): boolean {
    switch (k) {
      case 'images': return images.length > 0;
      case 'variants': return variants.length > 0;
      case 'attributes': return attributes.length > 0;
      case 'seo': return !!(seoTitle.trim() || seoDescription.trim());
      case 'reels': return reels.length > 0;
      default: return true;
    }
  }

  // An existing product starts with filled steps ticked and empty optional ones marked as skipped
  let completed = $state<Set<ProductTab>>(
    new Set(isEdit ? STEPS.filter((s) => !s.optional || hasContent(s.key)).map((s) => s.key) : [])
  );
  let skipped = $state<Set<ProductTab>>(
    new Set(isEdit ? STEPS.filter((s) => s.optional && !hasContent(s.key)).map((s) => s.key) : [])
  );

  function mark(k: ProductTab, as: 'done' | 'skipped' | null) {
    const c = new Set(completed);
    const s = new Set(skipped);
    c.delete(k);
    s.delete(k);
    if (as === 'done') c.add(k);
    if (as === 'skipped') s.add(k);
    completed = c;
    skipped = s;
  }

  // Record how a step was left: done when valid and filled in, skipped when an optional step is empty
  function settle(k: ProductTab, movingForward: boolean) {
    if (validation.tabs.has(k)) return mark(k, null);
    const meta = STEPS[stepIndex(k)];
    if (!meta.optional || hasContent(k)) mark(k, 'done');
    else if (movingForward || skipped.has(k)) mark(k, 'skipped');
    else mark(k, null);
  }

  let formEl: HTMLDivElement | null = $state(null);

  function goTo(k: ProductTab) {
    if (k === activeTab) return;
    settle(activeTab, stepIndex(k) > currentIndex);
    activeTab = k;
    saveError = '';
    formEl?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function next() {
    if (validation.tabs.has(activeTab)) {
      showErrors = true;
      saveError = 'Please fix the fields highlighted in red to continue.';
      return;
    }
    if (!isLast) goTo(STEPS[currentIndex + 1].key);
  }

  function back() {
    if (currentIndex > 0) goTo(STEPS[currentIndex - 1].key);
  }

  function skip() {
    if (!hasContent(activeTab)) mark(activeTab, 'skipped');
    if (!isLast) goTo(STEPS[currentIndex + 1].key);
  }

  async function saveFromSteps() {
    settle(activeTab, true);
    await handleSave();
  }

  function statusOf(k: ProductTab): StepStatus {
    if (validation.tabs.has(k) && (showErrors || completed.has(k))) return 'error';
    if (completed.has(k)) return 'done';
    if (skipped.has(k)) return 'skipped';
    return 'todo';
  }

  let stepperSteps = $derived<Step[]>(
    STEPS.map((s) => ({ key: s.key, label: s.label, optional: s.optional, status: statusOf(s.key) }))
  );
</script>

<div class="product-form" bind:this={formEl}>
  <Stepper
    steps={stepperSteps}
    current={activeTab}
    label="Product steps"
    onselect={(k) => goTo(k as ProductTab)}
  />

  <!-- Step content -->
  <div class="tab-content">
    <div class="guide-wrap">
      <StepGuide
        number={currentIndex + 1}
        total={STEPS.length}
        title={currentStep.title}
        optional={currentStep.optional}
        description={currentStep.description}
        tips={currentStep.tips}
      />
    </div>
    <!-- Basic Info -->
    {#if activeTab === 'basic'}
      <div class="form-section">
        <div class="form-field">
          <label for="f-title">Title <span class="required">*</span></label>
          <input
            id="f-title"
            type="text"
            value={title}
            oninput={handleTitleInput}
            placeholder="e.g. Classic White T-Shirt"
            maxlength="200"
            class:field-invalid={showErrors && fe.title}
            aria-invalid={showErrors && !!fe.title}
          />
          {#if showErrors && fe.title}<span class="field-error-msg">{fe.title}</span>{/if}
        </div>

        <div class="form-row">
          <div class="form-field">
            <label for="f-category">Category</label>
            <select id="f-category" bind:value={categoryId}>
              <option value="">No category</option>
              {#each categories as cat}
                <option value={cat.id}>{cat.name}</option>
              {/each}
            </select>
          </div>

          <div class="form-field">
            <label for="f-price">Base Price <span class="required">*</span></label>
            <input
              id="f-price"
              type="number"
              bind:value={basePrice}
              min="0"
              step="0.01"
              placeholder="0.00"
              class:field-invalid={showErrors && fe.basePrice}
              aria-invalid={showErrors && !!fe.basePrice}
            />
          {#if showErrors && fe.basePrice}<span class="field-error-msg">{fe.basePrice}</span>{/if}
          </div>
        </div>

        <div class="form-row">
          <div class="form-field">
            <label for="f-sale-price">Sale Price (optional)</label>
            <input
              id="f-sale-price"
              type="number"
              bind:value={salePrice}
              min="0"
              step="0.01"
              placeholder="Leave empty if not on sale"
              class:field-invalid={showErrors && fe.salePrice}
              aria-invalid={showErrors && !!fe.salePrice}
            />
            {#if showErrors && fe.salePrice}<span class="field-error-msg">{fe.salePrice}</span>{/if}
            <span class="field-hint">Must be lower than the base price. Customers see the base price crossed out.</span>
          </div>
        </div>

        <div class="form-field">
          <label for="f-description">Description</label>
          <!-- Markdown toolbar — mirrors the policies editor pattern -->
          <div class="md-toolbar">
            <button type="button" title="Bold" onclick={() => wrapDescription('**', '**', 'bold text')} class="md-btn"><strong>B</strong></button>
            <button type="button" title="Italic" onclick={() => wrapDescription('_', '_', 'italic text')} class="md-btn"><em>I</em></button>
            <button type="button" title="Numbered list" onclick={() => insertDescription('\n1. ')} class="md-btn">1. List</button>
            <button type="button" title="New line" onclick={() => insertDescription('\n')} class="md-btn">↵</button>
          </div>
          <textarea
            id="f-description"
            bind:value={description}
            bind:this={descriptionEl}
            rows="5"
            placeholder="Product description… (markdown supported)"
          ></textarea>
          <span class="field-hint">Markdown supported (e.g. **bold**, _italic_, 1. numbered list)</span>
        </div>

        <div class="form-field form-field-toggle">
          <label>
            <input type="checkbox" bind:checked={isPublished} />
            Published (visible to customers)
          </label>
        </div>
      </div>
    {/if}

    <!-- Images -->
    {#if activeTab === 'images'}
      <div class="form-section">
        <ImageUploader
          images={images}
          onChange={(updated) => { images = updated; unsaved = true; }}
        />
      </div>
    {/if}

    <!-- Variants -->
    {#if activeTab === 'variants'}
      <div class="form-section">
        <VariantsEditor
          variants={variants}
          productImages={images}
          {showErrors}
          onChange={(updated) => { variants = updated; unsaved = true; }}
        />
      </div>
    {/if}

    <!-- Attributes -->
    {#if activeTab === 'attributes'}
      <div class="form-section">
        <AttributesTable
          attributes={attributes}
          {showErrors}
          onChange={(updated) => { attributes = updated; unsaved = true; }}
        />
      </div>
    {/if}

    <!-- Inventory -->
    {#if activeTab === 'inventory'}
      <div class="form-section">
        <div class="stock-status-row">
          <span class="stock-label">Current Status:</span>
          <span class="badge {stockStatus().cls}">{stockStatus().label}</span>
        </div>

        <div class="form-row">
          <div class="form-field">
            <label for="f-stock">Stock Quantity</label>
            <input
              id="f-stock"
              type="number"
              value={effectiveStock}
              oninput={(e) => (stockQty = (e.currentTarget as HTMLInputElement).valueAsNumber)}
              disabled={variantStock !== null}
              min="0"
              step="1"
              class:field-invalid={showErrors && fe.stockQty}
            />
            {#if variantStock !== null}
              <span class="field-hint">Calculated from your variants' stock. Change it per option in the Variants step.</span>
            {/if}
          {#if showErrors && fe.stockQty}<span class="field-error-msg">{fe.stockQty}</span>{/if}
          </div>

          <div class="form-field">
            <label for="f-threshold">Low Stock Threshold</label>
            <input
              id="f-threshold"
              type="number"
              bind:value={lowStockThreshold}
              min="0"
              step="1"
              class:field-invalid={showErrors && fe.lowStockThreshold}
            />
          {#if showErrors && fe.lowStockThreshold}<span class="field-error-msg">{fe.lowStockThreshold}</span>{/if}
            <span class="field-hint">Alert when stock falls to or below this number</span>
          </div>
        </div>
      </div>
    {/if}

    <!-- SEO -->
    {#if activeTab === 'seo'}
      <div class="form-section">
        <div class="form-field">
          <label for="f-meta-title">
            Meta Title
            <span class="char-count" class:over-limit={metaTitleCount > 60}>
              {metaTitleCount}/60
            </span>
          </label>
          <input
            id="f-meta-title"
            type="text"
            bind:value={seoTitle}
            maxlength="60"
            placeholder="Page title for search engines"
            class:field-invalid={showErrors && fe.seoTitle}
          />
          {#if showErrors && fe.seoTitle}<span class="field-error-msg">{fe.seoTitle}</span>{/if}
        </div>

        <div class="form-field">
          <label for="f-meta-desc">
            Meta Description
            <span class="char-count" class:over-limit={metaDescCount > 160}>
              {metaDescCount}/160
            </span>
          </label>
          <textarea
            id="f-meta-desc"
            bind:value={seoDescription}
            maxlength="160"
            rows="3"
            placeholder="Brief description for search engines"
            class:field-invalid={showErrors && fe.seoDescription}
          ></textarea>
          {#if showErrors && fe.seoDescription}<span class="field-error-msg">{fe.seoDescription}</span>{/if}
        </div>

        {#if seoTitle || seoDescription || title}
          <div class="seo-preview">
            <div class="seo-preview-label">Google Preview</div>
            <div class="seo-snippet">
              <div class="seo-title">{seoTitle || title || 'Page Title'}</div>
              <div class="seo-url">yourstore.vendwiz.com/products/{urlSlug}</div>
              <div class="seo-desc">{seoDescription || description || 'No description set.'}</div>
            </div>
          </div>
        {/if}
      </div>
    {/if}

    <!-- Reels (optional) -->
    {#if activeTab === 'reels'}
      <div class="form-section">
        {#if reels.length === 0}
          <p class="empty-hint">No reels yet. Paste a YouTube link to add one, or skip this step.</p>
        {/if}

        {#each reels as reel, i}
          {@const src = parseVideoSource(reel.videoUrl)}
          {@const bad = showErrors && !src}
          <div class="reel-row">
            <div class="reel-thumb">
              {#if src}<img src={videoThumb(src)} alt="" />{:else}<span>&#9654;</span>{/if}
            </div>
            <div class="reel-fields">
              <div class="form-field">
                <label for="f-reel-url-{i}">YouTube link</label>
                <input
                  id="f-reel-url-{i}"
                  type="text"
                  inputmode="url"
                  bind:value={reel.videoUrl}
                  placeholder="https://www.youtube.com/shorts/..."
                  class:field-invalid={bad}
                  aria-invalid={bad}
                />
                {#if bad}
                  <span class="field-error-msg">Enter a YouTube or YouTube Shorts link</span>
                {:else if reel.videoUrl.trim() && src}
                  <span class="field-hint">&#10003; {src.isShort ? 'YouTube Short' : 'YouTube video'}</span>
                {/if}
              </div>
              <div class="reel-meta">
                <div class="form-field reel-caption-field">
                  <label for="f-reel-caption-{i}">Caption (optional)</label>
                  <input id="f-reel-caption-{i}" type="text" maxlength="300" bind:value={reel.caption} placeholder="e.g. Just launched" />
                </div>
                <div class="form-field reel-order-field">
                  <label for="f-reel-order-{i}">Order</label>
                  <input id="f-reel-order-{i}" type="number" bind:value={reel.sortOrder} />
                </div>
              </div>
            </div>
            <button type="button" class="btn-delete btn-sm reel-remove" onclick={() => removeReel(i)} aria-label="Remove reel">Remove</button>
          </div>
        {/each}

        <button type="button" class="btn-add" onclick={addReel}>+ Add reel</button>
      </div>
    {/if}
  </div>

  <!-- Sticky footer: step navigation and save -->
  <div class="save-bar">
    <button type="button" class="btn-ghost" onclick={back} disabled={currentIndex === 0}>
      &larr; Back
    </button>

    <div class="save-status">
      {#if saveError}
        <span class="save-error">{saveError}</span>
      {:else if isEdit && unsaved}
        <span class="unsaved-indicator">Unsaved changes</span>
      {:else}
        <span class="unsaved-indicator">Step {currentIndex + 1} of {STEPS.length}</span>
      {/if}
    </div>

    {#if currentStep.optional && !isLast}
      <button type="button" class="btn-ghost" onclick={skip}>Skip this step</button>
    {/if}

    {#if isLast}
      <button class="btn-primary" onclick={saveFromSteps} disabled={saving}>
        {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Save product'}
      </button>
    {:else}
      {#if isEdit}
        <!-- Editing: save at any point without walking through every step -->
        <button class="btn-secondary" onclick={saveFromSteps} disabled={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      {/if}
      <button type="button" class="btn-primary" onclick={next}>
        Continue &rarr;
      </button>
    {/if}
  </div>
</div>

<style>
  .product-form {
    display: flex;
    flex-direction: column;
    gap: 0;
    background: #fff;
    border: 1px solid #e5e5e5;
    border-radius: 10px;
    overflow: hidden;
  }

  .guide-wrap { padding: 1.25rem 1.5rem 0; }
  .empty-hint { margin: 0; font-size: 0.85rem; color: var(--color-secondary); }
  .reel-row {
    display: flex;
    gap: 0.75rem;
    align-items: flex-start;
    padding: 0.75rem;
    margin-bottom: 0.75rem;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
  }
  .reel-thumb {
    width: 56px;
    height: 72px;
    flex-shrink: 0;
    border-radius: 6px;
    overflow: hidden;
    background: #f3f4f6;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #9ca3af;
  }
  .reel-thumb img { width: 100%; height: 100%; object-fit: cover; }
  .reel-fields { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 0.5rem; }
  .reel-meta { display: flex; gap: 0.75rem; flex-wrap: wrap; }
  .reel-caption-field { flex: 1; min-width: 180px; }
  .reel-order-field { width: 90px; }
  .reel-remove { flex-shrink: 0; }

  /* Content */
  .tab-content {
    flex: 1;
  }

  .form-section {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }

  /* Form fields */
  .form-field {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .form-field label {
    font-weight: 600;
    font-size: 0.85rem;
    color: var(--color-text);
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  .form-field input[type='text'],
  .form-field input[type='number'],
  .form-field select,
  .form-field textarea {
    padding: 0.5rem 0.75rem;
    border: 1px solid #e0e0e0;
    border-radius: 6px;
    font-size: 0.9rem;
    background: #fff;
    width: 100%;
    font-family: inherit;
  }

  .form-field input:focus,
  .form-field select:focus,
  .form-field textarea:focus {
    outline: none;
    border-color: var(--color-accent);
  }

  .form-field textarea {
    resize: vertical;
    min-height: 80px;
  }

  .form-field-toggle label {
    flex-direction: row;
    align-items: center;
    gap: 0.5rem;
    font-weight: 500;
    cursor: pointer;
  }

  .form-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
  }

  .field-hint {
    font-size: 0.76rem;
    color: var(--color-secondary);
  }

  .required {
    color: #cc3333;
  }

  .form-field :global(.field-invalid) {
    border-color: #cc3333;
    background: #fff5f5;
  }

  .field-error-msg {
    color: #cc3333;
    font-size: 0.78rem;
  }

  /* Inventory */
  .stock-status-row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .stock-label {
    font-weight: 600;
    font-size: 0.875rem;
  }

  .badge {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 12px;
    font-size: 0.8rem;
    font-weight: 600;
  }

  .badge-green {
    background: #e6f4ea;
    color: #137333;
  }

  .badge-yellow {
    background: #fff8e1;
    color: #7a5800;
  }

  .badge-red {
    background: #ffe0e0;
    color: #990000;
  }

  /* SEO */
  .char-count {
    font-weight: 400;
    font-size: 0.75rem;
    color: var(--color-secondary);
    margin-left: auto;
  }

  .char-count.over-limit {
    color: #cc3333;
  }

  .seo-preview {
    border: 1px solid #e5e5e5;
    border-radius: 8px;
    overflow: hidden;
  }

  .seo-preview-label {
    background: var(--color-surface);
    padding: 0.4rem 0.75rem;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--color-secondary);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    border-bottom: 1px solid #e5e5e5;
  }

  .seo-snippet {
    padding: 0.75rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .seo-title {
    color: #1a0dab;
    font-size: 1rem;
    font-weight: 500;
  }

  .seo-url {
    color: #006621;
    font-size: 0.78rem;
  }

  .seo-desc {
    color: #545454;
    font-size: 0.8rem;
    line-height: 1.5;
  }

  /* Save bar */
  .save-bar {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.85rem 1.5rem;
    border-top: 1px solid #e5e5e5;
    background: #fafafa;
    position: sticky;
    bottom: 0;
    flex-wrap: wrap;
    z-index: 2;
  }

  .save-status {
    flex: 1;
    min-width: 0;
  }

  .save-error {
    color: #cc3333;
    font-size: 0.85rem;
  }

  .unsaved-indicator {
    font-size: 0.8rem;
    color: var(--color-secondary);
  }

  .btn-ghost,
  .btn-secondary {
    background: #fff;
    border: 1px solid #e0e0e0;
    color: var(--color-text);
    padding: 0.55rem 1rem;
    border-radius: 6px;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: background 0.15s, border-color 0.15s;
  }

  .btn-ghost {
    border-color: transparent;
    background: none;
    color: var(--color-secondary);
  }

  .btn-ghost:hover:not(:disabled),
  .btn-secondary:hover:not(:disabled) {
    background: #f0f0f0;
    color: var(--color-text);
  }

  .btn-ghost:disabled,
  .btn-secondary:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .btn-primary {
    background: var(--color-text);
    color: #fff;
    border: none;
    padding: 0.55rem 1.25rem;
    border-radius: 6px;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.15s;
    white-space: nowrap;
  }

  .btn-primary:hover:not(:disabled) {
    opacity: 0.85;
  }

  .btn-primary:disabled {
    opacity: 0.5;
    cursor: default;
  }

  /* Markdown toolbar */
  .md-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-bottom: 4px;
  }

  .md-btn {
    background: none;
    border: 1px solid #e0e0e0;
    border-radius: 4px;
    padding: 3px 8px;
    font-size: 0.8rem;
    cursor: pointer;
    line-height: 1.4;
    color: var(--color-text);
    transition: background 0.1s;
  }

  .md-btn:hover {
    background: #f0f0f0;
    border-color: var(--color-accent);
  }

  .field-hint {
    font-size: 0.78rem;
    color: var(--color-secondary);
    margin-top: 2px;
  }
</style>
