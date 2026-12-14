<script lang="ts">
  import { mediaUrl } from '$lib/media';
  import type { PageData } from './$types';
  import type { Category } from '$lib/server/db/schema';

  let { data }: { data: PageData } = $props();

  type ProductRow = {
    id: string;
    title: string;
    slug: string;
    categoryId: string | null;
    basePrice: string;
    salePrice?: string | null;
    isPublished: boolean;
    stockQty: number;
    lowStockThreshold: number;
    primaryImage: string | null;
    createdAt: Date;
    updatedAt: Date;
  };

  let categories = $state<Category[]>(data.categories as Category[]);
  let products = $state<ProductRow[]>([]);
  let currencySymbol = $derived(data.store.currencySymbol);
  let total = $state(0);
  let page = $state(1);
  let pages = $state(1);
  let loading = $state(false);
  let search = $state('');
  let filterCategory = $state('');
  let filterStatus = $state('');
  let deleteTarget = $state<ProductRow | null>(null);
  let lowStockCount = $state(0);
  let outOfStockCount = $state(0);

  async function loadProducts(signal?: AbortSignal) {
    loading = true;
    const params = new URLSearchParams({
      page: String(page),
      limit: '20',
      ...(search && { search }),
      ...(filterCategory && { category: filterCategory }),
      ...(filterStatus && { status: filterStatus })
    });
    try {
      const res = await fetch(`/api/admin/products?${params}`, { signal });
      if (res.ok) {
        const json = await res.json();
        products = json.data;
        total = json.total;
        pages = json.pages;
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') throw e;
    } finally {
      if (!signal?.aborted) loading = false;
    }
  }

  async function loadStockCounts() {
    const res = await fetch('/api/admin/products/low-stock-count');
    if (res.ok) {
      const j = await res.json();
      lowStockCount = j.lowStock;
      outOfStockCount = j.outOfStock;
    }
  }

  // $effect is the sole fetch trigger — handlers only update state
  let searchDebounce: ReturnType<typeof setTimeout>;

  $effect(() => {
    const controller = new AbortController();
    loadProducts(controller.signal);
    loadStockCounts();
    return () => controller.abort();
  });

  function handleSearch(e: Event) {
    const val = (e.target as HTMLInputElement).value;
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      search = val;
      page = 1;
    }, 300);
  }

  function handleFilter() {
    page = 1;
  }

  function prevPage() {
    if (page > 1) page--;
  }

  function nextPage() {
    if (page < pages) page++;
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    deleteTarget = null;
    const res = await fetch(`/api/admin/products/${id}`, { method: 'DELETE' });
    if (res.ok) {
      loadProducts();
      loadStockCounts();
    } else {
      alert('Failed to delete product');
    }
  }

  function getCategoryName(id: string | null) {
    if (!id) return '—';
    return categories.find((c) => c.id === id)?.name ?? '—';
  }

  function stockBadgeClass(qty: number, threshold: number): string {
    if (qty === 0) return 'adm-badge--red';
    if (qty <= threshold) return 'adm-badge--amber';
    return 'adm-badge--green';
  }

  function stockBadgeLabel(qty: number, threshold: number): string {
    if (qty === 0) return 'Out of Stock';
    if (qty <= threshold) return `Low · ${qty} left`;
    return `${qty} in stock`;
  }

</script>

<div class="adm-page">
  <div class="adm-head">
    <div>
      <h1 class="adm-title">Products</h1>
      <p class="adm-sub">Add, edit and track stock for everything you sell.</p>
    </div>
    <div class="adm-actions">
      <a href="/admin/products/new" class="btn btn-primary">+ New product</a>
    </div>
  </div>

  <!-- Low stock notices -->
  {#if outOfStockCount > 0}
    <div class="adm-alert adm-alert--red">
      <strong>{outOfStockCount} product{outOfStockCount > 1 ? 's are' : ' is'} out of stock.</strong>
      Customers can't buy {outOfStockCount > 1 ? 'them' : 'it'} until you restock.
    </div>
  {/if}
  {#if lowStockCount > 0}
    <div class="adm-alert adm-alert--amber">
      <strong>{lowStockCount} product{lowStockCount > 1 ? 's are' : ' is'} running low on stock.</strong>
    </div>
  {/if}

  <!-- Filters -->
  <div class="adm-toolbar">
    <div class="adm-field adm-search">
      <label for="product-search">Search</label>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" /><line x1="20" y1="20" x2="16.65" y2="16.65" />
      </svg>
      <input id="product-search" type="search" placeholder="Search products…" value={search} oninput={handleSearch} />
    </div>
    <div class="adm-field">
      <label for="product-category">Category</label>
      <select id="product-category" bind:value={filterCategory} onchange={handleFilter}>
        <option value="">All categories</option>
        {#each categories as cat}
          <option value={cat.id}>{cat.name}</option>
        {/each}
      </select>
    </div>
    <div class="adm-field">
      <label for="product-status">Status</label>
      <select id="product-status" bind:value={filterStatus} onchange={handleFilter}>
        <option value="">All</option>
        <option value="active">Published</option>
        <option value="inactive">Draft</option>
      </select>
    </div>
  </div>

  <div class="adm-table-wrap">
    {#if loading}
      <div class="adm-empty">Loading…</div>
    {:else if products.length === 0}
      <div class="adm-empty">
        <span class="adm-empty-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" /></svg>
        </span>
        <p class="adm-empty-title">No products found</p>
        <p>Try a different search or filter, or add a new product.</p>
      </div>
    {:else}
      <table class="adm-table">
        <thead>
          <tr>
            <th>Product</th>
            <th>Category</th>
            <th class="adm-num">Price</th>
            <th>Stock</th>
            <th>Status</th>
            <th class="adm-num"><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {#each products as product}
            <tr>
              <td>
                <div class="flex items-center gap-3">
                  {#if product.primaryImage}
                    <img src={mediaUrl(product.primaryImage)} alt={product.title} class="adm-thumb" />
                  {:else}
                    <span class="adm-thumb adm-thumb--empty">No image</span>
                  {/if}
                  <div class="min-w-0">
                    <a href="/admin/products/{product.id}" class="adm-link">{product.title}</a>
                    <div class="adm-small adm-mono truncate">{product.slug}</div>
                  </div>
                </div>
              </td>
              <td class="adm-muted">{getCategoryName(product.categoryId)}</td>
              <td class="adm-num">
                {#if product.salePrice}
                  <div class="adm-strong">{currencySymbol} {Number(product.salePrice).toFixed(2)}</div>
                  <div class="adm-small"><s>{currencySymbol} {Number(product.basePrice).toFixed(2)}</s> · on sale</div>
                {:else}
                  <span class="adm-strong">{currencySymbol} {Number(product.basePrice).toFixed(2)}</span>
                {/if}
              </td>
              <td>
                <span class="adm-badge {stockBadgeClass(product.stockQty, product.lowStockThreshold)}">
                  {stockBadgeLabel(product.stockQty, product.lowStockThreshold)}
                </span>
              </td>
              <td>
                <span class="adm-badge {product.isPublished ? 'adm-badge--green' : 'adm-badge--gray'}">
                  {product.isPublished ? 'Published' : 'Draft'}
                </span>
              </td>
              <td>
                <div class="adm-row-actions">
                  {#if product.stockQty <= product.lowStockThreshold}
                    <a href="/admin/products/{product.id}?step=stock" class="btn btn-primary btn-sm">Restock</a>
                  {/if}
                  <a href="/admin/products/{product.id}" class="btn btn-secondary btn-sm">Edit</a>
                  <button class="btn btn-delete btn-sm" onclick={() => (deleteTarget = product)}>Delete</button>
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </div>

  <!-- Pagination -->
  {#if !loading && pages > 1}
    <div class="adm-pager">
      <span>Page {page} of {pages}</span>
      <div class="adm-pager-btns">
        <button class="btn btn-secondary btn-sm" onclick={prevPage} disabled={page <= 1}>← Previous</button>
        <button class="btn btn-secondary btn-sm" onclick={nextPage} disabled={page >= pages}>Next →</button>
      </div>
    </div>
  {/if}
</div>

<!-- Delete confirmation -->
{#if deleteTarget}
  <div class="modal-backdrop" onclick={() => (deleteTarget = null)} onkeydown={(e) => e.key === 'Escape' && (deleteTarget = null)} role="presentation" tabindex="-1">
    <div class="modal" role="dialog" aria-modal="true" tabindex="0" onclick={(e) => e.stopPropagation()}>
      <div class="modal-header">
        <h2>Delete Product</h2>
      </div>
      <div class="modal-body">
        <p>
          Are you sure you want to delete <strong>{deleteTarget.title}</strong>? This cannot be
          undone.
        </p>
      </div>
      <div class="modal-footer">
        <button class="btn-secondary" onclick={() => (deleteTarget = null)}>Cancel</button>
        <button class="btn-danger" onclick={confirmDelete}>Delete</button>
      </div>
    </div>
  </div>
{/if}

<style>
  /* Modal */
  .modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.4);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 100;
  }

  .modal {
    background: #fff;
    border-radius: 10px;
    width: 360px;
    max-width: 95vw;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.18);
    display: flex;
    flex-direction: column;
  }

  .modal-header {
    padding: 1.25rem 1.5rem 0;
  }

  .modal-header h2 {
    font-size: 1.1rem;
    font-weight: 700;
  }

  .modal-body {
    padding: 1rem 1.5rem;
  }

  .modal-footer {
    padding: 1rem 1.5rem;
    display: flex;
    justify-content: flex-end;
    gap: 0.75rem;
    border-top: 1px solid #f0f0f0;
  }
</style>
