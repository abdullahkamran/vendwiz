/**
 * Build a wa.me deep-link URL.
 * If phone is null/empty the URL omits the number (opens WhatsApp
 * with the message pre-filled but no pre-selected contact).
 */
export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string {
	if (!phone) {
		return `https://wa.me/?text=${encodeURIComponent(message)}`;
	}
	const clean = phone.replace(/\D/g, '');
	return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

/**
 * Opening message for a shopper's WhatsApp chat with a store (floating chat button, footer icon),
 * so the chat doesn't start empty. On a product page it names the product and links to it so the
 * owner knows what is being asked about.
 */
export function storeChatMessage(
	storeName: string,
	product?: { title: string; url: string } | null
): string {
	const hi = `Hi ${storeName.trim() || 'there'}!`;
	if (product?.title) {
		return `${hi} I'm interested in this product: ${product.title}\n${product.url}\n\nCould you share more details?`;
	}
	return `${hi} I'd like to ask about one of your products.`;
}
