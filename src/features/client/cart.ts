import type { ClientState, Product, AddOn, CartItem } from './types';

const options = (list: AddOn[]) => list.map(a => a.id).sort().join('|');

export function addCartLine(state: ClientState, product: Product, quantity: number, note: string,
  addOns: AddOn[], replace: boolean, id: string) {
  if (!product.available || !Number.isInteger(quantity) || quantity < 1) return { result: 'unavailable' } as const;
  const switching = state.cartItems.length > 0 && state.cartEstablishmentId !== product.establishmentId;
  if (switching && !replace) return { result: 'requires-establishment-switch' } as const;
  const base = switching ? [] : state.cartItems;
  const existing = base.find(i => i.productId === product.id && i.note === note.trim() && options(i.addOns) === options(addOns));
  const count = (existing?.quantity ?? 0) + quantity;
  if (count > 20 || (!existing && base.length >= 30)) return { result: 'limit' } as const;
  const line: CartItem = {
    id: existing?.id ?? id, productId: product.id, name: product.name, description: product.description,
    artwork: product.artwork, unitPriceCents: product.priceCents, quantity: count, addOns, note: note.trim(),
  };
  const items = existing ? base.map(i => i === existing ? line : i) : [...base, line];
  return { result: 'added', items } as const;
}
