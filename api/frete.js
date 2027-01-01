// Frete pelo Melhor Envio (https://docs.melhorenvio.com.br)
//
// POST {cep, pieces, goods_cents}        → cota o frete no Melhor Envio, grava a cotação no banco
//                                          (com a senha do servidor) e devolve {quote_id, options}.
//                                          O pedido (place_order) usa o preço gravado, não o do navegador.
// POST {acao:'etiqueta', code}           → só admin (token da sessão): coloca o envio no carrinho do
//   + Authorization: Bearer <sessão>       Melhor Envio, paga com o saldo da carteira, gera e devolve o
//                                          link da etiqueta. Grava rastreio, marca como enviado e manda
//                                          o e-mail de rastreio ao cliente (uma vez só).
//
// Variáveis na Vercel:
//   MELHORENVIO_TOKEN     token do Melhor Envio (segredo)
//   MELHORENVIO_SANDBOX   "1" para usar o ambiente de testes
//   MELHORENVIO_SERVICOS  ids dos serviços oferecidos (padrão "1,2" = Correios PAC e SEDEX)
//   PAGAMENTO_SEGREDO     senha do servidor (a mesma do pagamento)
import { shippedEmail } from './_emails.js';

const TOKEN = (process.env.MELHORENVIO_TOKEN || '').trim();
const SECRET = (process.env.PAGAMENTO_SEGREDO || '').trim();
const RESEND_KEY = (process.env.RESEND_API_KEY || '').trim();
const FROM = process.env.EMAIL_FROM || 'Duavesso <nao-responder@duavesso.co>';
const ME = process.env.MELHORENVIO_SANDBOX === '1' ? 'https://sandbox.melhorenvio.com.br' : 'https://melhorenvio.com.br';
const SERVICES = (process.env.MELHORENVIO_SERVICOS || '1,2').split(',').map(s => s.trim()).filter(s => /^[0-9]{1,5}$/.test(s));
const ORIGIN_CEP = (process.env.MELHORENVIO_CEP_ORIGEM || '59086420').replace(/\D/g, '');
const SUPABASE_URL = 'https://bkyzkighkuswsssvicpy.supabase.co';
const SUPABASE_KEY = 'sb_publishable_9rzjsC4wmHSmBxlKZfIwJg_SlDprprm'; // chave pública

// Camiseta dobrada em envelope: 300 g, 28 × 22 × 4 cm
export const PIECE = { width: 22, height: 4, length: 28, weight: 0.3 };
const CODE_RE = /^AV-[A-Z0-9-]{4,40}$/;

const fail = (res, status, error) => res.status(status).json({ error });

async function call(url, { method = 'POST', body, headers = {}, timeout = 15000 } = {}) {
  const r = await fetch(url, {
    method, headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(timeout),
  });
  const text = await r.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  return { ok: r.ok, status: r.status, data };
}
const me = (path, body, method = 'POST') => call(`${ME}/api/v2${path}`, {
  method, body, timeout: 20000,
  headers: { Authorization: `Bearer ${TOKEN}`, 'User-Agent': 'Duavesso (duavesso.co@gmail.com)' },
});
const rpc = (fn, args, jwt) => call(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
  body: args, headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${jwt || SUPABASE_KEY}` },
});

// Mensagem legível de um erro do Melhor Envio
export function meError(r, fallback) {
  if (r.status === 401) return 'O token do Melhor Envio venceu ou está errado. Gere outro e troque na Vercel.';
  const d = r.data || {};
  const first = v => (Array.isArray(v) ? v[0] : v);
  const errs = d.errors && typeof d.errors === 'object' ? Object.values(d.errors).map(first).filter(Boolean) : [];
  const msg = errs[0] || d.error || d.message;
  if (/saldo|balance|insufficient/i.test(String(msg))) return 'Saldo insuficiente na carteira do Melhor Envio. Coloque saldo e tente de novo.';
  return typeof msg === 'string' && msg.length < 240 ? msg : fallback;
}

// Resposta da cotação → opções limpas, da mais barata para a mais cara
export function parseQuote(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(s => s && !s.error && s.id != null).map(s => {
    const price = Math.round(Number(s.custom_price ?? s.price) * 100);
    const days = Number(s.custom_delivery_time ?? s.delivery_time);
    const company = String(s.company?.name || '').trim();
    const name = String(s.name || '').trim();
    const volumes = (Array.isArray(s.packages) ? s.packages : []).map(p => ({
      height: Number(p.dimensions?.height ?? p.height), width: Number(p.dimensions?.width ?? p.width),
      length: Number(p.dimensions?.length ?? p.length), weight: Number(p.weight),
    })).filter(v => [v.height, v.width, v.length, v.weight].every(n => Number.isFinite(n) && n > 0));
    return {
      id: String(s.id), label: (company && !name.toLowerCase().includes(company.toLowerCase()) ? `${company} ${name}` : name).slice(0, 60),
      price_cents: price, days: Number.isFinite(days) ? Math.round(days) : null, package: volumes,
    };
  }).filter(o => Number.isInteger(o.price_cents) && o.price_cents > 0 && o.label.length >= 2)
    .sort((a, b) => a.price_cents - b.price_cents);
}

// "Rua X, 123 - Ap 4" → {street, number, complement}
export function splitAddress(full) {
  const m = String(full || '').match(/^(.*?),\s*([0-9]+[A-Za-z]?|s\/n)\s*(?:-\s*(.*))?$/i);
  return m ? { street: m[1].trim(), number: m[2], complement: (m[3] || '').trim() } : { street: String(full || '').trim(), number: 'S/N', complement: '' };
}

// Corpo do envio no carrinho do Melhor Envio
export function cartBody(o) {
  const s = o.sender || {}, to = splitAddress(o.address);
  const doc = String(s.document || '').replace(/\D/g, '');
  const service = /^me:[0-9]+$/.test(o.shipping) ? Number(o.shipping.slice(3)) : o.shipping === 'express' ? 2 : 1;
  const pieces = (o.items || []).reduce((n, i) => n + i.qty, 0) || 1;
  const quoted = Array.isArray(o.package?.volumes) && o.package.volumes.length ? o.package.volumes : null;
  const volumes = quoted || [{ ...PIECE, height: Math.min(100, PIECE.height * pieces), weight: Math.round(PIECE.weight * pieces * 100) / 100 }];
  const value = Math.max(1, Math.round(o.subtotal_cents)) / 100;
  return {
    service,
    from: {
      name: s.name, phone: s.phone, email: s.email || 'duavesso.co@gmail.com',
      document: doc.length === 11 ? doc : '', company_document: doc.length === 14 ? doc : '', state_register: '',
      address: s.address, complement: s.complement || '', number: s.number, district: s.district,
      city: s.city, country_id: 'BR', postal_code: String(s.cep || '').replace(/\D/g, ''), state_abbr: s.uf,
    },
    to: {
      name: o.name, phone: o.phone || '', email: o.email, document: o.cpf || '', company_document: '', state_register: '',
      address: to.street, complement: to.complement, number: to.number, district: o.district || '',
      city: o.city, country_id: 'BR', postal_code: String(o.cep || '').replace(/\D/g, ''), state_abbr: o.uf || '',
    },
    products: (o.items || []).map(i => ({ name: `${i.name} (${i.size})`.slice(0, 100), quantity: String(i.qty), unitary_value: (i.unit_price_cents / 100).toFixed(2) })),
    volumes,
    options: {
      insurance_value: value, receipt: false, own_hand: false, reverse: false, non_commercial: true,
      platform: 'Duavesso', reminder: o.code, tags: [{ tag: o.code, url: null }],
    },
  };
}

// Limite simples por IP (por instância): 40 cotações por minuto
const hits = new Map();
function tooMany(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60000);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 40;
}

async function quote(req, res) {
  const { cep, pieces, goods_cents } = req.body || {};
  const digits = String(cep || '').replace(/\D/g, '');
  if (!/^[0-9]{8}$/.test(digits)) return fail(res, 400, 'CEP inválido.');
  if (!Number.isInteger(pieces) || pieces < 1 || pieces > 300) return fail(res, 400, 'Quantidade inválida.');
  if (!Number.isInteger(goods_cents) || goods_cents < 0 || goods_cents > 10000000) return fail(res, 400, 'Valor inválido.');
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  if (tooMany(ip)) return fail(res, 429, 'Muitas consultas de frete. Espere um minuto.');

  const r = await me('/me/shipment/calculate', {
    from: { postal_code: ORIGIN_CEP }, to: { postal_code: digits },
    products: [{ id: 'camiseta', ...PIECE, insurance_value: Math.round(goods_cents / pieces) / 100, quantity: pieces }],
    options: { receipt: false, own_hand: false }, services: SERVICES.join(','),
  });
  if (!r.ok) return fail(res, 502, meError(r, 'Não foi possível calcular o frete agora.'));
  const options = parseQuote(r.data);
  if (!options.length) return fail(res, 422, 'Nenhuma transportadora atende esse CEP agora. Confira o CEP.');

  const saved = await rpc('frete_salvar_cotacao', { p_secret: SECRET, p_cep: digits, p_pieces: pieces, p_goods_cents: goods_cents, p_options: options });
  if (!saved.ok || typeof saved.data !== 'string') return fail(res, 502, 'Não foi possível guardar a cotação. Tente de novo.');
  return res.status(200).json({ quote_id: saved.data, options: options.map(({ id, label, price_cents, days }) => ({ id, label, price_cents, days })) });
}

async function sendShippedEmail(info) {
  if (!RESEND_KEY || !info?.email) return false;
  const mail = shippedEmail({ name: info.name, code: info.code, tracking: info.tracking, service: info.service, track_token: info.track_token });
  const r = await call('https://api.resend.com/emails', {
    body: { from: FROM, to: [info.email], subject: mail.subject, html: mail.html, text: mail.text },
    headers: { Authorization: `Bearer ${RESEND_KEY}` },
  });
  return r.ok;
}

async function label(req, res) {
  const jwt = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!jwt || jwt.length > 4000) return fail(res, 401, 'Entre no painel de novo.');
  if (!CODE_RE.test(code)) return fail(res, 400, 'Pedido inválido.');

  // require_admin no banco: só admin passa daqui
  const got = await rpc('admin_order_for_label', { p_code: code }, jwt);
  if (!got.ok) return fail(res, got.status === 401 || got.status === 403 ? 403 : 400, got.data?.message || 'Sem acesso a este pedido.');
  const o = got.data;
  if (o.label_url) return res.status(200).json({ url: o.label_url, tracking: o.tracking_code, reused: true });
  if (!['pago', 'em_producao', 'enviado'].includes(o.status)) return fail(res, 409, 'Só dá para gerar etiqueta de pedido pago.');
  const s = o.sender || {};
  if (!s.name || !s.document || !s.address) return fail(res, 409, 'Preencha o remetente das etiquetas (aba Pedidos › Remetente) antes.');
  if (!o.cpf || !o.district) return fail(res, 409, 'Este pedido não tem CPF ou bairro do cliente. Gere a etiqueta direto no site do Melhor Envio.');

  // 1) carrinho (uma vez só: o id fica guardado no pedido)
  let id = o.me_order_id;
  if (!id) {
    const cart = await me('/me/cart', cartBody(o));
    if (!cart.ok || !cart.data?.id) return fail(res, 502, meError(cart, 'O Melhor Envio recusou o envio.'));
    id = String(cart.data.id);
    await rpc('admin_save_label', { p_code: code, p_me_order_id: id, p_tracking: null, p_label_url: null, p_sent: false }, jwt);
  }

  // 2) paga, gera e imprime, conforme o ponto em que o envio está
  let info = await me(`/me/orders/${encodeURIComponent(id)}`, undefined, 'GET');
  let status = info.data?.status;
  if (status === 'pending') {
    const pay = await me('/me/shipment/checkout', { orders: [id] });
    if (!pay.ok) return fail(res, 402, meError(pay, 'Não foi possível pagar a etiqueta com o saldo do Melhor Envio.'));
    status = 'released';
  }
  if (status === 'released') {
    const gen = await me('/me/shipment/generate', { orders: [id] });
    if (!gen.ok) return fail(res, 502, meError(gen, 'Etiqueta paga, mas não foi gerada ainda. Tente de novo em instantes.'));
  }
  const print = await me('/me/shipment/print', { mode: 'public', orders: [id] });
  const url = typeof print.data?.url === 'string' && /^https:\/\//.test(print.data.url) ? print.data.url : null;
  if (!url) return fail(res, 502, meError(print, 'Etiqueta gerada, mas o link para imprimir não veio. Tente de novo.'));

  info = await me(`/me/orders/${encodeURIComponent(id)}`, undefined, 'GET');
  const tracking = [info.data?.tracking, info.data?.self_tracking, info.data?.melhorenvio_tracking]
    .find(t => typeof t === 'string' && /^[A-Za-z0-9-]{4,40}$/.test(t)) || null;

  const saved = await rpc('admin_save_label', { p_code: code, p_me_order_id: id, p_tracking: tracking, p_label_url: url, p_sent: true }, jwt);
  let emailed = false;
  if (saved.ok && saved.data?.first) emailed = await sendShippedEmail(saved.data).catch(() => false);
  return res.status(200).json({ url, tracking, emailed });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'Use POST.');
  if (!TOKEN || !SECRET) return fail(res, 503, 'Frete do Melhor Envio ainda não configurado.');
  try {
    if (req.body?.acao === 'etiqueta') return await label(req, res);
    return await quote(req, res);
  } catch (error) {
    return fail(res, 502, error?.name === 'TimeoutError' ? 'O Melhor Envio demorou para responder. Tente de novo.' : 'Erro ao falar com o Melhor Envio.');
  }
}
