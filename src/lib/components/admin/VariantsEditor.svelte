<script lang="ts">
  import { mediaUrl } from '$lib/media';
  import { isValidSizeChartUrl } from './productFormValidation';
  import { isEmptyOption } from '$lib/utils/productInput';
  import { addVariant as addVariantUtil, addOptionCarryingStock, updateOptionStock as updateOptionStockUtil, updateOptionColorHex as updateOptionColorHexUtil } from './variantsEditorUtils';
  type VariantOption = { label: string; price_modifier: number; stockQty?: number; colorHex?: string; imageUrl?: string | null };
  type VariantRow = { id?: string; name: string; options: VariantOption[]; sizeChartUrl?: string };

  // Returns true when the variant group name indicates a colour group
  function isColorGroup(name: string): boolean {
    return /colou?r/i.test(name);
  }

  let {
    variants = [],
    onChange,
    showErrors = false,
    productImages = [],
    productStock = 0,
    basePrice = 0
  }: {
    variants: VariantRow[];
    onChange: (variants: VariantRow[]) => void;
    // When true, required fields left empty are highlighted in red
    showErrors?: boolean;
    // The product's gallery images, offered as choices for an option's image
    productImages?: { url: string }[];
    // The product's own stock, given to the first option added so inventory isn't reset to 0
    productStock?: number;
    // The product's base price; an option's price is stored as the difference from it
    basePrice?: number;
  } = $props();

  const base = $derived(Number(basePrice) || 0);
  const round2 = (n: number) => Math.round(n * 100) / 100;

  let rows = $state<VariantRow[]>(
    variants.map((v) => ({
      ...v,
      options: (v.options ?? []).map((o) => ({ ...o })),
      sizeChartUrl: v.sizeChartUrl ?? ''
    }))
  );

  function addVariant() {
    rows = addVariantUtil(rows, productStock);
    onChange(rows);
  }

  function removeVariant(vi: number) {
    rows = rows.filter((_, i) => i !== vi);
    onChange(rows);
  }

  function updateVariantName(vi: number, name: string) {
    rows = rows.map((r, i) => (i === vi ? { ...r, name } : r));
    onChange(rows);
  }

  function addOption(vi: number) {
    rows = addOptionCarryingStock(rows, vi, productStock);
    onChange(rows);
  }

  function removeOption(vi: number, oi: number) {
    rows = rows.map((r, i) =>
      i === vi ? { ...r, options: r.options.filter((_, j) => j !== oi) } : r
    );
    onChange(rows);
  }

  function updateOptionLabel(vi: number, oi: number, label: string) {
    rows = rows.map((r, i) =>
      i === vi
        ? {
            ...r,
            options: r.options.map((o, j) => (j === oi ? { ...o, label } : o))
          }
        : r
    );
    onChange(rows);
  }

  function updateOptionColorHex(vi: number, oi: number, colorHex: string) {
    // Delegates to the pure utility so the label auto-population logic is
    // unit-testable without mounting the component.
    rows = updateOptionColorHexUtil(rows, vi, oi, colorHex);
    onChange(rows);
  }

  // The Price field shows the option's full price; empty means it costs the same as the product
  function updateOptionPrice(vi: number, oi: number, priceStr: string) {
    const price = parseFloat(priceStr);
    const price_modifier = Number.isNaN(price) ? 0 : round2(price - base);
    rows = rows.map((r, i) =>
      i === vi
        ? {
            ...r,
            options: r.options.map((o, j) => (j === oi ? { ...o, price_modifier } : o))
          }
        : r
    );
    onChange(rows);
  }

  function updateOptionStock(vi: number, oi: number, str: string) {
    rows = updateOptionStockUtil(rows, vi, oi, str);
    onChange(rows);
  }

  // Colour-specific product image: uploaded per option, optional
  let uploadingKey = $state<string | null>(null);
  let imageError = $state('');
  let pickerKey = $state<string | null>(null);

  function updateOptionImage(vi: number, oi: number, imageUrl: string) {
    rows = rows.map((r, i) =>
      i === vi
        ? { ...r, options: r.options.map((o, j) => (j === oi ? { ...o, imageUrl } : o)) }
        : r
    );
    onChange(rows);
  }

  async function uploadOptionImage(vi: number, oi: number, file: File | undefined) {
    if (!file) return;
    imageError = '';
    if (!file.type.startsWith('image/')) {
      imageError = 'Only image files are accepted';
      return;
    }
    uploadingKey = `${vi}-${oi}`;
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'variants');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: formData });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        imageError = data?.message ?? 'Image upload failed';
        return;
      }
      const { url } = await res.json();
      updateOptionImage(vi, oi, url as string);
    } catch {
      imageError = 'Network error during upload';
    } finally {
      uploadingKey = null;
    }
  }

  function updateSizeChartUrl(vi: number, url: string) {
    rows = rows.map((r, i) => (i === vi ? { ...r, sizeChartUrl: url } : r));
    onChange(rows);
  }
</script>

<div class="variants-editor">
  {#each rows as variant, vi}
    <div class="variant-block">
      <div class="variant-header">
        <div class="variant-name-wrap">
          <input
            type="text"
            class="variant-name-input"
            class:field-invalid={showErrors && !variant.name.trim() && variant.options.some((o) => !isEmptyOption(o))}
            value={variant.name}
            placeholder="Variant name (e.g. Size, Color)"
            aria-invalid={showErrors && !variant.name.trim() && variant.options.some((o) => !isEmptyOption(o))}
            oninput={(e) => updateVariantName(vi, (e.target as HTMLInputElement).value)}
          />
          {#if showErrors && !variant.name.trim() && variant.options.some((o) => !isEmptyOption(o))}
            <span class="field-error-msg">Variant name is required</span>
          {/if}
        </div>
        <button type="button" class="btn-remove-variant" onclick={() => removeVariant(vi)}>
          Remove Variant
        </button>
      </div>

      <div class="options-table-wrap">
        <table class="options-table">
          <thead>
            <tr>
              {#if isColorGroup(variant.name)}<th>Color</th>{/if}
              <th>Option Label</th>
              <th>Image (optional)</th>
              <th>Price</th>
              <th>Stock</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {#each variant.options as option, oi}
              <tr>
                {#if isColorGroup(variant.name)}
                  <td class="color-cell">
                    <input
                      type="color"
                      value={option.colorHex ?? '#000000'}
                      title="Pick colour"
                      oninput={(e) =>
                        updateOptionColorHex(vi, oi, (e.target as HTMLInputElement).value)}
                      class="color-swatch-input"
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      value={option.label}
                      placeholder="Color name (e.g. Red)"
                      oninput={(e) =>
                        updateOptionLabel(vi, oi, (e.target as HTMLInputElement).value)}
                    />
                  </td>
                {:else}
                  <td>
                    <input
                      type="text"
                      value={option.label}
                      placeholder="e.g. Small"
                      oninput={(e) =>
                        updateOptionLabel(vi, oi, (e.target as HTMLInputElement).value)}
                    />
                  </td>
                {/if}
                <td class="option-image-cell">
                  {#if option.imageUrl}
                    <img class="option-image-thumb" src={mediaUrl(option.imageUrl)} alt="{option.label || 'Option'} image" />
                  {/if}
                  <button
                    type="button"
                    class="btn-pick-option-image"
                    onclick={() => (pickerKey = pickerKey === `${vi}-${oi}` ? null : `${vi}-${oi}`)}
                  >
                    {uploadingKey === `${vi}-${oi}` ? 'Uploading…' : option.imageUrl ? 'Change' : 'Select image'}
                  </button>
                  {#if option.imageUrl}
                    <button
                      type="button"
                      class="btn-remove-option"
                      title="Remove image (the default product image will be shown)"
                      onclick={() => updateOptionImage(vi, oi, '')}
                    >
                      &times;
                    </button>
                  {/if}
                  {#if pickerKey === `${vi}-${oi}`}
                    <div class="image-picker" role="dialog" aria-label="Select image for this option">
                      {#if productImages.length > 0}
                        <p class="image-picker-title">Choose from product images</p>
                        <div class="image-picker-grid">
                          {#each productImages as img}
                            <button
                              type="button"
                              class="image-picker-item"
                              class:image-picker-item--active={option.imageUrl === img.url}
                              onclick={() => { updateOptionImage(vi, oi, img.url); pickerKey = null; }}
                            >
                              <img src={mediaUrl(img.url)} alt="" />
                            </button>
                          {/each}
                        </div>
                      {/if}
                      <label class="btn-upload-option-image">
                        Upload new image
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          disabled={uploadingKey !== null}
                          onchange={(e) => {
                            const input = e.target as HTMLInputElement;
                            uploadOptionImage(vi, oi, input.files?.[0]);
                            input.value = '';
                            pickerKey = null;
                          }}
                        />
                      </label>
                      <button type="button" class="image-picker-close" onclick={() => (pickerKey = null)}>Close</button>
                    </div>
                  {/if}
                </td>
                <td>
                  <input
                    type="number"
                    value={round2(base + (option.price_modifier ?? 0))}
                    min="0"
                    step="0.01"
                    placeholder={String(base)}
                    title="Leave empty to use the product price"
                    onchange={(e) =>
                      updateOptionPrice(vi, oi, (e.target as HTMLInputElement).value)}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    value={option.stockQty ?? 0}
                    min="0"
                    step="1"
                    placeholder="0"
                    oninput={(e) =>
                      updateOptionStock(vi, oi, (e.target as HTMLInputElement).value)}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    class="btn-remove-option"
                    onclick={() => removeOption(vi, oi)}
                    title="Remove option"
                  >
                    &times;
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
        <button type="button" class="btn-add-option" onclick={() => addOption(vi)}>
          + Add Option
        </button>
      </div>

      {#if variant.name.toLowerCase() === 'size'}
        <div class="size-chart-section">
          <label class="size-chart-label" for="size-chart-{vi}">Size Chart Image URL</label>
          <input
            id="size-chart-{vi}"
            type="text"
            class="size-chart-input"
            value={variant.sizeChartUrl ?? ''}
            placeholder="https://example.com/size-chart.jpg"
            class:field-invalid={showErrors && !isValidSizeChartUrl(variant.sizeChartUrl)}
            oninput={(e) => updateSizeChartUrl(vi, (e.target as HTMLInputElement).value)}
          />
          {#if showErrors && !isValidSizeChartUrl(variant.sizeChartUrl)}
            <span class="field-error-msg">Enter a valid https:// image link</span>
          {/if}
          {#if variant.sizeChartUrl}
            <img
              class="size-chart-preview"
              src={mediaUrl(variant.sizeChartUrl)}
              alt="Size chart preview"
            />
          {/if}
        </div>
      {/if}
    </div>
  {/each}

  {#if imageError}
    <p class="field-error-msg">{imageError}</p>
  {/if}

  {#if rows.length === 0}
    <p class="empty-msg">No variants yet.</p>
  {/if}

  <button type="button" class="btn-add-variant" onclick={addVariant}>+ Add Variant</button>
</div>

<style>
  .variants-editor {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .variant-block {
    border: 1px solid #e5e5e5;
    border-radius: 8px;
    padding: 1rem;
    background: #fafafa;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .variant-header {
    display: flex;
    gap: 0.75rem;
    align-items: center;
  }

  .variant-name-wrap {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .variant-header {
    align-items: flex-start;
  }

  .field-invalid {
    border-color: #cc3333 !important;
    background: #fff5f5 !important;
  }

  .field-error-msg {
    color: #cc3333;
    font-size: 0.78rem;
  }

  .variant-name-input {
    width: 100%;
    padding: 0.5rem 0.75rem;
    border: 1px solid #e0e0e0;
    border-radius: 6px;
    font-size: 0.9rem;
    font-weight: 600;
    background: #fff;
  }

  .variant-name-input:focus {
    outline: none;
    border-color: var(--color-accent);
  }

  .btn-remove-variant {
    background: none;
    border: 1px solid #cc3333;
    color: #cc3333;
    padding: 0.4rem 0.75rem;
    border-radius: 6px;
    font-size: 0.8rem;
    cursor: pointer;
    white-space: nowrap;
  }

  .btn-remove-variant:hover {
    background: #ffe0e0;
  }

  .options-table-wrap {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .options-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.875rem;
  }

  .options-table th {
    text-align: left;
    padding: 0.4rem 0.5rem;
    background: #fff;
    border-bottom: 1px solid #e5e5e5;
    font-weight: 600;
    color: var(--color-secondary);
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .options-table td {
    padding: 0.35rem 0.4rem;
    border-bottom: 1px solid #f0f0f0;
  }

  .options-table td input {
    width: 100%;
    padding: 0.35rem 0.5rem;
    border: 1px solid #e0e0e0;
    border-radius: 4px;
    font-size: 0.875rem;
    background: #fff;
  }

  .options-table td input:focus {
    outline: none;
    border-color: var(--color-accent);
  }

  .btn-remove-option {
    background: none;
    border: none;
    color: #cc3333;
    font-size: 1.1rem;
    padding: 0.2rem 0.4rem;
    cursor: pointer;
    border-radius: 4px;
    line-height: 1;
  }

  .btn-remove-option:hover {
    background: #ffe0e0;
  }

  .btn-add-option {
    align-self: flex-start;
    background: none;
    border: 1px dashed #aaa;
    color: var(--color-secondary);
    padding: 0.35rem 0.6rem;
    border-radius: 5px;
    font-size: 0.8rem;
    cursor: pointer;
    transition: border-color 0.15s, color 0.15s;
  }

  .btn-add-option:hover {
    border-color: var(--color-accent);
    color: var(--color-accent);
  }

  .btn-add-variant {
    align-self: flex-start;
    background: none;
    border: 1px dashed var(--color-accent);
    color: var(--color-accent);
    padding: 0.4rem 0.75rem;
    border-radius: 6px;
    font-size: 0.875rem;
    cursor: pointer;
    transition: background 0.15s;
  }

  .btn-add-variant:hover {
    background: #f3f4f6;
  }

  .empty-msg {
    color: var(--color-secondary);
    font-size: 0.875rem;
    font-style: italic;
  }

  .size-chart-section {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding-top: 0.5rem;
    border-top: 1px solid #e5e5e5;
  }

  .size-chart-label {
    font-weight: 600;
    font-size: 0.82rem;
    color: var(--color-text);
  }

  .size-chart-input {
    padding: 0.45rem 0.6rem;
    border: 1px solid #e0e0e0;
    border-radius: 5px;
    font-size: 0.875rem;
    background: #fff;
    width: 100%;
  }

  .size-chart-input:focus {
    outline: none;
    border-color: var(--color-accent);
  }

  .size-chart-preview {
    max-width: 240px;
    max-height: 160px;
    object-fit: contain;
    border: 1px solid #e0e0e0;
    border-radius: 4px;
    margin-top: 0.25rem;
  }

  /* Colour option image */
  .option-image-cell {
    white-space: nowrap;
    width: 170px;
    position: relative;
  }

  .btn-pick-option-image {
    background: none;
    border: 1px dashed #aaa;
    color: var(--color-secondary);
    padding: 0.3rem 0.6rem;
    border-radius: 5px;
    font-size: 0.8rem;
    cursor: pointer;
  }

  .btn-pick-option-image:hover {
    border-color: var(--color-accent);
    color: var(--color-accent);
  }

  .image-picker {
    position: absolute;
    right: 0;
    top: 100%;
    z-index: 20;
    width: 260px;
    padding: 0.6rem;
    background: #fff;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    white-space: normal;
  }

  .image-picker-title {
    margin: 0;
    font-size: 0.78rem;
    color: var(--color-secondary);
  }

  .image-picker-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.35rem;
  }

  .image-picker-item {
    padding: 0;
    border: 2px solid transparent;
    border-radius: 4px;
    background: none;
    cursor: pointer;
    aspect-ratio: 1;
  }

  .image-picker-item img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 3px;
    display: block;
  }

  .image-picker-item:hover,
  .image-picker-item--active {
    border-color: var(--color-accent);
  }

  .image-picker-close {
    align-self: flex-end;
    background: none;
    border: none;
    color: var(--color-secondary);
    font-size: 0.78rem;
    cursor: pointer;
  }

  .option-image-thumb {
    width: 36px;
    height: 36px;
    object-fit: cover;
    border: 1px solid #e0e0e0;
    border-radius: 4px;
    vertical-align: middle;
    margin-right: 0.25rem;
  }

  .btn-upload-option-image {
    display: inline-block;
    border: 1px dashed #aaa;
    color: var(--color-secondary);
    padding: 0.3rem 0.6rem;
    border-radius: 5px;
    font-size: 0.8rem;
    cursor: pointer;
  }

  .btn-upload-option-image:hover {
    border-color: var(--color-accent);
    color: var(--color-accent);
  }

  /* Colour group swatch picker */
  .color-cell {
    width: 44px;
    padding: 0.25rem 0.4rem;
  }

  .color-swatch-input {
    width: 32px;
    height: 28px;
    padding: 1px;
    border: 1px solid #e0e0e0;
    border-radius: 4px;
    cursor: pointer;
    background: none;
  }
</style>
