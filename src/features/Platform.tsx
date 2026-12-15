import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import logo from '../assets/brand/logo.svg';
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
  return <form className="form-stack platform-form" onSubmit={save}>
    {children}
    {error && <p role="alert" className="inline-alert">{error}</p>}
    {message && <p role="status" className="inline-success">{message}</p>}
    <Button variant={label === 'Sair' ? 'text' : 'primary'} type="submit" disabled={busy}>{busy ? 'Aguarde…' : label}</Button>
  </form>;
}

export function write(path: string, data: object, method = 'POST') {
  return apiRequest(path, { method, body: JSON.stringify(data) });
}

export function Platform({ applicant = false }: { applicant?: boolean }) {
  const [user, setUser] = useState<ApiUser | null>();
  const [error, setError] = useState('');
  useEffect(() => {
    apiRequest<{user: ApiUser | null}>('/auth/me').then(r => setUser(r.user)).catch(e => setError(e.message));
  }, []);
  const admin = user?.role === 'platform_admin';
  return <Container className="page-shell narrow-page platform-page">
    <header><Link className="merchant-wordmark" to="/">
      <img src={logo} alt="Pertô" /><span>{applicant ? 'Estabelecimento' : 'Administração'}</span>
    </Link></header>
    <h1>{applicant ? 'Cadastro do estabelecimento' : 'Administração'}</h1>
    {error ? <p role="alert">{error}</p> : user === undefined ? <p role="status">Carregando…</p> :
      !(applicant ? user?.role === 'applicant' || user?.role === 'merchant' : admin) ?
      <div className="form-stack"><Card><h2>{applicant ? 'Acompanhar solicitação' : 'Acesso restrito'}</h2><ActionForm label="Entrar" submit={async data => {
        await write('/auth/login', { ...data, access: applicant ? 'store' : 'platform_admin' });
        location.reload();
      }}>
        <Input label="E-mail" name="email" type="email" required />
        <Input label="Senha" name="password" type="password" autoComplete="current-password" required />
      </ActionForm><Link to="/recuperar-senha">Esqueci minha senha</Link></Card>
      {applicant && <ShopForm />}</div> :
      <div className="form-stack">
        <p>{user?.name} · {applicant ? 'Estabelecimento' : user?.principal ? 'Administrador principal' : 'Administrador'}</p>
        <ActionForm label="Sair" submit={async () => { await write('/auth/logout', {}); location.reload(); }}>{null}</ActionForm>
        {user?.role === 'merchant' && <Link to="/lojista">Cadastro aprovado · Abrir painel da loja</Link>}
        {!admin && <Inbox />}
        <Applications admin={admin} />
        {user?.principal && <Card><h2>Novo administrador</h2>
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

const labels = {
  store: 'Estabelecimento', name: 'Responsável', document: 'CPF ou CNPJ', email: 'E-mail',
  phone: 'Telefone com DDD', street: 'Rua', number: 'Número', extra: 'Complemento (opcional)',
  district: 'Bairro', city: 'Cidade', state: 'UF', zip: 'CEP',
};
const statuses = { pending: 'Pendente', approved: 'Aprovada', rejected: 'Rejeitada' };
type Application = Record<keyof typeof labels, string> & {
  applicant: string; revision: number; status: keyof typeof statuses; submitted: string;
  history: { revision: number; status: keyof typeof statuses; reason: string; decided: string; reviewer?: string; reviewerId?: string }[];
};

const states = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

function ShopForm({ item }: { item?: Application }) {
  return <Card><h2>{item ? 'Atualizar cadastro' : 'Nova solicitação'}</h2>
    <ActionForm label={!item ? 'Solicitar cadastro' : item.status === 'pending' ? 'Salvar alterações' : 'Corrigir e reenviar'}
      submit={async data => {
        if (item) {
          await write('/applications', { ...data, revision: item.revision }, 'PATCH');
          location.reload();
        } else {
          await write('/applications', data);
          return 'Solicitação recebida. Entre acima para acompanhar.';
        }
      }}>
      {Object.entries(labels).map(([key, label]) => key === 'state' ?
        <label key={key} className="field"><span className="field__label">UF</span>
          <select name="state" className="input" defaultValue={item?.state?.toUpperCase() ?? ''} required>
            <option value="">Selecione a UF</option>
            {states.map(uf => <option key={uf}>{uf}</option>)}
          </select>
        </label> :
        <Input key={key} name={key} label={label}
        mask={key === 'phone' || key === 'document' || key === 'zip' ? key : undefined}
        defaultValue={item?.[key as keyof typeof labels]} type={key === 'email' ? 'email' : 'text'}
        maxLength={100} required={key !== 'extra'} />)}
      {!item && <Input label="Senha (mínimo 8 caracteres)" name="password" type="password" minLength={8} required autoComplete="new-password" />}
      <p>Usamos os dados para analisar o cadastro. O e-mail também serve para entrar e recuperar a senha.</p>
    </ActionForm>
  </Card>;
}

function Applications({ admin }: { admin: boolean }) {
  const [items, setItems] = useState<Application[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    apiRequest<Application[]>(admin ? '/admin/applications' : '/applications').then(setItems).catch(e => setError(e.message));
  }, [admin]);
  if (error) return <p role="alert">{error}</p>;
  if (!items) return <p role="status">Carregando solicitações…</p>;
  return <section className="form-stack" style={{ overflowWrap: 'anywhere' }}>
    <h2>Solicitações</h2>
    {admin && <p>{items.filter(item => item.status === 'pending').length} aguardando análise</p>}
    {!items.length && <p>Nenhuma solicitação registrada.</p>}
    {items.map(item => <div className="form-stack" key={item.applicant}>
      <Card>
        <span className="eyebrow">{statuses[item.status]}</span>
        <h3>{item.store}</h3>
        <p>Enviada em {new Date(item.submitted).toLocaleString('pt-BR')}</p>
        {admin && <details><summary>Conferir dados do cadastro</summary>
          {Object.entries(labels).map(([key, label]) => <p key={key}><strong>{label}</strong> {item[key as keyof typeof labels]}</p>)}
        </details>}
        {item.history.length > 0 && <h3>Histórico de decisões</h3>}
        {item.history.map(h => <p key={h.revision}>
          <strong>{statuses[h.status]}</strong> · {new Date(h.decided).toLocaleString('pt-BR')} {h.reason}
          {h.reviewer && <small> · {h.reviewer}</small>}
        </p>)}
        {admin && item.status === 'pending' && <ActionForm label="Registrar decisão" submit={async data => {
          if (data.status === 'rejected' && !String(data.reason).trim()) throw new Error('Explique o motivo da rejeição.');
          await write('/admin/applications', { ...data, applicant: item.applicant, revision: item.revision });
          location.reload();
        }}>
          <label>Decisão<select name="status" className="input" required defaultValue="">
            <option value="">Selecione</option><option value="approved">Aprovar</option><option value="rejected">Rejeitar</option>
          </select></label>
          <Input name="reason" label="Motivo da rejeição (obrigatório ao rejeitar)" maxLength={500} />
        </ActionForm>}
      </Card>
      {!admin && item.status !== 'approved' && <ShopForm item={item} />}
    </div>)}
  </section>;
}

function Inbox() {
  type Notice = { decision: number; content: string; created: string; read_at: string | null };
  const [messages, setMessages] = useState<Notice[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    apiRequest<Notice[]>('/notifications').then(setMessages).catch(e => setError(e.message));
  }, []);
  return <Card><h2>Notificações</h2>
    {error && <p role="alert">{error}</p>}
    {!error && !messages && <p role="status">Carregando avisos…</p>}
    {messages?.length === 0 && <p>As decisões sobre seu cadastro aparecerão aqui.</p>}
    {messages?.map(m => <article key={m.decision} style={{ overflowWrap: 'anywhere' }}>
      <small>{new Date(m.created).toLocaleString('pt-BR')} · {m.read_at ? 'Lida' : 'Nova'}</small>
      <p>{m.content}</p>
      {!m.read_at && <ActionForm label="Marcar como lida" submit={async () => {
        await write('/notifications', { decision: m.decision }, 'PATCH');
        setMessages(old => old?.map(n => n === m ? { ...n, read_at: new Date().toISOString() } : n));
      }}>{null}</ActionForm>}
    </article>)}
  </Card>;
}
