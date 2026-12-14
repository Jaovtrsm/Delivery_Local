import type { ClientState, ClientProfile } from '../features/client/types.ts';

export function purgeLegacyState() {
  // O registro antigo não tem titular verificável. Não importar nem copiar para outra conta.
  try { window.localStorage.removeItem('perto.client.demo.v1'); } catch { /* armazenamento bloqueado */ }
}

export function freshState(profile?: ClientProfile, guest?: ClientState): ClientState {
  const retainCart = guest && !guest.signedIn && profile;
  return {
    addresses: [], selectedAddressId: '', orders: [], reviews: [], readNotificationIds: [], favorites: [],
    cartItems: retainCart ? guest.cartItems : [],
    cartEstablishmentId: retainCart ? guest.cartEstablishmentId : null,
    profile: profile ? { name: profile.name, email: profile.email, phone: profile.phone } : { name: '', email: '', phone: '' },
    signedIn: !!profile,
  };
}
