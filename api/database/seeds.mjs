import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { seedDemo, demoPassword } from '../config.mjs';

const stores = [
  { id:'quintal-burger',name:'Quintal Burger',description:'Feito no bairro. De verdade.',category:'burger',category_label:'Hamburgueria',delivery_fee_cents:500,min_order_cents:2000,delivery_min:25,delivery_max:35,artwork:'burger',products:[['quintal-smash','Smash do Quintal','Pão brioche, dois smash burgers, cheddar e picles da casa.',3000,'Mais pedidos','burger',[['extra-cheddar','Cheddar extra',400],['bacon-crocante','Bacon crocante',500]]],['batata-da-casa','Batata da casa','Batatas rústicas crocantes com molho especial.',1700,'Acompanhamentos','fries',[]],['limonada-quintal','Limonada da casa','Limão fresco, água gelada e um toque de hortelã.',900,'Bebidas','drink',[]]] },
  { id:'forno-da-vila',name:'Forno da Vila',description:'Massa de longa fermentação, afeto de sobra.',category:'pizza',category_label:'Pizzaria',delivery_fee_cents:600,min_order_cents:1800,delivery_min:30,delivery_max:45,artwork:'pizza',products:[['margherita-vila','Margherita da Vila','Massa de longa fermentação, tomate, muçarela e manjericão.',4800,'Pizzas','pizza',[]],['calabresa-artesanal','Calabresa artesanal','Calabresa artesanal, cebola roxa e muçarela.',5400,'Pizzas','pizza',[]],['pao-alho-forno','Pão de alho do forno','Pão assado na hora com alho, ervas e queijo.',1800,'Acompanhamentos','bread',[]]] },
  { id:'sabor-da-terra',name:'Sabor da Terra',description:'Comida de raiz. Sabor de casa.',category:'regional',category_label:'Cozinha regional',delivery_fee_cents:400,min_order_cents:1200,delivery_min:30,delivery_max:40,artwork:'regional',products:[['baiao-da-terra','Baião da Terra','Arroz, feijão verde, queijo coalho e cheiro-verde.',3400,'Pratos da casa','regional',[]],['escondidinho-carne-seca','Escondidinho de carne seca','Purê de macaxeira, carne seca desfiada e queijo gratinado.',3800,'Pratos da casa','regional',[]],['bolo-milho','Bolo de milho da vó','Bolo de milho macio, feito em receita de família.',1200,'Sobremesas','cake',[]]] },
  { id:'verde-grao',name:'Verde & Grão',description:'Leve, fresco e feito aqui pertinho.',category:'healthy',category_label:'Saudável',delivery_fee_cents:300,min_order_cents:2000,delivery_min:20,delivery_max:30,artwork:'bowl',products:[['bowl-da-horta','Bowl da horta','Grãos, folhas frescas, legumes da estação e molho cítrico.',3200,'Bowls','bowl',[]],['salada-de-graos','Salada de grãos','Quinoa, grão-de-bico, tomate e ervas frescas.',2800,'Saladas','salad',[]],['especial-verde','Especial da casa','Combinação sazonal de ingredientes frescos do bairro.',3500,'Bowls','bowl',[]]] },
];

export function seed(db) {
  if (!seedDemo) return;
  const insertStore=db.prepare(`INSERT OR IGNORE INTO establishments (id,name,description,category,category_label,delivery_fee_cents,min_order_cents,delivery_min,delivery_max,artwork) VALUES (?,?,?,?,?,?,?,?,?,?)`);
  const insertProduct=db.prepare(`INSERT OR IGNORE INTO products (id,establishment_id,name,description,price_cents,category,artwork,add_ons_json) VALUES (?,?,?,?,?,?,?,?)`);
  for(const s of stores){insertStore.run(s.id,s.name,s.description,s.category,s.category_label,s.delivery_fee_cents,s.min_order_cents,s.delivery_min,s.delivery_max,s.artwork);for(const p of s.products)insertProduct.run(p[0],s.id,p[1],p[2],p[3],p[4],p[5],JSON.stringify(p[6].map(a=>({id:a[0],name:a[1],priceCents:a[2]}))));}

  const usersCount=db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (!usersCount) {
    const addUser=db.prepare('INSERT INTO users(id,name,email,phone,salt,password_hash,role,establishment_id,created_at) VALUES(?,?,?,?,?,?,?,?,?)');
    const makeUser=(name,email,role,storeId=null)=>{const id=randomUUID(),salt=randomBytes(16).toString('hex'),hash=scryptSync(demoPassword,salt,64).toString('hex');addUser.run(id,name,email,'',salt,hash,role,storeId,new Date().toISOString());if(storeId)db.prepare('UPDATE establishments SET owner_user_id=? WHERE id=?').run(id,storeId);};
    makeUser('Cliente de demonstração','cliente@perto.local','customer');
    for(const s of stores)makeUser('Gestor '+s.name,`loja.${s.id}@perto.local`,'merchant',s.id);
  }
}
