export type EstablishmentCategory = 'burger' | 'pizza' | 'regional' | 'healthy';

export type AddOn = {
  id: string;
  name: string;
  priceCents: number;
};

export type Product = {
  id: string;
  establishmentId: string;
  name: string;
  description: string;
  priceCents: number;
  category: string;
  available: boolean;
  addOns?: AddOn[];
  artwork: string;
};

export type Establishment = {
  id: string;
  name: string;
  description: string;
  category: EstablishmentCategory;
  categoryLabel: string;
  rating: number;
  reviewCount: number;
  deliveryFeeCents: number;
  minOrderCents: number;
  deliveryMin: number;
  deliveryMax: number;
  distance: string;
  open: boolean;
  hoursLabel?: string;
  artwork: string;
  products: Product[];
};

export type CartItem = {
  id: string;
  productId: string;
  name: string;
  description: string;
  artwork: string;
  unitPriceCents: number;
  quantity: number;
  addOns: AddOn[];
  note: string;
};

export type DeliveryAddress = {
  id: string;
  label: string;
  postalCode: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
};

export type OrderStatus =
  | 'received'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'refused'
  | 'cancelled';

export type PaymentAgreement = 'at_delivery' | 'agree_with_establishment';

export type OrderEvent = {
  status: OrderStatus;
  occurredAt: string;
  responsible: string;
  previousStatus?: OrderStatus | null;
  eventType?: string;
  note?: string;
};

export type ClientOrder = {
  id: string;
  displayId: string;
  customerName?: string;
  establishmentId: string;
  establishmentName: string;
  deliveryFeeCents: number;
  address: DeliveryAddress;
  items: CartItem[];
  subtotalCents: number;
  totalCents: number;
  paymentAgreement?: PaymentAgreement;
  status: OrderStatus;
  createdAt: string;
  statusUpdatedAt: string;
  events: OrderEvent[];
  cancellationRequestAt?: string;
  cancellationRequestId?: string;
  simulation: boolean;
}

export type ClientProfile = {
  name: string;
  email: string;
  phone: string;
};

export type ClientReview = {
  id: string;
  orderId: string;
  stars: number;
  comment: string;
  createdAt: string;
};

export type ClientState = {
  addresses: DeliveryAddress[];
  selectedAddressId: string;
  cartEstablishmentId: string | null;
  cartItems: CartItem[];
  orders: ClientOrder[];
  favorites: string[];
  reviews: ClientReview[];
  readNotificationIds: string[];
  profile: ClientProfile;
  signedIn: boolean;
};
