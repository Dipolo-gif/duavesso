// Pagamento pela InfinitePay (Checkout Integrado): https://www.infinitepay.io/checkout-documentacao
//
// POST {code, email}            → cria o link de pagamento do pedido e devolve {url}.
// POST {check: {order_nsu, transaction_nsu, slug}} → confere na InfinitePay se o pedido foi pago.
//
// O valor cobrado sai do banco (get_order, que soma peças, frete, promoção e cupom no servidor),
// nunca do navegador. Só pedidos "aguardando_pagamento" recebem link.
// Enquanto HANDLE estiver vazio, o pagamento online fica desligado e a loja segue como antes.

// InfiniteTag da conta que recebe as vendas, sem o "$" (não é segredo: é o "usuário" da conta).
const HANDLE = (process.env.INFINITEPAY_HANDLE || '').trim().replace(/^\$/, '');

const SITE = 'https://loja-duavesso.vercel.app';
const SUPABASE_URL = 'https://bkyzkighkuswsssvicpy.supabase.co';
const SUPABASE_KEY = 'sb_publishable_9rzjsC4wmHSmBxlKZfIwJg_SlDprprm'; // chave pública, a mesma de dist/api.js
const INFINITEPAY = 'https://api.checkout.infinitepay.io';
const CODE_RE = /^AV-[A-Z0-9-]{4,40}$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}$/;

const fail = (res, status, error) => res.status(status).json({ error });

async function post(url, body, headers = {}) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  return { ok: r.ok, status: r.status, data };
}

// A documentação não diz o nome do campo do link na resposta; aceita os nomes prováveis.
function linkFrom(data) {
  if (!data || typeof data !== 'object') return null;
  for (const key of ['url', 'link', 'checkout_url', 'payment_url']) {
    const v = data[key];
    if (typeof v === 'string' && /^https:\/\/[^/]*infinitepay\.io\//.test(v)) return v;
  }
  return data.data ? linkFrom(data.data) : null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return fail(res, 405, 'Método não permitido.');
  if (!HANDLE) return fail(res, 503, 'O pagamento online ainda não está ativo.');

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  if (!body || typeof body !== 'object') return fail(res, 400, 'Pedido inválido.');

  try {
    // Conferência depois que o cliente volta da InfinitePay.
    if (body.check) {
      const { order_nsu, transaction_nsu, slug } = body.check;
      if (![order_nsu, transaction_nsu, slug].every(v => typeof v === 'string' && v.length > 0 && v.length <= 120))
        return fail(res, 400, 'Dados do pagamento incompletos.');
      const r = await post(`${INFINITEPAY}/payment_check`, { handle: HANDLE, order_nsu, transaction_nsu, slug });
      if (!r.ok || !r.data) return fail(res, 502, 'Não foi possível conferir o pagamento agora.');
      return res.status(200).json({
        paid: r.data.success === true && r.data.paid === true,
        amount: Number(r.data.paid_amount ?? r.data.amount ?? 0),
        installments: Number(r.data.installments || 1),
        capture_method: String(r.data.capture_method || ''),
      });
    }

    const code = String(body.code || '').trim().toUpperCase();
    const email = String(body.email || '').trim().toLowerCase();
    if (!CODE_RE.test(code) || !EMAIL_RE.test(email)) return fail(res, 400, 'Código ou e-mail do pedido inválido.');

    const found = await post(`${SUPABASE_URL}/rest/v1/rpc/get_order`, { p_code: code, p_email: email },
      { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` });
    if (!found.ok) return fail(res, 502, 'Não foi possível consultar o pedido agora.');
    const order = found.data;
    if (!order || !order.code) return fail(res, 404, 'Pedido não encontrado com esse código e e-mail.');
    if (order.status !== 'aguardando_pagamento') return fail(res, 409, 'Este pedido não está aguardando pagamento.');
    const total = Math.round(Number(order.total_cents));
    if (!Number.isFinite(total) || total < 100) return fail(res, 409, 'Valor do pedido inválido.');

    const link = await post(`${INFINITEPAY}/links`, {
      handle: HANDLE,
      order_nsu: order.code,
      items: [{ description: `Pedido ${order.code} · duavesso`, price: total, quantity: 1 }],
      redirect_url: `${SITE}/?pagamento=retorno`,
      customer: { email },
    });
    const url = linkFrom(link.data);
    if (!link.ok || !url) {
      console.error('infinitepay /links', link.status, JSON.stringify(link.data)?.slice(0, 500));
      return fail(res, 502, 'Não foi possível abrir o pagamento agora. Tente de novo em instantes.');
    }
    return res.status(200).json({ url });
  } catch (error) {
    console.error('pagamento', error);
    return fail(res, 502, 'Não foi possível falar com o pagamento agora. Tente de novo em instantes.');
  }
}
