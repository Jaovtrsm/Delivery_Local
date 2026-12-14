import { createHmac, randomBytes } from 'node:crypto';
import { loginLimit, loginWindow } from '../config.mjs';
import { fail } from '../http.mjs';

// Contadores efêmeros, sem guardar e-mail ou endereço de rede em claro.
export function limiter(limit = loginLimit, windowMs = loginWindow, clock = Date.now) {
  const pepper = randomBytes(32);
  const counters = new Map();
  const key = s => createHmac('sha256', pepper).update(s).digest('hex');
  return (email, peer, res) => {
    const now = clock();
    for (const [id, entry] of counters) {
      if (entry.until > now) break;
      counters.delete(id);
    }
    const account = key('account:' + email);
    const source = key('source:' + peer);
    for (const [id, max] of [[account, limit], [source, limit * 10]]) {
      const count = counters.get(id);
      if (count && count.n >= max) {
        res.setHeader('Retry-After', String(Math.ceil((count.until - now) / 1000)));
        fail(429, 'Muitas tentativas. Tente novamente mais tarde.');
      }
    }
    for (const id of [account, source]) {
      if (!counters.has(id)) counters.set(id, { n: 0, until: now + windowMs });
      counters.get(id).n++;
    }
    return () => counters.delete(account);
  };
}
