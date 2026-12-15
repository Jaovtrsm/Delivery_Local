import { ActionForm, write } from '../Platform';
import logo from '../../assets/brand/logo.svg';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { Input } from '../../components/ui/Input';
import { establishments } from '../../data/mock/establishments';
import { useClient } from './ClientProvider';
import { formatDate } from './formatters';
import type { ClientProfile, DeliveryAddress } from './types';
import { EstablishmentCard } from './components/EstablishmentCard';
import { PageTitle } from './components/PageTitle';

export function AddressBookPage() {
  const { state, setSelectedAddress, removeAddress } = useClient();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [draftAddressId, setDraftAddressId] = useState(state.selectedAddressId);
  const returnToCheckout = params.get('returnTo') === 'checkout';

  const [failure, setFailure] = useState('');
  if (!state.signedIn) return <Navigate replace to={'/entrar?returnTo=' + encodeURIComponent(location.pathname + location.search)} />;
  function useAddress() {
    if (!draftAddressId) return;
    setSelectedAddress(draftAddressId);
    if (returnToCheckout) navigate('/checkout');
  }

  return (
    <Container className="page-shell">
      {failure && <p role="alert">{failure}</p>}
      <PageTitle eyebrow="Entrega" title="Onde é a entrega?"><p>Escolha um endereço salvo para sua próxima sacola.</p></PageTitle>
      {state.addresses.length ? <div className="address-list">{state.addresses.map((address) => (
        <Card className={draftAddressId === address.id ? 'address-card address-card--selected' : 'address-card'} key={address.id}>
          <button className="address-card__select" onClick={() => setDraftAddressId(address.id)} aria-pressed={draftAddressId === address.id}>
            <Icon name="pin" /><span><strong>{address.label}</strong><span>{address.street}, {address.number}{address.complement ? ' · ' + address.complement : ''} · {address.district}</span><small>{address.city} · {address.postalCode}</small></span>{draftAddressId === address.id && <Icon name="check" />}
          </button>
          <div className="address-card__actions"><Link to={'/enderecos/' + address.id + '/editar' + (returnToCheckout ? '?returnTo=checkout' : '')}>Editar</Link><button onClick={async () => {
            try {
              await removeAddress(address.id);
              if (draftAddressId === address.id) setDraftAddressId('');
              setFailure('');
            } catch { setFailure('Não foi possível remover o endereço.'); }
          }}>Remover</button></div>
        </Card>
      ))}</div> : <EmptyState title="Nenhum endereço salvo" description="Cadastre um endereço para usar na entrega." />}
      <Link className="button button--secondary address-add" to={'/enderecos/novo' + (returnToCheckout ? '?returnTo=checkout' : '')}>+ Cadastrar novo endereço</Link>
      {state.addresses.length > 0 && <div className="address-confirm-bar"><div><span className="eyebrow">Entregar em</span><strong>{state.addresses.find((address) => address.id === draftAddressId)?.street ?? 'Selecione um endereço'}{state.addresses.find((address) => address.id === draftAddressId)?.number ? ', ' + state.addresses.find((address) => address.id === draftAddressId)?.number : ''}</strong></div><Button disabled={!draftAddressId} onClick={useAddress}>Usar este endereço</Button></div>}
    </Container>
  );
}

export function AddressFormPage() {
  const { addressId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { state, addAddress, updateAddress } = useClient();
  const initial = state.addresses.find((address) => address.id === addressId);
  const [form, setForm] = useState<Omit<DeliveryAddress, 'id'>>(initial ? { label: initial.label, postalCode: initial.postalCode, street: initial.street, number: initial.number, complement: initial.complement, district: initial.district, city: initial.city } : { label: '', postalCode: '', street: '', number: '', complement: '', district: '', city: '' });
  const [error, setError] = useState('');
  const returnToCheckout = params.get('returnTo') === 'checkout';
  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const [busy, setBusy] = useState(false);
  if (!state.signedIn) return <Navigate replace to={'/entrar?returnTo=' + encodeURIComponent(location.pathname + location.search)} />;
  if (addressId && !initial) return <p role="alert">Endereço não encontrado.</p>;
  async function submit(event: FormEvent) {
    event.preventDefault();
    const required = [form.label, form.postalCode, form.street, form.number, form.district, form.city];
    if (required.some((value) => !value.trim())) { setError('Preencha os campos obrigatórios.'); return; }
    if (busy) return;
    setBusy(true);
    try {
      if (addressId) await updateAddress(addressId, form);
      else await addAddress(form);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível salvar o endereço.');
      return;
    } finally {
      setBusy(false);
    }
    navigate(returnToCheckout ? '/checkout' : '/enderecos');
  }

  return (
    <Container className="page-shell address-form-page">
      <Link className="back-link" to={returnToCheckout ? '/enderecos?returnTo=checkout' : '/enderecos'}><Icon name="back" size={18} /> Voltar aos endereços</Link>
      <PageTitle eyebrow="Entrega" title={addressId ? 'Editar endereço' : 'Novo endereço'}><p>O endereço será salvo na sua conta.</p></PageTitle>
      <div className="address-form-layout">
        <form className="form-stack" onSubmit={submit}>
          <Input mask="zip" label="CEP" value={form.postalCode} onChange={(event) => set('postalCode', event.target.value)} placeholder="00000-000" required autoComplete="postal-code" />
          <Input label="Rua" value={form.street} onChange={(event) => set('street', event.target.value)} required autoComplete="address-line1" />
          <div className="form-grid"><Input label="Número" value={form.number} onChange={(event) => set('number', event.target.value)} required /><Input label="Complemento (opcional)" value={form.complement} onChange={(event) => set('complement', event.target.value)} /></div>
          <Input label="Bairro" value={form.district} onChange={(event) => set('district', event.target.value)} required />
          <Input label="Cidade" value={form.city} onChange={(event) => set('city', event.target.value)} required autoComplete="address-level2" />
          <Input label="Identificação" value={form.label} onChange={(event) => set('label', event.target.value)} placeholder="Casa, trabalho…" required />
          {error && <p className="form-error" role="alert">{error}</p>}
          <Button type="submit">Salvar endereço</Button>
        </form>
        <Card className="address-preview"><span className="eyebrow">Prévia</span><h2>{form.label || 'Identificação'}</h2><p>{form.street || 'Rua'}, {form.number || 'número'}{form.complement ? ' · ' + form.complement : ''}</p><p>{form.district || 'Bairro'} · {form.city || 'Cidade'} {form.postalCode ? '· ' + form.postalCode : ''}</p></Card>
      </div>
    </Container>
  );
}

export function ProfilePage() {
  const { state, signOutDemo } = useClient();
  const [error, setError] = useState('');
  return (
    <Container className="page-shell">
      <PageTitle eyebrow="Sua conta" title="Sua conta, do seu jeito"><p>Preferências e dados da sessão.</p></PageTitle>
      <div className="profile-layout">
        <Card className="profile-welcome"><div className="profile-avatar">{state.profile.name.slice(0, 1) || 'P'}</div><span className="eyebrow">Bem-vinda ao Pertô</span><h2>Olá, {state.profile.name.split(' ')[0]}</h2><p>{state.profile.email}</p><p>Endereços salvos ficam vinculados à sua conta.</p></Card>
        <div className="profile-menu">
          <Link to="/perfil/dados" className="profile-menu-card"><span><strong>Meus dados</strong><small>Nome, telefone e e-mail</small></span><Icon name="arrow" /></Link>
          <Link to="/enderecos" className="profile-menu-card"><span><strong>Endereços</strong><small>Gerencie locais de entrega</small></span><Icon name="arrow" /></Link>
          <Link to="/pedidos" className="profile-menu-card"><span><strong>Meus pedidos</strong><small>Acompanhe e reencontre pedidos</small></span><Icon name="arrow" /></Link>
          <Link to="/favoritos" className="profile-menu-card"><span><strong>Favoritos</strong><small>Estabelecimentos salvos</small></span><Icon name="arrow" /></Link>
          <Link to="/notificacoes" className="profile-menu-card"><span><strong>Notificações</strong><small>Atualizações dos pedidos</small></span><Icon name="arrow" /></Link>
          <Link to="/entrar" className="profile-menu-card"><span><strong>Entrar</strong><small>Acessar ou trocar de conta</small></span><Icon name="arrow" /></Link>
          {error && <p role="alert">{error}</p>}
          {state.signedIn && <Button variant="quiet" onClick={() => void signOutDemo().catch(() => setError('Não foi possível encerrar a sessão. Tente novamente.'))}>Sair da sessão</Button>}
        </div>
      </div>
    </Container>
  );
}

export function PersonalDataPage() {
  const { state, updateProfile } = useClient();
  const [form, setForm] = useState<ClientProfile>(state.profile);
  const [saved, setSaved] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    updateProfile(form);
    setSaved(true);
  }
  return <Container className="page-shell narrow-page"><Link className="back-link" to="/perfil"><Icon name="back" /> Voltar ao perfil</Link><PageTitle eyebrow="Sua conta" title="Seus dados"><p>Informações usadas nos pedidos demonstrativos.</p></PageTitle><form className="form-stack personal-data-form" onSubmit={submit}><Input label="Nome completo" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required autoComplete="name" /><Input label="E-mail" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required autoComplete="email" /><Input mask="phone" label="Celular (opcional)" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} autoComplete="tel" /><Card className="privacy-notice"><h2>Sua privacidade importa.</h2><p>Este formulário só altera a visualização temporária do perfil. O cadastro e o login não serão modificados.</p></Card>{saved && <p className="inline-success" role="status">Alterações aplicadas nesta tela até recarregar.</p>}<Button type="submit">Aplicar nesta sessão</Button></form><p className="demo-disclaimer">Não inclua informações sensíveis em dados de demonstração.</p></Container>;
}

export function FavoritesPage() {
  const { state, toggleFavorite } = useClient();
  const stores = establishments.filter((store) => state.favorites.includes(store.id));
  return <Container className="page-shell"><PageTitle eyebrow="Salvos por você" title="Seus favoritos"><p>Estabelecimentos que você quer encontrar de novo.</p></PageTitle>{stores.length ? <div className="establishment-grid">{stores.map((store) => <div className="card-with-favorite" key={store.id}><EstablishmentCard establishment={store} /><button className="favorite-toggle is-active" onClick={() => toggleFavorite(store.id)} aria-label={'Remover ' + store.name + ' dos favoritos'}><Icon name="heart" /></button></div>)}</div> : <EmptyState title="Seu próximo favorito está Pertô" description="Explore os sabores dos pequenos negócios da sua região." action={<Link to="/buscar">Explorar estabelecimentos</Link>} />}</Container>;
}

export function NotificationsPage() {
  const { state, markNotificationRead } = useClient();
  const notices = state.orders.map((order) => ({ id: order.id + '-' + order.statusUpdatedAt, orderId: order.id, title: 'Atualização do pedido ' + order.displayId, text: order.establishmentName + ': ' + (order.events.at(-1)?.note || orderStatus(order.status) + '.'), date: order.statusUpdatedAt }));
  function openNotice(id: string) { markNotificationRead(id); }
  return <Container className="page-shell"><PageTitle eyebrow="Acompanhe novidades" title="Fique por dentro"><p>Atualizações recentes dos seus pedidos.</p></PageTitle><div className="notice-list">{notices.length ? notices.map((notice) => <Card className={state.readNotificationIds.includes(notice.id) ? 'notice-card is-read' : 'notice-card'} key={notice.id}><span className="eyebrow">{formatDate(notice.date)}</span><h2>{notice.title}</h2><p>{notice.text}</p><Link to={'/pedidos/' + notice.orderId} onClick={() => openNotice(notice.id)}>Ver pedido <Icon name="arrow" size={16} /></Link></Card>) : <EmptyState title="Sem notificações por enquanto" description="As atualizações dos seus pedidos aparecerão aqui. O Pertô não envia notificações externas." />}</div></Container>;
}

function orderStatus(status: string) {
  return ({ received: 'pedido recebido', preparing: 'pedido em preparação', out_for_delivery: 'pedido saiu para entrega', delivered: 'pedido entregue', refused: 'pedido recusado pela loja', cancelled: 'pedido cancelado' } as Record<string, string>)[status] ?? status;
}

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: import("react").ReactNode }) {
  return <Container className="page-shell auth-layout"><Card className="auth-card"><Link to="/" className="auth-brand"><img src={logo} alt="Pertô" /></Link><PageTitle title={title}><p>{subtitle}</p></PageTitle>{children}</Card></Container>;
}

function returnPath() {
  const target = new URLSearchParams(location.search).get('returnTo');
  return target && /^\/(checkout|enderecos|pedidos|perfil)([/?]|$)/.test(target) ? target : '/perfil';
}

export function LoginPage() {
  const { signInDemo } = useClient();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) { event.preventDefault(); setBusy(true); setError(''); try { await signInDemo(email, password); navigate(returnPath()); } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível entrar.'); } finally { setBusy(false); } }
  return <AuthShell title="Que bom te ver de novo." subtitle="Entre para salvar seus lugares e pedir com facilidade."><form className="form-stack" onSubmit={submit}><Input label="E-mail" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" /><Input label="Senha" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" />{error && <p className="inline-alert" role="alert">{error}</p>}<Button type="submit" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</Button></form><div className="auth-links"><Link to="/recuperar-senha">Esqueci minha senha</Link><Link className="button button--secondary" to={'/criar-conta' + location.search}>Criar minha conta</Link><Link className="button button--quiet" to="/">Explorar sem entrar</Link><Link to="/lojista/entrar">Acesso do estabelecimento</Link></div></AuthShell>;
}

export function CreateAccountPage() {
  const { createDemoAccount } = useClient();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ClientProfile>({ name: '', email: '', phone: '' });
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) { event.preventDefault(); setBusy(true); setError(''); try { await createDemoAccount(profile, password); navigate(returnPath()); } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível criar a conta.'); } finally { setBusy(false); } }
  return <AuthShell title="Chega mais!" subtitle="Seu próximo pedido começa aqui."><form className="form-stack" onSubmit={submit}><Input label="Nome completo" value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} required autoComplete="name" /><Input label="E-mail" type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} required autoComplete="email" /><Input mask="phone" label="Celular (opcional)" value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} autoComplete="tel" /><Input label="Senha (mínimo 8 caracteres)" type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} required autoComplete="new-password" />{error && <p className="inline-alert" role="alert">{error}</p>}<p className="demo-disclaimer">Os dados são usados para sua conta e seus pedidos.</p><Button type="submit" disabled={busy}>{busy ? 'Criando conta…' : 'Criar conta'}</Button></form><div className="auth-links"><Link to="/entrar">Já tenho uma conta</Link><Link className="button button--quiet" to="/">Explorar sem entrar</Link></div></AuthShell>;
}

export function PasswordRecoveryPage() {
  const [token] = useState(() => window.location.hash.slice(1));
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (token) history.replaceState(history.state, '', location.pathname);
  }, [token]);
  return <AuthShell title={token ? 'Redefinir senha' : 'Recuperar senha'}
    subtitle={token ? 'Ao salvar, suas sessões serão encerradas.' : 'O link é válido por 15 minutos.'}>
    {done ? <p className="inline-success" role="status">{token ? 'Senha atualizada. Entre novamente.' :
      'Se houver uma conta, enviaremos instruções ao e-mail informado.'}</p> :
      <ActionForm label={token ? 'Salvar nova senha' : 'Solicitar link'} submit={async data => {
        if (token) {
          if (data.password !== data.confirm) throw new Error('As senhas precisam coincidir.');
          await write('/auth/reset', { token, password: data.password });
        } else await write('/auth/recovery', data);
        setDone(true);
      }}>
        {token ? <>
          <Input label="Nova senha (mínimo 8 caracteres)" name="password" type="password" minLength={8} required autoComplete="new-password" />
          <Input label="Confirme a senha" name="confirm" type="password" required autoComplete="new-password" />
        </> : <Input label="E-mail da conta" name="email" type="email" required />}
      </ActionForm>}
    <div className="auth-links"><a href="/entrar">Cliente</a><a href="/lojista/entrar">Lojista</a>
      <a href="/estabelecimento">Solicitante</a><a href="/admin">Administração</a></div>
  </AuthShell>;
}

export function ConnectionErrorPage() {
  return <Container className="page-shell connection-page">
    <Card className="connection-error">
      <h1>Não foi possível acessar o serviço.</h1>
      <p>Verifique a conexão e tente novamente.</p>
      <Link to="/">Voltar ao início</Link>
    </Card>
  </Container>;
}

