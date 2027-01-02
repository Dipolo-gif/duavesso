// Página reservada do Encontro de Violeiros (duavesso.co/laialaia).
// Monta as peças, junta as imagens do cliente e manda tudo para /api/laialaia, que envia por e-mail à duavesso.
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PIECES = {
  oversized: { label: 'Camiseta oversized', note: 'malha encorpada', shape: 'tee', sizes: true,
    colors: ['preta', 'offwhite', 'cinza', 'marinho'] },
  tshirt: { label: 'T-shirt', note: 'corte tradicional', shape: 'tee', sizes: true,
    colors: ['preta', 'branca', 'offwhite', 'marinho'] },
  sacola: { label: 'Sacola', note: 'ecobag de algodão', shape: 'bag', sizes: false,
    colors: ['cru', 'preta'] },
};
const COLORS = {
  preta: ['Preta', '#1b1b1d'], offwhite: ['Off white', '#ece4d2'], cinza: ['Cinza', '#8d8f93'],
  marinho: ['Azul-marinho', '#1d2f4d'], branca: ['Branca', '#f7f7f5'], cru: ['Cru', '#e3d7bd'],
};
const SIZES = ['P', 'M', 'G', 'GG', 'XG'];
const ARTS = { evento: 'Arte do encontro', minha: 'Minha imagem', ambas: 'Arte do encontro + minha imagem' };
const PLACES = { tee: { frente: 'Frente', costas: 'Costas', ambos: 'Frente e costas' },
  bag: { frente: 'Um lado', ambos: 'Os dois lados' } };

const state = { piece: 'oversized', color: 'preta', size: 'M', art: 'evento', place: 'costas' };
let items = [];
let images = []; // {name, type, data(base64), url}

const radio = (name, value, html, checked) =>
  `<label class="opt"><input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}><span>${html}</span></label>`;

function paintOptions() {
  const p = PIECES[state.piece];
  if (!p.colors.includes(state.color)) state.color = p.colors[0];
  const places = PLACES[p.shape];
  if (!places[state.place]) state.place = Object.keys(places)[0];
  $('#pieces').innerHTML = Object.entries(PIECES).map(([k, v]) =>
    radio('piece', k, `${v.label}<small>${v.note}</small>`, k === state.piece)).join('');
  $('#colors').innerHTML = p.colors.map(c =>
    radio('color', c, `<i style="background:${COLORS[c][1]}"></i>${COLORS[c][0]}`, c === state.color)).join('');
  $('#size-step').hidden = !p.sizes;
  $('#sizes').innerHTML = SIZES.map(s => radio('size', s, s, s === state.size)).join('');
  $('#arts').innerHTML = Object.entries(ARTS).map(([k, v]) => radio('art', k, v, k === state.art)).join('');
  $('#places').innerHTML = Object.entries(places).map(([k, v]) => radio('place', k, v, k === state.place)).join('');
  paintStage();
}

function paintStage() {
  const p = PIECES[state.piece], [cname, hex] = COLORS[state.color];
  const light = ['offwhite', 'branca', 'cru', 'cinza'].includes(state.color);
  const ink = light ? '#1d2f4d' : '#e2c892';
  const mine = images[0]?.url;
  let art = '';
  const showEvent = state.art !== 'minha', showMine = state.art !== 'evento';
  const cy = p.shape === 'tee' ? 150 : 175;
  const ys = showMine ? [cy - 40, cy - 23, cy - 10] : [cy - 10, cy + 8, cy + 28];
  if (showEvent) art += `<g fill="${ink}" text-anchor="middle" font-family="Cormorant Garamond,Georgia,serif">
      <text x="150" y="${ys[0]}" font-size="15" letter-spacing="1.5">ENCONTRO</text>
      <text x="150" y="${ys[1]}" font-size="15" letter-spacing="1.5">DE VIOLEIROS</text>
      <text x="150" y="${ys[2]}" font-size="8" letter-spacing="2" opacity=".8">FORTALEZA · 2027</text></g>`;
  if (showMine) art += mine
    ? `<image href="${mine}" x="115" y="${cy + (showEvent ? 4 : -40)}" width="70" height="70" preserveAspectRatio="xMidYMid meet"/>`
    : `<rect x="117" y="${cy + (showEvent ? 6 : -38)}" width="66" height="66" fill="none" stroke="${ink}" stroke-dasharray="4 3" opacity=".7"/>
       <text x="150" y="${cy + (showEvent ? 43 : -1)}" fill="${ink}" font-size="9" text-anchor="middle" font-family="Jost,Arial" opacity=".8">sua imagem</text>`;
  const shape = p.shape === 'tee'
    ? `<path d="M96 46 L60 58 L18 98 L44 132 L70 116 L70 266 L230 266 L230 116 L256 132 L282 98 L240 58 L204 46 C196 64 176 74 150 74 C124 74 104 64 96 46Z" fill="${hex}" stroke="#00000040" stroke-width="1.5"/>
       <path d="M96 46 C104 64 124 74 150 74 C176 74 196 64 204 46" fill="none" stroke="#00000033" stroke-width="3"/>`
    : `<path d="M110 92 C110 40 190 40 190 92" fill="none" stroke="${hex}" stroke-width="10"/>
       <path d="M110 92 C110 40 190 40 190 92" fill="none" stroke="#00000030" stroke-width="10" stroke-dasharray="1 5"/>
       <rect x="66" y="92" width="168" height="186" rx="3" fill="${hex}" stroke="#00000040" stroke-width="1.5"/>`;
  const side = state.place === 'costas' ? ' · costas' : state.place === 'ambos' ? (p.shape === 'tee' ? ' · frente e costas' : ' · dois lados') : '';
  $('#stage').innerHTML = `<svg viewBox="0 0 300 300" role="img" aria-label="${esc(p.label)} ${esc(cname)}">${shape}${art}</svg>`;
  $('#stage-cap').textContent = `${p.label} · ${cname}${side}`;
}

$('#builder').addEventListener('change', e => {
  const t = e.target;
  if (t.name && t.name in state) { state[t.name] = t.value; t.name === 'piece' ? paintOptions() : paintStage(); }
});
$('#builder').addEventListener('click', e => {
  const b = e.target.closest('[data-q]'); if (!b) return;
  const q = $('#qty'); q.value = Math.min(50, Math.max(1, (parseInt(q.value, 10) || 1) + Number(b.dataset.q)));
});

function paintItems() {
  $('#items').innerHTML = items.length ? items.map((it, i) => {
    const p = PIECES[it.piece];
    const bits = [COLORS[it.color][0], p.sizes ? `tam. ${it.size}` : '', ARTS[it.art], PLACES[p.shape][it.place].toLowerCase()].filter(Boolean);
    return `<li><span><b>${it.qty}× ${esc(p.label)}</b><small>${esc(bits.join(' · '))}</small></span><button type="button" data-rm="${i}">tirar</button></li>`;
  }).join('') : '<li class="empty">Nenhuma peça ainda. Monte acima e toque em “Adicionar ao pedido”.</li>';
}
$('#add').addEventListener('click', () => {
  if (items.length >= 20) return;
  const qty = Math.min(50, Math.max(1, parseInt($('#qty').value, 10) || 1));
  items.push({ ...state, size: PIECES[state.piece].sizes ? state.size : '', qty });
  paintItems();
  const b = $('#add'); b.textContent = 'Adicionada ✓'; b.classList.add('flash');
  setTimeout(() => { b.textContent = 'Adicionar ao pedido'; b.classList.remove('flash'); }, 1400);
});
$('#items').addEventListener('click', e => {
  const b = e.target.closest('[data-rm]'); if (!b) return;
  items.splice(Number(b.dataset.rm), 1); paintItems();
});

// Imagens: as grandes são reduzidas no aparelho (até ~2000px) para o envio caber.
const MAX_FILES = 4, MAX_EACH = 1.2e6, MAX_TOTAL = 2.8e6, TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const toB64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
const canvasBlob = (c, type, q) => new Promise(ok => c.toBlob(ok, type, q));
async function shrink(file) {
  if (file.size <= MAX_EACH) return file;
  const bmp = await createImageBitmap(file);
  for (const side of [2000, 1500, 1100]) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = file.type === 'image/jpeg' ? await canvasBlob(c, 'image/jpeg', .86) : await canvasBlob(c, 'image/webp', .9);
    if (blob && blob.size <= MAX_EACH) return blob;
  }
  return null;
}
async function addFiles(list) {
  const msg = $('#o-msg'); msg.className = 'o-msg'; msg.textContent = '';
  for (const f of list) {
    if (images.length >= MAX_FILES) { msg.textContent = `No máximo ${MAX_FILES} imagens. Se tiver mais, mande pelo WhatsApp depois.`; break; }
    if (!TYPES.includes(f.type)) { msg.textContent = `“${f.name}” não é PNG, JPG ou WEBP.`; continue; }
    let blob; try { blob = await shrink(f); } catch { blob = null; }
    if (!blob) { msg.textContent = `“${f.name}” é grande demais. Mande essa pelo WhatsApp depois.`; continue; }
    const total = images.reduce((s, i) => s + i.size, 0) + blob.size;
    if (total > MAX_TOTAL) { msg.textContent = 'As imagens passaram do limite de envio. Mande as outras pelo WhatsApp depois.'; break; }
    const type = blob.type || f.type, ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[type] || 'img';
    images.push({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 60) + '.' + ext, type, size: blob.size, data: await toB64(blob), url: URL.createObjectURL(blob) });
  }
  paintThumbs(); paintStage();
}
function paintThumbs() {
  $('#thumbs').innerHTML = images.map((im, i) => `<li><img src="${im.url}" alt="${esc(im.name)}"><button type="button" data-img="${i}" aria-label="Tirar imagem">×</button></li>`).join('');
}
$('#files').addEventListener('change', e => { addFiles([...e.target.files]); e.target.value = ''; });
$('#thumbs').addEventListener('click', e => {
  const b = e.target.closest('[data-img]'); if (!b) return;
  const [im] = images.splice(Number(b.dataset.img), 1); URL.revokeObjectURL(im.url); paintThumbs(); paintStage();
});
const drop = $('#drop');
['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => addFiles([...(e.dataTransfer?.files || [])]));

$('#texto').addEventListener('input', e => { $('#texto-n').textContent = e.target.value.length; });

$('#order').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, msg = $('#o-msg'), btn = $('#send');
  msg.className = 'o-msg';
  const nome = f.nome.value.trim(), whatsapp = f.whatsapp.value.trim(), email = f.email.value.trim(), texto = f.texto.value.trim();
  const digits = whatsapp.replace(/\D/g, '');
  if (!items.length && !texto) { msg.textContent = 'Escolha ao menos uma peça ou escreva o seu pedido.'; return; }
  if (nome.length < 2) { msg.textContent = 'Coloque o seu nome.'; f.nome.focus(); return; }
  if (digits.length < 10 || digits.length > 13) { msg.textContent = 'Coloque um WhatsApp com DDD.'; f.whatsapp.focus(); return; }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { msg.textContent = 'Esse e-mail parece errado.'; f.email.focus(); return; }
  btn.disabled = true; btn.textContent = 'Enviando…';
  try {
    const r = await fetch('/api/laialaia', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome, whatsapp, email, texto, site: f.site.value,
        itens: items.map(({ piece, color, size, art, place, qty }) => ({ piece, color, size, art, place, qty })),
        imagens: images.map(({ name, type, data }) => ({ name, type, data })) }),
    });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(out.error || 'Não deu para enviar agora. Tente de novo em instantes.');
    $('#done-code').textContent = out.code || '';
    f.hidden = true; $('#done').hidden = false; $('#done').scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (err) {
    msg.textContent = err.message || 'Não deu para enviar agora. Tente de novo em instantes.';
  } finally { btn.disabled = false; btn.textContent = 'Enviar pedido'; }
});
$('#again').addEventListener('click', () => {
  items = []; images.forEach(i => URL.revokeObjectURL(i.url)); images = [];
  const f = $('#order'); f.reset(); f.hidden = false; $('#done').hidden = true; $('#texto-n').textContent = '0';
  paintItems(); paintThumbs(); paintStage(); $('#colecao').scrollIntoView({ behavior: 'smooth' });
});

// Contagem até o encontro (07/02/2027, 15h em Fortaleza).
const EVENT = Date.parse('2027-02-07T15:00:00-03:00');
function tick() {
  const ms = Math.max(0, EVENT - Date.now()), d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
  const set = (k, v) => { const el = document.querySelector(`[data-cd="${k}"]`); if (el) el.textContent = String(v).padStart(2, '0'); };
  set('d', d); set('h', h); set('m', m);
}
tick(); setInterval(tick, 30000);

paintOptions(); paintItems();
