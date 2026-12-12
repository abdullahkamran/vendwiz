import type { RequestHandler } from '@sveltejs/kit';
import { json, error } from '@sveltejs/kit';
import { shippingRulesFromStore } from '$lib/utils/shipping';

export const GET: RequestHandler = async ({ locals }) => {
  if (!locals.store) {
    throw error(404, 'Store not found');
  }

  const store = locals.store;

  // Shipping config is stored directly on the stores row. flatRate / freeShippingThreshold /
  // perItemMinItems / perItemFee / showPerItemRule: see ShippingRules in $lib/utils/shipping.
  return json({
    ...shippingRulesFromStore(store),
    taxRate: Number(store.taxRate ?? 0)
  });
};
