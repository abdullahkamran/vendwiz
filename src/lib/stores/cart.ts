import { writable } from 'svelte/store';
import { browser } from '$app/environment';

// The cart and discount are kept per store, keyed by store id. Hostnames can't be used:
// path-based stores (/store/<slug>) share one host, and custom domains can share a first label.
// The storefront layout calls `useCartStore(store.id)` before anything reads the cart.
const cartKey = (storeId: string) => `vendwiz_cart_${storeId}`;
const discountKey = (storeId: string) => `vendwiz_discount_${storeId}`;

/** Most units of a single product/option line a customer can hold in the cart. */
export const MAX_CART_QTY = 50;

export interface CartItem {
  productId: string;
  title: string;
  slug: string;
  imageUrl?: string;
  price: number; // final price (base + variant modifier)
  quantity: number;
  variantSelections?: Record<string, string>; // { "Size": "Large", "Color": "Red" }
}

let activeStoreId: string | null = null;

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function persist(key: (id: string) => string, value: unknown) {
  if (!browser || !activeStoreId) return;
  try {
    if (value == null) localStorage.removeItem(key(activeStoreId));
    else localStorage.setItem(key(activeStoreId), JSON.stringify(value));
  } catch {
    // storage unavailable (private mode / quota): the cart still works for this page view
  }
}

function createCart() {
  const { subscribe, set, update } = writable<CartItem[]>([]);

  const save = (next: CartItem[]) => {
    persist(cartKey, next);
    return next;
  };

  return {
    subscribe,
    /** Internal: replace the in-memory items when the active store changes. */
    _load(items: CartItem[]) {
      set(Array.isArray(items) ? items : []);
    },
    addItem(item: CartItem) {
      update((items) => {
        const key = `${item.productId}_${JSON.stringify(item.variantSelections ?? {})}`;
        const existing = items.find(
          (i) => `${i.productId}_${JSON.stringify(i.variantSelections ?? {})}` === key
        );
        if (existing) {
          return save(
            items.map((i) =>
              i === existing ? { ...i, quantity: Math.min(i.quantity + item.quantity, MAX_CART_QTY) } : i
            )
          );
        }
        return save([...items, { ...item, quantity: Math.min(item.quantity, MAX_CART_QTY) }]);
      });
    },
    removeItem(productId: string, variantSelections?: Record<string, string>) {
      update((items) =>
        save(
          items.filter(
            (i) =>
              !(
                i.productId === productId &&
                JSON.stringify(i.variantSelections ?? {}) === JSON.stringify(variantSelections ?? {})
              )
          )
        )
      );
    },
    updateQuantity(
      productId: string,
      quantity: number,
      variantSelections?: Record<string, string>
    ) {
      update((items) =>
        save(
          quantity <= 0
            ? items.filter((i) => i.productId !== productId)
            : items.map((i) =>
                i.productId === productId &&
                JSON.stringify(i.variantSelections ?? {}) === JSON.stringify(variantSelections ?? {})
                  ? { ...i, quantity: Math.min(quantity, MAX_CART_QTY) }
                  : i
              )
        )
      );
    },
    clear() {
      set([]);
      persist(cartKey, null);
    }
  };
}

export const cart = createCart();

// Separate discount store for cart page
export interface CartDiscount {
  code: string;
  type: 'fixed' | 'percent';
  value: number;
  amount: number; // computed discount amount
}

function createCartDiscount() {
  const { subscribe, set } = writable<CartDiscount | null>(null);

  return {
    subscribe,
    /** Internal: replace the in-memory discount when the active store changes. */
    _load(discount: CartDiscount | null) {
      set(discount);
    },
    apply(discount: CartDiscount) {
      set(discount);
      persist(discountKey, discount);
    },
    clear() {
      set(null);
      persist(discountKey, null);
    }
  };
}

export const cartDiscount = createCartDiscount();

/**
 * Point the cart and discount at a store's saved data. Call it from the storefront layout
 * with the current store's id. It does nothing on the server (the stores are module
 * singletons shared across requests there) or when the store is already active.
 */
export function useCartStore(storeId: string) {
  if (!browser || !storeId || storeId === activeStoreId) return;
  activeStoreId = storeId;
  cart._load(readJSON<CartItem[]>(cartKey(storeId), []));
  cartDiscount._load(readJSON<CartDiscount | null>(discountKey(storeId), null));
}
