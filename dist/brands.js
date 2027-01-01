// Marcas da família duavesso: dados das páginas /marcas/<slug> (usados pelo site e pelo gerador de páginas).
// exclusive: endereço do site personalizado da marca (serviço da duavesso), se ela tiver um. Se for um
// endereço https:// (site próprio da marca, fora da duavesso), o cartão abre esse site numa aba nova.
// off: fora da loja (suspensa no banco). Não entra na lista de reserva, mas os dados ficam para quando voltar.
// Edições: categorias que juntam marcas (a marca escolhe a sua no painel; brands.edition, migração 0016).
// A ordem daqui é a ordem na página inicial. Edição sem marca à venda aparece como "em breve".
export const EDITIONS=[
 {slug:'geek',name:'Edição Geek',blurb:'Games, pixel, anime e sci-fi'},
 {slug:'arte',name:'Edição Arte',blurb:'Ilustração, música e traço autoral'},
 {slug:'esporte',name:'Edição Esporte',blurb:'Do treino ao terceiro tempo'},
 {slug:'pet',name:'Edição Pet',blurb:'Para quem ama bichos'},
 {slug:'lifestyle',name:'Edição Lifestyle',blurb:'Barbearia, rua e estilo de vida'}
];
export const editionName=slug=>EDITIONS.find(e=>e.slug===slug)?.name||(slug?`Edição ${slug[0].toUpperCase()}${slug.slice(1).replace(/-/g,' ')}`:'');
export const BRANDS=[
 {slug:'geek',edition:'geek',exclusive:'marileus',cardImage:'assets/marileus-embroidery.jpg',name:'Marileus',theme:'geek',kicker:'games · pixel · sci-fi',logo:'<span class="brand-logo-word">Marileus</span>',lead:'Cultura geek no avesso: games, pixel, sci-fi e as referências que só quem é do meio pega, no caimento oversized da duavesso.',art:{src:'geek-invader.svg',w:264,h:192},site:null,collection:'Primeiros drops',drops:[['&lt;3','Pixel Heart'],['1UP','Continue?'],['404','Not Found']]},
 {slug:'ess',edition:'esporte',exclusive:'ess',cardImage:'assets/ess-card.jpg',name:'ESS',theme:'ess',kicker:'carros esportivos · pista · diversão',logo:'<img src="assets/ess-mark.png" alt="" width="112" height="112">',lead:'Camisetas com carros esportivos, pista e bandeira quadriculada, no estilo divertido de corrida, para pequenos pilotos e para quem nunca deixou de ser um.',site:null,collection:'Primeira coleção',drops:[['#1','Grid de largada'],['GT','Carro esportivo'],['P1','Bandeirada']]},
 {slug:'try84',edition:'esporte',exclusive:'try84',cardImage:'assets/try84-bola.jpg',name:'TRY84',theme:'rugby',kicker:'rugby lifestyle · forward together',logo:'<span class="brand-logo-word">TRY84</span>',lead:'Feita por jogadores. Rugby lifestyle em preto e branco, do treino ao terceiro tempo.',art:{src:'brand-try84.svg',w:280,h:180},site:null,hero:'try84-bola',collection:'Coleção 01',products:[{name:'TRYMAN',type:'Oversized Tee',price:'R$ 159,90',img:'try84-tryman',href:'try84#colecao'},{name:'STREET XV',type:'Oversized Tee',price:'R$ 159,90',img:'try84-street',href:'try84#colecao'},{name:'JONAH LOMU',type:'Oversized Tee',price:'R$ 160,00',img:'try84-jonah',href:'try84#colecao'},{name:'Oversized Tee · 001',type:'Preto',price:'R$ 137,94',img:'try84-t001',href:'try84#colecao'},{name:'Oversized Tee · 002',type:'Off-white',price:'R$ 137,94',img:'try84-t002',href:'try84#colecao'}]},
 {slug:'solfado',edition:'arte',exclusive:'https://solfado.com.br',cardImage:'assets/solfado-petalas.jpg',name:'SolFáDó',theme:'music',kicker:'camisetas inspiradas na música',logo:'<span class="brand-logo-word">SolFáDó</span>',lead:'Música é a arte do som. Estampas inspiradas em hinos, nascidas com o Encontro de Violeiros. Coleção Lagoa Grande à venda, com envio pra casa.',art:{src:'brand-solfado.svg',w:280,h:170},site:'https://solfado.com.br',collection:'Coleção Lagoa Grande',collectionNote:'6 estampas · 5 modelos · R$ 69,90 a R$ 109,90 · envio pra casa',products:[{name:'Hoje Eu Vim Te Perguntar',href:'https://solfado.com.br/estampas/hoje-eu-vim-te-perguntar'},{name:'A Carta',href:'https://solfado.com.br/estampas/a-carta'},{name:'Pétalas da Rosa',href:'https://solfado.com.br/estampas/petalas-da-rosa'},{name:'Pedrinhas',href:'https://solfado.com.br/estampas/pedrinhas'},{name:'Anjo Amigo',href:'https://solfado.com.br/estampas/anjo-amigo'},{name:'Não Deixe Eu Te Vender',href:'https://solfado.com.br/estampas/nao-deixe-eu-te-vender'}]},
 {slug:'estampet',edition:'pet',exclusive:'estampet',cardImage:'assets/estampet-card.jpg',name:'Estampet',theme:'pet',kicker:'seu pet · sua estampa',logo:'<span class="brand-logo-word">estampet</span>',lead:'Estampas exclusivas para quem ama pets: a gente desenha o seu bicho com traço fofo e estampa na camiseta, na hora, em feiras e festivais.',site:null},
 {slug:'acosta',edition:'lifestyle',exclusive:'acosta',cardImage:'assets/acosta-card.jpg',name:'A Costa Store',theme:'nautico',kicker:'barbearia · farol · beira-mar',logo:'<span class="brand-logo-word">A Costa <em>Store</em></span>',lead:'A marca de camisetas que nasceu dentro da barbearia: o capricho da cadeira, com alma de porto, farol e beira-mar.',site:null,collection:'Onda e Farol',collectionEyebrow:'DUAS ESTAMPAS · QUATRO MODELAGENS'},
];

// Cores e capas das marcas quando o banco não responde (o banco é a fonte principal, migração 0009).
const FALLBACK={
 geek:{theme:{mode:'solid',c1:'#141519',c2:'#141519',angle:135,accent:'#3a5bff'}},
 ess:{theme:{mode:'solid',c1:'#ffbf1f',c2:'#ffbf1f',angle:135,accent:'#e5231b'}},
 try84:{theme:{mode:'solid',c1:'#1c1d1f',c2:'#1c1d1f',angle:135,accent:'#ffffff'}},
 solfado:{theme:{mode:'solid',c1:'#f2efe7',c2:'#f2efe7',angle:135,accent:'#17324f'}},
 estampet:{theme:{mode:'solid',c1:'#f26a1b',c2:'#f26a1b',angle:135,accent:'#161412'}},
 acosta:{theme:{mode:'solid',c1:'#14304f',c2:'#14304f',angle:135,accent:'#f5efe3'}}
};
// Formato único de marca usado pelo site (venha do banco ou desta lista de reserva)
export function brandFromStatic(b){
 return {slug:b.slug,name:b.name,tagline:b.kicker||'',bio:b.lead||'',about:'',aboutPhoto:null,theme:FALLBACK[b.slug]?.theme||null,logo:null,
  cover:b.hero?`assets/${b.hero}.jpg`:null,links:{},external:b.site||null,featured:null,plan:'free',status:'active',edition:b.edition||null,static:b};
}
export function brandFromRow(r){
 return {slug:r.slug,name:r.name,tagline:r.tagline||'',bio:r.bio||'',about:r.about||'',aboutPhoto:r.about_path||null,theme:r.theme||null,logo:r.logo_path||null,cover:r.cover_path||null,
  links:r.links&&typeof r.links==='object'?r.links:{},external:r.external_url||null,
  featured:r.featured_product_id?{id:r.featured_product_id,badge:r.featured_badge||'',until:r.featured_until||null}:null,
  plan:r.plan||'free',status:r.status||'active',edition:r.edition??BRANDS.find(b=>b.slug===r.slug)?.edition??null,updated:r.updated_at||null,static:BRANDS.find(b=>b.slug===r.slug)||null};
}
