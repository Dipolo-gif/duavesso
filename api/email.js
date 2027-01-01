// E-mails automáticos da Duavesso, enviados pelo Resend (https://resend.com).
//
// O banco chama esta função (pg_net, migração 0024) só com o tipo e o id da conta:
//   {tipo:'boas-vindas', user_id}  → conta confirmada: manda o boas-vindas (uma vez só) e,
//                                     se aceitou promoções, põe na lista de contatos do Resend.
//   {tipo:'promocoes',  user_id}   → ligou/desligou promoções em Minha conta: atualiza a lista.
//   {tipo:'rodape',     email}     → inscrição no rodapé: confere no banco e põe na lista.
// Os dados (e-mail, nome, aceite) são lidos do banco com a senha do servidor, então ninguém
// consegue mandar e-mail para quem quiser chamando esta função.
import { welcomeEmail } from './_emails.js';

const RESEND_KEY = (process.env.RESEND_API_KEY || '').trim();
const SECRET = (process.env.PAGAMENTO_SEGREDO || '').trim();
const FROM = process.env.EMAIL_FROM || 'Duavesso <ola@duavesso.co>';
const REPLY_TO = process.env.EMAIL_REPLY_TO || 'duavesso.co@gmail.com';
const SUPABASE_URL = 'https://bkyzkighkuswsssvicpy.supabase.co';
const SUPABASE_KEY = 'sb_publishable_9rzjsC4wmHSmBxlKZfIwJg_SlDprprm'; // chave pública
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

async function post(url, body, headers = {}, method = 'POST') {
  const r = await fetch(url, {
    method, headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000),
  });
  const text = await r.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  return { ok: r.ok, status: r.status, data };
}
const rpc = (fn, args) => post(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, args,
  { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` });
const resend = (path, body, method = 'POST') => post(`https://api.resend.com${path}`, body,
  { Authorization: `Bearer ${RESEND_KEY}` }, method);

// Lista de contatos do Resend (usada nos Broadcasts de promoção): cria ou atualiza.
async function syncContact(email, name, subscribed) {
  const first_name = String(name || '').trim().split(/\s+/)[0] || undefined;
  const upd = await resend(`/contacts/${encodeURIComponent(email)}`, { unsubscribed: !subscribed, ...(first_name ? { first_name } : {}) }, 'PATCH');
  if (upd.ok) return true;
  if (!subscribed) return upd.status === 404; // não estava na lista: nada a tirar
  const add = await resend('/contacts', { email, unsubscribed: false, ...(first_name ? { first_name } : {}) });
  if (!add.ok) console.error('resend contato', add.status, JSON.stringify(add.data)?.slice(0, 300));
  return add.ok;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });
  if (!RESEND_KEY || !SECRET) return res.status(503).json({ error: 'E-mails ainda não configurados.' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const tipo = String(body?.tipo || '');

  try {
    if (tipo === 'boas-vindas' || tipo === 'promocoes') {
      const user = String(body.user_id || '');
      if (!UUID_RE.test(user)) return res.status(400).json({ error: 'Conta inválida.' });
      const c = await rpc('email_contact', { p_secret: SECRET, p_user: user, p_claim_welcome: tipo === 'boas-vindas' });
      if (!c.ok) { console.error('email_contact', c.status, JSON.stringify(c.data)?.slice(0, 200)); return res.status(502).json({ error: 'Banco indisponível.' }); }
      const contact = c.data;
      if (!contact?.email) return res.status(200).json({ ok: true, ignorado: true }); // já enviado ou não confirmado
      if (tipo === 'boas-vindas') {
        const mail = welcomeEmail({ name: contact.name, marketing: contact.marketing });
        const sent = await resend('/emails', {
          from: FROM, to: [contact.email], reply_to: REPLY_TO,
          subject: mail.subject, html: mail.html, text: mail.text, tags: [{ name: 'tipo', value: 'boas-vindas' }],
        });
        if (!sent.ok) console.error('resend boas-vindas', sent.status, JSON.stringify(sent.data)?.slice(0, 300));
        if (contact.marketing) await syncContact(contact.email, contact.name, true);
        return res.status(200).json({ ok: sent.ok });
      }
      const ok = await syncContact(contact.email, contact.name, !!contact.marketing);
      return res.status(ok ? 200 : 502).json({ ok });
    }

    if (tipo === 'rodape') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'E-mail inválido.' });
      const chk = await rpc('email_newsletter_check', { p_secret: SECRET, p_email: email });
      if (!chk.ok || chk.data !== true) return res.status(200).json({ ok: true, ignorado: true });
      const ok = await syncContact(email, '', true);
      return res.status(ok ? 200 : 502).json({ ok });
    }

    return res.status(400).json({ error: 'Tipo desconhecido.' });
  } catch (error) {
    console.error('email', error);
    return res.status(502).json({ error: 'Falha ao enviar.' });
  }
}
