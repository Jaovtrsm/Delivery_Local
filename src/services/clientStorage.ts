import { clientDefaults } from '../data/mock/clientDefaults';
import type { ClientState } from '../features/client/types';

const STORAGE_KEY = 'perto.client.demo.v1';

export function loadClientState(): ClientState {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return clientDefaults;
    const parsed = JSON.parse(stored) as Partial<ClientState>;
    return {
      ...clientDefaults,
      ...parsed,
      addresses: parsed.addresses ?? clientDefaults.addresses,
      cartItems: parsed.cartItems ?? [],
      orders: parsed.orders ?? [],
      favorites: parsed.favorites ?? [],
      reviews: parsed.reviews ?? [],
      readNotificationIds: parsed.readNotificationIds ?? [],
      profile: { ...clientDefaults.profile, ...parsed.profile },
    };
  } catch {
    return clientDefaults;
  }
}

export function saveClientState(state: ClientState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // A sessão continua utilizável quando o navegador bloqueia armazenamento local.
  }
}
