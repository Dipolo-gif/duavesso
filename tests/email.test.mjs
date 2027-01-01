// api/email.js com o banco e o Resend simulados (nenhuma chamada de verdade).
import test from 'node:test';
import assert from 'node:assert/strict';

let calls = [];
let contact = null;
let newsletterOk = true;
let patchStatus = 200;

globalThis.fetch = async (url, options = {}) => {
  const body = options.body ? JSON.parse(options.body) : null;
  calls.push({ url, method: options.method, body });
  let json = {}, status = 200;
  if (url.endsWith('/rpc/email_contact')) json = contact;
  else if (url.endsWith('/rpc/email_newsletter_check')) json = newsletterOk;
  else if (url.startsWith('https://api.resend.com/contacts/') && options.method === 'PATCH') status = patchStatus;
  else if (url === 'https://api.resend.com/emails') json = { id: 'em_1' };
  return new Response(JSON.stringify(json), { status, headers: { 'Content-Type': 'application/json' } });
};
const fakeRes = () => ({ statusCode: 200, body: null, headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.statusCode = c; return this; }, json(d) { this.body = d; return this; } });
async function load(key = 're_test', secret = 'seg') {
  if (key) process.env.RESEND_API_KEY = key; else delete process.env.RESEND_API_KEY;
  if (secret) process.env.PAGAMENTO_SEGREDO = secret; else delete process.env.PAGAMENTO_SEGREDO;
  return (await import(`../api/email.js?v=${Math.random()}`)).default;
}
const call = async (h, body, method = 'POST') => { const res = fakeRes(); await h({ method, body }, res); return res; };
const USER = '7a1b2c3d-1111-4222-8333-944455556666';

test('sem chave do Resend fica desligado', async () => {
  const h = await load(''); calls = [];
  assert.equal((await call(h, { tipo: 'boas-vindas', user_id: USER })).statusCode, 503);
  assert.equal(calls.length, 0);
});

test('boas-vindas: confere no banco, envia e põe na lista quem aceitou promoções', async () => {
  const h = await load(); calls = [];
  contact = { email: 'elder@gmail.com', name: 'Elder Souza', marketing: true };
  const res = await call(h, { tipo: 'boas-vindas', user_id: USER });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(calls[0].body, { p_secret: 'seg', p_user: USER, p_claim_welcome: true });
  const mail = calls.find(c => c.url === 'https://api.resend.com/emails');
  assert.deepEqual(mail.body.to, ['elder@gmail.com']);
  assert.equal(mail.body.from, 'Duavesso <nao-responder@duavesso.co>');
  assert.match(mail.body.subject, /Elder/);
  assert.match(mail.body.html, /Oi, Elder! Sua conta está ativa\./);
  const sync = calls.find(c => c.url.startsWith('https://api.resend.com/contacts/'));
  assert.equal(sync.method, 'PATCH'); assert.equal(sync.body.unsubscribed, false);
});

test('boas-vindas já enviado (ou não confirmado) não manda de novo', async () => {
  const h = await load(); calls = []; contact = null;
  const res = await call(h, { tipo: 'boas-vindas', user_id: USER });
  assert.equal(res.body.ignorado, true);
  assert.equal(calls.some(c => c.url.includes('resend.com')), false);
});

test('sem aceite de promoções não entra na lista', async () => {
  const h = await load(); calls = [];
  contact = { email: 'a@b.com', name: 'Ana', marketing: false };
  await call(h, { tipo: 'boas-vindas', user_id: USER });
  assert.equal(calls.some(c => c.url.includes('/contacts')), false);
});

test('desligar promoções tira da lista; contato novo é criado ao ligar', async () => {
  const h = await load();
  calls = []; contact = { email: 'a@b.com', name: 'Ana', marketing: false }; patchStatus = 200;
  await call(h, { tipo: 'promocoes', user_id: USER });
  assert.equal(calls.at(-1).body.unsubscribed, true);
  calls = []; contact = { email: 'a@b.com', name: 'Ana', marketing: true }; patchStatus = 404;
  await call(h, { tipo: 'promocoes', user_id: USER });
  assert.equal(calls.at(-1).url, 'https://api.resend.com/contacts');
  assert.equal(calls.at(-1).body.email, 'a@b.com');
  patchStatus = 200;
});

test('rodapé: só põe na lista se o e-mail está mesmo inscrito', async () => {
  const h = await load();
  calls = []; newsletterOk = false;
  assert.equal((await call(h, { tipo: 'rodape', email: 'x@y.com' })).body.ignorado, true);
  assert.equal(calls.some(c => c.url.includes('resend.com')), false);
  calls = []; newsletterOk = true;
  assert.equal((await call(h, { tipo: 'rodape', email: 'X@Y.com' })).statusCode, 200);
  assert.equal(calls.at(-1).url, 'https://api.resend.com/contacts/x%40y.com');
});

test('entradas inválidas', async () => {
  const h = await load();
  assert.equal((await call(h, { tipo: 'boas-vindas', user_id: 'x' })).statusCode, 400);
  assert.equal((await call(h, { tipo: 'rodape', email: 'nada' })).statusCode, 400);
  assert.equal((await call(h, { tipo: 'outro' })).statusCode, 400);
  assert.equal((await call(h, {}, 'GET')).statusCode, 405);
});
