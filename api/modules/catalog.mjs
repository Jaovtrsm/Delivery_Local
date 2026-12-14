import { randomUUID } from 'node:crypto';
import { db, rows } from '../database/connection.mjs';
import { clean, send } from '../http.mjs';

function productList(storeId=null,includeUnavailable=false){const records=storeId?rows('SELECT * FROM products WHERE establishment_id=? AND archived=0 ORDER BY category,name',storeId):rows('SELECT * FROM products WHERE archived=0 ORDER BY establishment_id,category,name');return records.filter(p=>includeUnavailable||p.available).map(p=>({id:p.id,establishmentId:p.establishment_id,name:p.name,description:p.description,priceCents:p.price_cents,category:p.category,available:!!p.available,artwork:p.artwork,addOns:JSON.parse(p.add_ons_json)}));}
function establishmentList(){return rows('SELECT * FROM establishments ORDER BY name').map(s=>({...s,reviewCount:s.review_count,deliveryFeeCents:s.delivery_fee_cents,minOrderCents:s.min_order_cents,deliveryMin:s.delivery_min,deliveryMax:s.delivery_max,isOpen:!!s.is_open,categoryLabel:s.category_label,products:productList(s.id)}));}
function mapEstablishment(s){return{id:s.id,name:s.name,description:s.description,category:s.category,categoryLabel:s.category_label,rating:s.rating,reviewCount:s.review_count,deliveryFeeCents:s.delivery_fee_cents,minOrderCents:s.min_order_cents,deliveryMin:s.delivery_min,deliveryMax:s.delivery_max,distance:'1,2 km',open:!!s.is_open,artwork:s.artwork,products:productList(s.id)};}

export function catalog({ req, res, url, area, id, action, session: u, body }) {
    if(area==='establishments'&&req.method==='GET')return send(res,200,establishmentList());
    if(area==='products'&&req.method==='GET')return send(res,200,productList(url.searchParams.get('establishmentId')));
    if(area==='merchant'&&id==='profile'&&req.method==='GET'){const s=db.prepare('SELECT * FROM establishments WHERE id=?').get(u.establishmentId);
    return send(res,200,mapEstablishment(s));}
    if(area==='merchant'&&id==='profile'&&req.method==='PATCH'){const b=body;db.prepare('UPDATE establishments SET description=?,is_open=? WHERE id=?').run(clean(b.description,500),b.isOpen?1:0,u.establishmentId);
    return send(res,200,mapEstablishment(db.prepare('SELECT * FROM establishments WHERE id=?').get(u.establishmentId)));}
    if(area==='merchant'&&id==='products'&&req.method==='GET'){return send(res,200,productList(u.establishmentId,true));}
    if(area==='merchant'&&id==='products'&&req.method==='POST'){const b=body,name=clean(b.name,100),description=clean(b.description,500),category=clean(b.category,50),price=Number(b.priceCents);
    if(!name||!description||!category||!Number.isInteger(price)||price<0)return send(res,400,{error:'Confira nome, descrição, categoria e preço.'});
    const pid=randomUUID();db.prepare('INSERT INTO products(id,establishment_id,name,description,price_cents,category,available,artwork,add_ons_json) VALUES(?,?,?,?,?,?,?,?,?)').run(pid,u.establishmentId,name,description,price,category,b.available===false?0:1,clean(b.artwork||'regional',30),'[]');
    return send(res,201,productList(u.establishmentId,true).find(x=>x.id===pid));}
    if(area==='merchant'&&id==='products'&&action&&req.method==='PATCH'){const current=db.prepare('SELECT * FROM products WHERE id=? AND establishment_id=? AND archived=0').get(action,u.establishmentId);
    if(!current)return send(res,404,{error:'Produto não encontrado.'});
    const b=body,name=clean(b.name??current.name,100),description=clean(b.description??current.description,500),category=clean(b.category??current.category,50),price=Number(b.priceCents??current.price_cents);
    if(!name||!description||!category||!Number.isInteger(price)||price<0)return send(res,400,{error:'Confira os dados do produto.'});db.prepare('UPDATE products SET name=?,description=?,category=?,price_cents=?,available=? WHERE id=? AND establishment_id=? AND archived=0').run(name,description,category,price,b.available===undefined?current.available:(b.available?1:0),action,u.establishmentId);
    return send(res,200,productList(u.establishmentId,true).find(x=>x.id===action));}
    if(area==='merchant'&&id==='products'&&action&&req.method==='DELETE'){const result=db.prepare('UPDATE products SET available=0,archived=1 WHERE id=? AND establishment_id=?').run(action,u.establishmentId);
    if(!result.changes)return send(res,404,{error:'Produto não encontrado.'});
    return send(res,200,{ok:true});}
}
