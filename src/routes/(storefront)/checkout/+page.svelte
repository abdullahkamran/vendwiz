<script lang="ts">
  import { calcShipping, perItemRuleNote, NO_SHIPPING, type ShippingRules } from '$lib/utils/shipping';
  import { mediaUrl } from '$lib/media';
  import { cart, cartDiscount } from '$lib/stores/cart';
  import { saveRecentOrder } from '$lib/stores/recentOrders';
  import { goto, afterNavigate } from '$app/navigation';
  import { onMount } from 'svelte';
  import { checkoutSchema } from '$lib/schemas/storefront';
  import { COUNTRIES, defaultCountryIso, findCountry } from '$lib/countries';
  import { composePhone } from '$lib/utils/phone';
  import { availablePaymentMethods, DEFAULT_PAYMENT_METHOD, type PaymentMethod } from '$lib/paymentInfo';
  import BankDetails from '$lib/components/storefront/BankDetails.svelte';

  let { data }: { data: import('./$types').PageData } = $props();
  let store = $derived(data.store);
  let basePath = $derived(data.basePath ?? '');

  // Back: return to the page the shopper came from inside the store (cart, cart drawer on any page);
  // opened directly (no earlier page in this tab), fall back to the cart.
  let cameFromStore = false;
  afterNavigate(({ from }) => { cameFromStore = !!from; });
  function goBack(e: MouseEvent) {
    if (!cameFromStore) return; // follow the link to the cart
    e.preventDefault();
    history.back();
  }

  let shippingRules = $state<ShippingRules>(NO_SHIPPING);
  let taxRate = $state(0);
  let freeShippingThreshold = $derived(shippingRules.freeShippingThreshold);

  onMount(async () => {
    if ($cart.length === 0) { goto(basePath || '/'); return; }
    try {
      const res = await fetch(`${basePath}/api/storefront/shipping-config`);
      if (res.ok) {
        const cfg = await res.json();
        const { taxRate: tax, ...rules } = cfg;
        shippingRules = { ...NO_SHIPPING, ...rules };
        taxRate = Number(tax) || 0;
      }
    } catch {
      // non-critical — totals default to zero
    }
  });

  let name = $state('');
  let phone = $state(''); // what the customer types, without the country code
  // Preselect the country from the store's currency; the code is merged into the phone number
  let countryIso = $state(defaultCountryIso(data.store?.currencyCode));
  let fullPhone = $derived(composePhone(findCountry(countryIso).dial, phone));
  let email = $state('');
  let address = $state('');
  let notes = $state('');
  // Cash on delivery is preselected; bank transfer is the alternative
  let paymentMethod = $state<PaymentMethod>(DEFAULT_PAYMENT_METHOD);
  let submitting = $state(false);
  let errorMsg = $state('');

  // Per-field inline validation errors
  let errors = $state<{ name: string; phone: string; email: string; address: string }>({
    name: '',
    phone: '',
    email: '',
    address: ''
  });

  function validateField(field: 'name' | 'phone' | 'email' | 'address') {
    // Build a partial body for the relevant field and parse with zod
    const partial = {
      customerName: name,
      customerPhone: fullPhone,
      customerEmail: email,
      shippingAddress: address,
      items: [{ productId: 'x', title: 'x', slug: 'x', price: 1, quantity: 1 }]
    };
    const result = checkoutSchema.safeParse(partial);
    if (result.success) {
      errors[field] = '';
      return;
    }
    const fieldMap: Record<string, 'name' | 'phone' | 'email' | 'address'> = {
      customerName: 'name',
      customerPhone: 'phone',
      customerEmail: 'email',
      shippingAddress: 'address'
    };
    // Clear the specific field error first, then re-apply from zod
    errors[field] = '';
    for (const issue of result.error.issues) {
      const mapped = fieldMap[issue.path[0] as string];
      if (mapped === field) {
        errors[field] = issue.message;
        break;
      }
    }
  }

  function validateAll(): boolean {
    const partial = {
      customerName: name,
      customerPhone: fullPhone,
      customerEmail: email,
      shippingAddress: address,
      items: [{ productId: 'x', title: 'x', slug: 'x', price: 1, quantity: 1 }]
    };
    const result = checkoutSchema.safeParse(partial);
    // Reset all errors
    errors = { name: '', phone: '', email: '', address: '' };
    if (result.success) return true;

    const fieldMap: Record<string, keyof typeof errors> = {
      customerName: 'name',
      customerPhone: 'phone',
      customerEmail: 'email',
      shippingAddress: 'address'
    };
    for (const issue of result.error.issues) {
      const mapped = fieldMap[issue.path[0] as string];
      if (mapped && !errors[mapped]) {
        errors[mapped] = issue.message;
      }
    }
    return false;
  }

  async function placeOrder() {
    if ($cart.length === 0) return;
    if (!validateAll()) return;

    submitting = true;
    errorMsg = '';
    try {
      const body = {
        customerName: name,
        customerPhone: fullPhone,
        customerEmail: email,
        shippingAddress: address,
        notes: notes || undefined,
        paymentMethod,
        discountCode: $cartDiscount?.code || undefined,
        items: $cart.map((i) => ({
          productId: i.productId,
          title: i.title,
          slug: i.slug,
          imageUrl: i.imageUrl,
          price: i.price,
          quantity: i.quantity,
          variantSelections: i.variantSelections
        }))
      };
      const res = await fetch(`${basePath}/api/storefront/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && (json as { orderRef?: string }).orderRef) {
        saveRecentOrder(store.id, (json as { orderRef: string }).orderRef);
        cart.clear();
        cartDiscount.clear();
        goto(`${basePath}/checkout/confirmation?ref=${(json as { orderRef: string }).orderRef}&pay=${paymentMethod}`);
      } else {
        errorMsg = (json as { error?: string }).error ?? 'Order failed. Please try again.';
      }
    } catch {
      errorMsg = 'Network error. Please check your connection.';
    } finally {
      submitting = false;
    }
  }

  let subtotal = $derived($cart.reduce((s, i) => s + i.price * i.quantity, 0));
  let discountAmount = $derived($cartDiscount?.amount ?? 0);
  // Same calculation the checkout API charges (see $lib/utils/shipping)
  let itemCount = $derived($cart.reduce((n, i) => n + i.quantity, 0));
  let effectiveShipping = $derived(calcShipping(shippingRules, subtotal, itemCount).fee);
  let perItemNote = $derived(perItemRuleNote(shippingRules, itemCount, subtotal, store.currencySymbol ?? ''));
  let taxAmount = $derived((subtotal - discountAmount) * taxRate);
  let total = $derived((subtotal - discountAmount) + taxAmount + effectiveShipping);
</script>

<svelte:head>
  <title>Checkout | {store.name}</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<div class="checkout-page">
  <a href="{basePath}/cart" class="checkout-back" onclick={goBack}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M15 18l-6-6 6-6"/>
    </svg>
    Back
  </a>
  <h1 class="checkout-title">Checkout</h1>

  <!-- Mobile: order summary first, then the form. Desktop: form left, summary right. -->
  <div class="checkout-cols">
    <!-- Left: customer form -->
    <div class="checkout-form-col">
    <!-- Customer form — novalidate so we handle validation ourselves -->
    <form novalidate onsubmit={(e) => { e.preventDefault(); placeOrder(); }}>
      <div class="co-card">
        <h2 style="font-size:1.1rem; font-weight:700; margin:0 0 20px; color:var(--sf-text);">Contact &amp; Shipping</h2>

        <!-- Full Name -->
        <div style="margin-bottom:16px;">
          <label for="co-name" style="font-size:0.875rem; font-weight:600; color:var(--sf-text); display:block; margin-bottom:6px;">Full Name *</label>
          <input
            id="co-name"
            bind:value={name}
            onblur={() => validateField('name')}
            oninput={() => queueMicrotask(() => errors.name && validateField('name'))}
            placeholder="Your full name"
            aria-invalid={errors.name ? 'true' : undefined}
            style="width:100%; border:1px solid {errors.name ? 'var(--sf-error)' : 'var(--sf-border)'}; border-radius:var(--sf-radius); padding:10px 14px; font-size:0.9rem; box-sizing:border-box; background:var(--sf-bg); color:var(--sf-text);"
          />
          {#if errors.name}
            <p class="sf-field-error" style="font-size:0.8rem; color:var(--sf-error); margin:4px 0 0;">{errors.name}</p>
          {/if}
        </div>

        <!-- Phone Number -->
        <div style="margin-bottom:16px;">
          <label for="co-phone" style="font-size:0.875rem; font-weight:600; color:var(--sf-text); display:block; margin-bottom:6px;">Phone Number *</label>
          <div style="display:flex; gap:8px;">
            <select
              id="co-country"
              bind:value={countryIso}
              onchange={() => queueMicrotask(() => errors.phone && validateField('phone'))}
              aria-label="Country code"
              style="flex:0 0 auto; max-width:46%; border:1px solid {errors.phone ? 'var(--sf-error)' : 'var(--sf-border)'}; border-radius:var(--sf-radius); padding:10px 8px; font-size:0.9rem; background:var(--sf-bg); color:var(--sf-text);"
            >
              {#each COUNTRIES as c (c.iso)}
                <option value={c.iso}>{c.flag} +{c.dial} {c.name}</option>
              {/each}
            </select>
            <input
              id="co-phone"
              bind:value={phone}
              onblur={() => validateField('phone')}
              oninput={() => queueMicrotask(() => errors.phone && validateField('phone'))}
              type="tel"
              inputmode="tel"
              autocomplete="tel-national"
              placeholder="e.g. 300 1234567"
              aria-invalid={errors.phone ? 'true' : undefined}
              style="flex:1; min-width:0; border:1px solid {errors.phone ? 'var(--sf-error)' : 'var(--sf-border)'}; border-radius:var(--sf-radius); padding:10px 14px; font-size:0.9rem; box-sizing:border-box; background:var(--sf-bg); color:var(--sf-text);"
            />
          </div>
          <p style="font-size:0.75rem; color:var(--sf-muted); margin:4px 0 0;">We'll use this number for WhatsApp order updates.</p>
          {#if errors.phone}
            <p class="sf-field-error" style="font-size:0.8rem; color:var(--sf-error); margin:4px 0 0;">{errors.phone}</p>
          {/if}
        </div>

        <!-- Email Address -->
        <div style="margin-bottom:16px;">
          <label for="co-email" style="font-size:0.875rem; font-weight:600; color:var(--sf-text); display:block; margin-bottom:6px;">Email Address *</label>
          <input
            id="co-email"
            bind:value={email}
            onblur={() => validateField('email')}
            oninput={() => queueMicrotask(() => errors.email && validateField('email'))}
            type="email"
            placeholder="you@example.com"
            aria-invalid={errors.email ? 'true' : undefined}
            style="width:100%; border:1px solid {errors.email ? 'var(--sf-error)' : 'var(--sf-border)'}; border-radius:var(--sf-radius); padding:10px 14px; font-size:0.9rem; box-sizing:border-box; background:var(--sf-bg); color:var(--sf-text);"
          />
          {#if errors.email}
            <p class="sf-field-error" style="font-size:0.8rem; color:var(--sf-error); margin:4px 0 0;">{errors.email}</p>
          {/if}
        </div>

        <!-- Shipping Address -->
        <div style="margin-bottom:16px;">
          <label for="co-address" style="font-size:0.875rem; font-weight:600; color:var(--sf-text); display:block; margin-bottom:6px;">Shipping Address *</label>
          <textarea
            id="co-address"
            bind:value={address}
            onblur={() => validateField('address')}
            oninput={() => queueMicrotask(() => errors.address && validateField('address'))}
            rows="3"
            placeholder="Full shipping address including city"
            aria-invalid={errors.address ? 'true' : undefined}
            style="width:100%; border:1px solid {errors.address ? 'var(--sf-error)' : 'var(--sf-border)'}; border-radius:var(--sf-radius); padding:10px 14px; font-size:0.9rem; resize:vertical; box-sizing:border-box; background:var(--sf-bg); color:var(--sf-text);"
          ></textarea>
          {#if errors.address}
            <p class="sf-field-error" style="font-size:0.8rem; color:var(--sf-error); margin:4px 0 0;">{errors.address}</p>
          {/if}
        </div>

        <!-- Order Notes (optional) -->
        <div>
          <label for="co-notes" style="font-size:0.875rem; font-weight:600; color:var(--sf-text); display:block; margin-bottom:6px;">Order Notes (optional)</label>
          <textarea
            id="co-notes"
            bind:value={notes}
            rows="2"
            placeholder="Any special instructions…"
            style="width:100%; border:1px solid var(--sf-border); border-radius:var(--sf-radius); padding:10px 14px; font-size:0.9rem; resize:vertical; box-sizing:border-box; background:var(--sf-bg); color:var(--sf-text);"
          ></textarea>
        </div>
      </div>

      <!-- Payment method -->
      <div class="co-card">
        <h2 style="font-size:1.1rem; font-weight:700; margin:0 0 14px; color:var(--sf-text);">Payment Method</h2>
        <div role="radiogroup" aria-label="Payment method" style="display:flex; flex-direction:column; gap:10px;">
          {#each availablePaymentMethods(store) as m (m.id)}
            <label class="pay-opt" class:pay-opt--on={paymentMethod === m.id}>
              <input type="radio" name="paymentMethod" value={m.id} bind:group={paymentMethod} class="pay-opt-input" />
              <span class="pay-opt-dot" aria-hidden="true"></span>
              <span>
                <span class="pay-opt-label">{m.label}</span>
                <span class="pay-opt-desc">{m.description}</span>
              </span>
            </label>
          {/each}
        </div>
        {#if paymentMethod === 'bank_transfer'}
          <div style="margin-top:12px;">
            <BankDetails {store} compact />
          </div>
        {/if}
      </div>

      {#if errorMsg}
        <div style="background:var(--sf-error-tint); border:1px solid var(--sf-error); border-radius:var(--sf-radius); padding:12px 16px; color:var(--sf-error); font-size:0.875rem; margin-bottom:16px;">
          {errorMsg}
        </div>
      {/if}

      <button type="submit" disabled={submitting || $cart.length === 0}
        style="width:100%; padding:14px; background:var(--sf-primary); color:var(--sf-on-primary); border:none; border-radius:var(--sf-radius-lg); font-size:1rem; font-weight:var(--sf-btn-weight); text-transform:var(--sf-btn-transform); cursor:pointer; letter-spacing:var(--sf-letter-spacing);">
        {submitting ? 'Placing Order…' : 'Place Order'}
      </button>
    </form>
    </div><!-- .checkout-form-col -->

    <!-- Right: order summary (sticky on desktop) -->
    <div class="checkout-summary-col">
    <!-- Order summary -->
    <div class="co-card co-card--summary">
      <h2 style="font-size:1.1rem; font-weight:700; margin:0 0 16px; color:var(--sf-text);">Order Summary</h2>
      {#each $cart as item}
        <div style="display:flex; gap:10px; margin-bottom:12px; align-items:center;">
          <div style="width:48px; height:48px; border-radius:var(--sf-radius); overflow:hidden; background:var(--sf-border); flex-shrink:0;">
            {#if item.imageUrl}
              <img src={mediaUrl(item.imageUrl)} alt="" style="width:100%; height:100%; object-fit:cover;" />
            {:else}
              <div style="width:100%; height:100%; display:flex; align-items:center; justify-content:center; font-size:1.25rem; color:var(--sf-muted);">📦</div>
            {/if}
          </div>
          <div style="flex:1; min-width:0;">
            <p style="font-size:0.8rem; font-weight:600; color:var(--sf-text); margin:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis;">{item.title}</p>
            <p style="font-size:0.75rem; color:var(--sf-muted); margin:2px 0 0;">×{item.quantity}</p>
          </div>
          <span style="font-size:0.875rem; font-weight:600; white-space:nowrap; color:var(--sf-text);">{store.currencySymbol} {(item.price * item.quantity).toLocaleString()}</span>
        </div>
      {/each}
      <div style="border-top:1px solid var(--sf-border); margin-top:16px; padding-top:16px;">
        <div style="display:flex; justify-content:space-between; font-size:0.875rem; margin-bottom:6px;">
          <span style="color:var(--sf-muted);">Subtotal</span>
          <span style="color:var(--sf-text);">{store.currencySymbol} {subtotal.toLocaleString()}</span>
        </div>
        {#if $cartDiscount}
          <div style="display:flex; justify-content:space-between; font-size:0.875rem; color:var(--sf-success); margin-bottom:6px;">
            <span>{$cartDiscount.type === 'percent' ? `Discount (${$cartDiscount.value}%)` : 'Discount'} ({$cartDiscount.code})</span>
            <span>–{store.currencySymbol} {$cartDiscount.amount.toLocaleString()}</span>
          </div>
        {/if}
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:baseline; column-gap:12px; font-size:0.875rem; margin-bottom:6px;">
          <span style="color:var(--sf-muted);">
            Shipping
            {#if freeShippingThreshold !== null && subtotal < freeShippingThreshold}
              <span style="font-size:0.7rem; display:block; color:var(--sf-muted);">Free over {store.currencySymbol} {freeShippingThreshold.toLocaleString()}</span>
            {/if}
          </span>
          <span style="color:var(--sf-text); white-space:nowrap;">{effectiveShipping === 0 ? 'Free' : `${store.currencySymbol} ${effectiveShipping.toLocaleString()}`}</span>
          <!-- Own full-width row, so a long note doesn't squeeze the label and amount -->
          {#if perItemNote}<span style="flex-basis:100%; margin-top:2px; font-size:0.75rem; line-height:1.4; color:var(--sf-muted);">{perItemNote}</span>{/if}
        </div>
        {#if taxAmount > 0}
          <div style="display:flex; justify-content:space-between; font-size:0.875rem; margin-bottom:6px;">
            <span style="color:var(--sf-muted);">{store.taxLabel || 'Tax'} ({(taxRate * 100).toFixed(1)}%)</span>
            <span style="color:var(--sf-text);">{store.currencySymbol} {taxAmount.toLocaleString()}</span>
          </div>
        {/if}
        <div style="border-top:1px solid var(--sf-border); margin-top:12px; padding-top:12px; display:flex; justify-content:space-between; font-size:1rem; font-weight:700; color:var(--sf-text);">
          <span>Total</span>
          <span>{store.currencySymbol} {Math.max(0, total).toLocaleString()}</span>
        </div>
      </div>
    </div>
    </div><!-- .checkout-summary-col -->
  </div><!-- .checkout-cols -->
</div>

<style>
  /* Payment method options. Selected: black with white text in light mode, white with black text
     in dark mode. */
  .pay-opt {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 14px 16px;
    cursor: pointer;
    background: var(--sf-bg);
    color: var(--sf-text);
    border: 2px solid var(--sf-border);
    border-radius: var(--sf-radius-lg);
    transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
  }
  .pay-opt:hover { border-color: var(--sf-text); }
  .pay-opt-input { position: absolute; opacity: 0; width: 1px; height: 1px; }
  .pay-opt-dot {
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    margin-top: 2px;
    border-radius: 50%;
    border: 2px solid currentColor;
    opacity: 0.6;
  }
  .pay-opt-label { display: block; font-weight: 600; font-size: 0.95rem; }
  .pay-opt-desc { display: block; font-size: 0.8125rem; margin-top: 2px; opacity: 0.7; }
  .pay-opt--on { background: #111; color: #fff; border-color: #111; }
  .pay-opt--on .pay-opt-dot { opacity: 1; box-shadow: inset 0 0 0 3px #111, inset 0 0 0 9px currentColor; }
  .pay-opt-input:focus-visible + .pay-opt-dot { outline: 2px solid var(--sf-primary); outline-offset: 2px; }
  :global(html[data-dark]) .pay-opt--on { background: #fff; color: #111; border-color: #fff; }
  :global(html[data-dark]) .pay-opt--on .pay-opt-dot { box-shadow: inset 0 0 0 3px #fff, inset 0 0 0 9px currentColor; }

  .checkout-page {
    padding: 20px 0 48px;
  }
  .checkout-back {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin: 0 0 12px -6px;
    padding: 6px 12px 6px 6px;
    border-radius: 999px;
    color: var(--sf-muted);
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
    -webkit-tap-highlight-color: transparent;
    transition: color 0.15s ease, background-color 0.15s ease;
  }
  .checkout-back:hover,
  .checkout-back:focus-visible { color: var(--sf-text); background: color-mix(in srgb, var(--sf-text) 6%, transparent); }
  .checkout-back:active { transform: scale(0.97); }
  .checkout-title {
    font-size: 1.75rem;
    font-weight: 800;
    margin: 0 0 24px;
    color: var(--sf-text);
  }

  /* Cards: solid card colour (white in light themes) so they stand off the page background */
  .co-card {
    background: var(--sf-card-bg, #fff);
    border: 1px solid var(--sf-border);
    border-radius: var(--sf-radius-lg);
    box-shadow: var(--sf-card-shadow, 0 1px 3px rgba(0, 0, 0, 0.08));
    padding: 24px;
    margin-bottom: 24px;
  }
  .co-card--summary { margin-bottom: 0; }
  /* Payment options sit on the card, so match it */
  .pay-opt:not(.pay-opt--on) { background: var(--sf-card-bg, #fff); }

  /* Mobile: stacked with the order summary first. Desktop: form left / summary right (380 px sticky). */
  .checkout-cols {
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  @media (max-width: 1023px) {
    .checkout-summary-col { order: -1; }
    .co-card { padding: 20px; }
  }
  @media (min-width: 1024px) {
    .checkout-cols {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 380px;
      gap: 48px;
      align-items: start;
    }
    .checkout-summary-col {
      position: sticky;
      top: 112px;
    }
  }
</style>

