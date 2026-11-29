import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdirSync} from 'node:fs';
import {timingSafeEqual,createHash} from 'node:crypto';
import {normalizeBelarusPhone} from './phone.js';

import { handler as astro } from './dist/server/entry.mjs';

const env=process.env;
const live=env.STORE_LIVE==='1';
if(live && (!env.ADMIN_PASSWORD || !env.TELEGRAM_TOKEN || !env.TELEGRAM_CHAT_ID)) throw Error('Live mode requires admin and Telegram credentials');
mkdirSync('data',{recursive:true});
const db=new DatabaseSync(env.DB_PATH || 'data/store.sqlite');
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS products(id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, request_key TEXT UNIQUE NOT NULL, data TEXT NOT NULL, status TEXT NOT NULL, created TEXT DEFAULT CURRENT_TIMESTAMP);`);
if(!live){
 const legacyDemoPrices={'iphone-16':2799,'iphone-16-plus':3299,'iphone-16-pro':4299,'airpods-pro-3':849,'ipad-air':2399,'macbook-air':3899};
 const insert=db.prepare('INSERT OR IGNORE INTO products VALUES (?,?)');
 const select=db.prepare('SELECT data FROM products WHERE id=?');
 const update=db.prepare('UPDATE products SET data=? WHERE id=?');
 for(const file of ['telegram-catalog.json','demo.json','demo-expanded.json']) {
  for(const p of JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''))) {
   insert.run(p.id,JSON.stringify(p));
   if(file==='demo.json'){
    const stored=JSON.parse(select.get(p.id).data);
    const original=stored.variants[0];
    if(!stored.source && (!stored.currency||stored.currency==='BYN') && stored.variants.length===1 &&
       original.id===p.variants[0].id && original.price===legacyDemoPrices[p.id]){
     stored.currency='USD';
     original.price=p.variants[0].price;
     if(p.id==='airpods-pro-3'&&Object.hasOwn(stored.specs,'???'))stored.specs=p.specs;
     update.run(JSON.stringify(stored),p.id);
    }
    if(p.id==='ipad-air'&&stored.name==='iPad Air'){
     stored.name=p.name;
     update.run(JSON.stringify(stored),p.id);
    }
   }
  }
 }
}
const appleSpecs=JSON.parse(readFileSync('apple-specs.json','utf8'));
const catalog=()=>db.prepare('SELECT data FROM products ORDER BY rowid').all().map(x=>{
 const product=JSON.parse(x.data);
 const official=appleSpecs[product.id];
 return {...product,specs:{...official?.specs,...product.specs},appleSpecUrl:official?.url};
});
const active=()=>catalog().filter(p=>p.published!==false && p.currency==='USD' && (!live||p.source)).sort((a,b)=>Number(Boolean(b.source))-Number(Boolean(a.source))).map(p=>({...p,variants:p.variants.filter(v=>v.published!==false)}));
const digest=value=>createHash('sha256').update(value).digest();
const authorized=req=>Boolean(env.ADMIN_PASSWORD && timingSafeEqual(digest(req.headers.authorization||''),digest('Basic '+Buffer.from('seller:'+env.ADMIN_PASSWORD).toString('base64'))));
const fail=(status,message)=>Object.assign(new Error(message),{status});
async function body(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw fail(415,'Ожидается JSON');
 let raw='';
 for await(const chunk of req){raw+=chunk;if(raw.length>65536)throw fail(413,'Запрос слишком большой');}
 try{return JSON.parse(raw);}catch{throw fail(400,'Некорректный JSON');}
}
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
async function deliver(id){
 const row=db.prepare("UPDATE orders SET status='sending' WHERE id=? AND status IN ('pending','failed') RETURNING data").get(id);
 if(!row)return;
 let status='demo';
 if(live){
  try{
   const order=JSON.parse(row.data);
   const lines=order.items.map(i=>i.name+' · '+i.label+' × '+i.quantity+' — '+i.price+' '+i.currency);
   const response=await fetch('https://api.telegram.org/bot'+env.TELEGRAM_TOKEN+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:env.TELEGRAM_CHAT_ID,text:['Заявка BV13 №'+id,...lines,'Сумма: '+order.total+' '+order.currency,order.name,order.phone,order.telegram,order.comment].filter(Boolean).join('\n')}),signal:AbortSignal.timeout(8000)});
   status=response.ok&&(await response.json()).ok?'sent':'failed';
  }catch{status='failed';}
 }
 db.prepare('UPDATE orders SET status=? WHERE id=?').run(status,id);
}
db.exec("UPDATE orders SET status='failed' WHERE status IN ('pending','sending')");
const clean=(s,max)=>typeof s==='string'?s.trim().slice(0,max):'';
const identifier=s=>typeof s==='string'&&/^[a-z0-9-]{1,64}$/.test(s);
const categories=['iPhone','AirPods','iPad','Mac','Watch','Аксессуары'];
const rate=new Map();
const server=createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','same-origin');
 const path=new URL(req.url,'http://local').pathname;
 try{
  if(path.startsWith('/api/admin')||path==='/admin'){
   res.setHeader('Cache-Control','no-store');
   if(!authorized(req)){res.setHeader('WWW-Authenticate','Basic realm="BV13"');return json(res,401,{error:'Требуется вход продавца'});}
  }
  if(req.method==='GET'&&path==='/api/catalog')return json(res,200,{products:active(),demo:!live});
  if(req.method==='GET'&&path==='/api/admin')return json(res,200,{products:catalog(),orders:db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 100').all().map(o=>({...o,data:JSON.parse(o.data)}))});
  if(req.method==='POST'&&path==='/api/admin/product'){
   const p=await body(req);
   if(!identifier(p?.id)||!categories.includes(p.category)||!clean(p.name,100)||!p.specs||Array.isArray(p.specs)||typeof p.specs!=='object'||Object.values(p.specs).some(v=>typeof v!=='string')||!Array.isArray(p.variants)||!p.variants.length||p.variants.some(v=>!identifier(v?.id)||!clean(v.label,100)||!Number.isSafeInteger(v.price)||v.price<1)||new Set(p.variants.map(v=>v.id)).size!==p.variants.length)throw fail(400,'Проверьте модель и варианты');
   if(p.currency!=='USD')throw fail(400,'Введите цену в USD');
   if(live&&p.published!==false&&(!/^https:\/\/t\.me\//.test(p.source||'')||!/^\d{4}-\d{2}-\d{2}$/.test(p.checkedAt||'')))throw fail(400,'Укажите дату сверки и ссылку на пост Telegram');
   const used=new Set(catalog().filter(item=>item.id!==p.id).flatMap(item=>item.variants.map(v=>v.id)));
   if(p.variants.some(v=>used.has(v.id)))throw fail(409,'Идентификатор варианта уже занят');
   db.prepare('INSERT INTO products VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(p.id,JSON.stringify(p));
   return json(res,200,{ok:true});
  }
  if(req.method==='POST'&&path==='/api/admin/retry'){
   const {id}=await body(req); if(!Number.isSafeInteger(id))throw fail(400,'Укажите номер заявки');
   await deliver(id);return json(res,200,{ok:true});
  }
  if(req.method==='POST'&&path==='/api/orders'){
   const data=await body(req);
   if(!data||!/^[a-f0-9-]{36}$/i.test(data.key||'')||!Array.isArray(data.items)||!data.items.length||data.items.length>15)throw fail(400,'Проверьте корзину');
   const existing=db.prepare('SELECT id,status FROM orders WHERE request_key=?').get(data.key);
   if(existing)return json(res,200,existing);
   const now=Date.now();
   for(const [ip,entry] of rate)if(now-entry.start>60000)rate.delete(ip);
   const ip=req.socket.remoteAddress;
   const entry=rate.get(ip)||{start:now,count:0};rate.set(ip,entry);
   if(++entry.count>20)throw fail(429,'Попробуйте через минуту');
   const name=clean(data.name,80),phone=normalizeBelarusPhone(data.phone),telegram=clean(data.telegram,64),comment=clean(data.comment,500);
   if(!name)throw fail(400,'Укажите имя');
   if(!phone)throw fail(400,'Укажите полный номер Беларуси в формате +375 (29) 123-45-67');
   const variants=new Map(active().flatMap(p=>p.variants.map(v=>[v.id,{...v,name:p.name,currency:p.currency}])));
   const seen=new Set();
   const items=data.items.map(i=>{
    if(!i||!Number.isInteger(i.quantity)||i.quantity<1||i.quantity>9||seen.has(i.id))throw fail(400,'Проверьте количество');
    seen.add(i.id);
    const v=variants.get(i.id);
    if(!v||i.price!==v.price||i.currency!==v.currency)throw fail(409,'Цена или состав изменились. Проверьте обновлённую корзину.');
    return {id:v.id,name:v.name,label:v.label,price:v.price,currency:v.currency,quantity:i.quantity};
   });
   const currency=items[0].currency;
   const total=items.reduce((sum,i)=>sum+i.price*i.quantity,0);
   const id=Number(db.prepare("INSERT INTO orders(request_key,data,status) VALUES (?,?,'pending')").run(data.key,JSON.stringify({name,phone,telegram,comment,items,total,currency})).lastInsertRowid);
   await deliver(id);
   return json(res,201,db.prepare('SELECT id,status FROM orders WHERE id=?').get(id));
  }
  if(req.method!=='GET')return json(res,404,{error:'Страница не найдена'});
  if(path==='/media/airpods-studio.png' && !live){
   let render;
   try{render=readFileSync('data/airpods-studio/airpods-pro-3.png');}catch{return json(res,404,{error:'Рендер не найден'});}
   res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'no-store'});
   return res.end(render);
  }
  if(path==='/airpods-studio' && live)return json(res,404,{error:'Страница не найдена'});
  const files={'/style.css':['style.css','text/css'],'/admin':['admin.html','text/html'],'/admin.js':['admin.js','text/javascript']};
  const file=files[path];
  if(file){
   res.writeHead(200,{'Content-Type':file[1]+'; charset=utf-8'});return res.end(readFileSync(file[0]));
  }
  if(/^\/_astro\/[a-zA-Z0-9_.-]+$/.test(path)||/^\/media\/[a-z0-9-]+\.(?:webp|woff2)$/.test(path)){
   const type=path.endsWith('.woff2')?'font/woff2':path.endsWith('.webp')?'image/webp':path.endsWith('.css')?'text/css':'text/javascript';
   let asset;
   try{asset=readFileSync('dist/client'+path);}catch{return json(res,404,{error:'?????? ?? ??????'});}
   res.writeHead(200,{'Content-Type':type,'Cache-Control':path.startsWith('/media/')?'public, max-age=3600':'public, max-age=31536000, immutable'});
   return res.end(asset);
  }
  return await astro(req,res,()=>json(res,404,{error:'???????? ?? ???????'}));
 }catch(error){if(!error.status)console.error(error.message);json(res,error.status||500,{error:error.status?error.message:'Ошибка сервера'});}
});
server.listen(Number(env.PORT||4321),env.HOST||'127.0.0.1',()=>console.log('BV13 ready on port '+server.address().port));
