import logo from '../../assets/brand/logo.svg';
import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, NavLink, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { OrderHistory } from '../client/components/StatusTimeline';
import { ConfirmDialog } from '../client/components/ConfirmDialog';
import { Card } from '../../components/ui/Card';
import { Container } from '../../components/ui/Container';
import { Input } from '../../components/ui/Input';
import { EmptyState } from '../../components/ui/EmptyState';
import { apiRequest, type ApiUser } from '../../services/api';
import type { ClientOrder, Establishment, Product } from '../client/types';
import { formatBRL, formatDate } from '../client/formatters';

type MerchantStore = Establishment & { isOpen?: boolean };
type Session = { user: ApiUser | null; loading: boolean; refresh: () => Promise<ApiUser | null> };
const SessionContext = createContext<Session | null>(null);
function useMerchant() { const c=useContext(SessionContext); if(!c)throw new Error('Painel do lojista sem contexto.'); return c; }

function SessionProvider({children}:{children:ReactNode}) {
  const [user,setUser]=useState<ApiUser|null>(null),[loading,setLoading]=useState(true);
  const [failed,setFailed]=useState(false);
  async function refresh(){setFailed(false);try{const r=await apiRequest<{user:ApiUser|null}>('/auth/me');setUser(r.user);return r.user;}catch{setFailed(true);setUser(null);return null;}finally{setLoading(false);}}
  useEffect(()=>{void refresh();},[]);
  if(failed) return <p role="alert">Falha ao consultar a sessão. <button onClick={()=>void refresh()}>Tentar novamente</button></p>;
  return <SessionContext.Provider value={{user,loading,refresh}}>{children}</SessionContext.Provider>;
}

export function MerchantEntry(){return <SessionProvider><Routes><Route path="entrar" element={<MerchantLoginRoute/>}/><Route element={<RequireMerchant/>}><Route element={<MerchantLayout/>}><Route index element={<MerchantDashboard/>}/><Route path="pedidos" element={<MerchantOrders/>}/><Route path="produtos" element={<MerchantProducts/>}/><Route path="configuracoes" element={<MerchantSettings/>}/></Route></Route><Route path="*" element={<Navigate to="/lojista" replace/>}/></Routes></SessionProvider>}
function MerchantLoginRoute(){const{user,loading}=useMerchant();if(loading)return <Container className="merchant-shell"><p>Carregando acesso…</p></Container>;return user?.role==='merchant'?<Navigate to="/lojista" replace/>:<MerchantLogin/>;}
function RequireMerchant(){const{user,loading}=useMerchant();if(loading)return <Container className="merchant-shell"><p>Carregando acesso…</p></Container>;return user?.role==='merchant'?<Outlet/>:<Navigate to="/lojista/entrar" replace/>;}

function MerchantLogin(){const[email,setEmail]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function submit(e:FormEvent){e.preventDefault();setError('');setBusy(true);try{await apiRequest('/auth/login',{method:'POST',body:JSON.stringify({email,password,access:'merchant'})});window.location.replace('/lojista');}catch(err){setError(err instanceof Error?err.message:'Não foi possível entrar.');}finally{setBusy(false);}}
  return <Container className="merchant-shell merchant-login"><Card className="merchant-login-card"><Link className="merchant-wordmark" to="/"><img src={logo} alt="Pertô" /><span>Área do lojista</span></Link><span className="eyebrow">ACESSO RESTRITO</span><h1>Entre no painel da sua loja.</h1><p>Pedidos e produtos ficam disponíveis somente para o estabelecimento vinculado à conta.</p><form onSubmit={submit} className="merchant-form"><Input label="E-mail" type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="username"/><Input label="Senha" type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/>{error&&<p className="inline-alert" role="alert">{error}</p>}<Button type="submit" disabled={busy}>{busy?'Entrando…':'Entrar'}</Button></form>
    <nav className="auth-links" aria-label="Outras opções de acesso">
      <Link className="button button--secondary" to="/estabelecimento">Cadastrar ou acompanhar estabelecimento</Link>
      <Link to="/recuperar-senha">Esqueci minha senha</Link>
      <Link to="/">Voltar ao catálogo</Link>
    </nav></Card></Container>
}

function MerchantLayout(){const {user}=useMerchant();const nav=useNavigate();async function signOut(){try {await apiRequest('/auth/logout',{method:'POST'});nav('/lojista/entrar');window.location.reload();} catch {window.alert('Não foi possível encerrar a sessão. Tente novamente.');}}
  return <div className="merchant-app"><header className="merchant-header"><Container className="merchant-header__inner"><Link className="merchant-wordmark" to="/lojista"><img src={logo} alt="Pertô" /><span>Painel do lojista</span></Link><div className="merchant-account"><span>{user?.name}</span><Button variant="text" onClick={signOut}>Sair</Button></div></Container></header><Container className="merchant-shell"><div className="merchant-layout"><nav className="merchant-nav" aria-label="Painel do lojista"><NavLink to="/lojista" end>Visão geral</NavLink><NavLink to="/lojista/pedidos">Pedidos</NavLink><NavLink to="/lojista/produtos">Produtos</NavLink><NavLink to="/lojista/configuracoes">Configurações</NavLink></nav><main className="merchant-main"><Outlet/></main></div></Container></div>
}

export function MerchantDashboard(){const{user}=useMerchant();const[orders,setOrders]=useState<ClientOrder[]>([]),[store,setStore]=useState<MerchantStore|null>(null),[error,setError]=useState('');useEffect(()=>{Promise.all([apiRequest<ClientOrder[]>('/orders'),apiRequest<MerchantStore>('/merchant/profile')]).then(([o,s])=>{setOrders(o);setStore(s)}).catch(e=>setError(e.message));},[]);if (!store) return error ? <p role="alert">{error} <Button variant="secondary" onClick={()=>location.reload()}>Tentar novamente</Button></p> : <p role="status">Carregando painel…</p>;
  const active=orders.filter(o=>!['delivered','cancelled','refused'].includes(o.status));return <><div className="merchant-page-title"><span className="eyebrow">BEM-VINDO, {user?.name.toLocaleUpperCase('pt-BR')}</span><h1>{store?.name||'Sua loja'}</h1><p>Resumo dos pedidos e produtos do seu estabelecimento.</p></div>{error&&<p className="inline-alert">{error}</p>}<div className="merchant-stat-grid"><Card><span>Pedidos em andamento</span><strong>{active.length}</strong></Card><Card><span>Aguardando preparo</span><strong>{orders.filter(o=>o.status==='received').length}</strong></Card><Card><span>Concluídos hoje</span><strong>{orders.filter(o=>o.status==='delivered'&&new Date(o.statusUpdatedAt).toDateString()===new Date().toDateString()).length}</strong></Card></div><section className="merchant-section-heading"><div><span className="eyebrow">ATENÇÃO DA LOJA</span><h2>Pedidos recentes</h2></div><Link to="/lojista/pedidos">Ver todos</Link></section><OrderList orders={orders.slice(0,5)} onChanged={setOrders}/>{store&&!orders.length&&!error&&<EmptyState title="Ainda não chegaram pedidos" description="Quando um cliente fizer um pedido, ele aparecerá neste painel."/>}</>}

const statusName:Record<string,string>={received:'Recebido',preparing:'Em preparo',out_for_delivery:'Saiu para entrega',delivered:'Entregue',refused:'Recusado pela loja',cancelled:'Cancelado'};
const nextStatus:Record<string,string>={received:'preparing',preparing:'out_for_delivery',out_for_delivery:'delivered'};
function OrderList({ orders, onChanged }: { orders: ClientOrder[]; onChanged: (v: ClientOrder[]) => void }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [refusing, setRefusing] = useState<ClientOrder | null>(null);

  async function advance(order: ClientOrder, status: string) {
    setBusy(order.id);
    setRefusing(null);
    setError('');
    setSuccess('');
    const decision = status === 'accept' || status === 'reject';
    const refuse = status === 'refused';
    const action = decision ? 'cancellation-decision' : refuse ? 'refuse' : 'status';
    try {
      await apiRequest('/orders/' + order.id + '/' + action, {
        method: 'PATCH',
        body: JSON.stringify(decision ? { requestId: order.cancellationRequestId, decision: status }
          : refuse ? {} : { status }),
      });
      setSuccess('Pedido ' + order.displayId + ' atualizado.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível atualizar o pedido.');
    }
    try {
      onChanged(await apiRequest<ClientOrder[]>('/orders'));
    } catch {
      setError('Não foi possível consultar o resultado. Atualize a lista antes de tentar novamente.');
    } finally {
      setBusy('');
    }
  }

  return <div className="merchant-order-list">
    {refusing && <ConfirmDialog title="Recusar pedido?"
      description={'O pedido ' + refusing.displayId + ' será encerrado e o cliente verá a recusa.'}
      confirmLabel="Recusar pedido" cancelLabel="Voltar" destructive
      onConfirm={() => void advance(refusing, 'refused')} onCancel={() => setRefusing(null)} />}
    {success && <p className="inline-success" role="status">{success}</p>}
    {error && <p className="inline-alert" role="alert">{error}</p>}
    {orders.map(o=><Card className="merchant-order-card" key={o.id}><div className="merchant-order-card__top"><div><span className="eyebrow">{o.displayId} · {formatDate(o.createdAt)}</span><h3>{o.customerName||'Cliente'}</h3></div><span className={'merchant-status merchant-status--'+o.status}>{statusName[o.status]}</span></div><div className="merchant-order-details"><div><strong>Itens</strong>{o.items.map(i=><p key={i.id}>{i.quantity} × {i.name} {i.addOns.map(a => ' + ' + a.name)} {i.note && ' · ' + i.note}</p>)}</div><div><strong>Entrega</strong><p>{o.address.street}, {o.address.number} · {o.address.district}, {o.address.city} {o.address.complement} {o.address.postalCode}</p><strong>Pagamento</strong><p>{o.paymentAgreement==='agree_with_establishment'?'A combinar com o estabelecimento':'No ato da entrega'}</p></div><div><strong>Total</strong><p>{formatBRL(o.totalCents)}</p></div></div><OrderHistory order={o} />
    {o.status === 'preparing' && o.cancellationRequestId && <section className="cancel-box">
      <h3>Cancelamento solicitado</h3>
      <p>Aceitar encerra o pedido. Recusar mantém o preparo. Se sair para entrega, a negociação passa a ser direta.</p>
      <Button disabled={!!busy} onClick={() => void advance(o, 'accept')}>Aceitar cancelamento</Button>
      <Button variant="secondary" disabled={!!busy} onClick={() => void advance(o, 'reject')}>Recusar cancelamento</Button>
    </section>}
    {nextStatus[o.status] && <Button onClick={() => void advance(o, nextStatus[o.status])} disabled={!!busy}>
      {busy === o.id ? 'Salvando…' : 'Avançar para ' + statusName[nextStatus[o.status]]}
    </Button>}
    {o.status === 'received' && <Button variant="quiet" disabled={!!busy} onClick={() => setRefusing(o)}>
      Recusar pedido
    </Button>}
  </Card>)}</div>;
}

export function MerchantOrders(){const[orders,setOrders]=useState<ClientOrder[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState('');useEffect(()=>{apiRequest<ClientOrder[]>('/orders').then(setOrders).catch(e=>setError(e.message)).finally(()=>setLoading(false));},[]);const[filter,setFilter]=useState('all');const filtered=filter==='all'?orders:orders.filter(o=>o.status===filter);return <><div className="merchant-page-title"><span className="eyebrow">OPERAÇÃO</span><h1>Pedidos</h1><p>Consulte seus pedidos e atualize o andamento para manter o cliente informado.</p></div><div className="merchant-filters"><label>Filtrar por etapa<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todos</option>{Object.entries(statusName).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><button onClick={()=>{setError('');setLoading(true);apiRequest<ClientOrder[]>('/orders').then(setOrders).catch(e=>setError(e.message)).finally(()=>setLoading(false));}}>Atualizar lista</button></div>{error&&<p className="inline-alert">{error}</p>}{loading?<p role="status">Carregando pedidos…</p>:error && !filtered.length?null:filtered.length?<OrderList orders={filtered} onChanged={setOrders}/>:<EmptyState title="Nenhum pedido nesta etapa" description="Os pedidos que chegarem à sua loja serão listados aqui."/>}</>}

type ProductDraft={name:string;description:string;category:string;price:string;available:boolean};const blankProduct:ProductDraft={name:'',description:'',category:'Pratos da casa',price:'',available:true};
export function MerchantProducts(){const[products,setProducts]=useState<Product[]>([]),[draft,setDraft]=useState<ProductDraft>(blankProduct),[editing,setEditing]=useState<string|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(false);async function load(){setLoading(true);try{setProducts(await apiRequest<Product[]>('/merchant/products'));setError('')}catch(e){setError(e instanceof Error?e.message:'Não foi possível carregar os produtos.')}finally{setLoading(false)}}useEffect(()=>{void load()},[]);function startEdit(p:Product){setEditing(p.id);setDraft({name:p.name,description:p.description,category:p.category,price:(p.priceCents/100).toFixed(2).replace('.',','),available:p.available});window.scrollTo({top:0,behavior:'smooth'});}async function save(e:FormEvent){e.preventDefault();setBusy(true);setError('');const cents=Math.round(Number(draft.price.replace(',','.'))*100);try{const body={name:draft.name,description:draft.description,category:draft.category,priceCents:cents,available:draft.available};if(editing)await apiRequest('/merchant/products/'+editing,{method:'PATCH',body:JSON.stringify(body)});else await apiRequest('/merchant/products',{method:'POST',body:JSON.stringify({...body,artwork:'regional'})});setDraft(blankProduct);setEditing(null);await load();}catch(err){setError(err instanceof Error?err.message:'Não foi possível salvar o produto.')}finally{setBusy(false)}}
  const [removing, setRemoving] = useState<Product | null>(null);
  async function remove(product: Product) {
    setRemoving(null);
    setBusy(true);
    try {
      await apiRequest('/merchant/products/' + product.id, { method: 'DELETE' });
      if (editing === product.id) { setEditing(null); setDraft(blankProduct); }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível remover o produto.');
    } finally { setBusy(false); }
  }
  return <>
    {removing && <ConfirmDialog title="Remover produto?" destructive
      description={<>O produto <strong>{removing.name}</strong> será arquivado e deixará o cardápio. Os pedidos anteriores serão preservados.</>}
      cancelLabel="Manter produto" confirmLabel="Remover do cardápio"
      onCancel={() => setRemoving(null)} onConfirm={() => void remove(removing)} />}
    <div className="merchant-page-title"><span className="eyebrow">CARDÁPIO</span><h1>Produtos</h1><p>Cadastre, edite, pause ou remova itens do seu catálogo.</p></div><Card className="merchant-product-editor"><h2>{editing?'Editar produto':'Adicionar produto'}</h2><form className="merchant-form merchant-product-form" onSubmit={save}><Input label="Nome" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} required maxLength={100}/><Input label="Preço (R$)" type="text" inputMode="decimal" value={draft.price} onChange={e=>setDraft({...draft,price:e.target.value})} required pattern="[0-9]+([,.][0-9]{1,2})?"/><label className="field"><span className="field__label">Categoria</span><input className="input" value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})} required maxLength={50}/></label><label className="field merchant-wide"><span className="field__label">Descrição</span><textarea className="input textarea" value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})} required maxLength={500}/></label><label className="merchant-check"><input type="checkbox" checked={draft.available} onChange={e=>setDraft({...draft,available:e.target.checked})}/> Disponível para pedidos</label><div className="merchant-form-actions"><Button type="submit" disabled={busy}>{busy?'Salvando…':editing?'Salvar alterações':'Adicionar produto'}</Button>{editing&&<Button type="button" variant="secondary" onClick={()=>{setEditing(null);setDraft(blankProduct)}}>Cancelar edição</Button>}</div></form>{error&&<p className="inline-alert" role="alert">{error}</p>}</Card><section className="merchant-section-heading"><div><span className="eyebrow">CATÁLOGO DA LOJA</span><h2>Seus produtos</h2></div><span>{products.length} {products.length === 1 ? 'item' : 'itens'}</span></section>{loading?<p role="status">Carregando catálogo…</p>:error && !products.length?<Button variant="secondary" onClick={()=>void load()}>Tentar novamente</Button>:products.length?<div className="merchant-product-list">{products.map(p=><Card className="merchant-product-card" key={p.id}><div><span className={'merchant-status '+(p.available?'merchant-status--available':'merchant-status--off')}>{p.available?'Disponível':'Pausado'}</span><h3>{p.name}</h3><p>{p.description}</p><small>{p.category}</small></div><strong>{formatBRL(p.priceCents)}</strong><div className="merchant-product-actions"><button onClick={()=>startEdit(p)}>Editar</button><button onClick={()=>void apiRequest('/merchant/products/'+p.id,{method:'PATCH',body:JSON.stringify({available:!p.available})}).then(load).catch(e=>setError(e.message))}>{p.available?'Pausar':'Ativar'}</button><button className="danger-link" disabled={busy} onClick={()=>setRemoving(p)}>Remover</button></div></Card>)}</div>:<EmptyState title="Seu catálogo está vazio" description="Use o formulário acima para adicionar o primeiro produto."/>}</>}

export function MerchantSettings(){const[store,setStore]=useState<MerchantStore|null>(null),[description,setDescription]=useState(''),[isOpen,setIsOpen]=useState(true),[error,setError]=useState(''),[saved,setSaved]=useState(false);useEffect(()=>{apiRequest<MerchantStore>('/merchant/profile').then(s=>{setStore(s);setDescription(s.description);setIsOpen(s.isOpen??s.open)}).catch(e=>setError(e.message));},[]);async function save(e:FormEvent){e.preventDefault();setSaved(false);setError('');try{const s=await apiRequest<MerchantStore>('/merchant/profile',{method:'PATCH',body:JSON.stringify({description,isOpen})});setStore(s);setSaved(true)}catch(e){setError(e instanceof Error?e.message:'Não foi possível salvar.')}}if (!store) return error ? <p role="alert">{error} <Button variant="secondary" onClick={()=>location.reload()}>Tentar novamente</Button></p> : <p role="status">Carregando configurações…</p>;
  return <><div className="merchant-page-title"><span className="eyebrow">SUA OPERAÇÃO</span><h1>Configurações</h1><Link to="/estabelecimento">Notificações e cadastro</Link><p>Atualize as informações básicas exibidas aos clientes.</p></div><Card className="merchant-settings-card"><form className="merchant-form" onSubmit={save}><label className="field"><span className="field__label">Nome do estabelecimento</span><input className="input" value={store?.name||''} readOnly/></label><label className="field"><span className="field__label">Descrição</span><textarea className="input textarea" value={description} onChange={e=>setDescription(e.target.value)} maxLength={500} required/></label><label className="merchant-check"><input type="checkbox" checked={isOpen} onChange={e=>setIsOpen(e.target.checked)}/> Aceitando pedidos</label>{saved&&<p className="inline-success" role="status">Informações salvas.</p>}{error&&<p className="inline-alert" role="alert">{error}</p>}<Button type="submit">Salvar configurações</Button></form></Card><Card className="merchant-security-note"><strong>Segurança da conta</strong><p>Sua conta só pode consultar pedidos e produtos vinculados a este estabelecimento. O pagamento é feito na entrega ou combinado diretamente; não existe chat nesta plataforma.</p></Card></>}
