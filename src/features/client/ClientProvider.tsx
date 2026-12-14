import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { findEstablishment, findProduct } from '../../data/mock/establishments';
import { freshState, purgeLegacyState } from '../../services/clientStorage';
import { apiRequest, sessionChannel, bindSession, exitSession, mapApiEstablishment, type ApiEstablishment, type ApiUser } from '../../services/api';
import { establishments } from '../../data/mock/establishments';
import type {
  AddOn,
  ClientOrder,
  ClientProfile,
  ClientState,
  DeliveryAddress,
  Product,
} from './types';

type AddToCartResult = 'added' | 'requires-establishment-switch' | 'unavailable';

type ClientContextValue = {
  state: ClientState;
  selectedAddress: DeliveryAddress | undefined;
  cartEstablishment: ReturnType<typeof findEstablishment>;
  cartSubtotalCents: number;
  cartTotalCents: number;
  addToCart: (
    product: Product,
    quantity?: number,
    note?: string,
    addOns?: AddOn[],
    replaceEstablishment?: boolean,
  ) => AddToCartResult;
  updateCartQuantity: (cartItemId: string, delta: number) => void;
  updateCartItem: (cartItemId: string, quantity: number, note: string, addOns: AddOn[]) => void;
  removeCartItem: (cartItemId: string) => void;
  clearCart: () => void;
  setSelectedAddress: (addressId: string) => void;
  addAddress: (address: Omit<DeliveryAddress, 'id'>) => Promise<string>;
  updateAddress: (addressId: string, address: Omit<DeliveryAddress, 'id'>) => Promise<void>;
  removeAddress: (addressId: string) => Promise<void>;
  createOrder: (paymentAgreement?: ClientOrder['paymentAgreement']) => Promise<ClientOrder | null>;
  cancelReceivedOrder: (orderId: string) => Promise<boolean>;
  requestPreparationCancellation: (orderId: string) => Promise<boolean>;
  reorderOrder: (orderId: string, replaceEstablishment?: boolean) => AddToCartResult | 'incomplete';
  addReview: (orderId: string, stars: number, comment: string) => boolean;
  markNotificationRead: (notificationId: string) => void;
  updateProfile: (profile: ClientProfile) => void;
  signInDemo: (email: string, password: string) => Promise<void>;
  createDemoAccount: (profile: ClientProfile, password: string) => Promise<void>;
  signOutDemo: () => Promise<void>;
  toggleFavorite: (establishmentId: string) => void;
};

const ClientContext = createContext<ClientContextValue | null>(null);

function calculateSubtotal(state: ClientState) {
  return state.cartItems.reduce(
    (sum, item) =>
      sum + (item.unitPriceCents + item.addOns.reduce((addOnSum, addOn) => addOnSum + addOn.priceCents, 0)) * item.quantity,
    0,
  );
}

function newId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function ClientProvider({ children }: { children: ReactNode }) {
  const [initial, setInitial] = useState<ClientState | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    purgeLegacyState();
    let active = true;
    let identity: string | undefined;
    const reset = () => {
      if (!active) return;
      active = false;
      setInitial(null);
      const login = ['/admin','/estabelecimento'].includes(location.pathname) ? location.pathname :
        location.pathname.startsWith('/lojista') ? '/lojista/entrar' : '/entrar';
      window.location.replace(login);
    };
    const check = async () => {
      try {
        const { user } = await apiRequest<{ user: ApiUser | null }>('/auth/me');
        if (!active) return;
        const id = user?.id ?? '';
        if (identity !== undefined && identity !== id) return reset();
        if (identity === undefined) {
          identity = id;
          bindSession(id);
          setInitial(freshState(user?.role === 'customer' ? user : undefined));
        }
        setUnavailable(false);
      } catch {
        if (active) setUnavailable(true);
      }
    };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) window.location.reload(); };
    window.addEventListener('pageshow', restore);
    const changed = (event: Event) => { identity = (event as CustomEvent<string>).detail; };
    const channel = sessionChannel;
    if (channel) channel.onmessage = reset;
    window.addEventListener('perto-expired', reset);
    window.addEventListener('perto-login', changed);
    window.addEventListener('focus', check);
    const timer = window.setInterval(check, 30000);
    void check();
    return () => {
      active = false;
      if (channel) channel.onmessage = null;
      window.clearInterval(timer);
      window.removeEventListener('perto-expired', reset);
      window.removeEventListener('perto-login', changed);
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', restore);
    };
  }, []);
  if (!initial) return unavailable
    ? <p role="alert">Não foi possível consultar a sessão. <button onClick={() => location.reload()}>Tentar novamente</button></p>
    : <p role="status">Verificando sessão…</p>;
  return <ClientData initial={initial}>
    {unavailable && <p role="alert">Não foi possível verificar sua sessão.</p>}
    {children}
  </ClientData>;
}

function ClientData({ children, initial }: { children: ReactNode; initial: ClientState }) {
  const [state, setState] = useState(initial);
  const [catalogPending, setCatalogPending] = useState(true);
  const [catalogError, setCatalogError] = useState(false);
  const [ordersError, setOrdersError] = useState(false);
  const [addressError, setAddressError] = useState(false);
  const [loadingAddresses, setLoadingAddresses] = useState(initial.signedIn);
  const [owner, setOwner] = useState(0);

  useEffect(() => {
    if (!state.signedIn) return;
    let live = true;
    apiRequest<DeliveryAddress[]>('/addresses').then(addresses => {
      if (live) setState(current => ({ ...current, addresses, selectedAddressId: addresses[0]?.id ?? '' }));
    }).catch(() => { if (live) setAddressError(true); })
      .finally(() => { if (live) setLoadingAddresses(false); });
    return () => { live = false; };
  }, [state.signedIn, owner]);

  useEffect(() => {
    let live = true;
    const refreshCatalog = () => apiRequest<ApiEstablishment[]>('/establishments').then((items) => {
      if (!live) return;
      const mapped = items.map(mapApiEstablishment);
      establishments.splice(0, establishments.length, ...mapped);
      setCatalogError(false);
      setState((current) => ({ ...current }));
    }).catch(() => { if (live) setCatalogError(true); })
      .finally(() => { if (live) setCatalogPending(false); });
    void refreshCatalog();
    const timer = window.setInterval(refreshCatalog, 15_000);

    return () => { live = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!state.signedIn) return;
    let live = true;
    const refresh = () => apiRequest<ClientOrder[]>('/orders').then((remote) => {
      if (!live) return;
      setOrdersError(false);
      setState((current) => ({ ...current, orders: remote }));
    }).catch(() => { if (live) setOrdersError(true); });
    void refresh();
    const timer = window.setInterval(refresh, 5_000);
    return () => { live = false; window.clearInterval(timer); };
  }, [state.signedIn, owner]);

  const selectedAddress = state.addresses.find((address) => address.id === state.selectedAddressId);
  const cartEstablishment = state.cartEstablishmentId
    ? findEstablishment(state.cartEstablishmentId)
    : undefined;
  const cartSubtotalCents = calculateSubtotal(state);
  const cartTotalCents = cartSubtotalCents + (cartEstablishment?.deliveryFeeCents ?? 0);

  function addToCart(
    product: Product,
    quantity = 1,
    note = '',
    addOns: AddOn[] = [],
    replaceEstablishment = false,
  ): AddToCartResult {
    if (!product.available || quantity < 1) return 'unavailable';

    const currentEstablishmentId = state.cartEstablishmentId;
    const cartHasOtherEstablishment =
      state.cartItems.length > 0 && currentEstablishmentId !== product.establishmentId;
    if (cartHasOtherEstablishment && !replaceEstablishment) {
      return 'requires-establishment-switch';
    }

    setState((current) => {
      const switching =
        current.cartItems.length > 0 && current.cartEstablishmentId !== product.establishmentId;
      const baseItems = switching || replaceEstablishment ? [] : current.cartItems;
      const optionKey = addOns.map((addOn) => addOn.id).sort().join('|');
      const existing = baseItems.find(
        (item) =>
          item.productId === product.id &&
          item.note === note.trim() &&
          item.addOns.map((addOn) => addOn.id).sort().join('|') === optionKey,
      );

      const cartItems = existing
        ? baseItems.map((item) =>
            item.id === existing.id ? { ...item, quantity: item.quantity + quantity } : item,
          )
        : [
            ...baseItems,
            {
              id: newId('item'),
              productId: product.id,
              name: product.name,
              description: product.description,
              artwork: product.artwork,
              unitPriceCents: product.priceCents,
              quantity,
              addOns,
              note: note.trim(),
            },
          ];

      return { ...current, cartEstablishmentId: product.establishmentId, cartItems };
    });

    return 'added';
  }

  function updateCartQuantity(cartItemId: string, delta: number) {
    setState((current) => {
      const cartItems = current.cartItems
        .map((item) =>
          item.id === cartItemId ? { ...item, quantity: item.quantity + delta } : item,
        )
        .filter((item) => item.quantity > 0);
      return {
        ...current,
        cartItems,
        cartEstablishmentId: cartItems.length ? current.cartEstablishmentId : null,
      };
    });
  }

  function updateCartItem(cartItemId: string, quantity: number, note: string, addOns: AddOn[]) {
    if (quantity < 1) return;
    setState((current) => ({
      ...current,
      cartItems: current.cartItems.map((item) =>
        item.id === cartItemId ? { ...item, quantity, note: note.trim(), addOns } : item,
      ),
    }));
  }

  function removeCartItem(cartItemId: string) {
    setState((current) => {
      const cartItems = current.cartItems.filter((item) => item.id !== cartItemId);
      return {
        ...current,
        cartItems,
        cartEstablishmentId: cartItems.length ? current.cartEstablishmentId : null,
      };
    });
  }

  function clearCart() {
    setState((current) => ({ ...current, cartEstablishmentId: null, cartItems: [] }));
  }

  function setSelectedAddress(addressId: string) {
    setState((current) => ({ ...current, selectedAddressId: addressId }));
  }

  async function addAddress(address: Omit<DeliveryAddress, 'id'>) {
    const saved = await apiRequest<DeliveryAddress>('/addresses', { method: 'POST', body: JSON.stringify(address) });
    setState(current => ({ ...current, addresses: [...current.addresses, saved], selectedAddressId: saved.id }));
    return saved.id;
  }

  async function updateAddress(addressId: string, address: Omit<DeliveryAddress, 'id'>) {
    const saved = await apiRequest<DeliveryAddress>('/addresses/' + addressId, { method: 'PATCH', body: JSON.stringify(address) });
    setState(current => ({ ...current, addresses: current.addresses.map(item => item.id === addressId ? saved : item) }));
  }

  async function removeAddress(addressId: string) {
    await apiRequest('/addresses/' + addressId, { method: 'DELETE' });
    setState((current) => {
      const addresses = current.addresses.filter((address) => address.id !== addressId);
      return {
        ...current,
        addresses,
        selectedAddressId:
          current.selectedAddressId === addressId ? addresses[0]?.id ?? '' : current.selectedAddressId,
      };
    });
  }

  async function createOrder(paymentAgreement: ClientOrder['paymentAgreement'] = 'at_delivery') {
    const establishment = state.cartEstablishmentId
      ? findEstablishment(state.cartEstablishmentId)
      : undefined;
    const address = state.addresses.find((item) => item.id === state.selectedAddressId);
    if (!establishment || !address || state.cartItems.length === 0) return null;

    if (!state.signedIn) return null;
    const order = await apiRequest<ClientOrder>('/orders', { method: 'POST', body: JSON.stringify({
      establishmentId: establishment.id,
      address,
      paymentAgreement: paymentAgreement ?? 'at_delivery',
      items: state.cartItems.map((item) => ({ productId: item.productId, quantity: item.quantity, addOns: item.addOns, note: item.note })),
    }) });

    setState((current) => ({
      ...current,
      orders: [order, ...current.orders],
      cartEstablishmentId: null,
      cartItems: [],
    }));
    return order;
  }

  async function changeCancellation(orderId: string, action: 'cancel' | 'cancellation-request') {
    const existing = state.orders.find(order => order.id === orderId);
    if (!existing || existing.simulation) return false;
    const updated = await apiRequest<ClientOrder>(`/orders/${orderId}/${action}`, { method: 'PATCH' });
    setState(current => ({
      ...current,
      orders: current.orders.map(order => order.id === orderId ? updated : order),
    }));
    return true;
  }

  function cancelReceivedOrder(orderId: string) {
    return changeCancellation(orderId, 'cancel');
  }

  function requestPreparationCancellation(orderId: string) {
    return changeCancellation(orderId, 'cancellation-request');
  }

  function reorderOrder(orderId: string, replaceEstablishment = false): AddToCartResult | 'incomplete' {
    const order = state.orders.find((item) => item.id === orderId);
    if (!order) return 'incomplete';

    const products = order.items.map((item) => ({ item, product: findProduct(item.productId) }));
    if (products.some(({ item, product }) =>
      !product?.available || item.addOns.some((oldAddon) => !product.addOns?.some((addon) => addon.id === oldAddon.id)),
    )) {
      return 'incomplete';
    }

    const cartHasOtherEstablishment = state.cartItems.length > 0 && state.cartEstablishmentId !== order.establishmentId;
    if (cartHasOtherEstablishment && !replaceEstablishment) return 'requires-establishment-switch';

    setState((current) => {
      const switching = current.cartItems.length > 0 && current.cartEstablishmentId !== order.establishmentId;
      const cartItems = switching || replaceEstablishment ? [] : [...current.cartItems];
      for (const { item, product } of products) {
        if (!product) continue;
        const currentAddOns = (product.addOns ?? []).filter((addon) => item.addOns.some((old) => old.id === addon.id));
        cartItems.push({
          ...item,
          id: newId('item'),
          description: product.description,
          artwork: product.artwork,
          unitPriceCents: product.priceCents,
          addOns: currentAddOns,
        });
      }
      return { ...current, cartEstablishmentId: order.establishmentId, cartItems };
    });
    return 'added';
  }

  function addReview(orderId: string, stars: number, comment: string) {
    if (!state.orders.some((order) => order.id === orderId) || stars < 1 || stars > 5) return false;
    setState((current) => ({
      ...current,
      reviews: [
        ...current.reviews.filter((review) => review.orderId !== orderId),
        { id: newId('review'), orderId, stars, comment: comment.trim(), createdAt: new Date().toISOString() },
      ],
    }));
    return true;
  }

  function markNotificationRead(notificationId: string) {
    setState((current) => current.readNotificationIds.includes(notificationId)
      ? current
      : { ...current, readNotificationIds: [...current.readNotificationIds, notificationId] });
  }

  function updateProfile(profile: ClientProfile) {
    setState((current) => ({ ...current, profile }));
  }

  function startAccount(user: ApiUser) {
    window.dispatchEvent(new CustomEvent('perto-login', { detail: user.id }));
    setLoadingAddresses(true);
    setAddressError(false);
    setOrdersError(false);
    setOwner(n => n + 1);
    setState(current => freshState(user, current));
  }

  async function signInDemo(email: string, password: string) {
    const { user } = await apiRequest<{ user: ApiUser }>('/auth/login', {
      method: 'POST', body: JSON.stringify({ email, password, access: 'customer' }),
    });
    startAccount(user);
  }

  async function createDemoAccount(profile: ClientProfile, password: string) {
    const { user } = await apiRequest<{ user: ApiUser }>('/auth/register', { method: 'POST', body: JSON.stringify({ ...profile, password }) });
    startAccount(user);
  }

  async function signOutDemo() {
    await apiRequest('/auth/logout', { method: 'POST' });
    setState(freshState());
    exitSession();
  }

  function toggleFavorite(establishmentId: string) {
    setState((current) => ({
      ...current,
      favorites: current.favorites.includes(establishmentId)
        ? current.favorites.filter((id) => id !== establishmentId)
        : [...current.favorites, establishmentId],
    }));
  }

  const value = useMemo<ClientContextValue>(
    () => ({
      state,
      selectedAddress,
      cartEstablishment,
      cartSubtotalCents,
      cartTotalCents,
      addToCart,
      updateCartQuantity,
      updateCartItem,
      removeCartItem,
      clearCart,
      setSelectedAddress,
      addAddress,
      updateAddress,
      removeAddress,
      createOrder,
      cancelReceivedOrder,
      requestPreparationCancellation,
      reorderOrder,
      addReview,
      markNotificationRead,
      updateProfile,
      signInDemo,
      createDemoAccount,
      signOutDemo,
      toggleFavorite,
    }),
    [state, selectedAddress, cartEstablishment, cartSubtotalCents, cartTotalCents],
  );

  if (catalogPending && !location.pathname.startsWith('/lojista')) return <p role="status">Consultando catálogo…</p>;
  if (loadingAddresses) return <p role="status">Consultando endereços…</p>;
  return <ClientContext.Provider key={owner} value={value}>
    {ordersError && <p role="alert">Não foi possível atualizar os pedidos.</p>}
    {addressError && <p role="alert">Erro ao carregar endereços. Atualize a página para tentar novamente.</p>}
    {catalogError && <p role="alert">Não foi possível atualizar o catálogo. Verifique sua conexão.</p>}
    {children}
  </ClientContext.Provider>;
}

export function useClient() {
  const context = useContext(ClientContext);
  if (!context) throw new Error('useClient precisa estar dentro de ClientProvider.');
  return context;
}
