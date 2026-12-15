import type { ClientOrder, ClientProfile, Establishment } from '../features/client/types';

let currentUser = '';
let generation = 0;
export function bindSession(id = '') {
  currentUser = id;
  generation++;
}

export const sessionChannel = 'BroadcastChannel' in window ? new BroadcastChannel('perto-session') : null;
function notifyTabs() {
  sessionChannel?.postMessage('changed');
}

export function exitSession() {
  bindSession();
  window.dispatchEvent(new Event('perto-expired'));
}

export async function apiRequest<T>(route: string, init: RequestInit = {}): Promise<T> {
  const start = generation;
  const response = await fetch('/api' + route, {
    ...init, credentials: 'same-origin', cache: 'no-store', signal: init.signal ?? AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json', 'X-Perto-Request': '1',
      ...(currentUser ? { 'X-Perto-User': currentUser } : {}), ...init.headers },
  });
  if (start !== generation) throw new Error('A sessão mudou.');
  if (response.status === 401 && route !== '/auth/login') exitSession();
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Resposta inesperada da API.');
  const data = await response.json();
  if (start !== generation) throw new Error('A sessão mudou.');
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a solicitação.');
  if (['/auth/register','/auth/login','/auth/logout'].includes(route)) {
    bindSession(data.user?.id);
    notifyTabs();
  }
  return data as T;
}

export type ApiUser = ClientProfile & { id: string; principal: boolean; role: 'customer' | 'merchant' | 'applicant' | 'platform_admin'; establishmentId: string | null };
export type ApiEstablishment = Omit<Establishment, 'open' | 'products'> & { open?: boolean; isOpen?: boolean; products: Establishment['products'] };
export type ApiOrder = ClientOrder & { customerName?: string; simulation?: boolean };

export function mapApiEstablishment(s: ApiEstablishment): Establishment {
  return {
    ...s,
    open: s.isOpen ?? s.open ?? false,
    products: s.products.map((p) => ({ ...p, addOns: p.addOns ?? [] })),
  };
}
