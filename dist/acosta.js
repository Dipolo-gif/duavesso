// A Costa Store: site exclusivo da marca de camisetas da barbearia, na duavesso (Edição Lifestyle).
// Sem peças ainda: entradas no scroll e a lista de aviso (a mesma newsletter da duavesso).
import {rpc,fetchBrand} from './api.js';

const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;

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
