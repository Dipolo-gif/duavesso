// Pedidos da página reservada do Encontro de Violeiros (duavesso.co/laialaia).
// Recebe as peças escolhidas, o texto e até 4 imagens, e manda tudo num e-mail para a duavesso
// (Resend), com as imagens em anexo. Nada é cobrado aqui: a conversa segue pelo WhatsApp.
import { randomBytes } from 'node:crypto';

const RESEND_KEY = (process.env.RESEND_API_KEY || '').trim();
const FROM = process.env.EMAIL_FROM || 'Duavesso <nao-responder@duavesso.co>';
const TO = (process.env.LAIALAIA_EMAIL || 'duavesso.co@gmail.com').trim();

const PIECES = { oversized: ['Camiseta oversized', true, ['preta', 'offwhite', 'cinza', 'marinho'], 'tee'],
  tshirt: ['T-shirt', true, ['preta', 'branca', 'offwhite', 'marinho'], 'tee'],
  sacola: ['Sacola', false, ['cru', 'preta'], 'bag'] };
const COLORS = { preta: 'Preta', offwhite: 'Off white', cinza: 'Cinza', marinho: 'Azul-marinho', branca: 'Branca', cru: 'Cru' };
const SIZES = ['P', 'M', 'G', 'GG', 'XG'];
const ARTS = { evento: 'Arte do encontro', minha: 'Minha imagem', ambas: 'Arte do encontro + minha imagem' };
const PLACES = { tee: { frente: 'Frente', costas: 'Costas', ambos: 'Frente e costas' }, bag: { frente: 'Um lado', ambos: 'Os dois lados' } };
const TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

// Freio simples contra abuso: até 5 envios a cada 10 minutos por IP (por instância).
const hits = new Map();
function limited(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 6e5);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 5;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);

// Confere o começo do arquivo para saber se é mesmo a imagem que diz ser.
function magicOK(buf, type) {
  if (type === 'image/png') return buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (type === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (type === 'image/webp') return buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP';
  return false;
}

export function parseOrder(body) {
  const b = body && typeof body === 'object' ? body : {};
  if (clean(b.site, 200)) return { error: 'spam' };
  const nome = clean(b.nome, 80), whatsapp = clean(b.whatsapp, 20), email = clean(b.email, 120), texto = clean(b.texto, 2000);
  const digits = whatsapp.replace(/\D/g, '');
  if (nome.length < 2) return { error: 'Coloque o seu nome.' };
  if (digits.length < 10 || digits.length > 13) return { error: 'Coloque um WhatsApp com DDD.' };
  if (email && !EMAIL_RE.test(email)) return { error: 'Esse e-mail parece errado.' };
  const rawItems = Array.isArray(b.itens) ? b.itens : [];
  if (rawItems.length > 20) return { error: 'Pedido grande demais.' };
  const itens = [];
  for (const it of rawItems) {
    const p = PIECES[it?.piece];
    const qty = Number(it?.qty);
    if (!p || !p[2].includes(it.color) || !ARTS[it.art] || !PLACES[p[3]][it.place] || !Number.isInteger(qty) || qty < 1 || qty > 50) return { error: 'Alguma peça veio com opção inválida. Recarregue a página.' };
    if (p[1] && !SIZES.includes(it.size)) return { error: 'Escolha o tamanho de cada camiseta.' };
    itens.push({ peca: p[0], cor: COLORS[it.color], tamanho: p[1] ? it.size : '', arte: ARTS[it.art], lugar: PLACES[p[3]][it.place], qty });
  }
  if (!itens.length && !texto) return { error: 'Escolha ao menos uma peça ou escreva o seu pedido.' };
  const rawImgs = Array.isArray(b.imagens) ? b.imagens : [];
  if (rawImgs.length > 4) return { error: 'No máximo 4 imagens.' };
  const imagens = []; let total = 0;
  for (const [i, im] of rawImgs.entries()) {
    const ext = TYPES[im?.type];
    const data = typeof im?.data === 'string' ? im.data : '';
    if (!ext || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return { error: 'Uma das imagens não é PNG, JPG ou WEBP.' };
    const buf = Buffer.from(data, 'base64');
    total += buf.length;
    if (buf.length < 100 || buf.length > 1.3e6 || total > 3e6 || !magicOK(buf, im.type)) return { error: 'Uma das imagens é grande demais ou não abriu.' };
    const base = clean(im.name, 80).replace(/\.[^.]*$/, '').replace(/[^\w\- ]+/g, '').trim().slice(0, 50) || `imagem-${i + 1}`;
    imagens.push({ filename: `${i + 1}-${base}.${ext}`, content: data });
  }
  return { nome, whatsapp, digits, email, texto, itens, imagens };
}

export function orderEmail(o, code) {
  const wa = `https://wa.me/${o.digits.length <= 11 ? '55' + o.digits : o.digits}`;
  const rows = o.itens.map((it, i) => `<tr><td style="padding:8px 10px;border-bottom:1px solid #e5dcc8;color:#8a6d3b">${i + 1}</td><td style="padding:8px 10px;border-bottom:1px solid #e5dcc8"><b>${it.qty}× ${esc(it.peca)}</b><br><span style="color:#555">${esc([it.cor, it.tamanho && 'tam. ' + it.tamanho, it.arte, it.lugar].filter(Boolean).join(' · '))}</span></td></tr>`).join('');
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:620px;margin:auto;color:#1b1b1b">
<div style="background:#0c1a28;color:#f3ecdd;padding:22px 26px"><div style="font-size:12px;letter-spacing:3px;color:#c9a96e">ENCONTRO DE VIOLEIROS · LAIALAIA</div><div style="font-family:Georgia,serif;font-size:26px;margin-top:6px">Pedido ${esc(code)}</div></div>
<div style="padding:22px 26px;background:#fbf8f1">
<p style="margin:0 0 6px"><b>${esc(o.nome)}</b></p>
<p style="margin:0 0 6px">WhatsApp: <a href="${wa}">${esc(o.whatsapp)}</a></p>
${o.email ? `<p style="margin:0 0 6px">E-mail: ${esc(o.email)}</p>` : ''}
<h3 style="font-family:Georgia,serif;margin:22px 0 8px">Peças</h3>
${rows ? `<table style="border-collapse:collapse;width:100%">${rows}</table>` : '<p style="color:#777">Nenhuma peça escolhida (ver texto).</p>'}
<h3 style="font-family:Georgia,serif;margin:22px 0 8px">Pedido, nas palavras do cliente</h3>
<div style="white-space:pre-wrap;background:#fff;border:1px solid #e5dcc8;padding:14px">${o.texto ? esc(o.texto) : '<span style="color:#777">(sem texto)</span>'}</div>
<p style="margin:22px 0 0;color:#555">${o.imagens.length ? `${o.imagens.length} imagem(ns) em anexo.` : 'Sem imagens.'}</p>
</div></div>`;
  const text = [`Pedido ${code} · Encontro de Violeiros`, `${o.nome} · WhatsApp ${o.whatsapp}${o.email ? ' · ' + o.email : ''}`, '',
    ...o.itens.map((it, i) => `${i + 1}. ${it.qty}x ${it.peca} · ${[it.cor, it.tamanho && 'tam. ' + it.tamanho, it.arte, it.lugar].filter(Boolean).join(' · ')}`),
    '', o.texto || '(sem texto)', '', `${o.imagens.length} imagem(ns) em anexo.`].join('\n');
  return { subject: `Laialaia · pedido ${code} de ${o.nome}`, html, text };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });
  if (!RESEND_KEY) return res.status(503).json({ error: 'Pedidos ainda não estão abertos.' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  if (limited(ip)) return res.status(429).json({ error: 'Muitos envios seguidos. Espere alguns minutos.' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const o = parseOrder(body);
  if (o.error === 'spam') return res.status(200).json({ ok: true, code: 'LA-0000' });
  if (o.error) return res.status(400).json({ error: o.error });
  const code = 'LA-' + randomBytes(3).toString('hex').toUpperCase();
  const mail = orderEmail(o, code);
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(20000),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${RESEND_KEY}` },
      body: JSON.stringify({ from: FROM, to: [TO], ...(o.email ? { reply_to: o.email } : {}), ...mail,
        ...(o.imagens.length ? { attachments: o.imagens } : {}) }),
    });
    if (!r.ok) { console.error('laialaia resend', r.status, (await r.text()).slice(0, 300)); throw new Error('resend'); }
  } catch {
    return res.status(502).json({ error: 'Não deu para enviar agora. Tente de novo em instantes.' });
  }
  return res.status(200).json({ ok: true, code });
}

export const config = { api: { bodyParser: { sizeLimit: '4.5mb' } } };
