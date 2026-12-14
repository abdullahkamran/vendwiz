<script lang="ts">
  import { mediaUrl } from '$lib/media';
  import type { PageData } from './$types';
  import { IMAGE_REF } from '$lib/schemas/catalog';
  import { moveItem } from '$lib/utils/reorder';

  let { data }: { data: PageData } = $props();

  type Category = {
    id: string;
    name: string;
    slug: string;
    sortOrder: number;
    storeId: string;
    description: string | null;
    imageUrl: string | null;
    createdAt: Date;
    parentId?: string | null; // legacy field — not present in DB, kept for template compat
  };

  let categories = $state<Category[]>(data.categories as Category[]);

  // Modal state
  let showModal = $state(false);
  let editingCategory = $state<Category | null>(null);
  let deleteTarget = $state<Category | null>(null);

  // Form fields
  let formName = $state('');
  let formParentId = $state<string>('');
  let formImageUrl = $state('');
  let fileInput = $state<HTMLInputElement | null>(null);
  let uploadingImage = $state(false);
  let imageError = $state('');
  let formError = $state('');
  // Per-field validation messages, shown once a save has been attempted
  let nameError = $state('');
  let saving = $state(false);

  // Root categories (no parent) for the parent selector
  let rootCategories = $derived(categories.filter((c) => !c.parentId));

  function openNew() {
    editingCategory = null;
    formName = '';
    formParentId = '';
    formImageUrl = '';
    imageError = '';
    formError = '';
    nameError = '';
    showModal = true;
  }

  function openEdit(cat: Category) {
    editingCategory = cat;
    formName = cat.name;
    formParentId = cat.parentId ?? '';
    formImageUrl = cat.imageUrl ?? '';
    imageError = '';
    formError = '';
    nameError = '';
    showModal = true;
  }

  function closeModal() {
    showModal = false;
    editingCategory = null;
    formError = '';
    nameError = '';
  }

  function handleNameInput(e: Event) {
    formName = (e.target as HTMLInputElement).value;
    if (nameError && formName.trim()) nameError = '';
  }

  // Drag a row to change the order categories appear in (store menu and filters)
  let dragIndex = $state<number | null>(null);
  let overIndex = $state<number | null>(null);
  let orderError = $state('');

  async function dropAt(to: number) {
    const from = dragIndex;
    dragIndex = null;
    overIndex = null;
    if (from === null || from === to) return;
    const previous = categories;
    categories = moveItem(categories, from, to).map((c, i) => ({ ...c, sortOrder: i }));
    orderError = '';
    try {
      const res = await fetch('/api/admin/categories/reorder', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(categories.map((c) => ({ id: c.id, sortOrder: c.sortOrder })))
      });
      if (!res.ok) throw new Error();
    } catch {
      categories = previous;
      orderError = 'Could not save the new order. Please try again.';
    }
  }

  /** Uploads a picture from the owner's computer and fills the field with its address */
  async function uploadImage(file: File | undefined) {
    if (!file) return;
    imageError = '';
    if (!file.type.startsWith('image/')) {
      imageError = 'Please choose an image file.';
      return;
    }
    uploadingImage = true;
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('folder', 'categories');
      const res = await fetch('/api/admin/upload', { method: 'POST', body });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        imageError = err?.message ?? 'Image upload failed.';
        return;
      }
      formImageUrl = (await res.json()).url;
    } catch {
      imageError = 'Network error while uploading the image.';
    } finally {
      uploadingImage = false;
      if (fileInput) fileInput.value = '';
    }
  }

  async function saveCategory() {
    nameError = formName.trim() ? '' : 'Name is required';
    if (nameError) {
      formError = 'Please fix the fields highlighted in red.';
      return;
    }
    if (uploadingImage) {
      formError = 'Please wait for the image to finish uploading.';
      return;
    }
    if (formImageUrl.trim() && !IMAGE_REF.test(formImageUrl.trim())) {
      formError = 'Use an https:// image link, or upload an image.';
      return;
    }

    saving = true;
    formError = '';
    nameError = '';

    const payload = {
      name: formName.trim(),
      parentId: formParentId || null,
      imageUrl: formImageUrl.trim() || null
    };

    try {
      let res: Response;
      if (editingCategory) {
        res = await fetch(`/api/admin/categories/${editingCategory.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } else {
        res = await fetch('/api/admin/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        formError = err?.error ?? 'Failed to save category';
        return;
      }

      const saved = await res.json();

      if (editingCategory) {
        categories = categories.map((c) => (c.id === saved.id ? saved : c));
      } else {
        categories = [...categories, saved];
      }

      closeModal();
    } catch {
      formError = 'Network error';
    } finally {
      saving = false;
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    deleteTarget = null;
    try {
      const res = await fetch(`/api/admin/categories/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err?.error ?? 'Cannot delete category');
        return;
      }
      categories = categories.filter((c) => c.id !== id);
    } catch {
      alert('Network error');
    }
  }

  function getParentName(parentId: string | null): string {
    if (!parentId) return '—';
    return categories.find((c) => c.id === parentId)?.name ?? '—';
  }
</script>

<div class="adm-page" style="max-width:1000px;">
  <div class="adm-head">
    <div>
      <h1 class="adm-title">Categories</h1>
      <p class="adm-sub">Group your products. Sub-categories sit under a main category in your store's menu. Drag a row by its handle to change the order.</p>
    </div>
    <div class="adm-actions">
      <button class="btn btn-primary" onclick={openNew}>+ New category</button>
    </div>
  </div>

  {#if orderError}<div class="adm-alert adm-alert--red">{orderError}</div>{/if}

  <div class="adm-table-wrap">
    {#if categories.length === 0}
      <div class="adm-empty">
        <span class="adm-empty-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
        </span>
        <p class="adm-empty-title">No categories yet</p>
        <p>Create your first category to organise your products.</p>
        <button class="btn btn-primary btn-sm" onclick={openNew}>+ New category</button>
      </div>
    {:else}
      <table class="adm-table">
        <thead>
          <tr>
            <th class="drag-col"><span class="sr-only">Drag to reorder</span></th>
            <th>Category</th>
            <th>Parent</th>
            <th class="adm-num"><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {#each categories as cat, i (cat.id)}
            <tr
              draggable="true"
              class:dragging={dragIndex === i}
              class:drop-target={overIndex === i && dragIndex !== i}
              ondragstart={(e) => { dragIndex = i; e.dataTransfer?.setData('text/plain', cat.id); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; }}
              ondragover={(e) => { e.preventDefault(); overIndex = i; }}
              ondragleave={() => { if (overIndex === i) overIndex = null; }}
              ondrop={(e) => { e.preventDefault(); dropAt(i); }}
              ondragend={() => { dragIndex = null; overIndex = null; }}
            >
              <td class="drag-col"><span class="drag-handle" title="Drag to reorder" aria-hidden="true">⠿</span></td>
              <td>
                <div class="flex items-center gap-3" class:child-indent={!!cat.parentId}>
                  {#if cat.parentId}<span class="adm-muted" aria-hidden="true">↳</span>{/if}
                  {#if cat.imageUrl}
                    <img src={mediaUrl(cat.imageUrl)} alt={cat.name} class="adm-thumb" style="width:40px;height:40px;" />
                  {:else}
                    <span class="adm-thumb adm-thumb--empty" style="width:40px;height:40px;"></span>
                  {/if}
                  <span class="adm-strong">{cat.name}</span>
                </div>
              </td>
              <td>
                {#if cat.parentId}
                  <span class="adm-badge adm-badge--gray adm-badge--plain">{getParentName(cat.parentId ?? null)}</span>
                {:else}
                  <span class="adm-muted">Main category</span>
                {/if}
              </td>
              <td>
                <div class="adm-row-actions">
                  <button class="btn btn-secondary btn-sm" onclick={() => openEdit(cat)}>Edit</button>
                  <button class="btn btn-delete btn-sm" onclick={() => (deleteTarget = cat)}>Delete</button>
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </div>
</div>

<!-- Create/Edit Modal -->
{#if showModal}
  <div class="modal-backdrop" onclick={closeModal} onkeydown={(e) => e.key === 'Escape' && closeModal()} role="presentation" tabindex="-1">
    <div class="modal" role="dialog" aria-modal="true" tabindex="0" onclick={(e) => e.stopPropagation()}>
      <div class="modal-header">
        <h2>{editingCategory ? 'Edit Category' : 'New Category'}</h2>
        <button class="btn-close" onclick={closeModal} aria-label="Close">&times;</button>
      </div>
      <div class="modal-body">
        <div class="form-field">
          <label for="cat-name">Name <span class="required">*</span></label>
          <input
            id="cat-name"
            type="text"
            value={formName}
            oninput={handleNameInput}
            placeholder="e.g. Men's Clothing"
            class:field-invalid={nameError}
            aria-invalid={!!nameError}
          />
          {#if nameError}<span class="field-error-msg">{nameError}</span>{/if}
        </div>

        <div class="form-field">
          <label for="cat-parent">Parent Category</label>
          <select id="cat-parent" bind:value={formParentId}>
            <option value="">None (root category)</option>
            {#each rootCategories as rc}
              {#if !editingCategory || rc.id !== editingCategory.id}
                <option value={rc.id}>{rc.name}</option>
              {/if}
            {/each}
          </select>
        </div>

        <div class="form-field">
          <label for="cat-image">Image (optional)</label>
          <div style="display:flex; gap:8px; align-items:center;">
            <input
              id="cat-image"
              type="text"
              style="flex:1; min-width:0;"
              bind:value={formImageUrl}
              placeholder="Paste an image link, or upload one"
            />
            <button type="button" class="btn btn-secondary btn-sm" disabled={uploadingImage} onclick={() => fileInput?.click()}>
              {uploadingImage ? 'Uploading…' : 'Upload'}
            </button>
            <input bind:this={fileInput} type="file" accept="image/*" hidden onchange={(e) => uploadImage(e.currentTarget.files?.[0])} />
          </div>
          {#if imageError}
            <span class="field-error-msg">{imageError}</span>
          {/if}
          {#if formImageUrl}
            <div style="display:flex; align-items:center; gap:10px; margin-top:6px;">
              <img src={mediaUrl(formImageUrl)} alt="Category thumbnail preview" style="max-width:80px; max-height:80px; object-fit:cover; border-radius:4px; border:1px solid #e5e5e5;" />
              <button type="button" class="btn btn-delete btn-sm" onclick={() => { formImageUrl = ''; imageError = ''; }}>Remove</button>
            </div>
          {/if}
        </div>

        {#if formError}
          <p class="form-error">{formError}</p>
        {/if}
      </div>
      <div class="modal-footer">
        <button class="btn-secondary" onclick={closeModal} disabled={saving}>Cancel</button>
        <button class="btn-primary" onclick={saveCategory} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  </div>
{/if}

<!-- Delete Confirmation -->
{#if deleteTarget}
  <div class="modal-backdrop" onclick={() => (deleteTarget = null)} onkeydown={(e) => e.key === 'Escape' && (deleteTarget = null)} role="presentation" tabindex="-1">
    <div class="modal modal-sm" role="dialog" aria-modal="true" tabindex="0" onclick={(e) => e.stopPropagation()}>
      <div class="modal-header">
        <h2>Delete Category</h2>
      </div>
      <div class="modal-body">
        <p>
          Are you sure you want to delete <strong>{deleteTarget.name}</strong>? This cannot be
          undone. Products in it will move to the hidden default category.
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
  .drag-col { width: 2rem; padding-right: 0; }
  .drag-handle { cursor: grab; color: #9ca3af; font-size: 1.1rem; user-select: none; }
  tr[draggable='true']:active .drag-handle { cursor: grabbing; }
  tr.dragging { opacity: 0.4; }
  tr.drop-target td { box-shadow: inset 0 2px 0 var(--color-accent, #2563eb); }

  .child-indent {
    padding-left: 1.25rem;
  }

  .btn-close {
    background: none;
    border: none;
    font-size: 1.5rem;
    color: var(--color-secondary);
    cursor: pointer;
    line-height: 1;
    padding: 0;
  }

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
    width: 480px;
    max-width: 95vw;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.18);
    display: flex;
    flex-direction: column;
  }

  .modal-sm {
    width: 360px;
  }

  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1.25rem 1.5rem 0;
  }

  .modal-header h2 {
    font-size: 1.1rem;
    font-weight: 700;
  }

  .modal-body {
    padding: 1.25rem 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .modal-footer {
    padding: 1rem 1.5rem;
    display: flex;
    justify-content: flex-end;
    gap: 0.75rem;
    border-top: 1px solid #f0f0f0;
  }

  /* Form */
  .form-field {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .form-field label {
    font-weight: 600;
    font-size: 0.85rem;
    color: var(--color-text);
  }

  .form-field input,
  .form-field select {
    padding: 0.5rem 0.75rem;
    border: 1px solid #e0e0e0;
    border-radius: 6px;
    font-size: 0.9rem;
    background: #fff;
    width: 100%;
  }

  .form-field input:focus,
  .form-field select:focus {
    outline: none;
    border-color: var(--color-accent);
  }

  .field-hint {
    font-size: 0.76rem;
    color: var(--color-secondary);
  }

  .form-field input.field-invalid {
    border-color: #cc3333;
    background: #fff5f5;
  }

  .field-error-msg {
    color: #cc3333;
    font-size: 0.78rem;
  }

  .form-error {
    color: #cc3333;
    font-size: 0.85rem;
  }

  .required {
    color: #cc3333;
  }
</style>
