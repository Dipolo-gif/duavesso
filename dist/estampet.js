// Estampet: site exclusivo da marca na duavesso (Edição Pet).
// A encomenda vai pela DM do Instagram da marca, com o pedido já escrito (copiado para a área de
// transferência, porque o Instagram não aceita mensagem pronta no link).
import {rpc,fetchBrand} from './api.js';

const BRAND='estampet';
let IG='estampet.co';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
let toastTimer;
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('on'),4200);}

// ---------- Encomenda: abre a DM do Instagram com o pedido escrito ----------
const of=$('#encomenda-form');
of.addEventListener('submit',async e=>{
 e.preventDefault();
 const d=Object.fromEntries(new FormData(of)),clean=v=>String(v||'').replace(/\s+/g,' ').trim();
 const nome=clean(d.nome),det=clean(d.detalhe);
 const msg=`Oi, Estampet! Quero a estampa do meu pet${nome?`, ${nome}`:''} (${clean(d.bicho).toLowerCase()}), na camiseta ${clean(d.camiseta).toLowerCase()}.${det?` ${det}`:''} Vou mandar a foto aqui.`;
 let copied=false;try{await navigator.clipboard.writeText(msg);copied=true;}catch{}
 window.open(`https://ig.me/m/${IG}`,'_blank','noopener');
 toast(copied?'Pedido copiado! No Instagram, cola na DM e manda a foto do seu pet.':'Abrimos o Instagram da Estampet. Conta quem é o seu pet e manda a foto.');
});

// ---------- Entradas no scroll ----------
const els=$$('.r');
if(!still&&'IntersectionObserver' in window){
 const io=new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target);}}),{rootMargin:'0px 0px -8% 0px'});
 els.forEach(el=>io.observe(el));setTimeout(()=>els.forEach(el=>el.classList.add('in')),2500);
}else els.forEach(el=>el.classList.add('in'));

// ---------- Lista (a mesma newsletter da duavesso) ----------
const lf=$('#lista-form'),out=$('#form-out');
lf.addEventListener('submit',async e=>{
 e.preventDefault();
 if(lf.site.value){lf.reset();return;}
 const email=lf.email.value.trim();
 if(!lf.email.checkValidity()||!email){out.className='form-out err';out.textContent='Digite um e-mail válido, como nome@email.com.';lf.email.focus();return;}
 out.className='form-out';out.textContent='Enviando…';
 try{await rpc('subscribe_newsletter',{p_email:email});out.textContent='Prontinho! A gente avisa do próximo evento.';lf.reset();}
 catch(err){out.className='form-out err';out.textContent=err.message||'Não deu para enviar agora. Tente de novo em instantes.';}
});

// Instagram cadastrado no painel (se houver) substitui o padrão
fetchBrand(BRAND).then(b=>{const ig=b?.links?.instagram;if(ig&&/^[A-Za-z0-9._]{1,30}$/.test(ig)){IG=ig;for(const a of $$('#ig-events,#ig-foot'))a.href=`https://instagram.com/${ig}`;}}).catch(()=>{});
