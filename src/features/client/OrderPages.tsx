import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { findEstablishment } from '../../data/mock/establishments';
import { useClient } from './ClientProvider';
import { formatBRL, formatDate } from './formatters';
import { PageTitle } from './components/PageTitle';
import { ConfirmDialog } from './components/ConfirmDialog';
import { FoodArtwork } from './components/FoodArtwork';
import { OrderHistory, StatusTimeline, getStatusLabel } from './components/StatusTimeline';
import type { ClientOrder } from './types';

export function CartPage() {
  const { state, cartEstablishment, cartSubtotalCents, cartTotalCents, updateCartQuantity, removeCartItem } = useClient();
  if (!state.cartItems.length || !cartEstablishment) return <Container className="page-shell empty-cart-page"><PageTitle eyebrow="Seu pedido" title="Sua sacola" /><section className="empty-cart-banner"><span className="eyebrow">Do bairro para a sua mesa</span><h2>Sua sacola está esperando um sabor.</h2><p>Que tal descobrir algo gostoso feito aqui pertinho?</p><Link className="button button--primary" to="/">Explorar estabelecimentos</Link></section></Container>;

  return (
    <Container className="page-shell">
      <Link className="back-link" to={'/estabelecimentos/' + cartEstablishment.id}><Icon name="back" size={18} /> Continuar comprando</Link>
      <PageTitle title="Sua sacola"><p>{cartEstablishment.name} · {cartEstablishment.deliveryMin}–{cartEstablishment.deliveryMax} min <span className="demo-inline">(estimativa demonstrativa)</span></p></PageTitle>
      <div className="checkout-layout cart-layout">
        <div className="cart-main">
          <Card className="cart-store-card"><span className="eyebrow">Uma loja por pedido</span><h2>{cartEstablishment.name}</h2><p>Os produtos desta sacola pertencem ao mesmo estabelecimento.</p></Card>
          <div className="cart-list">{state.cartItems.map((item) => <Card className="cart-item" key={item.id}>
            <FoodArtwork kind={item.artwork} label={'Ilustração demonstrativa de ' + item.name} />
            <div className="cart-item__info"><h2>{item.name}</h2>{item.addOns.map((addon) => <p key={addon.id}>+ {addon.name}</p>)}{item.note && <p>Observação: {item.note}</p>}<strong>{formatBRL((item.unitPriceCents + item.addOns.reduce((sum, addon) => sum + addon.priceCents, 0)) * item.quantity)}</strong></div>
            <div className="cart-item__controls"><div className="quantity-stepper"><button aria-label={'Diminuir ' + item.name} onClick={() => updateCartQuantity(item.id, -1)}>−</button><span>{item.quantity}</span><button disabled={item.quantity >= 20} aria-label={'Aumentar ' + item.name} onClick={() => updateCartQuantity(item.id, 1)}>+</button></div><div className="cart-item__actions"><Link to={'/produtos/' + item.productId + '?item=' + item.id}>Personalizar</Link><button className="text-button" onClick={() => removeCartItem(item.id)}>Remover</button></div></div>
          </Card>)}</div>
          <Link className="button button--secondary add-more-button" to={'/estabelecimentos/' + cartEstablishment.id}>Adicionar mais itens</Link>
        </div>
        <Card className="summary-card"><span className="eyebrow">Confira os valores</span><h2>Resumo do pedido</h2><div className="summary-row"><span>Produtos</span><strong>{formatBRL(cartSubtotalCents)}</strong></div><div className="summary-row"><span>Entrega</span><strong>{formatBRL(cartEstablishment.deliveryFeeCents)}</strong></div><div className="summary-row summary-total"><span>Total</span><strong>{formatBRL(cartTotalCents)}</strong></div><p className="summary-demo">Os valores são conferidos no envio do pedido.</p>{cartEstablishment.open
          ? <Link className="button button--primary button-block" to="/checkout">Continuar para entrega</Link>
          : <p role="status">Loja fechada. Sua sacola será mantida.</p>}</Card>
      </div>
    </Container>
  );
}

export function CheckoutPage() {
  const { state, selectedAddress, cartEstablishment, cartSubtotalCents, cartTotalCents, createOrder } = useClient();
  const navigate = useNavigate();
  const [paymentAgreement, setPaymentAgreement] = useState<'at_delivery' | 'agree_with_establishment'>('at_delivery');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  if (!state.cartItems.length || !cartEstablishment) return <Container className="page-shell"><EmptyState title="Sua sacola está vazia" description="Adicione itens de um estabelecimento para continuar." action={<Link to="/">Voltar aos estabelecimentos</Link>} /></Container>;
  if (!cartEstablishment.open) return <Container className="page-shell">
    <EmptyState title="Loja fechada" description="Sua sacola foi mantida. Tente novamente quando a loja abrir."
      action={<Link to="/sacola">Voltar à sacola</Link>} />
  </Container>;
  async function confirmOrder() { if (!selectedAddress || submitting) return; setSubmitting(true); setSubmitError(''); try { const order = await createOrder(paymentAgreement); if (order) navigate('/pedidos/' + order.id); } catch (error) { setSubmitError(error instanceof Error ? error.message : 'Não foi possível registrar o pedido.'); } finally { setSubmitting(false); } }

  return (
    <Container className="page-shell">
      <Link className="back-link" to="/sacola"><Icon name="back" size={18} /> Voltar à sacola</Link>
      <PageTitle eyebrow="Quase lá" title="Falta pouco para chegar aí"><p>Confira o endereço e os detalhes antes de confirmar.</p></PageTitle>
      <div className="checkout-layout checkout-page-layout">
        <div className="checkout-main">
          <Card className="checkout-section"><div className="section-heading"><div><span className="eyebrow">Entrega</span><h2>Onde vamos entregar?</h2></div><Link to="/enderecos?returnTo=checkout">Alterar</Link></div>
            {selectedAddress ? <div className="selected-address"><Icon name="pin" /><div className="address-lines">
              <strong>{selectedAddress.label}</strong>
              <span>{selectedAddress.street}, {selectedAddress.number}</span>
              {selectedAddress.complement && <span>Complemento · {selectedAddress.complement}</span>}
              <span>{selectedAddress.district}</span>
              <span>{selectedAddress.city}</span>
              <span>CEP {selectedAddress.postalCode}</span>
            </div><Icon name="check" /></div> : <div className="address-missing"><p>Escolha um endereço salvo para seguir.</p><Link to="/enderecos?returnTo=checkout">Selecionar endereço</Link></div>}
            <Link className="add-address-link" to="/enderecos/novo?returnTo=checkout">Usar um novo endereço</Link>
          </Card>
          <Card className="eta-notice"><Icon name="clock" size={21} /><div><span className="eyebrow">Previsão demonstrativa</span><strong>{cartEstablishment.deliveryMin}–{cartEstablishment.deliveryMax} min</strong><p>Estimativa local, sujeita à confirmação do estabelecimento.</p></div></Card>
          <Card className="checkout-section"><span className="eyebrow">Estabelecimento</span><h2>{cartEstablishment.name}</h2>{state.cartItems.map((item) => <div className="checkout-line" key={item.id}><span>{item.quantity} × {item.name}</span><strong>{formatBRL((item.unitPriceCents + item.addOns.reduce((sum, addon) => sum + addon.priceCents, 0)) * item.quantity)}</strong></div>)}</Card>
          <Card className="checkout-section payment-choice"><span className="eyebrow">Pagamento</span><h2>Como você prefere pagar?</h2><label className="payment-option"><input type="radio" name="payment" value="at_delivery" checked={paymentAgreement === 'at_delivery'} onChange={() => setPaymentAgreement('at_delivery')} /><span><strong>No ato da entrega</strong><small>Pagamento feito diretamente ao entregador ou estabelecimento.</small></span></label><label className="payment-option"><input type="radio" name="payment" value="agree_with_establishment" checked={paymentAgreement === 'agree_with_establishment'} onChange={() => setPaymentAgreement('agree_with_establishment')} /><span><strong>A combinar com o estabelecimento</strong><small>O Pertô não processa pagamentos nem oferece chat.</small></span></label></Card>
        </div>
        <Card className="summary-card"><span className="eyebrow">Seu pedido</span><h2>Resumo</h2><div className="summary-row"><span>Produtos</span><strong>{formatBRL(cartSubtotalCents)}</strong></div><div className="summary-row"><span>Entrega</span><strong>{formatBRL(cartEstablishment.deliveryFeeCents)}</strong></div><div className="summary-row summary-total"><span>Total</span><strong>{formatBRL(cartTotalCents)}</strong></div>{!state.signedIn && <p className="summary-demo">Entre ou crie uma conta para registrar seu pedido.</p>}{submitError && <p className="inline-alert" role="alert">{submitError}</p>}{state.signedIn ? <Button className="button-block" disabled={!selectedAddress || submitting} onClick={confirmOrder}>{submitting ? 'Registrando…' : 'Confirmar pedido'}</Button> : <Link className="button button--primary button-block" to="/entrar?returnTo=/checkout">Entrar para continuar</Link>}<p className="summary-demo">Pague diretamente à loja ou na entrega.</p></Card>
      </div>
    </Container>
  );
}

function OrderCard({ order, onReorder, hasReview }: { order: ClientOrder; onReorder: (order: ClientOrder) => void; hasReview: boolean }) {
  const count = order.items.reduce((total, item) => total + item.quantity, 0);
  return <Card className="order-card"><Link className="order-card__main" to={'/pedidos/' + order.id}><div className="order-card__heading"><div><span className="eyebrow">{order.displayId}</span><h3>{order.establishmentName}</h3></div><Badge tone={order.status === 'delivered' ? 'success' : 'neutral'}>{getStatusLabel(order.status)}</Badge></div><p>{formatDate(order.createdAt)} · {count} {count === 1 ? 'item' : 'itens'}</p><strong>{formatBRL(order.totalCents)}</strong></Link><div className="order-card__actions"><Link to={'/pedidos/' + order.id}>Ver pedido</Link>{order.status === 'delivered' && <Link to={'/avaliar/' + order.id}>{hasReview ? 'Editar avaliação' : 'Avaliar pedido'}</Link>}<Button variant="secondary" onClick={() => onReorder(order)}><Icon name="refresh" size={17} /> Pedir novamente</Button></div></Card>;
}

function OrderLogin() {
  return <Container className="page-shell narrow-page">
    <EmptyState title="Entre para ver seus pedidos" description="Seu histórico fica oculto até você entrar."
      action={<Link className="button button--primary" to={'/entrar?returnTo=' + encodeURIComponent(location.pathname)}>Entrar</Link>} />
  </Container>;
}

export function OrdersPage() {
  const { state, reorderOrder } = useClient();
  const navigate = useNavigate();
  const [pendingStore, setPendingStore] = useState<ClientOrder | null>(null);
  const [notice, setNotice] = useState('');
  if (!state.signedIn) return <OrderLogin />;
  const active = state.orders.filter((order) => !['delivered', 'cancelled', 'refused'].includes(order.status));
  const previous = state.orders.filter((order) => ['delivered', 'cancelled', 'refused'].includes(order.status));
  const reviewedOrderIds = new Set(state.reviews.map((review) => review.orderId));
  function reorder(order: ClientOrder, replace = false) {
    const result = reorderOrder(order.id, replace);
    if (result === 'requires-establishment-switch') setPendingStore(order);
    else if (result === 'added') navigate('/sacola');
    else if (result === 'unavailable') setNotice('A loja está fechada. Tente novamente quando ela abrir.');
    else if (result === 'limit') setNotice('Sua sacola pode ter até 30 itens diferentes.');
    else setNotice('Não foi possível repetir o pedido completo: algum produto ou adicional não está disponível.');
  }

  return (
    <Container className="page-shell">
      <PageTitle eyebrow="Tudo em um só lugar" title="Meus pedidos"><p>Acompanhe pedidos e reencontre seus sabores favoritos.</p></PageTitle>
      {notice && <p className="inline-alert" role="alert">{notice}</p>}
      {active.length > 0 && <section className="orders-section"><div className="section-heading"><div><span className="eyebrow">Em andamento</span><h2>Pedidos atuais</h2></div></div><div className="order-list">{active.map((order) => <OrderCard key={order.id} order={order} onReorder={reorder} hasReview={reviewedOrderIds.has(order.id)} />)}</div></section>}
      <section className="orders-section"><div className="section-heading"><div><span className="eyebrow">Sua jornada local</span><h2>Pedidos anteriores</h2></div></div>{previous.length ? <div className="order-list">{previous.map((order) => <OrderCard key={order.id} order={order} onReorder={reorder} hasReview={reviewedOrderIds.has(order.id)} />)}</div> : active.length === 0 ? <EmptyState title="Você ainda não tem pedidos" description="Seus pedidos e o acompanhamento aparecerão aqui." action={<Link to="/">Explorar estabelecimentos</Link>} /> : <p className="muted-copy">Pedidos concluídos aparecerão nesta lista.</p>}</section>
      {pendingStore && <ConfirmDialog title="Uma loja de cada vez" description={<>A sacola contém itens de outro estabelecimento. Continuar remove esses itens e monta novamente o pedido de <strong>{pendingStore.establishmentName}</strong>.</>} confirmLabel="Limpar e pedir novamente" cancelLabel="Manter minha sacola" destructive onCancel={() => setPendingStore(null)} onConfirm={() => { const order = pendingStore; setPendingStore(null); reorder(order, true); }} />}
    </Container>
  );
}

export function OrderTrackingPage() {
  const { orderId = '' } = useParams();
  const { state, cancelReceivedOrder, requestPreparationCancellation } = useClient();
  const [dialog, setDialog] = useState(false);
  const [changeError, setChangeError] = useState('');
  async function changeOrder(operation: () => Promise<boolean>) {
    setDialog(false);
    setChangeError('');
    try {
      if (!await operation()) setChangeError('O pedido não está mais nessa etapa.');
    } catch (error) {
      setChangeError(error instanceof Error ? error.message : 'Não foi possível atualizar o pedido.');
    }
  }
  if (!state.signedIn) return <OrderLogin />;
  const order = state.orders.find((item) => item.id === orderId);
  if (!order) return <Container className="page-shell"><EmptyState title="Pedido não encontrado" description="Confira sua conta e a conexão para consultar este pedido." action={<Link to="/pedidos">Ver meus pedidos</Link>} /></Container>;
  const store = findEstablishment(order.establishmentId);

  return (
    <Container className="page-shell tracking-page">
      <Link className="back-link" to="/pedidos"><Icon name="back" size={18} /> Meus pedidos</Link>
      <PageTitle eyebrow={order.establishmentName} title="Seu pedido, de pertinho"><p>Pedido {order.displayId} · {formatDate(order.createdAt)}</p></PageTitle>
      <div className="tracking-layout">
        <div className="tracking-main">
          <Card className="tracking-card"><span className="eyebrow">Status do pedido</span><h2 className="tracking-current">{getStatusLabel(order.status)}</h2><p className="tracking-updated">Atualizado em {formatDate(order.statusUpdatedAt)}</p>{store && order.status !== 'delivered' && order.status !== 'cancelled' && order.status !== 'refused' && <div className="eta-notice eta-notice--compact"><Icon name="clock" /><div><span className="eyebrow">Previsão demonstrativa</span><strong>{store.deliveryMin}–{store.deliveryMax} min</strong></div></div>}<StatusTimeline order={order} /><OrderHistory order={order} /><p className="demo-disclaimer">O andamento é atualizado periodicamente.</p></Card>
          {changeError && <p role="alert">{changeError}</p>}
          {order.status === 'received' && <Card className="cancel-box"><h2>Precisa cancelar?</h2><p>Enquanto recebido, você pode cancelar o pedido.</p><Button variant="quiet" onClick={() => setDialog(true)}>Cancelar pedido</Button></Card>}
          {order.status === 'preparing' && <Card className="cancel-box"><h2>Solicitação de cancelamento</h2>{order.events.at(-1)?.eventType === 'cancellation_rejected' &&
            <p role="status">A loja recusou o cancelamento. Seu pedido continua em preparação.</p>}
          {order.cancellationRequestAt ? <p role="status">Solicitação registrada e aguardando avaliação do estabelecimento. O resultado não é automático.</p> : <><p>O estabelecimento avaliará a solicitação. O pedido não será cancelado automaticamente.</p><Button variant="secondary" onClick={() => void changeOrder(() => requestPreparationCancellation(order.id))}>Solicitar avaliação</Button></>}</Card>}
          {order.status === 'out_for_delivery' && <p className="cancel-guidance">O pedido saiu para entrega. Para negociar um cancelamento, fale diretamente com o estabelecimento.</p>}
          {order.status === 'delivered' && <Link className="button button--secondary review-cta" to={'/avaliar/' + order.id}>Avaliar pedido <Icon name="star" /></Link>}
        </div>
        <aside className="tracking-aside"><Card className="order-summary-card"><span className="eyebrow">Seu pedido</span><h2>{order.establishmentName}</h2><p className="order-summary-card__id">{order.displayId}</p><div className="order-summary-card__items">{order.items.map((item) => <div className="checkout-line" key={item.id}><span>{item.quantity} × {item.name}</span><strong>{formatBRL((item.unitPriceCents + item.addOns.reduce((sum, addon) => sum + addon.priceCents, 0)) * item.quantity)}</strong></div>)}</div><div className="summary-row"><span>Entrega</span><strong>{formatBRL(order.deliveryFeeCents)}</strong></div><div className="summary-row summary-total"><span>Total</span><strong>{formatBRL(order.totalCents)}</strong></div><span className="eyebrow order-summary-card__address-label">Entregar em</span><p>{order.address.street}, {order.address.number} · {order.address.district}, {order.address.city}</p><div className="payment-note-small">{order.paymentAgreement === 'agree_with_establishment' ? 'Pagamento a combinar com o estabelecimento.' : 'Pagamento no ato da entrega.'}</div></Card></aside>
      </div>
      {dialog && <ConfirmDialog title="Cancelar pedido?" description="O pedido recebido será marcado como cancelado se ainda não tiver entrado em preparo." confirmLabel="Confirmar cancelamento" cancelLabel="Manter pedido" destructive onCancel={() => setDialog(false)} onConfirm={() => void changeOrder(() => cancelReceivedOrder(order.id))} />}
    </Container>
  );
}

export function ReviewPage() {
  const { orderId = '' } = useParams();
  const { state, addReview } = useClient();
  const order = state.orders.find((item) => item.id === orderId);
  const existing = state.reviews.find((review) => review.orderId === orderId);
  const [stars, setStars] = useState(existing?.stars ?? 0);
  const [comment, setComment] = useState(existing?.comment ?? '');
  const [saved, setSaved] = useState(false);
  if (!order) return <Container className="page-shell"><EmptyState title="Pedido não encontrado" description="Não foi possível associar a avaliação a este pedido local." action={<Link to="/pedidos">Voltar aos pedidos</Link>} /></Container>;

  function submit(event: FormEvent) { event.preventDefault(); if (stars > 0 && order) setSaved(addReview(order.id, stars, comment)); }

  return <Container className="page-shell narrow-page"><Link className="back-link" to={'/pedidos/' + order.id}><Icon name="back" /> Voltar ao pedido</Link><PageTitle eyebrow="Sua opinião" title="Como foi seu pedido?"><p>Esta avaliação fica neste navegador, apenas para demonstração.</p></PageTitle><Card className="review-order-card"><h2>{order.establishmentName}</h2><p>Pedido {order.displayId} · {order.items.map((item) => item.name).join(', ')}</p></Card><form className="review-form" onSubmit={submit}><fieldset className="star-rating"><legend>Toque nas estrelas para avaliar</legend>{[1, 2, 3, 4, 5].map((star) => <button type="button" className={star <= stars ? 'is-active' : ''} key={star} onClick={() => setStars(star)} aria-label={star + ' de 5 estrelas'} aria-pressed={star === stars}><Icon name="star" size={26} /></button>)}</fieldset><label className="field"><span className="field__label">Quer contar mais? <small>(opcional)</small></span><textarea className="input textarea" value={comment} onChange={(event) => setComment(event.target.value)} maxLength={500} placeholder="Escreva um comentário demonstrativo" /></label>{saved && <p className="inline-success" role="status">Avaliação salva localmente. Ela não foi publicada nem enviada.</p>}<Button type="submit" disabled={stars === 0}>{existing ? 'Salvar avaliação demonstrativa' : 'Enviar avaliação demonstrativa'}</Button><p className="demo-disclaimer">Elegibilidade, publicação e moderação dependem de decisão da equipe.</p></form></Container>;
}

