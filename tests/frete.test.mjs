import test from 'node:test';
import assert from 'node:assert/strict';

process.env.MELHORENVIO_TOKEN = 'tok-teste';
process.env.PAGAMENTO_SEGREDO = 'seg-teste';
process.env.RESEND_API_KEY = 're-teste';
const mod = await import('../api/frete.js');
const { parseQuote, cartBody, splitAddress, meError } = mod;
const handler = mod.default;

function mockRes() {
  return { code: 0, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
}
function withFetch(routes, fn) {
  const calls = [], orig = globalThis.fetch;
  globalThis.fetch = async (url, opt = {}) => {
    const body = opt.body ? JSON.parse(opt.body) : undefined;
    calls.push({ url: String(url), method: opt.method, body, headers: opt.headers });
    for (const [re, reply] of routes) if (re.test(String(url))) {
      const [status, data] = typeof reply === 'function' ? reply(body) : reply;
      return new Response(data === undefined ? '' : JSON.stringify(data), { status });
    }
    return new Response('{}', { status: 404 });
  };
  return fn(calls).finally(() => { globalThis.fetch = orig; });
}

const QUOTE = [
  { id: 2, name: 'SEDEX', price: '35.10', custom_price: '35.10', delivery_time: 3, custom_delivery_time: 3, company: { name: 'Correios' },
    packages: [{ dimensions: { height: 4, width: 22, length: 28 }, weight: '0.30' }] },
  { id: 1, name: 'PAC', price: '20.00', custom_price: '19.50', delivery_time: 8, custom_delivery_time: 9, company: { name: 'Correios' },
    packages: [{ dimensions: { height: 4, width: 22, length: 28 }, weight: '0.30' }] },
  { id: 3, name: '.Package', error: 'Serviço indisponível para o trecho.', company: { name: 'Jadlog' } },
];

test('cotação: tira as indisponíveis, usa o preço personalizado e ordena do mais barato', () => {
  const out = parseQuote(QUOTE);
  assert.equal(out.length, 2);
  assert.deepEqual(out.map(o => [o.id, o.label, o.price_cents, o.days]), [['1', 'Correios PAC', 1950, 9], ['2', 'Correios SEDEX', 3510, 3]]);
  assert.deepEqual(out[0].package, [{ height: 4, width: 22, length: 28, weight: 0.3 }]);
  assert.deepEqual(parseQuote(null), []);
});

test('endereço "Rua, número - complemento" vira campos separados', () => {
  assert.deepEqual(splitAddress('Rua das Flores, 123 - Ap 4'), { street: 'Rua das Flores', number: '123', complement: 'Ap 4' });
  assert.deepEqual(splitAddress('Av. Brasil, s/n'), { street: 'Av. Brasil', number: 's/n', complement: '' });
  assert.equal(splitAddress('Sem número').number, 'S/N');
});

test('corpo do carrinho: serviço, CPF/CNPJ, volumes e declaração de conteúdo', () => {
  const order = {
    code: 'AV-1-ABC', shipping: 'me:2', name: 'Ana Souza', email: 'ana@x.com', cpf: '52998224725', phone: '84999990000',
    cep: '59000-000', city: 'Natal', uf: 'RN', address: 'Rua A, 10 - Casa', district: 'Centro', subtotal_cents: 28780,
    package: { volumes: [{ height: 8, width: 22, length: 28, weight: 0.6 }], price_cents: 3510 },
    items: [{ name: 'Carpa', size: 'M', qty: 2, unit_price_cents: 14390 }],
    sender: { name: 'Duavesso', document: '12345678000199', phone: '84988887777', address: 'Rua Y', number: '100', district: 'B', city: 'Natal', uf: 'RN', cep: '59086420' },
  };
  const b = cartBody(order);
  assert.equal(b.service, 2);
  assert.equal(b.from.company_document, '12345678000199');
  assert.equal(b.from.document, '');
  assert.equal(b.to.document, '52998224725');
  assert.deepEqual([b.to.address, b.to.number, b.to.complement, b.to.postal_code], ['Rua A', '10', 'Casa', '59000000']);
  assert.deepEqual(b.volumes, [{ height: 8, width: 22, length: 28, weight: 0.6 }]);
  assert.equal(b.options.insurance_value, 287.8);
  assert.equal(b.options.non_commercial, true);
  assert.deepEqual(b.products, [{ name: 'Carpa (M)', quantity: '2', unitary_value: '143.90' }]);
  // frete fixo antigo: padrão = PAC, expressa = SEDEX; sem cotação, caixa calculada pelas peças
  const fixed = cartBody({ ...order, shipping: 'express', package: null });
  assert.equal(fixed.service, 2);
  assert.deepEqual(fixed.volumes, [{ width: 22, height: 8, length: 28, weight: 0.6 }]);
});

test('mensagens de erro do Melhor Envio', () => {
  assert.match(meError({ status: 401, data: {} }, 'x'), /token/);
  assert.match(meError({ status: 422, data: { message: 'Saldo insuficiente' } }, 'x'), /Saldo insuficiente na carteira/);
  assert.equal(meError({ status: 422, data: { errors: { 'to.document': ['O CPF é obrigatório.'] } } }, 'x'), 'O CPF é obrigatório.');
  assert.equal(meError({ status: 500, data: null }, 'padrão'), 'padrão');
});

test('cotação completa: chama o Melhor Envio, grava no banco e devolve só id e opções', () => withFetch([
  [/shipment\/calculate/, [200, QUOTE]],
  [/rpc\/frete_salvar_cotacao/, b => [200, b.p_secret === 'seg-teste' ? '0b6f2a52-6a0a-4c7e-9a62-9f4a0f2b1c3d' : null]],
], async calls => {
  const res = mockRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '1.1.1.1' }, body: { cep: '59.000-000', pieces: 2, goods_cents: 28780 } }, res);
  assert.equal(res.code, 200);
  assert.equal(res.body.quote_id, '0b6f2a52-6a0a-4c7e-9a62-9f4a0f2b1c3d');
  assert.deepEqual(res.body.options[0], { id: '1', label: 'Correios PAC', price_cents: 1950, days: 9 });
  assert.equal(res.body.options[0].package, undefined);
  const me = calls.find(c => /calculate/.test(c.url));
  assert.equal(me.headers.Authorization, 'Bearer tok-teste');
  assert.equal(me.body.from.postal_code, '59086420');
  assert.equal(me.body.to.postal_code, '59000000');
  assert.equal(me.body.products[0].quantity, 2);
  assert.equal(me.body.services, '1,2');
  const saved = calls.find(c => /frete_salvar_cotacao/.test(c.url));
  assert.equal(saved.body.p_options[0].package.length, 1);
}));

test('cotação recusa CEP e quantidade inválidos sem chamar ninguém', () => withFetch([], async calls => {
  for (const body of [{ cep: '123', pieces: 1, goods_cents: 100 }, { cep: '59000000', pieces: 0, goods_cents: 100 }, { cep: '59000000', pieces: 1, goods_cents: -1 }]) {
    const res = mockRes();
    await handler({ method: 'POST', headers: {}, body }, res);
    assert.equal(res.code, 400);
  }
  assert.equal(calls.length, 0);
}));

test('etiqueta: só com sessão de admin; compra, gera, imprime, grava e avisa o cliente', () => withFetch([
  [/rpc\/admin_order_for_label/, [200, {
    code: 'AV-1-ABC', status: 'pago', shipping: 'me:1', name: 'Ana', email: 'ana@x.com', cpf: '52998224725', district: 'Centro',
    cep: '59000000', city: 'Natal', uf: 'RN', address: 'Rua A, 10', subtotal_cents: 14390, package: null, me_order_id: null, label_url: null,
    items: [{ name: 'Carpa', size: 'M', qty: 1, unit_price_cents: 14390 }],
    sender: { name: 'Duavesso', document: '52998224725', phone: '84988887777', address: 'Rua Y', number: '1', district: 'B', city: 'Natal', uf: 'RN', cep: '59086420' },
  }]],
  [/\/me\/cart$/, [201, { id: '9a1b2c3d-0000-4000-8000-000000000001', status: 'pending' }]],
  [/\/me\/orders\//, (() => { let n = 0; return () => [200, n++ === 0 ? { status: 'pending' } : { status: 'generated', tracking: 'AA123456789BR' }]; })()],
  [/shipment\/checkout/, [200, { purchase: { id: 'p1' } }]],
  [/shipment\/generate/, [200, {}]],
  [/shipment\/print/, [200, { url: 'https://melhorenvio.com.br/imprimir/abc' }]],
  [/rpc\/admin_save_label/, b => [200, { first: b.p_sent, email: 'ana@x.com', name: 'Ana', code: 'AV-1-ABC', tracking: b.p_tracking, service: 'Correios PAC' }]],
  [/api\.resend\.com\/emails/, [200, { id: 'e1' }]],
], async calls => {
  const res = mockRes();
  await handler({ method: 'POST', headers: { authorization: 'Bearer jwt-admin' }, body: { acao: 'etiqueta', code: 'av-1-abc' } }, res);
  assert.equal(res.code, 200, JSON.stringify(res.body));
  assert.deepEqual(res.body, { url: 'https://melhorenvio.com.br/imprimir/abc', tracking: 'AA123456789BR', emailed: true });
  // a sessão do admin vai para o banco (require_admin decide), o token do Melhor Envio nunca
  const adm = calls.find(c => /admin_order_for_label/.test(c.url));
  assert.equal(adm.headers.Authorization, 'Bearer jwt-admin');
  const order = calls.map(c => c.url.replace(/^https:\/\/[^/]+/, '')).filter(u => /\/me\/|resend/.test(u) || /emails/.test(u));
  assert.deepEqual(order.map(u => u.split('?')[0].replace(/\/me\/orders\/.*/, '/me/orders/:id')), [
    '/api/v2/me/cart', '/api/v2/me/orders/:id', '/api/v2/me/shipment/checkout', '/api/v2/me/shipment/generate',
    '/api/v2/me/shipment/print', '/api/v2/me/orders/:id', '/emails']);
  const mail = calls.find(c => /resend/.test(c.url));
  assert.deepEqual(mail.body.to, ['ana@x.com']);
  assert.match(mail.body.html, /AA123456789BR/);
}));

test('etiqueta: quem não é admin é barrado antes de falar com o Melhor Envio', () => withFetch([
  [/rpc\/admin_order_for_label/, [403, { message: 'Área restrita à duavesso.' }]],
], async calls => {
  const res = mockRes();
  await handler({ method: 'POST', headers: { authorization: 'Bearer jwt-cliente' }, body: { acao: 'etiqueta', code: 'AV-1-ABC' } }, res);
  assert.equal(res.code, 403);
  assert.ok(!calls.some(c => /melhorenvio/.test(c.url)));
}));

test('etiqueta já gerada: só devolve o link, sem comprar de novo', () => withFetch([
  [/rpc\/admin_order_for_label/, [200, { code: 'AV-1-ABC', status: 'enviado', label_url: 'https://melhorenvio.com.br/imprimir/abc', tracking_code: 'AA1' }]],
], async calls => {
  const res = mockRes();
  await handler({ method: 'POST', headers: { authorization: 'Bearer jwt-admin' }, body: { acao: 'etiqueta', code: 'AV-1-ABC' } }, res);
  assert.equal(res.code, 200);
  assert.equal(res.body.reused, true);
  assert.ok(!calls.some(c => /melhorenvio\.com\.br\/api/.test(c.url)));
}));
