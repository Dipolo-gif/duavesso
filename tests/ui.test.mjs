import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
const html=await readFile(new URL('../dist/index.html',import.meta.url),'utf8');
const commerce=(await readFile(new URL('../dist/commerce.js',import.meta.url),'utf8')).replaceAll('export ','');
const api=(await readFile(new URL('../dist/api.js',import.meta.url),'utf8')).replaceAll('export ','');
const placement=(await readFile(new URL('../dist/studio-placement.js',import.meta.url),'utf8')).replaceAll('export ','');
const brands=(await readFile(new URL('../dist/brands.js',import.meta.url),'utf8')).replaceAll('export ','');
const theme=(await readFile(new URL('../dist/brand-theme.js',import.meta.url),'utf8')).replaceAll('export ','');
const picker=(await readFile(new URL('../dist/color-picker.js',import.meta.url),'utf8')).replaceAll('export ','');
const charts=(await readFile(new URL('../dist/charts.js',import.meta.url),'utf8')).replaceAll('export ','');
const pages=(await readFile(new URL('../dist/pages.js',import.meta.url),'utf8')).replace(/^import .*?;\r?\n/gm,'').replaceAll('export ','');
const app=(await readFile(new URL('../dist/app.js',import.meta.url),'utf8')).replace(/^import .*?;\r?\n/gm,'');
// path: abre o site já nesse endereço, com a página gerada correspondente (ex.: /produto/simples).
// catalog: 'archive' (padrão) usa as peças arquivadas como exemplo de compra; 'live' é a loja como está (coleção Marileus); 'empty' é a loja entre coleções (sem peças).
async function setup(storage={},fetchStub,{reducedMotion=true,path='/',catalog='archive'}={}){
 const file=path==='/'||path.startsWith('/#')||!/^\/[a-z]/.test(path)?null:new URL(`../dist${path.split(/[?#]/)[0]}.html`,import.meta.url);
 const page=file?await readFile(file,'utf8').catch(()=>readFile(new URL('../dist/404.html',import.meta.url),'utf8')):html;
 const dom=new JSDOM(page,{url:'http://localhost'+path,runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window;
 w.scrollTo=()=>{};w.matchMedia=()=>({matches:reducedMotion});w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
 Object.defineProperty(w.document,'fonts',{value:{ready:Promise.resolve()}});
 w.Image=class {width=1000;height=1000;set src(value){this._src=value;queueMicrotask(()=>this.onload?.());}get src(){return this._src;}};
 w.HTMLCanvasElement.prototype.getContext=()=>({clearRect(){},drawImage(){},save(){},translate(){},rotate(){},scale(){},beginPath(){},rect(){},clip(){},measureText(t){return {width:t.length*45};},fillText(){},restore(){},setLineDash(){},strokeRect(){},fillRect(){},roundRect(){},fill(){},stroke(){}});
 w.HTMLCanvasElement.prototype.toDataURL=()=> 'data:image/jpeg;base64,AA==';
 w.HTMLCanvasElement.prototype.toBlob=function(cb){cb(new w.Blob(['test'],{type:'image/png'}));};
 for(const [key,value] of Object.entries(storage))w.localStorage.setItem(key,JSON.stringify(value));
 const registry=new Map();
 Object.defineProperty(w.document,'modelContext',{value:{registerTool(tool){registry.set(tool.name,tool);}}});
 if(fetchStub)w.fetch=fetchStub;
 w.eval(commerce+'\n'+(catalog==='archive'?'setProducts(ARCHIVE);\n':catalog==='empty'?'setProducts([]);\n':'')+api+'\n'+placement+'\n'+brands+'\n'+theme+'\n'+picker+'\n'+charts+'\n'+pages+'\nconst esc=escapeHTML;\n'+app);
 await new Promise(resolve=>setTimeout(resolve,10));
 return {dom,w,doc:w.document,registry,click(selector){const e=w.document.querySelector(selector);assert(e,`Missing ${selector}`);e.click();},close(){dom.window.close();}};
}
test('catalog filters and product selection feed the same persisted cart',async()=>{
 const s=await setup();try{
 assert.deepEqual([...s.doc.querySelectorAll('#shop-view > section:not([hidden])')].map(x=>x.id),['inicio','edicoes','novidades','promocoes','marcas-home','colecao','estudio-home','sobre'],'com peças, a ordem de loja');
 assert.equal(s.doc.querySelectorAll('#product-grid .product-card').length,6,'Todas as camisas: as 6 peças da Marileus');
 assert.equal(s.doc.querySelector('[data-filter="essential"]'),null,'aba Essenciais removida');
 assert.deepEqual([...s.doc.querySelectorAll('#filters [data-filter]')].map(b=>b.textContent),['Todas','Promoções','Edição Geek'],'filtros: promoções e só as edições com peça');
 s.click('[data-filter="promo"]');assert.equal(s.doc.querySelectorAll('#product-grid .product-card').length,6,'10% em todas');
 s.click('[data-filter="ed:geek"]');assert.equal(s.doc.querySelectorAll('#product-grid .product-card').length,6,'Edição Geek: Marileus');
 assert.equal(s.doc.querySelectorAll('#new-row .product-card').length,6,'Novidades');assert.equal(s.doc.querySelectorAll('#promo-row .product-off').length,6,'selo de desconto nas promoções');
 assert.match(s.doc.querySelector('#product-grid .price').textContent,/R\$\s143,90/,'preço por');assert.match(s.doc.querySelector('#product-grid .price-was').textContent,/159,90/,'preço de riscado');
 s.click('[data-product="heavy-eclipse"]');assert(s.doc.querySelector('#product-dialog').open);
 assert(s.doc.querySelector('#add-product').disabled);
 s.click('[data-size="G"]');s.click('#add-product');
 assert(s.doc.querySelector('#cart-dialog').open);assert.equal(s.doc.querySelector('#cart-count').textContent,'1');
 const stored=JSON.parse(s.w.localStorage.getItem('duavesso.cart.v1'));assert.equal(stored[0].size,'G');assert.equal(stored[0].price,14390);
 s.click('[data-qty="1"]');assert.equal(s.doc.querySelector('#cart-count').textContent,'2');
 s.click('[data-remove]');assert.equal(s.doc.querySelector('#cart-count').textContent,'0');assert(s.doc.querySelector('#continue-shopping'));
 }finally{s.close();}
});
test('checkout confirms a simulated order and never persists contact or address',async()=>{
 const s=await setup();try{
 s.click('[data-product="heavy-avesso"]');s.click('[data-size="M"]');s.click('#add-product');s.click('#begin-checkout');s.click('#fill-demo');
 const form=s.doc.querySelector('#checkout-form');assert(form.checkValidity());
 const express=s.doc.querySelector('[value="express"]');express.checked=true;express.dispatchEvent(new s.w.Event('change',{bubbles:true}));
 form.dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));
 assert(s.doc.querySelector('#finish-order'));assert.equal(s.doc.querySelector('#cart-count').textContent,'0');
 const raw=s.w.localStorage.getItem('duavesso.orders.v1'),order=JSON.parse(raw)[0];assert.equal(order.total,16880);assert.equal(order.shipping,'express');assert.equal(order.items[0].size,'M');assert(!raw.includes('cliente@example.com'));assert(!raw.includes('Rua de Exemplo'));assert(!raw.includes('Cliente de Exemplo'));
 s.click('#finish-order');s.click('#view-orders');assert(s.doc.querySelector('#info-content').textContent.includes(order.id));
 }finally{s.close();}
});
test('customized variant includes snapshot and survives cart reload',async()=>{
 const s=await setup();let saved;try{
 s.w.location.hash='estudio';await new Promise(r=>setTimeout(r,10));assert.equal(s.doc.querySelector('#studio-view').hidden,false);
 s.doc.querySelector('#design-text').value='MINHA IDEIA';s.doc.querySelector('#design-size').value='GG';
 s.doc.querySelector('#design-form').dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,10));
 saved=JSON.parse(s.w.localStorage.getItem('duavesso.cart.v1'));assert.equal(saved[0].size,'GG');assert.equal(saved[0].design.prints[0].text,'MINHA IDEIA');assert.equal(saved[0].design.prints.length,1);assert(saved[0].preview.startsWith('data:image/jpeg'));assert.equal(saved[0].price,12990);
 }finally{s.close();}
 const r=await setup({'duavesso.cart.v1':saved});try{r.click('#open-cart');assert.equal(r.doc.querySelector('#cart-count').textContent,'1');assert(r.doc.querySelector('.cart-thumb img').src.startsWith('data:image/jpeg'));}finally{r.close();}
});
test('described print requires a brief, prices the design service and keeps the brief through reload',async()=>{
 const s=await setup();let saved;try{
 s.w.location.hash='estudio';await new Promise(r=>setTimeout(r,10));
 s.click('[data-mode="brief"]');assert.equal(s.doc.querySelector('#brief-fields').hidden,false);assert.equal(s.doc.querySelector('#create-fields').hidden,true);assert.equal(s.doc.querySelector('#custom-price').textContent,'R$ 149,90'.replace(' ',' '));
 const submit=()=>{s.doc.querySelector('#design-form').dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));return new Promise(r=>setTimeout(r,10));};
 s.doc.querySelector('#design-brief').value='curta';await submit();assert.equal(s.w.localStorage.getItem('duavesso.cart.v1'),null);
 s.doc.querySelector('#design-brief').value='Uma onda azul minimalista no peito com a frase sem pressa';s.doc.querySelector('#design-color').value='black';await submit();
 saved=JSON.parse(s.w.localStorage.getItem('duavesso.cart.v1'));assert.equal(saved[0].price,14990);assert.equal(saved[0].design.mode,'brief');assert(saved[0].design.brief.includes('onda azul'));assert.equal(saved[0].design.image,undefined);
 assert(s.doc.querySelector('#cart-content').textContent.includes('onda azul'));
 s.click('#reset-design');assert.equal(s.doc.querySelector('#brief-fields').hidden,true);assert.equal(s.doc.querySelector('#custom-price').textContent,'R$ 129,90'.replace(' ',' '));
 }finally{s.close();}
 const r=await setup({'duavesso.cart.v1':saved});try{r.click('#open-cart');assert.equal(r.doc.querySelector('.cart-item h3').textContent,'Sua camiseta · Estampa sob medida');assert(r.doc.querySelector('.brief-excerpt').textContent.includes('onda azul'));}finally{r.close();}
});
test('imperative tools register with schemas and reject invalid writes without changing cart',async()=>{
 const s=await setup();try{
 assert.equal(s.registry.size,2);const read=s.registry.get('read_duavesso_catalog_and_cart'),add=s.registry.get('add_duavesso_catalog_item_to_cart');
 assert.equal(read.annotations.readOnlyHint,true);assert.equal(add.inputSchema.required.length,2);
 assert.equal(read.execute({}).totals.count,0);assert.throws(()=>add.execute({productId:'heavy-avesso',size:'INVALID'}),/válidos/);assert.equal(read.execute({}).totals.count,0);
 const result=add.execute({productId:'heavy-avesso',size:'M'});assert.equal(result.added,true);assert.equal(read.execute({}).totals.count,1);assert.equal(s.doc.querySelector('#cart-count').textContent,'1');assert(s.doc.querySelector('#cart-dialog').open);
 }finally{s.close();}
});
test('the catalog stays local (stale server products ignored) and online checkout submits server-priced orders',async()=>{
 const calls=[];
 const fetchStub=async(url,init={})=>{
  calls.push({url:String(url),init});
  const json=(body,status=200)=>({ok:status<400,status,json:async()=>body});
  if(url.includes('/rest/v1/products'))return json([{id:'off-line',name:'Oversized Off Line',category:'graphic',color:'Preto lavado',base:'black',price_cents:12345,tag:'X',graphic:'OFF\nLINE.',graphic_class:'graphic-off',description:'d',print:'',fabric:'f',finish:'f',fit:'f',care:'c'}]);
  if(url.includes('/rest/v1/rpc/place_order'))return json({code:'AV-TEST-0001',status:'aguardando_pagamento',count:1,subtotal_cents:12345,delivery_cents:1490,total_cents:13835});
  if(url.includes('/rest/v1/rpc/get_order'))return json({code:'AV-TEST-0001',status:'em_producao',created_at:'2026-09-11T00:00:00Z',total_cents:13835,payment:'Pix',shipping:'standard',items:[{name:'Oversized Off Line',base:'black',size:'M',qty:1,unit_price_cents:12345}]});
  return json({message:'nope'},404);
 };
 const s=await setup({},fetchStub);try{
 await new Promise(r=>setTimeout(r,20));
 assert.equal(s.doc.querySelectorAll('#product-grid .product-card').length,6,'catálogo curado local (6 peças), não a tabela antiga do servidor');
 assert.equal(s.doc.querySelector('[data-product="off-line"]'),null,'produto antigo do servidor é ignorado');
 assert(s.doc.querySelector('[data-product="heavy-eclipse"]'),'produto local presente');
 s.click('[data-product="heavy-eclipse"]');s.click('[data-size="M"]');s.click('#add-product');s.click('#begin-checkout');
 assert.equal(s.doc.querySelector('#fill-demo'),null);
 const form=s.doc.querySelector('#checkout-form');
 for(const [k,v] of Object.entries({name:'Cliente Real',email:'cliente@example.com',cep:'60000-000',uf:'CE',city:'Fortaleza',address:'Rua Um',number:'10'}))form.elements.namedItem(k).value=v;
 form.dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,30));
 const order=calls.find(c=>c.url.includes('place_order'));assert(order);const body=JSON.parse(order.init.body);
 assert.deepEqual(body.p_items,[{kind:'catalog',product_id:'heavy-eclipse',base:'brown',size:'M',qty:1}]);assert.equal(body.p_customer.email,'cliente@example.com');
 assert(order.init.headers.apikey.startsWith('sb_publishable_'));
 assert(s.doc.querySelector('.order-id').textContent.includes('AV-TEST-0001'));assert.equal(s.doc.querySelector('#cart-count').textContent,'0');
 const raw=s.w.localStorage.getItem('duavesso.orders.v1');assert(raw.includes('AV-TEST-0001'));assert(!raw.includes('cliente@example.com'));
 s.click('#finish-order');s.click('#view-orders');
 const lookup=s.doc.querySelector('#order-lookup');assert(lookup);lookup.elements.namedItem('code').value='AV-TEST-0001';lookup.elements.namedItem('email').value='cliente@example.com';
 lookup.dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,20));
 assert(s.doc.querySelector('#lookup-result').textContent.includes('Em produção'));
 }finally{s.close();}
});
test('produto de fotos: card com 3 poses e modal com galeria das 3',async()=>{
 const s=await setup();try{
 const card=s.doc.querySelector('[data-product="heavy-avesso"]');assert(card);
 assert(card.querySelector('.product-visual.poses'),'card usa poses (fotos reais)');
 assert.equal(card.querySelectorAll('.product-visual.poses .pose').length,3);
 assert.equal(card.querySelectorAll('.pose.is-active').length,1,'uma pose ativa por padrão');
 assert.equal(card.querySelector('.product-graphic'),null,'sem overlay de texto quando há foto');
 s.click('[data-product="heavy-avesso"]');
 assert(s.doc.querySelector('#product-detail .detail-gallery'),'modal abre com galeria');
 assert(s.doc.querySelector('#detail-main img'),'imagem principal presente');
 assert.equal(s.doc.querySelectorAll('#detail-thumbs .detail-thumb').length,3,'3 miniaturas de pose');
 assert.equal(s.doc.querySelectorAll('#detail-thumbs .detail-thumb.active').length,1,'uma miniatura ativa');
 s.click('#detail-thumbs [data-pose="2"]');
 assert(s.doc.querySelector('#detail-main .detail-slide.active img').getAttribute('src').includes('tee-porta-3'),'clicar na miniatura leva o carrossel para a foto certa');assert.equal(s.doc.querySelectorAll('#detail-main .detail-slide').length,3,'carrossel com as 3 fotos');assert.equal(s.doc.querySelector('#detail-count').textContent,'3 / 3','contador acompanha a foto');
 assert(s.doc.querySelector('#product-detail [data-size="M"]'),'ainda dá pra escolher tamanho');
 }finally{s.close();}
});
test('produto Simples: seletor de cor troca as fotos e a cor vai pro pedido',async()=>{
 const s=await setup();try{
 const card=s.doc.querySelector('[data-product="simples"]').closest('.product-card');assert(card,'card do Simples');
 assert.equal(card.querySelectorAll('.color-dots .color-dot').length,3,'3 bolinhas de cor no card');
 s.click('[data-product="simples"]');
 const sw=[...s.doc.querySelectorAll('.detail-swatch')];assert.equal(sw.length,3,'3 swatches no modal');
 const mainSrc=()=>s.doc.querySelector('#detail-main img').getAttribute('src');
 assert(mainSrc().includes('tee-simples-preto'),'começa no preto (padrão)');
 sw.find(b=>b.dataset.base==='brown').click();
 assert(mainSrc().includes('tee-simples-marrom'),'ao escolher marrom, a foto principal muda');
 assert.equal(s.doc.querySelector('#detail-color-name').textContent,'Marrom');
 assert.equal(s.doc.querySelectorAll('#detail-thumbs .detail-thumb')[0].querySelector('img').getAttribute('src').includes('tee-simples-marrom-1'),true,'miniaturas também trocam de cor');
 s.click('#product-detail [data-size="G"]');s.click('#add-product');
 const stored=JSON.parse(s.w.localStorage.getItem('duavesso.cart.v1'));
 assert.equal(stored[0].base,'brown');assert.equal(stored[0].color,'Marrom');assert.equal(stored[0].size,'G');assert.equal(stored[0].price,10790);
 assert.equal('variants' in stored[0],false,'não guarda o array de variantes na sacola');
 }finally{s.close();}
});
test('accounts: signup asks for confirmation, login updates header, account lists orders, checkout prefills, logout clears',async()=>{
 const calls=[];
 const fetchStub=async(url,init={})=>{
  calls.push({url:String(url),init});
  const json=(body,status=200)=>({ok:status<400,status,json:async()=>body});
  if(url.includes('/rest/v1/products'))return json([]);
  if(url.includes('/auth/v1/signup'))return json({id:'u1',email:'nova@example.com',user_metadata:{name:'Nova'}});
  if(url.includes('/auth/v1/token?grant_type=password')){const body=JSON.parse(init.body);if(body.password!=='senha1234')return json({error_code:'invalid_credentials',msg:'Invalid login credentials'},400);return json({access_token:'tok',refresh_token:'ref',expires_in:3600,user:{id:'u1',email:'nova@example.com',user_metadata:{name:'Nova Cliente'},app_metadata:{provider:'email'}}});}
  if(url.includes('/rest/v1/profiles'))return init.method==='PATCH'?json(null,204):json([{name:'Nova Cliente',cep:'60000-000',uf:'CE',city:'Fortaleza',address:'Rua Um, 10'}]);
  if(url.includes('/rest/v1/orders'))return json([{code:'AV-DB-1',status:'em_producao',created_at:'2026-09-11T00:00:00Z',total_cents:12480,payment:'Pix',shipping:'standard',order_items:[{name:'Essencial Preta',base:'black',size:'M',qty:1,unit_price_cents:8990}]}]);
  if(url.includes('/auth/v1/logout'))return json(null,204);
  return json({message:'nope'},404);
 };
 const s=await setup({},fetchStub);try{
 await new Promise(r=>setTimeout(r,20));
 assert.equal(s.doc.querySelector('#open-auth').hidden,false);assert.equal(s.doc.querySelector('#open-account').hidden,true);
 s.click('#open-auth');assert(s.doc.querySelector('#auth-dialog').open);s.click('[data-auth-tab="signup"]');
 const signup=s.doc.querySelector('#signup-form');signup.elements.namedItem('name').value='Nova';signup.elements.namedItem('email').value='nova@example.com';signup.elements.namedItem('password').value='senha1234';
 signup.elements.namedItem('password2').value='senha9999';signup.elements.namedItem('terms').checked=true;
 signup.dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,20));
 assert(s.doc.querySelector('#auth-status').textContent.includes('não são iguais'),'recusa senhas diferentes');
 signup.elements.namedItem('password2').value='senha1234';signup.elements.namedItem('terms').checked=false;
 signup.dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,20));
 assert(s.doc.querySelector('#auth-status').textContent.includes('Política de Privacidade'),'exige o aceite');
 signup.elements.namedItem('terms').checked=true;
 signup.dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,20));
 assert(s.doc.querySelector('#auth-status').textContent.includes('confirma'));assert.equal(s.w.localStorage.getItem('duavesso.session.v1'),null);
 s.click('[data-auth-tab="login"]');const login=s.doc.querySelector('#login-form');login.elements.namedItem('email').value='nova@example.com';login.elements.namedItem('password').value='errada123';
 login.dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,20));
 assert(s.doc.querySelector('#auth-status').textContent.includes('incorretos'));
 login.elements.namedItem('password').value='senha1234';login.dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,20));
 assert.equal(s.doc.querySelector('#auth-dialog').open,false);assert.equal(s.doc.querySelector('#open-account').hidden,false);assert(s.doc.querySelector('#open-account').textContent.includes('Nova'));
 assert(JSON.parse(s.w.localStorage.getItem('duavesso.session.v1')).access_token==='tok');
 s.click('#open-account');await new Promise(r=>setTimeout(r,30));
 const account=s.doc.querySelector('#account-content').textContent;assert(account.includes('AV-DB-1'));assert(account.includes('Em produção'));assert.equal(s.doc.querySelector('#profile-form input[name=city]').value,'Fortaleza');
 s.doc.querySelector('#account-dialog').close();
 s.click('[data-product="heavy-avesso"]');s.click('[data-size="M"]');s.click('#add-product');s.click('#begin-checkout');await new Promise(r=>setTimeout(r,20));
 const form=s.doc.querySelector('#checkout-form');assert.equal(form.elements.namedItem('email').value,'nova@example.com');assert(form.elements.namedItem('email').readOnly);assert.equal(form.elements.namedItem('address').value,'Rua Um');assert.equal(form.elements.namedItem('number').value,'10','o número salvo no perfil volta separado');
 const authed=calls.find(c=>c.url.includes('/rest/v1/orders'));assert.equal(authed.init.headers.Authorization,'Bearer tok');
 s.click('#open-account');await new Promise(r=>setTimeout(r,30));s.click('#sign-out');await new Promise(r=>setTimeout(r,20));
 assert.equal(s.doc.querySelector('#open-auth').hidden,false);assert.equal(s.w.localStorage.getItem('duavesso.session.v1'),null);
 }finally{s.close();}
});
test('several prints: free zones, 2D zone buttons, placeholders left out of the order, tabs keep focus',async()=>{
 const s=await setup();let saved;try{
 s.w.location.hash='estudio';await new Promise(r=>setTimeout(r,10));
 const tabs=()=>[...s.doc.querySelectorAll('#print-tabs [data-print]')];
 const type=(text)=>{s.doc.querySelector('#design-text').value=text;s.doc.querySelector('#design-text').dispatchEvent(new s.w.Event('input',{bubbles:true}));};
 assert.equal(tabs().length,1);assert.equal(s.doc.querySelector('#print-tabs [role=tab]').getAttribute('tabindex'),'0');
 assert.equal(s.doc.querySelector('#print-tabs #add-print'),null,'botões de ação ficam fora do tablist');
 type('FRENTE');
 s.click('#add-print');assert.equal(tabs().length,2);assert.equal(tabs()[1].getAttribute('aria-selected'),'true');
 assert.equal(s.doc.querySelector('#design-text').value,'SUA\nESTAMPA');assert(tabs()[1].textContent.includes('costas'));
 assert.equal(s.doc.querySelector('#design-x').disabled,true,'posição por slider só vale na frente');
 assert.equal(s.doc.querySelector('#position-output').textContent,'Nas costas · mova no 3D');
 assert.equal(s.doc.querySelector('#zone-buttons [data-place=back]').getAttribute('aria-pressed'),'true');
 // seletor 2D "Onde fica" move a estampa ativa sem abrir o 3D
 s.click('#zone-buttons [data-place="sleeve-left"]');assert(tabs()[1].textContent.includes('manga esquerda'));
 assert.equal(s.doc.querySelector('#remove-print').getAttribute('aria-label'),'Remover estampa 2 (manga esquerda)');
 type('COSTAS');
 const d=s.w.duavessoStudio.getDesign();assert.equal(d.prints.map(p=>p.text).join('|'),'FRENTE|COSTAS');assert.equal(d.prints[1].place.zone,'sleeve-left');assert.equal(d.active,1);assert.equal(d.prints[1].placeholder,false);
 s.click('#zone-buttons [data-place="front"]');assert.equal(s.w.duavessoStudio.getDesign().prints[1].place,null);assert.equal(s.doc.querySelector('#design-x').disabled,false);
 s.w.duavessoStudio.updatePrint(1,{place:{p:[.3,.5,0],n:[1,0,0],zone:'sleeve-left'}});
 // trocar de aba mantém o foco na aba e limpa o input de arquivo
 s.doc.querySelector('#design-upload').value='';tabs()[0].click();assert.equal(s.doc.activeElement,tabs()[0]);assert.equal(s.doc.querySelector('#design-text').value,'FRENTE');assert.equal(s.doc.querySelector('#design-x').disabled,false);
 s.click('#add-print');s.click('#add-print');assert.equal(tabs().length,4);assert.equal(s.doc.querySelector('#add-print'),null,'máximo de 4 estampas');
 assert.equal(s.w.duavessoStudio.getDesign().prints.map(p=>p.place?.zone||'front').join(','),'front,sleeve-left,back,sleeve-right','cada nova estampa nasce numa zona livre');
 s.click('#remove-print');assert.equal(tabs().length,3);assert.equal(s.doc.activeElement,tabs()[2]);
 // modo "Descrever a ideia" não herda zona: sliders livres
 s.click('[data-mode="brief"]');assert.equal(s.doc.querySelector('#design-x').disabled,false);s.click('[data-mode="create"]');
 s.doc.querySelector('#design-form').dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,30));
 saved=JSON.parse(s.w.localStorage.getItem('duavesso.cart.v1'));
 assert.equal(saved[0].design.prints.map(p=>p.text).join('|'),'FRENTE|COSTAS','texto-modelo intacto fica de fora do pedido');
 assert.equal(saved[0].design.prints[1].place.zone,'sleeve-left');assert.equal(saved[0].design.image,undefined);assert.equal('placeholder' in saved[0].design.prints[0],false);
 assert(s.doc.querySelector('#toast').textContent.includes('ficou de fora: estampa 3 (nas costas)'));
 }finally{s.close();}
 const r=await setup({'duavesso.cart.v1':saved});try{r.click('#open-cart');assert(r.doc.querySelector('#cart-content').textContent.includes('2 estampas: frente, manga esquerda'));}finally{r.close();}
});
test('Marcas: sem o banco, o hub mostra só as marcas no ar e a geek abre sua página com tema próprio',async()=>{
 const s=await setup();try{
 assert(s.doc.querySelector('.desktop-nav a[href="marcas"]'),'link Marcas no menu');
 s.w.location.hash='marcas';await new Promise(r=>setTimeout(r,10));
 assert.equal(s.doc.querySelector('#marcas-view').hidden,false,'tela Marcas visível');
 assert.equal(s.doc.querySelector('#shop-view').hidden,true,'loja escondida');
 assert.deepEqual([...s.doc.querySelectorAll('#marcas-view .brand-card')].map(a=>a.getAttribute('href')),['marileus','ess','try84'],'Marileus, ESS e TRY84, e cada cartão leva direto ao site da marca: SolFáDó saiu da loja');
 s.w.location.hash='marca-geek';await new Promise(r=>setTimeout(r,10));
 assert.equal(s.doc.querySelectorAll('#marcas-view .product-grid .product-card').length,6,'Marileus (geek): 6 peças com o cartão da página inicial');
 assert(s.doc.querySelector('#marcas-view .product-card .product-visual.poses .pose'),'geek: card com poses (Frente/Costas/Lado)');assert(s.doc.querySelector('#marcas-view .product-card .product-add'),'botão de adicionar como na página inicial');
 assert(s.doc.querySelector('#marcas-view .product-card .price').textContent.includes('143,90'),'geek: card com preço de/por');assert.equal(s.doc.querySelector('#marcas-view .product-card .product-brand'),null,'na loja da marca, o cartão não repete o nome dela');assert.match(s.doc.querySelector('#marcas-view .brand-collection .collection-count').textContent,/^6 peças$/);
 assert.equal(s.doc.querySelector('.brand-notify'),null,'geek com coleção: sem form de aviso');
 s.click('#marcas-view [data-product="geek-coracao"]');
 assert(s.doc.querySelector('#product-dialog').open,'clique abre o PDP de compra');
 assert.equal(s.doc.querySelectorAll('#detail-thumbs .detail-thumb').length,3,'PDP com as 3 fotos');
 assert(s.doc.querySelector('#detail-main img[src*="geek-coracao-1"]'),'PDP começa na frente');
 s.click('#product-dialog [data-size="M"]');s.click('#add-product');
 const geekCart=JSON.parse(s.w.localStorage.getItem('duavesso.cart.v1'));
 assert.equal(geekCart[0].base,'black');assert.equal(geekCart[0].color,'Preta');assert.equal(geekCart[0].size,'M');assert.equal(geekCart[0].price,14390);
 assert.equal(geekCart[0].key,'geek-coracao-M');
 s.doc.querySelector('#cart-dialog').close();
 s.w.location.hash='colecao';await new Promise(r=>setTimeout(r,10));
 assert.equal(s.doc.querySelector('#marcas-view').hidden,true,'ao sair, Marcas some');
 assert.equal(s.doc.querySelector('#shop-view').hidden,false,'loja volta');
 }finally{s.close();}
});
test('Marcas que voltam: reativadas no painel, TRY84 e SolFáDó reaparecem com as fotos, a capa e os links guardados',async()=>{
 const {rows,fetchStub}=brandsBackend();
 rows.push(brandRow({slug:'solfado',name:'SolFáDó',tagline:'camisetas inspiradas na música',bio:'Música é a arte do som.',theme:{mode:'solid',c1:'#f2efe7',c2:'#f2efe7',angle:135,accent:'#17324f'}}));
 const s=await setup({},fetchStub,{path:'/marcas'});try{
 await new Promise(r=>setTimeout(r,40));
 assert(s.doc.querySelector('.brand-card[href="marcas/solfado"][data-theme="music"]'),'card solfado com tema music');
 s.w.location.hash='marca-try84';await new Promise(r=>setTimeout(r,40));
 assert(s.doc.querySelector('#marcas-view .b2[data-theme="rugby"]'),'página try84 com tema rugby');assert.match(s.doc.querySelector('#marcas-view .b2').getAttribute('style'),/--brand-paint:#1c1d1f/,'cores da marca');
 assert.equal(s.doc.querySelectorAll('#marcas-view .brand-prod').length,5,'5 produtos reais da TRY84');
 assert(s.doc.querySelector('.brand-prod-img img[src*="try84-"]'),'foto de produto hospedada local');
 assert(s.doc.querySelector('.brand-prod[href="try84#colecao"]'),'produto linka pro site exclusivo da marca');
 assert(s.doc.querySelector('.b2-cover img[src*="try84-bola"]'),'capa oficial da try84');
 assert(s.doc.querySelector('#marcas-view a[href="try84"]'),'link para o site exclusivo da marca');
 assert.equal(s.doc.querySelector('.brand-notify'),null,'marca com coleção não mostra form de aviso');
 s.w.location.hash='marca-solfado';await new Promise(r=>setTimeout(r,40));
 assert.equal(s.doc.querySelectorAll('#marcas-view .brand-prod').length,10,'solfado: 10 estampas');
 assert(s.doc.querySelector('#marcas-view .brand-prod-img img[src*="solfado-"]'),'solfado: estampa com foto real');
 }finally{s.close();}
});
test('LGPD: banner de consentimento aparece na primeira visita e registra a escolha',async()=>{
 const s=await setup();try{
 const bar=s.doc.querySelector('#cookie-banner');assert(bar,'banner aparece sem consentimento salvo');
 assert(bar.querySelector('[data-consent="accepted"]'));assert(bar.querySelector('[data-consent="essential"]'));assert(bar.querySelector('[data-consent="more"]'),'link para a política');
 s.click('#cookie-banner [data-consent="accepted"]');
 assert.equal(s.doc.querySelector('#cookie-banner'),null,'banner some depois de escolher');
 const stored=JSON.parse(s.w.localStorage.getItem('duavesso.consent.v1'));assert.equal(stored.choice,'accepted');
 assert.equal(s.w.dvConsent.analytics,true,'aceitar libera dados de navegação opcionais');
 }finally{s.close();}
});
test('LGPD: com consentimento salvo o banner não reaparece e só o essencial bloqueia opcionais',async()=>{
 const s=await setup({'duavesso.consent.v1':{v:1,choice:'essential'}});try{
 assert.equal(s.doc.querySelector('#cookie-banner'),null,'não reaparece com escolha salva');
 assert.equal(s.w.dvConsent.analytics,false,'só o essencial mantém os opcionais desligados');
 }finally{s.close();}
});
test('LGPD: a política de privacidade abre pelo rodapé com o conteúdo exigido',async()=>{
 const s=await setup({'duavesso.consent.v1':{v:1,choice:'accepted'}});try{
 assert(s.doc.querySelector('#open-privacy'),'link Privacidade no rodapé');
 s.click('#open-privacy');
 assert(s.doc.querySelector('#info-dialog').open,'diálogo abre');
 assert(s.doc.querySelector('#info-title').textContent.includes('Privacidade'));
 const text=s.doc.querySelector('#info-content').textContent;
 assert(text.includes('LGPD'),'cita a LGPD');
 assert(text.includes('Supabase'),'lista os operadores');
 assert(text.includes('privacidade@duavesso.com.br'),'canal de contato de privacidade');
 }finally{s.close();}
});
test('checkout sends the chosen color and uploads every studio image in parallel',async()=>{
 const calls=[];let inFlight=0,peak=0;
 const fetchStub=async(url,init={})=>{
  url=String(url);calls.push({url,init});
  const json=(body,status=200)=>({ok:status<400,status,json:async()=>body});
  if(url.includes('/storage/v1/object/designs/')){inFlight++;peak=Math.max(peak,inFlight);await new Promise(r=>setTimeout(r,15));inFlight--;return json({Key:'designs/x'});}
  if(url.includes('/rest/v1/rpc/place_order'))return json({code:'AV-TEST-0002',status:'aguardando_pagamento',count:2,subtotal_cents:24980,delivery_cents:1490,total_cents:26470});
  return json([],200);
 };
 const cart=[{id:'simples',base:'brown',size:'G',qty:1},{id:'custom',key:'custom-par-1',base:'white',size:'M',qty:1,preview:'data:image/jpeg;base64,AA==',design:{mode:'create',color:'white',prints:[{text:'A',image:'data:image/png;base64,AA=='},{text:'B'},{text:'C',image:'data:image/webp;base64,AA=='}]}}];
 const s=await setup({'duavesso.cart.v1':cart},fetchStub);try{
 s.click('#open-cart');s.click('#begin-checkout');
 const form=s.doc.querySelector('#checkout-form');
 for(const [k,v] of Object.entries({name:'Cliente Real',email:'cliente@example.com',cep:'60000-000',uf:'CE',city:'Fortaleza',address:'Rua Um',number:'10'}))form.elements.namedItem(k).value=v;
 form.dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,80));
 const uploads=calls.filter(c=>c.url.includes('/storage/v1/object/designs/'));
 assert.equal(uploads.length,3,'1 prévia + 2 artes (a estampa só de texto não sobe nada)');
 assert.equal(peak,3,'as 3 imagens sobem ao mesmo tempo');
 const body=JSON.parse(calls.find(c=>c.url.includes('place_order')).init.body),[catalog,custom]=body.p_items;
 assert.deepEqual(catalog,{kind:'catalog',product_id:'simples',base:'brown',size:'G',qty:1});
 const paths=uploads.map(c=>c.url.split('/designs/')[1]);
 assert.equal(custom.preview_path,paths.find(p=>p.endsWith('/preview.jpg')));
 assert.deepEqual(custom.design.image_paths.map(p=>p&&p.endsWith('/art.webp')),[true,null,true]);
 assert.equal(custom.image_path,custom.design.image_paths[0]);
 assert(custom.design.prints.every(p=>!('image' in p)||p.image===null),'nenhuma imagem em base64 vai no pedido');
 assert(s.doc.querySelector('.order-id').textContent.includes('AV-TEST-0002'));
 }finally{s.close();}
});
test('sessions: one refresh at a time, other tabs stay in sync, sign out revokes an expired session, 30-day limit',async()=>{
 const now=Math.floor(Date.now()/1000),user={id:'u1',email:'c@example.com',name:'Cliente',provider:'email'};
 const stored=(extra={})=>({access_token:'tok1',refresh_token:'ref1',expires_at:now-10,started_at:now-100,user,...extra});
 let calls=[],offline=false;
 const fetchStub=async(url,init={})=>{
  url=String(url);calls.push({url,init});
  if(offline)throw new TypeError('Failed to fetch');
  const json=(body,status=200)=>({ok:status<400,status,json:async()=>body});
  if(url.includes('grant_type=refresh_token')){await new Promise(r=>setTimeout(r,10));const n=calls.filter(c=>c.url.includes('refresh_token')).length+1;return json({access_token:`tok${n}`,refresh_token:`ref${n}`,expires_in:3600,user:{id:'u1',email:'c@example.com',user_metadata:{name:'Cliente'},app_metadata:{provider:'email'}}});}
  if(url.includes('/auth/v1/logout'))return json(null,204);
  return json([]);
 };
 const s=await setup({'duavesso.session.v1':stored()},fetchStub);try{
 const auth=[];s.w.addEventListener('duavesso:auth',e=>auth.push(e.detail));
 const headers=await Promise.all([s.w.authHeaders(),s.w.authHeaders(),s.w.authHeaders()]);
 assert.equal(calls.filter(c=>c.url.includes('refresh_token')).length,1,'3 pedidos ao mesmo tempo, 1 renovação só');
 assert(headers.every(h=>h.Authorization==='Bearer tok2'));
 assert.equal(JSON.parse(s.w.localStorage.getItem('duavesso.session.v1')).started_at,now-100,'renovar não reinicia o prazo de 30 dias');
 assert.equal(auth.length,0,'renovar não dispara troca de usuário (o perfil não é apagado)');

 // Outra aba renovou: esta passa a usar o token novo sem chamar o servidor.
 const other={...stored(),access_token:'tokX',refresh_token:'refX',expires_at:now+3600};
 s.w.localStorage.setItem('duavesso.session.v1',JSON.stringify(other));
 s.w.dispatchEvent(new s.w.StorageEvent('storage',{key:'duavesso.session.v1',newValue:JSON.stringify(other)}));
 calls=[];assert.equal((await s.w.authHeaders()).Authorization,'Bearer tokX');assert.equal(calls.length,0);
 // Outra aba saiu: esta também sai.
 s.w.localStorage.removeItem('duavesso.session.v1');
 s.w.dispatchEvent(new s.w.StorageEvent('storage',{key:'duavesso.session.v1',newValue:null}));
 assert.match((await s.w.authHeaders()).Authorization,/^Bearer sb_publishable_/);assert.equal(auth.at(-1),null);

 // Sem internet na hora de renovar: continua logado (não perde a sessão por uma queda de rede).
 s.w.localStorage.setItem('duavesso.session.v1',JSON.stringify(stored()));
 s.w.dispatchEvent(new s.w.StorageEvent('storage',{key:'duavesso.session.v1'}));
 offline=true;const kept=await s.w.authHeaders();offline=false;
 assert.equal(kept.Authorization,'Bearer tok1');assert(s.w.localStorage.getItem('duavesso.session.v1'));

 // Sair com o acesso vencido: renova primeiro e revoga com o token válido.
 calls=[];await s.w.signOut();
 assert.equal(s.w.localStorage.getItem('duavesso.session.v1'),null);
 const logout=calls.find(c=>c.url.includes('/auth/v1/logout'));assert(logout,'logout chamado');
 assert(calls.findIndex(c=>c.url.includes('refresh_token'))<calls.indexOf(logout),'renova antes de revogar');
 assert.notEqual(logout.init.headers.Authorization,'Bearer tok1','não usa o token vencido');
 }finally{s.close();}
 // Sessão com mais de 30 dias: ao abrir o site, pede login de novo.
 const t=await setup({'duavesso.session.v1':stored({expires_at:now+3600,started_at:now-31*24*3600})},fetchStub);try{
  assert.match((await t.w.authHeaders()).Authorization,/^Bearer sb_publishable_/);assert.equal(t.w.localStorage.getItem('duavesso.session.v1'),null);
 }finally{t.close();}
});
test('card photos: only the first pose downloads; poses 2 and 3 load on first hover',async()=>{
 const s=await setup({},undefined,{reducedMotion:false});try{
 const card=s.doc.querySelector('[data-product="heavy-avesso"]'),imgs=[...card.querySelectorAll('.pose img')],sources=[...card.querySelectorAll('.pose source')];
 assert.equal(imgs.length,3);
 assert(imgs[0].getAttribute('src')&&sources[0].getAttribute('srcset'),'pose 1 baixa na hora');
 for(const i of [1,2]){assert.equal(imgs[i].getAttribute('src'),null,'pose '+(i+1)+' sem src');assert.equal(sources[i].getAttribute('srcset'),null);assert(imgs[i].dataset.src.includes('-1024.jpg'));}
 (card.querySelector('.product-image-button')||card).dispatchEvent(new s.w.MouseEvent('mouseenter'));
 for(const i of [1,2]){assert(imgs[i].getAttribute('src').includes('tee-porta-'+(i+1)),'pose '+(i+1)+' carregada no hover');assert(sources[i].getAttribute('srcset').includes('.webp'));assert.equal(imgs[i].dataset.src,undefined);}
 }finally{s.close();}
});
test('profile: CPF goes through set_profile_cpf (falls back before migration 0007) and unexpected errors show a support code',async()=>{
 const now=Math.floor(Date.now()/1000);let calls=[],rpcMode='ok';
 const fetchStub=async(url,init={})=>{
  url=String(url);calls.push({url,init});
  const json=(body,status=200)=>({ok:status<400,status,json:async()=>body});
  if(url.includes('/rpc/set_profile_cpf')){if(rpcMode==='missing')return json({code:'PGRST202',message:'not found'},404);return json(rpcMode==='ok'?{ok:true}:{ok:false,message:'Este CPF já está cadastrado em outra conta. Cada CPF pode ter só uma conta.'});}
  if(url.includes('/rest/v1/profiles'))return init.method==='PATCH'?json(null,204):json([]);
  if(url.includes('/rpc/get_order'))return json({code:'XX000',message:'internal'},500);
  return json([]);
 };
 const s=await setup({'duavesso.session.v1':{access_token:'tok',refresh_token:'ref',expires_at:now+3600,started_at:now,user:{id:'u1',email:'c@example.com',name:'C',provider:'email'}}},fetchStub);try{
 const patches=()=>calls.filter(c=>c.init.method==='PATCH').map(c=>JSON.parse(c.init.body)),rpcs=()=>calls.filter(c=>c.url.includes('set_profile_cpf'));
 await s.w.updateProfile({name:'C',cpf:'52998224725'},null);
 assert.deepEqual(patches(),[{name:'C'}],'o PATCH não leva o CPF');
 assert.deepEqual(JSON.parse(rpcs()[0].init.body),{p_cpf:'52998224725'});
 calls=[];await s.w.updateProfile({name:'C',cpf:'52998224725'},'52998224725');
 assert.equal(rpcs().length,0,'CPF igual ao anterior: não chama a função');
 calls=[];rpcMode='taken';
 await assert.rejects(s.w.updateProfile({name:'C',cpf:'11144477735'},'52998224725'),/já está cadastrado/);
 calls=[];rpcMode='missing';
 await s.w.updateProfile({name:'C',cpf:'11144477735'},'52998224725');
 assert.deepEqual(patches(),[{name:'C'},{cpf:'11144477735'}],'banco sem a 0007: grava o CPF como antes');
 await assert.rejects(s.w.rpc('get_order',{p_code:'AV-1',p_email:'c@example.com'}),/informe ao suporte o código XX000-[0-9A-Z]{1,6}\./);
 }finally{s.close();}
});
test('real addresses: product link opens over the shop, closing returns, history works and titles follow',async()=>{
 const s=await setup({},undefined,{path:'/produto/heavy-avesso'});try{
 const doc=s.doc,loc=()=>s.w.location.pathname+s.w.location.hash,wait=()=>new Promise(r=>setTimeout(r,30));
 assert(doc.querySelector('#product-dialog').open,'link direto abre a ficha');
 assert.equal(doc.querySelector('#shop-view').hidden,false,'a loja fica por trás');
 assert.equal(doc.title,'Heavy · Do Avesso · camiseta oversized · Marileus');
 assert.equal(doc.querySelector('link[rel="canonical"]').href,'https://duavesso.co/produto/heavy-avesso');
 doc.querySelector('#product-dialog').close();
 assert.equal(loc(),'/','ao fechar, volta para a loja');assert.match(doc.title,/^duavesso · /);
 s.click('button[data-product="heavy-faces"]');
 assert.equal(loc(),'/produto/heavy-faces');assert(doc.querySelector('#product-dialog').open);
 s.w.history.back();await wait();
 assert.equal(loc(),'/');assert.equal(doc.querySelector('#product-dialog').open,false,'voltar no navegador fecha a ficha');
 // Rodapé: link real para a marca; o produto da marca abre por cima da página da marca.
 doc.querySelector('footer a[href="marcas/geek"]').click();
 assert.equal(loc(),'/marcas/geek');assert.equal(doc.querySelector('#marcas-view').hidden,false);assert.match(doc.title,/^Marileus · /);
 s.click('#marcas-view button[data-product="geek-coracao"]');
 assert.equal(loc(),'/produto/geek-coracao');assert.equal(doc.querySelector('#marcas-view').hidden,false,'a marca continua por trás');
 doc.querySelector('#product-dialog').close();await wait();
 assert.equal(loc(),'/marcas/geek','fechar volta para a marca');
 // Âncora da loja a partir de outra página
 doc.querySelector('.desktop-nav a[href="#colecao"]').click();
 assert.equal(loc(),'/#colecao');assert.equal(doc.querySelector('#shop-view').hidden,false);
 doc.querySelector('.desktop-nav a[href="estudio"]').click();
 assert.equal(loc(),'/estudio');assert.equal(doc.querySelector('#studio-view').hidden,false);assert.match(doc.title,/Estúdio duavesso/);
 }finally{s.close();}
});
test('old # links become real addresses and unknown addresses fall back to the shop with a notice',async()=>{
 for(const [from,to] of [['/#marca-geek','/marcas/geek'],['/#produto-simples','/produto/simples'],['/#estudio','/estudio'],['/#marcas','/marcas']]){
  const s=await setup({},undefined,{path:from});try{assert.equal(s.w.location.pathname,to,from);}finally{s.close();}
 }
 for(const [path,msg] of [['/nao-existe','Essa página não existe'],['/produto/off-line','Essa peça não está mais à venda'],['/marcas/sumiu','Essa marca não está mais']]){
  const s=await setup({},undefined,{path});try{
   assert.equal(s.w.location.pathname,'/',path);assert.equal(s.doc.querySelector('#shop-view').hidden,false);
   assert(s.doc.querySelector('#toast').textContent.includes(msg),path);
  }finally{s.close();}
 }
});
test('a product opened from history over a brand page closes back to that brand address and title',async()=>{
 const s=await setup({},undefined,{path:'/marcas/geek'});try{
 const doc=s.doc,loc=()=>s.w.location.pathname;
 s.w.history.replaceState(null,'','/produto/geek-carpa');s.w.dispatchEvent(new s.w.PopStateEvent('popstate'));
 assert(doc.querySelector('#product-dialog').open);assert.equal(doc.querySelector('#marcas-view').hidden,false);
 doc.querySelector('#product-dialog').close();
 assert.equal(loc(),'/marcas/geek');assert.match(doc.title,/^Marileus · /);
 }finally{s.close();}
});
test('checkout: the CEP fills state, city and street, and the state (UF) goes with the order',async()=>{
 const calls=[];
 const fetchStub=async(url,init={})=>{
  url=String(url);calls.push({url,init});
  const json=(body,status=200)=>({ok:status<400,status,json:async()=>body});
  if(url.startsWith('https://viacep.com.br/ws/20040002/json/'))return json({uf:'RJ',localidade:'Rio de Janeiro',logradouro:'Avenida Rio Branco'});
  if(url.includes('/rpc/place_order'))return json({code:'AV-UF-1',status:'aguardando_pagamento',count:1,subtotal_cents:11990,delivery_cents:1490,total_cents:13480});
  return json([]);
 };
 const s=await setup({'duavesso.cart.v1':[{id:'simples',base:'black',size:'M',qty:1}]},fetchStub);try{
 s.click('#open-cart');s.click('#begin-checkout');
 const form=s.doc.querySelector('#checkout-form'),el=k=>form.elements.namedItem(k);
 assert.equal(el('uf').required,true);
 el('cep').value='20040002';el('cep').dispatchEvent(new s.w.Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,30));
 assert.equal(el('cep').value,'20040-002');assert.equal(el('uf').value,'RJ');assert.equal(el('city').value,'Rio de Janeiro');assert.equal(el('address').value,'Avenida Rio Branco');
 assert.match(s.doc.querySelector('#checkout-cep-status').textContent,/preenchido pelo CEP/);
 el('name').value='Cliente RJ';el('email').value='rj@example.com';el('number').value='1';el('complement').value='Sala 2';
 form.dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,40));
 const body=JSON.parse(calls.find(c=>c.url.includes('place_order')).init.body);
 assert.equal(body.p_customer.uf,'RJ');assert.equal(body.p_customer.address,'Avenida Rio Branco, 1 - Sala 2','rua, número e complemento viram um endereço só');
 }finally{s.close();}
});

// Checkout novo -----------------------------------------------------------------------
const nb=s=>String(s).replace(/\u00a0/g,' '); // o Intl separa "R$" do número com espaço não separável
function checkoutStub(extra=()=>null){
 const calls=[];
 const fetchStub=async(url,init={})=>{
  url=String(url);calls.push({url,init});
  const json=(body,status=200)=>({ok:status<400,status,json:async()=>body});
  const custom=await extra(url,init,json);if(custom)return custom;
  if(url.includes('/rest/v1/promotions'))return json([{kind:'free_shipping',min_subtotal_cents:25000,label:'Frete grátis'}]);
  if(url.includes('/rpc/place_order'))return json({code:'AV-CO-1',status:'aguardando_pagamento',count:2,subtotal_cents:27980,discount_cents:0,delivery_cents:0,total_cents:27980,installments:JSON.parse(init.body).p_customer.installments||1});
  return json([]);
 };
 return {calls,fetchStub};
}
const twoBrands=[{id:'simples',base:'brown',size:'G',qty:1},{id:'geek-coracao',size:'M',qty:1}];
async function openCheckout(s){s.click('#open-cart');s.click('#begin-checkout');await new Promise(r=>setTimeout(r,20));return s.doc.querySelector('#checkout-form');}
function fill(form){for(const [k,v] of Object.entries({name:'Cliente Real',email:'cliente@example.com',cep:'60000-000',uf:'CE',city:'Fortaleza',address:'Rua Um',number:'10'}))form.elements.namedItem(k).value=v;}
const submit=async(s,form)=>{form.dispatchEvent(new s.w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,40));};
const choose=(s,form,name,value)=>{const r=[...form.querySelectorAll(`input[name="${name}"]`)].find(i=>i.value===value);r.checked=true;r.dispatchEvent(new s.w.Event('change',{bubbles:true}));};

test('checkout: payment on the left, order grouped by brand on the right, no emojis',async()=>{
 const {fetchStub}=checkoutStub();
 const s=await setup({'duavesso.cart.v1':twoBrands},fetchStub);try{
 const form=await openCheckout(s);
 assert.deepEqual([...form.querySelectorAll('.co-left .co-sec h3')].map(h=>h.textContent.replace(/\d/,'')),['Contato','Entrega','Pagamento']);
 assert.deepEqual([...form.querySelectorAll('.co-pm b')].map(b=>b.textContent),['Cartão de crédito','Pix','Boleto']);
 assert(form.querySelectorAll('.co-pm svg').length===3,'ícones de traço, não emojis');
 assert.deepEqual([...form.querySelectorAll('.co-right .co-chip')].map(c=>c.textContent),['Marileus'],'peças agrupadas por marca (as duas são da Marileus)');
 assert.deepEqual([...form.querySelectorAll('.co-group[data-theme="geek"] .co-item b')].map(b=>b.textContent).sort(),['Coração Pixelado','Oversized Simples']);
 assert(!/\p{Extended_Pictographic}/u.test(s.doc.querySelector('#checkout-view').textContent.replace(/[✓›×]/g,'')),'nenhum emoji no checkout');
 }finally{s.close();}
});

test('checkout: card shows installments and sends them; Pix and boleto are paid in full',async()=>{
 const {calls,fetchStub}=checkoutStub();
 const s=await setup({'duavesso.cart.v1':twoBrands},fetchStub);try{
 let form=await openCheckout(s);fill(form);
 const inst=form.elements.namedItem('installments');
 assert.deepEqual([...inst.options].map(o=>nb(o.textContent)),['1x de R$ 251,80 sem juros','2x de R$ 125,90 sem juros','3x de R$ 83,94 sem juros']);
 inst.value='3';inst.dispatchEvent(new s.w.Event('change',{bubbles:true}));
 assert.match(nb(s.doc.querySelector('#checkout-summary .co-inst').textContent),/3x de R\$ 83,94/);
 assert.match(form.querySelector('.co-secure').textContent,/nunca passam pela loja/);
 choose(s,form,'payment','Pix');
 assert.equal(form.elements.namedItem('installments'),null,'Pix não tem parcelas');assert.match(form.querySelector('#co-pay-panel').textContent,/QR Code/);
 choose(s,form,'payment','Boleto');assert.match(form.querySelector('#co-pay-panel').textContent,/2 dias úteis/);
 await submit(s,form);
 let body=JSON.parse(calls.filter(c=>c.url.includes('place_order')).at(-1).init.body);
 assert.equal(body.p_payment,'Boleto');assert.equal(body.p_customer.installments,undefined);
 }finally{s.close();}
 const t=checkoutStub(),s2=await setup({'duavesso.cart.v1':twoBrands},t.fetchStub);try{
  const form=await openCheckout(s2);fill(form);form.elements.namedItem('installments').value='3';
  await submit(s2,form);
  const body=JSON.parse(t.calls.find(c=>c.url.includes('place_order')).init.body);
  assert.equal(body.p_payment,'Cartão');assert.equal(body.p_customer.installments,3);assert.equal(body.p_customer.address,'Rua Um, 10');
  assert.match(nb(s2.doc.querySelector('.success').textContent),/em 3x de/);
 }finally{s2.close();}
});

test('checkout: coupon is checked by the server, shown as a discount and sent with the order',async()=>{
 let mode='ok';
 const {calls,fetchStub}=checkoutStub((url,init,json)=>{
  if(!url.includes('/rpc/check_coupon'))return null;
  if(mode==='missing')return json({code:'PGRST202'},404);
  const {p_code,p_subtotal_cents}=JSON.parse(init.body);
  return json(p_code==='DEZ'?{ok:true,code:'DEZ',discount_cents:Math.floor(p_subtotal_cents/10)}:{ok:false,message:'Cupom inválido ou expirado.'});
 });
 const s=await setup({'duavesso.cart.v1':twoBrands},fetchStub);try{
 const form=await openCheckout(s),msg=()=>nb(s.doc.querySelector('#co-cupom-msg').textContent),apply=async code=>{form.elements.namedItem('coupon').value=code;s.click('#co-apply');await new Promise(r=>setTimeout(r,20));};
 await apply('nada');assert.equal(msg(),'Cupom inválido ou expirado.');
 await apply('dez');
 assert.equal(msg(),'Cupom DEZ aplicado: −R$ 25,18.');
 assert.match(nb(s.doc.querySelector('#checkout-summary').textContent),/Cupom DEZ−R\$ 25,18/);
 assert.equal(nb(s.doc.querySelector('#co-sum-total').textContent),'R$ 241,52','251,80 − 25,18 + frete de 14,90 (com o cupom fica abaixo dos 250)');
 fill(form);await submit(s,form);
 assert.equal(JSON.parse(calls.find(c=>c.url.includes('place_order')).init.body).p_customer.coupon,'DEZ');
 }finally{s.close();}
 mode='missing';const t=await setup({'duavesso.cart.v1':twoBrands},fetchStub);try{
  const form=await openCheckout(t);form.elements.namedItem('coupon').value='DEZ';t.click('#co-apply');await new Promise(r=>setTimeout(r,20));
  assert.equal(t.doc.querySelector('#co-cupom-msg').textContent,'Cupons ainda não estão disponíveis.');
 }finally{t.close();}
});

test('promotions from the database drive the "faltam R$ X" notices in the bag and the checkout',async()=>{
 const promos=[{kind:'free_shipping',min_subtotal_cents:28000,label:'Frete grátis'},{kind:'cheapest_free',min_subtotal_cents:39000,label:'Leve a mais barata'}];
 const {fetchStub}=checkoutStub((url,init,json)=>url.includes('/rest/v1/promotions')?json(promos):null);
 const s=await setup({'duavesso.cart.v1':twoBrands},fetchStub);try{
 s.click('#open-cart');await new Promise(r=>setTimeout(r,30));
 const bag=()=>nb(s.doc.querySelector('#cart-content').textContent);
 assert.match(bag(),/Faltam R\$ 28,20 para o frete grátis/,'25.180 de 28.000');
 assert.match(bag(),/Faltam R\$ 138,20 para a peça mais barata sair de graça/);
 s.click('[data-qty="1"][data-key="geek-coracao-M"]');await new Promise(r=>setTimeout(r,10));
 assert.match(bag(),/Frete grátis liberado/);assert.match(bag(),/Promoção liberada/);
 assert.match(bag(),/Promoção · peça mais barata grátis−R\$ 107,90/,'a mais barata (Simples) sai de graça');
 s.click('#begin-checkout');await new Promise(r=>setTimeout(r,20));
 assert.match(nb(s.doc.querySelector('#checkout-summary').textContent),/Promoção · peça mais barata grátis−R\$ 107,90/);
 assert.equal(s.doc.querySelector('#co-price-standard').textContent,'Grátis');
 }finally{s.close();}
});
test('checkout is its own page at /checkout: opens from the bag, works when loaded directly and survives changes from another tab',async()=>{
 const s=await setup({'duavesso.cart.v1':[{id:'simples',base:'black',size:'M',qty:1}]});try{
 const loc=()=>s.w.location.pathname;
 s.click('#open-cart');s.click('#begin-checkout');
 assert.equal(loc(),'/checkout');assert.equal(s.doc.querySelector('#checkout-view').hidden,false);assert.equal(s.doc.querySelector('#shop-view').hidden,true);
 assert(s.doc.querySelector('#checkout-view #checkout-form'),'formulário dentro da página');assert.equal(s.doc.querySelector('#checkout-dialog'),null,'não existe mais a janela flutuante');
 assert.equal(s.doc.title,'Finalizar compra · duavesso');
 s.w.localStorage.setItem('duavesso.cart.v1',JSON.stringify([]));s.w.dispatchEvent(new s.w.StorageEvent('storage',{key:'duavesso.cart.v1'}));
 assert.match(s.doc.querySelector('#checkout-content').textContent,/Sua sacola está vazia/,'sacola esvaziada em outra aba');
 s.w.history.back();await new Promise(r=>setTimeout(r,30));
 assert.equal(loc(),'/');assert.equal(s.doc.querySelector('#checkout-view').hidden,true);
 }finally{s.close();}
 const t=await setup({'duavesso.cart.v1':[{id:'simples',base:'black',size:'M',qty:1}]},undefined,{path:'/checkout'});try{
  assert.equal(t.doc.querySelector('#checkout-view').hidden,false);assert(t.doc.querySelector('#checkout-form'));
  assert.equal(t.doc.querySelector('meta[name="robots"]').content,'noindex','checkout fora do Google');
 }finally{t.close();}
});

// Marcas parceiras (banco, Minha Marca e painel) -------------------------------------------------------
function brandRow(o){return {slug:'x',name:'X',tagline:'',bio:'',status:'active',plan:'free',theme:{mode:'solid',c1:'#161719',c2:'#161719',angle:135,accent:'#1737bc'},logo_path:null,cover_path:null,links:{},featured_product_id:null,featured_badge:'',featured_until:null,external_url:null,updated_at:'2026-10-08T10:00:00Z',...o};}
function brandsBackend({admin=false,mine=['estudio-mar']}={}){
 const now=Date.now();
 const rows=[
  brandRow({slug:'geek',name:'duavessogeek',tagline:'games · pixel · sci-fi',bio:'Cultura geek no avesso.',about:'Nasceu numa lan house.\n\nCada estampa é uma fase zerada.',about_path:'geek/about-a1b2c3d4e5f6a.webp',theme:{mode:'solid',c1:'#141519',c2:'#141519',angle:135,accent:'#3a5bff'},featured_product_id:'geek-coracao',featured_badge:'Drop 01',featured_until:new Date(now+3*864e5-60e3).toISOString()}),
  brandRow({slug:'try84',name:'TRY84',tagline:'rugby lifestyle',bio:'Feita por jogadores.',theme:{mode:'solid',c1:'#1c1d1f',c2:'#1c1d1f',angle:135,accent:'#ffffff'},cover_path:'assets/try84-hero.jpg',external_url:'https://try84.com.br'}),
  brandRow({slug:'estudio-mar',name:'Estúdio Mar',tagline:'surf · Niterói',bio:'Estampas de quem vive no mar.',theme:{mode:'gradient',c1:'#0b3d91',c2:'#00a6a6',angle:120,accent:'#ffd166'},links:{instagram:'estudiomar'}})
 ];
 const apps=[{id:7,created_at:new Date(now).toISOString(),name:'Ana Souza',email:'ana@estudiomar.com',brand_name:'Estúdio Mar Kids',instagram:'estudiomarkids',about:'Estampas de surf para crianças.',status:'new'}];
 const calls=[];
 const fetchStub=async(url,init={})=>{
  url=String(url);calls.push({url,init});
  const json=(body,status=200)=>({ok:status<400,status,json:async()=>body});
  const slug=decodeURIComponent((url.match(/slug=eq\.([^&]+)/)||[])[1]||'');
  if(url.includes('/rest/v1/brands')&&init.method==='PATCH'){const r=rows.find(b=>b.slug===slug);Object.assign(r,JSON.parse(init.body),{updated_at:new Date().toISOString()});return json([r]);}
  if(url.includes('/rest/v1/brands'))return json(slug?rows.filter(b=>b.slug===slug):rows.filter(b=>b.status==='active'));
  if(url.includes('/rpc/my_brands'))return json(rows.filter(b=>mine.includes(b.slug)));
  if(url.includes('/rpc/is_admin'))return json(admin);
  if(url.includes('/storage/v1/object/list/brand-assets'))return json([{name:'logo-a1b2c3d4.webp',id:'1'},{name:'cover-b2c3d4e5f6.webp',id:'2'},{name:'.emptyFolderPlaceholder',id:'3'}]);
  if(url.includes('/rpc/admin_list_applications'))return admin?json(apps):json({code:'42501',message:'Área restrita à duavesso.'},403);
  if(url.includes('/rpc/admin_list_brands'))return admin?json(rows.map(b=>({...b,owners:mine.includes(b.slug)?[{email:'dono@exemplo.com',name:'Dono'}]:[],products:b.slug==='geek'?2:0}))):json({code:'42501',message:'Área restrita à duavesso.'},403);
  if(url.includes('/rpc/admin_'))return json(url.includes('create')?{slug:JSON.parse(init.body).p_slug}:null,url.includes('create')?200:204);
  if(url.includes('/storage/v1/object/brand-assets/'))return json({Key:'ok'});
  return json([]);
 };
 return {rows,calls,fetchStub};
}
const sessionFor=email=>({'duavesso.session.v1':{access_token:'tok',refresh_token:'ref',expires_at:Math.floor(Date.now()/1000)+3600,started_at:Math.floor(Date.now()/1000),user:{id:'u-dono',email,name:'Dono',provider:'email'}}});
const tick=(ms=30)=>new Promise(r=>setTimeout(r,ms));

test('brand pages come from the database: colors, gradient, featured piece with countdown, and brands created after the build',async()=>{
 const {calls,fetchStub}=brandsBackend();
 const s=await setup({},fetchStub,{path:'/marcas/geek'});try{
 await tick(40);
 const art=s.doc.querySelector('#marcas-view .b2');
 assert(art,'loja da geek');assert.match(art.getAttribute('style'),/--brand-paint:#141519/);
 assert.equal(s.doc.querySelector('.b2-feat .b2-badge').textContent,'Drop 01');
 assert.match(s.doc.querySelector('.b2-feat .b2-count').textContent,/^acaba em 2d 23h$/);
 assert.equal(s.doc.querySelector('.b2-feat').dataset.product,'geek-coracao');
 const about=s.doc.querySelector('#marcas-view .b2-about');assert(about,'seção Sobre a marca');
 assert.equal(about.querySelector('h2').textContent,'duavessogeek');
 assert.deepEqual([...about.querySelectorAll('.b2-about-text p:not(.eyebrow)')].map(p=>p.textContent),['Nasceu numa lan house.','Cada estampa é uma fase zerada.'],'parágrafos separados por linha');
 assert.match(about.querySelector('.b2-about-photo img').getAttribute('src'),/\/brand-assets\/geek\/about-/,'foto do Sobre');
 assert.equal(s.doc.querySelector('#marcas-view .b2-join'),null,'a loja de uma marca não mostra o convite para outras marcas');
 s.click('.b2-feat');assert.equal(s.w.location.pathname,'/produto/geek-coracao','destaque abre a peça');
 }finally{s.close();}
 const t=await setup({},fetchStub,{path:'/marcas/estudio-mar'});try{
  await tick(40);
  assert.equal(t.w.location.pathname,'/marcas/estudio-mar','marca nova (sem página pré-gerada) carrega do banco');
  assert.equal(t.doc.querySelector('.b2-name').textContent,'Estúdio Mar');
  assert.match(t.doc.querySelector('#marcas-view .b2').getAttribute('style'),/linear-gradient\(120deg,#0b3d91,#00a6a6\)/);
  assert(t.doc.querySelector('.b2-links a[href="https://instagram.com/estudiomar"]'));
  assert.match(t.doc.title,/^Estúdio Mar · surf · Niterói · duavesso$/);
  t.doc.querySelector('.editor-heading a[href="marcas"]').click();await tick(40);
  assert.deepEqual([...t.doc.querySelectorAll('#marcas-view .b2-card .b2-card-name')].map(n=>n.textContent),['duavessogeek','TRY84','Estúdio Mar'],'página de marcas lista as do banco');
  // Convite para quem quer ter marca: só na página geral de marcas; o formulário vai para a fila do painel
  t.click('#marcas-view .b2-join [data-join]');
  const join=t.doc.querySelector('.join-dialog');assert(join?.open,'formulário do convite abre');
  const jf=join.querySelector('.join-form'),jv=(n,v)=>{jf.elements.namedItem(n).value=v;};
  jv('name','Ana Souza');jv('email','ana@estudiomar.com');jv('brand','Estúdio Mar Kids');jv('instagram','https://www.instagram.com/estudiomarkids/?igsh=abc');jv('about','Estampas de surf para crianças.');
  jf.dispatchEvent(new t.w.Event('submit',{bubbles:true,cancelable:true}));await tick(40);
  assert.deepEqual(JSON.parse(calls.find(c=>c.url.includes('/rpc/apply_brand')).init.body),{p_name:'Ana Souza',p_email:'ana@estudiomar.com',p_brand:'Estúdio Mar Kids',p_instagram:'estudiomarkids',p_about:'Estampas de surf para crianças.'});
  assert.match(join.querySelector('.join-done').textContent,/Pedido recebido!/);
  join.querySelector('.join-done [data-close]').click();assert.equal(t.doc.querySelector('.join-dialog'),null,'fecha');
 }finally{t.close();}
 const u=await setup({},fetchStub,{path:'/marcas/sumiu'});try{
  await tick(40);
  assert.equal(u.w.location.pathname,'/marcas');assert.match(u.doc.querySelector('#toast').textContent,/não está mais na duavesso/);
 }finally{u.close();}
});

test('Minha Marca: the owner gets the tab, edits identity and free colors (gradient, HEX, color wheel, logo) with a live preview and publishes only content',async()=>{
 const {rows,calls,fetchStub}=brandsBackend();
 const s=await setup(sessionFor('dono@exemplo.com'),fetchStub);try{
 // A CSP do site bloqueia imagens blob: (foi o que quebrou o envio de logo no ar); o logo tem de ser lido como data:
 s.w.URL.createObjectURL=()=>{throw new Error('blob: é bloqueado pela CSP do site');};
 s.click('#open-account');await tick(40);
 const tab=s.doc.querySelector('.account-tab[data-acc-tab="brand"]');assert(tab,'aba Minha Marca na conta');
 tab.click();const link=s.doc.querySelector('.acc-brand a[href="minha-marca?marca=estudio-mar"]');assert(link);
 link.click();await tick(40);
 assert.equal(s.w.location.pathname,'/minha-marca');assert.equal(s.doc.querySelector('#account-dialog').open,false,'a janela da conta fecha');
 const v=s.doc.querySelector('#editor-view'),form=v.querySelector('#me-form'),art=()=>v.querySelector('#me-screen .b2');
 assert.equal(v.querySelector('.me-title').textContent,'Estúdio Mar');
 assert.match(art().getAttribute('style'),/linear-gradient\(120deg,#0b3d91,#00a6a6\)/,'prévia com o degradê salvo');
 const name=form.elements.namedItem('name');name.value='Estúdio Mar Surf';name.dispatchEvent(new s.w.Event('input',{bubbles:true}));
 assert.equal(art().querySelector('.b2-name').textContent,'Estúdio Mar Surf','prévia ao vivo');
 v.querySelector('.me-seg [data-mode="solid"]').click();
 assert.match(art().getAttribute('style'),/--brand-paint:#0b3d91;/,'sólido');
 v.querySelector('.me-seg [data-mode="gradient"]').click();
 const hex2=v.querySelector('.me-color[data-key="c2"] .me-hex');hex2.value='ff7a00';hex2.dispatchEvent(new s.w.Event('input',{bubbles:true}));
 assert.match(art().getAttribute('style'),/linear-gradient\(120deg,#0b3d91,#ff7a00\)/,'código digitado sem #');
 v.querySelector('.me-color[data-key="accent"] .me-swatch').click();
 const cpk=v.querySelector('.cpk');assert(cpk&&!cpk.hidden,'roda de cores abre embaixo do destaque');
 assert.equal(cpk.querySelectorAll('.cpk-fixed button').length,16);assert(cpk.querySelector('.cpk-ring')&&cpk.querySelector('.cpk-sv'),'roda e quadrado');
 cpk.querySelector('.cpk-fixed [data-c="#e11d48"]').click();
 assert.equal(cpk.querySelector('.cpk-hex').value,'#E11D48');assert.equal(v.querySelector('.me-color[data-key="accent"] .me-hex').value,'#E11D48');
 cpk.querySelector('.cpk-tabs [data-tab="rgb"]').click();
 const r=cpk.querySelector('.cpk-sl input[data-i="0"]');r.value='0';r.dispatchEvent(new s.w.Event('input',{bubbles:true}));
 assert.equal(cpk.querySelector('.cpk-hex').value,'#001D48','barra R muda a cor');
 cpk.querySelector('.cpk-ok').click();assert.equal(cpk.hidden,true);
 assert.deepEqual(JSON.parse(s.w.localStorage.getItem('duavesso.cores-recentes')),['#001d48'],'cor usada fica guardada');
 const file=new s.w.File(['x'],'logo.png',{type:'image/png'}),up=v.querySelector('input[data-up="logo"]');
 Object.defineProperty(up,'files',{value:[file]});up.dispatchEvent(new s.w.Event('change',{bubbles:true}));await tick(40);
 let crop=s.doc.querySelector('.crop-dialog');assert(crop?.open,'ao enviar o logo, abre o enquadramento');
 assert.equal(crop.querySelector('#crop-title').textContent,'Ajuste o logo');assert(crop.querySelector('.crop-stage.crop-round'),'logo com máscara redonda');
 assert.equal(calls.some(c=>c.url.includes('/storage/v1/object/brand-assets/')),false,'nada sobe antes de confirmar');
 crop.querySelector('[data-crop="ok"]').click();await tick(40);
 assert.equal(s.doc.querySelector('.crop-dialog'),null,'enquadramento fecha');
 const upload=calls.find(c=>c.url.includes('/storage/v1/object/brand-assets/estudio-mar/logo-'));assert(upload,'logo enviado para a pasta da marca');
 assert(art().querySelector('.b2-logo img').getAttribute('src').includes('/storage/v1/object/public/brand-assets/estudio-mar/logo-'),'prévia com o logo novo');
 assert.equal(v.querySelector('#me-up-status').textContent,'Imagem pronta. Publique para aparecer na loja.');
 assert.match(v.querySelector('.me-up:has([data-up="cover"])').textContent,/1800 × 600 px \(3 por 1\).*Aparece inteira em qualquer tela/,'medidas da capa à vista');
 const pickCover=async()=>{const cover=v.querySelector('input[data-up="cover"]');Object.defineProperty(cover,'files',{value:[new s.w.File(['x'],'capa.png',{type:'image/png'})],configurable:true});
  cover.dispatchEvent(new s.w.Event('change',{bubbles:true}));await tick(40);return s.doc.querySelector('.crop-dialog');};
 crop=await pickCover();
 assert.equal(crop.querySelector('#crop-title').textContent,'Ajuste a faixa de capa');
 assert.deepEqual([...crop.querySelectorAll('figcaption')].map(f=>f.textContent),['Computador','Celular'],'prévias de computador e celular');
 assert.equal(crop.querySelectorAll('.crop-prev .crop-logo').length,2,'logo por cima nas duas prévias');
 const stageImg=()=>crop.querySelector('.crop-stage img').style,phoneImg=()=>crop.querySelector('.crop-prev-phone img').style;
 assert.deepEqual([stageImg().width,stageImg().height,stageImg().top],['100%','300%','-100%'],'imagem quadrada começa centralizada na faixa 3:1');
 assert.match(crop.querySelector('.crop-note').textContent,/1000 × 333 px, menor que 1800 × 600/,'avisa que pode ficar borrada');
 const stage=crop.querySelector('.crop-stage');
 for(let i=0;i<30;i++)stage.dispatchEvent(new s.w.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));
 assert.equal(stageImg().top,'0%','seta para baixo desce a imagem até mostrar o topo, e para na borda');
 assert.equal(phoneImg().top,'0%','a prévia do celular acompanha');
 const zoom=crop.querySelector('.crop-zoom input');zoom.value='2';zoom.dispatchEvent(new s.w.Event('input',{bubbles:true}));
 assert.deepEqual([stageImg().width,stageImg().height],['200%','600%'],'zoom aproxima');
 crop.querySelector('[data-crop="cancel"]').click();await tick(40);
 assert.equal(s.doc.querySelector('.crop-dialog'),null);
 assert.equal(calls.some(c=>c.url.includes('/brand-assets/estudio-mar/cover-')),false,'cancelar não envia nada');
 crop=await pickCover();crop.querySelector('[data-crop="ok"]').click();await tick(40);
 assert(calls.some(c=>c.url.includes('/storage/v1/object/brand-assets/estudio-mar/cover-')),'capa enquadrada enviada');
 const ig=form.elements.namedItem('instagram'),site=form.elements.namedItem('site');
 assert.equal(ig.value,'@estudiomar','perfil salvo aparece como @usuario');
 ig.value='https://www.instagram.com/estudio.mar_surf/?igsh=MWx0eDJ5';ig.dispatchEvent(new s.w.Event('input',{bubbles:true}));ig.dispatchEvent(new s.w.Event('change',{bubbles:true}));
 assert.equal(ig.value,'@estudio.mar_surf','link inteiro colado vira @usuario ao sair do campo');
 const igLink=art().querySelector('.b2-links a[aria-label^="Instagram"]');
 assert.equal(igLink.textContent,'@estudio.mar_surf','a página mostra só o @usuario');
 assert.equal(igLink.getAttribute('href'),'https://instagram.com/estudio.mar_surf','o clique abre o perfil, sem o código de rastreio');
 assert.equal(art().querySelector('.b2-about'),null,'sem texto, sem seção Sobre');
 const aboutField=form.elements.namedItem('about');aboutField.value='Nasceu no Arpoador.\n\nCada estampa é uma onda.';aboutField.dispatchEvent(new s.w.Event('input',{bubbles:true}));
 assert.deepEqual([...art().querySelectorAll('.b2-about-text p:not(.eyebrow)')].map(p=>p.textContent),['Nasceu no Arpoador.','Cada estampa é uma onda.'],'Sobre a marca na prévia ao vivo');
 assert.equal(v.querySelector('.me-count[data-for="about"]').textContent,'45/1500');
 site.value='estudiomar.com.br';site.dispatchEvent(new s.w.Event('input',{bubbles:true}));site.dispatchEvent(new s.w.Event('change',{bubbles:true}));
 assert.equal(site.value,'https://estudiomar.com.br','site sem https:// é completado');
 v.querySelector('#me-save').click();await tick(40);
 const patch=calls.find(c=>c.init.method==='PATCH');assert(patch,'publicou');
 const body=JSON.parse(patch.init.body);
 assert.deepEqual(Object.keys(body).sort(),['about','about_path','bio','cover_path','featured_badge','featured_product_id','featured_until','links','logo_path','name','tagline','theme'],'só o conteúdo editável');
 assert.equal(body.about,'Nasceu no Arpoador.\n\nCada estampa é uma onda.');
 assert.equal(body.name,'Estúdio Mar Surf');assert.deepEqual(body.theme,{mode:'gradient',c1:'#0b3d91',c2:'#ff7a00',angle:120,accent:'#001d48'});
 assert.match(body.logo_path,/^estudio-mar\/logo-[0-9a-z-]+\.webp$/);
 assert.deepEqual(body.links,{instagram:'estudio.mar_surf',site:'https://estudiomar.com.br'},'banco recebe só o nome de usuário e o site com https');
 assert.match(s.doc.querySelector('#toast').textContent,/publicada/);
 assert.equal(rows.find(b=>b.slug==='estudio-mar').name,'Estúdio Mar Surf');
 }finally{s.close();}
});

test('Painel da duavesso: only the admin gets in, creates a partner brand from an e-mail, adds owners to existing brands, warns about look-alike names, suspends and marks the R$ 400 plan',async()=>{
 const notAdmin=brandsBackend();
 const s=await setup(sessionFor('dono@exemplo.com'),notAdmin.fetchStub,{path:'/painel'});try{
  await tick(40);assert.match(s.doc.querySelector('#admin-view').textContent,/Área restrita/);
 }finally{s.close();}
 const {calls,fetchStub}=brandsBackend({admin:true});
 const t=await setup(sessionFor('duavesso.co@gmail.com'),fetchStub,{path:'/painel?aba=marcas'});try{
  await tick(40);
  // Caixa de confirmação da loja (no lugar do confirm/prompt do navegador): digita (se houver campo) e confirma
  const askBox=()=>t.doc.querySelector('dialog.ask-dialog[open]');
  const answer=async v=>{await tick(10);const d=askBox();assert(d,'abre a caixa de confirmação da loja');const i=d.querySelector('input');if(i&&v!=null){i.value=v;i.dispatchEvent(new t.w.Event('input',{bubbles:true}));}d.querySelector('button[type=submit]').click();await tick(40);};
  assert(t.doc.querySelector('.adm-tab.on[href="painel?aba=marcas"]'),'aba Marcas aberta');
  const v=t.doc.querySelector('#admin-view');
  assert.equal(v.querySelectorAll('.ad-row').length,3);
  assert(v.querySelector('.ad-row[data-slug="geek"] a[href="minha-marca?marca=geek"]'),'editar a página de qualquer marca');
  const f=v.querySelector('#ad-add'),fe=n=>f.elements.namedItem(n);fe('email').value='nova@marca.com';fe('name').value='Ação & Reação';fe('name').dispatchEvent(new t.w.Event('input',{bubbles:true}));
  assert.equal(fe('slug').value,'acao-reacao','endereço sugerido a partir do nome');
  assert.equal(v.querySelector('#ad-twin').hidden,true,'nome novo: sem aviso');
  const typeName=n=>{fe('name').value=n;fe('name').dispatchEvent(new t.w.Event('input',{bubbles:true}));};
  typeName('Duavesso Geek');assert.equal(v.querySelector('#ad-twin').hidden,false,'nome parecido com a geek: avisa');
  assert.match(v.querySelector('#ad-twin').textContent,/Parece a duavessogeek.*\/marcas\/geek.*Adicionar dono/);
  fe('slug').value='geek';fe('slug').dispatchEvent(new t.w.Event('input',{bubbles:true}));assert.match(v.querySelector('#ad-twin').textContent,/já é da duavessogeek: a conta vira dona dela/);
  delete fe('slug').dataset.touched;typeName('Ação & Reação');assert.equal(v.querySelector('#ad-twin').hidden,true);
  f.dispatchEvent(new t.w.Event('submit',{bubbles:true,cancelable:true}));await tick(40);
  const create=calls.find(c=>c.url.includes('/rpc/admin_create_brand'));assert.deepEqual(JSON.parse(create.init.body),{p_email:'nova@marca.com',p_slug:'acao-reacao',p_name:'Ação & Reação'});
  t.doc.querySelector('.ad-row[data-slug="try84"] [data-act="status"]').click();await answer();
  assert.deepEqual(JSON.parse(calls.find(c=>c.url.includes('/rpc/admin_set_brand_status')).init.body),{p_slug:'try84',p_status:'suspended'});
  t.doc.querySelector('.ad-row[data-slug="try84"] [data-act="plan"]').click();await answer('Pix recebido em 08/10');
  assert.deepEqual(JSON.parse(calls.find(c=>c.url.includes('/rpc/admin_set_brand_plan')).init.body),{p_slug:'try84',p_plan:'paid',p_note:'Pix recebido em 08/10'});
  t.doc.querySelector('.ad-row[data-slug="geek"] [data-act="add-owner"]').click();await answer(' parceiro@geek.com ');
  assert.deepEqual(JSON.parse(calls.filter(c=>c.url.includes('/rpc/admin_create_brand')).at(-1).init.body),{p_email:'parceiro@geek.com',p_slug:'geek',p_name:'duavessogeek'},'Adicionar dono liga a conta à marca que já existe');
  assert.match(t.doc.querySelector('#toast').textContent,/vê a aba Minha Marca/);
  // Pedidos de marca: aba própria; Criar marca leva para a aba Marcas com o formulário preenchido
  t.click('.adm-tab[href="painel?aba=pedidos-de-marca"]');await tick(40);
  assert.equal(t.w.location.search,'?aba=pedidos-de-marca');
  assert.equal(t.doc.querySelector('.adm-badge[data-badge="pedidos-de-marca"]').textContent,'1','pedidos de marca novos no menu');
  const app=t.doc.querySelector('.ad-app[data-app="7"]');assert(app,'pedido de marca na fila');
  assert.match(t.doc.querySelector('#ad-apps-title').textContent,/Pedidos de marca 1 novo/);
  assert.match(app.textContent,/Estúdio Mar Kids.*Ana Souza.*ana@estudiomar\.com.*@estudiomarkids/);
  app.querySelector('[data-app-act="create"]').click();await tick(40);
  assert.equal(t.w.location.search,'?aba=marcas','Criar marca abre a aba Marcas');
  const add=t.doc.querySelector('#ad-add'),ae=n=>add.elements.namedItem(n);
  assert.deepEqual([ae('email').value,ae('name').value,ae('slug').value],['ana@estudiomar.com','Estúdio Mar Kids','estudio-mar-kids'],'Criar marca preenche o formulário');
  t.click('.adm-tab[href="painel?aba=pedidos-de-marca"]');await tick(40);
  t.doc.querySelector('.ad-app[data-app="7"] [data-app-act="contacted"]').click();await tick(40);
  assert.deepEqual(JSON.parse(calls.find(c=>c.url.includes('/rpc/admin_set_application_status')).init.body),{p_id:7,p_status:'contacted'});
  t.click('.adm-tab[href="painel?aba=marcas"]');await tick(40);
  // Excluir loja: marca com peças à venda é barrada; nome errado não apaga; nome certo apaga a marca e as imagens
  const delCalls=()=>calls.filter(c=>c.url.includes('/rpc/admin_delete_brand'));
  t.doc.querySelector('.ad-row[data-slug="geek"] [data-act="delete"]').click();await tick(40);
  assert.match(t.doc.querySelector('#toast').textContent,/tem 2 peças à venda/);assert.equal(askBox(),null,'nem chega a perguntar');assert.equal(delCalls().length,0);
  t.doc.querySelector('.ad-row[data-slug="estudio-mar"] [data-act="delete"]').click();await tick(10);
  {const d=askBox(),i=d.querySelector('input'),go=d.querySelector('button[type=submit]');
   assert.match(d.textContent,/Excluir loja.*Estúdio Mar.*Não dá para desfazer/s);assert.equal(go.disabled,true,'sem o nome, o botão fica travado');
   i.value='Estudio';i.dispatchEvent(new t.w.Event('input',{bubbles:true}));assert.equal(go.disabled,true,'nome errado não libera');
   d.querySelector('[data-close]').click();await tick(20);assert.equal(askBox(),null,'Cancelar fecha');assert.equal(delCalls().length,0);}
  t.doc.querySelector('.ad-row[data-slug="estudio-mar"] [data-act="delete"]').click();await answer('estúdio mar ');
  assert.deepEqual(JSON.parse(delCalls()[0].init.body),{p_slug:'estudio-mar',p_confirm:'estúdio mar'});
  assert.deepEqual(JSON.parse(calls.find(c=>c.url.includes('/storage/v1/object/list/brand-assets')).init.body),{prefix:'estudio-mar',limit:1000});
  const rm=calls.find(c=>c.init.method==='DELETE'&&c.url.endsWith('/storage/v1/object/brand-assets'));
  assert.deepEqual(JSON.parse(rm.init.body),{prefixes:['estudio-mar/logo-a1b2c3d4.webp','estudio-mar/cover-b2c3d4e5f6.webp']},'apaga só as imagens da marca');
  assert.match(t.doc.querySelector('#toast').textContent,/Estúdio Mar foi excluída/);
  t.click('#open-account');await tick(40);assert(t.doc.querySelector('.account-admin[href="painel"]'),'atalho do painel na conta da dona');
 }finally{t.close();}
});

// Painel em abas (migração 0012): pedidos, financeiro e peças e custos -------------------------------
function financeBackend(){
 const base=brandsBackend({admin:true});
 const today=new Date(Date.now()-3*3600e3).toISOString().slice(0,10);
 const orders=[{code:'AV-1042',status:'aguardando_pagamento',created_at:'2026-10-07T15:00:00Z',paid_at:null,payment:'Pix',installments:1,shipping:'standard',subtotal_cents:31980,delivery_cents:1990,discount_cents:0,total_cents:33970,coupon_code:null,customer_name:'Bia Costa',customer_email:'bia@exemplo.com',cep:'01001-000',city:'São Paulo',uf:'SP',address:'Rua Dois, 20',
  items:[{name:'Coração Pixelado',kind:'catalog',base:'black',color:'Preta',size:'M',qty:2,unit_price_cents:15990}],events:[{at:'2026-10-07T15:00:00Z',type:'created',from:null,to:'aguardando_pagamento',source:'checkout'}]}];
 const report={from:today,to:today,bucket:'day',
  current:{site_in:33970,manual_in:45000,in:78970,out:41000,profit:37970,orders:1,pieces:2,piece_cost:9000,brand_share:8000,est_margin:16970},
  previous:{site_in:0,manual_in:30000,in:30000,out:50000,profit:-20000,orders:0,pieces:0,piece_cost:0,brand_share:0,est_margin:0},
  pending:{orders:1,cents:33970},series:[{start:today,in:78970,out:41000}],
  out_by_category:[{category:'Produção',cents:38000},{category:'Repasse a marcas',cents:3000}],
  in_by_source:[{source:'Venda por fora',cents:45000},{source:'Loja online',cents:33970}],
  to_pay_brands:[{slug:'geek',name:'duavessogeek',earned:8000,paid:3000,due:5000}],
  entries:[{source:'site',code:'AV-1042',on:today,kind:'in',category:'Venda online',description:'Pedido AV-1042 · 2 peça(s)',method:'Pix',amount_cents:33970},
   {source:'manual',id:11,on:today,kind:'out',category:'Produção',description:'=Impressão DTF',method:'Pix',amount_cents:38000,brand_slug:null,brand_name:null}]};
 const pieces={custom_unit_cost_cents:5000,products:[
  {id:'geek-coracao',name:'Coração Pixelado',price_cents:15990,active:true,brand_slug:'geek',brand_name:'duavessogeek',unit_cost_cents:4500,brand_base_cents:11990},
  {id:'simples',name:'Oversized Simples',price_cents:9990,active:true,brand_slug:null,brand_name:null,unit_cost_cents:0,brand_base_cents:null}]};
 const json=body=>({ok:true,status:200,json:async()=>body});
 const fetchStub=async(url,init={})=>{
  const u=String(url);
  if(u.includes('/rpc/admin_list_orders')){base.calls.push({url:u,init});const b=JSON.parse(init.body||'{}');return json({counts:{aguardando_pagamento:1,pago:2},orders:b.p_status&&b.p_status!=='aguardando_pagamento'?[]:orders});}
  if(u.includes('/rpc/admin_finance_report')){base.calls.push({url:u,init});return json(report);}
  if(u.includes('/rpc/admin_list_product_finance')){base.calls.push({url:u,init});return json(pieces);}
  return base.fetchStub(url,init);
 };
 return {calls:base.calls,fetchStub};
}
const plain=s=>s.replace(/\s+/g,' ').trim();

test('Painel em abas: início, pedidos (abrir e mudar a situação), financeiro (números, gráfico, lançamento, repasse, planilha) e peças e custos',async()=>{
 const {calls,fetchStub}=financeBackend();
 const t=await setup(sessionFor('duavesso.co@gmail.com'),fetchStub,{path:'/painel'});try{
  await tick(60);
  t.w.confirm=()=>true;
  assert.deepEqual([...t.doc.querySelectorAll('.adm-side .adm-tab span')].map(s=>s.textContent),['Início','Pedidos','Vendas','Financeiro','Cupons','Peças e custos','Marcas','Pedidos de marca','Acessos']);
  assert(t.doc.querySelector('.adm-tab.on[href="painel"]'),'abre no Início');
  assert.equal(t.doc.querySelector('.adm-badge[data-badge="pedidos"]').textContent,'2','pagos para produzir no menu');
  const home=plain(t.doc.querySelector('#adm-main').textContent);
  assert.match(home,/Entradas em 7 diasR\$ 789,70▲ 163%/);
  assert.match(plain(t.doc.querySelector('.adm-todo').textContent),/1aguardando pagamento→2pagos, para produzir/);
  // Pedidos
  t.click('.adm-tab[href="painel?aba=pedidos"]');await tick(40);
  const row=t.doc.querySelector('.adm-order[data-code="AV-1042"]');assert(row,'pedido na lista');
  assert.match(plain(row.textContent),/AV-1042.*Bia CostaSão Paulo · SP2R\$ 339,70PixAguardando pagamento/);
  row.click();const det=()=>t.doc.querySelector('.adm-detail[data-detail="AV-1042"]');
  assert.equal(det().hidden,false,'clique abre o detalhe');
  assert.match(plain(det().textContent),/2× Coração Pixelado.*TotalR\$ 339,70.*Rua Dois, 20.*bia@exemplo\.com.*Aguardando pagamento/);
  det().querySelector('[data-to="pago"]').click();await tick(40);
  assert.deepEqual(JSON.parse(calls.find(c=>c.url.includes('/rpc/admin_set_order_status')).init.body),{p_code:'AV-1042',p_status:'pago'});
  assert.equal(det().hidden,false,'o detalhe continua aberto depois de atualizar');
  t.click('.adm-chip[href="painel?aba=pedidos&situacao=pago"]');await tick(40);
  assert(calls.some(c=>c.url.includes('/rpc/admin_list_orders')&&JSON.parse(c.init.body).p_status==='pago'),'filtra no banco');
  assert.match(t.doc.querySelector('.adm-empty').textContent,/Nenhum pedido em "Pagamento confirmado"/);
  // Financeiro
  t.click('.adm-tab[href="painel?aba=financeiro"]');await tick(60);
  const main=t.doc.querySelector('#adm-main'),kpis=[...main.querySelectorAll('.adm-kpis:not(.adm-kpis-sm) .adm-kpi')];
  assert.deepEqual(kpis.map(k=>plain(k.querySelector('strong').textContent)),['R$ 789,70','R$ 410,00','R$ 379,70','R$ 50,00']);
  assert.match(kpis[0].querySelector('.adm-delta').className,/is-good/);assert.match(kpis[1].querySelector('.adm-delta').className,/is-good/,'saídas caíram: bom sinal');
  assert.match(plain(kpis[2].textContent),/margem 48%/);
  assert(main.querySelector('.viz svg path'),'gráfico de colunas');
  assert.equal(main.querySelectorAll('.viz-table tbody tr').length,1,'mesmos números em tabela');
  assert.deepEqual([...main.querySelectorAll('.viz-hbars')[0].querySelectorAll('.viz-hl')].map(n=>n.textContent),['Produção','Repasse a marcas']);
  main.querySelector('.viz-hit').dispatchEvent(new t.w.Event('pointerenter'));
  const tip=main.querySelector('.viz-tip');assert.equal(tip.hidden,false,'dica ao passar o mouse');
  assert.match(plain(tip.textContent),/R\$ 789,70Entradas.*R\$ 410,00Saídas.*R\$ 379,70Lucro/);
  // Novo lançamento: repasse exige a marca; valor em formato brasileiro
  t.click('#fin-new');const dlg=t.doc.querySelector('.fin-dialog');assert(dlg?.open,'abre o formulário');
  const ff=dlg.querySelector('.fin-form'),fv=(n,v)=>{ff.elements.namedItem(n).value=v;};
  const out=dlg.querySelector('input[name=kind][value=out]');out.checked=true;out.dispatchEvent(new t.w.Event('change',{bubbles:true}));
  assert.deepEqual([...ff.elements.namedItem('category').options].map(o=>o.value).slice(0,2),['Produção','Frete'],'categorias de saída');
  fv('category','Repasse a marcas');ff.elements.namedItem('category').dispatchEvent(new t.w.Event('change',{bubbles:true}));
  assert.equal(dlg.querySelector('.fin-brand').hidden,false,'repasse pede a marca');
  fv('amount','1.234,56');fv('description','Repasse de outubro');
  ff.dispatchEvent(new t.w.Event('submit',{bubbles:true,cancelable:true}));await tick(20);
  assert.match(t.doc.querySelector('#toast').textContent,/Escolha a marca do repasse/);
  fv('brand','geek');ff.dispatchEvent(new t.w.Event('submit',{bubbles:true,cancelable:true}));await tick(40);
  const entry=JSON.parse(calls.find(c=>c.url.includes('/rpc/admin_add_entry')).init.body);
  assert.match(entry.p_occurred_on,/^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual({...entry,p_occurred_on:'hoje'},{p_kind:'out',p_category:'Repasse a marcas',p_amount_cents:123456,p_occurred_on:'hoje',p_method:'Pix',p_description:'Repasse de outubro',p_brand_slug:'geek'});
  assert.equal(t.doc.querySelector('.fin-dialog'),null,'fecha ao salvar');await tick(40);
  // Registrar repasse já vem preenchido com o que falta pagar
  t.click('#adm-main [data-repasse="geek"]');const rp=t.doc.querySelector('.fin-dialog .fin-form');
  assert.deepEqual([rp.elements.namedItem('amount').value,rp.elements.namedItem('category').value,rp.elements.namedItem('brand').value],['50,00','Repasse a marcas','geek']);
  t.doc.querySelector('.fin-dialog [data-close]').click();
  // Apagar lançamento manual
  t.click('#adm-main [data-del="11"]');await tick(10);
  {const d=t.doc.querySelector('dialog.ask-dialog[open]');assert(d,'pede confirmação na caixa da loja');assert.match(d.textContent,/Apagar lançamento/);d.querySelector('button[type=submit]').click();}await tick(40);
  assert.deepEqual(JSON.parse(calls.find(c=>c.url.includes('/rpc/admin_delete_entry')).init.body),{p_id:11});
  await tick(40);
  // Planilha: ; e vírgula decimal, fórmula neutralizada
  let blob=null;t.w.URL.createObjectURL=b=>{blob=b;return 'blob:planilha';};t.w.URL.revokeObjectURL=()=>{};
  const linkClick=t.w.HTMLAnchorElement.prototype.click;t.w.HTMLAnchorElement.prototype.click=function(){};
  t.click('#fin-csv');t.w.HTMLAnchorElement.prototype.click=linkClick;assert(blob,'gera a planilha');
  const csv=await new Promise(r=>{const fr=new t.w.FileReader();fr.onload=()=>r(fr.result);fr.readAsText(blob);});
  assert.match(csv,/Data;Tipo;Categoria;Descrição;Forma;Origem;Marca;Valor \(R\$\)/);
  assert.match(csv,/;Entrada;Venda online;Pedido AV-1042 · 2 peça\(s\);Pix;Loja;;339,70/);
  assert.match(csv,/;Saída;Produção;'=Impressão DTF;Pix;Manual;;380,00/,'texto que começa com = não vira fórmula');
  // Peças e custos
  t.click('.adm-tab[href="painel?aba=pecas"]');await tick(40);
  const tr=t.doc.querySelector('tr[data-id="geek-coracao"]');
  assert.equal(plain(tr.querySelector('[data-k=brand]').textContent),'R$ 40,00','parte da marca = preço − preço base');
  assert.equal(plain(tr.querySelector('[data-k=duav]').textContent),'R$ 74,90','duavesso = preço − custo − parte da marca');
  const cost=tr.querySelector('[name=cost]');cost.value='50,00';cost.dispatchEvent(new t.w.Event('input',{bubbles:true}));
  assert.equal(plain(tr.querySelector('[data-k=duav]').textContent),'R$ 69,90','recalcula enquanto digita');
  tr.querySelector('[data-save]').click();await tick(40);
  assert.deepEqual(JSON.parse(calls.find(c=>c.url.includes('/rpc/admin_set_product_finance')).init.body),{p_product_id:'geek-coracao',p_unit_cost_cents:5000,p_brand_base_cents:11990});
  assert.equal(t.doc.querySelector('tr[data-id="simples"] [name=base]'),null,'peça da duavesso não tem preço base');
  const custom=t.doc.querySelector('tr[data-custom] [name=cost]');assert.equal(custom.value,'50,00');
  custom.value='55';t.doc.querySelector('tr[data-custom] [data-save]').click();await tick(40);
  assert.deepEqual(JSON.parse(calls.find(c=>c.url.includes('/rpc/admin_set_custom_cost')).init.body),{p_cents:5500});
 }finally{t.close();}
});

test('Minha Marca → Vendas: o dono vê vendas, lucro, saldo a receber, gráfico e peças do período, sem dados de clientes',async()=>{
 const base=brandsBackend();
 const today=new Date(Date.now()-3*3600e3).toISOString().slice(0,10),ago=n=>new Date(Date.now()-3*3600e3-n*864e5).toISOString().slice(0,10);
 const sales={bucket:'day',current:{sales:223860,pieces:14,profit:56000,orders:12},previous:{sales:183870,pieces:11,profit:44000,orders:10},
  series:[{start:ago(1),profit:20000,previous:10000},{start:today,profit:36000,previous:34000}],
  top:[{product_id:'geek-coracao',name:'Coração Pixelado',qty:9,sales:143910,profit:36000,base_cents:11990,price_cents:15990}],
  sizes:[{size:'M',qty:6},{size:'G',qty:5}],states:[{uf:'SP',qty:6},{uf:'RJ',qty:4}],
  balance:{earned:84000,received:28000,last:{on:ago(7),cents:28000,method:'Pix'}}};
 const fetchStub=async(url,init={})=>{if(String(url).includes('/rpc/brand_sales_report')){base.calls.push({url:String(url),init});return {ok:true,status:200,json:async()=>sales};}return base.fetchStub(url,init);};
 const s=await setup(sessionFor('dono@exemplo.com'),fetchStub,{path:'/minha-marca?marca=estudio-mar&aba=vendas'});try{
  await tick(60);
  const v=s.doc.querySelector('#editor-view');
  assert.deepEqual([...v.querySelectorAll('.me-tabs a')].map(a=>[a.textContent,a.classList.contains('on')]),[['Minha página',false],['Vendas',true]]);
  const req=JSON.parse(base.calls.find(c=>c.url.includes('/rpc/brand_sales_report')).init.body);
  assert.deepEqual(req,{p_slug:'estudio-mar',p_from:ago(29),p_to:today},'30 dias até hoje');
  assert.deepEqual([...v.querySelectorAll('.adm-kpi strong')].map(n=>plain(n.textContent)),['R$ 2.238,60','14','R$ 560,00','R$ 186,55']);
  assert.match(plain(v.querySelectorAll('.adm-kpi')[2].textContent),/▲ 27%/,'lucro contra o período anterior');
  assert.deepEqual([...v.querySelectorAll('.me-bal strong')].map(n=>plain(n.textContent)),['R$ 560,00','R$ 280,00',`${ago(7).split('-').reverse().join('/')}`],'a receber = ganho − recebido');
  assert(v.querySelector('.viz polyline'),'gráfico do lucro');assert.equal(v.querySelectorAll('.viz-legend span').length,2,'legenda: este período e o anterior');
  assert.match(plain(v.querySelector('.adm-table tbody').textContent),/Coração Pixelado.*9.*R\$ 1\.439,10.*R\$ 119,90.*R\$ 360,00/);
  assert.deepEqual([...v.querySelectorAll('.me-ufs span')].map(n=>plain(n.textContent)),['SP 6','RJ 4']);
  assert(!v.textContent.includes('@'),'nenhum e-mail na tela');
  v.querySelector('.adm-seg a[href$="periodo=7"]').click();await tick(60);
  assert.deepEqual(JSON.parse(base.calls.filter(c=>c.url.includes('/rpc/brand_sales_report')).at(-1).init.body),{p_slug:'estudio-mar',p_from:ago(6),p_to:today},'7 dias');
  v.querySelector('.me-tabs a[href="minha-marca?marca=estudio-mar"]').click();await tick(60);
  assert(s.doc.querySelector('#me-form'),'volta para o editor da página');
  s.click('#open-account');await tick(40);s.doc.querySelector('.account-tab[data-acc-tab="brand"]').click();
  assert(s.doc.querySelector('.acc-brand a[href="minha-marca?marca=estudio-mar&aba=vendas"]'),'atalho de vendas na conta');
 }finally{s.close();}
});

test('Para você (/para-voce): página própria no menu, arraste e compare, e "Contar minha ideia" abre o estúdio no modo sob medida',async()=>{
 const s=await setup({},undefined,{path:'/para-voce'});try{
  await new Promise(r=>setTimeout(r,20));
  const v=s.doc.querySelector('#para-voce-view');
  assert.equal(v.hidden,false,'página visível');assert.equal(s.doc.querySelector('#shop-view').hidden,true,'loja escondida');
  assert.match(s.doc.title,/^Camiseta personalizada a partir de 1 peça · Para você · duavesso$/);
  assert(s.doc.querySelector('.desktop-nav a[href="para-voce"]'),'link no menu');assert(s.doc.querySelector('#mobile-menu a[href="para-voce"]'),'link no menu do celular');
  assert.match(v.querySelector('h1').textContent,/a partir de 1 peça/);
  assert.equal(v.querySelectorAll('.pv-frame').length,4,'quatro fotos na janela do estúdio');
  const cmp=v.querySelector('#pv-cmp'),range=cmp.querySelector('input[type=range]');
  assert.equal(range.getAttribute('aria-label'),'Arraste para comparar a camiseta de concorrente com a da duavesso');
  range.value='30';range.dispatchEvent(new s.w.Event('input',{bubbles:true}));
  assert.equal(cmp.style.getPropertyValue('--x'),'30%','a linha acompanha o controle');
  assert.match(cmp.querySelector('.pv-l').textContent,/Concorrente.*imagem ilustrativa/);
  assert.match(v.querySelector('.pv-ours').textContent,/100% algodão penteado, 180 g\/m²/);
  v.querySelector('a[href="estudio?modo=ideia"]').click();await new Promise(r=>setTimeout(r,20));
  assert.equal(s.w.location.pathname,'/estudio');assert.equal(s.doc.querySelector('#studio-view').hidden,false);
  assert.equal(s.doc.querySelector('[data-mode="brief"]').getAttribute('aria-pressed'),'true','estúdio abre em Descrever a ideia');
  assert.equal(s.doc.querySelector('#brief-fields').hidden,false);
 }finally{s.close();}
});

test('fotos protegidas: sem "Salvar imagem" no botão direito e sem arrastar; links e campos seguem normais',async()=>{
 const s=await setup({},undefined,{path:'/para-voce'});try{
  await new Promise(r=>setTimeout(r,20));
  const fire=(el,type)=>{const e=new s.w.MouseEvent(type,{bubbles:true,cancelable:true});el.dispatchEvent(e);return e.defaultPrevented;};
  assert.equal(fire(s.doc.querySelector('.pv-frame img'),'contextmenu'),true,'foto do topo da Para você');
  assert.equal(fire(s.doc.querySelector('#product-grid img'),'contextmenu'),true,'foto da coleção');
  assert.equal(fire(s.doc.querySelector('.pv-frame img'),'dragstart'),true,'não arrasta a foto');
  assert.equal(fire(s.doc.querySelector('.pv-base'),'dragstart'),true,'nem o cartão com foto (link)');
  assert.equal(fire(s.doc.querySelector('.brand-card, #product-grid .product-card'),'dragstart'),true,'nem os cartões da loja');
  assert.equal(fire(s.doc.querySelector('.desktop-nav a[href="para-voce"]'),'contextmenu'),false,'link mantém o menu');
  assert.equal(fire(s.doc.querySelector('#search'),'contextmenu'),false,'campo de texto mantém o menu');
 }finally{s.close();}
});

test('janela da peça: setas trocam a foto (dando a volta) e a barra passa para a peça anterior ou a próxima sem fechar',async()=>{
 const s=await setup();try{
  const grid=[...s.doc.querySelectorAll('#product-grid button[data-product]')].map(b=>b.dataset.product);
  s.click(`#product-grid button[data-product="${grid[0]}"]`);await new Promise(r=>setTimeout(r,20));
  const dlg=s.doc.querySelector('#product-dialog');assert(dlg.open);
  const count=()=>s.doc.querySelector('#detail-count').textContent;
  assert.equal(count(),'1 / 3');
  s.click('.detail-arrow.next');assert.equal(count(),'2 / 3','seta da direita avança a foto');
  s.click('.detail-arrow.prev');s.click('.detail-arrow.prev');assert.equal(count(),'3 / 3','da primeira, a seta da esquerda vai para a última');
  assert.equal(s.doc.querySelector('.detail-pager-pos').textContent,`1 de ${grid.length}`);
  const nextBtn=s.doc.querySelector('.detail-pager-btn.next');
  assert.match(nextBtn.getAttribute('aria-label'),/^Próxima peça: /);
  assert.equal(s.doc.querySelector('.detail-pager-btn.prev').dataset.go,grid[grid.length-1],'a anterior da primeira é a última');
  nextBtn.click();await new Promise(r=>setTimeout(r,20));
  assert.equal(s.w.location.pathname,`/produto/${grid[1]}`,'endereço da próxima peça');
  assert(dlg.open,'a janela continua aberta');
  assert.equal(s.doc.querySelector('.detail-pager-pos').textContent,`2 de ${grid.length}`);
  assert.equal(s.doc.activeElement,s.doc.querySelector('.detail-pager-btn.next'),'o foco fica no botão de próxima peça');
 }finally{s.close();}
 const b=await setup({},undefined,{path:'/marcas/geek'});try{
  await new Promise(r=>setTimeout(r,20));
  b.click('#marcas-view [data-product="geek-coracao"]');await new Promise(r=>setTimeout(r,20));
  assert.equal(b.doc.querySelector('.detail-pager-pos').textContent,'5 de 6','na loja da marca, só as peças dela');
  assert.equal(b.doc.querySelector('.detail-pager-btn.next').dataset.go,'geek-carpa');
 }finally{b.close();}
});

test('nova coleção: sem peças à venda, a página inicial mostra o aviso com lista, esconde promoções e as edições ficam em breve',async()=>{
 const s=await setup({},undefined,{catalog:'empty'});try{
  const d=s.doc;
  assert.equal(d.querySelector('#new-soon').hidden,false,'aviso de nova coleção no lugar das novidades');
  assert.equal(d.querySelector('#new-row').hidden,true);assert.equal(d.querySelector('#new-title').textContent,'Nova coleção em breve');
  assert.equal(d.querySelector('#promocoes').hidden,true,'sem promoções');assert.equal(d.querySelector('.desktop-nav .nav-promo').hidden,true,'link de promoções escondido');
  assert.equal(d.querySelector('#edicoes').hidden,true,'sem peças, os cartões de edição saem');
  assert.match(d.querySelector('#edition-strip').textContent,/Edição Geek.*Marileus.*Edição Arte.*em breve/s,'as edições viram uma faixa junto das marcas');
  assert.equal(d.querySelectorAll('#product-grid .product-card').length,0);
  assert.equal(d.querySelector('#colecao').hidden,true,'Todas as camisas some sem peças');assert.equal(d.querySelector('.desktop-nav a[href="#colecao"]').hidden,true);assert.equal(d.querySelector('.search-toggle').hidden,true,'sem busca');
  assert.deepEqual([...d.querySelectorAll('#shop-view > section:not([hidden])')].map(x=>x.id),['inicio','marcas-home','estudio-home','novidades','sobre'],'sem peças, a página lidera com as marcas e o estúdio');
  const home=d.querySelector('#brand-grid .mh-card');assert.equal(home.getAttribute('href'),'marileus','cartão grande da Marileus na página inicial');assert(d.querySelector('#brand-grid .mk-join[data-join]'),'convite para novas marcas');
  d.querySelector('#sobre [data-join]').click();assert(d.querySelector('dialog.join-dialog'),'Quero minha marca abre o formulário');d.querySelector('dialog.join-dialog').remove();
  assert(d.querySelector('#soon-form input[type=email][required]'),'lista de espera');
 }finally{s.close();}
 const m=await setup({},undefined,{catalog:'empty',path:'/marcas'});try{
  await new Promise(r=>setTimeout(r,20));
  const card=m.doc.querySelector('#marcas-view .mh-card');
  assert.equal(card.getAttribute('href'),'marileus','cartão da Marileus vai direto ao site');
  assert.match(card.textContent,/Site exclusivo/);assert.match(card.textContent,/Edição Geek/);
  assert.match(m.doc.querySelector('#marcas-view .mh-eds').textContent,/Edição Geek.*Marileus.*Edição Arte.*Em breve/s,'edições com as marcas');
 }finally{m.close();}
});

test('/admin: login por usuário e senha com sessão própria; abas Vendas, Cupons (criar com usos máximos) e Acessos; Sair volta ao login',async()=>{
 const base=financeBackend(),calls=[];
 const json=(body,status=200)=>({ok:status<300,status,json:async()=>body});
 const coupons=[{code:'VOLTA10',kind:'percent',value:10,min_subtotal_cents:0,max_uses:50,uses:12,active:true,starts_at:null,ends_at:'2026-12-31T23:59:59-03:00',created_at:'2026-11-01T12:00:00Z',state:'ativo',paid_orders:9,discount_cents:14390,sales_cents:129510},
  {code:'MENOS20',kind:'fixed',value:2000,min_subtotal_cents:20000,max_uses:null,uses:0,active:false,starts_at:null,ends_at:null,created_at:'2026-10-01T12:00:00Z',state:'pausado',paid_orders:0,discount_cents:0,sales_cents:0}];
 const sales={from:'2026-10-16',to:'2026-11-14',current:{sales:75950,pieces:5,orders:3,brand_share:9600,piece_cost:22500},previous:{sales:15990,pieces:1,orders:1,brand_share:0,piece_cost:4500},
  by_brand:[{slug:'geek',kind:'brand',name:'Marileus',sales:57560,pieces:4,orders:2,brand_share:9600,piece_cost:18000},{slug:null,kind:'own',name:'duavesso',sales:18390,pieces:1,orders:1,brand_share:0,piece_cost:4500}],
  top:[{product_id:'geek-coracao',name:'Coração Pixelado',brand_slug:'geek',brand_name:'Marileus',qty:3,sales:43170,orders:2},{product_id:'heavy-avesso',name:'Heavy · Do Avesso',brand_slug:null,brand_name:'duavesso',qty:1,sales:18390,orders:1}],
  sizes:[{size:'M',qty:3},{size:'G',qty:2}]};
 const access=[{login:'admin@admin.duavesso.invalid',username:'admin',has_account:true,last_sign_in_at:'2026-11-14T15:00:00Z',me:true},{login:'duavesso.co@gmail.com',username:null,has_account:true,last_sign_in_at:null,me:false}];
 const fetchStub=async(url,init={})=>{
  const u=String(url),body=init.body&&typeof init.body==='string'?JSON.parse(init.body):{};
  if(u.includes('/auth/v1/token?grant_type=password')){calls.push({u,body});
   if(body.password!=='senha-certa-123')return json({error_code:'invalid_credentials',msg:'Invalid login credentials'},400);
   return json({access_token:'adm-tok',refresh_token:'adm-ref',expires_in:3600,user:{id:'u-admin',email:body.email,user_metadata:{},app_metadata:{provider:'email'}}});}
  if(u.includes('/auth/v1/logout')){calls.push({u,body});return json(null,204);}
  if(u.includes('/rpc/admin_balance'))return json({in:123970,out:41000,balance:82970,site_in:33970,manual_in:90000,on:'2026-11-14'});
  if(u.includes('/rpc/admin_list_coupons'))return json(coupons);
  if(u.includes('/rpc/admin_save_coupon')||u.includes('/rpc/admin_set_coupon_active')||u.includes('/rpc/admin_access_remove')){calls.push({u,body});return json({});}
  if(u.includes('/rpc/admin_sales_report')){calls.push({u,body});return json(sales);}
  if(u.includes('/rpc/admin_access_list'))return json(access);
  return base.fetchStub(url,init);
 };
 // A conta da loja (mesmo sendo a do e-mail antigo) não vale no /admin: a sessão de lá é outra
 const t=await setup(sessionFor('duavesso.co@gmail.com'),fetchStub,{path:'/admin'});try{
  await tick(40);
  assert(t.doc.documentElement.classList.contains('admin-area'),'sem o cabeçalho da loja');
  const form=t.doc.querySelector('#adm-login');assert(form,'tela de login');
  assert.equal(t.doc.querySelector('.adm'),null,'painel fechado sem login de administrador');
  const submit=f=>f.dispatchEvent(new t.w.Event('submit',{bubbles:true,cancelable:true}));
  submit(form);await tick(10);
  assert.match(t.doc.querySelector('#adm-login-msg').textContent,/Digite o usuário e a senha/);
  form.elements.namedItem('username').value=' Admin ';form.elements.namedItem('password').value='errada';submit(form);await tick(30);
  assert.equal(calls[0].body.email,'admin@admin.duavesso.invalid','o usuário vira a conta interna');
  assert.match(t.doc.querySelector('#adm-login-msg').textContent,/Usuário ou senha incorretos/);
  assert.equal(form.elements.namedItem('password').value,'','senha errada não fica no campo');
  form.elements.namedItem('password').value='senha-certa-123';submit(form);await tick(80);
  assert.equal(t.doc.querySelector('#adm-login'),null);
  assert.deepEqual([...t.doc.querySelectorAll('.adm-side .adm-tab span')].map(s=>s.textContent),['Início','Pedidos','Vendas','Financeiro','Cupons','Peças e custos','Marcas','Pedidos de marca','Acessos']);
  assert.equal(JSON.parse(t.w.localStorage.getItem('duavesso.admin.session.v1')).access_token,'adm-tok','sessão própria do /admin');
  assert.equal(JSON.parse(t.w.localStorage.getItem('duavesso.session.v1')).access_token,'tok','a sessão da loja fica como estava');
  assert.equal(t.doc.querySelector('.adm-user span').textContent,'admin');
  assert.match(plain(t.doc.querySelector('.adm-balance').textContent),/Saldo em caixaR\$ 829,70/);
  assert(t.doc.querySelector('.adm-tab.on[href="admin"]'),'os links do painel ficam no /admin');
  // Vendas: cada marca e o ranking das camisetas
  t.click('.adm-tab[href="admin?aba=vendas"]');await tick(40);
  const vendas=plain(t.doc.querySelector('#adm-main').textContent);
  assert.match(vendas,/VendidoR\$ 759,50/);assert.match(vendas,/Peças vendidas5/);
  assert.deepEqual([...t.doc.querySelectorAll('.adm-sales tbody tr')].map(r=>plain(r.cells[0].querySelector('b').textContent)+' '+plain(r.cells[3].textContent)),['Marileus R$ 575,60','duavesso R$ 183,90']);
  assert.deepEqual([...t.doc.querySelectorAll('.adm-rank tbody tr')].map(r=>`${r.cells[0].textContent} ${r.cells[1].querySelector('b').textContent} ${r.cells[2].textContent}`),['1º Coração Pixelado 3','2º Heavy · Do Avesso 1']);
  // Cupons: lista com usos e situação; novo cupom com valor e número máximo de usos
  t.click('.adm-tab[href="admin?aba=cupons"]');await tick(40);
  const rows=[...t.doc.querySelectorAll('.adm-coupons tbody tr')];
  assert.match(plain(rows[0].textContent),/VOLTA1010% ?12 de 50 ?até 31\/12\/2026 ?9R\$ 143,90 de desconto dado ?Ativo/);
  assert.match(plain(rows[1].textContent),/MENOS20R\$ 20,00em compras a partir de R\$ 200,00 ?0sem limite de usos.*Pausado/);
  assert.equal(rows[0].querySelector('[data-act="delete"]'),null,'cupom usado não tem Excluir');assert(rows[1].querySelector('[data-act="delete"]'));
  t.click('#cup-new');
  const cf=t.doc.querySelector('.cup-form'),ce=n=>cf.elements.namedItem(n);
  ce('code').value='natal 15';ce('code').dispatchEvent(new t.w.Event('input',{bubbles:true}));assert.equal(ce('code').value,'NATAL15');
  ce('value').value='95';submit(cf);await tick(10);
  assert.match(t.doc.querySelector('#cup-msg').textContent,/de 1 a 90/);
  ce('value').value='15';ce('min').value='100,00';ce('max').value='30';ce('to').value='2026-12-25';submit(cf);await tick(40);
  const saved=calls.find(c=>c.u.includes('admin_save_coupon')).body;
  assert.deepEqual(saved,{p_code:'NATAL15',p_kind:'percent',p_value:15,p_min_subtotal_cents:10000,p_max_uses:30,p_starts_at:null,p_ends_at:'2026-12-25T23:59:59-03:00',p_active:true,p_new:true});
  assert.equal(t.doc.querySelector('.cup-form'),null,'fecha depois de salvar');
  t.doc.querySelector('.adm-coupons tbody tr [data-act="toggle"]').click();await tick(40);
  assert.deepEqual(calls.find(c=>c.u.includes('admin_set_coupon_active')).body,{p_code:'VOLTA10',p_active:false});
  // Acessos: o usuário em uso não pode ser desligado; o e-mail antigo pode
  t.click('.adm-tab[href="admin?aba=acessos"]');await tick(40);
  const acc=plain(t.doc.querySelector('#adm-main').textContent);
  assert.match(acc,/admin vocêConta criada.*em uso agora/);assert.match(acc,/Acesso antigo, pela conta da loja/);
  assert.deepEqual([...t.doc.querySelectorAll('[data-remove]')].map(b=>b.dataset.remove),['duavesso.co@gmail.com']);
  assert(t.doc.querySelector('#acc-pass'),'troca de senha para quem entrou por usuário');
  // Sair: volta para o login e a sessão de administrador some
  t.click('#adm-exit');await tick(40);
  assert(t.doc.querySelector('#adm-login'),'login de novo');
  assert.equal(t.w.localStorage.getItem('duavesso.admin.session.v1'),null);
  assert(calls.some(c=>c.u.includes('/auth/v1/logout')),'sessão revogada no servidor');
 }finally{t.close();}
});
