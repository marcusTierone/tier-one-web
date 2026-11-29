// Kundenbereich: Käufe aus Stripe und Seiten (DE/EN/ES, BML-Design)
import { stripeGet } from './services.mjs';
import { deliveryLink, productName, productType } from './products.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function pickUiLang(req) {
  const u = new URL(req.url);
  const q = u.searchParams.get('lang');
  if (['de', 'en', 'es'].includes(q)) return q;
  const a = (req.headers.get('accept-language') || '').slice(0, 2).toLowerCase();
  return ['de', 'en', 'es'].includes(a) ? a : 'de';
}

// ---------- Käufe ----------
// Stripe filtert Checkout-Sessions nach E-Mail nur exakt (Groß-/Kleinschreibung).
// Deshalb: exakte Schreibweisen + Kundensuche (unabhängig von Groß-/Kleinschreibung) → Sessions je Kunde.
async function sessionsForEmail(email, limit = 100) {
  const seen = new Map();
  const add = (list) => (list || []).forEach((s) => seen.set(s.id, s));
  const base = () => { const q = new URLSearchParams({ status: 'complete', limit: String(limit) }); q.append('expand[]', 'data.line_items'); return q; };
  for (const e of new Set([email.trim(), email.trim().toLowerCase()])) {
    const q = base(); q.set('customer_details[email]', e);
    add((await stripeGet(`checkout/sessions?${q}`)).data);
  }
  try {
    const cs = await stripeGet(`customers/search?${new URLSearchParams({ query: `email:'${email.trim().toLowerCase().replace(/'/g, '')}'`, limit: '10' })}`);
    for (const c of cs.data || []) { const q = base(); q.set('customer', c.id); add((await stripeGet(`checkout/sessions?${q}`)).data); }
  } catch (e) { console.error('customers/search', e.message); }
  const want = email.trim().toLowerCase();
  return [...seen.values()].filter((s) => (s.customer_details?.email || '').toLowerCase() === want);
}

const isPurchase = (s) => s.metadata?.key && ['paid', 'no_payment_required'].includes(s.payment_status);

export async function listPurchases(email) {
  return (await sessionsForEmail(email)).filter(isPurchase).sort((a, b) => b.created - a.created).map((s) => ({
    id: s.id, key: s.metadata.key, type: productType(s.metadata.key), created: s.created,
    name: s.line_items?.data?.map((i) => i.description).filter(Boolean).join(', ') || productName(s.metadata.key),
    hasLink: !!deliveryLink(s.invoice_creation?.invoice_data?.description),
    invoiceId: typeof s.invoice === 'string' ? s.invoice : s.invoice?.id || null,
  }));
}

// Gibt die beim Kauf verwendete Adresse zurück oder null
export async function buyerEmail(email) {
  const s = (await sessionsForEmail(email, 20)).find(isPurchase);
  return s ? s.customer_details.email : null;
}

// ---------- Texte ----------
const T = {
  de: {
    title: 'Ihr Kundenbereich', loginIntro: 'Geben Sie die E-Mail-Adresse ein, mit der Sie gekauft haben. Sie erhalten einen Anmeldelink, der 30 Minuten gültig ist.',
    email: 'E-Mail-Adresse', send: 'Anmeldelink anfordern',
    sent: 'Wenn zu dieser Adresse Käufe vorliegen, ist der Anmeldelink unterwegs. Bitte prüfen Sie auch den Spam-Ordner.',
    expired: 'Der Anmeldelink ist abgelaufen oder wurde schon benutzt. Fordern Sie einfach einen neuen an.',
    limit: 'Zu viele Anfragen. Bitte versuchen Sie es in einer Stunde erneut.',
    hello: (e) => `Angemeldet als ${e}`, logout: 'Abmelden', purchases: 'Ihre Käufe', none: 'Zu dieser Adresse haben wir noch keine Käufe gefunden.',
    open: { lib: 'Zum Download', intake: 'Nächste Schritte', svc: 'Nächste Schritte', sub: 'Zur Mitgliedschaft' }, invoice: 'Rechnung',
    noLink: 'Wir melden uns per E-Mail mit Ihrem Zugang.', help: 'Fragen? tierone@bml-advisory.com · +49 89 20 94 01 00',
    mailSubject: 'Ihr Anmeldelink für Tier One', mailIntro: 'hier ist Ihr Anmeldelink für den Kundenbereich. Er ist 30 Minuten gültig und funktioniert einmal.', mailButton: 'Jetzt anmelden',
    mailIgnore: 'Sie haben keinen Link angefordert? Dann ignorieren Sie diese E-Mail einfach.', mailHello: 'Guten Tag,',
  },
  en: {
    title: 'Your customer area', loginIntro: 'Enter the email address you used for your purchase. You will receive a sign-in link valid for 30 minutes.',
    email: 'Email address', send: 'Request sign-in link',
    sent: 'If there are purchases for this address, your sign-in link is on its way. Please also check your spam folder.',
    expired: 'The sign-in link has expired or was already used. Simply request a new one.',
    limit: 'Too many requests. Please try again in an hour.',
    hello: (e) => `Signed in as ${e}`, logout: 'Sign out', purchases: 'Your purchases', none: 'We have not found any purchases for this address yet.',
    open: { lib: 'Go to download', intake: 'Next steps', svc: 'Next steps', sub: 'Go to membership' }, invoice: 'Invoice',
    noLink: 'We will email you your access details.', help: 'Questions? tierone@bml-advisory.com · +49 89 20 94 01 00',
    mailSubject: 'Your Tier One sign-in link', mailIntro: 'here is your sign-in link for the customer area. It is valid for 30 minutes and works once.', mailButton: 'Sign in now',
    mailIgnore: 'Did not request a link? Simply ignore this email.', mailHello: 'Hello,',
  },
  es: {
    title: 'Su área de cliente', loginIntro: 'Introduzca el correo electrónico con el que realizó la compra. Recibirá un enlace de acceso válido durante 30 minutos.',
    email: 'Correo electrónico', send: 'Solicitar enlace de acceso',
    sent: 'Si existen compras para esta dirección, el enlace de acceso está en camino. Revise también la carpeta de spam.',
    expired: 'El enlace de acceso ha caducado o ya se ha utilizado. Solicite uno nuevo.',
    limit: 'Demasiadas solicitudes. Vuelva a intentarlo dentro de una hora.',
    hello: (e) => `Sesión iniciada como ${e}`, logout: 'Cerrar sesión', purchases: 'Sus compras', none: 'Todavía no hemos encontrado compras para esta dirección.',
    open: { lib: 'Ir a la descarga', intake: 'Próximos pasos', svc: 'Próximos pasos', sub: 'Ir a la membresía' }, invoice: 'Factura',
    noLink: 'Le enviaremos sus datos de acceso por correo.', help: '¿Preguntas? tierone@bml-advisory.com · +49 89 20 94 01 00',
    mailSubject: 'Su enlace de acceso a Tier One', mailIntro: 'aquí tiene su enlace de acceso al área de cliente. Es válido durante 30 minutos y funciona una vez.', mailButton: 'Acceder ahora',
    mailIgnore: '¿No ha solicitado ningún enlace? Ignore este correo.', mailHello: 'Hola:',
  },
};
export const t = (lang) => T[lang] || T.de;

const CSS = `*{box-sizing:border-box}body{margin:0;background:#ECE9E3;color:#2a2a28;font:16px/1.6 Jost,Helvetica,Arial,sans-serif}
header{background:#0d0d0c;color:#ECE9E3;padding:22px 24px}header a{color:#ECE9E3;text-decoration:none;font:500 22px 'Cormorant Garamond',Georgia,serif;letter-spacing:2px}
main{max-width:640px;margin:40px auto;background:#fff;padding:36px 32px}h1{font:500 32px/1.2 'Cormorant Garamond',Georgia,serif;margin:0 0 16px}
label{display:block;font-size:14px;color:#5f5b55;margin:20px 0 6px}input{width:100%;padding:12px 14px;font:inherit;border:1px solid #B6AFA3;background:#fff}
input:focus,button:focus,a:focus{outline:2px solid #0d0d0c;outline-offset:2px}
button,.btn{display:inline-block;margin-top:16px;padding:13px 24px;background:#0d0d0c;color:#ECE9E3;border:0;font:inherit;font-size:15px;cursor:pointer;text-decoration:none}
.note{background:#ECE9E3;padding:14px 18px;margin:0 0 20px;font-size:15px}.muted{color:#5f5b55;font-size:14px}
ul{list-style:none;padding:0;margin:0}li{border-top:1px solid #ECE9E3;padding:18px 0}li .name{font-weight:500}li .row{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-top:8px}
li .btn{margin:0;padding:10px 18px}li a.inv{color:#2a2a28;font-size:14px}.top{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:baseline}
.lang a{color:#5f5b55;font-size:13px;margin-left:8px}footer{text-align:center;color:#5f5b55;font-size:13px;padding:0 16px 40px}`;

function page(lang, inner) {
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(t(lang).title)} · Tier One International</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500&family=Jost:wght@400;500&display=swap" rel="stylesheet"><style>${CSS}</style></head>
<body><header><a href="https://tierone.bml-advisory.com/">Tier One International</a></header><main>${inner}</main>
<footer>BML Advisory GmbH · Tier One International · ${esc(t(lang).help)}</footer></body></html>`;
}

const langLinks = (lang) => `<span class="lang">${['de', 'en', 'es'].filter((l) => l !== lang).map((l) => `<a href="?lang=${l}">${l.toUpperCase()}</a>`).join('')}</span>`;

export function loginPage(lang, msg) {
  const x = t(lang);
  const note = msg ? `<p class="note" role="status">${esc(x[msg])}</p>` : '';
  return page(lang, `<div class="top"><h1>${esc(x.title)}</h1>${langLinks(lang)}</div>${note}<p>${esc(x.loginIntro)}</p>
<form method="post" action="/api/konto/login"><input type="hidden" name="lang" value="${lang}">
<label for="email">${esc(x.email)}</label><input id="email" name="email" type="email" autocomplete="email" required maxlength="200">
<input type="text" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
<button type="submit">${esc(x.send)}</button></form>`);
}

export function accountPage(lang, email, purchases) {
  const x = t(lang);
  const fmt = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { dateStyle: 'medium' });
  const items = purchases.length
    ? `<ul>${purchases.map((p) => `<li><div class="name">${esc(p.name)}</div><div class="muted">${esc(fmt.format(new Date(p.created * 1000)))}</div><div class="row">
${p.hasLink ? `<a class="btn" href="/api/konto/go?s=${encodeURIComponent(p.id)}">${esc(x.open[p.type] || x.open.svc)}</a>` : `<span class="muted">${esc(x.noLink)}</span>`}
${p.invoiceId ? `<a class="inv" href="/api/konto/invoice?s=${encodeURIComponent(p.id)}">${esc(x.invoice)}</a>` : ''}</div></li>`).join('')}</ul>`
    : `<p>${esc(x.none)}</p>`;
  return page(lang, `<div class="top"><h1>${esc(x.title)}</h1>${langLinks(lang)}</div>
<p class="muted">${esc(x.hello(email))} · <a href="/api/konto/logout" style="color:#5f5b55">${esc(x.logout)}</a></p><h2 style="font:500 22px 'Cormorant Garamond',Georgia,serif;margin:28px 0 8px">${esc(x.purchases)}</h2>${items}`);
}

export function loginMailHtml(lang, link) {
  const x = t(lang);
  return `<!doctype html><html lang="${lang}"><body style="margin:0;background:#ECE9E3"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff">
<tr><td style="background:#0d0d0c;padding:28px 40px;font-family:'Cormorant Garamond',Georgia,serif;font-size:24px;letter-spacing:2px;color:#ECE9E3">Tier One International</td></tr>
<tr><td style="padding:36px 40px;font-family:Jost,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#2a2a28">
<p style="margin:0 0 16px">${esc(x.mailHello)}</p><p style="margin:0 0 16px">${esc(x.mailIntro)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="background:#0d0d0c"><a href="${esc(link)}" style="display:inline-block;padding:14px 28px;font-size:15px;color:#ECE9E3;text-decoration:none">${esc(x.mailButton)}</a></td></tr></table>
<p style="margin:0;font-size:14px;color:#5f5b55">${esc(x.mailIgnore)}</p></td></tr>
<tr><td style="padding:20px 40px 32px;border-top:1px solid #ECE9E3;font-family:Jost,Helvetica,Arial,sans-serif;font-size:12px;color:#5f5b55">BML Advisory GmbH · Tier One International · Gewerbestr. 13 · 82064 Straßlach-Dingharting</td></tr>
</table></td></tr></table></body></html>`;
}

export const html = (body, status = 200, headers = {}) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', ...headers } });
export const redirect = (location, headers = {}) => new Response(null, { status: 303, headers: { location, 'cache-control': 'no-store', ...headers } });
