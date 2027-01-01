// Modelos dos e-mails da Duavesso (um só visual para todos).
// - Usado pela função api/email.js (boas-vindas).
// - Usado por scripts/build-emails.mjs para gerar os modelos do Supabase (confirmar conta,
//   nova senha, troca de e-mail) em supabase/emails/. Lá, {{ .ConfirmationURL }} e cia. são
//   preenchidos pelo Supabase na hora do envio.
// Tudo em tabelas e estilo inline, que é o que os programas de e-mail entendem.

export const SITE = 'https://duavesso.co';
const BLUE = '#1737bc', INK = '#161719', MUTED = '#64666e', LINE = '#e6e7ea', PAPER = '#f4f5f7';
const FONT = "'Helvetica Neue',Helvetica,Arial,sans-serif";

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function button(href, label) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 0;"><tr><td style="background:${BLUE};border-radius:999px;">
<a href="${href}" style="display:inline-block;padding:16px 30px;font-family:${FONT};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px;">${label} &rarr;</a></td></tr></table>`;
}

// Layout: faixa de pré-visualização, logo, conteúdo em cartão branco, rodapé.
export function layout({ preheader = '', eyebrow = '', title = '', body = '', hero = '', footerNote = '' }) {
  return `<!doctype html>
<html lang="pt-BR" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(title)}</title>
</head>
<body style="margin:0;padding:0;background:${PAPER};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(preheader)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${PAPER};"><tr><td align="center" style="padding:32px 14px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
  <tr><td align="center" style="padding:0 0 22px;"><a href="${SITE}" style="text-decoration:none;"><img src="${SITE}/email/logo.png" width="170" height="29" alt="duavesso" style="display:block;border:0;width:170px;height:auto;"></a></td></tr>
  <tr><td style="background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid ${LINE};">
    ${hero ? `<a href="${SITE}" style="text-decoration:none;"><img src="${hero}" width="560" alt="" style="display:block;border:0;width:100%;height:auto;border-radius:18px 18px 0 0;"></a>` : `<div style="height:6px;background:${BLUE};border-radius:18px 18px 0 0;line-height:6px;font-size:0;">&nbsp;</div>`}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:36px 36px 34px;font-family:${FONT};">
      ${eyebrow ? `<p style="margin:0 0 12px;font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:${BLUE};">${esc(eyebrow)}</p>` : ''}
      <h1 style="margin:0 0 16px;font-size:28px;line-height:1.15;font-weight:800;letter-spacing:-.5px;color:${INK};">${title}</h1>
      ${body}
    </td></tr></table>
  </td></tr>
  <tr><td align="center" style="padding:26px 20px 0;font-family:${FONT};font-size:12px;line-height:1.7;color:${MUTED};">
    ${footerNote ? `<p style="margin:0 0 12px;">${footerNote}</p>` : ''}
    <p style="margin:0 0 6px;"><a href="${SITE}" style="color:${INK};font-weight:700;text-decoration:none;">duavesso.co</a> &nbsp;·&nbsp; <a href="${SITE}/marcas" style="color:${MUTED};text-decoration:none;">Marcas</a> &nbsp;·&nbsp; <a href="${SITE}/privacidade" style="color:${MUTED};text-decoration:none;">Privacidade</a></p>
    <p style="margin:0;">Duavesso · Marketplace de marcas autorais de camisetas · Natal/RN</p>
  </td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}

const p = (html, extra = '') => `<p style="margin:0 0 18px;font-size:16px;line-height:1.65;color:#3a3b40;${extra}">${html}</p>`;
const small = html => `<p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:${MUTED};">${html}</p>`;
const fallback = url => small(`Se o botão não funcionar, copie e cole este endereço no navegador:<br><a href="${url}" style="color:${BLUE};word-break:break-all;">${url}</a>`);

// ---------- Modelos do Supabase (os {{ }} são do Supabase) ----------
export const supabaseTemplates = {
  'confirm-signup': {
    subject: 'Confirme seu e-mail na Duavesso',
    html: layout({
      preheader: 'Falta só um clique para ativar sua conta.',
      eyebrow: 'Confirmação de e-mail',
      title: 'Falta só um clique.',
      body: p('Confirme seu e-mail para ativar sua conta na <strong>Duavesso</strong>. Depois é só acompanhar seus pedidos, salvar o endereço para as próximas compras e criar estampas no estúdio.')
        + button('{{ .ConfirmationURL }}', 'Confirmar meu e-mail')
        + fallback('{{ .ConfirmationURL }}')
        + small('O link vale por 24 horas e só funciona uma vez. Não criou uma conta na Duavesso? Pode ignorar este e-mail: nada será ativado.'),
      footerNote: 'Você recebeu este e-mail porque alguém criou uma conta com este endereço em duavesso.co.',
    }),
  },
  'reset-password': {
    subject: 'Crie uma nova senha na Duavesso',
    html: layout({
      preheader: 'Recebemos um pedido para trocar a senha da sua conta.',
      eyebrow: 'Segurança da conta',
      title: 'Vamos criar uma nova senha?',
      body: p('Recebemos um pedido para trocar a senha da sua conta na Duavesso. Clique no botão para escolher a nova senha.')
        + button('{{ .ConfirmationURL }}', 'Criar nova senha')
        + fallback('{{ .ConfirmationURL }}')
        + small('O link vale por 1 hora. <strong>Não pediu isso?</strong> Ignore este e-mail: sua senha continua a mesma e ninguém consegue trocá-la sem este link.'),
    }),
  },
  'change-email': {
    subject: 'Confirme o seu novo e-mail na Duavesso',
    html: layout({
      preheader: 'Confirme a troca do e-mail da sua conta.',
      eyebrow: 'Segurança da conta',
      title: 'Confirme o novo e-mail.',
      body: p('Você pediu para trocar o e-mail da sua conta na Duavesso de <strong>{{ .Email }}</strong> para <strong>{{ .NewEmail }}</strong>.')
        + button('{{ .ConfirmationURL }}', 'Confirmar troca')
        + fallback('{{ .ConfirmationURL }}')
        + small('<strong>Não foi você?</strong> Não clique no link e troque sua senha em duavesso.co.'),
    }),
  },
  'magic-link': {
    subject: 'Seu link de acesso à Duavesso',
    html: layout({
      preheader: 'Use este link para entrar na sua conta.',
      eyebrow: 'Acesso à conta',
      title: 'Seu link de acesso.',
      body: p('Clique no botão para entrar na sua conta da Duavesso.')
        + button('{{ .ConfirmationURL }}', 'Entrar na Duavesso')
        + fallback('{{ .ConfirmationURL }}')
        + small('O link vale por 1 hora e só funciona uma vez. Não pediu? Pode ignorar.'),
    }),
  },
};

// ---------- Boas-vindas (enviado pelo site depois que o e-mail é confirmado) ----------
export function welcomeEmail({ name = '', marketing = false } = {}) {
  const first = esc(String(name).trim().split(/\s+/)[0] || '');
  const card = (href, tag, title, text) => `<td valign="top" width="33%" style="padding:6px;">
<a href="${href}" style="display:block;text-decoration:none;background:${PAPER};border-radius:12px;padding:16px 14px;">
<span style="display:block;font-family:${FONT};font-size:10px;font-weight:700;letter-spacing:.14em;color:${BLUE};">${tag}</span>
<span style="display:block;margin-top:6px;font-family:${FONT};font-size:15px;font-weight:800;color:${INK};">${title}</span>
<span style="display:block;margin-top:4px;font-family:${FONT};font-size:12px;line-height:1.5;color:${MUTED};">${text}</span></a></td>`;
  const html = layout({
    preheader: 'Sua conta está ativa. Conheça as marcas autorais da Duavesso.',
    hero: `${SITE}/email/boas-vindas.jpg`,
    eyebrow: 'Conta ativada',
    title: first ? `Boas-vindas, ${first}!` : 'Boas-vindas à Duavesso!',
    body: p('Sua conta está ativa. A Duavesso é um marketplace de <strong>marcas autorais de camisetas</strong>: cada marca com sua identidade, estampa em DTF e caimento pensado, produzidas sob demanda e entregues por nós.')
      + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px -6px 14px;"><tr>
${card(`${SITE}/marcas`, 'MARCAS', 'Conheça as marcas', 'Geek, esporte, música e mais.')}
${card(`${SITE}/estudio`, 'ESTÚDIO', 'Crie a sua', 'Sua estampa a partir de 1 peça.')}
${card(`${SITE}/#novidades`, 'NOVIDADES', 'Lançamentos', 'As peças que acabaram de chegar.')}
</tr></table>`
      + button(`${SITE}/marcas`, 'Ver as marcas')
      + small(marketing
        ? 'Você escolheu receber novidades e promoções por e-mail. Dá para sair da lista quando quiser, pelo link no fim de cada e-mail ou em Minha conta.'
        : 'Quer saber primeiro das promoções e lançamentos? Ative os e-mails de novidades em <a href="' + SITE + '" style="color:' + BLUE + ';">Minha conta</a>.'),
    footerNote: 'Este é um e-mail automático sobre a sua conta. Dúvidas? Fale com a gente: <a href="mailto:duavesso.co@gmail.com" style="color:' + MUTED + ';">duavesso.co@gmail.com</a>',
  });
  const text = `${first ? `Boas-vindas, ${first}!` : 'Boas-vindas à Duavesso!'}

Sua conta está ativa. A Duavesso é um marketplace de marcas autorais de camisetas.

Conheça as marcas: ${SITE}/marcas
Crie a sua camiseta: ${SITE}/estudio

Dúvidas: duavesso.co@gmail.com
Duavesso · ${SITE}`;
  return { subject: first ? `${first}, sua conta na Duavesso está ativa` : 'Sua conta na Duavesso está ativa', html, text };
}
