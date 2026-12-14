import { Platform } from '../features/Platform';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ClientProvider } from '../features/client/ClientProvider';
import { ClientLayout } from '../features/client/ClientLayout';
import { HomePage, SearchPage, FiltersPage, EstablishmentPage, ProductPage } from '../features/client/DiscoveryPages';
import { CartPage, CheckoutPage, OrdersPage, OrderTrackingPage, ReviewPage } from '../features/client/OrderPages';
import {
  AddressBookPage, AddressFormPage, ProfilePage, PersonalDataPage, FavoritesPage,
  NotificationsPage, LoginPage, CreateAccountPage, PasswordRecoveryPage, ConnectionErrorPage,
} from '../features/client/AccountPages';
import { MerchantEntry } from '../features/merchant/MerchantPages';

export default function App() {
  return <BrowserRouter><ClientProvider><Routes>
    <Route path="/estabelecimento" element={<Platform applicant />} />
    <Route path="/admin" element={<Platform />} />
    <Route path="/lojista/*" element={<MerchantEntry/>} />
    <Route element={<ClientLayout />}>
      <Route path="/" element={<HomePage />} />
      <Route path="/buscar" element={<SearchPage />} />
      <Route path="/filtros" element={<FiltersPage />} />
      <Route path="/estabelecimentos/:establishmentId" element={<EstablishmentPage />} />
      <Route path="/produtos/:productId" element={<ProductPage />} />
      <Route path="/sacola" element={<CartPage />} />
      <Route path="/enderecos" element={<AddressBookPage />} />
      <Route path="/enderecos/novo" element={<AddressFormPage />} />
      <Route path="/enderecos/:addressId/editar" element={<AddressFormPage />} />
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/pedidos" element={<OrdersPage />} />
      <Route path="/pedidos/:orderId" element={<OrderTrackingPage />} />
      <Route path="/avaliar/:orderId" element={<ReviewPage />} />
      <Route path="/perfil" element={<ProfilePage />} />
      <Route path="/perfil/dados" element={<PersonalDataPage />} />
      <Route path="/favoritos" element={<FavoritesPage />} />
      <Route path="/notificacoes" element={<NotificationsPage />} />
    </Route>
    <Route path="/entrar" element={<LoginPage />} />
    <Route path="/criar-conta" element={<CreateAccountPage />} />
    <Route path="/recuperar-senha" element={<PasswordRecoveryPage />} />
    <Route path="/erro-conexao" element={<ConnectionErrorPage />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></ClientProvider></BrowserRouter>;
}
