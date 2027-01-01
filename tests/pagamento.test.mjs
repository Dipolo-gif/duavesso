// api/pagamento.js com o banco e a InfinitePay simulados (nenhuma chamada de verdade).
import test from 'node:test';
import assert from 'node:assert/strict';

let calls = [];
let orderReply = null;
let linkReply = { url: 'https://checkout.infinitepay.io/duavesso/abc123' };
let checkReply = { success: true, paid: true, amount: 15980, paid_amount: 15980, installments: 1, capture_method: 'pix' };

globalThis.fetch = async (url, options) => {
  const body = JSON.parse(options.body);
  calls.push({ url, body, headers: options.headers });
  const json = url.endsWith('/rpc/get_order') ? orderReply : url.endsWith('/rpc/infinitepay_registrar_pagamento') ? { ok: true, status: 'pago' }
    : url.endsWith('/links') ? linkReply : checkReply;
  return new Response(JSON.stringify(json), { status: 200, headers: { 'Content-Type': 'application/json' } });
};

function fakeRes() {
  return {
    statusCode: 200, body: null, headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
  };
}
async function load(handle, secret) {
  if (secret === undefined) delete process.env.PAGAMENTO_SEGREDO; else process.env.PAGAMENTO_SEGREDO = secret;
  if (handle === undefined) delete process.env.INFINITEPAY_HANDLE; else process.env.INFINITEPAY_HANDLE = handle;
  return (await import(`../api/pagamento.js?h=${encodeURIComponent(handle ?? '')}-${Math.random()}`)).default;
}
async function call(handler, body, method = 'POST', query = {}) {
  const res = fakeRes();
  await handler({ method, body, query }, res);
  return res;
}

test('sem InfiniteTag o pagamento fica desligado', async () => {
  const handler = await load(undefined);
  calls = [];
  const res = await call(handler, { code: 'AV-ABCDEFGH-1234', email: 'a@b.com' });
  assert.equal(res.statusCode, 503);
  assert.equal(calls.length, 0);
});

test('cria o link com o total que veio do banco', async () => {
  const handler = await load('$duavesso');
  calls = [];
  orderReply = { code: 'AV-ABCDEFGH-1234', status: 'aguardando_pagamento', total_cents: 15980 };
  const res = await call(handler, { code: 'av-abcdefgh-1234', email: ' Cliente@Exemplo.com ', total_cents: 1 });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.url, linkReply.url);
  const [db, link] = calls;
  assert.deepEqual(db.body, { p_code: 'AV-ABCDEFGH-1234', p_email: 'cliente@exemplo.com' });
  assert.equal(link.body.handle, 'duavesso');
  assert.equal(link.body.order_nsu, 'AV-ABCDEFGH-1234');
  assert.deepEqual(link.body.items, [{ description: 'Pedido AV-ABCDEFGH-1234 · duavesso', price: 15980, quantity: 1 }]);
  assert.equal(link.body.redirect_url, 'https://loja-duavesso.vercel.app/?pagamento=retorno');
});

test('pedido já pago ou de outro e-mail não recebe link', async () => {
  const handler = await load('duavesso');
  orderReply = { code: 'AV-ABCDEFGH-1234', status: 'pago', total_cents: 15980 };
  calls = [];
  assert.equal((await call(handler, { code: 'AV-ABCDEFGH-1234', email: 'a@b.com' })).statusCode, 409);
  assert.equal(calls.length, 1, 'não chama a InfinitePay');
  orderReply = null;
  assert.equal((await call(handler, { code: 'AV-ABCDEFGH-1234', email: 'a@b.com' })).statusCode, 404);
  assert.equal((await call(handler, { code: 'qualquer', email: 'x' })).statusCode, 400);
  assert.equal((await call(handler, {}, 'GET')).statusCode, 405);
});

test('link fora da InfinitePay é recusado', async () => {
  const handler = await load('duavesso');
  orderReply = { code: 'AV-ABCDEFGH-1234', status: 'aguardando_pagamento', total_cents: 15980 };
  linkReply = { url: 'https://golpe.example.com/pagar' };
  assert.equal((await call(handler, { code: 'AV-ABCDEFGH-1234', email: 'a@b.com' })).statusCode, 502);
  linkReply = { url: 'https://checkout.infinitepay.io/duavesso/abc123' };
});

test('confere o pagamento na volta', async () => {
  const handler = await load('duavesso');
  calls = [];
  const res = await call(handler, { check: { order_nsu: 'AV-ABCDEFGH-1234', transaction_nsu: 't-1', slug: 's-1' } });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.paid, true);
  assert.equal(res.body.amount, 15980);
  assert.deepEqual(calls[0].body, { handle: 'duavesso', order_nsu: 'AV-ABCDEFGH-1234', transaction_nsu: 't-1', slug: 's-1' });
  checkReply = { success: true, paid: false };
  assert.equal((await call(handler, { check: { order_nsu: 'AV-1', transaction_nsu: 't', slug: 's' } })).body.paid, false);
  assert.equal((await call(handler, { check: { order_nsu: 'AV-1' } })).statusCode, 400);
});

test('link pede o aviso automático (webhook) da InfinitePay', async () => {
  const handler = await load('duavesso');
  calls = [];
  orderReply = { code: 'AV-ABCDEFGH-1234', status: 'aguardando_pagamento', total_cents: 15980 };
  await call(handler, { code: 'AV-ABCDEFGH-1234', email: 'a@b.com' });
  assert.deepEqual(calls[1].body.webhook, { url: 'https://loja-duavesso.vercel.app/api/pagamento?origem=webhook', events: ['paid'] });
});

test('pagamento conferido é gravado no pedido com forma e parcelas', async () => {
  const handler = await load('duavesso', 'segredo-teste');
  checkReply = { success: true, paid: true, amount: 15980, paid_amount: 16500, installments: 3, capture_method: 'credit_card' };
  calls = [];
  const res = await call(handler, { check: { order_nsu: 'AV-ABCDEFGH-1234', transaction_nsu: 't-1', slug: 's-1',
    receipt_url: 'https://recibo.infinitepay.io/abc' } });
  assert.equal(res.body.recorded, true);
  assert.equal(res.body.installments, 3);
  const save = calls.find(c => c.url.endsWith('/rpc/infinitepay_registrar_pagamento'));
  assert.deepEqual(save.body, { p_secret: 'segredo-teste', p_code: 'AV-ABCDEFGH-1234', p_method: 'credit_card',
    p_installments: 3, p_amount_cents: 15980, p_paid_cents: 16500, p_transaction_nsu: 't-1',
    p_receipt_url: 'https://recibo.infinitepay.io/abc' });
});

test('não pago não grava nada', async () => {
  const handler = await load('duavesso', 'segredo-teste');
  checkReply = { success: true, paid: false };
  calls = [];
  await call(handler, { check: { order_nsu: 'AV-ABCDEFGH-1234', transaction_nsu: 't-1', slug: 's-1' } });
  assert.equal(calls.some(c => c.url.includes('registrar')), false);
});

test('webhook só vale depois de conferido na InfinitePay', async () => {
  const handler = await load('duavesso', 'segredo-teste');
  checkReply = { success: true, paid: true, amount: 5000, paid_amount: 5000, installments: 1, capture_method: 'pix' };
  calls = [];
  const res = await call(handler, { invoice_slug: 's-9', order_nsu: 'AV-ABCDEFGH-1234', transaction_nsu: 't-9',
    amount: 999999, capture_method: 'pix' }, 'POST', { origem: 'webhook' });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(calls[0].body, { handle: 'duavesso', order_nsu: 'AV-ABCDEFGH-1234', transaction_nsu: 't-9', slug: 's-9' });
  const save = calls.find(c => c.url.endsWith('/rpc/infinitepay_registrar_pagamento'));
  assert.equal(save.body.p_paid_cents, 5000, 'usa o valor conferido, não o do aviso');
  calls = [];
  assert.equal((await call(handler, { foo: 1 }, 'POST', { origem: 'webhook' })).statusCode, 200);
  assert.equal(calls.length, 0);
});
