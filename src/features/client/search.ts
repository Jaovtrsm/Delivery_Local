import type { Establishment } from './types';

function normalize(value: string) {
  return value.trim().normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
}

// A API já envia o cardápio ativo. Uma linha por loja, mesmo com vários produtos.
export function filterStores(stores: Establishment[], query: string, category: string, minRating: boolean, maxDelivery: number) {
  const term = normalize(query);
  return stores.flatMap(store => {
    if ((category && store.category !== category) || (minRating && store.rating < 4.9)
      || (maxDelivery && store.deliveryMax > maxDelivery)) return [];
    const match = term ? store.products.find(p => p.available && normalize(p.name).includes(term)) : undefined;
    if (!match && !normalize(store.name).includes(term)) return [];
    return [{ store, match: match?.name }];
  });
}
