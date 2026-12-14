import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHmac } from 'node:crypto';
import { db } from '../database/connection.mjs';
import { isProduction, secret } from '../config.mjs';
import { clean, fail, send } from '../http.mjs';

function cookieValue(req,name){const entry=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='));return entry?decodeURIComponent(entry.slice(name.length+1)):'';}
function sign(payload){const data=Buffer.from(JSON.stringify(payload)).toString('base64url');const sig=createHmac('sha256',secret).update(data).digest('base64url');return data+'.'+sig;}
function verify(token){try{const [data,sig]=token.split('.');const expected=createHmac('sha256',secret).update(data).digest();const actual=Buffer.from(sig,'base64url');if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return null;const payload=JSON.parse(Buffer.from(data,'base64url'));return payload.exp>Date.now()/1000?payload:null;}catch{return null;}}
function auth(req){const token=cookieValue(req,'perto_session');return token?verify(token):null;}
const emailValid=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
function userByEmail(email){return db.prepare('SELECT * FROM users WHERE email=? COLLATE NOCASE').get(email);}
function publicUser(u){return{id:u.id,name:u.name,email:u.email,phone:u.phone,role:u.role,establishmentId:u.establishment_id};}
function sessionCookie(value,maxAge=60*60*12){return `perto_session=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${isProduction?'; Secure':''}`;}

export function authorize(req, roles) {
  if (!roles.length) return;
  const user = auth(req);
  if (!user) fail(401, 'Entre para continuar.');
  if (user.role === 'merchant' && !db.prepare('SELECT 1 FROM establishments WHERE id=? AND owner_user_id=?').get(user.establishmentId, user.sub)) {
    fail(403, 'Loja sem vínculo autorizado.');
  }
  if (!roles.includes(user.role)) fail(403, 'Acesso não autorizado.');
  return user;
}

export function account({ req, res, id, body }) {
    if(id==='register'&&req.method==='POST'){
      const b=body,name=clean(b.name,100),email=clean(b.email,160).toLowerCase(),phone=clean(b.phone,30),password=String(b.password||'');
      if(!name||!emailValid(email)||password.length<8)return send(res,400,{error:'Informe nome, e-mail válido e senha com pelo menos 8 caracteres.'});
      if(userByEmail(email))return send(res,409,{error:'Já existe uma conta com este e-mail.'});
      const salt=randomBytes(16).toString('hex'),hash=scryptSync(password,salt,64).toString('hex'),u={id:randomUUID(),name,email,phone,salt,password_hash:hash,role:'customer',establishment_id:null};
      db.prepare('INSERT INTO users(id,name,email,phone,salt,password_hash,role,establishment_id,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(u.id,name,email,phone,salt,hash,'customer',null,new Date().toISOString());
      const token=sign({sub:u.id,role:u.role,establishmentId:null,exp:Date.now()/1000+60*60*12});return send(res,201,{user:publicUser(u)},{'Set-Cookie':sessionCookie(token)});
    }
    if(id==='login'&&req.method==='POST'){
      const b=body,email=clean(b.email,160),password=String(b.password||''),u=userByEmail(email);
      const salt=u?.salt||'0'.repeat(32),expected=u?Buffer.from(u.password_hash,'hex'):scryptSync(password||'invalid',salt,64),actual=scryptSync(password||'invalid',salt,64);
      if(!u||expected.length!==actual.length||!timingSafeEqual(expected,actual))return send(res,401,{error:'E-mail ou senha incorretos.'});
      const token=sign({sub:u.id,role:u.role,establishmentId:u.establishment_id,exp:Date.now()/1000+60*60*12});return send(res,200,{user:publicUser(u)},{'Set-Cookie':sessionCookie(token)});
    }
    if(id==='logout'&&req.method==='POST')return send(res,200,{ok:true},{'Set-Cookie':sessionCookie('',0)});
    if(id==='me'&&req.method==='GET'){const s=auth(req);if(!s)return send(res,200,{user:null});const u=db.prepare('SELECT * FROM users WHERE id=?').get(s.sub);return send(res,200,{user:u?publicUser(u):null});}
}
