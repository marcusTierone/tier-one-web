// E-Mail-Vorlagen Tier One International – DE/EN/ES, BML-Design, tabellenbasiert
import { intakeFlow, intakeNote, serviceNext, DOC_LIST } from './products.mjs';
const KONTO = () => (globalThis.Netlify?.env?.get('KONTO_URL') ?? process.env.KONTO_URL ?? 'https://tierone-hooks.netlify.app/konto');

const C = { black: '#0d0d0c', beige: '#B6AFA3', light: '#ECE9E3', text: '#2a2a28', muted: '#5f5b55' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const T = {
  de: {
    hello: (n) => `Guten Tag ${n},`,
    helloNoName: 'Guten Tag,',
    thanks: 'vielen Dank für Ihren Kauf bei Tier One International.',
    invoice: 'Ihre Rechnung',
    invoiceOnline: 'Rechnung online ansehen',
    invoicePdf: 'Die Rechnung liegt dieser E-Mail als PDF bei.',
    keepLink: 'Bitte bewahren Sie diesen Link auf. Er führt jederzeit zu Ihrem Produkt.',
    questions: 'Fragen? Antworten Sie einfach auf diese E-Mail.',
    team: 'Ihr Team von Tier One International',
    lib: { subject: (p) => `Ihr Download: ${p}`, intro: 'Ihr Modul steht ab sofort für Sie bereit.', button: 'Zum Download' },
    intake: { subject: (p) => `${p}: so geht es jetzt weiter`, intro: 'Ihr Auftrag ist bei uns eingegangen. So geht es weiter:', button: 'Zum Kundenbereich', docsTitle: 'Benötigte Unterlagen', login: 'Melden Sie sich mit dieser E-Mail-Adresse an. Sie erhalten dann einen Anmeldelink.' },
    sub: { subject: (p) => `Willkommen: ${p}`, intro: 'Ihre Mitgliedschaft ist aktiv. Wir melden uns innerhalb eines Werktags mit Ihren Zugangsdaten und den nächsten Schritten.', button: 'Zu Tier One' },
    svc: { subject: (p) => `Ihre Buchung: ${p}`, intro: 'Ihre Buchung ist bei uns eingegangen.', button: 'Zu Ihrem persönlichen Bereich' },
    pending: { subject: (p) => `Zahlung in Bearbeitung: ${p}`, intro: 'Ihre Bestellung ist eingegangen. Ihre Zahlung wird noch bearbeitet, das dauert bei Lastschrift einige Werktage. Sobald sie bestätigt ist, erhalten Sie automatisch Ihren Zugang.' },
    failed: { subject: (p) => `Zahlung nicht erfolgreich: ${p}`, intro: 'Ihre Zahlung konnte leider nicht abgeschlossen werden. Ihre Bestellung ist deshalb noch nicht aktiv. Antworten Sie gern auf diese E-Mail, dann senden wir Ihnen einen neuen Zahlungslink.' },
    withdrawal: (d) => `Bestätigung: Sie haben am ${d} ausdrücklich verlangt, dass wir vor Ablauf der Widerrufsfrist mit der Bereitstellung der digitalen Inhalte beginnen, und bestätigt, dass Ihr Widerrufsrecht damit erlischt.`,
    noGuarantee: 'Hinweis: Ob eine Finanzierung zustande kommt, entscheiden allein Bank oder Kapitalgeber. Eine Erfolgsgarantie besteht nicht.',
  },
  en: {
    hello: (n) => `Dear ${n},`,
    helloNoName: 'Hello,',
    thanks: 'thank you for your purchase from Tier One International.',
    invoice: 'Your invoice',
    invoiceOnline: 'View invoice online',
    invoicePdf: 'The invoice is attached to this email as a PDF.',
    keepLink: 'Please keep this link. It always takes you to your product.',
    questions: 'Questions? Simply reply to this email.',
    team: 'Your Tier One International team',
    lib: { subject: (p) => `Your download: ${p}`, intro: 'Your module is ready for you now.', button: 'Go to download' },
    intake: { subject: (p) => `${p}: what happens next`, intro: 'We have received your order. What happens next:', button: 'Go to customer area', docsTitle: 'Required documents', login: 'Sign in with this e-mail address. You will then receive a sign-in link.' },
    sub: { subject: (p) => `Welcome: ${p}`, intro: 'Your membership is active. We will contact you within one business day with your access details and next steps.', button: 'Go to Tier One' },
    svc: { subject: (p) => `Your booking: ${p}`, intro: 'We have received your booking.', button: 'Go to your personal area' },
    pending: { subject: (p) => `Payment processing: ${p}`, intro: 'We have received your order. Your payment is still being processed, which can take a few business days for direct debit. Once it is confirmed, you will automatically receive your access.' },
    failed: { subject: (p) => `Payment not completed: ${p}`, intro: 'Unfortunately your payment could not be completed, so your order is not active yet. Reply to this email and we will send you a new payment link.' },
    withdrawal: (d) => `Confirmation: on ${d} you expressly requested that we begin providing the digital content before the withdrawal period expires and acknowledged that you thereby lose your right of withdrawal.`,
    noGuarantee: 'Please note: whether financing is granted is decided solely by the bank or capital provider. There is no guarantee of success.',
  },
  es: {
    hello: (n) => `Estimado/a ${n}:`,
    helloNoName: 'Hola:',
    thanks: 'muchas gracias por su compra en Tier One International.',
    invoice: 'Su factura',
    invoiceOnline: 'Ver factura en línea',
    invoicePdf: 'La factura se adjunta a este correo en PDF.',
    keepLink: 'Guarde este enlace. Le lleva en todo momento a su producto.',
    questions: '¿Preguntas? Responda simplemente a este correo.',
    team: 'Su equipo de Tier One International',
    lib: { subject: (p) => `Su descarga: ${p}`, intro: 'Su módulo ya está disponible.', button: 'Ir a la descarga' },
    intake: { subject: (p) => `${p}: próximos pasos`, intro: 'Hemos recibido su encargo. Próximos pasos:', button: 'Ir al área de cliente', docsTitle: 'Documentación necesaria', login: 'Acceda con esta dirección de correo. Recibirá un enlace de acceso.' },
    sub: { subject: (p) => `Bienvenido/a: ${p}`, intro: 'Su membresía está activa. Nos pondremos en contacto con usted en un día hábil con sus datos de acceso y los próximos pasos.', button: 'Ir a Tier One' },
    svc: { subject: (p) => `Su reserva: ${p}`, intro: 'Hemos recibido su reserva.', button: 'Ir a su área personal' },
    pending: { subject: (p) => `Pago en proceso: ${p}`, intro: 'Hemos recibido su pedido. Su pago aún se está procesando; con domiciliación puede tardar unos días hábiles. En cuanto se confirme, recibirá su acceso automáticamente.' },
    failed: { subject: (p) => `Pago no completado: ${p}`, intro: 'Lamentablemente no se pudo completar su pago, por lo que su pedido aún no está activo. Responda a este correo y le enviaremos un nuevo enlace de pago.' },
    withdrawal: (d) => `Confirmación: el ${d} solicitó expresamente que comenzáramos a facilitar el contenido digital antes de que finalice el plazo de desistimiento y reconoció que pierde así su derecho de desistimiento.`,
    noGuarantee: 'Nota: la concesión de financiación depende exclusivamente del banco o del inversor. No existe garantía de éxito.',
  },
};

function frame(lang, inner) {
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500&family=Jost:wght@400;500&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:${C.light}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.light}"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff">
<tr><td style="background:${C.black};padding:28px 40px;font-family:'Cormorant Garamond',Georgia,serif;font-size:24px;letter-spacing:2px;color:${C.light}">Tier One International</td></tr>
<tr><td style="padding:36px 40px 12px;font-family:Jost,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:${C.text}">${inner}</td></tr>
<tr><td style="padding:20px 40px 32px;border-top:1px solid ${C.light};font-family:Jost,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:${C.muted}">
BML Advisory GmbH · Tier One International · Gewerbestr. 13 · 82064 Straßlach-Dingharting<br>
Geschäftsführer: Marcus Lindner, MBA · Amtsgericht München, HRB 301649 · USt-IdNr. DE454126369<br>
Gewerbeerlaubnis nach § 34c und § 34i GewO · +49 89 20 94 01 00 · tierone@bml-advisory.com</td></tr>
</table></td></tr></table></body></html>`;
}

const p = (t) => `<p style="margin:0 0 16px">${t}</p>`;
const button = (href, label) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="background:${C.black}">
<a href="${esc(href)}" style="display:inline-block;padding:14px 28px;font-family:Jost,Helvetica,Arial,sans-serif;font-size:15px;color:${C.light};text-decoration:none">${esc(label)}</a></td></tr></table>`;
const box = (t) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px"><tr><td style="background:${C.light};padding:16px 20px;font-size:14px;line-height:1.55;color:${C.text}">${t}</td></tr></table>`;

/**
 * kind: lib | intake | sub | svc | pending | failed
 * d: { lang, name, product, key, link, invoiceUrl, hasPdf }
 */
export function renderCustomerMail(kind, d) {
  const t = T[d.lang] || T.de;
  const k = t[kind];
  const parts = [];
  parts.push(p(esc(d.name ? t.hello(d.name) : t.helloNoName)));

  if (kind === 'pending' || kind === 'failed') {
    parts.push(p(esc(k.intro)));
  } else {
    parts.push(p(esc(t.thanks) + ' ' + esc(k.intro)));
    if (kind === 'intake') {
      const steps = (intakeFlow[d.key] || intakeFlow.check)[d.lang] || intakeFlow.check.de;
      parts.push(`<ol style="margin:0 0 20px;padding-left:22px">${steps.map((s) => `<li style="margin:0 0 6px">${esc(s)}</li>`).join('')}</ol>`);
    }
    if (kind === 'svc') {
      const n = (serviceNext[d.key] || serviceNext._default)[d.lang] || serviceNext._default.de;
      parts.push(p(esc(n)));
    }
    if (kind === 'intake') {
      parts.push(button(`${KONTO()}?lang=${d.lang}`, k.button));
      parts.push(p(`<span style="font-size:14px;color:${C.muted}">${esc(k.login)}</span>`));
      const docs = DOC_LIST[d.lang] || DOC_LIST.de;
      parts.push(box(`<strong>${esc(k.docsTitle)}</strong><ul style="margin:8px 0 0;padding-left:18px">${docs.map((x) => `<li style="margin:0 0 4px">${esc(x)}</li>`).join('')}</ul>`));
    } else {
      const isReport = d.key === 'report_privat';
      const href = isReport ? `${KONTO()}/report?lang=${d.lang}` : d.link || 'https://tierone.bml-advisory.com/';
      parts.push(button(href, isReport ? ({ de: 'Fragebogen ausfüllen', en: 'Complete questionnaire', es: 'Rellenar el cuestionario' }[d.lang] || 'Fragebogen ausfüllen') : k.button));
      if (d.link) parts.push(p(`<span style="font-size:14px;color:${C.muted}">${esc(t.keepLink)}</span>`));
    }
    if (kind === 'intake') {
      const note = intakeNote[d.key]?.[d.lang] || intakeNote[d.key]?.de;
      if (note) parts.push(p(esc(note)));
      parts.push(p(`<span style="font-size:13px;color:${C.muted}">${esc(t.noGuarantee)}</span>`));
    }
  }

  if (d.withdrawalAt && kind !== 'failed' && kind !== 'pending') {
    parts.push(p(`<span style="font-size:13px;color:${C.muted}">${esc(t.withdrawal(d.withdrawalAt))}</span>`));
  }
  if (d.invoiceUrl && kind !== 'failed') {
    parts.push(p(`<strong>${esc(t.invoice)}:</strong> <a href="${esc(d.invoiceUrl)}" style="color:${C.text}">${esc(t.invoiceOnline)}</a>${d.hasPdf ? '<br>' + esc(t.invoicePdf) : ''}`));
  }
  parts.push(p(esc(t.questions)));
  parts.push(p(esc(t.team)));

  return { subject: k.subject(d.product), html: frame(d.lang, parts.join('\n')) };
}

export function renderInternalMail(d) {
  const rows = Object.entries(d.fields).map(([a, b]) => `<tr><td style="padding:4px 12px 4px 0;color:${C.muted}">${esc(a)}</td><td style="padding:4px 0">${esc(b)}</td></tr>`).join('');
  return {
    subject: `[Tier One] ${d.title}`,
    html: frame('de', `${p(esc(d.title))}<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px">${rows}</table>`),
  };
}
