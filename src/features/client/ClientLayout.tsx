import { Link, NavLink, Outlet } from 'react-router-dom';
import { Container } from '../../components/ui/Container';
import { Icon } from '../../components/ui/Icon';
import { useClient } from './ClientProvider';
import logo from '../../assets/brand/logo.svg';

const mobileNav = [
  { to: '/', label: 'Início', icon: 'home' as const },
  { to: '/buscar', label: 'Buscar', icon: 'search' as const },
  { to: '/pedidos', label: 'Pedidos', icon: 'orders' as const },
  { to: '/perfil', label: 'Perfil', icon: 'user' as const },
];

export function ClientLayout() {
  const { state } = useClient();
  const address = state.addresses.find((item) => item.id === state.selectedAddressId);

  return (
    <div className="client-app">
      <header className="client-header">
        <Container className="client-header__inner">
          <Link to="/" className="client-brand" aria-label="Pertô — página inicial">
            <img src={logo} alt="Pertô" /><small>Cliente</small>
          </Link>
          <Link className="address-pill" to="/enderecos">
            <Icon name="pin" size={19} />
            <span><small>Entregar em</small><strong>{address ? `${address.label} · ${address.city}` : 'Escolha um endereço'}</strong></span>
          </Link>
          <nav className="desktop-nav" aria-label="Navegação principal">
            <NavLink to="/buscar">Estabelecimentos</NavLink>
            <NavLink to="/pedidos">Meus pedidos</NavLink>
            <NavLink to="/perfil">Perfil</NavLink>
          </nav>
          <Link className="header-cart" to="/sacola">
            <span>Minha sacola</span><Icon name="bag" size={19} />
            {state.cartItems.length > 0 && <b className="nav-count">{state.cartItems.length}</b>}
          </Link>
        </Container>
      </header>
      <main className="client-main"><Outlet /></main>
      <nav className="mobile-nav" aria-label="Navegação mobile">
        {mobileNav.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === '/'}>
            <Icon name={item.icon} size={20} /><span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

