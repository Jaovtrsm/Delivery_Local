import type { ClientOrder, OrderStatus } from '../features/client/types';

export const DEMO_STATUS_INTERVAL_MS = 20_000;

const nextStatus: Partial<Record<OrderStatus, OrderStatus>> = {
  received: 'preparing',
  preparing: 'out_for_delivery',
  out_for_delivery: 'delivered',
};

export function createMockOrder(input: Omit<ClientOrder, 'id' | 'displayId' | 'status' | 'createdAt' | 'statusUpdatedAt' | 'events' | 'simulation'>): ClientOrder {
  const now = new Date().toISOString();
  const suffix = Date.now().toString().slice(-7);
  return {
    ...input,
    id: `order-${suffix}`,
    displayId: `PT-${suffix}`,
    status: 'received',
    createdAt: now,
    statusUpdatedAt: now,
    events: [{ status: 'received', occurredAt: now, responsible: 'Estabelecimento · demonstração' }],
    simulation: true,
  };
}

export function advanceMockOrder(order: ClientOrder, now = Date.now()): ClientOrder {
  if (!order.simulation || order.cancellationRequestAt) return order;
  const status = nextStatus[order.status];
  if (!status) return order;
  if (now - new Date(order.statusUpdatedAt).getTime() < DEMO_STATUS_INTERVAL_MS) return order;

  const occurredAt = new Date(now).toISOString();
  return {
    ...order,
    status,
    statusUpdatedAt: occurredAt,
    events: [...order.events, { status, occurredAt, responsible: 'Estabelecimento · demonstração' }],
  };
}
