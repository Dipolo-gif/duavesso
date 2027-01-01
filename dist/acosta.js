// A Costa Store: site exclusivo da marca de camisetas da barbearia, na duavesso (Edição Lifestyle).
// Coleção: as 2 peças (Onda e Farol) levam para a ficha da peça na duavesso, onde se escolhe modelagem,
// cor e tamanho. O preço vem do banco (editável no admin). Também: entradas no scroll e a lista de aviso.
import {rpc,fetchBrand,fetchLivePrices} from './api.js';
import {PRODUCTS,money} from './commerce.js';

const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;

// Cards da coleção (antes das entradas no scroll, para os cards também entrarem)
const own=PRODUCTS.filter(p=>p.brand==='acosta');
const pic=(name,alt)=>`<picture><source type="image/webp" srcset="assets/${name}-400.webp 400w, assets/${name}-800.webp 800w" sizes="(max-width:900px) 90vw, 520px"><img src="assets/${name}-1024.jpg" alt="${alt}" width="1024" height="1536" loading="lazy"></picture>`;
function paintCards(){
 $$('[data-price]').forEach(el=>{el.textContent=money(Math.min(...own.map(p=>p.price))).replace(',00','');});
 $('#col-grid').innerHTML=own.map(p=>{const v=p.variants.find(x=>x.base==='bulk-black')||p.variants[0],alt=p.variants.find(x=>x.base==='bulk-white')||v;
  return `<a class="piece r" href="produto/${p.id}"><div class="piece-img">${pic(v.photos[0],`${p.name}: costas`)}<span class="piece-alt">${pic(alt.photos[0],'')}</span></div><div class="piece-meta"><h3>${p.name}</h3><span class="piece-price">${money(p.price)}</span></div><p>${p.description.split('. ')[0]}.</p><span class="piece-cta">Escolher modelagem e cor →</span></a>`;}).join('');
}
paintCards();
fetchLivePrices().then(rows=>{if(!Array.isArray(rows))return;let ch=false;for(const r of rows){const p=own.find(x=>x.id===r.id);if(p&&Number.isInteger(r.price_cents)&&p.price!==r.price_cents){p.price=r.price_cents;ch=true;}}if(ch){paintCards();$$('#col-grid .r').forEach(el=>el.classList.add('in'));}}).catch(()=>{});

const els=$$('.r');
if(!still&&'IntersectionObserver' in window){
 const io=new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target);}}),{rootMargin:'0px 0px -8% 0px'});
 els.forEach(el=>io.observe(el));setTimeout(()=>els.forEach(el=>el.classList.add('in')),2500);
}else els.forEach(el=>el.classList.add('in'));

const lf=$('#lista-form'),out=$('#form-out');
lf.addEventListener('submit',async e=>{
 e.preventDefault();
 if(lf.site.value){lf.reset();return;}
 const email=lf.email.value.trim();
 if(!lf.email.checkValidity()||!email){out.className='form-out err';out.textContent='Digite um e-mail válido, como nome@email.com.';lf.email.focus();return;}
 out.className='form-out';out.textContent='Enviando…';
 try{await rpc('subscribe_newsletter',{p_email:email});out.textContent='Anotado! Você fica sabendo assim que a coleção chegar.';lf.reset();}
 catch(err){out.className='form-out err';out.textContent=err.message||'Não deu para enviar agora. Tente de novo em instantes.';}
});

// Instagram cadastrado no painel da duavesso aparece no rodapé
fetchBrand('acosta').then(b=>{const ig=b?.links?.instagram;if(!ig||!/^[A-Za-z0-9._]{1,30}$/.test(ig))return;
 const a=document.createElement('a');a.href=`https://instagram.com/${ig}`;a.target='_blank';a.rel='noopener';a.textContent='Instagram';$('.foot nav').prepend(a);}).catch(()=>{});
