import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Container } from '../components/ui/Container';
import { apiRequest, type ApiUser } from '../services/api';

export function ActionForm({ children, submit, label }: {
  children: ReactNode; label: string; submit: (data: Record<string, FormDataEntryValue>) => Promise<string | void>
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await submit(Object.fromEntries(new FormData(form)));
      if (result) { form.reset(); setMessage(result); }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Tente novamente.');
    } finally { setBusy(false); }
  }
  return <form className="form-stack" onSubmit={save}>
    {children}
    {error && <p role="alert" className="inline-alert">{error}</p>}
    {message && <p role="status" className="inline-success">{message}</p>}
    <Button type="submit" disabled={busy}>{busy ? 'Aguarde…' : label}</Button>
  </form>;
}

export function write(path: string, data: object, method = 'POST') {
  return apiRequest(path, { method, body: JSON.stringify(data) });
}

export function Platform() {
  const [user, setUser] = useState<ApiUser | null>();
  const [error, setError] = useState('');
  useEffect(() => {
    apiRequest<{user: ApiUser | null}>('/auth/me').then(r => setUser(r.user)).catch(e => setError(e.message));
  }, []);
  const admin = user?.role === 'platform_admin';
  return <Container className="page-shell narrow-page">
    <Link className="back-link" to="/">Pertô · Início</Link>
    <h1>Administração</h1>
    {error ? <p role="alert">{error}</p> : user === undefined ? <p>Carregando…</p> :
      !admin ? <Card><ActionForm label="Entrar" submit={async data => {
        await write('/auth/login', { ...data, access: 'platform_admin' });
        location.reload();
      }}>
        <Input label="E-mail" name="email" type="email" required />
        <Input label="Senha" name="password" type="password" required />
      </ActionForm><Link to="/recuperar-senha">Esqueci minha senha</Link></Card> :
      <div className="form-stack">
        <p>{user.name} · {user.principal ? 'Administrador principal' : 'Administrador'}</p>
        <ActionForm label="Sair" submit={async () => { await write('/auth/logout', {}); location.reload(); }}>{null}</ActionForm>
        {user.principal && <Card><h2>Novo administrador</h2>
          <ActionForm label="Criar administrador" submit={async data => {
            await write('/admin/accounts', data);
            return 'Administrador criado.';
          }}>
            <Input label="Nome" name="name" required maxLength={100} />
            <Input label="E-mail" name="email" type="email" required />
            <Input label="Senha" name="password" type="password" minLength={8} autoComplete="new-password" required />
          </ActionForm>
        </Card>}
      </div>}
  </Container>;
}
