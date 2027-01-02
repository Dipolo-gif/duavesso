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
export function layout({ preheader = '', eyebrow = '', title = '', body = '', hero = '', footerNote = '', simpleFooter = false }) {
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
    ${simpleFooter ? '' : `<p style="margin:0 0 6px;"><a href="${SITE}" style="color:${INK};font-weight:700;text-decoration:none;">duavesso.co</a> &nbsp;·&nbsp; <a href="${SITE}/marcas" style="color:${MUTED};text-decoration:none;">Marcas</a> &nbsp;·&nbsp; <a href="${SITE}/privacidade" style="color:${MUTED};text-decoration:none;">Privacidade</a></p>`}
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
      footerNote: 'Você recebeu este e-mail porque alguém criou uma conta com este endereço em duavesso.co. E-mail automático: as respostas não são lidas.',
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
// Simples e pessoal de propósito (sem foto grande, um link só): assim o Gmail tende a
// entregar na caixa Principal, e não em Promoções.
export function welcomeEmail({ name = '', marketing = false } = {}) {
  const first = esc(String(name).trim().split(/\s+/)[0] || '');
  const html = layout({
    preheader: 'Sua conta está ativa.',
    title: first ? `Oi, ${first}! Sua conta está ativa.` : 'Sua conta está ativa.',
    body: p('Que bom ter você com a gente. Agora, quando comprar logado, você acompanha seus pedidos, o endereço fica salvo para as próximas compras e as estampas que criar no estúdio ficam guardadas na sua conta.')
      + p(`Para entrar é só acessar <a href="${SITE}" style="color:${BLUE};font-weight:700;">duavesso.co</a> com o seu e-mail.`)
      + p(marketing
        ? 'Como você pediu, vamos avisar por e-mail quando tiver novidade ou promoção. Dá para desligar quando quiser em Minha conta.'
        : 'Se quiser saber primeiro das novidades e promoções, é só ligar essa opção em Minha conta.', 'margin:0;')
      + `<p style="margin:26px 0 0;font-size:16px;line-height:1.6;color:#3a3b40;">Até breve,<br><strong style="color:${INK};">Equipe Duavesso</strong></p>`,
    footerNote: 'E-mail automático sobre a sua conta em duavesso.co. As respostas não são lidas.',
    simpleFooter: true,
  });
  const text = `${first ? `Oi, ${first}! Sua conta está ativa.` : 'Sua conta está ativa.'}

Que bom ter você com a gente. Agora, quando comprar logado, você acompanha seus pedidos, o endereço fica salvo para as próximas compras e as estampas que criar no estúdio ficam guardadas na sua conta.

Para entrar é só acessar ${SITE} com o seu e-mail.

Até breve,
Equipe Duavesso`;
  return { subject: first ? `${first}, sua conta na Duavesso está ativa` : 'Sua conta na Duavesso está ativa', html, text };
}

// ---------- Pedido enviado (sai quando a etiqueta é gerada no painel) ----------
export const trackingURL = code => `https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(code)}`;
export const orderURL = token => `${SITE}/?pedido=${encodeURIComponent(token)}`;
const money = cents => `R$ ${(Math.round(cents) / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

// ---------- Compra confirmada (sai quando o pagamento é aprovado) ----------
export function orderPaidEmail(o = {}) {
  const first = esc(String(o.name || '').trim().split(/\s+/)[0] || '');
  const link = o.track_token ? orderURL(o.track_token) : SITE;
  const ship = o.shipping_label || (o.shipping === 'express' ? 'Entrega expressa' : 'Entrega padrão');
  const pay = o.payment === 'Cartão' ? `Cartão${o.installments > 1 ? ` em ${o.installments}x` : ''}` : (o.payment || '');
  const row = (l, v, strong = false) => `<tr><td style="padding:6px 0;font-size:15px;color:#3a3b40;">${l}</td><td style="padding:6px 0;font-size:15px;text-align:right;color:${INK};${strong ? 'font-weight:800;' : ''}">${v}</td></tr>`;
  const items = (o.items || []).map(i => row(`${esc(i.qty)}× ${esc(i.name)}<br><span style="font-size:13px;color:#6b6c72;">${esc([i.color, i.size && `Tam ${i.size}`].filter(Boolean).join(' · '))}</span>`, money(i.unit_price_cents * i.qty))).join('');
  const html = layout({
    preheader: `Pedido ${o.code} confirmado. Obrigado pela compra!`,
    title: first ? `Obrigado pela compra, ${first}!` : 'Obrigado pela compra!',
    body: p(`Seu pagamento foi aprovado e o pedido <strong>${esc(o.code)}</strong> já está com a gente. Agora ele entra em produção${['retirada', 'evento'].includes(o.shipping) ? '.' : ' e, quando sair para entrega, você recebe outro e-mail com o código de rastreio.'}`)
      + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 18px;border-top:1px solid #e6e6ea;border-bottom:1px solid #e6e6ea;">${items}
${o.discount_cents ? row('Descontos', `− ${money(o.discount_cents)}`) : ''}${row(esc(ship), o.delivery_cents ? money(o.delivery_cents) : 'Grátis')}${row('Total', money(o.total_cents), true)}</table>`
      + p(o.shipping === 'retirada' ? `Pagamento: ${esc(pay)}. Retirada no local, na A Costa Store: quando a peça ficar pronta, a gente chama você no WhatsApp para combinar o dia.`
        : o.shipping === 'evento' ? `Pagamento: ${esc(pay)}. Você recebe a peça no Encontro de Violeiros de Fortaleza, no dia 07/02/2027. Se precisar de algo, a gente fala com você pelo WhatsApp.`
        : `Pagamento: ${esc(pay)}. Entrega em ${esc(o.city || '')}${o.uf ? ` · ${esc(o.uf)}` : ''}${Number.isInteger(o.shipping_days) ? `, em até ${o.shipping_days} dias úteis depois de pronto` : ''}.`)
      + button(link, 'Acompanhar pedido')
      + `<p style="margin:26px 0 0;font-size:16px;line-height:1.6;color:#3a3b40;">Valeu pela confiança,<br><strong style="color:${INK};">Equipe Duavesso</strong></p>`,
    footerNote: 'E-mail automático sobre o seu pedido em duavesso.co. As respostas não são lidas.',
    simpleFooter: true,
  });
  const text = `${first ? `Obrigado pela compra, ${first}!` : 'Obrigado pela compra!'}

Seu pagamento foi aprovado e o pedido ${o.code} já está com a gente. Quando sair para entrega, você recebe outro e-mail com o código de rastreio.

${(o.items || []).map(i => `${i.qty}x ${i.name} (${i.size}) - ${money(i.unit_price_cents * i.qty)}`).join('\n')}
${ship}: ${o.delivery_cents ? money(o.delivery_cents) : 'Grátis'}
Total: ${money(o.total_cents)}

Acompanhe o pedido: ${link}

Equipe Duavesso`;
  return { subject: `Pedido ${o.code} confirmado`, html, text };
}

export function shippedEmail({ name = '', code = '', tracking = '', service = '', track_token = '' } = {}) {
  const first = esc(String(name).trim().split(/\s+/)[0] || '');
  const link = tracking ? trackingURL(tracking) : '';
  const html = layout({
    preheader: tracking ? `Código de rastreio: ${tracking}` : 'Seu pedido foi despachado.',
    title: first ? `${first}, seu pedido está a caminho!` : 'Seu pedido está a caminho!',
    body: p(`O pedido <strong>${esc(code)}</strong> foi embalado e despachado${service ? ` por <strong>${esc(service)}</strong>` : ''}.`)
      + (tracking
        ? p(`Código de rastreio: <strong>${esc(tracking)}</strong>. Pode levar até um dia útil para as primeiras atualizações aparecerem.`)
          + button(link, 'Acompanhar a entrega')
        : p('Assim que a transportadora liberar o código de rastreio, ele aparece na página do pedido.'))
      + (track_token ? p(`Também dá para ver tudo na <a href="${orderURL(track_token)}" style="color:${BLUE};font-weight:700;">página do seu pedido</a>.`) : '')
      + `<p style="margin:26px 0 0;font-size:16px;line-height:1.6;color:#3a3b40;">Até já,<br><strong style="color:${INK};">Equipe Duavesso</strong></p>`,
    footerNote: 'E-mail automático sobre o seu pedido em duavesso.co. As respostas não são lidas.',
    simpleFooter: true,
  });
  const text = `${first ? `${first}, seu pedido` : 'Seu pedido'} está a caminho!

O pedido ${code} foi embalado e despachado${service ? ` por ${service}` : ''}.
${tracking ? `Código de rastreio: ${tracking}\nAcompanhe: ${link}` : 'O código de rastreio aparece na página do pedido assim que a transportadora liberar.'}${track_token ? `\nPágina do pedido: ${orderURL(track_token)}` : ''}

Até já,
Equipe Duavesso`;
  return { subject: `Pedido ${code} a caminho`, html, text };
}
