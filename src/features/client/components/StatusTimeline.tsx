import type { ClientOrder, OrderStatus } from '../types';
import { formatDate } from '../formatters';

const normalStatuses: OrderStatus[] = ['received', 'preparing', 'out_for_delivery', 'delivered'];
const labels: Record<OrderStatus, string> = {
  received: 'Recebido',
  preparing: 'Em preparação',
  out_for_delivery: 'Saiu para entrega',
  delivered: 'Entregue',
  cancelled: 'Cancelado',
  refused: 'Recusado pela loja',
};

export function getStatusLabel(status: OrderStatus) {
  return labels[status];
}

export function StatusTimeline({ order }: { order: ClientOrder }) {
  if (order.status === 'refused') {
    return <div className="status-cancelled" role="status">
      <strong>O estabelecimento recusou este pedido antes do preparo.</strong>
    </div>;
  }
  if (order.status === 'cancelled') {
    return (
      <div className="status-cancelled" role="status">
        <span className="status-cancelled__icon" aria-hidden="true">×</span>
        <div>
          <strong>Pedido cancelado</strong>
          <p>{order.events.at(-1)?.note || 'O pedido foi encerrado.'}</p>
        </div>
      </div>
    );
  }

  const currentIndex = normalStatuses.indexOf(order.status);
  return (
    <ol className="status-timeline" aria-label="Etapas do pedido">
      {normalStatuses.map((status, index) => {
        const event = order.events.find((item) => item.status === status);
        const complete = index < currentIndex;
        const current = index === currentIndex;
        return (
          <li className={`status-step ${complete ? 'is-complete' : ''} ${current ? 'is-current' : ''}`} key={status} aria-current={current ? 'step' : undefined}>
            <span className="status-timeline__dot" aria-hidden="true">{complete ? '✓' : index + 1}</span>
            <div className="status-timeline__copy">
              <strong>{labels[status]}</strong>
              <span>{event ? formatDate(event.occurredAt) : 'Aguardando próxima etapa'}</span>
              {event?.note && <small>{event.note}</small>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function OrderHistory({ order }: { order: ClientOrder }) {
  return <details className="merchant-history">
    <summary>Histórico do pedido</summary>
    <ol>{order.events.map((event, index) => <li key={index}>
      <strong>{event.previousStatus && event.previousStatus !== event.status &&
        getStatusLabel(event.previousStatus) + ' → '}{getStatusLabel(event.status) || event.status}</strong>
      <p>{formatDate(event.occurredAt)} · {event.responsible || 'Responsável não registrado'}</p>
      {event.note && <p>{event.note}</p>}
    </li>)}</ol>
  </details>;
}
