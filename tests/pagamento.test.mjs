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
  const json = url.endsWith('/rpc/get_order') ? orderReply : url.endsWith('/links') ? linkReply : checkReply;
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
async function load(handle) {
  if (handle === undefined) delete process.env.INFINITEPAY_HANDLE; else process.env.INFINITEPAY_HANDLE = handle;
  return (await import(`../api/pagamento.js?h=${encodeURIComponent(handle ?? '')}-${Math.random()}`)).default;
}
async function call(handler, body, method = 'POST') {
  const res = fakeRes();
  await handler({ method, body }, res);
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
