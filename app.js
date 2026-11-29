const root=document.querySelector('#app');
import {formatBelarusPhone,normalizeBelarusPhone} from './phone.js';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=k=>{try{return JSON.parse(localStorage.getItem(k))||[];}catch{return [];}};
let cart=read('cart'),comparison=read('comparison'),products=[],demo=false,requestKey;
const path=location.pathname;
const price=n=>new Intl.NumberFormat('ru',{style:'currency',currency:'USD',currencyDisplay:'code',maximumFractionDigits:2,minimumFractionDigits:0}).format(n);
const compareDock=document.querySelector('#compare-dock');
const save=()=>{
 localStorage.setItem('cart',JSON.stringify(cart));
 localStorage.setItem('comparison',JSON.stringify(comparison));
 document.querySelector('#count').textContent=cart.reduce((n,i)=>n+i.quantity,0)||'';
 compareDock.hidden=path==='/compare'||!comparison.length;
 compareDock.querySelector('b').textContent=comparison.length;
};
const notice=()=>demo?'<p class="notice">Демо. Цены из Telegram отмечены ссылкой на пост. Остальные цены тестовые.</p>':'';
const illustratedModels=new Set([
 'iphone-16','iphone-16-plus','iphone-16-pro','iphone-17','iphone-17-pro','iphone-17-pro-max',
 'iphone-18-pro','iphone-18-pro-max','iphone-duo','ipad-air','macbook-air','airpods-pro-3',
 'macbook-air-15','macbook-pro-14','mac-mini','ipad-a16','ipad-mini','ipad-pro','airpods-3','airpods-4','airpods-max',
]);
const studioModels=new Set(['airpods-pro-3','iphone-17','iphone-17-pro','iphone-17-pro-max']);
const iPadPhotos={'ipad-a16':'ipad-a16-front','ipad-air':'ipad-air-2025'};
const imageUrl=p=>illustratedModels.has(p.id)
 ? '/media/'+(iPadPhotos[p.id]??p.id+(studioModels.has(p.id)?'-studio':''))+'.webp'
 : '';
const art=(p,decorative=false)=>imageUrl(p)
 ? '<div class="art" data-family="'+escape(p.category)+'" data-model="'+escape(p.id)+'"><img loading="lazy" decoding="async" src="'+imageUrl(p)+'" alt="'+(decorative?'':escape(p.name))+'"></div>'
 : '';
const productPrice=p=>p.variants.length?'от '+price(Math.min(...p.variants.map(v=>v.price))):'Цена по запросу';
const source=p=>{
 const label=(p.source?'Прайс BV13':demo?'Демо-прайс BV13':'Прайс BV13')+(p.checkedAt?' · '+escape(p.checkedAt):'');
 const reference=p.source?'<a href="'+escape(p.source)+'" target="_blank" rel="noopener noreferrer">'+label+'</a>':label;
 return '<p class="price-source">'+reference+'<br>Цену и наличие подтвердит продавец.</p>';
};

const ribbon=()=>'<p role="status" id="message"></p>';
const cards=items=>items.map(p=>`<article class="card product-card">
 <a href="/product/${p.id}">${art(p,true)}<h3>${escape(p.name)}</h3></a>
 <p class="price">${productPrice(p)}</p>${source(p)}
 <div class="card-actions">
  ${p.variants.length?'<button class="card-buy" data-quick="'+p.id+'">В корзину</button>':''}
  <button data-compare="${p.id}">${comparison.includes(p.id)?'Убрать из сравнения':'В сравнение'}</button>
 </div>
</article>`).join('')||'<p>Товары не найдены.</p>';
async function load(){const r=await fetch('/api/catalog');if(!r.ok)throw Error('Каталог временно недоступен');({products,demo}=await r.json());}
const matches=(product,query)=>query.toLowerCase().trim().split(/\s+/).every(term=>product.name.toLowerCase().includes(term)||product.category.toLowerCase().includes(term));
const searchDialog=document.querySelector('#store-search');
const searchQuery=document.querySelector('#store-query');
const searchResults=document.querySelector('#search-results');
function bindSuggestions(input,panel){
 const update=()=>{
  const query=input.value.trim();
  panel.hidden=!query;
  if(!query){panel.replaceChildren();return;}
  const featured=['iphone-duo','iphone-18-pro','iphone-18-pro-max'];
  const priority=p=>p.name.toLowerCase()===query.toLowerCase()?10:featured.includes(p.id)?3-featured.indexOf(p.id):0;
  const found=products.filter(p=>matches(p,query)).sort((a,b)=>priority(b)-priority(a)).slice(0,6);
  panel.innerHTML=found.length?found.map(p=>{
   const description=[p.specs['Чип'],p.specs['Экран']&&p.specs['Экран']+' дисплей'].filter(Boolean).join(' · ')||p.category;
   return `<a href="/product/${p.id}">
    ${imageUrl(p)?'<img src="'+imageUrl(p)+'" alt="" width="52" height="52">':'<span></span>'}
    <span><strong>${escape(p.name)}</strong><small>${escape(description)}</small></span>
    <span class="suggestion-price">${productPrice(p)}</span>
   </a>`;
  }).join(''):'<p>По этому запросу ничего не найдено.</p>';
 };
 input.addEventListener('input',update);
 input.addEventListener('focus',update);
 input.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'&&!panel.hidden&&panel.querySelector('a')){e.preventDefault();panel.querySelector('a').focus();}
 });
 panel.addEventListener('keydown',e=>{
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  const links=[...panel.querySelectorAll('a')],at=links.indexOf(document.activeElement);
  e.preventDefault();
  if(e.key==='ArrowUp'&&at===0)input.focus();
  else links[(at+(e.key==='ArrowDown'?1:-1)+links.length)%links.length]?.focus();
 });
 const container=input.closest('.collection-actions');
 if(container){
  container.addEventListener('focusout',e=>{if(!container.contains(e.relatedTarget))panel.hidden=true;});
  container.addEventListener('keydown',e=>{if(e.key==='Escape'){input.focus();panel.hidden=true;}});
 }
 return update;
}
const updateModalSearch=bindSuggestions(searchQuery,searchResults);
const homeQuery=document.querySelector('#home-query');
const updateHomeSearch=homeQuery?bindSuggestions(homeQuery,document.querySelector('#home-suggestions')):null;
document.querySelector('#open-search').addEventListener('click',()=>{
 searchDialog.showModal();
 searchQuery.focus();
 updateModalSearch();
});
document.querySelector('#close-search').addEventListener('click',()=>searchDialog.close());
function home(){
 const content=root.querySelector('#content');
 const featured=['iphone-18-pro','airpods-pro-3','macbook-air','ipad-air'].map(id=>products.find(p=>p.id===id)).filter(Boolean);
 content.classList.add('featured-section');
 content.innerHTML='<div class="section-heading"><h2>Техника Apple</h2><a class="button primary collection-all" href="/catalog">Весь каталог</a></div>'+
  notice()+ribbon()+'<div class="grid">'+cards(featured.length?featured:products.slice(0,4))+'</div>';
}
function catalog(){
 const cats=[...new Set(products.map(p=>p.category))];
 root.innerHTML='<section class="shell catalog-page"><div class="section-heading"><div><h1><em>Каталог</em></h1><p>Сравните модели и выберите нужную комплектацию.</p></div></div>'+
  notice()+'<div class="filters"><input id="search" type="search" placeholder="Название модели" aria-label="Поиск по названию"><select id="category" aria-label="Категория"><option value="">Все категории</option>'+
  cats.map(c=>'<option>'+escape(c)+'</option>').join('')+'</select><select id="sort" aria-label="Сортировка"><option value="">По умолчанию</option><option value="asc">Сначала дешевле</option><option value="desc">Сначала дороже</option></select></div>'+
  '<p id="catalog-count" role="status"></p>'+ribbon()+'<div id="results" class="grid"></div></section>';
 const search=root.querySelector('#search'),category=root.querySelector('#category'),sort=root.querySelector('#sort');
 const results=root.querySelector('#results');
 const categoryLinks=[...document.querySelectorAll('[data-category-link]')];
 const redraw=(animate=false)=>{
  const found=products.filter(p=>(!category.value||category.value===p.category)&&matches(p,search.value));
  const min=p=>Math.min(Infinity,...p.variants.map(v=>v.price));
  if(sort.value)found.sort((a,b)=>(min(a)-min(b))*(sort.value==='asc'?1:-1));
  root.querySelector('#catalog-count').textContent='Найдено: '+found.length;
  results.classList.toggle('category-arrival',animate);
  results.innerHTML=cards(found);
  for(const link of categoryLinks){
   if(link.dataset.categoryLink===category.value)link.setAttribute('aria-current','page');
   else link.removeAttribute('aria-current');
  }
 };
 const readCategory=(animate=false)=>{
  const params=new URLSearchParams(location.search);
  search.value=params.get('q')||'';
  const requested=params.get('category');
  category.value=cats.includes(requested)?requested:'';
  sort.value='';
  redraw(animate||Boolean(requested));
 };
 root.querySelector('.filters').addEventListener('input',event=>redraw(event.target===category));
 for(const link of categoryLinks)link.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  if(link.href!==location.href)history.pushState(null,'',link.href);
  readCategory(true);
 });
 window.addEventListener('popstate',()=>readCategory(true));
 readCategory();
}
function product(){
 const p=products.find(x=>x.id===path.split('/').at(-1));
 if(!p){
  root.innerHTML='<section class="shell"><h2>Модель недоступна</h2><a href="/catalog">В каталог</a></section>';
  return;
 }
 const priorities={
  Mac:['Матрица','Чип','Память','Накопитель'],
  iPad:['Экран','Чип','Стилус'],
  iPhone:['Экран','Чип','Воспроизведение видео'],
  AirPods:['Шумоподавление','Прослушивание','Защита'],
 };
 const featured=(priorities[p.category]||[]).filter(label=>p.specs[label]).slice(0,3);
 const featureSpecs=(featured.length?featured:Object.keys(p.specs).slice(0,3));
 const specRow=([label,value])=>'<div><dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd></div>';
 const overview=featureSpecs.map(label=>specRow([label,p.specs[label]])).join('');
 const detailed=Object.entries(p.specs).filter(([label])=>!featureSpecs.includes(label)&&(label!=='Вес'||p.category!=='Mac')).map(specRow).join('');
 const variants=p.variants.map(v=>'<option value="'+v.id+'">'+escape(v.label)+' · '+price(v.price)+'</option>').join('');
 root.innerHTML=`<section class="shell split product-detail">
  <div class="card product-gallery">${art(p)}</div>
  <div class="product-info">
   <p class="eyebrow">${escape(p.category)}</p><h1>${escape(p.name)}</h1>
   ${overview?'<dl class="product-specs">'+overview+'</dl>':''}
   ${variants?'<label class="variant-label">Комплектация<select id="variant">'+variants+'</select></label>':'<p>Наличие уточняется.</p>'}
   <div class="product-actions">
    ${variants?'<button class="primary" data-add>В корзину</button>':''}
    <button data-compare="${p.id}">${comparison.includes(p.id)?'Убрать из сравнения':'В сравнение'}</button>
   </div>
   ${ribbon()}${source(p)}
  </div>
 </section>
 ${detailed?'<section class="shell product-spec-detail" aria-labelledby="product-spec-title"><h2 id="product-spec-title">Характеристики</h2><dl>'+detailed+'</dl>'+
  (p.appleSpecUrl?'<a class="underlink" href="'+escape(p.appleSpecUrl)+'">Спецификации Apple</a>':'')+'</section>':''}`;
}
function comparisonAdvantage(models,key){
 const lower=key==='Вес';
 if(models.length<2||(!lower&&key!=='Экран'))return null;
 const values=models.map(model=>{
  const value=String(model.specs[key]??'').trim();
  const match=value.match(lower?/^(\d+(?:[.,]\d+)?)\s*(кг|г)$/u:/^(\d+(?:[.,]\d+)?)\s*[″"]$/u);
  return match?Number(match[1].replace(',','.'))*(match[2]==='кг'?1000:1):NaN;
 });
 if(!values.every(Number.isFinite))return null;
 const best=lower?Math.min(...values):Math.max(...values);
 if(values.filter(value=>value===best).length!==1)return null;
 return {id:models[values.indexOf(best)].id,label:lower?'Меньше вес':'Больше экран'};
}
function compare(only=false){
 const selected=comparison.map(id=>products.find(p=>p.id===id)).filter(Boolean);
 const keys=[...new Set(selected.flatMap(p=>Object.keys(p.specs)))].filter(k=>!only||new Set(selected.map(p=>p.specs[k])).size>1);
 const summary=keys.filter(k=>selected.every(p=>p.specs[k])&&new Set(selected.map(p=>p.specs[k])).size>1).slice(0,4).map(k=>'<li>'+escape(k)+' — '+selected.map(p=>escape(p.name)+': '+escape(p.specs[k])).join(' · ')+'</li>').join('');
 const tableHead=selected.map(p=>`<th scope="col"><div class="compare-model">
  <a href="/product/${p.id}">${art(p,true)}<span>${escape(p.name)}</span></a>
  <button data-compare="${p.id}" aria-label="Убрать ${escape(p.name)}">Убрать</button>
 </div></th>`).join('');
 const tableRows=keys.map(key=>{
  const best=comparisonAdvantage(selected,key);
  return '<tr><th scope="row">'+escape(key)+'</th>'+selected.map(p=>{
   const highlight=best?.id===p.id;
   return '<td'+(highlight?' class="compare-best"':'')+'>'+escape(p.specs[key]??'Нет данных')+
    (highlight?'<small>'+best.label+'</small>':'')+'</td>';
  }).join('')+'</tr>';
 }).join('');
 root.innerHTML='<section class="shell comparison-page"><h1>Сравнение моделей</h1>'+
  (selected.length<2?'<p>Добавьте две или три модели одной категории.</p><a class="button" href="/catalog">В каталог</a>':
   '<div class="compare-tools"><label><input type="checkbox" id="differences" '+(only?'checked':'')+'> Только различия</label><a href="/catalog">Добавить модель</a></div>'+
   '<div class="table comparison-table" tabindex="0" aria-label="Таблица характеристик"><table><thead><tr><th scope="col">Характеристика</th>'+tableHead+'</tr></thead><tbody>'+tableRows+'</tbody></table></div>'+
   (summary?'<div class="compare-summary"><h2>Главные различия</h2><ul>'+summary+'</ul></div>':''))+
  (selected.length===1?'<p class="compare-single">'+escape(selected[0].name)+' <button data-compare="'+selected[0].id+'">Убрать</button></p>':'')+'</section>';
 root.querySelector('#differences')?.addEventListener('change',e=>compare(e.target.checked));
}
const lookup=()=>new Map(products.flatMap(p=>p.variants.map(v=>[v.id,{...v,name:p.name,currency:p.currency,image:imageUrl(p)}])));
const basketTotal=variants=>cart.reduce((sum,item)=>sum+(variants.get(item.id)?.price||0)*item.quantity,0);
let orderSending=false;
function basketItem(item,variant){
 return `<article class="card basket-item" data-basket-item="${item.id}">
  <div class="basket-item-copy"><strong>${escape(variant?.name||'Позиция недоступна')}</strong><p>${escape(variant?.label||'')}</p>
   ${variant?'<span data-line-total>'+price(variant.price*item.quantity)+'</span>':''}
  </div>
  <div class="basket-item-controls">
   ${variant?`<div class="quantity-stepper" role="group" aria-label="Количество: ${escape(variant.name)}">
    <button type="button" data-step="-1" aria-label="Уменьшить количество" ${item.quantity<=1?'disabled':''}>−</button>
    <output aria-label="Количество" aria-live="polite">${item.quantity}</output>
    <button type="button" data-step="1" aria-label="Увеличить количество" ${item.quantity>=9?'disabled':''}>+</button>
   </div>`:''}
   <button type="button" data-remove="${item.id}">Удалить</button>
  </div>
 </article>`;
}
function basket(message='',fields={}){
 const variants=lookup();
 const background=cart.map(item=>variants.get(item.id)?.image).filter(Boolean).at(-1);
 root.classList.add('checkout-stage');
 root.innerHTML=`<section class="shell checkout-page">
  ${background?'<div class="checkout-art" aria-hidden="true"><img src="'+background+'" alt="" decoding="async"></div>':''}
  <h1 tabindex="-1">Корзина</h1>${notice()}<p class="notice" id="order-status" role="status">${escape(message)}</p>
  ${cart.length?`<div class="split checkout-layout">
   <div class="basket-items">
    ${cart.map(item=>basketItem(item,variants.get(item.id))).join('')}
    <div class="basket-total"><span>Итого</span><strong id="basket-total">${price(basketTotal(variants))}</strong></div>
   </div>
   <form id="order" class="card checkout-form">
    <h3>Контакты для заявки</h3>
    <label>Имя<input name="name" autocomplete="name" placeholder="Как к вам обращаться" maxlength="80" required></label>
    <label>Телефон<input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+375 (29) 123-45-67" aria-describedby="order-phone-hint" maxlength="32" required>
     <small id="order-phone-hint">Белорусский номер с кодом +375</small>
    </label>
    <label>Ник в Telegram<input name="telegram" placeholder="@username" aria-describedby="order-telegram-hint" maxlength="64">
     <small id="order-telegram-hint">Необязательно. Укажите ник, если удобнее связаться в Telegram.</small>
    </label>
    <label>Комментарий<textarea name="comment" placeholder="Например, удобное время для связи" maxlength="500" rows="3"></textarea></label>
    <p>Продавец получит контакты и свяжется с вами для подтверждения заказа.</p>
    <button class="primary">Отправить заявку</button>
   </form>
  </div>`:'<p>В корзине пока нет товаров.</p><a class="button" href="/catalog">В каталог</a>'}
 </section>`;
 const form=root.querySelector('#order');
 if(!form)return;
 for(const [k,v] of Object.entries(fields))form.elements[k].value=v;
 const phone=form.elements.phone;
 phone.value=formatBelarusPhone(phone.value);
 phone.addEventListener('beforeinput',e=>{
  const caret=phone.selectionStart;
  if(e.inputType!=='deleteContentBackward'||caret!==phone.selectionEnd||caret<=5||/\d/.test(phone.value[caret-1]))return;
  let previous=caret-1;
  while(previous>=5&&!/\d/.test(phone.value[previous]))previous--;
  if(previous<5)return;
  e.preventDefault();
  phone.setRangeText('',previous,caret,'end');
  phone.dispatchEvent(new Event('input',{bubbles:true}));
 });
 phone.addEventListener('input',()=>{
  phone.setCustomValidity('');
  const input=phone.value;
  const digitsAfterCaret=input.slice(phone.selectionStart).replace(/\D/g,'').length;
  const formatted=formatBelarusPhone(input);
  if(formatted===input)return;
  phone.value=formatted;
  let cursor=formatted.length,remaining=digitsAfterCaret;
  while(cursor>5&&remaining>0)if(/\d/.test(formatted[--cursor]))remaining--;
  phone.setSelectionRange(cursor,cursor);
 });
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(orderSending)return;
  const values=Object.fromEntries(new FormData(form));
  values.phone=normalizeBelarusPhone(values.phone);
  if(!values.phone){
   phone.setCustomValidity('Введите полный номер Беларуси: +375 (29) 123-45-67');
   phone.reportValidity();
   return;
  }
  orderSending=true;
  const submit=form.querySelector('button');submit.disabled=true;
  form.setAttribute('aria-busy','true');
  try{
   const items=cart.map(i=>({...i,price:variants.get(i.id)?.price,currency:variants.get(i.id)?.currency}));
   requestKey ||= crypto.randomUUID();
   const response=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...values,items,key:requestKey})});
   const result=await response.json();
   if(response.status===409){await load();cart=cart.filter(i=>lookup().has(i.id));save();requestKey=null;return basket(result.error,values);}
   if(!response.ok)throw Error(result.error);
   cart=[];save();requestKey=null;basket('Заявка №'+result.id+' сохранена.');
   const confirmation=document.querySelector('#order-success');
   const note=confirmation.querySelector('.order-success-note');
   note.hidden=result.status!=='demo';
   note.textContent=result.status==='demo'?'В деморежиме заявка сохранена без отправки в Telegram.':'';
   confirmation.addEventListener('close',()=>root.querySelector('.checkout-page h1')?.focus(),{once:true});
   confirmation.showModal();
  }catch(error){root.querySelector('#order-status').textContent=error.message;submit.disabled=false;}
  finally{orderSending=false;form.removeAttribute('aria-busy');}
 });
}
function addToCart(id,button){
 const item=cart.find(i=>i.id===id);
 const reachedLimit=item?.quantity>=9;
 if(!reachedLimit){
  if(item)item.quantity++;
  else cart.push({id,quantity:1});
  save();
 }
 const status=root.querySelector('#message');
 if(status){
  status.textContent=reachedLimit?'В корзине уже 9 штук.':'Добавлено в корзину. ';
  if(!reachedLimit){
   const link=document.createElement('a');link.href='/cart';link.textContent='Открыть корзину';status.append(link);
  }
 }
 if(button&&!reachedLimit){
  button.textContent='Добавлено';
  setTimeout(()=>{button.textContent='В корзину';},1300);
 }
}
const quickBuy=document.querySelector('#quick-buy');
const quickVariant=document.querySelector('#quick-variant');
let quickButton=null;
document.querySelector('#close-quick-buy').addEventListener('click',()=>quickBuy.close());
document.querySelector('#quick-form').addEventListener('submit',e=>{
 e.preventDefault();
 if(!quickVariant.value)return;
 addToCart(quickVariant.value,quickButton);
 quickBuy.close();
});
root.addEventListener('click',e=>{
 const button=e.target.closest('button');if(!button)return;
 const id=button.dataset.compare;
 if(id){
  const p=products.find(p=>p.id===id),first=products.find(p=>p.id===comparison[0]);
  let error='';
  if(comparison.includes(id))comparison=comparison.filter(x=>x!==id);
  else if(first&&first.category!==p.category)error='Выберите модели одной категории.';
  else if(comparison.length>=3)error='Можно сравнить до трёх моделей.';
  else comparison.push(id);
  save();
  if(path==='/compare')return compare(root.querySelector('#differences')?.checked);
  root.querySelector('#message').textContent=error;
  for(const b of root.querySelectorAll('[data-compare]'))if(b.dataset.compare===id)b.textContent=comparison.includes(id)?'Убрать из сравнения':'В сравнение';
 }
 if('add' in button.dataset)addToCart(root.querySelector('#variant').value,button);
 if(button.dataset.quick){
  const p=products.find(model=>model.id===button.dataset.quick);
  if(p.variants.length===1)addToCart(p.variants[0].id,button);
  else{
   quickButton=button;
   document.querySelector('#quick-buy-title').textContent=p.name;
   quickVariant.replaceChildren(...p.variants.map(v=>new Option(v.label+' · '+price(v.price),v.id)));
   quickBuy.showModal();
  }
 }
 if(button.dataset.step&&!orderSending){
  const row=button.closest('[data-basket-item]');
  const item=cart.find(i=>i.id===row.dataset.basketItem);
  item.quantity=Math.min(9,Math.max(1,item.quantity+Number(button.dataset.step)));
  const variants=lookup();
  row.querySelector('output').value=item.quantity;
  row.querySelector('[data-step="-1"]').disabled=item.quantity===1;
  row.querySelector('[data-step="1"]').disabled=item.quantity===9;
  if(button.disabled)row.querySelector('[data-step]:not(:disabled)').focus();
  row.querySelector('[data-line-total]').textContent=price(variants.get(item.id).price*item.quantity);
  root.querySelector('#basket-total').textContent=price(basketTotal(variants));
  requestKey=null;save();
 }
 if(button.dataset.remove&&!orderSending){
  const fields=Object.fromEntries(new FormData(root.querySelector('#order')));
  cart=cart.filter(i=>i.id!==button.dataset.remove);requestKey=null;save();basket('',fields);
 }
});
const meter=document.querySelector('.scroll-meter');
if(meter){
 const footer=document.querySelector('.store-footer');
 const updateMeter=()=>{
  meter.style.setProperty('--scroll-progress',Math.max(0,Math.min(1,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))));
  const bounds=footer.getBoundingClientRect();
  const visible=Math.max(0,Math.min(bounds.height,innerHeight-bounds.top));
  compareDock.style.setProperty('--footer-offset',visible+'px');
 };
 addEventListener('scroll',updateMeter,{passive:true});
 addEventListener('resize',updateMeter);
 const layoutObserver=new ResizeObserver(updateMeter);
 layoutObserver.observe(document.body);
 layoutObserver.observe(footer);
 updateMeter();
}
if(path==='/' && !matchMedia('(prefers-reduced-motion: reduce)').matches){
 import('./scene.js').then(({mountScene})=>mountScene(root.querySelector('.stage'))).catch(console.warn);
}
try{
 await load();comparison=comparison.filter(id=>products.some(p=>p.id===id));save();
 if(path==='/catalog')catalog();else if(path==='/compare')compare();else if(path==='/cart')basket();else if(path.startsWith('/product/'))product();else home();
 if(searchDialog.open)updateModalSearch();
 if(document.activeElement===homeQuery)updateHomeSearch?.();
}catch(error){(root.querySelector('#content')||root).textContent=error.message;}

