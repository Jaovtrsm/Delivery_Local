import type { ClientState } from '../../features/client/types';

export const clientDefaults: ClientState = {
  addresses: [
    {
      id: 'address-home',
      label: 'Casa',
      postalCode: '12345-000',
      street: 'Rua das Flores',
      number: '120',
      complement: 'Apto 12',
      district: 'Centro',
      city: 'São Bento',
    },
    {
      id: 'address-work',
      label: 'Trabalho',
      postalCode: '12345-010',
      street: 'Avenida Central',
      number: '450',
      complement: 'Sala 3',
      district: 'Centro',
      city: 'São Bento',
    },
  ],
  selectedAddressId: 'address-home',
  cartEstablishmentId: null,
  cartItems: [],
  orders: [],
  favorites: [],
  reviews: [],
  readNotificationIds: [],
  profile: {
    name: 'Marina Oliveira',
    email: 'marina.oliveira@email.com',
    phone: '(88) 99999-1234',
  },
  signedIn: false,
};
