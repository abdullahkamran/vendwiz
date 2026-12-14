import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Shipping & Tax lives under Settings now; keep old links working.
export const load: PageServerLoad = () => redirect(301, '/admin/settings/shipping');
