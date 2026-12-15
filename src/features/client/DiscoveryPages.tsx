import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { categories, establishments, findEstablishment, findProduct } from '../../data/mock/establishments';
import { useClient } from './ClientProvider';
import { formatBRL } from './formatters';
import { EstablishmentCard } from './components/EstablishmentCard';
import { FoodArtwork } from './components/FoodArtwork';
import { ProductCard } from './components/ProductCard';
import { PageTitle } from './components/PageTitle';
import { ConfirmDialog } from './components/ConfirmDialog';
import type { EstablishmentCategory } from './types';

function CategoryMark({ kind, label }: { kind: string; label: string }) {
  return <FoodArtwork kind={kind} className="category-mark" label={label} />;
}

export function HomePage() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { state, toggleFavorite } = useClient();
  const available = establishments.filter((store) => store.open);

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    navigate(`/buscar?q=${encodeURIComponent(query.trim())}`);
  }

  return (
    <Container className="page-shell home-page">
      <section className="home-hero">
        <div className="home-hero__copy">
          <span className="eyebrow">Seu bairro tem muito sabor</span>
          <h1>O melhor daqui,<br /><em>na sua mesa.</em></h1>
          <p>Descubra estabelecimentos locais e escolha algo feito pertinho.</p>
          <form className="search-box home-search" onSubmit={submitSearch}>
            <Icon name="search" />
            <input aria-label="Buscar estabelecimento" placeholder="O que vamos pedir hoje?" value={query} onChange={(event) => setQuery(event.target.value)} />
            <Button type="submit">Buscar</Button>
          </form>
        </div>
        <div className="home-hero__illustration"><FoodArtwork kind="burger" label="Ilustração de um lanche local" /></div>
      </section>

      <section className="category-section" aria-labelledby="category-title">
        <div className="section-heading">
          <div><span className="eyebrow">Explore</span><h2 id="category-title">O que combina com você?</h2></div>
          <Link to="/buscar">Ver todos <Icon name="arrow" size={17} /></Link>
        </div>
        <div className="category-grid">
          {categories.map((category) => (
            <Link className="category-tile" key={category.id} to={`/buscar?categoria=${category.id}`}>
              <CategoryMark kind={category.artwork} label={category.label} />
              <span>{category.label}</span>
              <Icon name="arrow" size={16} />
            </Link>
          ))}
        </div>
      </section>

      <section className="featured-band">
        <div><span className="eyebrow">Pertinho e feito com cuidado</span><h2>Sabores do seu bairro</h2><p>Conheça os negócios locais e encontre seu próximo favorito.</p></div>
        <Link to="/buscar" className="text-link">Explorar estabelecimentos <Icon name="arrow" size={18} /></Link>
      </section>

      <section className="section-block" aria-labelledby="nearby-title">
        <div className="section-heading">
          <div><span className="eyebrow">Comércio local</span><h2 id="nearby-title">Estabelecimentos para você</h2></div>
          <Link to="/buscar">Ver todos <Icon name="arrow" size={17} /></Link>
        </div>
        {available.length > 0 ? (
          <div className="establishment-grid">
            {available.map((store) => (
              <div className="card-with-favorite" key={store.id}>
                <EstablishmentCard establishment={store} />
                <button className={`favorite-toggle ${state.favorites.includes(store.id) ? 'is-active' : ''}`} onClick={() => toggleFavorite(store.id)} aria-label={state.favorites.includes(store.id) ? `Remover ${store.name} dos favoritos` : `Adicionar ${store.name} aos favoritos`}>
                  <Icon name="heart" />
                </button>
              </div>
            ))}
          </div>
        ) : <EmptyState title="Nenhum estabelecimento disponível" description="Volte em outro momento para consultar as opções." />}
        <p className="demo-disclaimer">Ilustrações, avaliações, distância, preços e taxas são demonstrativos.</p>
      </section>
    </Container>
  );
}

function readSearchParams(params: URLSearchParams) {
  const category = params.get('categoria') ?? '';
  const validCategory = categories.some((item) => item.id === category) ? category : '';
  const rating = params.get('nota') ?? '';
  const maxDelivery = Number(params.get('prazo') ?? 0);
  return { query: params.get('q') ?? '', category: validCategory, minRating: rating === '49', maxDelivery: [35, 45].includes(maxDelivery) ? maxDelivery : 0 };
}

function filterStores(query: string, category: string, minRating: boolean, maxDelivery: number) {
  return establishments.filter((store) =>
    store.open &&
    store.name.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')) &&
    (!category || store.category === category) &&
    (!minRating || store.rating >= 4.9) &&
    (!maxDelivery || store.deliveryMax <= maxDelivery),
  );
}

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const filters = readSearchParams(params);
  const [query, setQuery] = useState(filters.query);
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };
  useEffect(() => setQuery(filters.query), [filters.query]);
  const filtered = filterStores(filters.query, filters.category, filters.minRating, filters.maxDelivery);

  function submit(event: FormEvent) {
    event.preventDefault();
    update('q', query.trim());
  }
  function clearFilters() {
    setQuery('');
    setParams({}, { replace: true });
  }

  return (
    <Container className="page-shell">
      <PageTitle eyebrow="Encontre por perto" title="Encontre seu próximo pedido"><p>Busque uma loja ou explore as categorias locais.</p></PageTitle>
      <form className="search-box search-page__input" onSubmit={submit}>
        <Icon name="search" /><input aria-label="Buscar estabelecimento" placeholder="Nome do estabelecimento" value={query} onChange={(event) => setQuery(event.target.value)} />
        <Button type="submit">Buscar</Button>
      </form>
      <div className="search-shortcuts">
        <Link to={`/filtros?${params.toString()}`} className="filter-shortcut"><Icon name="filter" /> Filtrar por categoria, nota e prazo</Link>
        <div className="category-pills"><Link className={!filters.category ? 'is-selected' : ''} to="/buscar">Todas</Link>{categories.map((category) => <Link className={filters.category === category.id ? 'is-selected' : ''} key={category.id} to={`/buscar?${new URLSearchParams({ ...Object.fromEntries(params), categoria: category.id }).toString()}`}>{category.label}</Link>)}</div>
      </div>
      <div className="section-heading search-results__heading"><div><span className="eyebrow">{filtered.length} {filtered.length === 1 ? 'opção' : 'opções'}</span><h2>Estabelecimentos</h2></div>{params.size > 0 && <Button variant="secondary" onClick={clearFilters}>Limpar filtros</Button>}</div>
      {filtered.length > 0 ? <div className="establishment-grid">{filtered.map((store) => <EstablishmentCard establishment={store} key={store.id} />)}</div> : <EmptyState title="Não encontramos resultados" description="Tente outro termo ou limpe os filtros para consultar todas as lojas." action={<Button variant="secondary" onClick={clearFilters}>Limpar busca e filtros</Button>} />}
    </Container>
  );
}

export function FiltersPage() {
  const [params, setParams] = useSearchParams();
  const current = readSearchParams(params);
  const navigate = useNavigate();
  const [category, setCategory] = useState(current.category);
  const [rating, setRating] = useState(current.minRating);
  const [delivery, setDelivery] = useState(current.maxDelivery);
  const options: { value: EstablishmentCategory | ''; label: string }[] = [
    { value: '', label: 'Todas as categorias' },
    ...categories.map((item) => ({ value: item.id, label: item.label })),
  ];
  const preview = filterStores(current.query, category, rating, delivery).length;

  function apply() {
    const next = new URLSearchParams(params);
    if (category) next.set('categoria', category); else next.delete('categoria');
    if (rating) next.set('nota', '49'); else next.delete('nota');
    if (delivery) next.set('prazo', String(delivery)); else next.delete('prazo');
    setParams(next, { replace: true });
    navigate(`/buscar?${next.toString()}`);
  }
  function clear() {
    setCategory(''); setRating(false); setDelivery(0);
  }

  return (
    <Container className="page-shell filter-page">
      <Link className="back-link" to={`/buscar?${params.toString()}`}><Icon name="back" size={18} /> Voltar à busca</Link>
      <PageTitle eyebrow="Busca" title="Do seu jeito"><p>Refine os resultados disponíveis nesta demonstração.</p></PageTitle>
      <Card className="filter-summary"><span className="eyebrow">Seleção atual</span><strong>{options.find((item) => item.value === category)?.label ?? 'Todas as categorias'}</strong><span>{preview} estabelecimentos nesta combinação</span></Card>
      <section className="filter-group"><h2>Categorias</h2><div className="filter-options filter-options--categories">{options.map((option) => <label className={category === option.value ? 'filter-option is-selected' : 'filter-option'} key={option.value || 'all'}><input type="radio" name="category" checked={category === option.value} onChange={() => setCategory(option.value)} /><span>{option.label}</span>{category === option.value && <Icon name="check" size={18} />}</label>)}</div></section>
      <section className="filter-group"><h2>Avaliação demonstrativa</h2><div className="filter-options"><label className="filter-option"><input type="checkbox" checked={rating} onChange={(event) => setRating(event.target.checked)} /><span>4,9 ou mais</span><Icon name="star" size={18} /></label></div></section>
      <section className="filter-group"><h2>Prazo demonstrativo</h2><div className="filter-options filter-options--inline">{[{ label: 'Qualquer prazo', value: 0 }, { label: 'Até 35 min', value: 35 }, { label: 'Até 45 min', value: 45 }].map((option) => <label className={delivery === option.value ? 'filter-option is-selected' : 'filter-option'} key={option.value}><input type="radio" name="delivery" checked={delivery === option.value} onChange={() => setDelivery(option.value)} /><span>{option.label}</span></label>)}</div></section>
      <div className="filter-actions"><Button variant="secondary" onClick={clear}>Limpar filtros</Button><Button onClick={apply}>Mostrar {preview} {preview === 1 ? 'resultado' : 'resultados'}</Button></div>
    </Container>
  );
}

export function EstablishmentPage() {
  const { establishmentId = '' } = useParams();
  const establishment = findEstablishment(establishmentId);
  const { state, toggleFavorite } = useClient();
  if (!establishment) return <Container className="page-shell"><EmptyState title="Estabelecimento não encontrado" description="Confira o endereço ou volte para explorar." action={<Link to="/">Voltar ao início</Link>} /></Container>;

  const groups = [...new Set(establishment.products.map((product) => product.category))];
  return (
    <Container className="page-shell store-page">
      <Link className="back-link" to="/buscar"><Icon name="back" size={18} /> Estabelecimentos</Link>
      <section className="store-hero">
        <FoodArtwork kind={establishment.artwork} label={`Ilustração demonstrativa de ${establishment.name}`} className="store-hero__art" />
        <div className="store-hero__content">
          <div className="store-kicker"><Badge tone="neutral">{establishment.categoryLabel}</Badge><span className={establishment.open ? 'store-open' : 'store-closed'}>{establishment.open ? 'Disponível para pedidos' : 'Indisponível'}</span></div>
          <h1>{establishment.name}</h1><p>{establishment.description}</p>
          <div className="store-meta"><span><Icon name="star" size={16} /> {establishment.rating.toFixed(1)} <small>({establishment.reviewCount} avaliações demonstrativas)</small></span><span><Icon name="clock" size={16} /> {establishment.deliveryMin}–{establishment.deliveryMax} min</span><span><Icon name="pin" size={16} /> {establishment.distance}</span></div>
          <div className="store-fees"><span>Entrega <strong>{formatBRL(establishment.deliveryFeeCents)}</strong></span>{establishment.minOrderCents > 0 && <span>Pedido mínimo <strong>{formatBRL(establishment.minOrderCents)}</strong></span>}{establishment.hoursLabel && <span>{establishment.hoursLabel}</span>}</div>
          <small className="data-disclaimer">Informações demonstrativas; horário não informado.</small>
        </div>
        <button className={`favorite-toggle favorite-toggle--large ${state.favorites.includes(establishment.id) ? 'is-active' : ''}`} onClick={() => toggleFavorite(establishment.id)} aria-label={state.favorites.includes(establishment.id) ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}><Icon name="heart" /></button>
      </section>
      <div className="store-menu-toolbar"><div><span className="eyebrow">Cardápio</span><h2>Escolha seu próximo favorito</h2></div><Badge tone="success">Uma loja por pedido</Badge></div>
      {!groups.length && <p role="status">Nenhum produto disponível no momento.</p>}
      {groups.map((group) => (
        <section className="section-block menu-group" key={group}>
          <div className="section-heading"><div><h2>{group}</h2></div></div>
          <div className="product-grid">{establishment.products.filter((product) => product.category === group).map((product) => <ProductCard product={product} key={product.id} />)}</div>
        </section>
      ))}
      <div className="store-cart-note"><span>Os produtos deste pedido são deste estabelecimento.</span><Link to="/sacola">Ver sacola <Icon name="arrow" size={17} /></Link></div>
    </Container>
  );
}

export function ProductPage() {
  const { productId = '' } = useParams();
  const product = findProduct(productId);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editItemId = searchParams.get('item');
  const { state, addToCart, updateCartItem } = useClient();
  const existing = state.cartItems.find((item) => item.id === editItemId);
  const [quantity, setQuantity] = useState(existing?.quantity ?? 1);
  const [note, setNote] = useState(existing?.note ?? '');
  const [selected, setSelected] = useState<string[]>(existing?.addOns.map((item) => item.id) ?? []);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    setQuantity(existing?.quantity ?? 1);
    setNote(existing?.note ?? '');
    setSelected(existing?.addOns.map((item) => item.id) ?? []);
  }, [productId, editItemId]);

  if (!product || (editItemId && existing?.productId !== productId)) return <Container className="page-shell"><EmptyState title="Produto não encontrado" description="Confira o endereço ou volte ao cardápio." action={<Link to="/">Voltar ao início</Link>} /></Container>;
  const store = findEstablishment(product.establishmentId);
  if (!store) return <Container className="page-shell"><EmptyState title="Estabelecimento não encontrado" description="Este produto não possui loja disponível na demonstração." action={<Link to="/">Voltar ao início</Link>} /></Container>;
  const addOns = (product.addOns ?? []).filter((addon) => selected.includes(addon.id));
  const total = (product.priceCents + addOns.reduce((sum, addon) => sum + addon.priceCents, 0)) * quantity;

  function submit(replaceEstablishment = false) {
    if (editItemId) {
      updateCartItem(editItemId, quantity, note, addOns);
      navigate('/sacola');
      return;
    }
    const result = addToCart(product!, quantity, note, addOns, replaceEstablishment);
    if (result === 'requires-establishment-switch') setConfirm(true);
    else if (result === 'added') navigate('/sacola');
    else if (result === 'limit') setMessage('Limite de 20 unidades por item e 30 linhas por pedido.');
    else setMessage('Este produto não está disponível no momento.');
  }

  return (
    <Container className="page-shell product-page">
      <Link className="back-link" to={`/estabelecimentos/${store.id}`}><Icon name="back" size={18} /> Voltar ao cardápio</Link>
      <div className="product-detail">
        <div className="product-detail__visual"><FoodArtwork kind={product.artwork} label={`Ilustração demonstrativa de ${product.name}`} className="product-detail__art" /><div className="product-origin"><strong>{store.name}</strong><p>Ilustração local de demonstração. Consulte o estabelecimento sobre ingredientes e alergênicos.</p></div></div>
        <div className="product-detail__body">
          <span className="eyebrow">{store.categoryLabel}</span><h1>{product.name}</h1><p>{product.description}</p><strong className="product-detail__price">{formatBRL(product.priceCents)}</strong>
          {!product.available || !store.open ? <Badge tone="neutral">Indisponível</Badge> : <>
            {product.addOns && product.addOns.length > 0 && <fieldset className="addon-list"><legend>Deixe do seu jeito</legend><p>Adicionais opcionais</p>{product.addOns.map((addon) => <label className="addon-option" key={addon.id}><input type="checkbox" checked={selected.includes(addon.id)} onChange={() => setSelected((current) => current.includes(addon.id) ? current.filter((id) => id !== addon.id) : [...current, addon.id])} /><span className="addon-option__check" aria-hidden="true"><Icon name="check" size={15} /></span><span>{addon.name}</span><strong>+ {formatBRL(addon.priceCents)}</strong></label>)}</fieldset>}
            <label className="field product-note"><span className="field__label">Alguma observação?</span><textarea className="input textarea" value={note} onChange={(event) => setNote(event.target.value)} maxLength={220} placeholder="Toque para escrever uma observação (opcional)" /></label>
            <div className="product-detail__actions"><div className="quantity-stepper" aria-label="Quantidade"><button aria-label="Diminuir quantidade" onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button><span>{quantity}</span><button disabled={quantity >= 20} aria-label="Aumentar quantidade" onClick={() => setQuantity((value) => value + 1)}>+</button></div><Button onClick={() => submit()}>{message || (editItemId ? `Salvar alterações · ${formatBRL(total)}` : `Adicionar à sacola · ${formatBRL(total)}`)}</Button></div>
          </>}
        </div>
      </div>
      {confirm && <ConfirmDialog title="Uma loja de cada vez" description={<>Sua sacola tem itens de <strong>{findEstablishment(state.cartEstablishmentId ?? '')?.name}</strong>. Continuar remove os itens atuais e inicia uma sacola para {store.name}.</>} confirmLabel="Limpar e continuar" cancelLabel="Manter minha sacola" destructive onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); submit(true); }} />}
    </Container>
  );
}

