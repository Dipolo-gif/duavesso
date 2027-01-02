// Página reservada do Encontro de Violeiros (duavesso.co/laialaia).
// Pedido normal da loja: place_order com a entrega "evento" (sem frete), imagens no bucket "designs"
// e pagamento pela InfinitePay, igual ao checkout da duavesso (migração 0028).
import { rpc, uploadDesign, payOrder, fetchLivePrices } from './api.js';
import { money, INSTALLMENTS } from './commerce.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PIECES = {
  'laialaia-line': { label: 'Marble Line', price: 12990, note: 'oversized · 220 g · 100% algodão', colors: ['petroleo', 'fogo'] },
  'laialaia-heavy': { label: 'Marble Heavy', price: 9990, note: 'oversized · 220 g · 100% algodão', colors: ['azul-claro', 'preto', 'marrom'] },
};
// Cores (a primeira é o azul claro marmorizado). photos: as fotos de cada cor, na ordem da galeria.
const FOTOS = ['Costas', 'Frente', 'Costas', 'Frente', 'Lado', 'Lado'].map((alt, i) => ({ n: i + 1, alt }));
const COLORS = { 'azul-claro': ['Azul claro', '#79b4e3', FOTOS], preto: ['Preta', '#3a3a3c', FOTOS], marrom: ['Marrom', '#6e4a38', FOTOS], petroleo: ['Petróleo', '#1f4a6e', FOTOS], fogo: ['Fogo', '#7a1f33', FOTOS] };
const SIZES = ['PP', 'P', 'M', 'G', 'GG', 'XG'];
const ARTS = { evento: 'Arte Laia Laia', minha: 'Minha imagem', ambas: 'Laia Laia + minha imagem' };
const PLACES = { frente: 'Frente', costas: 'Costas', ambos: 'Frente e costas' };

const state = { piece: 'laialaia-line', color: 'petroleo', size: 'M', art: 'evento', place: 'costas' };
let shot = 0;
let items = [];
let images = []; // {blob, type, ext, url}

const radio = (name, value, html, checked) =>
  `<label class="opt"><input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}><span>${html}</span></label>`;

function paintOptions() {
  $('#pieces').innerHTML = Object.entries(PIECES).map(([k, v]) =>
    radio('piece', k, `${v.label}<small>${money(v.price)}</small><small class="note">${v.note}</small>`, k === state.piece)).join('');
  const cs = PIECES[state.piece].colors;
  if (!cs.includes(state.color)) state.color = cs[0];
  $('#colors').innerHTML = cs.map(k => { const [n, hex] = COLORS[k];
    return radio('color', k, `<i style="background:${hex}"></i>${n}`, k === state.color); }).join('');
  $('#sizes').innerHTML = SIZES.map(s => radio('size', s, s, s === state.size)).join('');
  $('#arts').innerHTML = Object.entries(ARTS).map(([k, v]) => radio('art', k, v, k === state.art)).join('');
  $('#places').innerHTML = Object.entries(PLACES).map(([k, v]) => radio('place', k, v, k === state.place)).join('');
  paintStage();
}

const photoPic = (c, n, alt) => `<picture><source type="image/webp" srcset="assets/laialaia-${c}-${n}-600.webp 600w, assets/laialaia-${c}-${n}-1000.webp 1000w" sizes="(max-width:860px) 92vw, 520px"><img src="assets/laialaia-${c}-${n}-1000.jpg" alt="${esc(alt)}" width="1000" height="1249"></picture>`;
function paintStage() {
  const p = PIECES[state.piece], [cname, hex, photos] = COLORS[state.color];
  $('#places-wrap').hidden = state.art === 'evento';
  const side = state.art === 'evento' ? ' · violão no peito, quadrinho nas costas' : state.place === 'costas' ? ' · sua imagem nas costas' : state.place === 'ambos' ? ' · sua imagem na frente e nas costas' : ' · sua imagem na frente';
  $('#stage-cap').textContent = `${p.label} · ${cname}${side}`;
  if (photos) {
    shot = Math.min(shot, photos.length - 1);
    const stage = $('#stage'); stage.className = 'stage photo';
    stage.innerHTML = photoPic(state.color, photos[shot].n, `${p.label} ${cname}, ${photos[shot].alt.toLowerCase()}`);
    $('#gal').innerHTML = photos.map((f, i) => `<li><button type="button" data-shot="${i}" aria-label="Foto ${i + 1}: ${esc(f.alt)}"${i === shot ? ' aria-current="true"' : ''}><img src="assets/laialaia-${state.color}-${f.n}-600.webp" alt="" width="600" height="750" loading="lazy"></button></li>`).join('');
    return;
  }
  $('#stage').className = 'stage'; $('#gal').innerHTML = '';
  const ink = '#1d2f4d';
  const mine = images[0]?.url, showEvent = state.art !== 'minha', showMine = state.art !== 'evento', cy = 150;
  let art = '';
  const ys = showMine ? [cy - 40, cy - 23, cy - 10] : [cy - 10, cy + 8, cy + 28];
  if (showEvent) art += `<g fill="${ink}" text-anchor="middle" font-family="Cormorant Garamond,Georgia,serif">
      <text x="150" y="${ys[0]}" font-size="15" letter-spacing="1.5">ENCONTRO</text>
      <text x="150" y="${ys[1]}" font-size="15" letter-spacing="1.5">DE VIOLEIROS</text>
      <text x="150" y="${ys[2]}" font-size="8" letter-spacing="2" opacity=".8">FORTALEZA · 2027</text></g>`;
  if (showMine) art += mine
    ? `<image href="${mine}" x="115" y="${cy + (showEvent ? 4 : -40)}" width="70" height="70" preserveAspectRatio="xMidYMid meet"/>`
    : `<rect x="117" y="${cy + (showEvent ? 6 : -38)}" width="66" height="66" fill="none" stroke="${ink}" stroke-dasharray="4 3" opacity=".7"/>
       <text x="150" y="${cy + (showEvent ? 43 : -1)}" fill="${ink}" font-size="9" text-anchor="middle" font-family="Jost,Arial" opacity=".8">sua imagem</text>`;
  const shape = `<path d="M96 46 L60 58 L18 98 L44 132 L70 116 L70 266 L230 266 L230 116 L256 132 L282 98 L240 58 L204 46 C196 64 176 74 150 74 C124 74 104 64 96 46Z" fill="${hex}" stroke="#00000040" stroke-width="1.5"/>
       <path d="M96 46 C104 64 124 74 150 74 C176 74 196 64 204 46" fill="none" stroke="#00000033" stroke-width="3"/>`;
  $('#stage').innerHTML = `<svg viewBox="0 0 300 300" role="img" aria-label="${esc(p.label)} ${esc(cname)}">${shape}${art}</svg>`;
}
$('#gal').addEventListener('click', e => { const b = e.target.closest('[data-shot]'); if (!b) return; shot = Number(b.dataset.shot); paintStage(); });

$('#builder').addEventListener('change', e => {
  const t = e.target;
  if (t.name && t.name in state) { state[t.name] = t.value; if (t.name === 'piece') paintOptions(); else paintStage(); }
});
$('#builder').addEventListener('click', e => {
  const b = e.target.closest('[data-q]'); if (!b) return;
  const q = $('#qty'); q.value = Math.min(10, Math.max(1, (parseInt(q.value, 10) || 1) + Number(b.dataset.q)));
});

const totalCents = () => items.reduce((s, it) => s + PIECES[it.piece].price * it.qty, 0);
function paintItems() {
  $('#items').innerHTML = items.length ? items.map((it, i) => {
    const bits = [COLORS[it.color][0], `tam. ${it.size}`, ARTS[it.art], it.art === 'evento' ? '' : `sua imagem: ${PLACES[it.place].toLowerCase()}`].filter(Boolean);
    return `<li><span><b>${it.qty}× ${esc(PIECES[it.piece].label)}</b><small>${esc(bits.join(' · '))}</small></span><span class="price">${money(PIECES[it.piece].price * it.qty)}</span><button type="button" data-rm="${i}">tirar</button></li>`;
  }).join('') : '<li class="empty">Nenhuma peça ainda. Monte acima e toque em “Adicionar ao pedido”.</li>';
  paintTotals();
}
function paintTotals() {
  const t = totalCents(), card = new FormData($('#order')).get('pagamento') === 'Cartão';
  const sel = $('#parcelas'), keep = sel.value;
  sel.innerHTML = Array.from({ length: INSTALLMENTS }, (_, i) => `<option value="${i + 1}">${i + 1}x de ${money(Math.ceil(t / (i + 1)))} sem juros</option>`).join('');
  if (keep) sel.value = keep;
  $('#inst-wrap').hidden = !card;
  $('#inst-note').textContent = `em até ${INSTALLMENTS}x sem juros`;
  $('#totals').innerHTML = `<div><dt>Peças</dt><dd>${money(t)}</dd></div><div><dt>Entrega no Encontro</dt><dd>Grátis</dd></div><div class="tot"><dt>Total</dt><dd>${money(t)}</dd></div>`;
}
$('#add').addEventListener('click', () => {
  if (items.length >= 20) return;
  const qty = Math.min(10, Math.max(1, parseInt($('#qty').value, 10) || 1));
  const pick = { ...state, place: state.art === 'evento' ? 'ambos' : state.place };
  const same = items.find(it => ['piece', 'color', 'size', 'art', 'place'].every(k => it[k] === pick[k]));
  if (same) same.qty = Math.min(10, same.qty + qty); else items.push({ ...pick, qty });
  paintItems();
  const b = $('#add'); b.textContent = 'Adicionada ✓'; b.classList.add('flash');
  setTimeout(() => { b.textContent = 'Adicionar ao pedido'; b.classList.remove('flash'); }, 1400);
});
$('#items').addEventListener('click', e => {
  const b = e.target.closest('[data-rm]'); if (!b) return;
  items.splice(Number(b.dataset.rm), 1); paintItems();
});

// Imagens: vão em boa resolução para a estampa (até ~4,5 MB cada; as maiores são reduzidas no aparelho).
const MAX_FILES = 4, MAX_EACH = 4.5e6, EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const canvasBlob = (c, type, q) => new Promise(ok => c.toBlob(ok, type, q));
async function shrink(file) {
  if (file.size <= MAX_EACH) return file;
  const bmp = await createImageBitmap(file);
  for (const side of [3600, 2800, 2000]) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = file.type === 'image/jpeg' ? await canvasBlob(c, 'image/jpeg', .9) : await canvasBlob(c, 'image/webp', .92);
    if (blob && blob.size <= MAX_EACH) return blob;
  }
  return null;
}
async function addFiles(list) {
  const msg = $('#o-msg'); msg.textContent = '';
  for (const f of list) {
    if (images.length >= MAX_FILES) { msg.textContent = `No máximo ${MAX_FILES} imagens.`; break; }
    if (!EXT[f.type]) { msg.textContent = `“${f.name}” não é PNG, JPG ou WEBP.`; continue; }
    let blob; try { blob = await shrink(f); } catch { blob = null; }
    if (!blob) { msg.textContent = `“${f.name}” é grande demais.`; continue; }
    const type = EXT[blob.type] ? blob.type : f.type;
    images.push({ blob, type, ext: EXT[type], url: URL.createObjectURL(blob) });
  }
  paintThumbs(); paintStage();
}
function paintThumbs() {
  $('#thumbs').innerHTML = images.map((im, i) => `<li><img src="${im.url}" alt="Imagem ${i + 1}"><button type="button" data-img="${i}" aria-label="Tirar imagem">×</button></li>`).join('');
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
$('#order').addEventListener('change', e => { if (e.target.name === 'pagamento') paintTotals(); });
$('#order').elements.namedItem('whatsapp').addEventListener('input', e => {
  const d = e.target.value.replace(/\D/g, '').slice(0, 11);
  e.target.value = d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d;
});

$('#order').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, msg = $('#o-msg'), btn = $('#send'), el = k => f.elements.namedItem(k);
  const nome = el('nome').value.trim(), email = el('email').value.trim(), texto = el('texto').value.trim();
  const phone = el('whatsapp').value.replace(/\D/g, ''), pay = new FormData(f).get('pagamento');
  msg.textContent = '';
  if (!items.length) { msg.textContent = 'Monte ao menos uma peça e toque em “Adicionar ao pedido”.'; $('#colecao').scrollIntoView({ behavior: 'smooth' }); return; }
  if (nome.length < 3) { msg.textContent = 'Coloque o seu nome.'; el('nome').focus(); return; }
  if (!/^[0-9]{10,11}$/.test(phone)) { msg.textContent = 'Coloque um WhatsApp com DDD.'; el('whatsapp').focus(); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { msg.textContent = 'Coloque um e-mail válido.'; el('email').focus(); return; }
  if (items.some(it => it.art !== 'evento') && !images.length && !texto) { msg.textContent = 'Você escolheu “minha imagem”: envie a imagem ou explique no texto.'; return; }
  btn.disabled = true;
  try {
    btn.textContent = images.length ? 'Enviando as imagens…' : 'Registrando pedido…';
    const attachments = await Promise.all(images.map(im => uploadDesign(`${crypto.randomUUID()}/ref.${im.ext}`, im.blob)));
    btn.textContent = 'Registrando pedido…';
    const result = await rpc('place_order', {
      p_customer: { name: nome, email, phone, ...(texto ? { notes: texto } : {}), ...(attachments.length ? { attachments } : {}),
        ...(pay === 'Cartão' ? { installments: Number($('#parcelas').value || 1) } : {}) },
      p_shipping: 'evento', p_payment: pay,
      p_items: items.map(it => ({ kind: 'catalog', product_id: it.piece, base: it.color, size: it.size, qty: it.qty, design: { arte: it.art, lugar: it.place } })),
    });
    btn.textContent = 'Abrindo o pagamento…';
    try { location.assign(await payOrder(result.code, email)); return; }
    catch (err) {
      $('#done-code').textContent = result.code; $('#done-err').textContent = err?.message ? ` (${err.message})` : '';
      f.hidden = true; $('#done').hidden = false; $('#done').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  } catch (err) {
    msg.textContent = err?.message || 'Não deu para registrar o pedido agora. Tente de novo em instantes.';
  } finally { btn.disabled = false; btn.textContent = 'Finalizar e pagar'; }
});

// Preço de verdade vem do banco (editável no admin, em Peças e custos).
fetchLivePrices().then(rows => {
  if (!Array.isArray(rows)) return;
  let changed = false;
  for (const r of rows) if (PIECES[r.id] && Number.isInteger(r.price_cents) && PIECES[r.id].price !== r.price_cents) { PIECES[r.id].price = r.price_cents; changed = true; }
  if (changed) { paintOptions(); paintItems(); }
}).catch(() => {});

paintOptions(); paintItems();
