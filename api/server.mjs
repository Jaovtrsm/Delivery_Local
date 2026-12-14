import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHmac } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'data');
mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(path.join(dataDir, 'delivery-local.sqlite'));
const port = Number(process.env.API_PORT || 3001);
const secret = process.env.JWT_SECRET || 'development-only-change-this-secret-before-deploying';
const demoPassword = process.env.DEMO_PASSWORD || 'PertoDemo2026!';
const environment = process.env.NODE_ENV ?? 'development';
const isProduction = environment === 'production';
const seedDemo = environment === 'development' || environment === 'test';
if (isProduction && (!process.env.JWT_SECRET || secret === 'development-only-change-this-secret-before-deploying')) {
  throw new Error('Defina JWT_SECRET antes de iniciar a API em produção.');
}
db.exec(`PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS establishments (id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL, category_label TEXT NOT NULL, rating REAL NOT NULL DEFAULT 5, review_count INTEGER NOT NULL DEFAULT 0, delivery_fee_cents INTEGER NOT NULL, min_order_cents INTEGER NOT NULL, delivery_min INTEGER NOT NULL, delivery_max INTEGER NOT NULL, distance TEXT NOT NULL DEFAULT 'Local', is_open INTEGER NOT NULL DEFAULT 1, artwork TEXT NOT NULL DEFAULT 'regional', owner_user_id TEXT);
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE, phone TEXT NOT NULL DEFAULT '', salt TEXT NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('customer','merchant','platform_admin')), establishment_id TEXT REFERENCES establishments(id), created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, establishment_id TEXT NOT NULL REFERENCES establishments(id) ON DELETE CASCADE, name TEXT NOT NULL, description TEXT NOT NULL, price_cents INTEGER NOT NULL CHECK(price_cents >= 0), category TEXT NOT NULL, available INTEGER NOT NULL DEFAULT 1, archived INTEGER NOT NULL DEFAULT 0, artwork TEXT NOT NULL DEFAULT 'regional', add_ons_json TEXT NOT NULL DEFAULT '[]');
CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, display_id TEXT NOT NULL UNIQUE, customer_id TEXT NOT NULL REFERENCES users(id), establishment_id TEXT NOT NULL REFERENCES establishments(id), address_json TEXT NOT NULL, payment_agreement TEXT NOT NULL CHECK(payment_agreement IN ('at_delivery','agree_with_establishment')), delivery_fee_cents INTEGER NOT NULL, subtotal_cents INTEGER NOT NULL, total_cents INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('received','preparing','out_for_delivery','delivered','cancelled')), cancellation_request_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS order_items (id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE, product_id TEXT NOT NULL REFERENCES products(id), product_name TEXT NOT NULL, unit_price_cents INTEGER NOT NULL, quantity INTEGER NOT NULL CHECK(quantity > 0), add_ons_json TEXT NOT NULL DEFAULT '[]', note TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS order_events (id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE, status TEXT NOT NULL, occurred_at TEXT NOT NULL, responsible TEXT NOT NULL, note TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_products_establishment ON products(establishment_id, available);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_establishment ON orders(establishment_id, created_at);`);
if (!db.prepare('PRAGMA table_info(products)').all().some((column) => column.name === 'archived')) {
  db.exec('ALTER TABLE products ADD COLUMN archived INTEGER NOT NULL DEFAULT 0');
}

const stores = [
  { id:'quintal-burger',name:'Quintal Burger',description:'Feito no bairro. De verdade.',category:'burger',category_label:'Hamburgueria',delivery_fee_cents:500,min_order_cents:2000,delivery_min:25,delivery_max:35,artwork:'burger',products:[['quintal-smash','Smash do Quintal','Pão brioche, dois smash burgers, cheddar e picles da casa.',3000,'Mais pedidos','burger',[['extra-cheddar','Cheddar extra',400],['bacon-crocante','Bacon crocante',500]]],['batata-da-casa','Batata da casa','Batatas rústicas crocantes com molho especial.',1700,'Acompanhamentos','fries',[]],['limonada-quintal','Limonada da casa','Limão fresco, água gelada e um toque de hortelã.',900,'Bebidas','drink',[]]] },
  { id:'forno-da-vila',name:'Forno da Vila',description:'Massa de longa fermentação, afeto de sobra.',category:'pizza',category_label:'Pizzaria',delivery_fee_cents:600,min_order_cents:1800,delivery_min:30,delivery_max:45,artwork:'pizza',products:[['margherita-vila','Margherita da Vila','Massa de longa fermentação, tomate, muçarela e manjericão.',4800,'Pizzas','pizza',[]],['calabresa-artesanal','Calabresa artesanal','Calabresa artesanal, cebola roxa e muçarela.',5400,'Pizzas','pizza',[]],['pao-alho-forno','Pão de alho do forno','Pão assado na hora com alho, ervas e queijo.',1800,'Acompanhamentos','bread',[]]] },
  { id:'sabor-da-terra',name:'Sabor da Terra',description:'Comida de raiz. Sabor de casa.',category:'regional',category_label:'Cozinha regional',delivery_fee_cents:400,min_order_cents:1200,delivery_min:30,delivery_max:40,artwork:'regional',products:[['baiao-da-terra','Baião da Terra','Arroz, feijão verde, queijo coalho e cheiro-verde.',3400,'Pratos da casa','regional',[]],['escondidinho-carne-seca','Escondidinho de carne seca','Purê de macaxeira, carne seca desfiada e queijo gratinado.',3800,'Pratos da casa','regional',[]],['bolo-milho','Bolo de milho da vó','Bolo de milho macio, feito em receita de família.',1200,'Sobremesas','cake',[]]] },
  { id:'verde-grao',name:'Verde & Grão',description:'Leve, fresco e feito aqui pertinho.',category:'healthy',category_label:'Saudável',delivery_fee_cents:300,min_order_cents:2000,delivery_min:20,delivery_max:30,artwork:'bowl',products:[['bowl-da-horta','Bowl da horta','Grãos, folhas frescas, legumes da estação e molho cítrico.',3200,'Bowls','bowl',[]],['salada-de-graos','Salada de grãos','Quinoa, grão-de-bico, tomate e ervas frescas.',2800,'Saladas','salad',[]],['especial-verde','Especial da casa','Combinação sazonal de ingredientes frescos do bairro.',3500,'Bowls','bowl',[]]] },
];
const insertStore=db.prepare(`INSERT OR IGNORE INTO establishments (id,name,description,category,category_label,delivery_fee_cents,min_order_cents,delivery_min,delivery_max,artwork) VALUES (?,?,?,?,?,?,?,?,?,?)`);
const insertProduct=db.prepare(`INSERT OR IGNORE INTO products (id,establishment_id,name,description,price_cents,category,artwork,add_ons_json) VALUES (?,?,?,?,?,?,?,?)`);
for(const s of seedDemo ? stores : []){insertStore.run(s.id,s.name,s.description,s.category,s.category_label,s.delivery_fee_cents,s.min_order_cents,s.delivery_min,s.delivery_max,s.artwork);for(const p of s.products)insertProduct.run(p[0],s.id,p[1],p[2],p[3],p[4],p[5],JSON.stringify(p[6].map(a=>({id:a[0],name:a[1],priceCents:a[2]}))));}

const usersCount=db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
if (!usersCount && seedDemo) {
  const addUser=db.prepare('INSERT INTO users(id,name,email,phone,salt,password_hash,role,establishment_id,created_at) VALUES(?,?,?,?,?,?,?,?,?)');
  const makeUser=(name,email,role,storeId=null)=>{const id=randomUUID(),salt=randomBytes(16).toString('hex'),hash=scryptSync(demoPassword,salt,64).toString('hex');addUser.run(id,name,email,'',salt,hash,role,storeId,new Date().toISOString());if(storeId)db.prepare('UPDATE establishments SET owner_user_id=? WHERE id=?').run(id,storeId);};
  makeUser('Cliente de demonstração','cliente@perto.local','customer');
  for(const s of stores)makeUser('Gestor '+s.name,`loja.${s.id}@perto.local`,'merchant',s.id);
}

function cookieValue(req,name){const entry=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='));return entry?decodeURIComponent(entry.slice(name.length+1)):'';}
function sign(payload){const data=Buffer.from(JSON.stringify(payload)).toString('base64url');const sig=createHmac('sha256',secret).update(data).digest('base64url');return data+'.'+sig;}
function verify(token){try{const [data,sig]=token.split('.');const expected=createHmac('sha256',secret).update(data).digest();const actual=Buffer.from(sig,'base64url');if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return null;const payload=JSON.parse(Buffer.from(data,'base64url'));return payload.exp>Date.now()/1000?payload:null;}catch{return null;}}
function auth(req){const token=cookieValue(req,'perto_session');return token?verify(token):null;}
function send(res,status,obj,extra={}){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin',...extra});res.end(JSON.stringify(obj));}
async function readBody(req){let raw='';for await(const chunk of req)raw+=chunk;if(raw.length>100_000)throw Object.assign(new Error('Requisição muito grande.'),{status:413});try{return raw?JSON.parse(raw):{};}catch{throw Object.assign(new Error('JSON inválido.'),{status:400});}}
const clean=(v,n=250)=>String(v??'').trim().slice(0,n);const emailValid=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
function userByEmail(email){return db.prepare('SELECT * FROM users WHERE email=? COLLATE NOCASE').get(email);}
function publicUser(u){return{id:u.id,name:u.name,email:u.email,phone:u.phone,role:u.role,establishmentId:u.establishment_id};}
function sessionCookie(value,maxAge=60*60*12){return `perto_session=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${isProduction?'; Secure':''}`;}
function requireRole(req,res,role){const u=auth(req);if(!u){send(res,401,{error:'Entre para continuar.'});return null;}if(role&&u.role!==role){send(res,403,{error:'Acesso não autorizado.'});return null;}return u;}
function rows(sql,...args){return db.prepare(sql).all(...args);}
function productList(storeId=null,includeUnavailable=false){const records=storeId?rows('SELECT * FROM products WHERE establishment_id=? AND archived=0 ORDER BY category,name',storeId):rows('SELECT * FROM products WHERE archived=0 ORDER BY establishment_id,category,name');return records.filter(p=>includeUnavailable||p.available).map(p=>({id:p.id,establishmentId:p.establishment_id,name:p.name,description:p.description,priceCents:p.price_cents,category:p.category,available:!!p.available,artwork:p.artwork,addOns:JSON.parse(p.add_ons_json)}));}
function establishmentList(){return rows('SELECT * FROM establishments ORDER BY name').map(s=>({...s,reviewCount:s.review_count,deliveryFeeCents:s.delivery_fee_cents,minOrderCents:s.min_order_cents,deliveryMin:s.delivery_min,deliveryMax:s.delivery_max,isOpen:!!s.is_open,categoryLabel:s.category_label,products:productList(s.id)}));}
function orderById(id){const o=db.prepare('SELECT o.*,e.name AS establishment_name,u.name AS customer_name FROM orders o JOIN establishments e ON e.id=o.establishment_id JOIN users u ON u.id=o.customer_id WHERE o.id=?').get(id);if(!o)return null;const result={id:o.id,displayId:o.display_id,establishmentId:o.establishment_id,establishmentName:o.establishment_name,customerName:o.customer_name,address:JSON.parse(o.address_json),paymentAgreement:o.payment_agreement,deliveryFeeCents:o.delivery_fee_cents,subtotalCents:o.subtotal_cents,totalCents:o.total_cents,status:o.status,createdAt:o.created_at,statusUpdatedAt:o.updated_at,cancellationRequestAt:o.cancellation_request_at||undefined,simulation:false,items:rows('SELECT * FROM order_items WHERE order_id=?',id).map(i=>({id:i.id,productId:i.product_id,name:i.product_name,description:'',artwork:'regional',unitPriceCents:i.unit_price_cents,quantity:i.quantity,addOns:JSON.parse(i.add_ons_json),note:i.note})),events:rows('SELECT * FROM order_events WHERE order_id=? ORDER BY occurred_at, rowid',id).map(e=>({status:e.status,occurredAt:e.occurred_at,responsible:e.responsible,note:e.note||undefined}))};
  if (result.status === 'cancelled' && result.events.at(-1)?.status === 'refused') result.status = 'refused';
  return result;
}
function listOrders(u){let ids;if(u.role==='merchant')ids=rows('SELECT id FROM orders WHERE establishment_id=? ORDER BY created_at DESC',u.establishmentId);else if(u.role==='customer')ids=rows('SELECT id FROM orders WHERE customer_id=? ORDER BY created_at DESC',u.sub);else return [];return ids.map(x=>orderById(x.id));}

function orderError(status, message) {
  throw Object.assign(new Error(message), { status });
}

// Nenhuma espera assíncrona entre aquisição do bloqueio e COMMIT.
function writeOrder(session, operation) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const user = db.prepare('SELECT id, name, role, establishment_id FROM users WHERE id=?').get(session.sub);
    if (!user || user.role !== session.role || user.establishment_id !== session.establishmentId) {
      orderError(403, 'Acesso não autorizado.');
    }
    const orderId = operation(user);
    const result = orderById(orderId);
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function recordEvent(orderId, status, time, user, note = '') {
  db.prepare('INSERT INTO order_events(id,order_id,status,occurred_at,responsible,note) VALUES(?,?,?,?,?,?)')
    .run(randomUUID(), orderId, status, time, user.name, note);
}

// Sob BEGIN IMMEDIATE, outro escritor não pode reservar o mesmo código.
// Mantém o formato existente e avança em caso de colisão, inclusive na virada.
function allocateDisplayId() {
  const exists = db.prepare('SELECT 1 FROM orders WHERE display_id=?');
  const space = 10_000_000;
  const start = Date.now() % space;
  for (let offset = 0; offset < space; offset++) {
    const code = 'PT-' + String((start + offset) % space).padStart(7, '0');
    if (!exists.get(code)) return code;
  }
  orderError(503, 'Não há código de pedido disponível.');
}

function createOrder(user, body) {
  const store = db.prepare('SELECT * FROM establishments WHERE id=? AND is_open=1').get(clean(body?.establishmentId, 100));
  if (!store) orderError(400, 'Estabelecimento indisponível.');
  const { address, items, paymentAgreement } = body;
  if (!address || !['street', 'number', 'district', 'city'].every(key => clean(address[key]))) {
    orderError(400, 'Informe endereço de entrega completo.');
  }
  if (!['at_delivery', 'agree_with_establishment'].includes(paymentAgreement)) {
    orderError(400, 'Selecione uma forma de pagamento acordada diretamente.');
  }
  if (!Array.isArray(items) || !items.length || items.length > 30) {
    orderError(400, 'Adicione produtos disponíveis de uma única loja.');
  }

  let subtotal = 0;
  const findProduct = db.prepare('SELECT * FROM products WHERE id=? AND establishment_id=? AND available=1 AND archived=0');
  const lines = items.map(item => {
    const product = findProduct.get(clean(item?.productId, 100), store.id);
    const quantity = item?.quantity;
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      orderError(400, 'Confira os itens e quantidades do pedido.');
    }
    const allowed = JSON.parse(product.add_ons_json);
    const chosen = (Array.isArray(item.addOns) ? item.addOns : [])
      .map(addOn => allowed.find(option => option.id === addOn?.id)).filter(Boolean);
    const extras = chosen.reduce((sum, option) => sum + option.priceCents, 0);
    subtotal += (product.price_cents + extras) * quantity;
    return { product, quantity, chosen, note: clean(item.note, 300) };
  });
  if (subtotal < store.min_order_cents) {
    orderError(400, 'Pedido mínimo: ' + (store.min_order_cents / 100).toFixed(2) + '.');
  }
  const time = new Date().toISOString();
  const id = randomUUID();
  const code = allocateDisplayId();
  db.prepare(`INSERT INTO orders(id,display_id,customer_id,establishment_id,address_json,payment_agreement,
    delivery_fee_cents,subtotal_cents,total_cents,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, code, user.id, store.id, JSON.stringify(address), paymentAgreement, store.delivery_fee_cents,
      subtotal, subtotal + store.delivery_fee_cents, 'received', time, time);
  const insertItem = db.prepare(`INSERT INTO order_items(id,order_id,product_id,product_name,unit_price_cents,
    quantity,add_ons_json,note) VALUES(?,?,?,?,?,?,?,?)`);
  for (const { product, quantity, chosen, note } of lines) {
    insertItem.run(randomUUID(), id, product.id, product.name, product.price_cents, quantity, JSON.stringify(chosen), note);
  }
  recordEvent(id, 'received', time, user);
  return id;
}

function authorizedOrder(id, user) {
  const order = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
  if (order && user.role === 'customer' && order.customer_id === user.sub) return order;
  if (order && user.role === 'merchant' && order.establishment_id === user.establishmentId) return order;
  orderError(404, 'Pedido não encontrado.');
}

const nextStatus = { received: 'preparing', preparing: 'out_for_delivery', out_for_delivery: 'delivered' };

function updateOrder(user, session, id, action, body) {
  const order = authorizedOrder(id, session);
  const time = new Date().toISOString();
  let status;
  let note = '';
  if (action === 'cancellation-request') {
    if (order.status !== 'preparing' || order.cancellation_request_at) {
      orderError(400, 'Não foi possível registrar esta solicitação.');
    }
    const result = db.prepare(`UPDATE orders SET cancellation_request_at=?, updated_at=?
      WHERE id=? AND status='preparing' AND cancellation_request_at IS NULL`).run(time, time, id);
    if (!result.changes) orderError(409, 'O pedido já foi atualizado.');
    recordEvent(id, 'preparing', time, user, 'Solicitação de cancelamento enviada para avaliação.');
    return id;
  }
  if (action === 'status') {
    status = body?.status;
    if (!status || nextStatus[order.status] !== status) {
      orderError(400, 'Esta transição de status não é permitida.');
    }
    note = clean(body.note, 300);
  } else {
    if (order.status !== 'received') orderError(400, 'O pedido não está mais em recebimento.');
    status = action === 'refuse' ? 'refused' : 'cancelled';
    note = action === 'refuse' ? 'Pedido recusado pelo estabelecimento.' : 'Pedido cancelado pelo cliente.';
  }
  // Mantém o CHECK legado. O evento terminal distingue a recusa na leitura.
  const storedStatus = status === 'refused' ? 'cancelled' : status;
  const result = db.prepare('UPDATE orders SET status=?, updated_at=? WHERE id=? AND status=?')
    .run(storedStatus, time, id, order.status);
  if (!result.changes) orderError(409, 'O pedido já foi atualizado.');
  recordEvent(id, status, time, user, note);
  return id;
}
function mapEstablishment(s){return{id:s.id,name:s.name,description:s.description,category:s.category,categoryLabel:s.category_label,rating:s.rating,reviewCount:s.review_count,deliveryFeeCents:s.delivery_fee_cents,minOrderCents:s.min_order_cents,deliveryMin:s.delivery_min,deliveryMax:s.delivery_max,distance:'1,2 km',open:!!s.is_open,artwork:s.artwork,products:productList(s.id)};}

const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');const p=url.pathname.split('/').filter(Boolean);const [api,area,id,action]=p;
    if(req.method==='OPTIONS')return send(res,204,{}, {'Access-Control-Allow-Methods':'GET,POST,PATCH,PUT,DELETE,OPTIONS','Access-Control-Allow-Headers':'Content-Type'});
    if(api==='api'&&area==='health'&&req.method==='GET')return send(res,200,{status:'ok',database:'sqlite'});
    if(api==='api'&&area==='auth'&&id==='register'&&req.method==='POST'){
      const b=await readBody(req),name=clean(b.name,100),email=clean(b.email,160).toLowerCase(),phone=clean(b.phone,30),password=String(b.password||'');
      if(!name||!emailValid(email)||password.length<8)return send(res,400,{error:'Informe nome, e-mail válido e senha com pelo menos 8 caracteres.'});
      if(userByEmail(email))return send(res,409,{error:'Já existe uma conta com este e-mail.'});
      const salt=randomBytes(16).toString('hex'),hash=scryptSync(password,salt,64).toString('hex'),u={id:randomUUID(),name,email,phone,salt,password_hash:hash,role:'customer',establishment_id:null};
      db.prepare('INSERT INTO users(id,name,email,phone,salt,password_hash,role,establishment_id,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(u.id,name,email,phone,salt,hash,'customer',null,new Date().toISOString());
      const token=sign({sub:u.id,role:u.role,establishmentId:null,exp:Date.now()/1000+60*60*12});return send(res,201,{user:publicUser(u)},{'Set-Cookie':sessionCookie(token)});
    }
    if(api==='api'&&area==='auth'&&id==='login'&&req.method==='POST'){
      const b=await readBody(req),email=clean(b.email,160),password=String(b.password||''),u=userByEmail(email);
      const salt=u?.salt||'0'.repeat(32),expected=u?Buffer.from(u.password_hash,'hex'):scryptSync(password||'invalid',salt,64),actual=scryptSync(password||'invalid',salt,64);
      if(!u||expected.length!==actual.length||!timingSafeEqual(expected,actual))return send(res,401,{error:'E-mail ou senha incorretos.'});
      const token=sign({sub:u.id,role:u.role,establishmentId:u.establishment_id,exp:Date.now()/1000+60*60*12});return send(res,200,{user:publicUser(u)},{'Set-Cookie':sessionCookie(token)});
    }
    if(api==='api'&&area==='auth'&&id==='logout'&&req.method==='POST')return send(res,200,{ok:true},{'Set-Cookie':sessionCookie('',0)});
    if(api==='api'&&area==='auth'&&id==='me'&&req.method==='GET'){const s=auth(req);if(!s)return send(res,200,{user:null});const u=db.prepare('SELECT * FROM users WHERE id=?').get(s.sub);return send(res,200,{user:u?publicUser(u):null});}
    if(api==='api'&&area==='establishments'&&req.method==='GET')return send(res,200,establishmentList());
    if(api==='api'&&area==='products'&&req.method==='GET')return send(res,200,productList(url.searchParams.get('establishmentId')));
    if(api==='api'&&area==='merchant'&&id==='profile'&&req.method==='GET'){const u=requireRole(req,res,'merchant');if(!u)return;const s=db.prepare('SELECT * FROM establishments WHERE id=?').get(u.establishmentId);return send(res,200,mapEstablishment(s));}
    if(api==='api'&&area==='merchant'&&id==='profile'&&req.method==='PATCH'){const u=requireRole(req,res,'merchant');if(!u)return;const b=await readBody(req);db.prepare('UPDATE establishments SET description=?,is_open=? WHERE id=?').run(clean(b.description,500),b.isOpen?1:0,u.establishmentId);return send(res,200,mapEstablishment(db.prepare('SELECT * FROM establishments WHERE id=?').get(u.establishmentId)));}
    if(api==='api'&&area==='merchant'&&id==='products'&&req.method==='GET'){const u=requireRole(req,res,'merchant');if(!u)return;return send(res,200,productList(u.establishmentId,true));}
    if(api==='api'&&area==='merchant'&&id==='products'&&req.method==='POST'){const u=requireRole(req,res,'merchant');if(!u)return;const b=await readBody(req),name=clean(b.name,100),description=clean(b.description,500),category=clean(b.category,50),price=Number(b.priceCents);if(!name||!description||!category||!Number.isInteger(price)||price<0)return send(res,400,{error:'Confira nome, descrição, categoria e preço.'});const pid=randomUUID();db.prepare('INSERT INTO products(id,establishment_id,name,description,price_cents,category,available,artwork,add_ons_json) VALUES(?,?,?,?,?,?,?,?,?)').run(pid,u.establishmentId,name,description,price,category,b.available===false?0:1,clean(b.artwork||'regional',30),'[]');return send(res,201,productList(u.establishmentId,true).find(x=>x.id===pid));}
    if(api==='api'&&area==='merchant'&&id==='products'&&action&&req.method==='PATCH'){const u=requireRole(req,res,'merchant');if(!u)return;const current=db.prepare('SELECT * FROM products WHERE id=? AND establishment_id=? AND archived=0').get(action,u.establishmentId);if(!current)return send(res,404,{error:'Produto não encontrado.'});const b=await readBody(req),name=clean(b.name??current.name,100),description=clean(b.description??current.description,500),category=clean(b.category??current.category,50),price=Number(b.priceCents??current.price_cents);if(!name||!description||!category||!Number.isInteger(price)||price<0)return send(res,400,{error:'Confira os dados do produto.'});db.prepare('UPDATE products SET name=?,description=?,category=?,price_cents=?,available=? WHERE id=? AND establishment_id=? AND archived=0').run(name,description,category,price,b.available===undefined?current.available:(b.available?1:0),action,u.establishmentId);return send(res,200,productList(u.establishmentId,true).find(x=>x.id===action));}
    if(api==='api'&&area==='merchant'&&id==='products'&&action&&req.method==='DELETE'){const u=requireRole(req,res,'merchant');if(!u)return;const result=db.prepare('UPDATE products SET available=0,archived=1 WHERE id=? AND establishment_id=?').run(action,u.establishmentId);if(!result.changes)return send(res,404,{error:'Produto não encontrado.'});return send(res,200,{ok:true});}
    if (api === 'api' && area === 'orders') {
      const collection = p.length === 2;
      if (req.method === 'GET' && (collection || p.length === 3)) {
        const session = requireRole(req, res);
        if (!session) return;
        if (!['customer', 'merchant'].includes(session.role)) return send(res, 403, { error: 'Acesso não autorizado.' });
        if (collection) return send(res, 200, listOrders(session));
        authorizedOrder(id, session);
        return send(res, 200, orderById(id));
      }
      if (req.method === 'POST' && collection) {
        const session = requireRole(req, res, 'customer');
        if (!session) return;
        const body = await readBody(req);
        return send(res, 201, writeOrder(session, user => createOrder(user, body)));
      }
      if (req.method === 'PATCH' && p.length === 4 && ['status', 'refuse', 'cancel', 'cancellation-request'].includes(action)) {
        const role = ['status', 'refuse'].includes(action) ? 'merchant' : 'customer';
        const session = requireRole(req, res, role);
        if (!session) return;
        const body = await readBody(req);
        return send(res, 200, writeOrder(session, user => updateOrder(user, session, id, action, body)));
      }
    }
    if(!isProduction&&req.method==='GET'&&url.pathname==='/')return send(res,200,{service:'Pertô API',message:'API local disponível. Inicie o Vite para abrir a interface.'});
    if(!url.pathname.startsWith('/api/')){const f=path.resolve(root,'dist',url.pathname==='/'?'index.html':'.'+url.pathname);if(!f.startsWith(path.join(root,'dist')+path.sep))return send(res,403,{error:'Acesso negado.'});try{const info=await stat(f);if(!info.isFile())throw Error();const ext=path.extname(f);const mime=ext==='.html'?'text/html; charset=utf-8':ext==='.js'?'text/javascript; charset=utf-8':ext==='.css'?'text/css; charset=utf-8':ext==='.svg'?'image/svg+xml':'application/octet-stream';res.writeHead(200,{'Content-Type':mime,'X-Content-Type-Options':'nosniff'});res.end(await readFile(f));return;}catch{if(isProduction)return send(res,404,{error:'Página não encontrada.'});}}
    return send(res,404,{error:'Rota não encontrada.'});
  }catch(e){console.error(e);return send(res,e.status||500,{error:e.status?e.message:'Falha ao processar a solicitação.'});}
});
server.listen(port, '127.0.0.1', () => console.log(`Pertô API em http://127.0.0.1:${server.address().port} (SQLite)`));
