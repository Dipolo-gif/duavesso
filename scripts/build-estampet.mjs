// Imagens da Estampet: cartão da vitrine (900×900) e prévia de link (1200×630), com o logo da marca
// sobre o laranja/creme do cartaz e patinhas. Precisa de rsvg-convert e ImageMagick (convert).
// Rodar:  node scripts/build-estampet.mjs
import {writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const TMP='/tmp/estampet-build';mkdirSync(TMP,{recursive:true});
const A='dist/assets/';
const PAW='<ellipse cx="12" cy="16" rx="5.2" ry="4.4"/><ellipse cx="5.2" cy="10.6" rx="2.2" ry="2.8"/><ellipse cx="9.4" cy="6.4" rx="2.2" ry="2.9"/><ellipse cx="14.6" cy="6.4" rx="2.2" ry="2.9"/><ellipse cx="18.8" cy="10.6" rx="2.2" ry="2.8"/>';
const paw=(x,y,s,r,c)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s}) translate(-12 -12)" fill="${c}">${PAW}</g>`;
function bg(w,h,name){
 const trail=[0,1,2,3,4].map(i=>paw(w*.08+i*w*.07,h*.86-i*h*.05+(i%2)*h*.03,w/420,-25,'#161412')).join('');
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#fff4e6"/>
<circle cx="${w*.86}" cy="${h*.12}" r="${h*.5}" fill="#f26a1b"/><circle cx="${w*.06}" cy="${h*1.02}" r="${h*.32}" fill="#ffe2c6"/>
${paw(w*.82,h*.16,w/300,18,'#fff4e6')}${paw(w*.92,h*.36,w/420,-12,'#161412')}${trail}</svg>`;
 writeFileSync(`${TMP}/${name}.svg`,svg);execFileSync('rsvg-convert',['-w',String(w),`${TMP}/${name}.svg`,'-o',`${TMP}/${name}.png`]);return `${TMP}/${name}.png`;
}
// sombra chapada preta atrás do logo (como no site)
execFileSync('convert',[`${A}estampet-logo-box.png`,'(','+clone','-fill','#161412','-colorize','100','-background','none','-splice','14x14',')','+swap','-background','none','-layers','merge','+repage',`${TMP}/logo-shadow.png`]);
const im=(...a)=>execFileSync('convert',a);
im(bg(900,900,'bg-card'),'(',`${TMP}/logo-shadow.png`,'-resize','560x','-background','none','-rotate','-4',')','-gravity','center','-geometry','+0+10','-composite','-quality','86',`${A}estampet-card.jpg`);
im(bg(1200,630,'bg-og'),'(',`${TMP}/logo-shadow.png`,'-resize','620x','-background','none','-rotate','-4',')','-gravity','center','-geometry','+0+0','-composite','-quality','86',`${A}estampet-og.jpg`);
console.log('estampet-card.jpg 900x900 · estampet-og.jpg 1200x630');
