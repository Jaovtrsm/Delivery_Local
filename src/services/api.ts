import type { ClientOrder, ClientProfile, Establishment } from '../features/client/types';

export async function apiRequest<T>(route: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch('/api' + route, {
    ...init,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...init.headers },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a solicitação.');
  return data as T;
}

export type ApiUser = ClientProfile & { id: string; role: 'customer' | 'merchant' | 'platform_admin'; establishmentId: string | null };
export type ApiEstablishment = Omit<Establishment, 'open' | 'products'> & { open?: boolean; isOpen?: boolean; products: Establishment['products'] };
export type ApiOrder = ClientOrder & { customerName?: string; simulation?: boolean };

export function mapApiEstablishment(s: ApiEstablishment): Establishment {
  return {
    ...s,
    open: s.isOpen ?? s.open ?? true,
    products: s.products.map((p) => ({ ...p, addOns: p.addOns ?? [] })),
  };
}
