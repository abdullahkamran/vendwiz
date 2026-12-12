import { describe, it, expect } from 'vitest';
import { storeChatMessage } from './whatsapp';

describe('storeChatMessage', () => {
	it('greets the store with a general inquiry', () => {
		expect(storeChatMessage('Gul Ahmed')).toBe("Hi Gul Ahmed! I'd like to ask about one of your products.");
	});

	it('names and links the product on a product page', () => {
		const msg = storeChatMessage('Gul Ahmed', { title: 'Lawn Suit', url: 'https://shop.test/products/lawn-suit' });
		expect(msg).toContain('Lawn Suit');
		expect(msg).toContain('https://shop.test/products/lawn-suit');
	});

	it('falls back when the store has no name', () => {
		expect(storeChatMessage('  ')).toMatch(/^Hi there!/);
	});
});
