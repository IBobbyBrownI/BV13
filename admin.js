const editor=document.querySelector('#editor'), list=document.querySelector('#products'), rows=document.querySelector('#variants'), status=document.querySelector('#status');
let products=[];
const el=(name,text)=>Object.assign(document.createElement(name),{textContent:text});
async function api(path,data){
 const response=await fetch('/api/admin'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
 const result=await response.json();
 if(!response.ok)throw Error(result.error);
 return result;
}
function variant(data={}){
 const row=el('div','');row.className='card';
 for(const [key,title] of [['id','ID варианта'],['label','Комплектация'],['price','Цена'],['published','Опубликовать']]){
  const label=el('label',title), input=el('input','');input.name=key;
  if(key==='published'){input.type='checkbox';input.checked=data[key]!==false;}
  else{input.required=true;input.value=data[key]??'';if(key==='price'){input.type='number';input.min='1';}}
  label.append(input);row.append(label);
 }
 const remove=el('button','Удалить вариант');remove.type='button';remove.onclick=()=>row.remove();row.append(remove);rows.append(row);
}
function edit(){
 const p=products.find(x=>x.id===list.value);
 editor.reset();
 for(const key of ['id','name','category','currency','source','checkedAt'])if(p?.[key])editor.elements[key].value=p[key];
 editor.elements.id.readOnly=Boolean(p);
 editor.elements.published.checked=p?.published!==false;
 editor.elements.specs.value=Object.entries(p?.specs||{}).map(([k,v])=>k+': '+v).join('\n');
 rows.replaceChildren();for(const v of p?.variants||[{}])variant(v);
}
async function refresh(id=''){
 const data=await api('');products=data.products;
 list.replaceChildren(new Option('Новая модель',''),...products.map(p=>new Option(p.name,p.id)));list.value=id;edit();
 const target=document.querySelector('#orders');
 target.replaceChildren(...data.orders.map(o=>{
  const item=el('article','');item.className='card';
  item.append(el('h3','№'+o.id+' · '+({sent:'Доставлена',failed:'Ошибка отправки',pending:'В очереди',sending:'Отправляется',demo:'Демо'}[o.status]||o.status)),el('p',[o.data.name,o.data.phone,o.data.telegram,o.data.comment].filter(Boolean).join(' · ')),el('p',o.data.items.map(i=>i.name+' '+i.label+' × '+i.quantity).join(', ')),el('p',o.data.total+' '+o.data.currency));
  if(o.status==='failed'){const retry=el('button','Повторить отправку');retry.onclick=async()=>{retry.disabled=true;try{await api('/retry',{id:o.id});await refresh(list.value);}catch(error){status.textContent=error.message;retry.disabled=false;}};item.append(retry);}
  return item;
 }));
}
list.onchange=edit;document.querySelector('#add-variant').onclick=()=>variant();
editor.onsubmit=async e=>{
 e.preventDefault();
 try{
  const values=Object.fromEntries(new FormData(editor));
  const specs={};
  for(const line of values.specs.split('\n').filter(s=>s.trim())){const i=line.indexOf(':');if(i<1)throw Error('Формат характеристики: название: значение');specs[line.slice(0,i).trim()]=line.slice(i+1).trim();}
  const variants=[...rows.children].map(row=>Object.fromEntries([...row.querySelectorAll('input')].map(input=>[input.name,input.type==='checkbox'?input.checked:input.type==='number'?input.valueAsNumber:input.value])));
  await api('/product',{...products.find(p=>p.id===values.id),...values,specs,variants,published:editor.elements.published.checked});
  await refresh(values.id);status.textContent='Сохранено';
 }catch(error){status.textContent=error.message;}
};
refresh().catch(error=>{status.textContent=error.message;});
