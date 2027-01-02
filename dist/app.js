import {PRODUCTS,LOCAL_SHIPPING,discountOf,SIZES,ALL_SIZES,sizesOf,MARILEUS_MEASURES,CUSTOM,freeShippingMin,setPromos,promoGoals,INSTALLMENTS,installment,customMode,shippingSuggestion,money,escapeHTML as esc,totals,quotedDelivery,addItem,changeQuantity,normalizeCart,validImageURL,garmentLabel,PRINT_ZONES,PRINT_ZONE_AT,isZone,MAX_PRINTS,printsSummary} from './commerce.js';
import {CHEST_Y,UNIT} from './studio-placement.js';
import {PAGAMENTO_ONLINE,payOrder,checkPayment,online,rpc,uploadDesign,dataURLToBlob,getUser,signIn,signUp,signOut,resetPassword,updatePassword,signInWithGoogle,handleAuthRedirect,fetchProfile,updateProfile,fetchMyOrders,fetchPromos,checkCoupon,fetchBrands,fetchBrand,myBrands,updateBrand,uploadBrandAsset,brandAssetURL,isAdmin,adminListBrands,adminCreateBrand,adminSetBrandStatus,adminSetBrandPlan,adminSetBrandEdition,adminRemoveOwner,adminDeleteBrand,adminDeleteBrandAssets,deleteMyBrand,deleteBrandAssets,applyBrand,adminListApplications,adminSetApplicationStatus,adminListOrders,adminSetOrderStatus,adminListProductFinance,adminSetProductFinance,adminSetCustomCost,adminAddEntry,adminDeleteEntry,adminFinanceReport,brandSalesReport,ADMIN_AREA,signInAdmin,adminUsername,adminAccessList,adminAccessAdd,adminAccessRemove,adminListCoupons,adminSaveCoupon,adminSetCouponActive,adminDeleteCoupon,adminSalesReport,adminBalance,myEmailPreferences,setMyMarketing,quoteShipping,adminMakeLabel,adminShippingSender,adminSetShippingSender,adminSetProductPrice,fetchLivePrices,adminDesignURL} from './api.js';
import {VIZ,columnsChart,lineChart,hbars,wireCharts} from './charts.js';
import {BRANDS,brandFromRow,EDITIONS,editionName} from './brands.js';
import {SITE,parseRoute,isAppPath,pageMeta,productPath,brandList,findBrand,setBrandList,upsertBrandRow} from './pages.js';
import {themeCSS,themeStyle,normalizeTheme,DEFAULT_THEME} from './brand-theme.js';
import {createColorPicker,eyedropperIcon,pickFromScreen} from './color-picker.js';
const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>[...root.querySelectorAll(selector)];
let filter='all';
const BASE_LABEL={white:'Off white',black:'Preto lavado',brown:'Marrom',gray:'Cinza'};
const baseName=b=>BASE_LABEL[b]||'Preto lavado';
function graphicHTML(p){return p.graphic?`<span class="product-graphic ${p.graphicClass}">${esc(p.graphic)}</span>`:'';}
const TEE_WIDTHS=[400,800,1254];
function teePicture(base,alt,sizes,attrs=''){return `<picture><source type="image/webp" srcset="${TEE_WIDTHS.map(w=>`assets/tee-${base}-${w}.webp ${w}w`).join(', ')}" sizes="${sizes}"><img src="assets/tee-${base}-1254.jpg" alt="${alt}" width="1254" height="1254" decoding="async" ${attrs}></picture>`;}
const PHOTO_WIDTHS=[400,800,1024];
// defer=true: guarda os endereços em data-* e só baixa quando wakePhotos() for chamada (fotos 2 e 3 dos cards).
function photoPicture(name,alt,sizes,attrs='',defer=false){const d=defer?'data-':'';return `<picture><source type="image/webp" ${d}srcset="${PHOTO_WIDTHS.map(w=>`assets/${name}-${w}.webp ${w}w`).join(', ')}" sizes="${sizes}"><img ${d}src="assets/${name}-1024.jpg" alt="${alt}" width="1024" height="1536" decoding="async" ${attrs}></picture>`;}
const variantOf=(p,base)=>p.variants?(p.variants.find(v=>v.base===base)||p.variants[0]):null;
const photosOf=(p,base)=>{const v=variantOf(p,base);if(v)return v.photos;return Array.isArray(p.photos)&&p.photos.length?p.photos:null;};
const colorDots=p=>{if(!p.variants)return '';const fits=[...new Set(p.variants.map(v=>v.fit).filter(Boolean))],tones=[...new Map(p.variants.map(v=>[v.tone||v.color,v.swatch])).values()];return `<span class="color-dots">${tones.map(c=>`<i class="color-dot" style="background:${c}"></i>`).join('')} ${tones.length} cores${fits.length>1?` · ${fits.length} modelagens`:''}</span>`;};
function cardVisual(p){const ph=photosOf(p);if(!ph)return `<div class="product-visual">${teePicture(p.base,`${p.name}, ${p.color}`,'(max-width:700px) 48vw, 24vw','loading="lazy"')}${graphicHTML(p)}</div>`;return `<div class="product-visual poses">${ph.map((n,i)=>`<div class="pose${i?'':' is-active'}">${photoPicture(n,`${p.name}, ${p.color}, pose ${i+1}`,'(max-width:700px) 48vw, 24vw','loading="lazy"',i>0)}</div>`).join('')}</div>`;}
const wakePhotos=root=>$$('[data-srcset],[data-src]',root).forEach(n=>{if(n.dataset.srcset){n.srcset=n.dataset.srcset;delete n.dataset.srcset;}if(n.dataset.src){n.loading="eager";n.src=n.dataset.src;delete n.dataset.src;}});
// As poses 2 e 3 só existem para o efeito ao passar o mouse; no celular nunca são baixadas.
function wirePoseHovers(){if(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;$$('.poses').forEach(v=>{if(v.dataset.posed)return;const poses=$$('.pose',v);if(poses.length<2)return;v.dataset.posed='1';let idx=0,timer=null;const show=i=>poses.forEach((el,k)=>el.classList.toggle('is-active',k===i));const stop=()=>{clearInterval(timer);timer=null;idx=0;show(0);};const start=()=>{if(timer)return;wakePhotos(v);timer=setInterval(()=>{idx=(idx+1)%poses.length;show(idx);},760);};const host=v.closest('.product-image-button')||v.closest('.brand-prod')||v;host.addEventListener('mouseenter',start);host.addEventListener('mouseleave',stop);host.addEventListener('focusin',start);host.addEventListener('focusout',stop);});}
// Cartão de peça: o mesmo na coleção da página inicial e nas lojas das marcas
// Marketplace: cada peça é de uma marca, e a marca está numa edição (Geek, Arte…)
const brandOf=p=>p.brand?findBrand(p.brand):null;
const brandNameOf=p=>brandOf(p)?.name||BRANDS.find(b=>b.slug===p.brand)?.name||'duavesso';
const editionOf=p=>brandOf(p)?.edition||null;
// Preço "de/por": o antigo riscado ao lado do atual
const priceHTML=p=>discountOf(p)?`<s class="price-was"><span class="sr-only">De </span>${money(p.compareAt)}</s> <b class="price-now"><span class="sr-only">por </span>${money(p.price)}</b>`:money(p.price);
// Cartão de peça: o mesmo na página inicial (prateleiras e grade) e nas lojas das marcas (sem o nome da marca)
const productCardHTML=(p,{brand=true}={})=>{const off=discountOf(p);return `<article class="product-card"><button class="product-image-button" data-product="${p.id}"><span class="sr-only">Ver ${p.name}: </span>${cardVisual(p)}<span class="product-tag">${p.tag}</span>${off?`<span class="product-off">−${off}%</span>`:''}<span class="product-add" aria-hidden="true">＋</span></button>${brand?`<p class="product-brand">${esc(brandNameOf(p))}</p>`:''}<div class="product-meta"><h3><a href="produto/${p.id}">${p.name}</a></h3><span class="price">${priceHTML(p)}</span></div><p class="installments">${INSTALLMENTS}x de ${money(installment(p.price))} sem juros</p><div class="product-sub">${colorDots(p)}<span>P a GG</span></div></article>`;};
// Filtros de "Todas as camisas": todas, promoções e uma por edição que tem peça à venda
function renderFilters(){
 const eds=EDITIONS.filter(e=>PRODUCTS.some(p=>editionOf(p)===e.slug));
 const keys=['all','promo',...eds.map(e=>`ed:${e.slug}`)];if(!keys.includes(filter))filter='all';
 const label=k=>k==='all'?'Todas':k==='promo'?'Promoções':editionName(k.slice(3));
 $('#filters').innerHTML=keys.map(k=>`<button class="filter${k===filter?' active':''}" data-filter="${k}" aria-pressed="${k===filter}">${esc(label(k))}</button>`).join('');
}
const matchesFilter=p=>filter==='all'||(filter==='promo'?discountOf(p)>0:filter.startsWith('ed:')?editionOf(p)===filter.slice(3):p.category===filter);
function renderCatalog(){
 const query=$('#search').value.trim().toLocaleLowerCase('pt-BR');
 let products=PRODUCTS.filter(p=>matchesFilter(p)&&`${p.name} ${p.color} ${brandNameOf(p)}`.toLocaleLowerCase('pt-BR').includes(query));
 if($('#sort').value==='price-low')products.sort((a,b)=>a.price-b.price);
 if($('#sort').value==='price-high')products.sort((a,b)=>b.price-a.price);
 $('#product-grid').innerHTML=products.map(p=>productCardHTML(p)).join('');
 $('#product-count').textContent=`${products.length} ${products.length===1?'peça':'peças'}`;
 $('#empty-search').hidden=products.length>0;
 $('#empty-search').innerHTML=PRODUCTS.length?'Nenhuma peça encontrada. Experimente outro nome ou filtro.':'A nova coleção chega em breve. <a href="#novidades">Entre na lista</a> para saber primeiro.';
 wirePoseHovers();
}
// Página inicial do marketplace: edições, novidades, promoções e marcas
function renderHome(){
 const eds=EDITIONS.map(e=>{const items=PRODUCTS.filter(p=>editionOf(p)===e.slug);const brands=brandList().filter(b=>b.edition===e.slug);return {...e,items,brands};});
 $('#edition-grid').innerHTML=eds.map(e=>{const p=e.items.at(-1),ph=p&&photosOf(p),soon=!e.items.length;
  // Edição com marca mas sem peça (entre coleções): mostra a imagem da marca e avisa que a coleção vem aí
  const art=!ph&&e.brands.map(b=>b.static?.cardImage).find(Boolean),bare=soon&&!art;
  return `<button type="button" class="mk-ed${soon?' is-soon':''}${bare?' is-bare':''}" data-edition="${esc(e.slug)}"${soon?' aria-disabled="true"':''}><span class="mk-ed-img">${ph?photoPicture(ph[0],'','(max-width:700px) 92vw, 31vw','loading="lazy"'):art?`<img src="${esc(art)}" alt="" loading="lazy">`:''}</span><span class="mk-ed-info"><span class="mk-ed-name">${esc(e.name)}</span><span class="mk-ed-blurb">${esc(e.blurb)}</span><span class="mk-ed-meta">${soon?(e.brands.length?`Nova coleção da ${e.brands.map(b=>esc(b.name)).join(' e da ')} em breve`:'Em breve'):`${e.items.length} ${e.items.length===1?'camisa':'camisas'} · ${e.brands.map(b=>esc(b.name)).join(', ')}`}</span></span>${soon?'':'<span class="mk-ed-go" aria-hidden="true">→</span>'}</button>`;}).join('');
 // Sem peças à venda (entre coleções): o aviso de nova coleção ocupa o lugar das Novidades
 const empty=!PRODUCTS.length;
 $('#new-row').hidden=empty;$('#new-soon').hidden=!empty;$$('#novidades .mk-shelf-nav').forEach(n=>n.hidden=empty);
 $('#new-title').textContent=empty?'Nova coleção em breve':'Novidades';
 $('#new-row').innerHTML=[...PRODUCTS].reverse().slice(0,10).map(p=>productCardHTML(p)).join('');
 const promos=PRODUCTS.filter(p=>discountOf(p)>0).sort((a,b)=>discountOf(b)-discountOf(a)||a.price-b.price);
 $('#promocoes').hidden=!promos.length;$$('.nav-promo, #mobile-menu a[href="#promocoes"]').forEach(a=>a.hidden=!promos.length);
 // Faixa do topo: coleção à venda (com a promoção de estreia, se houver) ou o aviso de nova coleção em breve
 const ann=$('#announce-link');
 if(ann){const off=promos.length?Math.max(...promos.map(discountOf)):0;ann.textContent=empty?'NOVA COLEÇÃO EM BREVE · ENTRE NA LISTA E SAIBA PRIMEIRO':`NOVA COLEÇÃO MARILEUS · ${off?`${off}% OFF NA ESTREIA`:'JÁ NA LOJA'}`;ann.setAttribute('href',empty||!off?'#novidades':'#promocoes');}
 // Sem peças: "Todas as camisas", as edições em cartões e a busca saem; a página lidera com as marcas e o estúdio
 // Ordem das seções (no próprio documento, para leitores de tela e teclado seguirem a mesma ordem)
 const order=empty?['#marcas-home','#estudio-home','#novidades','#promocoes','#edicoes','#colecao','#sobre']:['#edicoes','#novidades','#promocoes','#marcas-home','#colecao','#estudio-home','#sobre'];
 order.forEach(id=>$('#shop-view').append($(id)));
 const withPieces=eds.some(e=>e.items.length);
 $('#shop-view').classList.toggle('no-catalog',empty);
 $('#colecao').hidden=empty;$('#edicoes').hidden=!withPieces;$('.search-toggle').hidden=empty;
 $$('.desktop-nav a[href="#colecao"], #mobile-menu a[href="#colecao"]').forEach(a=>a.hidden=empty);
 $$('.desktop-nav a[href="#edicoes"], #mobile-menu a[href="#edicoes"]').forEach(a=>a.hidden=!withPieces);
 $('#edition-strip').innerHTML=eds.map(e=>`<li class="${e.brands.length?'':'is-soon'}"><b>${esc(e.name)}</b><span>${e.brands.length?e.brands.map(b=>esc(b.name)).join(', '):'em breve'}</span></li>`).join('');
 if(promos.length){const max=Math.max(...promos.map(discountOf)),all=promos.length===PRODUCTS.length;
  $('#promo-big').textContent=`${all?'':'até '}−${max}%`;$('#promo-count').textContent=`${promos.length} ${promos.length===1?'peça':'peças'} em promoção`;
  $('#promo-row').innerHTML=promos.map(p=>productCardHTML(p)).join('');}
 $('#brand-grid').innerHTML=brandList().map(brandBigCardHTML).join('')+`<button type="button" class="mk-join" data-join><span class="tag-label">Vaga aberta</span><span class="mk-join-title">Sua marca aqui</span><span class="mk-join-text">Você cria as estampas e a identidade. A duavesso produz sob demanda, embala e entrega, sem estoque e com plano grátis para começar.</span><span class="mk-join-cta">Quero vender na duavesso <span aria-hidden="true">→</span></span></button>`;
 renderFilters();renderCatalog();
}
// Prateleiras: setas rolam a fileira; clicar numa edição filtra "Todas as camisas" e desce até ela
let shelfIds=null;
$('#shop-view').addEventListener('click',e=>{
 if(e.target.closest('[data-join]')){openJoinForm();return;}
 const arrow=e.target.closest('[data-shelf]');
 if(arrow){const row=$(`#${arrow.dataset.shelf}`);row.scrollBy({left:+arrow.dataset.dir*Math.max(240,row.clientWidth*.8),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return;}
 const ed=e.target.closest('[data-edition]');
 if(ed){if(ed.classList.contains('is-soon')){const names=brandList().filter(b=>b.edition===ed.dataset.edition).map(b=>b.name);toast(names.length?`A ${editionName(ed.dataset.edition)} volta com a nova coleção da ${names.join(' e da ')}. Entre na lista para saber primeiro.`:`${editionName(ed.dataset.edition)} chega em breve. Tem uma marca assim? Fale com a gente em Marcas.`);return;}
  filter=`ed:${ed.dataset.edition}`;renderFilters();renderCatalog();$('#colecao').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return;}
 const card=e.target.closest('.mk-row button[data-product]');
 if(card){shelfIds=$$('button[data-product]',card.closest('.mk-row')).map(b=>b.dataset.product);openProduct(card.dataset.product);}
});
renderHome();
// As marcas (nome, edição) vêm do banco: quando chegam, a página inicial se refaz
// (depois que o módulo termina de carregar: loadBrandsFromDB usa variáveis declaradas mais abaixo)
Promise.resolve().then(loadBrandsFromDB).then(()=>{if(brandsVersion)renderHome();});
// O catálogo curado no código (commerce.js) é a fonte da verdade para fotos, cores e textos.
// O preço vem do banco (editável no admin, em Peças e custos): é o mesmo que o place_order cobra.
// Chega depois da primeira tela; se mudou algo, a tela e a sacola se refazem.
Promise.resolve().then(()=>online()&&fetchLivePrices()).then(rows=>{
 if(!Array.isArray(rows))return;let changed=false;
 for(const r of rows){const p=PRODUCTS.find(x=>x.id===r.id);if(!p||!Number.isInteger(r.price_cents)||p.price===r.price_cents)continue;
  p.price=r.price_cents;p.compareAt=Number.isInteger(r.compare_at_cents)&&r.compare_at_cents>p.price?r.compare_at_cents:(p.compareAt>p.price?p.compareAt:undefined);changed=true;}
 if(!changed)return;
 cart=normalizeCart(cart);saveCart();
 if(shownView&&!['checkout','admin','editor'].includes(shownView))showView(shownView,shownBrand);
}).catch(()=>{});

const CART_KEY='duavesso.cart.v1',ORDERS_KEY='duavesso.orders.v1';
function readStored(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
let cart=normalizeCart(readStored(CART_KEY,[]));
let orders=readStored(ORDERS_KEY,[]);
if(!Array.isArray(orders))orders=[];
orders=orders.filter(o=>o&&typeof o.id==='string'&&Array.isArray(o.items)&&Number.isFinite(o.total)).slice(0,20);
let toastTimer;
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),4200);}
function saveCart(){try{localStorage.setItem(CART_KEY,JSON.stringify(cart));}catch{toast('Sacola atualizada nesta sessão. O navegador não permitiu salvá-la.');}updateCartCount();}
function updateCartCount(){const count=totals(cart).count;$('#cart-count').textContent=count;$('#open-cart').setAttribute('aria-label',`Abrir sacola, ${count} ${count===1?'peça':'peças'}`);}
function openDialog(id){const d=$(id);if(!d.open)d.showModal();}
// Confirmação no visual da loja (no lugar do confirm/prompt do navegador). Devolve true, o texto digitado
// ou null se cancelar. field.match: o botão só libera quando o texto digitado for igual (sem maiúsculas).
function ask({title,text='',ok='Confirmar',cancel='Cancelar',danger=false,field=null}){
 return new Promise(resolve=>{
  const d=document.createElement('dialog');d.className='ask-dialog';d.setAttribute('aria-labelledby','ask-title');
  const norm=v=>String(v||'').trim().toLowerCase();
  d.innerHTML=`<div class="dialog-heading"><h2 id="ask-title">${esc(title)}</h2><button type="button" class="icon-button" data-close aria-label="Fechar">×</button></div>
<form class="ask-body" novalidate>${text?`<p class="ask-text">${text}</p>`:''}${field?`<label class="ask-field">${field.label}<input name="v" autocomplete="off" spellcheck="false"${field.type?` type="${field.type}"`:''} value="${esc(field.value||'')}" placeholder="${esc(field.placeholder||'')}"></label>`:''}
<div class="ask-actions"><button type="button" class="button me-ghost" data-close>${esc(cancel)}</button><button type="submit" class="button ${danger?'button-danger':'button-blue'}">${esc(ok)}</button></div></form>`;
  document.body.append(d);d.showModal();
  const form=$('form',d),input=field?form.elements.namedItem('v'):null,go=$('button[type=submit]',d);
  const done=v=>{d.remove();resolve(v);};
  const sync=()=>{if(field?.match!=null)go.disabled=norm(input.value)!==norm(field.match);else if(field?.required)go.disabled=!input.value.trim();};
  input?.addEventListener('input',sync);sync();
  d.addEventListener('click',e=>{if(e.target.closest('[data-close]'))done(null);});
  d.addEventListener('cancel',e=>{e.preventDefault();done(null);});
  form.addEventListener('submit',e=>{e.preventDefault();if(go.disabled)return;done(input?input.value.trim():true);});
  (input||go).focus();
 });
}
// Excluir marca: mesma caixa no painel e na Minha Marca
const askDeleteBrand=(name,extra='')=>ask({title:'Excluir loja',danger:true,ok:'Excluir para sempre',
 text:`A <strong>${esc(name)}</strong> será excluída para sempre: somem a página, as cores, as imagens e os donos. Não dá para desfazer.${extra}`,
 field:{label:`Para confirmar, digite <strong>${esc(name)}</strong>`,match:name}});
function closeDialog(dialog){dialog.close();}
$$('dialog').forEach(d=>{
 $('.close-dialog',d).addEventListener('click',()=>closeDialog(d));
 d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog(d);}});
});
$('.mobile-menu-toggle').addEventListener('click',()=>{const menu=$('#mobile-menu');menu.hidden=!menu.hidden;$('.mobile-menu-toggle').setAttribute('aria-expanded',String(!menu.hidden));});
$$('#mobile-menu a').forEach(a=>a.addEventListener('click',()=>{$('#mobile-menu').hidden=true;$('.mobile-menu-toggle').setAttribute('aria-expanded','false');}));
$('#filters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;filter=b.dataset.filter;$$('#filters [data-filter]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});renderCatalog();});
$('#sort').addEventListener('change',renderCatalog);
$('#search').addEventListener('input',renderCatalog);
$('#clear-search').addEventListener('click',()=>{$('#search').value='';renderCatalog();$('#search').focus();});
$('.search-toggle').addEventListener('click',()=>{$('.search-row').hidden=false;location.hash='colecao';setTimeout(()=>$('#search').focus(),100);});

// Peças para "anterior/próxima" na janela: a ordem que a pessoa está vendo (a grade da coleção, com
// filtro e ordenação, ou a loja da marca). Se a peça não está nessa lista, vale o catálogo inteiro.
function productSequence(id){
 let ids=[];
 if(shownView==='marcas'&&shownBrand)ids=PRODUCTS.filter(x=>x.brand===shownBrand).map(x=>x.id);
 else if(shownView==='shop')ids=shelfIds?.includes(id)?shelfIds:[...new Set($$('#product-grid [data-product]').map(b=>b.dataset.product))];
 if(!ids.includes(id))ids=PRODUCTS.map(x=>x.id);
 return ids;
}
let pagerFocus=null;
function showProduct(id){
 const p=PRODUCTS.find(p=>p.id===id);if(!p)return;
 const seq=productSequence(id),pos=seq.indexOf(id),byId=k=>PRODUCTS.find(x=>x.id===k);
 const prevP=byId(seq[(pos-1+seq.length)%seq.length]),nextP=byId(seq[(pos+1)%seq.length]);
 const pager=seq.length>1?`<nav class="detail-pager" aria-label="Outras peças"><button type="button" class="detail-pager-btn prev" data-go="${prevP.id}" aria-label="Peça anterior: ${esc(prevP.name)}"><span class="detail-pager-arrow" aria-hidden="true">‹</span><span class="detail-pager-name">${esc(prevP.name)}</span></button><span class="detail-pager-pos">${pos+1} de ${seq.length}</span><button type="button" class="detail-pager-btn next" data-go="${nextP.id}" aria-label="Próxima peça: ${esc(nextP.name)}"><span class="detail-pager-name">${esc(nextP.name)}</span><span class="detail-pager-arrow" aria-hidden="true">›</span></button></nav>`:'';
 const cat=[brandNameOf(p).toLocaleUpperCase('pt-BR'),editionName(editionOf(p)).toLocaleUpperCase('pt-BR')].filter(Boolean).join(' · ');
 $('#product-detail').innerHTML=`${pager}<div class="detail-layout"><div class="detail-gallery"><div class="detail-main" id="detail-main"><button type="button" class="detail-arrow prev" data-step="-1" aria-label="Foto anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="detail-arrow next" data-step="1" aria-label="Próxima foto"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button><div class="detail-track" id="detail-track" tabindex="0" aria-label="Fotos do produto. Deslize ou use as setas para ver as outras."></div><span class="detail-count" id="detail-count" aria-hidden="true"></span><div class="detail-dots" id="detail-dots" aria-hidden="true"></div></div><div class="detail-thumbs" id="detail-thumbs" role="group" aria-label="Fotos do produto"></div></div><div class="detail-copy"><span class="eyebrow">${esc(cat)}</span><div class="detail-head"><h2>${p.name}</h2><div class="price">${priceHTML(p)}${discountOf(p)?`<span class="detail-off">−${discountOf(p)}%</span>`:''}</div></div><p class="installments">ou ${INSTALLMENTS}x de ${money(installment(p.price))} sem juros</p>${p.variants&&p.variants[0].fit?`<div class="fit-select"><span class="field-label">Modelagem: <strong id="detail-fit-name"></strong></span><div class="fit-options" role="group" aria-label="Modelagem">${[...new Map(p.variants.map(v=>[v.fit,v.fitLabel])).entries()].map(([k,l])=>`<button type="button" data-fit="${k}" aria-pressed="false">${l}</button>`).join('')}</div></div>`:''}${p.variants?`<div class="color-select"><span class="field-label">Cor: <strong id="detail-color-name"></strong></span><div class="detail-swatches" role="group" aria-label="Cor da camiseta">${p.variants.map(v=>`<button type="button" class="detail-swatch" data-base="${v.base}"${v.fit?` data-fit="${v.fit}" data-tone="${esc(v.tone)}"`:''} style="background:${v.swatch}" title="${v.tone||v.color}"><span class="sr-only">${v.tone||v.color}</span></button>`).join('')}</div></div>`:`<p class="detail-color"><i class="color-dot" style="background:${p.swatch}"></i> ${p.color}</p>`}<div class="size-head"><span class="field-label" id="detail-size-label">Tamanho</span><button type="button" class="text-link size-guide-button">Guia de medidas</button></div><div class="size-options" role="group" aria-labelledby="detail-size-label">${sizesOf(p).map(s=>`<button type="button" data-size="${s}" aria-pressed="false">${s}</button>`).join('')}</div><div class="detail-cta"><button class="button button-blue" id="add-product" disabled>Selecione um tamanho <span>＋</span></button></div><ul class="trust-row"><li>${freeShippingLine()}</li><li>Troca fácil em 30 dias</li><li>Pix ou cartão em até ${INSTALLMENTS}x</li></ul><p class="detail-desc">${p.description}</p><div class="detail-accs"><details class="detail-acc" open><summary>Tecido e acabamento</summary><dl class="specs"><div><dt>Tecido</dt><dd id="detail-fabric">${p.fabric}</dd></div><div><dt>Acabamento</dt><dd id="detail-finish">${p.finish}</dd></div>${p.print?`<div><dt>Estampa</dt><dd>${p.print}</dd></div>`:''}</dl></details><details class="detail-acc"><summary>Caimento</summary><p id="detail-fit-text">${p.fit}</p></details><details class="detail-acc"><summary>Cuidados</summary><p>${p.care}</p></details></div><p class="helper">${p.brand==='geek'?'Peça oversized: confira as medidas no guia de medidas.':'Imagem, preço e características para demonstração.'}</p></div></div>`;
 let selected='',activeBase=p.variants?p.variants[0].base:p.base,activePose=0,slides=[];
 const root=$('#product-detail'),track=$('#detail-track',root),thumbsEl=$('#detail-thumbs',root),countEl=$('#detail-count',root),dotsEl=$('#detail-dots',root);
 // Galeria em carrossel: desliza com o dedo (scroll-snap), miniaturas no desktop, contador e pontinhos no celular
 function setActive(i,scroll){
  activePose=i;
  slides.forEach((s,k)=>s.classList.toggle('active',k===i));
  $$('.detail-thumb',thumbsEl).forEach((b,k)=>{b.classList.toggle('active',k===i);b.setAttribute('aria-pressed',String(k===i));});
  $$('i',dotsEl).forEach((d,k)=>d.classList.toggle('on',k===i));
  countEl.textContent=slides.length>1?`${i+1} / ${slides.length}`:'';
  $$('.detail-arrow',root).forEach(a=>{a.hidden=slides.length<2;});
  if(scroll&&track.clientWidth)track.scrollTo({left:i*track.clientWidth,behavior:'auto'});
 }
 function renderGallery(){
  const ph=photosOf(p,activeBase),items=ph||[null];
  track.innerHTML=items.map((n,i)=>`<figure class="detail-slide" data-slide="${i}">${n?photoPicture(n,`${p.name}, foto ${i+1} de ${items.length}`,'(max-width:700px) 100vw, 560px',i?'loading="lazy"':''):teePicture(p.base,p.name,'(max-width:700px) 100vw, 560px')+graphicHTML(p)}</figure>`).join('');
  slides=$$('.detail-slide',track);
  thumbsEl.innerHTML=ph?ph.map((n,i)=>`<button type="button" class="detail-thumb" data-pose="${i}" aria-pressed="false"><span class="sr-only">Foto ${i+1}</span>${photoPicture(n,'','80px','loading="lazy"')}</button>`).join(''):'';
  dotsEl.innerHTML=items.length>1?items.map(()=>'<i></i>').join(''):'';
  if(p.variants){const v=variantOf(p,activeBase);$('#detail-color-name',root).textContent=v.tone||v.color;$$('.detail-swatch',root).forEach(b=>{const on=b.dataset.base===activeBase;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));if(v.fit)b.hidden=b.dataset.fit!==v.fit;});
   if(v.fit){$('#detail-fit-name',root).textContent=v.fitLabel;$$('.fit-options [data-fit]',root).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.fit===v.fit)));$('#detail-fabric',root).textContent=v.fabric;$('#detail-finish',root).textContent=v.finish;$('#detail-fit-text',root).textContent=v.fitText;}}
  setActive(Math.min(activePose,items.length-1),true);
 }
 renderGallery();
 thumbsEl.addEventListener('click',e=>{const b=e.target.closest('[data-pose]');if(b)setActive(+b.dataset.pose,true);});
 $$('.detail-arrow',root).forEach(a=>a.addEventListener('click',()=>{if(slides.length>1)setActive((activePose+(+a.dataset.step)+slides.length)%slides.length,true);}));
 // Trocar de peça sem fechar a janela (o endereço é trocado, não empilhado no histórico)
 $$('[data-go]',root).forEach(b=>b.addEventListener('click',()=>{pagerFocus=b.classList.contains('next')?'next':'prev';history.replaceState(history.state,'',productPath(b.dataset.go));route();}));
 let settle=0;track.addEventListener('scroll',()=>{clearTimeout(settle);settle=setTimeout(()=>{const w=track.clientWidth,i=w?Math.round(track.scrollLeft/w):activePose;if(i!==activePose&&slides[i])setActive(i);},60);},{passive:true});
 track.addEventListener('keydown',e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(d&&slides[activePose+d]){e.preventDefault();setActive(activePose+d,true);}});
 $$('.detail-swatch',root).forEach(b=>b.addEventListener('click',()=>{activeBase=b.dataset.base;activePose=0;renderGallery();}));
 // Modelagem: mantém a mesma cor se ela existir na modelagem nova (a t-shirt não tem cinza)
 $$('.fit-options [data-fit]',root).forEach(b=>b.addEventListener('click',()=>{const cur=variantOf(p,activeBase),opts=p.variants.filter(v=>v.fit===b.dataset.fit);activeBase=(opts.find(v=>v.tone===cur.tone)||opts[0]).base;activePose=0;renderGallery();}));
 $$('[data-size]',root).forEach(b=>b.addEventListener('click',()=>{selected=b.dataset.size;$$('[data-size]',root).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$('#add-product').disabled=false;$('#add-product').innerHTML='Adicionar à sacola <span>＋</span>';}));
 $('#add-product').addEventListener('click',()=>{if(addCatalogItem(p.id,selected,activeBase)){closeDialog($('#product-dialog'));showCart();}});
 $('.size-guide-button',root).addEventListener('click',()=>showSizeGuide(p));
 openDialog('#product-dialog');
 if(pagerFocus){$('#product-dialog').scrollTop=0;$(`.detail-pager-btn.${pagerFocus}`,root)?.focus();pagerFocus=null;}
}
function addCatalogItem(id,size,base){
 const p=PRODUCTS.find(x=>x.id===id);if(!p||!sizesOf(p).includes(size))throw new Error('Escolha um produto e um tamanho válidos.');
 const v=variantOf(p,base),{variants,...rest}=p;
 const item=v?{...rest,base:v.base,color:v.color,swatch:v.swatch,size,key:`${p.id}-${v.base}-${size}`}:{...rest,size,key:`${p.id}-${size}`};
 try{cart=addItem(cart,item);saveCart();return true;}catch(e){toast(e.message);return false;}
}
$('#product-grid').addEventListener('click',e=>{const b=e.target.closest('button[data-product]');if(b){shelfIds=null;openProduct(b.dataset.product);}});
const marileusTable=()=>`<table><thead><tr><th scope="col">Tamanho</th><th scope="col">Comprimento</th><th scope="col">Largura</th><th scope="col">Manga</th></tr></thead><tbody>${MARILEUS_MEASURES.map(([t,c,l,m])=>`<tr><th scope="row">${t}</th><td>${c} cm</td><td>${l} cm</td><td>${m} cm</td></tr>`).join('')}</tbody></table>`;
function showSizeGuide(p){
 if(p&&p.brand==='geek'){showInfo('Guia de medidas',`<p>Peças da Marileus, oversized. Medidas da peça estendida, em centímetros. Compare com uma camiseta que você já gosta de vestir.</p>${marileusTable()}`);return;}
 showInfo('Guia de medidas',`<p>Medidas da peça estendida, em centímetros. Compare com uma camiseta que você já gosta de vestir.</p><table><thead><tr><th scope="col">Tamanho</th><th scope="col">Largura</th><th scope="col">Comprimento</th></tr></thead><tbody><tr><th scope="row">P</th><td>54 cm</td><td>70 cm</td></tr><tr><th scope="row">M</th><td>57 cm</td><td>73 cm</td></tr><tr><th scope="row">G</th><td>60 cm</td><td>76 cm</td></tr><tr><th scope="row">GG</th><td>63 cm</td><td>79 cm</td></tr></tbody></table><p style="margin-top:20px">Tabela demonstrativa. As medidas finais devem ser conferidas com o fornecedor antes da venda real.</p>`+(p==='all'?`<h3 style="margin-top:28px">Marileus (PP a XG)</h3>${marileusTable()}`:''));}
$('#design-form .size-guide-button').addEventListener('click',showSizeGuide);
$('#footer-size-guide').addEventListener('click',()=>showSizeGuide('all'));
$('#open-returns').addEventListener('click',()=>showInfo('Trocas e devoluções','<p>Política demonstrativa. Os termos reais devem ser definidos antes de iniciar vendas.</p><h3>30 dias para decidir</h3><p>Peças do catálogo podem ser trocadas ou devolvidas em até 30 dias após o recebimento, sem uso, com etiqueta e na embalagem original.</p><h3>Primeira troca por nossa conta</h3><p>Errou o tamanho? A primeira troca de tamanho tem envio de ida e volta gratuito.</p><h3>Camisetas personalizadas</h3><p>Peças criadas no estúdio são produzidas sob demanda e só entram em troca por defeito de fabricação ou erro de produção. Por isso a prévia é aprovada antes de produzir.</p>'));
$('#open-shipping').addEventListener('click',()=>showInfo('Entregas e prazos',`<p>Enviamos para todo o Brasil pelos Correios (PAC e SEDEX), com o frete calculado pelo Melhor Envio.</p><h3>Quanto custa</h3><p>O valor e o prazo aparecem no checkout assim que você digita o CEP. Você escolhe a opção que preferir.${freeShippingMin()===null?'':` Em pedidos a partir de ${money(freeShippingMin())} em produtos, a opção mais barata sai de graça.`}</p><h3>Prazo</h3><p>O prazo da transportadora começa a contar quando a peça sai daqui. Peças do estúdio somam 3 dias úteis de produção. Estampas sob medida entram em produção após a aprovação da prévia.</p><h3>Acompanhamento</h3><p>Quando o pedido é despachado, o código de rastreio chega por e-mail e fica em “Meus pedidos”.</p>`));
$('#open-contact').addEventListener('click',()=>showInfo('Fale com a gente','<p>Canal de atendimento demonstrativo.</p><h3>Como funcionaria</h3><p>Atendimento por WhatsApp e e-mail, de segunda a sexta, das 9h às 18h. Dúvidas sobre tamanho, prazo ou estampa respondidas em até um dia útil.</p><h3>Por enquanto</h3><p>Esta versão não envia nem recebe mensagens. Consulte as dúvidas frequentes para as respostas mais comuns.</p>'));
async function submitSubscribe(form,demo,ok){if(!form.reportValidity())return;if(form.elements.namedItem('website')?.value){form.reset();return;}if(!online()){form.reset();toast(demo);return;}const button=$('button[type=submit]',form);button.disabled=true;try{await rpc('subscribe_newsletter',{p_email:form.elements.namedItem('email').value});form.reset();toast(ok);}catch(error){toast(error.message);}finally{button.disabled=false;}}
subscribeForm('#soon-form','Anotado! Te avisamos quando a nova coleção chegar (demonstração).','Pronto! Você vai saber primeiro quando a nova coleção chegar.');
function subscribeForm(sel,demo,ok){const form=$(sel);if(form)form.addEventListener('submit',e=>{e.preventDefault();submitSubscribe(form,demo,ok);});}
subscribeForm('#newsletter','Cadastro demonstrativo: nenhum e-mail foi enviado ou guardado.','Pronto! Você está na lista. Sem spam, só novidades.');
$('#marcas-view').addEventListener('submit',e=>{const form=e.target.closest('.brand-notify');if(form){e.preventDefault();submitSubscribe(form,'Anotado! Te avisamos quando a linha lançar (demonstração).','Pronto! Te avisamos quando a linha lançar.');}});
$('#marcas-view').addEventListener('click',e=>{const b=e.target.closest('button[data-product]');if(b)openProduct(b.dataset.product);});
$('#marcas-view').addEventListener('click',e=>{if(e.target.closest('[data-join]'))openJoinForm();});
function showInfo(title,html){$('#info-title').textContent=title;$('#info-content').innerHTML=html;openDialog('#info-dialog');}
/* Politica de Privacidade e Cookies (LGPD) */
const PRIVACY_HTML=`<p><strong>Última atualização:</strong> 22 de setembro de 2026.</p><p>A sua privacidade importa para a duavesso. Esta política explica quais dados a gente coleta, por que coleta, com quem compartilha e quais são os seus direitos, segundo a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, a LGPD).</p>${PAGAMENTO_ONLINE?'':'<p class="privacy-note"><strong>Pré-lançamento:</strong> a loja está em demonstração e ainda não cobra nem processa pagamentos. Alguns canais (atendimento, e-mail e rastreio) são ilustrativos e os termos finais serão revisados antes do início das vendas.</p>'}<h3>Quais dados a gente coleta</h3><ul><li><strong>Conta:</strong> nome, e-mail e senha quando você cria uma conta. A senha fica guardada de forma criptografada pelo provedor de autenticação, então a gente nunca vê a sua senha.</li><li><strong>Login com Google:</strong> se você entrar com o Google, recebemos o nome e o e-mail dessa conta para criar ou acessar o seu perfil.</li><li><strong>Novidades:</strong> o seu e-mail, quando você pede para receber os lançamentos.</li><li><strong>Pedidos:</strong> nome, endereço de entrega, CPF, celular (opcional) e itens do pedido. O CPF e o celular são usados só na etiqueta de envio, como as transportadoras exigem.</li><li><strong>Estúdio de estampas:</strong> os textos, as descrições e as imagens que você envia para criar a sua estampa.</li><li><strong>Dados técnicos:</strong> informações básicas de acesso (navegador, dispositivo e registros de segurança) geradas pela hospedagem para manter o site no ar e protegido.</li></ul><h3>Para que a gente usa</h3><ul><li>Criar e manter a sua conta e o seu login.</li><li>Processar, produzir e entregar os seus pedidos.</li><li>Desenhar a arte que você pede no estúdio e enviar a prévia para aprovação.</li><li>Enviar novidades e lançamentos, quando você autoriza.</li><li>Responder ao seu contato e dar suporte.</li><li>Manter a loja segura e melhorar a experiência.</li></ul><h3>Bases legais</h3><p>Tratamos os seus dados com base na execução de contrato e nos procedimentos ligados ao pedido, no seu consentimento (novidades e dados opcionais de navegação), no legítimo interesse (segurança e melhoria da loja) e no cumprimento de obrigações legais, quando for o caso.</p><h3>Cookies e armazenamento no navegador</h3><p>A duavesso <strong>não usa cookies de publicidade nem rastreadores de terceiros</strong>. Para a loja funcionar, guardamos algumas informações no armazenamento local do seu próprio navegador (localStorage), e não em cookies de rastreio:</p><ul><li><strong>Essenciais (sempre ativos):</strong> a sua sacola, a sua sessão de login, a verificação de segurança do login social e a sua preferência de privacidade. Sem eles a loja não funciona.</li><li><strong>Opcionais (só com a sua permissão):</strong> dados de navegação para entender o uso e melhorar a loja. Hoje não há nenhuma ferramenta de análise ativa. Se um dia passarmos a usar, ela só carrega depois do seu aceite.</li></ul><p>Você decide no aviso que aparece na primeira visita e pode limpar esses dados quando quiser, nas configurações do navegador.</p><h3>Com quem a gente compartilha</h3><p>A gente <strong>não vende os seus dados</strong>. Compartilhamos apenas com prestadores que ajudam a loja a funcionar:</p><ul><li><strong>Supabase:</strong> login e banco de dados.</li><li><strong>Google:</strong> só quando você escolhe entrar com a conta Google.</li><li><strong>ViaCEP e IBGE:</strong> consulta pública de endereço a partir do CEP no checkout. Enviamos só o CEP, nunca os seus dados pessoais.</li><li><strong>Vercel:</strong> hospedagem do site.</li><li><strong>Melhor Envio e transportadoras (Correios e outras):</strong> cálculo do frete (só o CEP e o tamanho do pacote) e etiqueta de envio (nome, endereço, CPF, celular e e-mail de quem recebe).</li>${PAGAMENTO_ONLINE?'<li><strong>InfinitePay:</strong> pagamento dos pedidos (Pix e cartão). Enviamos o código do pedido, o valor e o seu e-mail. Os dados do cartão são digitados direto na página da InfinitePay: a duavesso não vê nem guarda esses dados.</li>':''}</ul><p>Também podemos compartilhar dados quando a lei ou uma autoridade competente exigir.</p><h3>Transferência internacional</h3><p>Alguns desses prestadores podem processar dados em servidores fora do Brasil. Nesses casos, escolhemos fornecedores reconhecidos, com salvaguardas de proteção compatíveis com a LGPD.</p><h3>Por quanto tempo a gente guarda</h3><p>Guardamos os seus dados enquanto a sua conta existir ou pelo tempo necessário para as finalidades acima e para cumprir a lei. Você pode pedir a exclusão a qualquer momento. Os dados que ficam só no navegador somem quando você limpa o navegador.</p><h3>Segurança</h3><p>Usamos conexão criptografada (HTTPS), senhas guardadas de forma criptografada e regras de acesso no banco de dados. Nenhum sistema é infalível, mas a gente trabalha para proteger as suas informações.</p><h3>Os seus direitos</h3><p>Pela LGPD, você pode a qualquer momento confirmar se tratamos os seus dados, acessar esses dados, corrigir informações incompletas ou desatualizadas, pedir a anonimização ou a exclusão, pedir a portabilidade, saber com quem compartilhamos e revogar o consentimento. Para exercer qualquer um desses direitos, fale com a gente pelo canal abaixo.</p><h3>Crianças e adolescentes</h3><p>A loja é destinada a maiores de 18 anos e a gente não coleta dados de crianças de forma intencional. Se isso acontecer, entre em contato para removermos.</p><h3>Mudanças nesta política</h3><p>Esta política pode mudar. Quando houver alteração relevante, a data no topo muda e, se necessário, avisamos na loja.</p><h3>Fale sobre privacidade</h3><p>Dúvidas e pedidos sobre os seus dados podem ir para <strong>duavesso.co@gmail.com</strong>. A versão completa desta política fica em <a href="/privacidade">duavesso.co/privacidade</a>.</p>`;
function showPrivacy(){showInfo('Política de Privacidade e Cookies',PRIVACY_HTML);}
$('#open-privacy')?.addEventListener('click',showPrivacy);
/* Consentimento de armazenamento/cookies (LGPD) */
const CONSENT_KEY='duavesso.consent.v1';
function consentChoice(){const c=readStored(CONSENT_KEY,null);return c&&typeof c==='object'?c.choice:null;}
window.dvConsent={choice:consentChoice(),get analytics(){return consentChoice()==='accepted';}};
function saveConsent(choice){try{localStorage.setItem(CONSENT_KEY,JSON.stringify({v:1,choice,at:new Date().toISOString()}));}catch{}window.dvConsent.choice=choice;}
function cookieBanner(){
 if(consentChoice())return;
 const bar=document.createElement('section');
 bar.id='cookie-banner';bar.className='cookie-banner';bar.setAttribute('role','region');bar.setAttribute('aria-label','Aviso de privacidade e cookies');
 bar.innerHTML=`<p class="cookie-text">Guardamos a sua <strong>sacola</strong> e o seu <strong>login</strong> neste navegador só para a loja funcionar. Com a sua permissão, usamos dados de navegação para melhorar a experiência. Não usamos cookies de publicidade nem vendemos os seus dados. <button type="button" class="cookie-link" data-consent="more">Ler a política</button></p><div class="cookie-actions"><button type="button" class="cookie-ghost" data-consent="essential">Só o essencial</button><button type="button" class="button button-blue" data-consent="accepted">Aceitar</button></div>`;
 bar.addEventListener('click',e=>{const b=e.target.closest('[data-consent]');if(!b)return;const c=b.dataset.consent;if(c==='more'){showPrivacy();return;}saveConsent(c);bar.remove();toast(c==='accepted'?'Preferências salvas. Obrigado!':'Combinado: só o essencial.');});
 document.body.appendChild(bar);
}
function itemThumb(item){const prod=PRODUCTS.find(x=>x.id===item.id),ph=prod&&photosOf(prod,item.base);return `<div class="cart-thumb">${item.preview&&validImageURL(item.preview)?`<img src="${item.preview}" alt="${esc(item.name)}">`:ph?photoPicture(ph[0],esc(item.name),'88px'):teePicture(item.base,esc(item.name),'88px')+graphicHTML(item)}</div>`;}
function showCart(){loadPromos();renderCart();openDialog('#cart-dialog');}
function renderCart(){
 $('#cart-title-count').textContent=`(${totals(cart).count})`;
 if(!cart.length){$('#cart-content').innerHTML=`<div class="empty-state"><h3>Espaço para o seu próximo favorito.</h3><p>Sua sacola está vazia. Encontre uma peça ou crie a sua.</p><button class="button button-blue" id="continue-shopping">Explorar a coleção <span>↗</span></button></div>`;$('#continue-shopping').addEventListener('click',()=>{closeDialog($('#cart-dialog'));location.hash='colecao';});return;}
 const t=totals(cart);
 $('#cart-content').innerHTML=cart.map(item=>`<article class="cart-item">${itemThumb(item)}<div><h3>${esc(item.name)}</h3><p>${esc(item.color)} / ${esc(item.size)}</p>${item.id==='custom'?(customMode(item.design)==='brief'?`<p class="brief-excerpt">“${esc(item.design.brief)}”</p><p>Arte criada pela equipe · prévia para aprovação</p>`:`<p>${esc(printsSummary(item.design))}</p>`):''}<div class="cart-item-bottom"><div class="quantity"><button data-qty="-1" data-key="${esc(item.key)}" aria-label="Diminuir quantidade de ${esc(item.name)}">−</button><span>${item.qty}</span><button data-qty="1" data-key="${esc(item.key)}" aria-label="Aumentar quantidade de ${esc(item.name)}" ${item.qty>=10?'disabled':''}>+</button></div><strong class="price">${money(item.price*item.qty)}</strong></div><button class="remove-item" data-remove="${esc(item.key)}">Remover</button></div></article>`).join('')+`<div class="cart-summary"><div class="summary-row"><span>Subtotal</span><span>${money(t.subtotal)}</span></div>${t.promo?`<div class="summary-row summary-discount"><span>Promoção · peça mais barata grátis</span><span>−${money(t.promo)}</span></div>`:''}<div class="summary-row"><span>Entrega padrão</span><span>${t.delivery?money(t.delivery):'Grátis'}</span></div>${promoProgressHTML()}<div class="summary-row summary-total"><span>Total estimado</span><span>${money(t.total)}</span></div><button class="button button-blue" id="begin-checkout">Continuar para compra <span>→</span></button><button class="text-button" id="keep-shopping">Continuar comprando</button><p class="helper">${PAGAMENTO_ONLINE?'Pagamento por Pix ou cartão em até 12x, na página segura da InfinitePay.':'Pré-lançamento: nenhum valor é cobrado por enquanto.'}</p></div>`;
 $('#begin-checkout').addEventListener('click',()=>{closeDialog($('#cart-dialog'));navigate('/checkout');});
 $('#keep-shopping').addEventListener('click',()=>{closeDialog($('#cart-dialog'));location.hash='colecao';});
 $('[data-suggest]',$('#cart-content'))?.addEventListener('click',e=>{closeDialog($('#cart-dialog'));openProduct(e.currentTarget.dataset.suggest);});
}
const freeShippingLine=()=>{const m=freeShippingMin();return m===null?'Entrega para todo o Brasil':`Frete grátis a partir de ${money(m)}`;};
// Promoções em vigor: lidas do banco uma vez, quando a sacola ou o checkout abrem (a página inicial não chama o banco).
let promosLoaded=false;
function loadPromos(){
 if(promosLoaded||!online())return;promosLoaded=true;
 fetchPromos().then(list=>{if(!list)return;setPromos(list);if($('#cart-dialog').open)renderCart();if(shownView==='checkout')$('#checkout-form')?.dispatchEvent(new Event('change'));});
}
// Avisos "faltam R$ X para..." de cada promoção; na sacola, sugere uma peça que completa o frete grátis.
function promoProgressHTML({coupon=0,suggest=true}={}){
 const bar=pct=>`<div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>`;
 return promoGoals(cart,{coupon}).map(g=>{
  const pct=Math.min(100,Math.round(g.have/Math.max(1,g.min)*100));
  if(g.kind==='cheapest_free')return g.remaining?`<div class="shipping-progress"><p>Faltam <strong>${money(g.remaining)}</strong> para a peça mais barata sair de graça.</p>${bar(pct)}</div>`:`<div class="shipping-progress unlocked"><p><strong>Promoção liberada:</strong> a peça mais barata sai de graça.</p>${bar(100)}</div>`;
  if(!g.remaining)return `<div class="shipping-progress unlocked"><p><strong>Frete grátis liberado.</strong> Entrega padrão por nossa conta.</p>${bar(100)}</div>`;
  const s=suggest&&shippingSuggestion(cart);
  return `<div class="shipping-progress"><p>Faltam <strong>${money(g.remaining)}</strong> para o frete grátis.</p>${bar(pct)}${s?`<button class="suggestion" data-suggest="${s.id}"><span class="suggestion-thumb">${photosOf(s)?photoPicture(photosOf(s)[0],'','60px'):teePicture(s.base,'','60px')+graphicHTML(s)}</span><span><strong>Complete com ${esc(s.name)}</strong><small>${money(s.price)} · ${s.price>=g.remaining?'libera o frete grátis':'e chegue mais perto'}</small></span><span class="suggestion-arrow">→</span></button>`:''}</div>`;
 }).join('');
}
$('#open-cart').addEventListener('click',showCart);
$('#cart-content').addEventListener('click',e=>{const q=e.target.closest('[data-qty]'),r=e.target.closest('[data-remove]');if(q)cart=changeQuantity(cart,q.dataset.key,Number(q.dataset.qty));if(r)cart=cart.filter(i=>i.key!==r.dataset.remove);if(q||r){saveCart();renderCart();}});

// Checkout ---------------------------------------------------------------------------
// Pagamento à esquerda (contato, entrega e forma de pagamento), pedido à direita (peças agrupadas por
// marca, cupom e totais). No celular o resumo fica recolhido no topo e o botão de finalizar fica fixo.
const CO_ICON={
 card:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/></svg>',
 pix:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 9-9 9-9-9z"/><path d="M8.5 12h7"/></svg>',
 boleto:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v14M7 5v14M9.5 5v14M13 5v14M15.5 5v14M18 5v14M20 5v14"/></svg>',
 lock:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>'
};
const PAY_PANEL={
 'Cartão':total=>`<div class="co-secure"><p class="co-secure-title">${CO_ICON.lock}<span>Campo seguro do cartão</span><span class="co-flags"><i>Visa</i><i>Master</i><i>Elo</i><i>Amex</i></span></p><p>Os dados do cartão são digitados num campo seguro do provedor de pagamento e nunca passam pela loja. Ele entra no ar junto com a cobrança.</p></div><label class="co-installments">Parcelas<select name="installments">${Array.from({length:INSTALLMENTS},(_,i)=>`<option value="${i+1}">${i+1}x de ${money(Math.ceil(total/(i+1)))} sem juros</option>`).join('')}</select></label>`,
 'Pix':()=>`<p><strong>Aprovação na hora.</strong> Depois de confirmar, aparece o QR Code do Pix para pagar no app do seu banco. O pedido entra em produção assim que o pagamento cai.</p>`,
 'Boleto':()=>`<p><strong>Vencimento em 2 dias úteis.</strong> O pedido entra em produção quando o banco confirma o pagamento, o que leva até 2 dias úteis depois de pago.</p>`
};
// Marca de cada peça, para agrupar o resumo com a etiqueta de cada uma.
function itemBrand(item){
 if(item.id==='custom')return {slug:'estudio',name:'Estúdio duavesso',theme:'duavesso'};
 const p=PRODUCTS.find(x=>x.id===item.id),b=p?.brand&&findBrand(p.brand);
 return b?{slug:b.slug,name:b.name,theme:b.static?.theme||'marca'}:{slug:'duavesso',name:'duavesso',theme:'duavesso'};
}
// "Rua X, 123 - Ap 4" (o que fica no perfil) volta separado em rua, número e complemento.
function splitAddress(full){const m=String(full||'').match(/^(.*?),\s*([0-9]+[A-Za-z]?|s\/n)\s*(?:-\s*(.*))?$/i);return m?{address:m[1],number:m[2],complement:m[3]||''}:{address:full||'',number:'',complement:''};}
const joinAddress=d=>[`${String(d.get('address')).trim()}, ${String(d.get('number')).trim()}`,String(d.get('complement')||'').trim()].filter(Boolean).join(' - ');
// Página /checkout (antes era uma janela por cima da loja).
function renderCheckout(){
 if(!cart.length){$('#checkout-content').innerHTML=`<div class="empty-state co-empty"><h3>Sua sacola está vazia.</h3><p>Escolha uma peça ou crie a sua para finalizar a compra.</p><a class="button button-blue" href="#colecao">Ver a coleção <span>↗</span></a></div>`;return;}
 loadPromos();
 const live=online(),state={coupon:null};
 $('#checkout-content').innerHTML=`<div class="co-steps"><span>Sacola</span><i aria-hidden="true">›</i><b>Entrega e pagamento</b><i aria-hidden="true">›</i><span>Confirmação</span><small class="co-safe">${CO_ICON.lock}Compra segura</small></div>
<form id="checkout-form" class="co-form">
 <div class="co-left">
  <div class="demo-note">${live?(PAGAMENTO_ONLINE?'Você paga na próxima etapa, na página segura da InfinitePay: Pix ou cartão em até 12x.':'Pré-lançamento: nenhum valor é cobrado agora. O pedido é registrado como “aguardando pagamento”.'):'Este é um pedido de demonstração: não há cobrança nem envio de produtos. Use dados fictícios.'}${live?'':' <button type="button" class="text-button" id="fill-demo">Preencher exemplo</button>'}</div>
  <section class="co-sec" aria-labelledby="co-h1"><h3 id="co-h1"><em>1</em>Contato</h3>
   <div class="field-row"><label>Nome<input name="name" autocomplete="name" required minlength="3" maxlength="80" placeholder="Seu nome"></label><label>E-mail<input name="email" type="email" autocomplete="email" required maxlength="120" placeholder="voce@exemplo.com"></label></div>
  </section>
  <section class="co-sec" aria-labelledby="co-h2"><h3 id="co-h2"><em>2</em>Entrega</h3>
   <div class="co-row3"><label>CEP<input name="cep" inputmode="numeric" autocomplete="postal-code" required pattern="[0-9]{5}-?[0-9]{3}" maxlength="9" placeholder="00000-000" title="Informe 8 dígitos, com ou sem hífen"></label><label>Estado<select name="uf" autocomplete="address-level1" required><option value="">Selecione…</option>${UF_LIST.map(([s,n])=>`<option value="${s}">${esc(n)}</option>`).join('')}</select></label><label>Cidade<input name="city" autocomplete="address-level2" required minlength="2" maxlength="80" placeholder="Sua cidade"></label></div>
   <p class="helper" id="checkout-cep-status" aria-live="polite"></p>
   <div class="co-addr"><label>Endereço<input name="address" autocomplete="address-line1" required minlength="3" maxlength="110" placeholder="Rua, avenida…"></label><label>Número<input name="number" required maxlength="10" placeholder="123" title="Número do endereço (ou s/n)"></label><label>Complemento<input name="complement" autocomplete="address-line2" maxlength="40" placeholder="Apto, bloco (opcional)"></label></div>
   <div class="co-row3"><label>Bairro<input name="district" autocomplete="address-level3" required minlength="2" maxlength="60" placeholder="Seu bairro"></label><label>CPF<input name="cpf" inputmode="numeric" autocomplete="off" required maxlength="14" placeholder="000.000.000-00"></label><label>Celular <small>(opcional)</small><input name="phone" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="(00) 00000-0000"></label></div>
   <p class="helper co-cpf-help">O CPF vai só na etiqueta da transportadora, como os Correios pedem.</p>
   <fieldset class="co-ship" id="co-ship" aria-live="polite"><legend class="sr-only">Tipo de entrega</legend></fieldset>
  </section>
  <section class="co-sec" aria-labelledby="co-h3"><h3 id="co-h3"><em>3</em>Pagamento</h3>
   <fieldset class="co-pay"><legend class="sr-only">Forma de pagamento</legend>
    <label class="co-pm"><input type="radio" name="payment" value="Cartão" checked>${CO_ICON.card}<b>Cartão de crédito</b><small>até ${INSTALLMENTS}x sem juros</small></label>
    <label class="co-pm"><input type="radio" name="payment" value="Pix">${CO_ICON.pix}<b>Pix</b><small>aprovação na hora</small></label>
    ${PAGAMENTO_ONLINE?'':`<label class="co-pm"><input type="radio" name="payment" value="Boleto">${CO_ICON.boleto}<b>Boleto</b><small>até 2 dias úteis</small></label>`}
   </fieldset>
   <div class="co-panel" id="co-pay-panel" aria-live="polite"></div>
  </section>
  <div class="co-submit"><div class="co-submit-total"><strong id="co-bar-total"></strong><small id="co-bar-inst"></small></div><button type="submit" class="button button-blue checkout-submit">Finalizar compra</button></div>
  <p class="co-trust"><span>Pagamento criptografado</span><span>Troca fácil em 30 dias</span><span>Produzido e entregue pela duavesso</span></p>
 </div>
 <aside class="co-right">
  <details class="co-summary" open><summary><span>Seu pedido · <span id="co-count"></span></span><strong id="co-sum-total"></strong></summary>
   <div id="co-items"></div>
   <div class="co-cupom"><input name="coupon" maxlength="20" autocomplete="off" placeholder="Cupom de desconto" aria-label="Cupom de desconto"><button type="button" id="co-apply">Aplicar</button></div>
   <p class="helper" id="co-cupom-msg" aria-live="polite"></p>
   <div id="checkout-summary" aria-live="polite"></div>
   <p class="co-made">Todas as peças são produzidas e entregues pela duavesso, num pedido só.</p>
  </details>
 </aside>
</form>`;
 const form=$('#checkout-form'),el=k=>form.elements.namedItem(k),user=getUser();
 // Frete: cotação real do Melhor Envio pelo CEP (api/frete.js). Se o serviço cair, vale o frete fixo antigo.
 const ship={state:'idle',quote:null,cep:'',msg:'',seq:0};
 const coupon=()=>state.coupon?.discount||0;
 const goodsNow=()=>{const t=totals(cart,'standard',{coupon:coupon()});return t.subtotal-t.discount;};
 const shipOpt=(value,title,sub,price,checked)=>`<label class="co-opt"><input type="radio" name="shipping" value="${esc(value)}" required ${checked?'checked':''}><span class="co-dot" aria-hidden="true"></span><span class="co-opt-text"><b>${esc(title)}</b><small>${esc(sub)}</small></span><span class="co-opt-price">${price?money(price):'<b class="co-free">Grátis</b>'}</span></label>`;
 // A Costa Store: dá para retirar as peças na barbearia, sem frete (só quando a sacola é toda da A Costa).
 const pickupOK=cart.length>0&&cart.every(i=>PRODUCTS.find(p=>p.id===i.id)?.brand==='acosta');
 const pickupOpt=keep=>pickupOK?shipOpt('retirada','Retirar no local','Na A Costa Store · combinamos o dia pelo WhatsApp',0,keep==='retirada'):'';
 const daysText=d=>Number.isInteger(d)?`Chega em até ${d} ${d===1?'dia útil':'dias úteis'} depois de pronta`:'Prazo informado na confirmação';
 const renderShip=()=>{
  const box=$('#co-ship'),keep=new FormData(form).get('shipping'),legend='<legend class="sr-only">Tipo de entrega</legend>';
  if(ship.state==='ok'){
   const g=goodsNow(),opts=ship.quote.options,pick=opts.some(o=>`me:${o.id}`===keep)?keep:`me:${opts[0].id}`;
   box.innerHTML=legend+pickupOpt(keep)+opts.map(o=>shipOpt(`me:${o.id}`,o.label,daysText(o.days),quotedDelivery(ship.quote,o.id,g),keep!=='retirada'&&pick===`me:${o.id}`)).join('');
  }else if(ship.state==='fixed'){
   const std=totals(cart,'standard',{coupon:coupon()}).delivery,pick=keep==='express'?'express':'standard';
   box.innerHTML=legend+pickupOpt(keep)+shipOpt('standard','Padrão','5 a 8 dias úteis',std,keep!=='retirada'&&pick==='standard')+shipOpt('express','Expressa','2 a 3 dias úteis',2490,pick==='express')+(ship.msg?`<p class="helper">${esc(ship.msg)}</p>`:'');
  }else box.innerHTML=legend+pickupOpt(keep)+`<p class="co-ship-msg">${esc(ship.state==='loading'?'Calculando o frete…':ship.msg||(pickupOK?'Ou digite o CEP para ver o frete.':'Digite o CEP para ver as opções de entrega.'))}</p>`;
  syncPickup();
 };
 // Na retirada não precisa de endereço nem CPF; o celular (WhatsApp) passa a ser obrigatório.
 const syncPickup=()=>{
  const pick=new FormData(form).get('shipping')==='retirada';
  form.classList.toggle('co-pickup',pick);
  for(const k of ['cep','uf','city','address','number','complement','district','cpf'])el(k).disabled=pick;
  el('phone').required=pick;
  el('phone').placeholder=pick?'WhatsApp com DDD':'(00) 00000-0000';
 };
 const requote=async(force=false)=>{
  const cep=el('cep').value.replace(/\D/g,'');
  if(cep.length!==8){ship.state='idle';ship.quote=null;ship.cep='';ship.msg='';renderShip();summary();return;}
  if(!live){ship.state='fixed';ship.msg='';renderShip();summary();return;}
  if(!force&&cep===ship.cep&&ship.state!=='idle')return;
  const my=++ship.seq,t=totals(cart);ship.cep=cep;ship.state='loading';renderShip();summary();
  try{const q=await quoteShipping(cep,t.count,t.subtotal);if(my!==ship.seq)return;ship.quote=q;ship.state='ok';ship.msg='';}
  catch(error){if(my!==ship.seq)return;ship.quote=null;
   if(error.status===400||error.status===422||error.status===429){ship.state='idle';ship.msg=error.message;}
   else{ship.state='fixed';ship.msg=error.status===503?'':'Não deu para calcular o frete exato agora. Vale o frete fixo da loja.';}}
  renderShip();renderPayment();summary();
 };
 // Resumo recolhido no celular e sempre aberto no computador, acompanhando o tamanho da tela.
 const mq=matchMedia('(max-width: 700px)'),coSum=$('.co-summary',form),syncSum=()=>{coSum.open=!mq.matches;};
 syncSum();mq.addEventListener?.('change',syncSum);
 if(user){el('email').value=user.email;el('email').readOnly=true;loadProfile().then(p=>{
  for(const k of ['name','cep','city'])if(p?.[k]&&!el(k).value)el(k).value=p[k];
  if(p?.address&&!el('address').value){const a=splitAddress(p.address);for(const k of ['address','number','complement'])el(k).value=a[k];}
  if(p?.state&&!el('uf').value)el('uf').value=p.state;
  if(p?.cpf&&!el('cpf').value)el('cpf').value=maskCPF(p.cpf);
  if(p?.phone&&!el('phone').value)el('phone').value=maskPhone(p.phone);
  if(!el('name').value&&user.name)el('name').value=user.name;
  requote();
 });}
 // Peças agrupadas por marca, com a etiqueta de cada uma
 const groups=new Map();for(const item of cart){const b=itemBrand(item);if(!groups.has(b.slug))groups.set(b.slug,{...b,items:[]});groups.get(b.slug).items.push(item);}
 $('#co-items').innerHTML=[...groups.values()].map(g=>`<div class="co-group" data-theme="${g.theme}"><span class="co-chip">${esc(g.name)}</span>${g.items.map(i=>`<div class="co-item">${itemThumb(i)}<span class="co-qty">${i.qty}</span><div><b>${esc(i.name)}</b><small>${esc(i.color)} · ${esc(i.size)}</small></div><strong>${money(i.price*i.qty)}</strong></div>`).join('')}</div>`).join('');
 const payment=()=>new FormData(form).get('payment');
 const summary=()=>{
  const data=new FormData(form),shipping=data.get('shipping'),t=totals(cart,shipping||'me:none',{coupon:coupon(),quote:ship.quote}),pay=data.get('payment');
  const shipName=!shipping?'':shipping==='retirada'?'Retirar no local':/^me:/.test(shipping)?(ship.quote?.options.find(o=>`me:${o.id}`===shipping)?.label||''):shipping==='express'?'Expressa':'Padrão';
  const inst=pay==='Cartão'?Number(data.get('installments')||1):1;
  $('#co-count').textContent=`${t.count} ${t.count===1?'peça':'peças'}`;
  $('#checkout-summary').innerHTML=`<div class="summary-row"><span>Subtotal</span><span>${money(t.subtotal)}</span></div>${t.promo?`<div class="summary-row summary-discount"><span>Promoção · peça mais barata grátis</span><span>−${money(t.promo)}</span></div>`:''}${t.coupon?`<div class="summary-row summary-discount"><span>Cupom ${esc(state.coupon.code)}</span><span>−${money(t.coupon)}</span></div>`:''}<div class="summary-row"><span>Entrega${shipName?` · ${esc(shipName)}`:''}</span><span>${!shipping?'<small>informe o CEP</small>':t.delivery?money(t.delivery):'<b class="co-free">Grátis</b>'}</span></div>${LOCAL_SHIPPING.includes(shipping)?'':promoProgressHTML({coupon:coupon(),suggest:false})}<div class="summary-row summary-total"><span>Total</span><span>${money(t.total)}</span></div><p class="co-inst">${pay==='Cartão'?`${inst>1?`${inst}x de ${money(Math.ceil(t.total/inst))} sem juros`:`ou até ${INSTALLMENTS}x de ${money(Math.ceil(t.total/INSTALLMENTS))} sem juros`}`:pay==='Pix'?'à vista no Pix':'à vista no boleto'}</p>`;
  $('#co-sum-total').textContent=money(t.total);$('#co-bar-total').textContent=money(t.total);
  $('#co-bar-inst').textContent=pay==='Cartão'&&inst>1?`${inst}x de ${money(Math.ceil(t.total/inst))}`:pay;
  return t;
 };
 const renderPayment=()=>{const keep=el('installments')?.value,t=totals(cart,new FormData(form).get('shipping')||'me:none',{coupon:coupon(),quote:ship.quote});$('#co-pay-panel').innerHTML=PAY_PANEL[payment()](t.total);if(keep&&el('installments'))el('installments').value=keep;};
 form.addEventListener('change',e=>{if(e.target===form)renderShip();if(e.target?.name==='shipping')syncPickup();if(['payment','shipping'].includes(e.target?.name)||e.target===form)renderPayment();summary();});
 renderShip();renderPayment();summary();
 // Cupom: prévia pelo banco (o pedido recalcula); mudar o código depois de aplicar desfaz o desconto.
 el('coupon').addEventListener('input',()=>{if(state.coupon){state.coupon=null;$('#co-cupom-msg').textContent='';renderShip();summary();}});
 $('#co-apply').addEventListener('click',async()=>{
  const code=el('coupon').value.trim().toUpperCase(),msg=$('#co-cupom-msg');
  if(!code){msg.textContent='Digite o código do cupom.';return;}
  if(!live){msg.textContent='Cupons valem só na loja online.';return;}
  const t=totals(cart);msg.textContent='Conferindo o cupom…';
  try{const r=await checkCoupon(code,t.subtotal-t.promo);
   if(r?.ok){state.coupon={code:r.code,discount:r.discount_cents};msg.textContent=`Cupom ${r.code} aplicado: −${money(r.discount_cents)}.`;}
   else{state.coupon=null;msg.textContent=r?.message||'Cupom inválido ou expirado.';}
  }catch(error){state.coupon=null;msg.textContent=error.message;}
  renderShip();renderPayment();summary();
 });
 const cepInput=el('cep');
 cepInput.addEventListener('input',()=>{cepInput.value=maskCEP(cepInput.value);if(cepInput.value.replace(/\D/g,'').length===8)checkoutCEP(form);requote();});
 el('cpf').addEventListener('input',e=>{e.target.value=maskCPF(e.target.value);e.target.setCustomValidity('');});
 el('phone').addEventListener('input',e=>{e.target.value=maskPhone(e.target.value);e.target.setCustomValidity('');});
 if(cepInput.value.replace(/\D/g,'').length===8)requote();
 $('#fill-demo')?.addEventListener('click',()=>{setTimeout(()=>requote(),0);for(const [key,value] of Object.entries({name:'Cliente de Exemplo',email:'cliente@example.com',cep:'60000-000',uf:'CE',city:'Fortaleza',address:'Rua de Exemplo',number:'123',district:'Centro',cpf:'529.982.247-25'}))el(key).value=value;});
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  const cpfEl=el('cpf'),phoneEl=el('phone'),phoneDigits=phoneEl.value.replace(/\D/g,'');
  cpfEl.setCustomValidity(cpfEl.value&&!validCPF(cpfEl.value)?'CPF inválido. Confira os números.':'');
  phoneEl.setCustomValidity(phoneDigits&&!/^[0-9]{10,11}$/.test(phoneDigits)?'Celular com DDD, só números.':'');
  if(!form.reportValidity()||!cart.length)return;
  const data=new FormData(form),pay=data.get('payment'),shipping=data.get('shipping'),button=$('.checkout-submit',form);
  if(shipping==='retirada'&&!/^[0-9]{10,11}$/.test(phoneDigits)){toast('Coloque o seu WhatsApp com DDD para combinarmos a retirada.');phoneEl.focus();return;}
  if(!shipping){toast(ship.state==='loading'?'Calculando o frete, só um instante.':'Informe o CEP e escolha a entrega.');el('cep').focus();return;}
  const pickup=shipping==='retirada',extra={address:pickup?null:joinAddress(data),coupon:state.coupon?.code||null,installments:pay==='Cartão'?Number(data.get('installments')||1):1,
   district:String(data.get('district')||'').trim(),cpf:cpfEl.value.replace(/\D/g,''),phone:phoneDigits||null,quote_id:/^me:/.test(shipping)?ship.quote?.quote_id:null};
  let result;
  if(live){
   button.disabled=true;button.textContent='Registrando pedido…';
   try{result=await submitOrder(data,shipping,pay,extra);}
   catch(error){toast(error.message);button.disabled=false;button.textContent='Finalizar compra';if(/frete|entrega indispon/i.test(error.message))requote(true);return;}
  }else{const t=totals(cart,shipping,{quote:ship.quote});result={code:`AV-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0,4).toUpperCase()}`,status:'demo',count:t.count,subtotal_cents:t.subtotal,discount_cents:t.discount,delivery_cents:t.delivery,total_cents:t.total,installments:extra.installments};}
  const order={id:result.code,status:result.status,date:new Date().toISOString(),payment:pay,shipping,subtotal:result.subtotal_cents,discount:result.discount_cents||0,delivery:result.delivery_cents,total:result.total_cents,count:result.count,items:cart.map(({id,name,color,size,qty,price,preview,design})=>({id,name,color,size,qty,price,...(preview?{preview,design}:{})}))};
  orders=[order,...orders].slice(0,12);
  try{localStorage.setItem(ORDERS_KEY,JSON.stringify(orders));}catch{toast('Pedido confirmado nesta sessão. O histórico não pôde ser salvo no navegador.');}
  cart=[];saveCart();profile=null;
  // Pagamento online: vai direto para a InfinitePay. Se não abrir, o pedido fica guardado e dá para pagar depois.
  let payError='';
  if(live&&PAGAMENTO_ONLINE){
   button.textContent='Abrindo o pagamento…';
   try{location.assign(await payOrder(order.id,data.get('email')));return;}
   catch(error){payError=error.message;}
  }
  const inst=result.installments>1?` em ${result.installments}x de ${money(Math.ceil(order.total/result.installments))}`:'';
  $('#checkout-content').innerHTML=`<div class="success"><span class="success-mark">✓</span><p class="eyebrow">${live?'PEDIDO REGISTRADO':'SIMULAÇÃO CONCLUÍDA'}</p><h3>Seu pedido ganhou forma.</h3><p>Pedido <span class="order-id">${esc(order.id)}</span><br>${money(order.total)} · ${esc(pay)}${inst}${live?'':' simulado'}</p><div class="demo-note">${live?(PAGAMENTO_ONLINE?`Guarde o código do pedido. O pagamento não abriu agora${payError?` (${esc(payError)})`:''}. Para pagar, abra “Meus pedidos”, no rodapé, e use Consultar status › Pagar agora.`:'Guarde o código do pedido. Nenhum valor foi cobrado: o pagamento ainda não está integrado e o pedido fica como “aguardando pagamento”.'):'Nenhuma cobrança foi feita. Este pedido não será produzido nem enviado.'}</div><button class="button button-blue" id="finish-order">Voltar à coleção <span>↗</span></button><p class="helper" style="margin-top:20px">O resumo está em “Meus pedidos”, no rodapé.</p></div>`;
  $('#finish-order').addEventListener('click',()=>navigate('/#colecao'));
  window.scrollTo({top:0,behavior:'instant'});
 });
}
async function submitOrder(data,shipping,payment,extra){
 // Prévias e artes do estúdio sobem todas em paralelo; a cor (base) de cada peça vai junto para o banco.
 const items=await Promise.all(cart.map(async item=>{
  if(item.id!=='custom')return {kind:'catalog',product_id:item.id,base:item.base,size:item.size,qty:item.qty};
  const mode=customMode(item.design),design=JSON.parse(JSON.stringify(item.design||{})),prints=design.prints||[];
  delete design.image;prints.forEach(p=>delete p.image_path);
  const [preview_path,...arts]=await Promise.all([uploadDesign(`${crypto.randomUUID()}/preview.jpg`,dataURLToBlob(item.preview)),...prints.map(p=>p.image?uploadDesign(`${crypto.randomUUID()}/art.webp`,dataURLToBlob(p.image)):null)]);
  prints.forEach((p,i)=>{if(arts[i]){p.image_path=arts[i];delete p.image;}});
  if(design.prints)design.image_paths=prints.map(p=>p.image_path||null);
  return {kind:mode==='brief'?'brief':'custom',base:item.base,size:item.size,qty:item.qty,design,preview_path,image_path:arts.find(Boolean)??null};
 }));
 const local=LOCAL_SHIPPING.includes(shipping);
 return rpc('place_order',{p_customer:{name:data.get('name'),email:data.get('email'),...(local?{}:{cep:data.get('cep'),uf:data.get('uf'),city:data.get('city'),address:extra.address,district:extra.district,cpf:extra.cpf}),...(extra.phone?{phone:extra.phone}:{}),...(extra.quote_id?{quote_id:extra.quote_id}:{}),...(extra.coupon?{coupon:extra.coupon}:{}),...(payment==='Cartão'?{installments:extra.installments}:{})},p_shipping:shipping,p_payment:payment,p_items:items});
}
const STATUS_LABEL={aguardando_pagamento:'Aguardando pagamento',pago:'Pagamento confirmado',em_producao:'Em produção',enviado:'Enviado',entregue:'Entregue',cancelado:'Cancelado'};
function orderRecordHTML(code,total,line,items){return `<article class="order-record"><strong>${esc(code)} · ${money(total)}</strong><p>${line}</p><ul>${items}</ul></article>`;}
function ordersHTML(){
 const list=orders.length?`<p>Histórico deste navegador.${online()?' Para ver o status atual, consulte pelo código e e-mail abaixo.':' Todos os pedidos são demonstrativos.'}</p>${orders.map(o=>orderRecordHTML(o.id,o.total,`${esc(new Date(o.date).toLocaleDateString('pt-BR'))} · ${esc(o.payment)}${o.status==='demo'?' simulado':''}`,o.items.map(i=>`<li>${esc(i.name)} · ${esc(i.color)} · ${esc(i.size)} × ${esc(i.qty)}${i.design?.brief?`<br><small>“${esc(i.design.brief)}”</small>`:i.design?.prints?`<br><small>${esc(printsSummary(i.design))}</small>`:''}</li>`).join(''))).join('')}`:'<div class="empty-state"><h3>Nenhum pedido por aqui.</h3><p>Finalize uma compra para ver seu histórico.</p></div>';
 const lookup=online()?'<form id="order-lookup" class="order-lookup"><h3>Consultar status</h3><div class="field-row"><label>Código<input name="code" required maxlength="30" placeholder="AV-XXXXXXXXXXX-XXXXXXXX" autocomplete="off"></label><label>E-mail do pedido<input name="email" type="email" required maxlength="120" autocomplete="email"></label></div><button type="submit" class="button button-blue">Consultar <span>→</span></button><div id="lookup-result" aria-live="polite"></div></form>':'';
 return list+lookup;
}
$('#view-orders').addEventListener('click',()=>{
 if(getUser()){showAccount();return;}
 showInfo('Meus pedidos',ordersHTML());
 $('#order-lookup')?.addEventListener('submit',async e=>{
  e.preventDefault();const form=e.target,out=$('#lookup-result');if(!form.reportValidity())return;
  out.textContent='Consultando…';
  try{const o=await rpc('get_order',{p_code:new FormData(form).get('code'),p_email:new FormData(form).get('email')});
   out.innerHTML=o&&o.track_token?trackHTML({...o,events:[]})+`<p class="helper"><a href="${esc(orderPageURL(o.track_token))}">Link para acompanhar este pedido</a></p>`+(PAGAMENTO_ONLINE&&o.status==='aguardando_pagamento'?'<button type="button" class="button button-blue" id="pay-now">Pagar agora <span>→</span></button><p class="helper">Pix ou cartão em até 12x, na página segura da InfinitePay.</p>':''):o?orderRecordHTML(o.code,o.total_cents,`${esc(STATUS_LABEL[o.status]||o.status)} · ${esc(new Date(o.created_at).toLocaleDateString('pt-BR'))} · ${esc(o.payment)}${o.payment==='Cartão'&&o.installments>1?` em ${esc(o.installments)}x`:''}${o.paid_at?` · pago em ${esc(new Date(o.paid_at).toLocaleDateString('pt-BR'))}`:''}`,(o.items||[]).map(i=>`<li>${esc(i.name)} · ${baseName(i.base)} · ${esc(i.size)} × ${esc(i.qty)}</li>`).join(''))+(PAGAMENTO_ONLINE&&o.status==='aguardando_pagamento'?'<button type="button" class="button button-blue" id="pay-now">Pagar agora <span>→</span></button><p class="helper">Pix ou cartão em até 12x, na página segura da InfinitePay.</p>':''):'<p class="helper">Nenhum pedido encontrado com esse código e e-mail.</p>';
   $('#pay-now')?.addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;b.textContent='Abrindo o pagamento…';
    try{location.assign(await payOrder(o.code,new FormData(form).get('email')));}catch(error){toast(error.message);b.disabled=false;b.innerHTML='Pagar agora <span>→</span>';}});
  }catch(error){out.innerHTML=`<p class="helper">${esc(error.message)}</p>`;}
 });
});
$('#open-help').addEventListener('click',()=>showInfo('Dúvidas frequentes',(PAGAMENTO_ONLINE?'<h3>Como eu pago?</h3><p>Depois de preencher a entrega, você vai para a página segura da InfinitePay e paga por Pix ou cartão de crédito em até 12x. A duavesso não vê os dados do seu cartão. Se o pagamento não abrir, o pedido fica guardado: em “Meus pedidos”, use Consultar status › Pagar agora.</p>':'<h3>Esta loja já vende produtos?</h3><p>Estamos em pré-lançamento. Os pedidos são registrados de verdade, com código para acompanhamento, mas o pagamento ainda não está integrado: nenhum valor é cobrado por enquanto e a equipe entra em contato pelo e-mail informado.</p>')+'<h3>Como funciona a personalização?</h3><p>Escolha uma base branca ou preta, escreva seu texto e envie uma imagem PNG, JPG ou WebP. Ajuste tamanho, posição e rotação; no 3D, leve a estampa para as costas, mangas ou lateral e adicione até 4 estampas na mesma peça. A prévia acompanha a peça na sacola.</p><h3>E se eu não souber desenhar?</h3><p>No estúdio, escolha “Descrever a ideia” e conte como imagina a estampa: cores, estilo, frases, referências. A equipe cria a arte e envia a prévia para aprovação antes de produzir. A criação está incluída no preço da peça sob medida.</p><h3>Minha imagem é enviada para algum lugar?</h3><p>A prévia é montada no seu navegador. Só quando você confirma o pedido a prévia e a arte enviada são guardadas em um espaço privado da loja, ligadas ao seu pedido, para a produção. A sacola fica salva apenas neste dispositivo.</p><h3>Como funciona a entrega?</h3><p>Enviamos pelos Correios (PAC ou SEDEX). O valor e o prazo aparecem no checkout quando você digita o CEP, e a opção mais barata sai grátis a partir do valor da promoção de frete. Quando o pedido é despachado, o rastreio chega por e-mail.</p><h3>Como acompanho meu pedido?</h3><p>Pelo link “Acompanhar pedido” do e-mail de confirmação, ou em “Meus pedidos”, no rodapé, com o código e o e-mail da compra.</p><h3>E as trocas?</h3><p>A política demonstrativa está em “Trocas e devoluções”, no rodapé: 30 dias para peças do catálogo, primeira troca de tamanho grátis, e personalizadas só por defeito. Os termos reais devem ser definidos antes de iniciar vendas.</p>'));

// All image processing stays in this browser. Preview and exported design share one renderer.
const canvas=$('#design-canvas'),ctx=canvas.getContext('2d');
const imageCache={};
function loadImage(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Não foi possível carregar a imagem.'));img.src=src;});}
function readAsDataURL(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(new Error('Não foi possível ler esse arquivo. Escolha outra imagem.'));r.readAsDataURL(file);});}
let designReady=false;
// Estampas: até MAX_PRINTS por peça, editadas uma por vez; o formulário sempre mostra a estampa ativa.
// Cada estampa tem texto e/ou imagem, tamanho, rotação e um lugar: (x, y) na frente ou `place` em qualquer zona da peça.
const designDefaults={color:'white',garment:'',size:'M',brief:''};
const printDefaults={text:'DO MEU\nJEITO.',font:'condensed',ink:'#1737bc',scale:80,x:0,y:0,rotation:0,place:null,image:null,rev:0,placeholder:false};
// Lugares aproximados por zona para estampas novas (o 3D encaixa na superfície pela profundidade do projetor).
const ZONE_PLACES={back:{p:[0,CHEST_Y+.02,-.12],n:[0,0,-1],zone:'back'},'sleeve-left':{p:[.3,.55,.03],n:[.88,0,.47],zone:'sleeve-left'},'sleeve-right':{p:[-.3,.55,.03],n:[-.88,0,.47],zone:'sleeve-right'}};
let prints=[{...printDefaults}],activePrint=0;
const imgCache=new Map();
let designMode='create';
const zoneOfPrint=p=>isZone(p?.place?.zone)?p.place.zone:'front';
const zoneName=p=>PRINT_ZONES[zoneOfPrint(p)];
const zoneAt=p=>PRINT_ZONE_AT[zoneOfPrint(p)];
const isFilled=p=>Boolean(p.image||(p.text.trim()&&!p.placeholder));
// Nova estampa nasce na primeira zona livre: costas, manga esquerda, manga direita; senão na frente, mais abaixo.
function freePlace(){const used=new Set(prints.map(zoneOfPrint));for(const zone of ['back','sleeve-left','sleeve-right'])if(!used.has(zone))return {place:{...ZONE_PLACES[zone]}};return {place:null,y:used.has('front')?18:0};}
function setMode(mode){
 designMode=mode;
 $$('[data-mode]').forEach(b=>{const on=b.dataset.mode===mode;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
 $('#create-fields').hidden=mode!=='create';$('#brief-fields').hidden=mode!=='brief';
 $('#custom-label').textContent=mode==='brief'?'Sua camiseta com estampa sob medida':'Sua camiseta personalizada';
 $('#custom-price').textContent=money(CUSTOM[mode].price);
 const base=8990;
 $('#custom-breakdown').textContent=`Camiseta base ${money(base)} + ${mode==='brief'?'criação da arte e estampa':'estampa'} ${money(CUSTOM[mode].price-base)}`;
 $('#custom-helper').textContent=mode==='brief'?'Criação da arte inclusa. Você aprova a prévia antes da produção.':'Personalização inclusa: frente, costas, mangas ou lateral, com até 4 estampas.';
 renderDesign();
}
$$('[data-mode]').forEach(b=>b.addEventListener('click',()=>{setMode(b.dataset.mode);if(b.dataset.mode==='brief')$('#design-brief').focus();}));
$$('.starter').forEach(b=>b.addEventListener('click',()=>{$('#design-text').value=b.dataset.starter;prints[activePrint].placeholder=false;renderDesign();$('#design-text').focus();}));
function syncSwatches(){const ink=$('#design-ink').value.toLowerCase();$$('.swatch[data-ink]').forEach(b=>{const on=b.dataset.ink===ink;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});}
$$('.swatch[data-ink]').forEach(b=>b.addEventListener('click',()=>{$('#design-ink').value=b.dataset.ink;syncSwatches();renderDesign();}));
// Formulário ↔ estampa ativa.
function readPrintFields(){const p=prints[activePrint];p.text=$('#design-text').value;p.font=$('#design-font').value;p.ink=$('#design-ink').value;p.scale=Number($('#design-scale').value);if(!p.place){p.x=Number($('#design-x').value);p.y=Number($('#design-y').value);}p.rotation=Number($('#design-rotation').value);}
function writePrintFields(){
 const p=prints[activePrint];
 $('#design-text').value=p.text;$('#design-font').value=p.font;$('#design-ink').value=p.ink;$('#design-scale').value=p.scale;$('#design-x').value=p.x;$('#design-y').value=p.y;$('#design-rotation').value=p.rotation;
 syncSwatches();$('#design-upload').value='';$('#remove-upload').hidden=!p.image;$('#upload-status').textContent=p.image?'Imagem pronta nesta estampa.':'Use uma imagem sua ou que você tenha autorização para usar.';
}
// Abas: reconstruídas só quando a estrutura muda (foco e leitores de tela não perdem a aba ativa).
let tabsKey='';
function renderPrintTabs(){
 const box=$('#print-tabs'),actions=$('#print-actions');if(!box)return;
 const key=JSON.stringify([prints.map(zoneOfPrint),activePrint]);
 if(key===tabsKey)return;tabsKey=key;
 box.innerHTML=prints.map((p,i)=>`<button type="button" role="tab" class="print-tab" data-print="${i}" aria-selected="${i===activePrint}" tabindex="${i===activePrint?0:-1}">Estampa ${i+1}<small>${esc(zoneName(p))}</small></button>`).join('');
 actions.innerHTML=(prints.length<MAX_PRINTS?'<button type="button" class="print-tab print-add" id="add-print" title="Adicionar outra estampa (costas, mangas…)">＋ Outra estampa</button>':'')+(prints.length>1?`<button type="button" class="text-button" id="remove-print" aria-label="Remover estampa ${activePrint+1} (${esc(zoneName(prints[activePrint]))})">Remover esta</button>`:'');
}
function focusTab(){$(`#print-tabs [data-print="${activePrint}"]`)?.focus();}
function selectPrint(i,focus){if(!prints[i]||i===activePrint)return;readPrintFields();activePrint=i;writePrintFields();renderDesign();if(focus)focusTab();}
function addPrint(){
 if(prints.length>=MAX_PRINTS)return;readPrintFields();
 prints.push({...printDefaults,text:'SUA\nESTAMPA',placeholder:true,...freePlace()});
 activePrint=prints.length-1;writePrintFields();renderDesign();$('#design-text').focus();$('#design-text').select();
}
function removePrint(){if(prints.length<=1)return;prints.splice(activePrint,1);activePrint=Math.max(0,activePrint-1);writePrintFields();renderDesign();focusTab();}
// Usado pelo 3D e pelo seletor "Onde fica": altera uma estampa (ativa ou não) sem passar pelo formulário.
function updatePrint(i,patch){if(!prints[i])return;readPrintFields();Object.assign(prints[i],patch);if(i===activePrint)writePrintFields();renderDesign();}
$('#print-tabs')?.addEventListener('click',e=>{const tab=e.target.closest('[data-print]');if(tab)selectPrint(Number(tab.dataset.print),true);});
$('#print-tabs')?.addEventListener('keydown',e=>{
 // As setas movem a imagem (como arrastar), então o recorte anda para o lado oposto
  const step={ArrowRight:1,ArrowLeft:-1,Home:-Infinity,End:Infinity}[e.key];if(step===undefined)return;
 e.preventDefault();const next=step===-Infinity?0:step===Infinity?prints.length-1:(activePrint+step+prints.length)%prints.length;selectPrint(next,true);
});
$('#print-actions')?.addEventListener('click',e=>{if(e.target.closest('#add-print'))addPrint();else if(e.target.closest('#remove-print'))removePrint();});
$$('#zone-buttons [data-place]').forEach(b=>b.addEventListener('click',()=>{const z=b.dataset.place;updatePrint(activePrint,z==='front'?{x:0,y:0,place:null}:{place:{...ZONE_PLACES[z]}});}));
function getDesign(){readPrintFields();return {mode:designMode,color:$('#design-color').value,garment:$('#design-garment').value,size:$('#design-size').value,brief:$('#design-brief').value.trim(),prints:prints.map(p=>({...p})),active:activePrint};}
const colorName=d=>d.garment?`cor personalizada ${d.garment}`:d.color==='white'?'branca':'preta';
const fontFamily={condensed:'"Barlow Condensed", Impact, sans-serif',sans:'Manrope, Arial, sans-serif',serif:'Georgia, serif'};
function ensureImages(d){for(const p of d.prints)if(p.image&&!imgCache.has(p.image)){imgCache.set(p.image,null);loadImage(p.image).then(img=>{imgCache.set(p.image,img);renderDesign();}).catch(()=>{});}}
// opts.export: desenho limpo para sacola/download (sem contorno de seleção, selo ou miniatura de UI).
function renderDesign(opts={}){
 const d=getDesign(),p=prints[activePrint],free=d.mode!=='brief'&&Boolean(p.place);
 $('#scale-output').textContent=`${p.scale}%`;$('#rotation-output').textContent=`${p.rotation}°`;
 $('#position-output').textContent=free?`${zoneAt(p)[0].toUpperCase()+zoneAt(p).slice(1)} · mova no 3D`:p.y===0?'Centro':p.y<0?'Mais acima':'Mais abaixo';
 $('#x-output').textContent=free?'Mova no 3D':p.x===0?'Centro':p.x<0?'Para a esquerda':'Para a direita';
 $('#design-x').disabled=$('#design-y').disabled=free;
 const zone=zoneOfPrint(p);$$('#zone-buttons [data-place]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.place===zone)));
 renderPrintTabs();ensureImages(d);
 if(!imageCache[d.color])return;
 ctx.clearRect(0,0,1000,1000);ctx.drawImage(imageCache[d.color],0,0,1000,1000);
 const elsewhere=[];let hasText=false;
 d.prints.forEach((q,i)=>{
  if(d.mode==='brief'&&i!==d.active)return;
  if(d.mode!=='brief'&&q.place&&q.place.zone!=='front'){elsewhere.push({i,q});return;}
  if(drawPrint(ctx,q,d,true,!opts.export&&d.prints.length>1&&i===d.active))hasText=true;
 });
 const summary=d.mode==='brief'?', área reservada para a estampa descrita':`${hasText?', com texto':''}${d.prints.some(q=>q.image)?', com imagem':''}${elsewhere.length?`, ${elsewhere.map(({i,q})=>`estampa ${i+1} ${zoneAt(q)}`).join(', ')}`:''}`;
 canvas.setAttribute('aria-label',`Prévia: camiseta ${colorName(d)}, tamanho ${d.size}${summary}`);
 document.dispatchEvent(new CustomEvent('duavesso:design',{detail:d}));
 if(d.garment && window.duavessoStudio.capturePreview && !window.duavessoStudio.is3DActive?.())ctx.drawImage(window.duavessoStudio.capturePreview(d),0,0,1000,1000);
 if(opts.export||!elsewhere.length)return;
 // Estampa ativa fora da frente: miniatura da arte com a zona; as demais só aparecem no selo.
 const activeAway=elsewhere.find(({i})=>i===d.active);
 if(activeAway)drawAwayInset(ctx,activeAway.q,d,`Estampa ${activeAway.i+1} · ${zoneAt(activeAway.q)}`);
 const rest=elsewhere.filter(({i})=>i!==d.active);
 if(rest.length)drawZoneBadge(ctx,rest.map(({i,q})=>`Estampa ${i+1} · ${zoneAt(q)}`),activeAway?700:1000);
}
function drawAwayInset(c,q,d,label){
 const w=300,h=356,x=1000-w-28,y=1000-h-28;
 c.save();c.fillStyle='rgba(255,255,255,.94)';c.strokeStyle='rgba(22,23,25,.18)';c.lineWidth=2;c.beginPath();c.roundRect(x,y,w,h,16);c.fill();c.stroke();
 c.save();c.beginPath();c.rect(x+12,y+12,w-24,h-70);c.clip();c.translate(x+w/2,y+12+(h-70)/2);c.scale(.82,.82);c.translate(-500,-500);drawPrint(c,q,d,false,false);c.restore();
 c.fillStyle='#161719';c.font=`700 19px ${fontFamily.sans}`;c.textAlign='center';c.textBaseline='middle';c.fillText(label.toUpperCase(),x+w/2,y+h-40,w-24);
 c.fillStyle='#64666e';c.font=`600 14px ${fontFamily.sans}`;c.fillText('MOVA NO 3D OU EM “ONDE FICA”',x+w/2,y+h-18,w-24);
 c.restore();
}
function drawZoneBadge(c,lines,right){
 c.save();c.font=`700 22px ${fontFamily.sans}`;c.textAlign='center';c.textBaseline='middle';
 const w=Math.max(...lines.map(l=>c.measureText(l.toUpperCase()).width))+56,h=lines.length*34+24,cx=right===1000?500:Math.min(500,(right-w)/2+w/2-40),x=cx-w/2,y=1000-h-28;
 c.fillStyle='rgba(22,23,25,.82)';c.beginPath();c.roundRect(x,y,w,h,14);c.fill();c.fillStyle='#fff';
 lines.forEach((l,i)=>c.fillText(l.toUpperCase(),cx,y+12+17+i*34));
 c.restore();
}
// Desenha uma estampa em um contexto 1000×1000. Com placed=true aplica posição/rotação/escala como na prévia;
// senão, centrada e sem transformação (textura do 3D). `selected` marca a estampa ativa quando há mais de uma.
function drawPrint(c,p,d,placed,selected){
 c.save();
 if(placed){const pos=p.place&&p.place.zone==='front'?{x:p.place.p[0]/UNIT,y:(CHEST_Y-p.place.p[1])/UNIT}:{x:p.x||0,y:p.y||0};c.translate(500+pos.x*3.3,485+pos.y*3.3);c.rotate(p.rotation*Math.PI/180);c.scale(p.scale/100,p.scale/100);}else c.translate(500,500);
 const width=300,height=330;
 if(d.mode==='brief'){drawBriefPlaceholder(c,d,width,height);c.restore();return false;}
 if(selected){c.save();c.strokeStyle='rgba(23,55,188,.6)';c.lineWidth=2.5;c.setLineDash([12,9]);c.strokeRect(-width/2-8,-height/2-8,width+16,height+16);c.restore();}
 c.beginPath();c.rect(-width/2,-height/2,width,height);c.clip();
 const img=p.image?imgCache.get(p.image):null;
 const hasText=(p.text||'').trim().length>0;
 let textTop=-height/2,textHeight=height;
 if(img){const available=hasText?height*.61:height;const fit=Math.min(width/img.width,available/img.height);const w=img.width*fit,h=img.height*fit;c.drawImage(img,-w/2,-height/2+(available-h)/2,w,h);if(hasText){textTop=-height/2+available+10;textHeight=height-available-10;}}
 if(hasText){
  const lines=p.text.split('\n');let fontSize=Math.min(100,textHeight/(lines.length*1.03));
  c.font=`800 ${fontSize}px ${fontFamily[p.font]||fontFamily.condensed}`;
  const widest=Math.max(...lines.map(line=>c.measureText(line).width));if(widest>width-8)fontSize*=(width-8)/widest;
  c.font=`800 ${fontSize}px ${fontFamily[p.font]||fontFamily.condensed}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=p.placeholder?'rgba(100,102,110,.55)':p.ink;
  const spacing=fontSize*1.03,start=textTop+textHeight/2-(lines.length-1)*spacing/2;
  lines.forEach((line,i)=>c.fillText(line,0,start+i*spacing,width));
 }
 c.restore();return hasText;
}
window.duavessoStudio={getDesign,drawPrint:(c,p,d)=>drawPrint(c,p,d,false,false),ready:()=>readyDesign,updatePrint,selectPrint,MAX_PRINTS};
function drawBriefPlaceholder(ctx,d,width,height){
 const ink=d.color==='white'?'#1737bc':'#f7f8f9';
 ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.setLineDash([14,10]);ctx.strokeRect(-width/2,-height/2,width,height);ctx.setLineDash([]);
 for(const [x,y] of [[-width/2,-height/2],[width/2,-height/2],[-width/2,height/2],[width/2,height/2]]){ctx.fillStyle='#fff';ctx.fillRect(x-7,y-7,14,14);ctx.strokeRect(x-7,y-7,14,14);}
 ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.font=`800 48px ${fontFamily.condensed}`;ctx.fillText('SUA ESTAMPA',0,-32,width-20);ctx.fillText('SOB MEDIDA',0,18,width-20);
 ctx.font=`600 15px ${fontFamily.sans}`;ctx.fillText(d.brief?'A PARTIR DA SUA DESCRIÇÃO':'DESCREVA A IDEIA AO LADO',0,78,width-24);
}
const readyDesign=Promise.all([loadImage('assets/tee-white-1000.webp'),loadImage('assets/tee-black-1000.webp'),document.fonts.ready]).then(([white,black])=>{imageCache.white=white;imageCache.black=black;designReady=true;renderDesign();}).catch(()=>toast('Não foi possível carregar a base da camiseta. Atualize a página para tentar de novo.'));
$('#design-form').addEventListener('input',e=>{if(e.target.id==='design-brief')$('#brief-count').textContent=e.target.value.length;if(e.target.id==='design-ink')syncSwatches();if(e.target.id==='design-text')prints[activePrint].placeholder=false;if(e.target.id==='design-x'||e.target.id==='design-y')prints[activePrint].place=null;if(e.target.type!=='file')renderDesign();});
$('#design-form').addEventListener('change',e=>{if(e.target.type!=='file')renderDesign();});
$('#design-color').addEventListener('change',()=>{$('#design-garment').value='';});
function clearUpload(){const p=prints[activePrint];p.image=null;p.rev++;$('#design-upload').value='';$('#remove-upload').hidden=true;$('#upload-status').textContent='Use uma imagem sua ou que você tenha autorização para usar.';renderDesign();}
$('#remove-upload').addEventListener('click',clearUpload);
$('#design-upload').addEventListener('change',async e=>{
 const file=e.target.files[0];if(!file)return;
 const p=prints[activePrint],generation=++p.rev;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){$('#upload-status').textContent='Escolha PNG, JPG ou WebP de até 5 MB.';e.target.value='';return;}
 $('#upload-status').textContent='Preparando sua imagem…';
 try{const url=await readAsDataURL(file);const original=await loadImage(url);if(original.width*original.height>40000000)throw new Error('Imagem muito grande. Use uma versão com até 40 megapixels.');const temp=document.createElement('canvas');const ratio=Math.min(1,700/Math.max(original.width,original.height));temp.width=Math.round(original.width*ratio);temp.height=Math.round(original.height*ratio);temp.getContext('2d').drawImage(original,0,0,temp.width,temp.height);const data=temp.toDataURL('image/webp',.85),image=await loadImage(data);if(generation!==p.rev)return;imgCache.set(data,image);p.image=data;if(p.placeholder){p.placeholder=false;p.text='';}if(prints[activePrint]===p){$('#design-text').value=p.text;$('#remove-upload').hidden=false;$('#upload-status').textContent=`${file.name} · imagem pronta`;}renderDesign();}catch(error){if(generation===p.rev){$('#upload-status').textContent=error.message||'Não foi possível ler esse arquivo. Escolha outra imagem.';}}
 finally{e.target.value='';}
});
$('#reset-design').addEventListener('click',()=>{for(const [key,value] of Object.entries(designDefaults))$(`#design-${key}`).value=value;$('#brief-count').textContent='0';prints=[{...printDefaults}];activePrint=0;writePrintFields();setMode('create');toast('Estúdio pronto para uma nova ideia.');});
// Prévia limpa para download e sacola: carrega o 3D quando há estampa fora da frente (para compor costas/mangas).
async function exportPreview(d){
 if(d.mode!=='brief'&&d.prints.some(p=>p.place&&p.place.zone!=='front')&&!window.duavessoStudio.capturePreview&&window.duavessoStudio.ensure3D){toast('Preparando a prévia das costas e mangas…');try{await window.duavessoStudio.ensure3D();}catch{}}
 renderDesign({export:true});
 const out=document.createElement('canvas');out.width=out.height=1000;out.getContext('2d').drawImage(window.duavessoStudio.capturePreview?.(d)||canvas,0,0,1000,1000);
 renderDesign();return out;
}
$('#download-design').addEventListener('click',async()=>{await readyDesign;if(!designReady)return;const source=await exportPreview(getDesign());source.toBlob(blob=>{if(!blob){toast('Não foi possível gerar a prévia. Tente novamente.');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='duavesso-minha-camiseta.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');});
$('#design-form').addEventListener('submit',async e=>{
 e.preventDefault();await readyDesign;if(!designReady)return;
 const d=getDesign();
 if(d.mode==='brief'){if(d.brief.length<10){toast('Descreva sua ideia com pelo menos 10 caracteres para a equipe entender.');$('#design-brief').focus();return;}}
 else{
  const filled=d.prints.filter(isFilled),dropped=d.prints.map((p,i)=>isFilled(p)?null:`estampa ${i+1} (${zoneAt(p)})`).filter(Boolean);
  if(!filled.length){toast('Adicione um texto ou uma imagem à sua estampa.');$('#design-text').focus();return;}
  if(dropped.length)toast(`Sem texto ou imagem, ficou de fora: ${dropped.join(', ')}.`);
  d.prints=filled;
 }
 const source=await exportPreview(d),thumb=document.createElement('canvas');thumb.width=500;thumb.height=500;thumb.getContext('2d').drawImage(source,0,0,500,500);
 const design=d.mode==='brief'?{mode:'brief',color:d.color,garment:d.garment,size:d.size,brief:d.brief}:{mode:'create',color:d.color,garment:d.garment,size:d.size,prints:d.prints.map(({rev,placeholder,...p})=>p)};
 const item={id:'custom',key:`custom-${crypto.randomUUID()}`,name:CUSTOM[d.mode].name,category:'custom',base:d.color,color:garmentLabel(design),size:d.size,price:CUSTOM[d.mode].price,preview:thumb.toDataURL('image/jpeg',.85),design};
 try{cart=addItem(cart,item);saveCart();showCart();}catch(error){toast(error.message);}
});

// Lojas das marcas -------------------------------------------------------------------------------
// Visual aprovado: topo na cor da marca (cores livres, legibilidade garantida por brand-theme.js), destaque
// grande com selo e contagem regressiva, peças e a faixa da duavesso. Os dados vêm do banco; sem banco,
// da lista de reserva. O mesmo desenho alimenta a prévia ao vivo da aba "Minha Marca".
const brandImg=path=>esc(brandAssetURL(path));
function brandLogoHTML(b){
 if(b.logo)return `<img src="${brandImg(b.logo)}" alt="" width="112" height="112">`;
 if(b.static?.logo)return `<span class="b2-logo-text">${b.static.logo}</span>`;
 return `<span class="b2-logo-text">${esc(b.name.slice(0,14))}</span>`;
}
function countdownText(until){
 const ms=new Date(until)-Date.now();if(!(ms>0))return '';
 const d=Math.floor(ms/864e5),h=Math.floor(ms%864e5/36e5),m=Math.floor(ms%36e5/6e4);
 return d?`acaba em ${d}d ${h}h`:h?`acaba em ${h}h ${m}min`:`acaba em ${Math.max(1,m)}min`;
}
// Perfil do Instagram: a marca cola o link, o @usuario ou só o nome; guardamos só o nome
// (o banco aceita só ele), sem os códigos de rastreio que o Instagram põe no fim do link
function instagramHandle(value){
 const v=String(value||'').trim(),m=v.match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:instagram\.com|instagr\.am)\/(?:_u\/)?([^/?#\s]+)/i);
 if(m&&['p','reel','reels','tv','stories','explore'].includes(m[1].toLowerCase()))return v;
 return (m?m[1]:v).replace(/^@/,'');
}
// Site: aceita sem o https:// e completa (o banco exige https)
function brandSiteURL(value){const v=String(value||'').trim();return !v?'':/^https?:\/\//i.test(v)?v.replace(/^http:/i,'https:'):`https://${v}`;}
const IG_ICON='<svg class="b2-ig" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle class="b2-ig-dot" cx="17.5" cy="6.5" r="1.2"/></svg>';
function brandLinksHTML(b){
 const l=[];
 if(b.links?.instagram)l.push(`<a href="https://instagram.com/${encodeURIComponent(b.links.instagram)}" target="_blank" rel="noopener" aria-label="Instagram @${esc(b.links.instagram)}">${IG_ICON}@${esc(b.links.instagram)}</a>`);
 const site=b.links?.site||b.external;
 if(site)l.push(`<a href="${esc(site)}" target="_blank" rel="noopener">${esc(site.replace(/^https:\/\//,'').replace(/\/$/,''))} <span aria-hidden="true">↗</span></a>`);
 return l.length?`<div class="b2-links">${l.join('')}</div>`:'';
}
function brandHeaderHTML(b){
 return `<header class="b2-head"><div class="b2-cover">${b.cover?`<img src="${brandImg(b.cover)}" alt="" width="1800" height="600" fetchpriority="high">`:''}</div>
<div class="b2-id"><span class="b2-logo">${brandLogoHTML(b)}</span><div class="b2-titles"><h1 class="b2-name">${esc(b.name)}</h1><span class="b2-seal">✓ marca duavesso</span></div></div>
${b.tagline?`<p class="b2-tag">${esc(b.tagline)}</p>`:''}${b.bio?`<p class="b2-bio">${esc(b.bio)}</p>`:''}${brandLinksHTML(b)}${b.static?.exclusive?`<a class="b2-site" href="${esc(b.static.exclusive)}"${/^https:\/\//.test(b.static.exclusive)?' target="_blank" rel="noopener"':''}>Entrar no site da ${esc(b.name)} <span aria-hidden="true">↗</span></a>`:''}</header>`;
}
function brandFeaturedHTML(b){
 const f=b.featured,p=f&&PRODUCTS.find(x=>x.id===f.id);if(!p)return '';
 const ph=photosOf(p),cd=f.until?countdownText(f.until):'',badge=f.badge||'Lançamento';
 return `<button type="button" class="b2-feat" data-product="${p.id}"><span class="b2-feat-img">${ph?photoPicture(ph[0],esc(p.name),'(max-width:700px) 92vw, 46vw'):teePicture(p.base,esc(p.name),'46vw')}<span class="b2-badge">${esc(badge)}</span>${cd?`<span class="b2-count" data-until="${esc(f.until)}">${cd}</span>`:''}</span><span class="b2-feat-info"><span class="b2-feat-kicker">${esc(b.name)} · em destaque</span><span class="b2-feat-name">${esc(p.name)}</span><span class="b2-feat-price">${priceHTML(p)}<small>ou ${INSTALLMENTS}x de ${money(installment(p.price))} sem juros</small></span><span class="b2-cta">Ver a peça <span aria-hidden="true">→</span></span></span></button>`;
}
function brandCollection(b){
 const own=PRODUCTS.filter(p=>p.brand===b.slug),s=b.static;
 if(own.length){
  return `<section class="brand-drops brand-collection" aria-labelledby="brand-col-title"><div class="section-heading"><div><p class="eyebrow">${esc(b.name.toUpperCase())} · ${s?.collectionEyebrow||'CAMISETAS OVERSIZED · ALGODÃO PESADO'}</p><h2 id="brand-col-title">${esc(s?.collection||'Coleção')}</h2></div><span class="collection-count">${own.length} ${own.length===1?'peça':'peças'}</span></div><div class="product-grid">${own.map(p=>productCardHTML(p,{brand:false})).join('')}</div></section>`;
 }
 if(s?.products){
  const cards=s.products.map(p=>`<a class="brand-prod"${p.href?` href="${p.href}"`:s.site?` href="${s.site}"`:''} target="_blank" rel="noopener">${p.img?`<div class="brand-prod-img"><picture><source type="image/webp" srcset="assets/${p.img}.webp"><img src="assets/${p.img}.jpg" alt="${esc(p.name)}" width="800" height="800" loading="lazy"></picture></div>`:`<div class="brand-prod-tile"><span>${esc(p.name)}</span></div>`}<div class="brand-prod-meta"><span class="brand-prod-name">${esc(p.name)}</span>${p.type?`<span class="brand-prod-type">${p.type}</span>`:''}${p.price?`<span class="brand-prod-price">${p.price}</span>`:''}</div></a>`).join('');
  return `<div class="brand-drops"><div class="section-heading"><h2>${s.collection}</h2>${s.collectionNote?`<span class="brand-kicker">${s.collectionNote}</span>`:''}</div><div class="brand-prods">${cards}</div>${s.site?`<a class="button button-blue brand-fullcol" href="${s.site}" target="_blank" rel="noopener">Ver a coleção completa em ${s.site.replace('https://','')} <span>↗</span></a>`:''}</div>`;
 }
 if(s?.drops)return `<div class="brand-drops"><div class="section-heading"><h2>Primeiros drops</h2><span class="brand-kicker">em produção</span></div><div class="brand-grid">${s.drops.map(d=>`<div class="brand-drop"><span class="brand-drop-art">${d[0]}</span><span class="brand-drop-name">${d[1]}</span><span class="brand-drop-soon">EM BREVE</span></div>`).join('')}</div></div>`;
 return `<div class="brand-drops b2-soon"><h2>As primeiras peças estão chegando.</h2><p>Deixe seu e-mail e a gente avisa quando a ${esc(b.name)} lançar.</p></div>`;
}
function brandNotifyHTML(b){
 if(PRODUCTS.some(p=>p.brand===b.slug)||b.static?.products)return '';
 return `<form class="brand-notify"><label>Avise-me quando a ${esc(b.name)} lançar.</label><div class="brand-notify-row"><input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true"><input type="email" name="email" placeholder="seu@email.com" required maxlength="120" autocomplete="off"><button type="submit" class="button button-blue">Quero</button></div></form>`;
}
// Fechamento: quem assina a produção e as mesmas garantias da página inicial
const brandDNA=()=>{const min=freeShippingMin();return `<section class="b2-dna" aria-label="Produzida e entregue pela duavesso"><div class="b2-dna-sign"><img src="assets/logo-duavesso.png" alt="duavesso" width="800" height="138" loading="lazy"><p><strong>Produzida e entregue pela duavesso.</strong> A marca cria; a duavesso produz, embala e entrega.</p></div><ul class="b2-trust"><li><strong>100% algodão</strong><span>penteado, de 180 a 220 g/m²</span></li><li><strong>Troca fácil</strong><span>30 dias para trocar ou devolver</span></li><li><strong>${min===null?'Entrega':'Frete grátis'}</strong><span>${min===null?'para todo o Brasil':`em pedidos a partir de ${money(min)}`}</span></li><li><strong>Pix ou cartão</strong><span>em até ${INSTALLMENTS}x sem juros</span></li></ul></section>`;};
// "Sobre a marca": o texto longo do dono, em parágrafos, com foto vertical opcional ao lado
function brandAboutHTML(b){
 const paras=(b.about||'').split(/\n+/).map(t=>t.trim()).filter(Boolean);if(!paras.length)return '';
 return `<section class="b2-about${b.aboutPhoto?' has-photo':''}" aria-labelledby="b2-about-title"><div class="b2-about-text"><p class="eyebrow">SOBRE A MARCA</p><h2 id="b2-about-title">${esc(b.name)}</h2>${paras.map(t=>`<p>${esc(t)}</p>`).join('')}</div>${b.aboutPhoto?`<div class="b2-about-photo"><img src="${brandImg(b.aboutPhoto)}" alt="" width="1200" height="1500" loading="lazy"></div>`:''}</section>`;
}
// Convite para quem quer ter a própria marca na duavesso (só na página geral de marcas; a loja de cada marca é do dono)
const brandJoinHTML=()=>`<section class="b2-join" aria-labelledby="b2-join-title"><div><p class="eyebrow">TEM UMA MARCA?</p><h2 id="b2-join-title">Sua marca também pode morar aqui.</h2><p>Você cria as estampas e a identidade; a duavesso produz sob demanda, embala e entrega. Loja própria com as suas cores, sem estoque e com plano grátis para começar.</p></div><button type="button" class="button" data-join>Quero minha marca na duavesso <span aria-hidden="true">→</span></button></section>`;
// Formulário do convite: o pedido vai para a fila do painel da duavesso (migração 0010)
function openJoinForm(){
 const u=getUser(),d=document.createElement('dialog');d.className='join-dialog';d.setAttribute('aria-labelledby','join-title');
 d.innerHTML=`<div class="dialog-heading"><h2 id="join-title">Quero minha marca na duavesso</h2><button type="button" class="icon-button" data-close aria-label="Fechar">×</button></div>
<form class="join-form"><p class="helper">Conte um pouco da sua marca. A equipe da duavesso lê cada pedido e responde no seu e-mail.</p>
<div class="field-row"><label>Seu nome<input name="name" required minlength="2" maxlength="80" autocomplete="name" value="${esc(u?.name||'')}"></label><label>E-mail<input type="email" name="email" required maxlength="120" autocomplete="email" value="${esc(u?.email||'')}"></label></div>
<div class="field-row"><label>Nome da marca<input name="brand" required minlength="2" maxlength="60"></label><label>Instagram da marca (opcional)<input name="instagram" maxlength="300" placeholder="Link do perfil ou @usuario" autocomplete="off"></label></div>
<label>Sobre a marca<textarea name="about" required minlength="10" maxlength="800" rows="4" placeholder="O que vocês criam, para quem, e o que já existe (estampas prontas, seguidores, loja)."></textarea></label>
<input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
<button type="submit" class="button button-blue">Enviar pedido</button></form>`;
 document.body.append(d);d.showModal();
 const close=()=>d.remove(),form=$('.join-form',d),field=n=>form.elements.namedItem(n),val=n=>field(n).value.trim();
 d.addEventListener('click',e=>{if(e.target.closest('[data-close]'))close();});
 d.addEventListener('cancel',e=>{e.preventDefault();close();});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!form.reportValidity())return;
  if(val('website')){close();return;}
  if(val('about').length<10){toast('Conte um pouco mais sobre a marca (pelo menos 10 caracteres).');field('about').focus();return;}
  const ig=instagramHandle(val('instagram'));
  if(ig&&!/^[A-Za-z0-9._]{1,30}$/.test(ig)){toast('Instagram: cole o link do perfil (instagram.com/suamarca) ou o @usuario.');field('instagram').focus();return;}
  const btn=$('button[type=submit]',form);btn.disabled=true;btn.textContent='Enviando…';
  try{
   if(online())await applyBrand({name:val('name'),email:val('email'),brand:val('brand'),instagram:ig,about:val('about')});
   form.outerHTML=`<div class="join-done" role="status"><h3>Pedido recebido!</h3><p>${online()?'A equipe da duavesso vai ler e responder no seu e-mail.':'Demonstração: nada foi enviado.'}</p><button type="button" class="button button-blue" data-close>Fechar</button></div>`;
  }catch(error){toast(error.message);btn.disabled=false;btn.textContent='Enviar pedido';}
 });
 field(u?'brand':'name').focus();
}
function brandArticleHTML(b,{preview=false}={}){
 return `<article class="b2${preview?' b2-preview':''}" data-brand="${esc(b.slug)}"${b.static?.theme?` data-theme="${b.static.theme}"`:''} style="${themeCSS(b.theme)}">${brandHeaderHTML(b)}${brandFeaturedHTML(b)}<div class="b2-body">${brandCollection(b)}${preview?'':brandNotifyHTML(b)}${brandAboutHTML(b)}</div>${brandDNA()}</article>`;
}
// Marcas do banco: carregadas uma vez, quando a pessoa entra em /marcas (a página inicial não chama o banco)
// brandsVersion sobe a cada lista nova: a página só se redesenha se a lista mudou desde o último desenho.
let brandsLoaded=null,brandsVersion=0;
function loadBrandsFromDB(){
 if(!online())return Promise.resolve();
 brandsLoaded??=fetchBrands().then(rows=>{if(Array.isArray(rows)&&rows.length){setBrandList(rows);brandsVersion++;}});
 return brandsLoaded;
}
// Cartão grande de marca (imagem + identidade): página inicial e página Marcas
function brandBigCardHTML(b){
 const img=b.cover?brandAssetURL(b.cover):b.static?.cardImage||'',n=PRODUCTS.filter(p=>p.brand===b.slug).length;
 const ext=/^https:\/\//.test(b.static?.exclusive||'');
 return `<a class="brand-card b2-card mh-card" href="${esc(b.static?.exclusive||`marcas/${b.slug}`)}"${ext?' target="_blank" rel="noopener"':''}${b.static?.theme?` data-theme="${b.static.theme}"`:''} style="${themeCSS(b.theme)}"><span class="mh-visual">${img?`<img src="${esc(img)}" alt="" loading="lazy" decoding="async">`:`<span class="mh-visual-logo">${brandLogoHTML(b)}</span>`}</span><span class="mh-info"><span class="mh-tags">${b.edition?`<span>${esc(editionName(b.edition))}</span>`:''}${b.static?.exclusive?`<span class="mh-site">${ext?'Site próprio':'Site exclusivo'}</span>`:''}${n?`<span>${n} ${n===1?'camisa':'camisas'}</span>`:''}</span><span class="b2-card-logo">${brandLogoHTML(b)}</span><span class="b2-card-name">${esc(b.name)}</span><span class="brand-kicker">${esc(b.tagline)}</span><p>${esc(b.bio)}</p><span class="mh-cta">${ext?`Ir para ${esc(b.static.exclusive.replace(/^https:\/\//,'').replace(/\/$/,''))}`:b.static?.exclusive?'Entrar no site':'Ver a loja'} <span aria-hidden="true">${ext?'↗':'→'}</span></span></span></a>`;
}
// Página Marcas: o marketplace. Cada marca num cartão grande (imagem + identidade); as edições logo abaixo do título.
function marcasHubHTML(){
 const brands=brandList();
 const eds=EDITIONS.map(e=>({...e,brands:brands.filter(b=>b.edition===e.slug)}));
 return `<div class="editor-heading"><a href="#inicio" class="text-link">← Voltar</a><span class="eyebrow">MARCAS · MARKETPLACE DUAVESSO</span></div>
<header class="mh-hero"><div class="marcas-intro"><h1>As marcas da duavesso.</h1><p>Cada marca tem estampas, identidade e loja próprias. A duavesso produz sob demanda, embala e entrega para o Brasil inteiro.</p></div>
<ul class="mh-eds" aria-label="Edições">${eds.map(e=>`<li class="${e.brands.length?'':'is-soon'}"><b>${esc(e.name)}</b><span>${e.brands.length?e.brands.map(b=>esc(b.name)).join(', '):'Em breve'}</span></li>`).join('')}</ul></header>
<div class="mh-list">${brands.map(brandBigCardHTML).join('')}</div>${brandJoinHTML()}`;
}
let countdownTimer=0;
function renderMarcas(slug){
 const view=$('#marcas-view');clearInterval(countdownTimer);
 if(!slug){
  view.innerHTML=marcasHubHTML();
  const seen=brandsVersion;loadBrandsFromDB().then(()=>{if(brandsVersion!==seen&&shownView==='marcas'&&!shownBrand)renderMarcas(null);});
  return;
 }
 const b=findBrand(slug);
 if(!b){
  view.innerHTML='<p class="helper b2-loading">Carregando a loja…</p>';
  fetchBrand(slug).then(row=>{
   if(shownView!=='marcas'||shownBrand!==slug)return;
   if(row&&row.status==='active'){upsertBrandRow(row);renderMarcas(slug);setMeta({view:'marcas',brand:slug});return;}
   toast('Essa marca não está mais na duavesso. Veja a coleção.');history.replaceState(null,'','/marcas');shownBrand=null;renderMarcas(null);setMeta({view:'marcas',brand:null});
  });
  return;
 }
 view.innerHTML=`<div class="editor-heading"><a href="marcas" class="text-link">← Todas as marcas</a><span class="eyebrow">MARCAS · ${esc(b.name)}</span></div>${brandArticleHTML(b)}`;
 wirePoseHovers();
 if($('.b2-count',view))countdownTimer=setInterval(()=>{$$('.b2-count[data-until]',view).forEach(c=>{c.textContent=countdownText(c.dataset.until)||'encerrado';});},60000);
 const seen=brandsVersion;loadBrandsFromDB().then(()=>{if(brandsVersion!==seen&&shownView==='marcas'&&shownBrand===slug)renderMarcas(slug);});
}
// Minha Marca (/minha-marca) e Painel da duavesso (/painel) -----------------------------------------
// O editor serve ao dono da marca e à dona do site (que edita qualquer marca a partir do painel).
// Tudo o que é gravado passa pelas regras do banco (migração 0009): o dono só muda o conteúdo da
// própria marca; situação, plano e donos só mudam pelo painel.
const LIMITS={name:60,tagline:80,bio:160,about:1500,badge:24};
let colorPicker=null;
const picker=()=>colorPicker??=createColorPicker();
// Medidas das imagens da marca. A capa aparece inteira (3:1) em qualquer tela; o logo, num círculo.
const BRAND_IMG={logo:{width:512,height:512},cover:{width:1800,height:600},about:{width:1200,height:1500}};
// Lê a imagem escolhida como data: (igual ao estúdio): a CSP do site não libera imagens blob:
async function readBrandImage(file){
 if(!/^image\/(png|jpeg|webp)$/.test(file.type))throw new Error('Envie PNG, JPG ou WebP.');
 if(file.size>10*1024*1024)throw new Error('A imagem passa de 10 MB.');
 const src=await readAsDataURL(file);
 const img=await loadImage(src).catch(()=>{throw new Error('Não foi possível ler a imagem. Tente outro arquivo PNG, JPG ou WebP.');});
 return {img,src};
}
// Recorta o pedaço escolhido e converte para WebP no navegador (remove metadados)
function cropToBlob(img,{sx,sy,sw,sh},{width,height}){
 const c=document.createElement('canvas');c.width=width;c.height=height;
 c.getContext('2d').drawImage(img,sx,sy,sw,sh,0,0,width,height);
 return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('Não foi possível preparar a imagem.')),'image/webp',.9));
}
// Enquadramento: a pessoa arrasta a imagem e ajusta o zoom para escolher o pedaço que aparece.
// Na capa, mostra ao vivo como fica no computador e no celular, com o logo por cima do canto.
// Devolve o recorte em pixels da imagem original, ou null se a pessoa cancelar.
function cropBrandImage(img,src,kind){
 const spec=BRAND_IMG[kind],ratio=spec.width/spec.height,iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;
 const sw0=Math.min(iw,ih*ratio),sh0=sw0/ratio,clamp=(v,a,b)=>Math.min(Math.max(v,a),b);
 let z=1,cx=iw/2,cy=ih/2;
 const box=cls=>`<div class="${cls}"><img src="${src}" alt="" draggable="false">${kind==='cover'&&cls.startsWith('crop-prev')?'<span class="crop-logo" aria-hidden="true"></span>':''}</div>`;
 const d=document.createElement('dialog');d.className='crop-dialog';d.setAttribute('aria-labelledby','crop-title');
 d.innerHTML=`<div class="dialog-heading"><h2 id="crop-title">${{logo:'Ajuste o logo',cover:'Ajuste a faixa de capa',about:'Ajuste a foto do Sobre'}[kind]}</h2></div>
<div class="crop-body"><p class="helper crop-tip">Arraste a imagem para escolher o que aparece. Use o zoom para aproximar.${{cover:' A faixa é igual em todas as telas; no celular o logo cobre mais o canto de baixo à esquerda.',logo:' O logo aparece dentro do círculo.',about:' A foto aparece ao lado do texto Sobre a marca.'}[kind]}</p>
${box(`crop-stage${{logo:' crop-round',about:' crop-portrait'}[kind]||''}`).replace('<div class="crop-stage','<div tabindex="0" role="group" aria-label="Enquadramento: arraste, ou use as setas para mover e + ou - para o zoom" class="crop-stage')}
<label class="crop-zoom"><span>Zoom</span><input type="range" min="1" max="4" step="0.01" value="1" aria-label="Zoom"></label>
${kind==='cover'?`<div class="crop-previews"><figure><figcaption>Computador</figcaption>${box('crop-prev crop-prev-desk')}</figure><figure><figcaption>Celular</figcaption>${box('crop-prev crop-prev-phone')}</figure></div>`:''}
<p class="helper crop-note" aria-live="polite"></p>
<div class="crop-actions"><button type="button" class="button button-outline" data-crop="cancel">Cancelar</button><button type="button" class="button button-blue" data-crop="ok">Usar esta imagem</button></div></div>`;
 document.body.append(d);d.showModal();
 const stage=$('.crop-stage',d),zoom=$('.crop-zoom input',d),note=$('.crop-note',d);
 const crop=()=>{const sw=sw0/z,sh=sh0/z;cx=clamp(cx,sw/2,iw-sw/2);cy=clamp(cy,sh/2,ih-sh/2);return {sx:cx-sw/2,sy:cy-sh/2,sw,sh};};
 // Posição em % da caixa: vale para o palco e para as prévias, de qualquer tamanho
 const pct=n=>`${Math.round(n*1e5)/1e3}%`;
 const render=()=>{const r=crop();
  for(const im of $$('.crop-stage img,.crop-prev img',d))Object.assign(im.style,{width:pct(iw/r.sw),height:pct(ih/r.sh),left:pct(-r.sx/r.sw),top:pct(-r.sy/r.sh)});
  zoom.value=String(z);
  note.textContent=r.sw<spec.width*.95?`O pedaço escolhido tem ${Math.round(r.sw)} × ${Math.round(r.sh)} px, menor que ${spec.width} × ${spec.height}: pode ficar borrado em telas grandes. Diminua o zoom ou envie uma imagem maior.`:'';};
 const move=(dx,dy)=>{const r=crop();cx+=dx*r.sw;cy+=dy*r.sh;render();};
 const setZoom=v=>{z=clamp(v,1,4);render();};
 let drag=null;
 stage.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};stage.setPointerCapture?.(e.pointerId);stage.classList.add('dragging');});
 stage.addEventListener('pointermove',e=>{if(!drag)return;const w=stage.clientWidth||1,h=stage.clientHeight||1;move(-(e.clientX-drag.x)/w,-(e.clientY-drag.y)/h);drag={x:e.clientX,y:e.clientY};});
 const stop=()=>{drag=null;stage.classList.remove('dragging');};
 stage.addEventListener('pointerup',stop);stage.addEventListener('pointercancel',stop);
 stage.addEventListener('wheel',e=>{e.preventDefault();setZoom(z*(1-e.deltaY*.0015));},{passive:false});
 stage.addEventListener('keydown',e=>{
  const step={ArrowLeft:[.04,0],ArrowRight:[-.04,0],ArrowUp:[0,.04],ArrowDown:[0,-.04]}[e.key];
  if(step){e.preventDefault();move(...step);}else if(e.key==='+'||e.key==='='){e.preventDefault();setZoom(z+.1);}else if(e.key==='-'){e.preventDefault();setZoom(z-.1);}
 });
 zoom.addEventListener('input',()=>setZoom(Number(zoom.value)));
 render();stage.focus();
 return new Promise(resolve=>{
  const finish=ok=>{const r=crop();d.remove();resolve(ok?r:null);};
  d.addEventListener('click',e=>{const act=e.target.closest('[data-crop]')?.dataset.crop;if(act)finish(act==='ok');});
  d.addEventListener('cancel',e=>{e.preventDefault();finish(false);});
 });
}
// Até 4 cores marcantes do logo, para sugerir como fundo ou destaque
function paletteFromImage(src){
 return new Promise(resolve=>{
  const img=new Image();img.crossOrigin='anonymous';
  img.onload=()=>{try{
   const c=document.createElement('canvas');c.width=c.height=48;const ctx=c.getContext('2d');ctx.drawImage(img,0,0,48,48);
   const d=ctx.getImageData(0,0,48,48).data,bins=new Map();
   for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;const k=(d[i]>>4)<<8|(d[i+1]>>4)<<4|(d[i+2]>>4);bins.set(k,(bins.get(k)||0)+1);}
   const top=[...bins].sort((a,b)=>b[1]-a[1]).map(([k])=>'#'+[(k>>8)&15,(k>>4)&15,k&15].map(v=>(v*17).toString(16).padStart(2,'0')).join(''));
   const out=[];for(const c of top){if(out.every(o=>Math.abs(parseInt(o.slice(1,3),16)-parseInt(c.slice(1,3),16))+Math.abs(parseInt(o.slice(3,5),16)-parseInt(c.slice(3,5),16))+Math.abs(parseInt(o.slice(5,7),16)-parseInt(c.slice(5,7),16))>90))out.push(c);if(out.length===4)break;}
   resolve(out);
  }catch{resolve([]);}};
  img.onerror=()=>resolve([]);img.src=src;
 });
}
const toLocalInput=iso=>{if(!iso)return '';const d=new Date(iso);if(isNaN(d))return '';const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;};
// Pedidos de marca no painel: novos primeiro, com os contatos e as ações
const APP_STATUS={new:['Novo','paid'],contacted:['Respondido','off'],approved:['Aprovado','ok'],declined:['Recusado','off']};
function adminAppsHTML(apps){
 if(!apps.length)return '';
 const fresh=apps.filter(a=>a.status==='new').length;
 return `<section class="ad-apps" aria-labelledby="ad-apps-title"><h2 id="ad-apps-title">Pedidos de marca${fresh?` <small>${fresh} ${fresh===1?'novo':'novos'}</small>`:''}</h2>${apps.map(a=>{const [label,cls]=APP_STATUS[a.status]||APP_STATUS.new;return `<article class="ad-app${a.status==='new'?' is-new':''}" data-app="${a.id}"><div class="ad-app-main"><b>${esc(a.brand_name)}</b><small>${esc(a.name)} · <a href="mailto:${esc(a.email)}">${esc(a.email)}</a>${a.instagram?` · <a href="https://instagram.com/${encodeURIComponent(a.instagram)}" target="_blank" rel="noopener">@${esc(a.instagram)}</a>`:''} · ${new Date(a.created_at).toLocaleDateString('pt-BR')}</small><p>${esc(a.about)}</p></div><div class="ad-app-acts"><span class="pill ${cls}">${label}</span>${a.status==='approved'?'':`<button type="button" class="button me-ghost" data-app-act="create">Criar marca</button>`}${a.status==='new'?`<button type="button" class="button me-ghost" data-app-act="contacted">Respondido</button><button type="button" class="button me-ghost ad-danger" data-app-act="declined">Recusar</button>`:''}</div></article>`;}).join('')}</section>`;
}
const STATUS_PILL=b=>`<span class="pill ${b.status==='active'?'ok':'off'}">${b.status==='active'?'Publicada':'Suspensa'}</span> <span class="pill ${b.plan==='paid'?'paid':'off'}">${b.plan==='paid'?'Plano pago':'Plano grátis'}</span>`;
function colorRowHTML(key,label,hex){return `<div class="me-color" data-key="${key}"><span class="me-clab">${label}</span><button type="button" class="me-swatch" style="--sw:${hex}" aria-label="Escolher a cor: ${label}" aria-expanded="false"></button><input class="me-hex" value="${hex.toUpperCase()}" maxlength="7" spellcheck="false" aria-label="Código da cor: ${label}"><button type="button" class="me-drop" title="Conta-gotas: pegar uma cor da tela" aria-label="Conta-gotas">${eyedropperIcon}</button></div>`;}

function renderBrandEditor(container,row,{admin=false,canDelete=false,isAdminUser=false}={}){
 const draft={...row,theme:normalizeTheme(row.theme),links:{...(row.links||{})}};
 const own=PRODUCTS.filter(p=>p.brand===row.slug);
 container.innerHTML=`<div class="me-head"><div><p class="eyebrow">${admin?'PAINEL · EDITANDO A MARCA':'MINHA MARCA'}</p><h1 class="me-title">${esc(row.name)}</h1><p class="me-sub">duavesso.co/marcas/${esc(row.slug)} · ${STATUS_PILL(row)}</p></div><div class="me-actions"><a class="button me-ghost" href="/marcas/${esc(row.slug)}" target="_blank" rel="noopener">Ver a loja <span aria-hidden="true">↗</span></a><button type="button" class="button button-blue" id="me-save">Publicar alterações</button></div></div>
<div class="me-grid"><form class="me-form" id="me-form" novalidate>
 <section class="me-card"><h2>Identidade</h2><p class="me-hint">O que aparece no topo da sua loja.</p>
  <div class="field-row"><label>Nome da marca<input name="name" maxlength="${LIMITS.name}" required value="${esc(draft.name)}"></label><label>Frase curta<input name="tagline" maxlength="${LIMITS.tagline}" value="${esc(draft.tagline||'')}" placeholder="ex.: rugby lifestyle"></label></div>
  <label>Bio <small class="me-count" data-for="bio"></small><textarea name="bio" maxlength="${LIMITS.bio}" rows="3" placeholder="Em uma ou duas frases, o que é a sua marca.">${esc(draft.bio||'')}</textarea></label>
  <div class="me-uploads">
   <div class="me-up"><span class="me-up-prev me-up-logo" id="me-logo-prev"></span><div><b>Logo</b><small>Quadrado, 512 × 512 px ou maior · PNG, JPG ou WebP</small><small>Aparece num círculo. Ao enviar, você ajusta o enquadramento.</small><div class="me-up-actions"><label class="text-button">Enviar<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-up="logo"></label><button type="button" class="text-button" data-rm="logo_path">Remover</button></div></div></div>
   <div class="me-up"><span class="me-up-prev me-up-cover" id="me-cover-prev"></span><div><b>Faixa de capa</b><small>1800 × 600 px (3 por 1) · PNG, JPG ou WebP</small><small>Aparece inteira em qualquer tela. Ao enviar, você arrasta a imagem e vê como fica no computador e no celular.</small><div class="me-up-actions"><label class="text-button">Enviar<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-up="cover"></label><button type="button" class="text-button" data-rm="cover_path">Remover</button></div></div></div>
  </div>
  <p class="helper me-up-status" id="me-up-status" aria-live="polite"></p>
  <div class="field-row"><label>Instagram<input name="instagram" maxlength="300" value="${draft.links.instagram?'@'+esc(draft.links.instagram):''}" placeholder="Cole o link do perfil ou @usuario" autocomplete="off"></label><label>Site (opcional)<input name="site" maxlength="130" value="${esc(draft.links.site||'')}" placeholder="suamarca.com.br" inputmode="url" autocomplete="off"></label></div>
 </section>
 <section class="me-card"><h2>Sobre a marca</h2><p class="me-hint">A história da marca, numa seção própria da loja, depois das peças. Separe os parágrafos com uma linha.</p>
  <label>Texto <small class="me-count" data-for="about"></small><textarea name="about" maxlength="${LIMITS.about}" rows="6" placeholder="Como a marca começou, o que inspira as estampas, para quem ela é.">${esc(draft.about||'')}</textarea></label>
  <div class="me-up"><span class="me-up-prev me-up-about" id="me-about-prev"></span><div><b>Foto (opcional)</b><small>Vertical, 1200 × 1500 px (4 por 5) · PNG, JPG ou WebP</small><small>Aparece ao lado do texto. Ao enviar, você ajusta o enquadramento.</small><div class="me-up-actions"><label class="text-button">Enviar<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-up="about"></label><button type="button" class="text-button" data-rm="about_path">Remover</button></div></div></div>
  <p class="helper me-up-status" aria-live="polite"></p>
 </section>
 <section class="me-card"><h2>Cores</h2><p class="me-hint">Qualquer cor, sólida ou em degradê. Clique no quadradinho para abrir a roda de cores, use o conta-gotas ou digite o código.</p>
  <div class="me-sug" id="me-sug" hidden><small>Sugestões do seu logo</small></div>
  <div class="me-seg" role="radiogroup" aria-label="Tipo de fundo"><button type="button" data-mode="solid" role="radio">Sólido</button><button type="button" data-mode="gradient" role="radio">Degradê</button></div>
  ${colorRowHTML('c1','Fundo',draft.theme.c1)}
  <div class="me-grad">${colorRowHTML('c2','Fundo 2',draft.theme.c2)}<div class="me-color me-angle"><span class="me-clab">Ângulo</span><input type="range" min="0" max="360" step="5" value="${draft.theme.angle}" id="me-angle" aria-label="Ângulo do degradê"><output id="me-angle-v">${draft.theme.angle}°</output></div></div>
  ${colorRowHTML('accent','Destaque',draft.theme.accent)}
  <p class="me-hint">O texto fica preto ou branco sozinho, o que for mais legível sobre o seu fundo.</p>
  <p class="me-flag" id="me-flag" hidden></p>
  <p class="me-lock">Fixos em todas as marcas (DNA duavesso): barra do topo, fontes, ficha do produto, sacola, checkout e a faixa "produzida e entregue pela duavesso".</p>
 </section>
 <section class="me-card"><h2>Destaque da página</h2><p class="me-hint">A peça grande do topo, com selo e contagem regressiva opcional.</p>
  ${own.length?`<div class="field-row"><label>Peça em destaque<select name="featured_product_id"><option value="">Nenhuma</option>${own.map(p=>`<option value="${p.id}"${p.id===draft.featured_product_id?' selected':''}>${esc(p.name)}</option>`).join('')}</select></label><label>Selo<input name="featured_badge" maxlength="${LIMITS.badge}" value="${esc(draft.featured_badge||'')}" placeholder="Lançamento"></label></div>
  <label>Contagem regressiva até (opcional)<input type="datetime-local" name="featured_until" value="${toLocalInput(draft.featured_until)}"></label>`:'<p class="me-empty">Quando a sua marca tiver peças aprovadas, você escolhe aqui a peça em destaque.</p>'}
 </section>
 ${canDelete?`<section class="me-card me-danger"><h2>Excluir esta loja</h2><p class="me-hint">Apaga para sempre a página, as cores, as imagens e os donos da ${esc(row.name)}. Não dá para desfazer.${own.length?` Enquanto a marca tiver peças à venda, a duavesso precisa tirar as peças do catálogo antes.`:''}</p><div><button type="button" class="button me-ghost ad-danger" id="me-delete">Excluir loja</button></div></section>`:''}
</form>
<aside class="me-preview"><span class="me-prev-label">Prévia ao vivo</span><div class="me-phone"><div class="me-screen" id="me-screen"></div></div><small>Muda enquanto você edita.</small></aside></div>`;
 const form=$('#me-form',container),el=n=>form.elements.namedItem(n),flag=$('#me-flag',container);
 const preview=()=>{
  $('#me-screen',container).innerHTML=brandArticleHTML(brandFromRow({...draft,status:'active'}),{preview:true});
  const s=themeStyle(draft.theme);flag.hidden=!s.notes.length;flag.textContent=s.notes.join(' ');
  container.classList.toggle('me-is-grad',draft.theme.mode==='gradient');
  $$('.me-seg button',container).forEach(b=>{const on=b.dataset.mode===draft.theme.mode;b.classList.toggle('on',on);b.setAttribute('aria-checked',String(on));});
  for(const k of ['c1','c2','accent']){const r=$(`.me-color[data-key="${k}"]`,container);r.querySelector('.me-swatch').style.setProperty('--sw',draft.theme[k]);const h=r.querySelector('.me-hex');if(document.activeElement!==h){h.value=draft.theme[k].toUpperCase();h.classList.remove('bad');}}
  $('#me-logo-prev',container).innerHTML=draft.logo_path?`<img src="${esc(brandAssetURL(draft.logo_path))}" alt="">`:`<span>${esc(draft.name.slice(0,10))}</span>`;
  $('#me-cover-prev',container).innerHTML=draft.cover_path?`<img src="${esc(brandAssetURL(draft.cover_path))}" alt="">`:'';
  const bio=el('bio');$('.me-count[data-for="bio"]',container).textContent=`${bio.value.length}/${LIMITS.bio}`;
  $('#me-about-prev',container).innerHTML=draft.about_path?`<img src="${esc(brandAssetURL(draft.about_path))}" alt="">`:'';
  $('.me-count[data-for="about"]',container).textContent=`${el('about').value.length}/${LIMITS.about}`;
 };
 const setColor=(k,hex)=>{draft.theme={...draft.theme,[k]:hex.toLowerCase()};if(k==='c1'&&draft.theme.mode==='solid')draft.theme.c2=draft.theme.c1;preview();};
 form.addEventListener('change',e=>{
  if(e.target.name==='instagram'){const h=draft.links.instagram;e.target.value=h?(/^[A-Za-z0-9._]{1,30}$/.test(h)?'@'+h:h):'';}
  if(e.target.name==='site')e.target.value=draft.links.site||'';
 });
 form.addEventListener('input',e=>{
  const n=e.target.name;
  if(['name','tagline','bio','about','featured_badge'].includes(n))draft[n]=e.target.value;
  if(n==='instagram'||n==='site'){const v=n==='instagram'?instagramHandle(e.target.value):brandSiteURL(e.target.value);if(v)draft.links[n]=v;else delete draft.links[n];}
  if(n==='featured_product_id')draft.featured_product_id=e.target.value||null;
  if(n==='featured_until')draft.featured_until=e.target.value?new Date(e.target.value).toISOString():null;
  preview();
 });
 form.addEventListener('change',e=>{if(e.target.name==='featured_product_id'){draft.featured_product_id=e.target.value||null;preview();}});
 $$('.me-seg button',container).forEach(b=>b.addEventListener('click',()=>{draft.theme={...draft.theme,mode:b.dataset.mode};if(b.dataset.mode==='solid')draft.theme.c2=draft.theme.c1;preview();}));
 $('#me-angle',container).addEventListener('input',e=>{draft.theme={...draft.theme,angle:+e.target.value};$('#me-angle-v',container).textContent=`${e.target.value}°`;preview();});
 $$('.me-color[data-key]',container).forEach(r=>{
  const k=r.dataset.key;
  r.querySelector('.me-swatch').addEventListener('click',e=>picker().open(e.currentTarget,r,draft.theme[k],hex=>setColor(k,hex)));
  r.querySelector('.me-hex').addEventListener('input',e=>{let v=e.target.value.trim();if(v&&v[0]!=='#')v='#'+v;const ok=/^#[0-9a-f]{6}$/i.test(v);e.target.classList.toggle('bad',!ok);if(ok)setColor(k,v);});
  r.querySelector('.me-drop').addEventListener('click',async()=>{if(!('EyeDropper' in window)){flag.hidden=false;flag.textContent='Seu navegador não tem conta-gotas. No Chrome ou no Edge ele funciona; aqui, digite o código da cor.';return;}const c=await pickFromScreen();if(c)setColor(k,c);});
 });
 const sug=async()=>{const box=$('#me-sug',container);if(!draft.logo_path){box.hidden=true;return;}const cols=await paletteFromImage(brandAssetURL(draft.logo_path));box.hidden=!cols.length;box.innerHTML=`<small>Sugestões do seu logo</small>${cols.map(c=>`<button type="button" style="background:${c}" data-c="${c}" title="${c.toUpperCase()}" aria-label="Usar ${c.toUpperCase()} no fundo"></button>`).join('')}`;};
 $('#me-sug',container).addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b)setColor('c1',b.dataset.c);});
 // Envio de imagens: converte, sobe para a pasta da marca e atualiza a prévia (grava só ao publicar)
 $$('input[data-up]',container).forEach(inp=>inp.addEventListener('change',async()=>{
  const file=inp.files?.[0];inp.value='';if(!file)return;const kind=inp.dataset.up,upStatus=inp.closest('.me-card').querySelector('.me-up-status');
  upStatus.textContent='Abrindo a imagem…';
  try{const {img,src}=await readBrandImage(file);upStatus.textContent='';
   const crop=await cropBrandImage(img,src,kind);if(!crop)return;
   upStatus.textContent='Enviando…';const blob=await cropToBlob(img,crop,BRAND_IMG[kind]);
   draft[`${kind}_path`]=await uploadBrandAsset(row.slug,kind,blob);upStatus.textContent='Imagem pronta. Publique para aparecer na loja.';preview();if(kind==='logo')sug();}
  catch(error){upStatus.textContent=error.message;}
 }));
 $$('[data-rm]',container).forEach(b=>b.addEventListener('click',()=>{draft[b.dataset.rm]=null;preview();if(b.dataset.rm==='logo_path')sug();}));
 // Publicar: valida aqui e no banco; manda só o conteúdo editável
 $('#me-save',container).addEventListener('click',async()=>{
  const name=draft.name.trim();
  if(name.length<2){toast('O nome da marca precisa de pelo menos 2 letras.');el('name').focus();return;}
  if(draft.links.site&&!/^https:\/\/\S{4,120}$/.test(draft.links.site)){toast('O site precisa começar com https://');el('site').focus();return;}
  if(draft.links.instagram&&!/^[A-Za-z0-9._]{1,30}$/.test(draft.links.instagram)){toast('Instagram: cole o link do perfil (instagram.com/suamarca) ou o @usuario.');el('instagram').focus();return;}
  const btn=$('#me-save',container);btn.disabled=true;btn.textContent='Publicando…';
  try{
   const saved=await updateBrand(row.slug,{name,tagline:(draft.tagline||'').trim(),bio:(draft.bio||'').trim(),theme:draft.theme,logo_path:draft.logo_path||null,cover_path:draft.cover_path||null,about:(draft.about||'').trim(),about_path:draft.about_path||null,links:draft.links,featured_product_id:draft.featured_product_id||null,featured_badge:(draft.featured_badge||'').trim(),featured_until:draft.featured_until||null});
   Object.assign(row,saved);upsertBrandRow(saved);toast('Página publicada. Ela já está no ar.');$('.me-title',container).textContent=saved.name;
  }catch(error){toast(error.message);}
  finally{btn.disabled=false;btn.textContent='Publicar alterações';}
 });
 // Excluir a loja: confere o nome; o dono apaga as imagens antes (depois perderia a permissão) e a marca depois
 $('#me-delete',container)?.addEventListener('click',async()=>{
  const typed=await askDeleteBrand(row.name);
  if(typed===null)return;
  const btn=$('#me-delete',container);btn.disabled=true;btn.textContent='Excluindo…';
  try{
   if(isAdminUser){await adminDeleteBrand(row.slug,typed);await deleteBrandAssets(row.slug).catch(()=>0);}
   else{await deleteMyBrand(row.slug,typed,true);await deleteBrandAssets(row.slug).catch(()=>0);await deleteMyBrand(row.slug,typed);}
   toast(`A ${row.name} foi excluída.`);brandsLoaded=null;
   setTimeout(()=>location.assign('/minha-marca'),900);
  }catch(error){toast(error.message);btn.disabled=false;btn.textContent='Excluir loja';}
 });
 preview();sug();
}

// Vendas da marca (Minha Marca → Vendas): números do período com comparação, saldo a receber,
// gráfico do lucro contra o período anterior, peças, tamanhos e estados. Nunca dados de clientes.
const balanceCard=(label,value,sub)=>`<div class="me-bal"><small>${label}</small><strong>${value}</strong><span>${sub}</span></div>`;
async function renderBrandSales(container,row){
 const qs=new URLSearchParams(location.search),preset=FIN_PRESETS.some(([k])=>k===qs.get('periodo'))?qs.get('periodo'):'30';
 const to=brDay(),from=brDay(-(+preset-1));
 container.innerHTML='<p class="helper me-gate">Carregando as vendas…</p>';
 let r;
 try{r=await brandSalesReport(row.slug,from,to);}
 catch(error){if(shownView==='editor')container.innerHTML=`<div class="adm-card adm-empty"><h2>Não foi possível carregar as vendas</h2><p>${esc(error.message)}</p></div>`;return;}
 if(shownView!=='editor'||!container.isConnected)return;
 const cur=r.current,prev=r.previous,ticket=cur.orders?Math.round(cur.sales/cur.orders):0,pticket=prev.orders?Math.round(prev.sales/prev.orders):0;
 const due=Math.max(0,r.balance.earned-r.balance.received),last=r.balance.last;
 const href=k=>`minha-marca?marca=${encodeURIComponent(row.slug)}&aba=vendas&periodo=${k}`;
 const points=r.series.map(s=>({label:bucketLabel(s.start,r.bucket),title:bucketTitle(s.start,r.bucket),values:[+s.profit,+s.previous]}));
 container.innerHTML=`<div class="me-sales"><header class="adm-top"><div><p class="eyebrow">MINHA MARCA · VENDAS</p><h1 class="me-title">Vendas da ${esc(row.name)}</h1><p class="adm-sub">${longDate(from)} a ${longDate(to)}, comparado com os ${daysBetween(from,to)} dias anteriores. Só entram vendas pagas; canceladas saem da conta. Seu lucro é o preço de venda menos o preço base da duavesso, em cada peça.</p></div>
<div class="adm-seg" role="group" aria-label="Período">${FIN_PRESETS.map(([k,l])=>`<a class="${k===preset?'on':''}" href="${href(k)}"${k===preset?' aria-current="true"':''}>${l}</a>`).join('')}</div></header>
<div class="adm-kpis">${kpiHTML('Vendas',money(cur.sales),deltaHTML(cur.sales,prev.sales))}${kpiHTML('Peças vendidas',String(cur.pieces),deltaHTML(cur.pieces,prev.pieces))}${kpiHTML('Seu lucro',money(cur.profit),deltaHTML(cur.profit,prev.profit))}${kpiHTML('Ticket médio',money(ticket),deltaHTML(ticket,pticket))}</div>
<div class="me-balance">${balanceCard('A receber',money(due),'vendas pagas ainda não repassadas')}${balanceCard('Já recebido',money(r.balance.received),'desde o começo')}${balanceCard('Último repasse',last?longDate(last.on):'nenhum ainda',last?`${money(last.cents)} via ${esc(last.method)}`:'a duavesso combina os repasses com você')}</div>
<div class="adm-row2"><section class="adm-card"><h2>Seu lucro no período</h2>${+cur.profit||+prev.profit?lineChart({label:'Seu lucro, este período e o anterior',points,series:[{name:'Este período',color:VIZ.current},{name:'Período anterior',color:VIZ.previous,dashed:true}],format:money,axis:axisMoney}):'<p class="viz-empty">Ainda sem vendas pagas neste período. Quando as peças da marca venderem, o gráfico aparece aqui.</p>'}</section>
<section class="adm-card"><h2>Onde vende mais</h2>${r.states.length?`<div class="me-ufs">${r.states.map(s=>`<span>${esc(s.uf)} <b>${s.qty}</b></span>`).join('')}</div>`:'<p class="viz-empty">Nada neste período.</p>'}<h2 class="adm-gap">Tamanhos</h2>${hbars(r.sizes.map(z=>({label:z.size,value:+z.qty})),v=>plural(v,'peça','peças'))}</section></div>
<section class="adm-card"><h2>Peças que mais vendem</h2>${r.top.length?`<div class="adm-scroll"><table class="adm-table"><thead><tr><th>Peça</th><th class="num">Vendidas</th><th class="num">Vendas</th><th class="num">Preço base</th><th class="num">Seu lucro</th></tr></thead><tbody>${r.top.map(p=>`<tr><td><b>${esc(p.name)}</b>${p.price_cents?`<small>vendida a ${money(p.price_cents)}</small>`:''}</td><td class="num">${p.qty}</td><td class="num">${money(p.sales)}</td><td class="num">${p.base_cents?money(p.base_cents):'a definir'}</td><td class="num pos">${money(p.profit)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="viz-empty">Nenhuma peça vendida neste período.</p>'}</section>
<p class="me-privacy">Por privacidade, a marca vê números (vendas, peças, tamanhos e estados), nunca nome, e-mail ou endereço de quem comprou.</p></div>`;
 wireCharts(container);
}

async function renderEditorPage(){
 const view=$('#editor-view');
 const user=getUser();
 if(!user){view.innerHTML=`<div class="me-gate"><h1>Minha Marca</h1><p>Entre com a conta da sua marca para editar a sua loja.</p><button type="button" class="button button-blue" id="me-login">Entrar</button></div>`;$('#me-login').addEventListener('click',()=>openAuth('login'));return;}
 view.innerHTML='<p class="helper me-gate">Carregando a sua marca…</p>';
 const [mine,admin]=await Promise.all([myBrands(),isAdmin()]);
 if(shownView!=='editor')return;
 const wanted=new URLSearchParams(location.search).get('marca');
 const slug=wanted&&(admin||mine.some(b=>b.slug===wanted))?wanted:mine[0]?.slug;
 if(!slug){view.innerHTML=`<div class="me-gate"><h1>Minha Marca</h1><p>${admin?'Escolha no painel a marca que quer editar.':'Esta área é das marcas parceiras da duavesso. Quer a sua marca aqui? Fale com a gente.'}</p>${admin?'<a class="button button-blue" href="painel">Abrir o painel</a>':''}</div>`;return;}
 const row=await fetchBrand(slug);
 if(shownView!=='editor')return;
 if(!row){view.innerHTML='<div class="me-gate"><h1>Minha Marca</h1><p>Não foi possível abrir esta marca agora. Tente de novo em instantes.</p></div>';return;}
 const tab=new URLSearchParams(location.search).get('aba')==='vendas'?'vendas':'pagina',base=`minha-marca?marca=${encodeURIComponent(slug)}`;
 view.innerHTML=`${mine.length>1?`<label class="me-switch">Marca<select id="me-pick">${mine.map(b=>`<option value="${esc(b.slug)}"${b.slug===slug?' selected':''}>${esc(b.name)}</option>`).join('')}</select></label>`:''}<nav class="me-tabs" aria-label="Minha Marca"><a href="${base}" class="${tab==='pagina'?'on':''}"${tab==='pagina'?' aria-current="page"':''}>Minha página</a><a href="${base}&aba=vendas" class="${tab==='vendas'?'on':''}"${tab==='vendas'?' aria-current="page"':''}>Vendas</a></nav><div id="me-root"></div>`;
 $('#me-pick')?.addEventListener('change',e=>navigate(`/minha-marca?marca=${encodeURIComponent(e.target.value)}${tab==='vendas'?'&aba=vendas':''}`));
 if(tab==='vendas')renderBrandSales($('#me-root'),row);
 else renderBrandEditor($('#me-root'),row,{admin:admin&&!mine.some(b=>b.slug===slug),isAdminUser:admin,canDelete:admin||mine.some(b=>b.slug===slug)});
}

// Painel da duavesso (/admin?aba=...) ------------------------------------------------------------------
// Layout de sistema, com menu lateral (estilo Shopify). Tudo passa por funções do banco que conferem a
// administradora (migrações 0009 a 0012 e 0022). O financeiro é livro caixa: vendas pagas do site + lançamentos.
// Dois endereços abrem o mesmo painel: /admin (login por usuário e senha, sessão própria, sem o cabeçalho
// da loja) e /painel (endereço antigo, pela conta da loja, que vale enquanto o acesso por e-mail existir).
const ADMIN_TABS=[['inicio','Início'],['pedidos','Pedidos'],['vendas','Vendas'],['financeiro','Financeiro'],['cupons','Cupons'],['pecas','Peças e custos'],['marcas','Marcas'],['pedidos-de-marca','Pedidos de marca'],['acessos','Acessos']];
const adminTab=()=>{const t=new URLSearchParams(location.search).get('aba');return ADMIN_TABS.some(([k])=>k===t)?t:'inicio';};
const adminBase=()=>ADMIN_AREA?'admin':'painel';
const adminHref=k=>k==='inicio'?adminBase():`${adminBase()}?aba=${k}`;
document.documentElement.classList.toggle('admin-area',ADMIN_AREA);
const adminStill=tab=>shownView==='admin'&&adminTab()===tab;
let adminPrefill=null;
// Datas no horário de Brasília (o banco usa o mesmo)
const brDay=(offset=0)=>new Date(Date.now()-3*3600e3+offset*864e5).toISOString().slice(0,10);
const daysBetween=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5)+1;
const shortDate=iso=>{const [y,m,d]=String(iso).slice(0,10).split('-');return `${d}/${m}`;};
const longDate=iso=>{const [y,m,d]=String(iso).slice(0,10).split('-');return `${d}/${m}/${y}`;};
const MONTHS=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function bucketLabel(iso,bucket){const [y,m,d]=String(iso).slice(0,10).split('-');return bucket==='month'?`${MONTHS[+m-1]}/${y.slice(2)}`:`${d}/${m}`;}
function bucketTitle(iso,bucket){const [y,m,d]=String(iso).slice(0,10).split('-');return bucket==='month'?`${MONTHS[+m-1]} de ${y}`:bucket==='week'?`Semana de ${d}/${m}/${y}`:`${d}/${m}/${y}`;}
const axisMoney=c=>{const r=c/100;return r>=1000?`R$ ${(r/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})} mil`:`R$ ${Math.round(r).toLocaleString('pt-BR')}`;};
// Variação contra o período anterior; upGood diz se subir é bom (entradas, lucro) ou ruim (saídas)
function deltaHTML(cur,prev,{upGood=true}={}){
 cur=+cur||0;prev=+prev||0;
 if(!prev&&!cur)return '<span class="adm-delta">sem movimento</span>';
 if(!prev)return '<span class="adm-delta">novo neste período</span>';
 const pct=(cur-prev)/Math.abs(prev)*100;
 if(Math.abs(pct)<0.5)return '<span class="adm-delta">igual ao período anterior</span>';
 const good=(pct>0)===upGood;
 return `<span class="adm-delta ${good?'is-good':'is-bad'}">${pct>0?'▲':'▼'} ${Math.abs(pct).toLocaleString('pt-BR',{maximumFractionDigits:0})}%</span> <span class="adm-vs">vs. período anterior</span>`;
}
// "R$ 1.234,56", "1234,56", "1.234" ou "45" viram centavos
function parseMoney(text){
 let t=String(text||'').replace(/[^\d,.]/g,'');if(!t)return null;
 if(t.includes(','))t=t.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(t))t=t.replace(/\./g,'');
 const v=Math.round(parseFloat(t)*100);return Number.isFinite(v)?v:null;
}
const centsInput=c=>c?(c/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}):'';
const kpiHTML=(label,value,sub='')=>`<div class="adm-card adm-kpi"><small>${label}</small><strong>${value}</strong><span class="adm-kpi-sub">${sub}</span></div>`;
const plural=(n,one,many)=>`${n} ${n===1?one:many}`;
const appsList=()=>adminListApplications().then(r=>Array.isArray(r)?r:[],()=>[]);

// Entrada do /admin: só usuário e senha (sem cadastro, sem Google). A senha vai direto para o Supabase Auth.
function renderAdminLogin(view,note=''){
 view.innerHTML=`<div class="adm-login"><form class="adm-login-card" id="adm-login" novalidate><p class="adm-login-brand">duavesso<small>ADMIN</small></p><h1>Área restrita</h1><p class="helper">Entre com o usuário e a senha de administrador.</p>
<label>Usuário<input name="username" required maxlength="120" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
<label>Senha<input name="password" type="password" required maxlength="200" autocomplete="current-password"></label>
<p class="adm-login-msg" id="adm-login-msg" role="alert">${esc(note)}</p>
<button type="submit" class="button button-blue">Entrar</button><a class="adm-login-back" href="./">Voltar para a loja</a></form></div>`;
 const form=$('#adm-login',view),f=n=>form.elements.namedItem(n),msg=$('#adm-login-msg',view);
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  const name=f('username').value.trim(),pass=f('password').value;
  if(!name||!pass){msg.textContent='Digite o usuário e a senha.';(name?f('password'):f('username')).focus();return;}
  if(!online()){msg.textContent='Sem conexão com a loja agora. Tente de novo em instantes.';return;}
  const btn=$('button[type=submit]',form);btn.disabled=true;btn.textContent='Entrando…';msg.textContent='';
  // Entrou: o aviso de login (duavesso:auth) redesenha o painel
  try{await signInAdmin(name,pass);}
  catch(error){msg.textContent=error.message;btn.disabled=false;btn.textContent='Entrar';f('password').value='';f('password').focus();}
 });
 f('username').focus();
}
async function renderAdminPage(){
 const view=$('#admin-view'),user=getUser();
 if(!user&&ADMIN_AREA){renderAdminLogin(view);return;}
 if(!user){view.innerHTML=`<div class="me-gate"><h1>Painel da duavesso</h1><p>Entre com a conta da duavesso.</p><button type="button" class="button button-blue" id="ad-login">Entrar</button></div>`;$('#ad-login').addEventListener('click',()=>openAuth('login'));return;}
 if(!view.querySelector('.adm'))view.innerHTML='<p class="helper me-gate">Carregando o painel…</p>';
 if(!await isAdmin()){
  if(shownView!=='admin')return;
  if(!ADMIN_AREA){view.innerHTML='<div class="me-gate"><h1>Área restrita</h1><p>Este painel é só da conta dona da duavesso.</p></div>';return;}
  view.innerHTML=`<div class="me-gate"><h1>Área restrita</h1><p>O usuário <b>${esc(adminUsername(user.email))}</b> não tem acesso de administrador, ou a loja não respondeu agora.</p><button type="button" class="button button-blue" id="adm-switch">Entrar com outro usuário</button></div>`;
  $('#adm-switch',view).addEventListener('click',()=>signOut());return;
 }
 if(shownView!=='admin')return;
 const tab=adminTab();
 view.innerHTML=`<div class="adm"><nav class="adm-side" aria-label="Seções do painel"><a class="adm-logo" href="${adminBase()}">duavesso<small>${ADMIN_AREA?'ADMIN':'PAINEL'}</small></a>${ADMIN_TABS.map(([k,l])=>`<a class="adm-tab${k===tab?' on':''}" href="${adminHref(k)}"${k===tab?' aria-current="page"':''}><span>${l}</span><b class="adm-badge" data-badge="${k}" hidden></b></a>`).join('')}<span class="adm-sp"></span><a class="adm-out" href="./">Ver a loja <span aria-hidden="true">↗</span></a>${ADMIN_AREA?`<div class="adm-user"><span title="Usuário que está usando o painel">${esc(adminUsername(user.email))}</span><button type="button" class="adm-exit" id="adm-exit">Sair</button></div>`:''}</nav><main class="adm-main" id="adm-main"><p class="helper">Carregando…</p></main></div>`;
 $('#adm-exit',view)?.addEventListener('click',()=>signOut());
 adminBadges();
 const main=$('#adm-main',view);
 try{await ADMIN_VIEWS[tab](main);}
 catch(error){if(adminStill(tab))main.innerHTML=`<div class="adm-card adm-empty"><h2>Não foi possível abrir esta parte do painel</h2><p>${esc(error.message)}</p></div>`;}
}
// Números do menu: pedidos para produzir ou enviar, e pedidos de marca novos
async function adminBadges(){
 const [orders,apps]=await Promise.all([adminListOrders({limit:1}).catch(()=>null),appsList()]);
 const set=(k,n)=>{const b=$(`.adm-badge[data-badge="${k}"]`);if(b){b.hidden=!n;b.textContent=n?String(n):'';}};
 const c=orders?.counts||{};
 set('pedidos',(c.pago||0)+(c.em_producao||0));set('pedidos-de-marca',apps.filter(a=>a.status==='new').length);
}

// Saldo do caixa: tudo o que entrou menos tudo o que saiu até hoje (vendas pagas da loja + lançamentos)
const balanceHTML=b=>`<section class="adm-card adm-balance${+b.balance<0?' is-neg':''}"><div><small>Saldo em caixa</small><strong>${+b.balance<0?'− ':''}${money(Math.abs(+b.balance))}</strong><span class="adm-vs">Tudo o que entrou menos tudo o que saiu até hoje</span></div><dl><div><dt>Entradas</dt><dd class="pos">+ ${money(+b.in)}</dd></div><div><dt>Saídas</dt><dd class="neg">− ${money(+b.out)}</dd></div></dl></section>`;
// Início: o resumo do dia e o que falta fazer
async function adminHome(main){
 // O saldo vem da migração 0022; antes dela o cartão só não aparece
 const [rep,orders,apps,bal]=await Promise.all([adminFinanceReport(brDay(-6),brDay()),adminListOrders({limit:1}),appsList(),adminBalance().catch(()=>null)]);
 if(!adminStill('inicio'))return;
 const c=orders.counts||{},today=rep.series.length?+rep.series[rep.series.length-1].in:0;
 const todo=[[c.aguardando_pagamento||0,'aguardando pagamento',adminBase()+'?aba=pedidos&situacao=aguardando_pagamento'],[c.pago||0,'pagos, para produzir',adminBase()+'?aba=pedidos&situacao=pago'],[c.em_producao||0,'em produção, para enviar',adminBase()+'?aba=pedidos&situacao=em_producao'],[apps.filter(a=>a.status==='new').length,'pedidos de marca novos',adminBase()+'?aba=pedidos-de-marca']];
 main.innerHTML=`<header class="adm-top"><div><p class="eyebrow">${esc(new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'}))}</p><h1>Olá, duavesso</h1></div><div class="adm-top-acts"><a class="button me-ghost" href="${adminBase()}?aba=pedidos">Ver pedidos</a><a class="button button-blue" href="${adminBase()}?aba=financeiro&novo=1">+ Novo lançamento</a></div></header>
${bal?balanceHTML(bal):''}<div class="adm-kpis">${kpiHTML('Entradas hoje',money(today))}${kpiHTML('Entradas em 7 dias',money(rep.current.in),deltaHTML(rep.current.in,rep.previous.in))}${kpiHTML('Lucro em 7 dias',money(rep.current.profit),deltaHTML(rep.current.profit,rep.previous.profit))}${kpiHTML('Aguardando pagamento',money(rep.pending.cents),`<span class="adm-vs">${plural(+rep.pending.orders,'pedido','pedidos')}</span>`)}</div>
<section class="adm-card"><h2>Para fazer</h2><ul class="adm-todo">${todo.map(([n,l,href])=>`<li class="${n?'':'is-done'}"><a href="${href}"><b>${n}</b><span>${l}</span><span aria-hidden="true">→</span></a></li>`).join('')}</ul></section>`;
}

// Pedidos: filtro por situação, busca, detalhe com a linha do tempo e os botões do próximo passo
const ORDER_FLOW={aguardando_pagamento:[['pago','Marcar como pago'],['cancelado','Cancelar pedido']],pago:[['em_producao','Começar a produção'],['cancelado','Cancelar pedido']],em_producao:[['enviado','Marcar como enviado']],enviado:[['entregue','Marcar como entregue']],entregue:[],cancelado:[['aguardando_pagamento','Reabrir pedido']]};
const ORDER_PILL={aguardando_pagamento:'warn',pago:'paid',em_producao:'paid',enviado:'ok',entregue:'ok',cancelado:'off'};
function payInfoHTML(o){
 const p=o.pay;
 if(!p)return o.paid_at?`<div class="adm-od-pay"><h3>Pagamento</h3><p>${esc(o.payment)}${o.installments>1?` em ${esc(o.installments)}x`:''} · marcado como pago em ${esc(new Date(o.paid_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}))}</p></div>`:'';
 const como=p.method==='Pix'?'Pix':`Cartão de crédito · ${p.installments>1?`${esc(p.installments)}x de ${money(Math.ceil(p.paid_cents/p.installments))}`:'à vista'}`;
 return `<div class="adm-od-pay"><h3>Pagamento</h3><dl class="adm-od-sum"><div><dt>Situação</dt><dd>Pago ✓</dd></div><div><dt>Forma</dt><dd>${como}</dd></div><div><dt>Valor pago</dt><dd>${money(p.paid_cents)}</dd></div><div><dt>Quando</dt><dd>${esc(new Date(p.at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}))}</dd></div><div><dt>Onde</dt><dd>InfinitePay</dd></div></dl>${p.receipt_url&&/^https:\/\//.test(p.receipt_url)?`<p><a class="adm-link" href="${esc(p.receipt_url)}" target="_blank" rel="noopener">Ver comprovante ↗</a></p>`:''}</div>`;
}
// Etiqueta do Melhor Envio: comprada com o saldo da carteira, pelo api/frete.js
function labelHTML(o){
 if(['retirada','evento'].includes(o.shipping))return `<h3>Entrega</h3><p class="adm-od-ship"><b>${esc(o.shipping_label||'')}</b> · sem frete e sem etiqueta. Combine com o cliente pelo WhatsApp.</p>`;
 const info=`<p class="adm-od-ship"><b>${esc(o.shipping_label||(o.shipping==='express'?'Frete expresso (fixo)':'Frete padrão (fixo)'))}</b>${Number.isInteger(o.shipping_days)?` · até ${o.shipping_days} dias úteis`:''}${Number.isInteger(o.quoted_cents)?` · etiqueta cotada em ${money(o.quoted_cents)}`:''}</p>`;
 const track=o.tracking_code?`<p>Rastreio: <a class="adm-link" href="https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(o.tracking_code)}" target="_blank" rel="noopener">${esc(o.tracking_code)} ↗</a></p>`:'';
 const act=o.label_url&&/^https:\/\//.test(o.label_url)?`<a class="button me-ghost" href="${esc(o.label_url)}" target="_blank" rel="noopener">Imprimir etiqueta ↗</a>`
  :['pago','em_producao','enviado'].includes(o.status)?`<button type="button" class="button button-blue" data-label>Comprar e gerar etiqueta</button>`:'<p class="adm-sub">A etiqueta libera quando o pedido estiver pago.</p>';
 return `<h3>Envio</h3>${info}${track}<div class="adm-acts">${act}</div>`;
}
// Pedidos do Encontro de Violeiros (duavesso.co/laialaia): arte escolhida, texto e imagens do cliente
const EVENT_ART={evento:'arte do encontro',minha:'imagem do cliente',ambas:'arte do encontro + imagem do cliente'};
const EVENT_PLACE={frente:'frente',costas:'costas',ambos:'frente e costas'};
function orderCustomHTML(o){
 const imgs=Array.isArray(o.attachments)?o.attachments:[];
 if(!o.notes&&!imgs.length)return '';
 return `<h3>Pedido do cliente</h3>${o.notes?`<p class="adm-od-note">${esc(o.notes)}</p>`:''}${imgs.length?`<ul class="adm-od-imgs">${imgs.map((p,i)=>`<li><button type="button" class="adm-link" data-attach="${esc(p)}">Abrir imagem ${i+1} ↗</button></li>`).join('')}</ul>`:''}`;
}
function orderDetailHTML(o){
 const acts=(ORDER_FLOW[o.status]||[]).map(([to,l])=>`<button type="button" class="button ${to==='cancelado'?'me-ghost ad-danger':'button-blue'}" data-to="${to}">${l}</button>`).join('');
 return `<div class="adm-od"><div><h3>Saiu de</h3>${originHTML(o)}<h3>Peças</h3><ul class="adm-od-items">${o.items.map(i=>`<li><span>${i.qty}× ${esc(i.name)}<small>${esc(i.size)}${i.color?` · ${esc(i.color)}`:''}${i.kind!=='catalog'?' · personalizada':''}${i.design?.arte?` · ${esc(EVENT_ART[i.design.arte]||'')} · ${esc(EVENT_PLACE[i.design.lugar]||'')}`:''}</small></span><b>${money(i.unit_price_cents*i.qty)}</b></li>`).join('')}</ul>
<dl class="adm-od-sum"><div><dt>Subtotal</dt><dd>${money(o.subtotal_cents)}</dd></div>${o.discount_cents?`<div><dt>Descontos${o.coupon_code?` (${esc(o.coupon_code)})`:''}</dt><dd>− ${money(o.discount_cents)}</dd></div>`:''}<div><dt>Entrega · ${esc(o.shipping_label||(o.shipping==='express'?'expressa':'padrão'))}</dt><dd>${o.delivery_cents?money(o.delivery_cents):'Grátis'}</dd></div><div class="tot"><dt>Total</dt><dd>${money(o.total_cents)}</dd></div></dl></div>
<div>${payInfoHTML(o)}<h3>${o.address?'Entrega':'Cliente'}</h3><p class="adm-od-addr">${esc(o.customer_name)}${o.address?`<br>${esc(o.address)}<br>${o.district?`${esc(o.district)} · `:''}${esc(o.city)}${o.uf?` · ${esc(o.uf)}`:''} · CEP ${esc(o.cep)}`:''}${o.cpf||o.phone?`<br>${o.cpf?`CPF ${esc(maskCPF(o.cpf))}`:''}${o.cpf&&o.phone?' · ':''}${o.phone?`<a href="https://wa.me/55${esc(o.phone)}" target="_blank" rel="noopener">${esc(maskPhone(o.phone))} · WhatsApp ↗</a>`:''}`:''}<br><a href="mailto:${esc(o.customer_email)}">${esc(o.customer_email)}</a></p>
${orderCustomHTML(o)}
${labelHTML(o)}
<h3>Linha do tempo</h3><ol class="adm-tl">${o.events.map(e=>`<li><b>${esc(STATUS_LABEL[e.to]||(e.type==='payment_approved'?'Pagamento aprovado':e.type))}</b><small>${esc(new Date(e.at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}))}${e.source==='painel'?' · pelo painel':e.source==='infinitepay'?' · pela InfinitePay':''}</small></li>`).join('')}</ol>
${acts?`<div class="adm-acts">${acts}</div>`:''}</div></div>`;
}
// De qual loja saiu o pedido: a marca de cada peça (a página do Encontro, o estúdio ou a própria duavesso)
function itemOrigin(i){
 if(i.kind&&i.kind!=='catalog')return 'Estúdio duavesso';
 if(String(i.product_id||'').startsWith('laialaia-'))return 'Encontro de Violeiros';
 const p=PRODUCTS.find(x=>x.id===i.product_id),b=p?.brand&&findBrand(p.brand);
 return b?.name||'duavesso';
}
const orderOrigins=o=>[...new Set((o.items||[]).map(itemOrigin))];
const originHTML=o=>`<span class="adm-origin">${orderOrigins(o).map(n=>`<i>${esc(n)}</i>`).join('')}</span>`;
function orderRowHTML(o){
 const pieces=o.items.reduce((s,i)=>s+i.qty,0);
 return `<tr class="adm-order" data-code="${esc(o.code)}"><td><button type="button" class="adm-link" data-open aria-expanded="false">${esc(o.code)}</button>${originHTML(o)}</td><td>${esc(new Date(o.created_at).toLocaleDateString('pt-BR'))}</td><td>${esc(o.customer_name)}<small>${o.city?`${esc(o.city)}${o.uf?` · ${esc(o.uf)}`:''}`:esc(o.shipping_label||'')}</small></td><td>${pieces}</td><td><b>${money(o.total_cents)}</b><small>${esc(o.payment)}${o.installments>1?` em ${o.installments}x`:''}</small></td><td><span class="pill ${ORDER_PILL[o.status]||'off'}">${esc(STATUS_LABEL[o.status]||o.status)}</span></td></tr><tr class="adm-detail" data-detail="${esc(o.code)}" hidden><td colspan="6">${orderDetailHTML(o)}</td></tr>`;
}
// Quem envia: vai em todas as etiquetas do Melhor Envio (fica só no banco, visível só para admin)
async function senderForm(form,btn){
 if(!form.hidden){form.hidden=true;btn.setAttribute('aria-expanded','false');return;}
 form.hidden=false;btn.setAttribute('aria-expanded','true');form.innerHTML='<p class="helper">Carregando…</p>';
 let s={};try{s=await adminShippingSender()||{};}catch(error){form.innerHTML=`<p class="helper">${esc(error.message)}</p>`;return;}
 const f=(name,label,attrs='')=>`<label>${label}<input name="${name}" value="${esc(s[name]||'')}" ${attrs}></label>`;
 form.innerHTML=`<h2>Remetente das etiquetas</h2><p class="adm-sub">Sai como remetente em todas as etiquetas. Use o CPF ou o CNPJ da conta do Melhor Envio.</p>
<div class="adm-sender-grid">${f('name','Nome ou empresa','required maxlength="80"')}${f('document','CPF ou CNPJ','required inputmode="numeric" maxlength="18"')}${f('phone','Telefone com DDD','required inputmode="tel" maxlength="16"')}${f('email','E-mail','type="email" maxlength="120"')}
${f('cep','CEP','required inputmode="numeric" maxlength="9"')}${f('uf','UF','required maxlength="2" style="text-transform:uppercase"')}${f('city','Cidade','required maxlength="80"')}${f('district','Bairro','required maxlength="60"')}
${f('address','Rua','required maxlength="110"')}${f('number','Número','required maxlength="10"')}${f('complement','Complemento','maxlength="40"')}</div>
<div class="adm-acts"><button type="submit" class="button button-blue">Salvar remetente</button></div>`;
 if(!s.cep)form.elements.namedItem('cep').value='59086-420';
 form.onsubmit=async e=>{e.preventDefault();if(!form.reportValidity())return;
  const d=Object.fromEntries(new FormData(form));d.uf=String(d.uf).toUpperCase();
  try{await adminSetShippingSender(d);toast('Remetente salvo.');form.hidden=true;btn.setAttribute('aria-expanded','false');}catch(error){toast(error.message);}};
}
async function adminOrders(main){
 const qs=new URLSearchParams(location.search),status=STATUS_LABEL[qs.get('situacao')]?qs.get('situacao'):'',search=(qs.get('busca')||'').slice(0,80);
 let limit=50,open=null,lastOrders=[];
 const load=async()=>{
  const data=await adminListOrders({status:status||null,search:search||null,limit});
  if(!adminStill('pedidos'))return;
  lastOrders=data.orders;
  const c=data.counts||{},all=Object.values(c).reduce((a,b)=>a+(+b||0),0);
  const chips=[['','Todos',all],...Object.keys(STATUS_LABEL).map(k=>[k,STATUS_LABEL[k],c[k]||0])];
  main.innerHTML=`<header class="adm-top"><div><h1>Pedidos</h1><p class="adm-sub">Marque cada pedido conforme ele anda. Só pedidos pagos entram no financeiro e nas vendas das marcas.</p></div><button type="button" class="button me-ghost" id="adm-sender-btn" aria-expanded="false">Remetente das etiquetas</button></header>
<form class="adm-card adm-sender" id="adm-sender" hidden></form>
<div class="adm-filters"><div class="adm-chips" role="group" aria-label="Filtrar por situação">${chips.map(([k,l,n])=>`<a class="adm-chip${k===status?' on':''}" href="${adminBase()}?aba=pedidos${k?`&situacao=${k}`:''}"${k===status?' aria-current="true"':''}>${l} <b>${n}</b></a>`).join('')}</div>
<form class="adm-search" id="adm-search" role="search"><input type="search" name="q" value="${esc(search)}" placeholder="Código, nome ou e-mail" maxlength="80" aria-label="Buscar pedidos"><button class="button me-ghost" type="submit">Buscar</button></form></div>
${data.orders.length?`<div class="adm-card adm-table-card"><table class="adm-table"><thead><tr><th>Pedido</th><th>Data</th><th>Cliente</th><th>Peças</th><th>Total</th><th>Situação</th></tr></thead><tbody>${data.orders.map(orderRowHTML).join('')}</tbody></table></div>${data.orders.length>=limit?'<button type="button" class="button me-ghost adm-more" id="adm-more">Carregar mais</button>':''}`:`<div class="adm-card adm-empty"><h2>${search?'Nenhum pedido encontrado':status?`Nenhum pedido em "${esc(STATUS_LABEL[status])}"`:'Nenhum pedido ainda'}</h2><p>Quando alguém comprar na loja, o pedido aparece aqui.</p></div>`}`;
  $('#adm-search',main).addEventListener('submit',e=>{e.preventDefault();const q=e.target.elements.namedItem('q').value.trim();navigate(`/${adminBase()}?aba=pedidos${status?`&situacao=${status}`:''}${q?`&busca=${encodeURIComponent(q)}`:''}`);});
  $('#adm-more',main)?.addEventListener('click',()=>{limit+=50;load();});
  $('#adm-sender-btn',main).addEventListener('click',()=>senderForm($('#adm-sender',main),$('#adm-sender-btn',main)));
  const toggle=(code,force)=>{const safe=String(code).replace(/["\\]/g,''),row=$(`.adm-order[data-code="${safe}"]`,main),det=$(`.adm-detail[data-detail="${safe}"]`,main);if(!row||!det)return;const show=force??det.hidden;det.hidden=!show;row.classList.toggle('on',show);$('[data-open]',row).setAttribute('aria-expanded',String(show));open=show?code:null;};
  $$('.adm-order',main).forEach(r=>r.addEventListener('click',()=>toggle(r.dataset.code)));
  $$('.adm-detail',main).forEach(r=>r.addEventListener('click',async e=>{
   const code=r.dataset.detail,lb=e.target.closest('[data-label]'),at=e.target.closest('[data-attach]');
   if(at){at.disabled=true;try{const url=await adminDesignURL(at.dataset.attach);showInfo('Imagem do cliente',`<p><img src="${esc(url)}" alt="Imagem enviada pelo cliente" style="max-width:100%;height:auto;background:repeating-conic-gradient(#eee 0 25%,#fff 0 50%) 0 0/16px 16px"></p><p><a class="adm-link" href="${esc(url)}" target="_blank" rel="noopener">Abrir em tamanho original ↗</a> · o link vale 10 minutos</p>`);}catch(error){toast(error.message);}at.disabled=false;return;}
   if(lb){const o=lastOrders.find(x=>x.code===code);
    if(!await ask({title:'Comprar etiqueta',text:`A etiqueta de <strong>${esc(o?.shipping_label||'frete')}</strong> do pedido <strong>${esc(code)}</strong> é paga com o saldo da carteira do Melhor Envio${Number.isInteger(o?.quoted_cents)?` (cotada em ${money(o.quoted_cents)})`:''}. Depois o pedido fica como “Enviado” e o cliente recebe o rastreio por e-mail.`,ok:'Comprar e gerar',cancel:'Voltar'}))return;
    lb.disabled=true;lb.textContent='Gerando etiqueta…';
    try{const out=await adminMakeLabel(code);toast(out.emailed?'Etiqueta pronta. O cliente recebeu o rastreio por e-mail.':'Etiqueta pronta.');open=code;await load();adminBadges();}
    catch(error){toast(error.message);lb.disabled=false;lb.textContent='Comprar e gerar etiqueta';}
    return;}
   const to=e.target.closest('[data-to]')?.dataset.to;if(!to)return;
   if(to==='cancelado'&&!await ask({title:'Cancelar pedido',text:`O pedido <strong>${esc(code)}</strong> sai das vendas e do financeiro.`,ok:'Cancelar pedido',cancel:'Voltar',danger:true}))return;
   try{await adminSetOrderStatus(code,to);toast(`Pedido ${code}: ${STATUS_LABEL[to]}.`);open=code;await load();adminBadges();}catch(error){toast(error.message);}
  }));
  if(open)toggle(open,true);
 };
 await load();
}

// Peças e custos: custo por peça (camiseta + impressão) e, nas peças de marca, o preço base da duavesso
async function adminPieces(main){
 const data=await adminListProductFinance();if(!adminStill('pecas'))return;
 const split=(price,cost,base,brand)=>{const brandPart=brand&&base?Math.max(0,price-base):0;return {brandPart,duav:price-cost-brandPart};};
 const row=p=>{const s=split(p.price_cents,p.unit_cost_cents,p.brand_base_cents,p.brand_slug);
  return `<tr data-id="${esc(p.id)}" data-price="${p.price_cents}" data-brand="${p.brand_slug?'1':''}"${p.active?'':' class="is-off"'}><td><b>${esc(p.name)}</b><small>${p.brand_name?esc(p.brand_name):'duavesso'}${p.active?'':' · fora do catálogo'}</small></td><td><label class="adm-money"><span>R$</span><input inputmode="decimal" name="price" value="${centsInput(p.price_cents)}" aria-label="Preço de venda: ${esc(p.name)}"></label></td>
<td><label class="adm-money"><span>R$</span><input inputmode="decimal" name="cost" value="${centsInput(p.unit_cost_cents)}" placeholder="0,00" aria-label="Custo por peça: ${esc(p.name)}"></label></td>
<td>${p.brand_slug?`<label class="adm-money"><span>R$</span><input inputmode="decimal" name="base" value="${centsInput(p.brand_base_cents)}" placeholder="0,00" aria-label="Preço base da marca: ${esc(p.name)}"></label>`:'<span class="adm-na">não se aplica</span>'}</td>
<td data-k="brand">${p.brand_slug?(p.brand_base_cents?money(s.brandPart):'<span class="adm-na">defina o preço base</span>'):'<span class="adm-na">não se aplica</span>'}</td><td data-k="duav"><b>${money(s.duav)}</b></td><td><button type="button" class="button me-ghost" data-save>Salvar</button></td></tr>`;};
 main.innerHTML=`<header class="adm-top"><div><h1>Peças e custos</h1><p class="adm-sub">O preço de venda (muda no site na hora), o custo de cada peça (camiseta + impressão) e, nas peças de marca, o preço base da duavesso: a marca fica com a diferença entre o preço de venda e o preço base. Esses valores ficam congelados em cada pedido no momento em que ele é marcado como pago.</p></div></header>
<div class="adm-card adm-table-card"><table class="adm-table adm-pieces"><thead><tr><th>Peça</th><th>Preço de venda</th><th>Custo por peça</th><th>Preço base da marca</th><th>Parte da marca</th><th>Fica com a duavesso</th><th><span class="sr-only">Salvar</span></th></tr></thead><tbody>${data.products.map(row).join('')}
<tr data-custom><td><b>Peça personalizada</b><small>estúdio · o preço varia</small></td><td><span class="adm-na">varia</span></td><td><label class="adm-money"><span>R$</span><input inputmode="decimal" name="cost" value="${centsInput(data.custom_unit_cost_cents)}" placeholder="0,00" aria-label="Custo de uma peça personalizada"></label></td><td><span class="adm-na">não se aplica</span></td><td><span class="adm-na">não se aplica</span></td><td><span class="adm-na">varia</span></td><td><button type="button" class="button me-ghost" data-save>Salvar</button></td></tr></tbody></table></div>`;
 const values=tr=>({price:$('[name=price]',tr)?parseMoney($('[name=price]',tr).value):null,cost:parseMoney($('[name=cost]',tr)?.value)||0,base:$('[name=base]',tr)?parseMoney($('[name=base]',tr).value):null});
 $$('tr[data-id]',main).forEach(tr=>tr.addEventListener('input',()=>{const v=values(tr),s=split(v.price||+tr.dataset.price,v.cost,v.base,tr.dataset.brand);
  if(tr.dataset.brand)$('[data-k=brand]',tr).innerHTML=v.base?money(s.brandPart):'<span class="adm-na">defina o preço base</span>';
  $('[data-k=duav]',tr).innerHTML=`<b>${money(s.duav)}</b>`;}));
 $$('[data-save]',main).forEach(b=>b.addEventListener('click',async()=>{
  const tr=b.closest('tr'),v=values(tr);b.disabled=true;
  try{if(tr.dataset.custom!==undefined){await adminSetCustomCost(v.cost);toast('Custos salvos.');}
   else{
    if(!v.price||v.price<100){toast('Preço de venda inválido.');return;}
    const newPrice=v.price!==+tr.dataset.price;
    if(newPrice){await adminSetProductPrice(tr.dataset.id,v.price);tr.dataset.price=v.price;}
    await adminSetProductFinance(tr.dataset.id,v.cost,v.base||null);toast(newPrice?'Preço e custos salvos. O site já mostra o preço novo.':'Custos salvos.');}}
  catch(error){toast(error.message);}finally{b.disabled=false;}
 }));
}

// Financeiro: livro caixa do período, com comparação, gráfico, categorias, repasses e lançamentos
const FIN_CATS={in:['Venda por fora','Aporte','Outras entradas'],out:['Produção','Frete','Embalagem','Anúncios','Taxas e tarifas','Ferramentas','Impostos','Repasse a marcas','Outras saídas']};
const FIN_METHODS=['Pix','Cartão','Dinheiro','Boleto','Transferência','Outro'];
const FIN_PRESETS=[['7','7 dias'],['30','30 dias'],['90','90 dias'],['365','12 meses']];
// Custo do produto no lançamento de venda: itens (qtd × valor) → custo, e o que sobra da venda é lucro
const COST_KEY='duavesso-custos-venda';
const COST_DEFAULT=[{n:'Camiseta lisa',u:2699},{n:'Estampa / DTF',u:0},{n:'Embalagem',u:0},{n:'Etiqueta da peça',u:0},{n:'Tag',u:0},{n:'Papel seda personalizado',u:0},{n:'Frete subsidiado',u:2880,q:1}];
const costTpl=()=>{try{const t=JSON.parse(localStorage.getItem(COST_KEY));if(Array.isArray(t)&&t.length)return t;}catch{}return COST_DEFAULT.map(x=>({...x}));};
const brl=c=>'R$ '+((c||0)/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
function openEntryForm({brands=[],kind='in',category='',brand='',amount=0}={}){
 const d=document.createElement('dialog');d.className='fin-dialog';d.setAttribute('aria-labelledby','fin-title');
 const opts=(k,keep)=>FIN_CATS[k].map(c=>`<option${c===keep?' selected':''}>${c}</option>`).join('');
 d.innerHTML=`<div class="dialog-heading"><h2 id="fin-title">Novo lançamento</h2><button type="button" class="icon-button" data-close aria-label="Fechar">×</button></div>
<form class="fin-form"><div class="fin-kind" role="radiogroup" aria-label="Tipo de lançamento"><label><input type="radio" name="kind" value="in"${kind==='in'?' checked':''}><span>Entrada</span></label><label><input type="radio" name="kind" value="out"${kind==='out'?' checked':''}><span>Saída</span></label></div>
<div class="field-row"><label><span class="fin-amount-l">${kind==='in'?'Valor da venda':'Valor'}</span><span class="adm-money"><span>R$</span><input name="amount" inputmode="decimal" required placeholder="0,00" value="${centsInput(amount)}" autocomplete="off"></span></label><label>Data<input type="date" name="on" required value="${brDay()}" min="2020-01-01" max="${brDay(366)}"></label></div>
<div class="field-row"><label>Categoria<select name="category" required>${opts(kind,category)}</select></label><label>Forma de pagamento<select name="method">${FIN_METHODS.map(m=>`<option>${m}</option>`).join('')}</select></label></div>
<label class="fin-brand"${category==='Repasse a marcas'?'':' hidden'}>Marca do repasse<select name="brand"><option value="">Escolha a marca</option>${brands.map(b=>`<option value="${esc(b.slug)}"${b.slug===brand?' selected':''}>${esc(b.name)}</option>`).join('')}</select></label>
<section class="fin-cost"${kind==='in'?'':' hidden'}><div class="fin-cost-h"><div><strong>Custo do produto</strong><small>Quantidade × valor de cada item. O que sobrar da venda é o lucro.</small></div><b class="fin-cost-avg"></b></div>
<label class="fin-cost-pcs">Peças vendidas<input name="pcs" type="number" min="1" max="9999" value="1" inputmode="numeric"></label>
<div class="fin-cost-list"></div><button type="button" class="text-link fin-cost-add">+ Adicionar custo</button>
<div class="fin-result"><div><small>Venda</small><b class="r-sale">R$ 0,00</b></div><div><small>Custo</small><b class="r-cost">R$ 0,00</b></div><div class="r-profit-box"><small>Lucro</small><b class="r-profit">R$ 0,00</b><em class="r-margin"></em></div></div>
<label class="fin-check"><input type="checkbox" name="costout" checked><span>Lançar o custo também como saída (Produção), pra o caixa mostrar só o lucro</span></label></section>
<label>Descrição<input name="description" maxlength="200" placeholder="Ex.: feira do Centro, 3 camisetas" autocomplete="off"></label>
<button type="submit" class="button button-blue">Salvar lançamento</button></form>`;
 document.body.append(d);d.showModal();
 const form=$('.fin-form',d),f=n=>form.elements.namedItem(n),kindNow=()=>form.querySelector('input[name=kind]:checked').value,close=()=>d.remove();
 const rows=costTpl();
 const pcs=()=>Math.max(1,parseInt(f('pcs').value)||1);
 const costOf=()=>rows.reduce((a,r)=>a+(r.q??pcs())*(r.u||0),0);
 const isSale=()=>kindNow()==='in'&&f('category').value==='Venda por fora';
 const drawRows=()=>{$('.fin-cost-list',d).innerHTML=rows.map((r,i)=>`<div class="fin-cost-row" data-i="${i}"><input class="c-name" value="${esc(r.n)}" maxlength="40" aria-label="Item de custo"><input class="c-q" type="number" min="0" value="${r.q??pcs()}" aria-label="Quantidade" title="${r.q==null?'Acompanha as peças vendidas':'Quantidade própria'}"><span class="x">×</span><span class="adm-money"><span>R$</span><input class="c-u" inputmode="decimal" value="${centsInput(r.u)||'0'}" aria-label="Valor unitário"></span><b class="c-t">${brl((r.q??pcs())*(r.u||0))}</b><button type="button" class="icon-button c-del" aria-label="Remover ${esc(r.n)}">×</button></div>`).join('');calc();};
 const calc=()=>{const sale=parseMoney(f('amount').value)||0,cost=costOf(),pr=sale-cost;
  rows.forEach((r,i)=>{const el=$(`.fin-cost-row[data-i="${i}"] .c-t`,d);if(el)el.textContent=brl((r.q??pcs())*(r.u||0));});
  $('.fin-cost-avg',d).textContent=brl(Math.round(cost/pcs()))+'/pç';$('.r-sale',d).textContent=brl(sale);$('.r-cost',d).textContent=brl(cost);
  $('.r-profit',d).textContent=(pr<0?'− ':'')+brl(Math.abs(pr));$('.r-profit-box',d).classList.toggle('neg',pr<0);
  $('.r-margin',d).textContent=sale?`${Math.round(pr/sale*100)}% da venda`:'';};
 const save=()=>{try{localStorage.setItem(COST_KEY,JSON.stringify(rows));}catch{}};
 const showCost=()=>{$('.fin-cost',d).hidden=!isSale();$('.fin-amount-l',d).textContent=kindNow()==='in'?'Valor da venda':'Valor';};
 drawRows();
 const sync=()=>{const sel=f('category'),keep=sel.value;sel.innerHTML=opts(kindNow(),keep);$('.fin-brand',d).hidden=sel.value!=='Repasse a marcas';showCost();};
 form.addEventListener('change',e=>{if(e.target.name==='kind'||e.target.name==='category')sync();});
 form.addEventListener('input',e=>{const t=e.target,row=t.closest('.fin-cost-row');
  if(t.name==='pcs'){$$('.fin-cost-row',d).forEach(el=>{const r=rows[+el.dataset.i];if(r.q==null)$('.c-q',el).value=pcs();});}
  if(row){const r=rows[+row.dataset.i];if(t.classList.contains('c-name'))r.n=t.value;if(t.classList.contains('c-u'))r.u=parseMoney(t.value)||0;if(t.classList.contains('c-q'))r.q=Math.max(0,parseInt(t.value)||0);}
  calc();});
 d.addEventListener('click',e=>{const del=e.target.closest('.c-del');if(del){rows.splice(+del.closest('.fin-cost-row').dataset.i,1);drawRows();}
  if(e.target.closest('.fin-cost-add')){rows.push({n:'Novo custo',u:0});drawRows();$('.fin-cost-row:last-child .c-name',d).select();}});
 showCost();
 d.addEventListener('click',e=>{if(e.target.closest('[data-close]'))close();});
 d.addEventListener('cancel',e=>{e.preventDefault();close();});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!form.reportValidity())return;
  const cents=parseMoney(f('amount').value);if(!cents||cents<=0){toast('Digite um valor maior que zero.');f('amount').focus();return;}
  const cat=f('category').value;if(cat==='Repasse a marcas'&&!f('brand').value){toast('Escolha a marca do repasse.');f('brand').focus();return;}
  const btn=$('button[type=submit]',form);btn.disabled=true;btn.textContent='Salvando…';
  try{
   const sale=isSale(),cost=sale?costOf():0,desc=f('description').value.trim();
   const info=sale&&cost?`${desc?desc+' · ':''}${pcs()} pç · custo ${brl(cost)} · lucro ${brl(cents-cost)}`:desc;
   await adminAddEntry({kind:kindNow(),category:cat,amount:cents,on:f('on').value,method:f('method').value,description:info.slice(0,200),brand:cat==='Repasse a marcas'?f('brand').value:null});
   if(sale)save();
   if(sale&&cost>0&&f('costout').checked)await adminAddEntry({kind:'out',category:'Produção',amount:cost,on:f('on').value,method:f('method').value,description:`Custo do produto: ${pcs()} pç${desc?' · '+desc:''}`.slice(0,200),brand:null});
   close();toast(sale&&cost?`Lançamento salvo. Lucro: ${brl(cents-cost)}`:'Lançamento salvo.');if(shownView==='admin')renderAdminPage();
  }catch(error){toast(error.message);btn.disabled=false;btn.textContent='Salvar lançamento';}
 });
 f('amount').focus();
}
// Planilha (CSV com ; e vírgula decimal, que o Excel e o Google Planilhas em português abrem direto)
function downloadCSV(name,rows){
 const cell=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return /[;"\n\r]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;};
 const csv='﻿'+rows.map(r=>r.map(cell).join(';')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download=name;
 document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
}
async function adminFinance(main){
 const qs=new URLSearchParams(location.search),custom=/^\d{4}-\d{2}-\d{2}$/.test(qs.get('de')||'')&&/^\d{4}-\d{2}-\d{2}$/.test(qs.get('ate')||'');
 const preset=custom?'':(FIN_PRESETS.some(([k])=>k===qs.get('periodo'))?qs.get('periodo'):'30');
 const to=custom?qs.get('ate'):brDay(),from=custom?qs.get('de'):brDay(-(+preset-1)),days=daysBetween(from,to);
 const [rep,brands,bal]=await Promise.all([adminFinanceReport(from,to),adminListBrands().catch(()=>[]),adminBalance().catch(()=>null)]);
 if(!adminStill('financeiro'))return;
 const cur=rep.current,prev=rep.previous,margin=cur.in?Math.round(cur.profit/cur.in*100):0;
 const owing=rep.to_pay_brands.filter(b=>b.due>0),due=owing.reduce((s,b)=>s+(+b.due),0);
 const groups=rep.series.map(s=>({label:bucketLabel(s.start,rep.bucket),title:bucketTitle(s.start,rep.bucket),values:[+s.in,+s.out],extra:[['Lucro',money(s.in-s.out)]]}));
 main.innerHTML=`<header class="adm-top"><div><h1>Financeiro</h1><p class="adm-sub">${longDate(from)} a ${longDate(to)} · comparado com os ${days} dias anteriores</p></div><div class="adm-top-acts"><button type="button" class="button me-ghost" id="fin-csv">Exportar planilha</button><button type="button" class="button button-blue" id="fin-new">+ Novo lançamento</button></div></header>
<div class="adm-filters"><div class="adm-seg" role="group" aria-label="Período">${FIN_PRESETS.map(([k,l])=>`<a class="${k===preset?'on':''}" href="${adminBase()}?aba=financeiro&periodo=${k}"${k===preset?' aria-current="true"':''}>${l}</a>`).join('')}</div>
<form class="adm-range" id="fin-range"><label>De<input type="date" name="de" value="${from}" required></label><label>Até<input type="date" name="ate" value="${to}" required></label><button class="button me-ghost" type="submit">Aplicar</button></form></div>
${bal?balanceHTML(bal):''}<div class="adm-kpis">${kpiHTML('Entradas',money(cur.in),deltaHTML(cur.in,prev.in))}${kpiHTML('Saídas',money(cur.out),deltaHTML(cur.out,prev.out,{upGood:false}))}${kpiHTML('Lucro líquido',money(cur.profit),deltaHTML(cur.profit,prev.profit)+(cur.in?` <span class="adm-vs">· margem ${margin}%</span>`:''))}${kpiHTML('A repassar às marcas',money(due),`<span class="adm-vs">${owing.length?plural(owing.length,'marca','marcas'):'nada pendente'}</span>`)}</div>
<div class="adm-kpis adm-kpis-sm">${kpiHTML('Vendas pagas na loja',money(cur.site_in),`<span class="adm-vs">${plural(+cur.orders,'pedido','pedidos')} · ${plural(+cur.pieces,'peça','peças')}</span>`)}${kpiHTML('Margem estimada das vendas',money(cur.est_margin),`<span class="adm-vs">vendas − custo das peças (${money(cur.piece_cost)}) − parte das marcas (${money(cur.brand_share)})</span>`)}${kpiHTML('Aguardando pagamento',money(rep.pending.cents),`<span class="adm-vs">${plural(+rep.pending.orders,'pedido','pedidos')}, fora da conta</span>`)}</div>
<div class="adm-row2"><section class="adm-card"><h2>Entradas e saídas</h2>${columnsChart({label:'Entradas e saídas no período',groups,series:[{name:'Entradas',color:VIZ.in},{name:'Saídas',color:VIZ.out}],format:money,axis:axisMoney})}</section>
<section class="adm-card"><h2>Para onde foi o dinheiro</h2>${hbars(rep.out_by_category.map(c=>({label:c.category,value:+c.cents})),money,VIZ.out)}<h2 class="adm-gap">De onde veio</h2>${hbars(rep.in_by_source.map(c=>({label:c.source,value:+c.cents})),money)}</section></div>
${rep.to_pay_brands.length?`<section class="adm-card"><h2>Repasses às marcas</h2><table class="adm-table"><thead><tr><th>Marca</th><th>Ganhou nas vendas pagas</th><th>Já repassado</th><th>A repassar</th><th><span class="sr-only">Ação</span></th></tr></thead><tbody>${rep.to_pay_brands.map(b=>`<tr><td><b>${esc(b.name)}</b></td><td>${money(b.earned)}</td><td>${money(b.paid)}</td><td><b>${money(b.due)}</b></td><td>${b.due>0?`<button type="button" class="button me-ghost" data-repasse="${esc(b.slug)}" data-due="${+b.due}">Registrar repasse</button>`:''}</td></tr>`).join('')}</tbody></table></section>`:''}
<section class="adm-card"><div class="adm-card-head"><h2>Lançamentos</h2><small>${plural(rep.entries.length,'lançamento','lançamentos')} no período</small></div>${rep.entries.length?`<div class="adm-scroll"><table class="adm-table adm-entries"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Forma</th><th>Origem</th><th class="num">Valor</th><th><span class="sr-only">Apagar</span></th></tr></thead><tbody>${rep.entries.map(e=>`<tr><td>${shortDate(e.on)}</td><td>${esc(e.description||'—')}${e.brand_name?`<small>${esc(e.brand_name)}</small>`:''}</td><td>${esc(e.category)}</td><td>${esc(e.method||'')}</td><td><span class="pill ${e.source==='site'?'paid':'off'}">${e.source==='site'?'Loja':'Manual'}</span></td><td class="num ${e.kind==='in'?'pos':'neg'}">${e.kind==='in'?'+':'−'} ${money(e.amount_cents)}</td><td>${e.source==='manual'?`<button type="button" class="ad-x" data-del="${e.id}" aria-label="Apagar o lançamento: ${esc(e.description||e.category)}">×</button>`:''}</td></tr>`).join('')}</tbody></table></div>`:'<p class="viz-empty">Nenhum lançamento neste período. Use "+ Novo lançamento" para registrar vendas por fora, custos e repasses.</p>'}</section>`;
 wireCharts(main);
 $('#fin-range',main).addEventListener('submit',e=>{e.preventDefault();const f=e.target.elements,de=f.namedItem('de').value,ate=f.namedItem('ate').value;if(!de||!ate||ate<de){toast('Escolha um período válido: a data final depois da inicial.');return;}navigate(`/${adminBase()}?aba=financeiro&de=${de}&ate=${ate}`);});
 $('#fin-new',main).addEventListener('click',()=>openEntryForm({brands}));
 $$('[data-repasse]',main).forEach(b=>b.addEventListener('click',()=>openEntryForm({brands,kind:'out',category:'Repasse a marcas',brand:b.dataset.repasse,amount:+b.dataset.due})));
 $$('[data-del]',main).forEach(b=>b.addEventListener('click',async()=>{if(!await ask({title:'Apagar lançamento',text:'Ele sai do financeiro e não dá para desfazer.',ok:'Apagar',danger:true}))return;try{await adminDeleteEntry(+b.dataset.del);toast('Lançamento apagado.');renderAdminPage();}catch(error){toast(error.message);}}));
 $('#fin-csv',main).addEventListener('click',()=>downloadCSV(`duavesso-financeiro-${from}-a-${to}.csv`,[['Data','Tipo','Categoria','Descrição','Forma','Origem','Marca','Valor (R$)'],...rep.entries.map(e=>[longDate(e.on),e.kind==='in'?'Entrada':'Saída',e.category,e.description||'',e.method||'',e.source==='site'?'Loja':'Manual',e.brand_name||'',(e.amount_cents/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false})])]));
 if(qs.get('novo')){history.replaceState(history.state,'',`/${adminBase()}?aba=financeiro${custom?`&de=${from}&ate=${to}`:`&periodo=${preset}`}`);openEntryForm({brands});}
}

// Pedidos de marca: a fila do formulário "Quero minha marca na duavesso"
async function adminApplications(main){
 const apps=await appsList();if(!adminStill('pedidos-de-marca'))return;
 main.innerHTML=`<header class="adm-top"><div><h1>Pedidos de marca</h1><p class="adm-sub">Quem preencheu "Quero minha marca na duavesso" na página de marcas. Para aprovar, use Criar marca: a pessoa precisa ter conta na loja.</p></div></header>${apps.length?adminAppsHTML(apps):'<div class="adm-card adm-empty"><h2>Nenhum pedido ainda</h2><p>Quando alguém pedir para ter a marca na duavesso, o pedido aparece aqui.</p></div>'}`;
 $$('.ad-app',main).forEach(r=>r.addEventListener('click',async e=>{
  const a=apps.find(x=>String(x.id)===r.dataset.app),act=e.target.closest('[data-app-act]')?.dataset.appAct;if(!a||!act)return;
  if(act==='create'){adminPrefill={email:a.email,name:a.brand_name};navigate('/'+adminBase()+'?aba=marcas');return;}
  if(act==='declined'&&!await ask({title:'Recusar pedido de marca',text:`Recusar o pedido da <strong>${esc(a.brand_name)}</strong>?`,ok:'Recusar',danger:true}))return;
  try{await adminSetApplicationStatus(a.id,act);toast('Pedido atualizado.');renderAdminPage();}catch(error){toast(error.message);}
 }));
}

// Marcas: criar marca parceira, donos, plano, suspender e excluir
async function adminBrands(main){
 const [brands,apps]=await Promise.all([adminListBrands(),appsList()]);
 if(!adminStill('marcas'))return;
 const owners=b=>b.owners?.length?b.owners.map(o=>`<span class="ad-owner">${esc(o.name||o.email)}<small>${esc(o.email)}</small><button type="button" class="ad-x" data-act="rm-owner" data-email="${esc(o.email)}" aria-label="Tirar ${esc(o.email)} da marca">×</button></span>`).join(''):'<small class="ad-none">Sem dono ainda</small>';
 main.innerHTML=`<header class="adm-top"><div><h1>Marcas parceiras</h1><p class="adm-sub">${brands.filter(b=>b.status==='active').length} publicadas · ${brands.filter(b=>b.status!=='active').length} suspensas</p></div></header>
<form class="ad-add" id="ad-add"><label>E-mail da conta<input type="email" name="email" required maxlength="120" placeholder="dono@marca.com.br"></label><label>Nome da marca<input name="name" required maxlength="60" placeholder="Nome que aparece na loja"></label><label>Endereço<input name="slug" required maxlength="40" pattern="[a-z0-9-]{2,40}" placeholder="nome-da-marca"></label><button type="submit" class="button button-blue">Tornar Marca Parceira</button><p class="helper">A pessoa precisa ter criado a conta na loja. Se o endereço já existe (como as marcas antigas), a conta vira dona dessa marca.</p><p class="helper ad-twin" id="ad-twin" role="status" hidden></p></form>
<div class="ad-list">${brands.map(b=>`<article class="ad-row" data-slug="${esc(b.slug)}"><span class="ad-logo" style="${themeCSS(b.theme)}">${b.logo_path?`<img src="${esc(brandAssetURL(b.logo_path))}" alt="">`:esc(b.name.slice(0,4))}</span><div class="ad-main"><b>${esc(b.name)}</b><small>/marcas/${esc(b.slug)} · ${b.products} ${b.products===1?'peça':'peças'}</small><div class="ad-owners">${owners(b)}</div></div><div class="ad-state">${STATUS_PILL(b)}<label class="ad-ed">Edição<select data-edition-of="${esc(b.slug)}"><option value="">Nenhuma</option>${EDITIONS.map(e=>`<option value="${e.slug}"${e.slug===b.edition?' selected':''}>${esc(e.name)}</option>`).join('')}${b.edition&&!EDITIONS.some(e=>e.slug===b.edition)?`<option value="${esc(b.edition)}" selected>${esc(editionName(b.edition))}</option>`:''}</select></label>${b.plan==='paid'&&b.paid_at?`<small>Pago em ${new Date(b.paid_at).toLocaleDateString('pt-BR')}${b.paid_note?` · ${esc(b.paid_note)}`:''}</small>`:''}</div><div class="ad-acts"><a class="button me-ghost" href="/marcas/${esc(b.slug)}" target="_blank" rel="noopener">Ver loja</a><a class="button me-ghost" href="minha-marca?marca=${esc(b.slug)}">Editar página</a><a class="button me-ghost" href="minha-marca?marca=${esc(b.slug)}&aba=vendas">Vendas</a><button type="button" class="button me-ghost" data-act="add-owner">Adicionar dono</button><button type="button" class="button me-ghost" data-act="plan">${b.plan==='paid'?'Voltar ao grátis':'Marcar plano pago (R$ 400)'}</button><button type="button" class="button me-ghost ${b.status==='active'?'ad-danger':''}" data-act="status">${b.status==='active'?'Suspender':'Reativar'}</button><button type="button" class="button me-ghost ad-danger" data-act="delete">Excluir loja</button></div></article>`).join('')}</div>`;
 const slugify=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40),flat=s=>slugify(s).replace(/-/g,'');
 $('#ad-add',main).addEventListener('input',e=>{const slugEl=e.target.form.elements.namedItem('slug');if(e.target.name==='name'&&!slugEl.dataset.touched)slugEl.value=slugify(e.target.value);if(e.target.name==='slug')e.target.dataset.touched='1';
  // Nome ou endereço igual ao de uma marca que já existe: avisa antes de criar uma cópia vazia
  const typed=flat(slugEl.value),twin=typed&&brands.find(b=>flat(b.slug)===typed||flat(b.name)===typed),hint=$('#ad-twin',main);
  hint.hidden=!twin;if(!twin)return;
  hint.innerHTML=twin.slug===slugEl.value?`Esse endereço já é da <b>${esc(twin.name)}</b>: a conta vira dona dela, nada novo é criado.`
   :`Parece a <b>${esc(twin.name)}</b>, que já existe em /marcas/${esc(twin.slug)}. Para dar um dono a ela, use <b>Adicionar dono</b> na linha dela.`;});
 $('#ad-add',main).addEventListener('submit',async e=>{e.preventDefault();const f=e.target;if(!f.reportValidity())return;
  const val=n=>f.elements.namedItem(n).value.trim();
  try{await adminCreateBrand(val('email'),val('slug'),val('name'));
   // Pedido de marca com o mesmo e-mail vira aprovado
   for(const a of apps.filter(x=>x.email===val('email').toLowerCase()&&x.status!=='approved'))await adminSetApplicationStatus(a.id,'approved').catch(()=>{});
   toast('Pronto: a conta agora é Marca Parceira e já vê a aba Minha Marca.');renderAdminPage();}catch(error){toast(error.message);}});
 if(adminPrefill){
  const f=$('#ad-add',main),fe=n=>f.elements.namedItem(n);fe('email').value=adminPrefill.email;fe('name').value=adminPrefill.name;adminPrefill=null;
  fe('name').dispatchEvent(new Event('input',{bubbles:true}));fe('slug').focus();
  toast('Confira o endereço e clique em Tornar Marca Parceira. A pessoa precisa ter conta na loja.');
 }
 $$('[data-edition-of]',main).forEach(sel=>sel.addEventListener('change',async()=>{
  const b=brands.find(x=>x.slug===sel.dataset.editionOf);sel.disabled=true;
  try{await adminSetBrandEdition(b.slug,sel.value);b.edition=sel.value||null;brandsLoaded=null;toast(sel.value?`${b.name} agora está na ${editionName(sel.value)}.`:`${b.name} saiu das edições.`);}
  catch(error){toast(/admin_set_brand_edition|PGRST202|Could not find/.test(error.message)?'Falta rodar a migração 0016 no Supabase para salvar a edição.':error.message);sel.value=b.edition||'';}
  finally{sel.disabled=false;}
 }));
 $$('.ad-row',main).forEach(r=>r.addEventListener('click',async e=>{
  const b=brands.find(x=>x.slug===r.dataset.slug),act=e.target.closest('[data-act]')?.dataset.act;if(!b||!act)return;
  let done='Atualizado.';
  try{
   if(act==='add-owner'){const email=await ask({title:'Adicionar dono',text:`A conta vai poder editar a página da <strong>${esc(b.name)}</strong>. A pessoa precisa ter criado a conta na loja.`,ok:'Adicionar',field:{label:'E-mail da conta',type:'email',placeholder:'nome@exemplo.com',required:true}});if(!email)return;await adminCreateBrand(email.trim(),b.slug,b.name);done='Pronto: essa conta agora vê a aba Minha Marca.';}
   if(act==='delete'){
    if(b.products>0){toast(`A ${b.name} tem ${b.products} ${b.products===1?'peça':'peças'} à venda. Tire as peças do catálogo antes de excluir, ou só suspenda a loja.`);return;}
    const typed=await askDeleteBrand(b.name,' Para só esconder a loja, use Suspender.');
    if(typed===null)return;
    await adminDeleteBrand(b.slug,typed);
    // As imagens vão depois: se falhar, a loja já foi excluída e os arquivos só ficam órfãos
    await adminDeleteBrandAssets(b.slug).catch(()=>0);
    done=`A ${b.name} foi excluída.`;
   }
   if(act==='status'){if(b.status==='active'&&!await ask({title:'Suspender loja',text:`A <strong>${esc(b.name)}</strong> sai do ar até você reativar. Nada é apagado.`,ok:'Suspender',danger:true}))return;await adminSetBrandStatus(b.slug,b.status==='active'?'suspended':'active');}
   if(act==='plan'){if(b.plan==='paid'){if(!await ask({title:'Voltar ao plano grátis',text:`A <strong>${esc(b.name)}</strong> volta para o plano grátis.`,ok:'Voltar ao grátis'}))return;await adminSetBrandPlan(b.slug,'free');}else{const note=await ask({title:'Marcar plano pago',text:`Plano pago da <strong>${esc(b.name)}</strong>: R$ 400, pagamento único.`,ok:'Marcar como pago',field:{label:'Como foi pago (opcional)',value:'Pix recebido'}});if(note===null)return;await adminSetBrandPlan(b.slug,'paid',note);}}
   if(act==='rm-owner'){const email=e.target.closest('[data-email]').dataset.email;if(!await ask({title:'Tirar dono',text:`<strong>${esc(email)}</strong> deixa de editar a <strong>${esc(b.name)}</strong>.`,ok:'Tirar',danger:true}))return;await adminRemoveOwner(b.slug,email);}
   toast(done);brandsLoaded=null;renderAdminPage();
  }catch(error){toast(error.message);}
 }));
}
// Vendas: cada marca (cada site) e as camisetas que mais saem no período. Só pedidos pagos entram, e os
// valores são os das peças (sem frete e antes dos descontos); o dinheiro que entrou de fato está no Financeiro.
async function adminSales(main){
 const qs=new URLSearchParams(location.search),custom=/^\d{4}-\d{2}-\d{2}$/.test(qs.get('de')||'')&&/^\d{4}-\d{2}-\d{2}$/.test(qs.get('ate')||'');
 const preset=custom?'':(FIN_PRESETS.some(([k])=>k===qs.get('periodo'))?qs.get('periodo'):'30');
 const to=custom?qs.get('ate'):brDay(),from=custom?qs.get('de'):brDay(-(+preset-1)),days=daysBetween(from,to);
 const rep=await adminSalesReport(from,to);
 if(!adminStill('vendas'))return;
 const cur=rep.current,prev=rep.previous,total=+cur.sales||0,ticket=+cur.orders?Math.round(total/+cur.orders):0,prevTicket=+prev.orders?Math.round(+prev.sales/+prev.orders):0;
 const share=v=>total?`${Math.round(+v/total*100)}%`:'0%',keeps=b=>+b.sales-(+b.brand_share)-(+b.piece_cost),pieces=n=>plural(+n,'peça','peças');
 const brandRow=b=>`<tr><td><b>${esc(b.name)}</b><small>${b.kind==='brand'?`marca parceira · /marcas/${esc(b.slug)}`:b.kind==='custom'?'criadas no estúdio':'peças da própria duavesso'}</small></td><td class="num">${+b.pieces}</td><td class="num">${+b.orders}</td><td class="num"><b>${money(+b.sales)}</b></td><td class="num">${share(b.sales)}</td><td class="num">${b.kind==='brand'?money(+b.brand_share):'<span class="adm-na">não se aplica</span>'}</td><td class="num">${money(+b.piece_cost)}</td><td class="num"><b>${money(keeps(b))}</b></td></tr>`;
 const topRow=(t,i)=>`<tr><td class="adm-rank-n">${i+1}º</td><td><b>${esc(t.name)}</b><small>${esc(t.brand_name)}</small></td><td class="num"><b>${+t.qty}</b></td><td class="num">${+t.orders}</td><td class="num">${money(+t.sales)}</td></tr>`;
 main.innerHTML=`<header class="adm-top"><div><h1>Vendas</h1><p class="adm-sub">${longDate(from)} a ${longDate(to)} · comparado com os ${days} dias anteriores. Só pedidos pagos entram, pelo valor das peças (sem frete e antes dos descontos).</p></div><div class="adm-top-acts"><button type="button" class="button me-ghost" id="sal-csv">Exportar planilha</button></div></header>
<div class="adm-filters"><div class="adm-seg" role="group" aria-label="Período">${FIN_PRESETS.map(([k,l])=>`<a class="${k===preset?'on':''}" href="${adminBase()}?aba=vendas&periodo=${k}"${k===preset?' aria-current="true"':''}>${l}</a>`).join('')}</div>
<form class="adm-range" id="sal-range"><label>De<input type="date" name="de" value="${from}" required></label><label>Até<input type="date" name="ate" value="${to}" required></label><button class="button me-ghost" type="submit">Aplicar</button></form></div>
<div class="adm-kpis">${kpiHTML('Vendido',money(total),deltaHTML(cur.sales,prev.sales))}${kpiHTML('Peças vendidas',String(+cur.pieces),deltaHTML(cur.pieces,prev.pieces))}${kpiHTML('Pedidos pagos',String(+cur.orders),deltaHTML(cur.orders,prev.orders))}${kpiHTML('Valor médio por pedido',money(ticket),deltaHTML(ticket,prevTicket))}</div>
${rep.by_brand.length?`<div class="adm-row2"><section class="adm-card"><h2>Quanto cada marca vendeu</h2>${hbars(rep.by_brand.map(b=>({label:b.name,value:+b.sales})),money)}</section>
<section class="adm-card"><h2>Tamanhos que mais saem</h2>${hbars(rep.sizes.map(s=>({label:s.size||'Sem tamanho',value:+s.qty})),pieces,VIZ.previous)}</section></div>
<section class="adm-card"><div class="adm-card-head"><h2>Cada marca no período</h2><small>fica com a duavesso = vendido − parte da marca − custo das peças</small></div><div class="adm-scroll"><table class="adm-table adm-sales"><thead><tr><th>Marca</th><th class="num">Peças</th><th class="num">Pedidos</th><th class="num">Vendido</th><th class="num">Do total</th><th class="num">Parte da marca</th><th class="num">Custo das peças</th><th class="num">Fica com a duavesso</th></tr></thead><tbody>${rep.by_brand.map(brandRow).join('')}</tbody></table></div></section>
<section class="adm-card"><div class="adm-card-head"><h2>Camisetas mais vendidas</h2><small>${plural(rep.top.length,'peça','peças')} com venda no período</small></div><div class="adm-scroll"><table class="adm-table adm-rank"><thead><tr><th>Posição</th><th>Camiseta</th><th class="num">Peças vendidas</th><th class="num">Pedidos</th><th class="num">Vendido</th></tr></thead><tbody>${rep.top.map(topRow).join('')}</tbody></table></div></section>`
 :'<div class="adm-card adm-empty"><h2>Nenhuma venda paga neste período</h2><p>As vendas entram aqui quando o pedido é marcado como pago, em Pedidos.</p></div>'}`;
 $('#sal-range',main).addEventListener('submit',e=>{e.preventDefault();const f=e.target.elements,de=f.namedItem('de').value,ate=f.namedItem('ate').value;if(!de||!ate||ate<de){toast('Escolha um período válido: a data final depois da inicial.');return;}navigate(`/${adminBase()}?aba=vendas&de=${de}&ate=${ate}`);});
 const reais=c=>(+c/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false});
 $('#sal-csv',main).addEventListener('click',()=>downloadCSV(`duavesso-vendas-${from}-a-${to}.csv`,[['Marca','Peças','Pedidos','Vendido (R$)','Parte da marca (R$)','Custo das peças (R$)','Fica com a duavesso (R$)'],...rep.by_brand.map(b=>[b.name,+b.pieces,+b.orders,reais(b.sales),reais(b.brand_share),reais(b.piece_cost),reais(keeps(b))]),[],['Posição','Camiseta','Marca','Peças vendidas','Pedidos','Vendido (R$)'],...rep.top.map((t,i)=>[i+1,t.name,t.brand_name,+t.qty,+t.orders,reais(t.sales)])]));
}

// Cupons: códigos de desconto do pagamento, com valor, compra mínima, número máximo de usos e validade
const COUPON_PILL={ativo:'ok',agendado:'paid',esgotado:'warn',pausado:'off',vencido:'off'};
const COUPON_STATE={ativo:'Ativo',agendado:'Agendado',esgotado:'Esgotado',pausado:'Pausado',vencido:'Vencido'};
const couponValue=c=>c.kind==='percent'?`${c.value}%`:money(c.value);
// As datas do cupom valem pelo dia de Brasília: começa às 0h e termina às 23h59
const brDateOf=iso=>iso?new Date(Date.parse(iso)-3*3600e3).toISOString().slice(0,10):'';
const couponValidity=c=>{const a=brDateOf(c.starts_at),b=brDateOf(c.ends_at);return a&&b?`${longDate(a)} a ${longDate(b)}`:b?`até ${longDate(b)}`:a?`a partir de ${longDate(a)}`:'<span class="adm-na">sem prazo</span>';};
function openCouponForm(coupon=null){
 const isNew=!coupon,c=coupon||{code:'',kind:'percent',value:0,min_subtotal_cents:0,max_uses:null,starts_at:null,ends_at:null,active:true,uses:0};
 const d=document.createElement('dialog');d.className='fin-dialog';d.setAttribute('aria-labelledby','cup-title');
 d.innerHTML=`<div class="dialog-heading"><h2 id="cup-title">${isNew?'Novo cupom':`Editar ${esc(c.code)}`}</h2><button type="button" class="icon-button" data-close aria-label="Fechar">×</button></div>
<form class="fin-form cup-form" novalidate><label>Código<input name="code" required maxlength="20" placeholder="Ex.: VOLTA10" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(c.code)}"${isNew?'':' readonly'}><small class="cup-hint">${isNew?'De 3 a 20 letras ou números, sem espaços. É o que o cliente digita no pagamento.':'O código não muda. Para outro código, crie um cupom novo.'}</small></label>
<div class="fin-kind" role="radiogroup" aria-label="Tipo de desconto"><label><input type="radio" name="kind" value="percent"${c.kind==='percent'?' checked':''}><span>Porcentagem</span></label><label><input type="radio" name="kind" value="fixed"${c.kind==='fixed'?' checked':''}><span>Valor em reais</span></label></div>
<div class="field-row"><label><span id="cup-vlabel">Desconto</span><span class="adm-money"><span id="cup-vunit">%</span><input name="value" inputmode="decimal" required autocomplete="off" value="${c.value?(c.kind==='percent'?c.value:centsInput(c.value)):''}"></span></label><label>Compra mínima (opcional)<span class="adm-money"><span>R$</span><input name="min" inputmode="decimal" placeholder="0,00" autocomplete="off" value="${centsInput(c.min_subtotal_cents)}"></span></label></div>
<div class="field-row"><label>Número máximo de usos<input name="max" inputmode="numeric" placeholder="Sem limite" autocomplete="off" value="${c.max_uses||''}"></label><label>Já foi usado<input value="${plural(+c.uses||0,'vez','vezes')}" disabled></label></div>
<div class="field-row"><label>Vale a partir de (opcional)<input type="date" name="from" value="${brDateOf(c.starts_at)}"></label><label>Vale até (opcional)<input type="date" name="to" value="${brDateOf(c.ends_at)}"></label></div>
<label class="cup-check"><input type="checkbox" name="active"${c.active?' checked':''}><span>Cupom ativo. Desmarque para pausar sem apagar.</span></label>
<p class="cup-msg" id="cup-msg" role="alert"></p>
<button type="submit" class="button button-blue">${isNew?'Criar cupom':'Salvar cupom'}</button></form>`;
 document.body.append(d);d.showModal();
 const form=$('.cup-form',d),f=n=>form.elements.namedItem(n),kindNow=()=>form.querySelector('input[name=kind]:checked').value,close=()=>d.remove(),msg=$('#cup-msg',d);
 const sync=()=>{const pct=kindNow()==='percent';$('#cup-vunit',d).textContent=pct?'%':'R$';$('#cup-vlabel',d).textContent=pct?'Desconto (de 1 a 90%)':'Desconto em reais';f('value').placeholder=pct?'10':'0,00';};
 sync();
 form.addEventListener('change',e=>{if(e.target.name==='kind'){f('value').value='';sync();f('value').focus();}});
 f('code').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'');});
 d.addEventListener('click',e=>{if(e.target.closest('[data-close]'))close();});
 d.addEventListener('cancel',e=>{e.preventDefault();close();});
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  const fail=(text,field)=>{msg.textContent=text;f(field).focus();};
  const code=f('code').value.trim().toUpperCase(),kind=kindNow(),raw=f('value').value.trim();
  if(!/^[A-Z0-9]{3,20}$/.test(code))return fail('O código precisa ter de 3 a 20 letras ou números, sem espaços nem acentos.','code');
  const value=kind==='percent'?(/^\d{1,2}$/.test(raw)?+raw:NaN):parseMoney(raw);
  if(kind==='percent'&&!(value>=1&&value<=90))return fail('Digite a porcentagem do desconto, de 1 a 90, sem vírgula.','value');
  if(kind==='fixed'&&!(value>0))return fail('Digite o valor do desconto em reais.','value');
  const min=parseMoney(f('min').value)||0,maxRaw=f('max').value.trim();
  if(maxRaw&&!/^[1-9]\d{0,5}$/.test(maxRaw))return fail('O número máximo de usos precisa ser um número inteiro a partir de 1. Deixe vazio para não ter limite.','max');
  const from=f('from').value,to=f('to').value;
  if(from&&to&&to<from)return fail('A validade termina antes de começar.','to');
  const btn=$('button[type=submit]',form);btn.disabled=true;btn.textContent='Salvando…';msg.textContent='';
  try{
   await adminSaveCoupon({code,kind,value,min,maxUses:maxRaw?+maxRaw:null,startsAt:from?`${from}T00:00:00-03:00`:null,endsAt:to?`${to}T23:59:59-03:00`:null,active:f('active').checked,isNew});
   close();toast(isNew?`Cupom ${code} criado.`:`Cupom ${code} salvo.`);if(shownView==='admin')renderAdminPage();
  }catch(error){msg.textContent=error.message;btn.disabled=false;btn.textContent=isNew?'Criar cupom':'Salvar cupom';}
 });
 (isNew?f('code'):f('value')).focus();
}
async function adminCoupons(main){
 const list=await adminListCoupons();if(!adminStill('cupons'))return;
 const live=list.filter(c=>c.state==='ativo').length,uses=list.reduce((s,c)=>s+(+c.uses||0),0),given=list.reduce((s,c)=>s+(+c.discount_cents||0),0);
 const row=c=>`<tr data-code="${esc(c.code)}"${c.state==='ativo'||c.state==='agendado'?'':' class="is-off"'}><td><b class="cup-code">${esc(c.code)}</b></td><td><b>${couponValue(c)}</b>${+c.min_subtotal_cents?`<small>em compras a partir de ${money(+c.min_subtotal_cents)}</small>`:''}</td>
<td>${+c.uses}${c.max_uses?` de ${+c.max_uses}<span class="cup-bar" aria-hidden="true"><i style="width:${Math.min(100,Math.round(+c.uses/+c.max_uses*100))}%"></i></span>`:'<small>sem limite de usos</small>'}</td><td>${couponValidity(c)}</td>
<td>${+c.paid_orders}${+c.discount_cents?`<small>${money(+c.discount_cents)} de desconto dado</small>`:''}</td><td><span class="pill ${COUPON_PILL[c.state]||'off'}">${COUPON_STATE[c.state]||esc(c.state)}</span></td>
<td><div class="cup-acts"><button type="button" class="button me-ghost" data-act="edit">Editar</button><button type="button" class="button me-ghost" data-act="toggle">${c.active?'Pausar':'Reativar'}</button>${+c.uses?'':'<button type="button" class="button me-ghost ad-danger" data-act="delete">Excluir</button>'}</div></td></tr>`;
 main.innerHTML=`<header class="adm-top"><div><h1>Cupons</h1><p class="adm-sub">Códigos de desconto que o cliente digita no pagamento. Cada cupom tem o seu valor e pode ter compra mínima, número máximo de usos e validade.</p></div><div class="adm-top-acts"><button type="button" class="button button-blue" id="cup-new">+ Novo cupom</button></div></header>
<div class="adm-kpis adm-kpis-sm">${kpiHTML('Cupons valendo agora',String(live),`<span class="adm-vs">de ${plural(list.length,'cupom criado','cupons criados')}</span>`)}${kpiHTML('Usos em pedidos',String(uses),'<span class="adm-vs">conta também pedido ainda não pago</span>')}${kpiHTML('Desconto dado',money(given),'<span class="adm-vs">em pedidos pagos</span>')}</div>
${list.length?`<div class="adm-card adm-table-card"><table class="adm-table adm-coupons"><thead><tr><th>Código</th><th>Desconto</th><th>Usos</th><th>Validade</th><th>Pedidos pagos</th><th>Situação</th><th><span class="sr-only">Ações</span></th></tr></thead><tbody>${list.map(row).join('')}</tbody></table></div>`
 :'<div class="adm-card adm-empty"><h2>Nenhum cupom ainda</h2><p>Crie o primeiro em "+ Novo cupom": escolha o código, o desconto e, se quiser, o número máximo de usos.</p></div>'}`;
 $('#cup-new',main).addEventListener('click',()=>openCouponForm());
 $$('tr[data-code]',main).forEach(tr=>tr.addEventListener('click',async e=>{
  const act=e.target.closest('[data-act]')?.dataset.act,c=list.find(x=>x.code===tr.dataset.code);if(!act||!c)return;
  if(act==='edit'){openCouponForm(c);return;}
  try{
   if(act==='toggle'){await adminSetCouponActive(c.code,!c.active);toast(c.active?`Cupom ${c.code} pausado.`:`Cupom ${c.code} reativado.`);}
   if(act==='delete'){if(!await ask({title:'Excluir cupom',text:`O cupom <strong>${esc(c.code)}</strong> nunca foi usado e será apagado. Não dá para desfazer.`,ok:'Excluir',danger:true}))return;await adminDeleteCoupon(c.code);toast(`Cupom ${c.code} excluído.`);}
   renderAdminPage();
  }catch(error){toast(error.message);}
 }));
}

// Acessos: quem entra no painel. Usuário e senha são contas do Supabase Auth (a senha nunca passa por aqui);
// o acesso antigo é a conta da loja pelo e-mail, que dá para desligar depois de conferir o login novo.
async function adminAccess(main){
 const list=await adminAccessList();if(!adminStill('acessos'))return;
 const users=list.filter(a=>a.username),emails=list.filter(a=>!a.username),me=list.find(a=>a.me);
 const seen=a=>a.last_sign_in_at?esc(new Date(a.last_sign_in_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})):'<span class="adm-na">nunca entrou</span>';
 const row=a=>`<tr><td><b>${esc(a.username||a.login)}</b>${a.me?' <span class="pill paid">você</span>':''}</td><td>${a.has_account?'<span class="pill ok">Conta criada</span>':'<span class="pill warn">Falta criar a conta no Supabase</span>'}</td><td>${seen(a)}</td><td class="num">${a.me?'<span class="adm-na">em uso agora</span>':`<button type="button" class="button me-ghost ad-danger" data-remove="${esc(a.login)}" data-name="${esc(a.username||a.login)}">Desligar acesso</button>`}</td></tr>`;
 const table=rows=>`<div class="adm-scroll"><table class="adm-table"><thead><tr><th>Quem</th><th>Conta</th><th>Último acesso</th><th><span class="sr-only">Ação</span></th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table></div>`;
 main.innerHTML=`<header class="adm-top"><div><h1>Acessos</h1><p class="adm-sub">Quem entra neste painel. Cada usuário é uma conta com senha própria, criada no Supabase. A senha nunca aparece aqui nem passa pela loja.</p></div></header>
<section class="adm-card"><h2>Usuário e senha (entrada pelo /admin)</h2>${users.length?table(users):'<p class="viz-empty">Nenhum usuário ainda.</p>'}
<form class="adm-access-add" id="acc-add" novalidate><label>Dar acesso a outro usuário<input name="username" required maxlength="30" placeholder="ex.: financeiro" autocapitalize="none" autocomplete="off" spellcheck="false"></label><button type="submit" class="button button-blue">Dar acesso</button>
<p class="helper">Antes, crie a conta no painel do Supabase: Authentication, Users, Add user, com o e-mail <b><span id="acc-mail">usuario</span>@admin.duavesso.invalid</b>, a senha que você escolher e a opção Auto Confirm User ligada. Depois digite só o usuário aqui.</p></form></section>
${emails.length?`<section class="adm-card"><h2>Acesso antigo, pela conta da loja</h2><p class="adm-sub adm-gap-b">Estas contas entram na loja com o e-mail e abrem o painel em /painel. Depois de conferir que o seu usuário e a sua senha funcionam no /admin, desligue este acesso.</p>${table(emails)}</section>`:''}
${ADMIN_AREA&&me?.username?`<section class="adm-card"><h2>Trocar a minha senha</h2><form class="adm-pass" id="acc-pass" novalidate><label>Nova senha<input type="password" name="password" required minlength="10" maxlength="200" autocomplete="new-password"></label><label>Repita a nova senha<input type="password" name="again" required maxlength="200" autocomplete="new-password"></label><button type="submit" class="button me-ghost">Trocar senha</button><p class="helper">Pelo menos 10 caracteres, com letras e números. Se esquecer a senha, apague a conta no Supabase e crie de novo com o mesmo e-mail: o acesso volta.</p></form></section>`:''}`;
 const add=$('#acc-add',main);
 add.elements.namedItem('username').addEventListener('input',e=>{e.target.value=e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g,'');$('#acc-mail',main).textContent=e.target.value||'usuario';});
 add.addEventListener('submit',async e=>{e.preventDefault();const name=add.elements.namedItem('username').value.trim();
  if(!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(name)){toast('Usuário inválido: use de 3 a 30 letras minúsculas, números, ponto, hífen ou sublinhado.');return;}
  try{await adminAccessAdd(name);toast(`Pronto: ${name} já entra pelo /admin.`);renderAdminPage();}catch(error){toast(error.message);}});
 $$('[data-remove]',main).forEach(b=>b.addEventListener('click',async()=>{
  if(!await ask({title:'Desligar acesso',text:`<strong>${esc(b.dataset.name)}</strong> deixa de entrar no painel. A conta continua existindo, só perde o acesso de administrador.`,ok:'Desligar acesso',danger:true}))return;
  try{await adminAccessRemove(b.dataset.remove);toast('Acesso desligado.');renderAdminPage();}catch(error){toast(error.message);}}));
 $('#acc-pass',main)?.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,pass=f.elements.namedItem('password').value;
  if(pass.length<10||!/[A-Za-z]/.test(pass)||!/\d/.test(pass)){toast('A senha precisa ter pelo menos 10 caracteres, com letras e números.');return;}
  if(pass!==f.elements.namedItem('again').value){toast('As duas senhas não são iguais.');return;}
  const btn=$('button',f);btn.disabled=true;
  try{await updatePassword(pass);f.reset();toast('Senha trocada.');}catch(error){toast(error.message);}finally{btn.disabled=false;}});
}
const ADMIN_VIEWS={inicio:adminHome,pedidos:adminOrders,vendas:adminSales,financeiro:adminFinance,cupons:adminCoupons,pecas:adminPieces,marcas:adminBrands,'pedidos-de-marca':adminApplications,acessos:adminAccess};

// Navegação ------------------------------------------------------------------------
// Endereços reais (pages.js) sem recarregar a página: links internos viram pushState. O produto abre
// por cima da tela em que a pessoa está; ao fechar, o endereço volta para o anterior.
let shownView=null,shownBrand,closingByRoute=false;
function setMeta(r){
 const m=pageMeta(r);document.title=m.title;
 $('meta[name="description"]')?.setAttribute('content',m.description);
 let canon=$('link[rel="canonical"]');if(!canon){canon=document.createElement('link');canon.rel='canonical';document.head.append(canon);}canon.setAttribute('href',SITE+m.path.slice(1));
}
function showView(view,brand){
 const VIEWS={shop:'#shop-view',studio:'#studio-view',paravoce:'#para-voce-view',marcas:'#marcas-view',checkout:'#checkout-view',editor:'#editor-view',admin:'#admin-view'};
 for(const [k,sel] of Object.entries(VIEWS))$(sel).hidden=k!==view;
 document.documentElement.classList.toggle('studio',view==='studio');document.documentElement.classList.toggle('checkout-mode',view==='checkout');
 shownView=view;shownBrand=brand;
 if(view==='marcas')renderMarcas(brand);
 if(view==='studio'){renderDesign();if(new URLSearchParams(location.search).get('modo')==='ideia')setMode('brief');}
 if(view==='paravoce')initParaVoce();
 if(view==='checkout')renderCheckout();
 if(view==='editor')renderEditorPage();
 if(view==='admin')renderAdminPage();
 if(view!=='shop')window.scrollTo({top:0,behavior:'instant'});
}
function route(){
 let r=parseRoute(location.pathname,location.hash);
 // Endereço que não existe (ou peça e marca que saíram): mostra a loja e avisa.
 const missing=r.notFound?'Essa página não existe.':r.product&&!PRODUCTS.some(p=>p.id===r.product)?'Essa peça não está mais à venda.':r.brand&&!findBrand(r.brand)&&!online()?'Essa marca não está mais na duavesso.':'';
 if(missing){r=parseRoute('/');r.legacy=true;toast(`${missing} Veja a coleção.`);}
 if(r.legacy)history.replaceState(history.state,'',r.path);
 const view=r.product&&shownView?shownView:r.view,brand=r.product&&shownView?shownBrand:r.brand??null;
 // Editor e painel mudam pelo endereço (?marca=, ?aba=) sem trocar de tela: redesenham sempre
 if(view!==shownView||brand!==shownBrand||view==='editor'||view==='admin')showView(view,brand);
 if(r.product)showProduct(r.product);
 else if($('#product-dialog').open){closingByRoute=true;closeDialog($('#product-dialog'));closingByRoute=false;}
 setMeta(r.product?r:{view,brand,area:r.area});
 if(r.section)requestAnimationFrame(()=>$(r.section).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}));
}
// Para você (/para-voce): a linha do "arraste e compare" e o atalho "Ver como funciona"
let pvReady=false;
function initParaVoce(){
 if(pvReady)return;pvReady=true;
 const c=$('#pv-cmp'),range=$('input',c),still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const set=v=>{v=Math.min(100,Math.max(0,+v));c.style.setProperty('--x',`${v}%`);range.value=String(Math.round(v));};
 // O controle deslizante cobre a foto inteira: clicar, arrastar (mouse ou dedo) e as setas do teclado movem a linha
 let touched=false;range.addEventListener('input',()=>{touched=true;set(range.value);});
 // A linha balança uma vez quando aparece na tela, para mostrar que dá para arrastar
 if(!still&&typeof IntersectionObserver==='function'){
  const io=new IntersectionObserver(es=>{if(!es.some(e=>e.isIntersecting))return;io.disconnect();let t=0;
   const hint=setInterval(()=>{if(touched||++t>38){clearInterval(hint);if(!touched)set(50);return;}set(50+Math.sin(t/6)*14);},16);},{threshold:.5});
  io.observe(c);
 }
 $$('[data-pv-scroll]').forEach(b=>b.addEventListener('click',()=>$(`#${b.dataset.pvScroll}`)?.scrollIntoView({behavior:still?'instant':'smooth',block:'start'})));
}
// Fotos do site: sem "Salvar imagem" no botão direito e sem arrastar a foto para fora da página (o toque
// longo do iPhone sai pelo CSS). Não impede print nem as ferramentas do navegador: só tira o atalho fácil.
// Links e textos continuam com o menu normal.
const PROTECTED_MEDIA='img,picture,video,canvas,.pv-stage,.pv-cmp';
document.addEventListener('contextmenu',e=>{if(e.target instanceof Element&&e.target.closest(PROTECTED_MEDIA)&&!e.target.closest('input,textarea,[contenteditable]'))e.preventDefault();});
// Nada da página vira "fantasma" ao arrastar (foto solta, foto dentro de link, cartão): só campos de texto
// arrastam. Soltar um arquivo no estúdio continua funcionando, porque esse arraste vem de fora da página.
document.addEventListener('dragstart',e=>{if(!(e.target instanceof Element&&e.target.closest('input,textarea,[contenteditable],[draggable="true"]')))e.preventDefault();});
function navigate(url){history.pushState({app:true},'',url);route();}
function openProduct(id){navigate(productPath(id));}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href]');
 if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target||a.hasAttribute('download'))return;
 const url=new URL(a.href,location.href);
 if(url.origin!==location.origin||!isAppPath(url.pathname))return;
 // Entrar ou sair do /admin recarrega a página: lá a sessão é outra (a de administrador), separada da loja
 if(/^\/admin(\/|$)/.test(url.pathname)!==ADMIN_AREA)return;
 // Âncora para algo desta página que não é seção da loja (ex.: pular para o conteúdo): só rola até lá.
 const target=url.pathname==='/'&&url.hash&&!['#inicio','#colecao','#sobre'].includes(url.hash)&&document.getElementById(url.hash.slice(1));
 if(target){e.preventDefault();target.setAttribute('tabindex','-1');target.focus();return;}
 if(url.pathname===location.pathname&&url.hash&&location.pathname==='/')return; // âncora na própria loja: o navegador cuida
 e.preventDefault();navigate(url.pathname+url.search+url.hash);
});
window.addEventListener('popstate',route);
window.addEventListener('hashchange',route);
// Fechou a ficha do produto: volta para o endereço de antes; se entrou direto pelo link, vai para o da tela por trás.
$('#product-dialog').addEventListener('close',()=>{
 if(closingByRoute||!parseRoute(location.pathname).product)return;
 if(history.state?.app){history.back();return;}
 const behind={view:shownView,brand:shownBrand};history.replaceState(null,'',pageMeta(behind).path);setMeta(behind);
});
window.addEventListener('storage',e=>{if(e.key===CART_KEY){cart=normalizeCart(readStored(CART_KEY,[]));updateCartCount();if($('#cart-dialog').open)renderCart();if(shownView==='checkout'){renderCheckout();toast('A sacola mudou em outra aba. Confira os itens antes de finalizar.');}}});
// A primeira navegação espera o arquivo terminar de carregar (constantes do fim, como a lista de estados).
updateCartCount();queueMicrotask(route);cookieBanner();

// Contas ------------------------------------------------------------------------
let profile=null;
const firstName=user=>(user?.name||user?.email||'').split(/[\s@]/)[0];
function renderAuthState(){
 const user=getUser();
 $('#open-auth').hidden=!!user;$('#open-account').hidden=!user;
 if(user)$('#open-account').textContent=`Olá, ${firstName(user)}`;
 $('#mobile-account').textContent=user?'Minha conta':'Entrar';
}
// No /admin, entrar ou sair (nesta aba ou em outra) troca entre a tela de login e o painel
window.addEventListener('duavesso:auth',()=>{profile=null;renderAuthState();if(ADMIN_AREA&&shownView==='admin')renderAdminPage();});
function setAuthStatus(message,kind=''){const el=$('#auth-status');el.textContent=message;el.className=`auth-status ${kind}`;}
function showAuthTab(tab){
 $$('[data-auth-tab]').forEach(b=>{const on=b.dataset.authTab===tab;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));});
 $('#login-form').hidden=tab!=='login';$('#signup-form').hidden=tab!=='signup';$('#password-form').hidden=tab!=='password';
 $('.auth-tabs').hidden=tab==='password';$('#google-signin').hidden=tab==='password';$('.auth-divider').hidden=tab==='password';
 $('#auth-title').textContent=tab==='signup'?'Criar conta':tab==='password'?'Nova senha':'Entrar';
 setAuthStatus('');
}
function openAuth(tab='login'){if(!online()){toast('Contas indisponíveis no modo offline.');return;}showAuthTab(tab);openDialog('#auth-dialog');setTimeout(()=>$(`#${tab}-form input`)?.focus(),50);}
$('#open-auth').addEventListener('click',()=>openAuth('login'));
$('#mobile-account').addEventListener('click',()=>{$('#mobile-menu').hidden=true;getUser()?showAccount():openAuth('login');});
$$('[data-auth-tab]').forEach(b=>b.addEventListener('click',()=>showAuthTab(b.dataset.authTab)));
async function busy(form,work){
 const button=$('button[type=submit]',form);button.disabled=true;
 try{await work();}catch(error){setAuthStatus(error.message,'error');}finally{button.disabled=false;}
}
$('#login-form').addEventListener('submit',e=>{
 e.preventDefault();const form=e.target;if(!form.reportValidity())return;
 busy(form,async()=>{const user=await signIn(form.elements.namedItem('email').value.trim(),form.elements.namedItem('password').value);resetPwForm(form);closeDialog($('#auth-dialog'));toast(`Bem-vindo de volta, ${firstName(user)}.`);});
});
// Senhas: mostrar/ocultar, aviso de Caps Lock, força da senha e confirmação (cadastro e nova senha)
const PW_LEVELS=['Muito fraca','Fraca','Média','Boa','Forte'];
function pwChecks(v){return {len:v.length>=8,letter:/[A-Za-zÀ-ÿ]/.test(v),number:/\d/.test(v),mix:(/[a-zà-ÿ]/.test(v)&&/[A-ZÀ-Ý]/.test(v))||/[^A-Za-zÀ-ÿ0-9]/.test(v)};}
function pwScore(v){
 if(!v)return -1;const c=pwChecks(v);
 if(/^(.)\1+$/.test(v)||/^(?:12345678|123456789|87654321|abcdefgh|qwertyui|senha123|password|duavesso)/i.test(v))return 0;
 let n=(c.len?1:0)+(c.letter&&c.number?1:0)+(c.mix?1:0)+(v.length>=12?1:0);
 if(!c.len||!c.letter||!c.number)n=Math.min(n,1);
 return Math.max(0,Math.min(4,n));
}
function updatePwMeter(form){
 const input=form.elements.namedItem('password'),meter=$('.pw-meter',form);if(!input||!meter)return;
 const v=input.value,sc=pwScore(v),c=pwChecks(v);
 meter.dataset.level=String(sc);
 $('.pw-level',meter).textContent=sc<0?'Digite uma senha':`Força: ${PW_LEVELS[sc]}`;
 $$('.pw-rules li',form).forEach(li=>li.classList.toggle('ok',!!c[li.dataset.rule]));
 updatePwMatch(form);
}
function updatePwMatch(form){
 const a=form.elements.namedItem('password'),b=form.elements.namedItem('password2'),msg=$('.pw-match',form);if(!a||!b||!msg)return;
 if(!b.value){msg.hidden=true;b.removeAttribute('aria-invalid');return;}
 const ok=a.value===b.value;msg.hidden=false;msg.className=`pw-match ${ok?'ok':'bad'}`;msg.textContent=ok?'✓ As senhas são iguais':'As senhas não são iguais';
 b.setAttribute('aria-invalid',String(!ok));
}
function pwProblem(form){
 const a=form.elements.namedItem('password'),b=form.elements.namedItem('password2'),c=pwChecks(a.value);
 if(!c.len||!c.letter||!c.number)return [a,'A senha precisa ter pelo menos 8 caracteres, com letras e números.'];
 if(pwScore(a.value)===0)return [a,'Essa senha é fácil de adivinhar. Escolha outra.'];
 if(b&&a.value!==b.value)return [b,'As duas senhas não são iguais. Confira e digite de novo.'];
 return null;
}
$$('#auth-dialog .pw-toggle').forEach(btn=>btn.addEventListener('click',()=>{
 const input=btn.parentElement.querySelector('input'),show=input.type==='password';
 input.type=show?'text':'password';btn.setAttribute('aria-pressed',String(show));btn.setAttribute('aria-label',show?'Ocultar senha':'Mostrar senha');
 btn.classList.toggle('on',show);input.focus({preventScroll:true});const n=input.value.length;try{input.setSelectionRange(n,n);}catch{}
}));
$$('#auth-dialog .pw-field input').forEach(input=>{
 const caps=input.closest('label').querySelector('.pw-caps');
 const check=e=>{if(caps&&e.getModifierState)caps.hidden=!e.getModifierState('CapsLock');};
 input.addEventListener('keydown',check);input.addEventListener('keyup',check);input.addEventListener('blur',()=>{if(caps)caps.hidden=true;});
 input.addEventListener('input',()=>updatePwMeter(input.form));
});
// Volta a esconder as senhas e zera o medidor quando o formulário é limpo
function resetPwForm(form){form.reset();$$('.pw-field input',form).forEach(i=>i.type='password');$$('.pw-toggle',form).forEach(b=>{b.classList.remove('on');b.setAttribute('aria-pressed','false');b.setAttribute('aria-label','Mostrar senha');});$$('.pw-caps',form).forEach(c=>c.hidden=true);updatePwMeter(form);}
// E-mail: sugere a correção de erros comuns de digitação (gmail.con, hotmal.com…)
const EMAIL_FIX={'gmail.con':'gmail.com','gmail.co':'gmail.com','gmal.com':'gmail.com','gmial.com':'gmail.com','gamil.com':'gmail.com','gnail.com':'gmail.com','gmail.com.br':'gmail.com','gmaill.com':'gmail.com','hotmail.con':'hotmail.com','hotmal.com':'hotmail.com','hotmai.com':'hotmail.com','hotmial.com':'hotmail.com','homail.com':'hotmail.com','outlok.com':'outlook.com','outlook.con':'outlook.com','yahoo.con':'yahoo.com','yaho.com.br':'yahoo.com.br','icloud.con':'icloud.com','iclould.com':'icloud.com'};
function emailSuggestion(v){const m=v.trim().toLowerCase().match(/^([^@\s]+)@([^@\s]+)$/);return m&&EMAIL_FIX[m[2]]?`${m[1]}@${EMAIL_FIX[m[2]]}`:null;}
{const f=$('#signup-form'),email=f.elements.namedItem('email'),box=$('.field-error[data-for=email]',f);
 const show=()=>{const sug=emailSuggestion(email.value);box.hidden=!sug;if(sug)box.innerHTML=`Você quis dizer <button type="button" class="text-button">${esc(sug)}</button>?`;};
 email.addEventListener('blur',show);email.addEventListener('input',()=>{if(!box.hidden)show();});
 box.addEventListener('click',e=>{if(e.target.closest('button')){email.value=emailSuggestion(email.value)||email.value;box.hidden=true;email.focus();}});}
$('#signup-form').addEventListener('submit',e=>{
 e.preventDefault();const form=e.target,el=n=>form.elements.namedItem(n);
 const fail=(input,msg)=>{setAuthStatus(msg,'error');input.focus();};
 if(el('name').value.trim().length<2)return fail(el('name'),'Digite o seu nome.');
 if(!el('email').checkValidity()||!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(el('email').value.trim()))return fail(el('email'),'Digite um e-mail válido, como nome@gmail.com.');
 const bad=pwProblem(form);if(bad)return fail(bad[0],bad[1]);
 if(!el('terms').checked)return fail(el('terms'),'Para criar a conta, marque que você concorda com a Política de Privacidade.');
 setAuthStatus('');
 busy(form,async()=>{const result=await signUp(el('email').value.trim(),el('password').value,el('name').value.trim(),el('marketing').checked);resetPwForm(form);if(result.confirmed){closeDialog($('#auth-dialog'));toast('Conta criada. Bem-vindo à duavesso.');}else setAuthStatus('Conta criada! Enviamos um e-mail de confirmação. Abra o link para ativar e depois entre aqui.','ok');});
});
$('#forgot-password').addEventListener('click',async()=>{
 const email=$('#login-form input[name=email]').value.trim();
 if(!email){setAuthStatus('Digite seu e-mail acima e clique de novo em “Esqueci minha senha”.','error');$('#login-form input[name=email]').focus();return;}
 try{await resetPassword(email);setAuthStatus('Se existir conta com este e-mail, você recebe um link para criar uma nova senha.','ok');}catch(error){setAuthStatus(error.message,'error');}
});
$('#password-form').addEventListener('submit',e=>{
 e.preventDefault();const form=e.target;const bad=pwProblem(form);if(bad){setAuthStatus(bad[1],'error');bad[0].focus();return;}
 busy(form,async()=>{await updatePassword(form.elements.namedItem('password').value);resetPwForm(form);closeDialog($('#auth-dialog'));toast('Senha atualizada.');});
});
$('#google-signin').addEventListener('click',()=>{setAuthStatus('Redirecionando para o Google…');signInWithGoogle().catch(error=>setAuthStatus(error.message,'error'));});

const ORDER_STATUS={aguardando_pagamento:'Aguardando pagamento',pago:'Pagamento confirmado',em_producao:'Em produção',enviado:'Enviado',entregue:'Entregue',cancelado:'Cancelado'};
async function loadProfile(){if(profile||!getUser())return profile;try{profile=await fetchProfile();}catch{profile=null;}return profile;}
const UF_LIST=[['AC','Acre'],['AL','Alagoas'],['AP','Amapá'],['AM','Amazonas'],['BA','Bahia'],['CE','Ceará'],['DF','Distrito Federal'],['ES','Espírito Santo'],['GO','Goiás'],['MA','Maranhão'],['MT','Mato Grosso'],['MS','Mato Grosso do Sul'],['MG','Minas Gerais'],['PA','Pará'],['PB','Paraíba'],['PR','Paraná'],['PE','Pernambuco'],['PI','Piauí'],['RJ','Rio de Janeiro'],['RN','Rio Grande do Norte'],['RS','Rio Grande do Sul'],['RO','Rondônia'],['RR','Roraima'],['SC','Santa Catarina'],['SP','São Paulo'],['SE','Sergipe'],['TO','Tocantins']];
function shipLabel(s,label){return label||(s==='express'?'Frete expresso':s==='retirada'?'Retirar no local':s==='evento'?'Receber no Encontro':'Frete padrão');}
const trackLink=code=>code?` · <a href="https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(code)}" target="_blank" rel="noopener">Rastrear ${esc(code)}</a>`:'';
function orderCardHTML(o){
 const items=(o.order_items||[]).map(i=>`<li><span class="oi-name">${esc(i.name)}</span><span class="oi-meta">${baseName(i.base)} · Tam ${esc(i.size)} · ${esc(i.qty)}×</span><span class="oi-price">${money((i.unit_price_cents||0)*i.qty)}</span></li>`).join('');
 const st=o.status||'';
 return `<article class="order-card"><div class="order-card-top"><div class="order-code-wrap"><span class="order-code">${esc(o.code)}</span><span class="order-date">${esc(new Date(o.created_at).toLocaleDateString('pt-BR',{day:'2-digit',month:'short',year:'numeric'}))}</span></div><span class="status-badge status-${esc(st)}">${esc(ORDER_STATUS[st]||st)}</span></div><ul class="order-items">${items}</ul><div class="order-card-foot"><span class="order-ship">${esc(shipLabel(o.shipping,o.shipping_label))} · ${esc(o.payment)}${trackLink(o.tracking_code)}${o.track_token?` · <a href="${esc(orderPageURL(o.track_token))}">Acompanhar</a>`:''}</span><span class="order-total">Total <strong>${money(o.total_cents)}</strong></span></div></article>`;
}
function maskCEP(s){return s.replace(/\D/g,'').slice(0,8).replace(/(\d{5})(\d)/,'$1-$2');}
function maskCPF(s){return s.replace(/\D/g,'').slice(0,11).replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d{1,2})$/,'$1-$2');}
function maskPhone(s){s=s.replace(/\D/g,'').slice(0,11);if(s.length<=10)return s.replace(/(\d{2})(\d)/,'($1) $2').replace(/(\d{4})(\d{1,4})$/,'$1-$2');return s.replace(/(\d{2})(\d)/,'($1) $2').replace(/(\d{5})(\d{1,4})$/,'$1-$2');}
function validCPF(cpf){cpf=cpf.replace(/\D/g,'');if(cpf.length!==11||/^(\d)\1{10}$/.test(cpf))return false;let s=0;for(let i=0;i<9;i++)s+=+cpf[i]*(10-i);let d=11-s%11;if(d>=10)d=0;if(d!==+cpf[9])return false;s=0;for(let i=0;i<10;i++)s+=+cpf[i]*(11-i);d=11-s%11;if(d>=10)d=0;return d===+cpf[10];}
function resizeAvatar(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{const size=200,c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');const scale=Math.max(size/img.width,size/img.height),w=img.width*scale,h=img.height*scale;ctx.drawImage(img,(size-w)/2,(size-h)/2,w,h);resolve(c.toDataURL('image/webp',.82));};img.onerror=()=>reject(new Error('Não foi possível ler essa imagem.'));img.src=src;});}
async function loadCities(uf,cityInput,keep){
 const dl=$('#duavesso-cities');if(dl)dl.innerHTML='';
 cityInput.disabled=false;if(!keep)cityInput.value='';
 if(!uf)return;
 try{const res=await fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios?orderBy=nome`);if(!res.ok)return;const cities=await res.json();if(dl)dl.innerHTML=cities.map(c=>`<option value="${esc(c.nome)}"></option>`).join('');}catch{}
}
// Checkout: o CEP preenche estado, cidade e rua (ViaCEP); a UF vai junto no pedido.
async function checkoutCEP(form){
 const el=k=>form.elements.namedItem(k),status=$('#checkout-cep-status'),digits=el('cep').value.replace(/\D/g,'');
 status.textContent='Buscando endereço…';
 try{
  const res=await fetch(`https://viacep.com.br/ws/${digits}/json/`);if(!res.ok)throw 0;const d=await res.json();
  if(d.erro){status.textContent='CEP não encontrado. Confira os números.';return;}
  if(d.uf)el('uf').value=d.uf;if(d.localidade)el('city').value=d.localidade;
  if(d.bairro&&el('district')&&!el('district').value.trim())el('district').value=d.bairro;
  if(d.logradouro&&!el('address').value.trim()){el('address').value=d.logradouro;el('address').focus();}
  status.textContent='Endereço preenchido pelo CEP. Confira e coloque o número.';
 }catch{status.textContent='Não foi possível buscar o CEP agora. Preencha manualmente.';}
}
async function cepLookup(cep,fields){
 const digits=cep.replace(/\D/g,'');if(digits.length!==8)return;
 fields.status.textContent='Buscando endereço…';
 try{const res=await fetch(`https://viacep.com.br/ws/${digits}/json/`);if(!res.ok)throw 0;const d=await res.json();if(d.erro){fields.status.textContent='CEP não encontrado.';return;}
  if(d.uf){fields.state.value=d.uf;await loadCities(d.uf,fields.city,false);}
  if(d.localidade)fields.city.value=d.localidade;
  if(d.logradouro&&!fields.address.value.trim())fields.address.value=d.logradouro;
  fields.status.textContent='Endereço preenchido pelo CEP.';fields.address.focus();
 }catch{fields.status.textContent='Não foi possível buscar o CEP agora. Preencha manualmente.';}
}
function avatarInner(p,user){return p&&p.avatar?`<img src="${esc(p.avatar)}" alt="Sua foto de perfil">`:esc((user.name||user.email||'?').trim().charAt(0).toUpperCase());}
async function showAccount(tab){
 const user=getUser();if(!user){openAuth('login');return;}
 $('#account-content').innerHTML='<p class="helper">Carregando sua conta…</p>';openDialog('#account-dialog');
 let orders=[],p=null,mine=[],admin=false;
 try{[orders,p,mine,admin]=await Promise.all([fetchMyOrders(),loadProfile(),myBrands(),isAdmin()]);}catch(error){$('#account-content').innerHTML=`<p class="helper">${esc(error.message)}</p>`;return;}
 let avatarData=p?.avatar||'';
 const ordersPanel=orders.length?`<div class="order-list">${orders.map(orderCardHTML).join('')}</div>`:'<div class="empty-state"><h3>Nenhum pedido ainda.</h3><p>Quando você comprar logado, seus pedidos aparecem aqui com o status atualizado.</p><button class="button button-blue" id="empty-shop">Ver a coleção <span>↗</span></button></div>';
 const cityEnabled=!!(p?.state||p?.city);
 const profilePanel=`<form id="profile-form" class="profile-form" novalidate>
  <div class="avatar-field"><div class="avatar-preview" id="avatar-preview">${avatarInner(p,user)}</div><div class="avatar-actions"><label class="text-button avatar-upload" for="avatar-input">${p?.avatar?'Trocar foto':'Enviar foto'}</label><input id="avatar-input" type="file" accept="image/png,image/jpeg,image/webp" hidden><button type="button" class="text-button" id="avatar-remove"${p?.avatar?'':' hidden'}>Remover</button><p class="helper" id="avatar-status">Foto opcional · JPG, PNG ou WebP · até 5 MB</p></div></div>
  <p class="panel-note">Seus dados ficam só com você e preenchem o checkout automaticamente.</p>
  <label>Nome completo<input name="name" maxlength="80" value="${esc(p?.name||'')}" autocomplete="name" placeholder="Como no documento"></label>
  <div class="field-row"><label>Telefone<input name="phone" inputmode="tel" maxlength="16" value="${esc(p?.phone?maskPhone(p.phone):'')}" autocomplete="tel" placeholder="(00) 00000-0000"></label><label>CPF<input name="cpf" inputmode="numeric" maxlength="14" value="${esc(p?.cpf?maskCPF(p.cpf):'')}" autocomplete="off" placeholder="000.000.000-00"></label></div>
  <div class="field-row"><label>CEP<input name="cep" inputmode="numeric" maxlength="9" value="${esc(p?.cep||'')}" autocomplete="postal-code" placeholder="00000-000"></label><label>País<select name="country"><option value="BR"${(p?.country||'BR')==='BR'?' selected':''}>Brasil</option></select></label></div>
  <div class="field-row"><label>Estado<select name="state"><option value="">Selecione…</option>${UF_LIST.map(([s,n])=>`<option value="${s}"${p?.state===s?' selected':''}>${esc(n)}</option>`).join('')}</select></label><label>Cidade<input name="city" list="duavesso-cities" maxlength="80" value="${esc(p?.city||'')}" autocomplete="address-level2" placeholder="${cityEnabled?'Sua cidade':'Escolha o estado primeiro'}"${cityEnabled?'':' disabled'}><datalist id="duavesso-cities"></datalist></label></div>
  <label>Endereço e número<input name="address" maxlength="160" value="${esc(p?.address||'')}" autocomplete="street-address" placeholder="Rua, número, complemento"></label>
  <div class="mkt-pref"><label class="mkt-switch"><input type="checkbox" id="mkt-toggle" disabled><span class="mkt-slider" aria-hidden="true"></span><span class="mkt-text"><strong>E-mails de novidades e promoções</strong><small id="mkt-status">Carregando…</small></span></label></div>
  <div class="profile-actions"><button type="submit" class="button button-blue">Salvar dados <span>→</span></button>${user.provider==='google'?'':'<button type="button" class="text-button" id="change-password">Trocar senha</button>'}</div>
 </form>`;
 $('#account-content').innerHTML=`<header class="account-id"><span class="account-avatar" aria-hidden="true">${avatarInner(p,user)}</span><div class="account-id-text"><strong>${esc(user.name||firstName(user))}</strong><p>${esc(user.email)}${user.provider==='google'?' · <span class="provider-badge">Google</span>':''}</p></div><button class="account-signout" id="sign-out">Sair</button></header>${admin?'<a class="account-admin" href="painel">Painel da duavesso <span aria-hidden="true">→</span></a>':''}<nav class="account-tabs" role="tablist" aria-label="Seções da conta"><button type="button" role="tab" class="account-tab" data-acc-tab="orders" aria-selected="true">Pedidos${orders.length?`<span class="tab-count">${orders.length}</span>`:''}</button><button type="button" role="tab" class="account-tab" data-acc-tab="profile" aria-selected="false">Perfil</button>${mine.length?'<button type="button" role="tab" class="account-tab" data-acc-tab="brand" aria-selected="false">Minha Marca</button>':''}</nav><section class="account-panel" data-acc-panel="orders">${ordersPanel}</section><section class="account-panel" data-acc-panel="profile" hidden>${profilePanel}</section>${mine.length?`<section class="account-panel" data-acc-panel="brand" hidden>${mine.map(b=>`<article class="acc-brand" style="${themeCSS(b.theme)}"><span class="acc-brand-logo">${b.logo_path?`<img src="${esc(brandAssetURL(b.logo_path))}" alt="">`:esc(b.name.slice(0,4))}</span><div><b>${esc(b.name)}</b><p>/marcas/${esc(b.slug)} · ${b.status==='active'?'publicada':'suspensa'}</p></div><a class="button button-blue" href="minha-marca?marca=${esc(b.slug)}">Editar minha loja <span>→</span></a><a class="text-button" href="minha-marca?marca=${esc(b.slug)}&aba=vendas">Vendas</a><a class="text-button" href="marcas/${esc(b.slug)}">Ver a loja</a></article>`).join('')}<p class="panel-note">Na sua loja você troca nome, bio, logo, capa, cores (sólidas ou em degradê) e a peça em destaque. O que você publica entra no ar na hora.</p></section>`:''}`;
 const accTabs=$$('.account-tab');
 accTabs.forEach(t=>t.addEventListener('click',()=>{accTabs.forEach(x=>x.setAttribute('aria-selected',String(x===t)));$$('.account-panel').forEach(pl=>{pl.hidden=pl.dataset.accPanel!==t.dataset.accTab;});}));
 if(tab==='profile')$('.account-tab[data-acc-tab="profile"]')?.click();
 if(tab==='brand')$('.account-tab[data-acc-tab="brand"]')?.click();
 // Links da conta (editor, painel, loja da marca) levam a outra tela: fecha a janela da conta
 $$('#account-content a[href]:not([target])').forEach(a=>a.addEventListener('click',()=>closeDialog($('#account-dialog'))));
 $('#empty-shop')?.addEventListener('click',()=>{closeDialog($('#account-dialog'));location.hash='#colecao';});
 $('#sign-out').addEventListener('click',async()=>{await signOut();closeDialog($('#account-dialog'));toast('Você saiu da sua conta.');});
 $('#change-password')?.addEventListener('click',()=>{closeDialog($('#account-dialog'));openAuth('password');});
 {const t=$('#mkt-toggle'),st=$('#mkt-status');
  const label=on=>on?'Você recebe lançamentos e promoções no seu e-mail.':'Desligado. Ligue para saber primeiro das promoções.';
  myEmailPreferences().then(r=>{t.checked=!!r?.marketing;t.disabled=false;st.textContent=label(t.checked);}).catch(()=>{st.textContent='Não deu para carregar agora.';});
  t.addEventListener('change',async()=>{const on=t.checked;t.disabled=true;try{await setMyMarketing(on);st.textContent=label(on);toast(on?'Pronto! Você vai receber as novidades e promoções.':'Você saiu da lista de promoções.');}catch(error){t.checked=!on;toast(error.message);}finally{t.disabled=false;}});}
 const form=$('#profile-form'),el=n=>form.elements.namedItem(n);
 const stateEl=el('state'),cityEl=el('city'),addressEl=el('address'),cepEl=el('cep'),statusEl=$('#avatar-status');
 if(p?.state)loadCities(p.state,cityEl,true);
 stateEl.addEventListener('change',()=>loadCities(stateEl.value,cityEl,false));
 cepEl.addEventListener('input',()=>{cepEl.value=maskCEP(cepEl.value);if(cepEl.value.replace(/\D/g,'').length===8)cepLookup(cepEl.value,{state:stateEl,city:cityEl,address:addressEl,status:statusEl});});
 el('cpf').addEventListener('input',e=>e.target.value=maskCPF(e.target.value));
 el('phone').addEventListener('input',e=>e.target.value=maskPhone(e.target.value));
 const setAvatar=data=>{avatarData=data;const inner=data?`<img src="${esc(data)}" alt="Sua foto de perfil">`:esc((user.name||user.email||'?').trim().charAt(0).toUpperCase());$('#avatar-preview').innerHTML=inner;$('.account-avatar').innerHTML=inner;$('#avatar-remove').hidden=!data;$('.avatar-upload').textContent=data?'Trocar foto':'Enviar foto';};
 $('#avatar-input').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){statusEl.textContent='Escolha JPG, PNG ou WebP de até 5 MB.';e.target.value='';return;}statusEl.textContent='Preparando foto…';try{const data=await resizeAvatar(await readAsDataURL(file));setAvatar(data);statusEl.textContent='Foto pronta. Salve para confirmar.';}catch(err){statusEl.textContent=err.message;}e.target.value='';});
 $('#avatar-remove').addEventListener('click',()=>{setAvatar('');statusEl.textContent='Foto removida. Salve para confirmar.';});
 form.addEventListener('submit',e=>{
  e.preventDefault();
  const cpfDigits=el('cpf').value.replace(/\D/g,''),phoneDigits=el('phone').value.replace(/\D/g,''),cepDigits=cepEl.value.replace(/\D/g,'');
  if(cepDigits&&cepDigits.length!==8){toast('CEP incompleto.');return;}
  if(phoneDigits&&phoneDigits.length<10){toast('Telefone incompleto.');return;}
  if(cpfDigits&&!validCPF(cpfDigits)){toast('CPF inválido. Confira os números.');return;}
  busyToast(form,async()=>{
   const data={name:el('name').value.trim(),cep:cepEl.value.trim(),country:el('country').value||'BR',state:stateEl.value||null,city:cityEl.value.trim(),address:addressEl.value.trim(),phone:phoneDigits||null,cpf:cpfDigits||null,avatar:avatarData||null};
   await updateProfile(data,profile?.cpf);profile={...profile,...data};renderAuthState();toast('Perfil salvo.');
  });
 });
}
async function busyToast(form,work){const button=$('button[type=submit]',form);button.disabled=true;try{await work();}catch(error){toast(error.message);}finally{button.disabled=false;}}
$('#open-account').addEventListener('click',showAccount);

handleAuthRedirect().then(outcome=>{
 renderAuthState();
 if(!outcome)return;
 if(outcome.type==='recovery')openAuth('password');
 else if(outcome.type==='signed_in')toast(`Bem-vindo, ${firstName(getUser())}.`);
 else if(outcome.type==='error')toast(outcome.message);
}).catch(()=>renderAuthState());

// Optional imperative WebMCP surface. Uses the same cart actions as the interface.
if(document.modelContext?.registerTool){
 const lifecycle=new AbortController();
 const register=tool=>{try{Promise.resolve(document.modelContext.registerTool(tool,{signal:lifecycle.signal})).catch(()=>{});}catch{}};
 register({name:'read_duavesso_catalog_and_cart',title:'Ver catálogo e sacola',description:'Consulta produtos, tamanhos e sacola atual.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true,untrustedContentHint:true},execute(input){if(!input||typeof input!=='object'||Object.keys(input).length)throw new Error('Informe um objeto vazio.');return {products:PRODUCTS.map(p=>({id:p.id,name:p.name,priceCents:p.price,color:p.color,sizes:sizesOf(p)})),cart:cart.map(({name,size,qty,price})=>({name,size,qty,priceCents:price})),totals:totals(cart)};}});
 register({name:'add_duavesso_catalog_item_to_cart',title:'Adicionar camiseta à sacola',description:'Adiciona uma unidade de um produto do catálogo à sacola local; não finaliza a compra.',inputSchema:{type:'object',properties:{productId:{type:'string',enum:PRODUCTS.map(p=>p.id)},size:{type:'string',enum:SIZES}},required:['productId','size'],additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},execute(input){if(!input||typeof input!=='object'||Object.keys(input).some(k=>!['productId','size'].includes(k)))throw new Error('Parâmetros inválidos.');if(!addCatalogItem(input.productId,input.size))throw new Error('Item não adicionado. Verifique os limites da sacola.');showCart();return {added:true,...totals(cart)};}});
 window.addEventListener('pagehide',()=>lifecycle.abort(),{once:true});
}

// Acompanhamento do pedido: duavesso.co/?pedido=<chave> (link dos e-mails). Mostra só o básico,
// sem e-mail, CPF nem endereço (track_order, migração 0026).
const TRACK_STEPS=[['aguardando_pagamento','Pedido feito'],['pago','Pagamento aprovado'],['em_producao','Em produção'],['enviado','Enviado'],['entregue','Entregue']];
const orderPageURL=token=>`${location.origin}/?pedido=${encodeURIComponent(token)}`;
function trackHTML(o){
 const fmt=d=>d?new Date(d).toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}):'';
 const when={};for(const e of o.events||[])if(!when[e.status])when[e.status]=e.at;when.aguardando_pagamento??=o.created_at;if(o.paid_at)when.pago??=o.paid_at;if(o.shipped_at)when.enviado??=o.shipped_at;
 const idx=TRACK_STEPS.findIndex(([k])=>k===o.status);
 const steps=o.status==='cancelado'?'<p class="tk-cancel">Este pedido foi cancelado. Dúvidas? Fale com a gente pelo e-mail duavesso.co@gmail.com.</p>'
  :`<ol class="tk-steps">${TRACK_STEPS.map(([k,l],i)=>`<li class="${i<idx?'done':i===idx?'now':''}"><span class="tk-dot" aria-hidden="true">${i<=idx?'✓':''}</span><b>${l}</b><small>${i<=idx&&when[k]?esc(fmt(when[k])):''}</small></li>`).join('')}</ol>`;
 const ship=o.shipping_label||(o.shipping==='express'?'Entrega expressa':'Entrega padrão');
 const track=o.tracking_code?`<p class="tk-code">Código de rastreio: <b>${esc(o.tracking_code)}</b></p><a class="button button-blue" href="https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(o.tracking_code)}" target="_blank" rel="noopener">Rastrear a entrega <span>↗</span></a>`
  :`<p class="helper">${o.status==='cancelado'?'':'O código de rastreio aparece aqui quando o pedido for despachado. Você também recebe por e-mail.'}</p>`;
 return `<div class="tk"><p class="tk-head">Pedido <span class="order-id">${esc(o.code)}</span> · feito em ${esc(fmt(o.created_at))}</p>${steps}
<h3>Entrega</h3><p>${esc(ship)}${Number.isInteger(o.shipping_days)?` · até ${o.shipping_days} dias úteis depois de pronto`:''}${o.city?` · para ${esc(o.city)}${o.uf?`/${esc(o.uf)}`:''}`:''}</p>${track}
<h3>Peças</h3><ul class="tk-items">${(o.items||[]).map(i=>`<li><span>${esc(i.qty)}× ${esc(i.name)}<small>${esc([i.color,i.size&&`Tam ${i.size}`].filter(Boolean).join(' · '))}</small></span><b>${money(i.unit_price_cents*i.qty)}</b></li>`).join('')}</ul>
<p class="tk-total">Total <b>${money(o.total_cents)}</b>${o.payment?` · ${esc(o.payment)}${o.payment==='Cartão'&&o.installments>1?` em ${esc(o.installments)}x`:''}`:''}</p></div>`;
}
(async()=>{
 const token=new URLSearchParams(location.search).get('pedido');if(!token)return;
 if(!/^[0-9a-f]{32}$/.test(token)){showInfo('Pedido não encontrado','<p>O link do pedido está incompleto. Abra de novo pelo e-mail da compra.</p>');return;}
 showInfo('Seu pedido','<p>Carregando…</p>');
 try{const o=await rpc('track_order',{p_token:token});showInfo(o?`${o.first_name?`${o.first_name}, aqui`:'Aqui'} está o seu pedido`:'Pedido não encontrado',o?trackHTML(o):'<p>Não achamos esse pedido. Abra de novo pelo link do e-mail da compra.</p>');}
 catch(error){showInfo('Seu pedido',`<p>${esc(error.message)}</p>`);}
})();

// Volta da InfinitePay (/?pagamento=retorno&order_nsu=…&transaction_nsu=…&slug=…&receipt_url=…):
// confere o pagamento e mostra o resultado. O endereço é limpo logo em seguida.
(async()=>{
 const qs=new URLSearchParams(location.search);
 if(qs.get('pagamento')!=='retorno')return;
 const info={order_nsu:qs.get('order_nsu')||'',transaction_nsu:qs.get('transaction_nsu')||'',slug:qs.get('slug')||''};
 const receipt=qs.get('receipt_url')||'';
 history.replaceState(null,'',location.pathname+location.hash);
 const code=esc(info.order_nsu),recibo=/^https:\/\/[^/]*infinitepay\.io\//.test(receipt)?`<p><a class="button button-blue" href="${esc(receipt)}" target="_blank" rel="noopener">Ver o comprovante <span>↗</span></a></p>`:'';
 if(!info.order_nsu||!info.transaction_nsu||!info.slug){showInfo('Pagamento não concluído',`<p>O pagamento${code?` do pedido <span class="order-id">${code}</span>`:''} não foi concluído. Se quiser tentar de novo, abra “Meus pedidos”, no rodapé, e use Consultar status › Pagar agora.</p>`);return;}
 showInfo('Conferindo o pagamento…','<p>Só um instante.</p>');
 let r=null;try{r=await checkPayment({...info,receipt_url:receipt});}catch{}
 if(r?.paid)showInfo('Pagamento confirmado',`<p>Recebemos o pagamento do pedido <span class="order-id">${code}</span>${r.amount?`, de ${money(r.amount)}`:''}. Obrigado!</p><p>${r.capture_method==='pix'?'Pago no Pix':r.capture_method?`Pago no cartão${r.installments>1?` em ${r.installments}x`:' à vista'}`:''}${r.capture_method?'. ':''}O pedido já está como pago e vai para a produção. Mandamos a confirmação para o seu e-mail, com o link para acompanhar o pedido.</p>${recibo}`);
 else showInfo(r?'Pagamento em análise':'Não deu para conferir agora',`<p>${r?'A InfinitePay ainda não confirmou o pagamento':'Não conseguimos falar com a InfinitePay agora'} do pedido <span class="order-id">${code}</span>. Se você já pagou, não pague de novo: a confirmação pode levar alguns minutos e a equipe confere todos os pedidos.</p>${recibo}`);
})();
