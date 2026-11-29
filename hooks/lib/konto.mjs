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
    dr: 'Ihr Datenraum', drIntro: 'Laden Sie hier Ihre Unterlagen hoch. Sie landen direkt in Ihrem persönlichen Datenraum bei uns. Erlaubt: PDF, Bilder, Word, Excel, ZIP, bis 50 MB je Datei.',
    rpHelp: 'Unterstützung anfragen', rpHelpIntro: 'Passt die Rechnung nicht oder ist sie knapp? Wir finden oft trotzdem einen Weg zur Finanzierung. Fragen Sie unverbindlich an, wir melden uns innerhalb eines Werktags.', rpHelpMsg: 'Ihre Nachricht (optional)', rpHelpPhone: 'Telefon für den Rückruf (optional)', helpOk: 'Vielen Dank. Ihre Anfrage ist bei uns eingegangen. Wir melden uns innerhalb eines Werktags.',
    rp: 'Ihr Bankfähigkeits-Report', rpIntro: 'Beantworten Sie die Fragen zu Haushalt, Einnahmen, Ausgaben und Vorhaben, etwa 10 Minuten. Ihr Report entsteht sofort als PDF und kommt zusätzlich per E-Mail.', rpOpen: 'Fragebogen ausfüllen', rpNew: 'Neuen Report mit anderen Zahlen erstellen', rpDone: 'Erstellt am', rpView: 'Report öffnen (PDF)', rpSubmit: 'Report erstellen', rpOk: 'Ihr Report ist fertig. Sie finden ihn unten und in Ihrem E-Mail-Postfach.', rpLimit: 'Sie haben heute bereits mehrere Reports erstellt. Bitte versuchen Sie es morgen erneut oder schreiben Sie uns.', rpIntroForm: 'Alle Beträge pro Monat, sofern nicht anders angegeben. Pflichtfelder sind mit * markiert. Ihre Angaben werden automatisiert ausgewertet; das Ergebnis ist eine rechnerische Einordnung, keine Beratung und keine Kreditentscheidung.',
    sa: 'Selbstauskunft', saOpen: 'Online ausfüllen', saPdf: 'Als PDF zum Ausfüllen herunterladen', saDone: 'Abgegeben am', saView: 'Ansehen (PDF)', saMissing: 'Noch nicht abgegeben. Bitte zuerst ausfüllen, ca. 10 Minuten.',
    cat: 'Kategorie', file: 'Dateien', upload: 'Hochladen', uploading: 'Wird hochgeladen …', uploaded: 'Hochgeladen. Vielen Dank, die Unterlagen sind bei uns eingegangen.', uploadErr: 'Hochladen fehlgeschlagen. Bitte erneut versuchen oder per E-Mail senden.', empty: 'Noch keine Dateien.',
    cats: { '00_Selbstauskunft': 'Selbstauskunft', '01_Unternehmen': 'Unternehmen (Handelsregister, Gesellschaftsvertrag, Organigramm)', '02_Finanzen': 'Finanzen (Jahresabschlüsse, BWA, Kontoauszüge, Darlehen)', '03_Bonitaet': 'Bonität (Auskünfte, Steuer- und SV-Bescheinigungen)', '04_Objekt': 'Objekt (Grundbuch, Flurkarte, Exposé, Mieterliste, Energieausweis, Versicherung, Kaufvertrag, Gutachten)', '05_Sonstiges': 'Sonstiges' },
    saTitle: 'Selbstauskunft', saIntro: 'Ihre Angaben gehen direkt an das Tier-One-Team und liegen danach als PDF in Ihrem Datenraum. Pflichtfelder sind mit * markiert.', saSubmit: 'Selbstauskunft absenden', saBack: 'Zurück zum Kundenbereich', saReq: 'Bitte füllen Sie noch aus:', saOk: 'Vielen Dank. Ihre Selbstauskunft ist bei uns eingegangen. Eine Kopie als PDF haben wir Ihnen per E-Mail geschickt.', choose: 'Bitte wählen', yes: 'Ja', no: 'Nein',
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
    dr: 'Your data room', drIntro: 'Upload your documents here. They go straight into your personal data room with us. Allowed: PDF, images, Word, Excel, ZIP, up to 50 MB per file.',
    rpHelp: 'Request support', rpHelpIntro: 'Do the figures not work out or are they tight? We often still find a way to financing. Ask without obligation; we will get back to you within one business day.', rpHelpMsg: 'Your message (optional)', rpHelpPhone: 'Phone for a call back (optional)', helpOk: 'Thank you. We have received your request and will get back to you within one business day.',
    rp: 'Your Bankability Report', rpIntro: 'Answer the questions on household, income, expenses and project, about 10 minutes. Your report is created immediately as a PDF and also sent by e-mail.', rpOpen: 'Complete questionnaire', rpNew: 'Create a new report with different figures', rpDone: 'Created on', rpView: 'Open report (PDF)', rpSubmit: 'Create report', rpOk: 'Your report is ready. You will find it below and in your inbox.', rpLimit: 'You have already created several reports today. Please try again tomorrow or write to us.', rpIntroForm: 'All amounts per month unless stated otherwise. Required fields are marked with *. Your information is analysed automatically; the result is an arithmetical assessment, not advice and not a credit decision.',
    sa: 'Self-disclosure', saOpen: 'Complete online', saPdf: 'Download as fillable PDF', saDone: 'Submitted on', saView: 'View (PDF)', saMissing: 'Not submitted yet. Please complete it first, about 10 minutes.',
    cat: 'Category', file: 'Files', upload: 'Upload', uploading: 'Uploading …', uploaded: 'Uploaded. Thank you, we have received your documents.', uploadErr: 'Upload failed. Please try again or send by e-mail.', empty: 'No files yet.',
    cats: { '00_Selbstauskunft': 'Self-disclosure', '01_Unternehmen': 'Company (register extract, articles, organisation chart)', '02_Finanzen': 'Financials (annual accounts, management accounts, bank statements, loans)', '03_Bonitaet': 'Credit (reports, tax and social security certificates)', '04_Objekt': 'Property (land register, plan, exposé, rent roll, energy certificate, insurance, purchase contract, valuation)', '05_Sonstiges': 'Other' },
    saTitle: 'Self-disclosure', saIntro: 'Your information goes straight to the Tier One team and is then stored as a PDF in your data room. Required fields are marked with *.', saSubmit: 'Submit self-disclosure', saBack: 'Back to customer area', saReq: 'Please also complete:', saOk: 'Thank you. We have received your self-disclosure. We have e-mailed you a PDF copy.', choose: 'Please choose', yes: 'Yes', no: 'No',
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
    dr: 'Su sala de datos', drIntro: 'Suba aquí su documentación. Llega directamente a su sala de datos personal con nosotros. Permitido: PDF, imágenes, Word, Excel, ZIP, hasta 50 MB por archivo.',
    rpHelp: 'Solicitar ayuda', rpHelpIntro: '¿Las cifras no cuadran o van justas? A menudo encontramos igualmente un camino hacia la financiación. Consúltenos sin compromiso; le responderemos en un día hábil.', rpHelpMsg: 'Su mensaje (opcional)', rpHelpPhone: 'Teléfono para devolverle la llamada (opcional)', helpOk: 'Gracias. Hemos recibido su solicitud y le responderemos en un día hábil.',
    rp: 'Su informe de bancabilidad', rpIntro: 'Responda a las preguntas sobre hogar, ingresos, gastos y proyecto, unos 10 minutos. Su informe se genera al instante en PDF y le llega también por correo.', rpOpen: 'Rellenar el cuestionario', rpNew: 'Crear un nuevo informe con otras cifras', rpDone: 'Creado el', rpView: 'Abrir informe (PDF)', rpSubmit: 'Crear informe', rpOk: 'Su informe está listo. Lo encontrará abajo y en su correo.', rpLimit: 'Hoy ya ha creado varios informes. Inténtelo de nuevo mañana o escríbanos.', rpIntroForm: 'Todos los importes son mensuales salvo indicación. Los campos obligatorios llevan *. Sus datos se analizan de forma automatizada; el resultado es una valoración aritmética, no asesoramiento ni decisión de crédito.',
    sa: 'Autodeclaración', saOpen: 'Rellenar en línea', saPdf: 'Descargar como PDF rellenable', saDone: 'Enviada el', saView: 'Ver (PDF)', saMissing: 'Aún no enviada. Rellénela primero, unos 10 minutos.',
    cat: 'Categoría', file: 'Archivos', upload: 'Subir', uploading: 'Subiendo …', uploaded: 'Subido. Gracias, hemos recibido su documentación.', uploadErr: 'Error al subir. Inténtelo de nuevo o envíela por correo.', empty: 'Todavía no hay archivos.',
    cats: { '00_Selbstauskunft': 'Autodeclaración', '01_Unternehmen': 'Empresa (registro mercantil, estatutos, organigrama)', '02_Finanzen': 'Finanzas (cuentas anuales, balances provisionales, extractos, préstamos)', '03_Bonitaet': 'Solvencia (informes, certificados de Hacienda y Seguridad Social)', '04_Objekt': 'Inmueble (nota simple, plano, dossier, lista de inquilinos, certificado energético, seguro, contrato de compra, tasación)', '05_Sonstiges': 'Otros' },
    saTitle: 'Autodeclaración', saIntro: 'Sus datos llegan directamente al equipo de Tier One y quedan guardados en PDF en su sala de datos. Los campos obligatorios llevan *.', saSubmit: 'Enviar autodeclaración', saBack: 'Volver al área de cliente', saReq: 'Complete también:', saOk: 'Gracias. Hemos recibido su autodeclaración. Le hemos enviado una copia en PDF por correo.', choose: 'Seleccione', yes: 'Sí', no: 'No',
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
li .btn{margin:0;padding:10px 18px}a.inv{color:#2a2a28;font-size:14px}.top{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:baseline}
.lang a{color:#5f5b55;font-size:13px;margin-left:8px}footer{text-align:center;color:#5f5b55;font-size:13px;padding:0 16px 40px}
h2{font:500 24px/1.25 'Cormorant Garamond',Georgia,serif;margin:36px 0 8px}select,textarea{width:100%;padding:12px 14px;font:inherit;border:1px solid #B6AFA3;background:#fff}
fieldset{border:0;padding:0;margin:20px 0 0}legend{font-size:14px;color:#5f5b55;margin-bottom:6px}label.inl{display:inline-flex;gap:8px;align-items:center;margin:0 24px 0 0;color:#2a2a28;font-size:15px}label.chk{display:flex;align-items:flex-start;margin-top:16px}label.inl input{width:auto;margin-top:4px}
button:disabled{opacity:.6;cursor:wait}.row{display:flex;gap:16px;align-items:center;flex-wrap:wrap}`;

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

const INTAKE_KEYS = new Set(['check', 'digital_check', 'dossier', 'dossier_komplex', 'sofortplan', 'wertindikation', 'vermoegensschutz', 'report_privat']);
export const needsDatenraum = (purchases) => purchases.some((p) => p.type === 'intake' || (INTAKE_KEYS.has(p.key) && p.key !== 'report_privat'));
export const hasReport = (purchases) => purchases.some((p) => p.key === 'report_privat');

const fmtSize = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

export function accountPage(lang, email, purchases, dr, msg, reports = null) {
  const x = t(lang);
  const fmt = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { dateStyle: 'medium' });
  const fmtT = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Berlin' });
  const note = ['uploaded', 'saOk', 'rpOk', 'rpLimit', 'helpOk'].includes(msg) ? `<p class="note" role="status">${esc(x[msg])}</p>` : '';
  const items = purchases.length
    ? `<ul>${purchases.map((p) => `<li><div class="name">${esc(productName(p.key, lang) || p.name)}</div><div class="muted">${esc(fmt.format(new Date(p.created * 1000)))}</div><div class="row">
${p.hasLink ? `<a class="btn" href="/api/konto/go?s=${encodeURIComponent(p.id)}">${esc(x.open[p.type] || x.open.svc)}</a>` : `<span class="muted">${esc(x.noLink)}</span>`}
${p.invoiceId ? `<a class="inv" href="/api/konto/invoice?s=${encodeURIComponent(p.id)}">${esc(x.invoice)}</a>` : ''}</div></li>`).join('')}</ul>`
    : `<p>${esc(x.none)}</p>`;

  let room = '';
  if (dr) {
    const saFiles = (dr['00_Selbstauskunft'] || []).filter((f) => /^Selbstauskunft_.*\.pdf$/.test(f.name));
    const sa = saFiles[0];
    const saBox = `<h2>${esc(x.sa)}</h2>${sa
      ? `<p>${esc(x.saDone)} ${esc(fmtT.format(new Date(sa.created)))} · <a class="inv" href="/api/konto/file?p=${encodeURIComponent(sa.path)}">${esc(x.saView)}</a></p><p class="row"><a class="inv" href="/konto/selbstauskunft?lang=${lang}">${esc(x.saOpen)}</a></p>`
      : `<p>${esc(x.saMissing)}</p><div class="row"><a class="btn" href="/konto/selbstauskunft?lang=${lang}">${esc(x.saOpen)}</a><a class="inv" href="/api/konto/selbstauskunft.pdf?lang=${lang}">${esc(x.saPdf)}</a></div>`}`;
    const cats = Object.keys(x.cats);
    const vis = (c) => (dr[c] || []).filter((f) => !f.name.endsWith('.json'));
    const fileList = cats.map((c) => vis(c).length ? `<li><div class="name">${esc(x.cats[c].split(' (')[0])}</div>${vis(c).map((f) => `<div class="muted"><a class="inv" href="/api/konto/file?p=${encodeURIComponent(f.path)}">${esc(f.name.replace(/^\d{8}-\d{4}(-[0-9a-f]{4})?_/, ''))}</a> · ${esc(fmtSize(f.size))}</div>`).join('')}</li>` : '').join('');
    room = `${saBox}<h2>${esc(x.dr)}</h2><p>${esc(x.drIntro)}</p>
<form id="up"><label for="cat">${esc(x.cat)}</label><select id="cat" name="cat">${cats.map((c) => `<option value="${c}"${c === '02_Finanzen' ? ' selected' : ''}>${esc(x.cats[c])}</option>`).join('')}</select>
<label for="files">${esc(x.file)}</label><input id="files" type="file" multiple required accept=".pdf,.jpg,.jpeg,.png,.heic,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip">
<button type="submit">${esc(x.upload)}</button><p id="st" class="muted" role="status" aria-live="polite"></p></form>
${fileList ? `<ul>${fileList}</ul>` : `<p class="muted">${esc(x.empty)}</p>`}
<script>
document.getElementById('up').addEventListener('submit', async (e) => {
  e.preventDefault();
  const st = document.getElementById('st'), btn = e.target.querySelector('button'), cat = document.getElementById('cat').value;
  const files = [...document.getElementById('files').files]; if (!files.length) return;
  btn.disabled = true; st.textContent = ${JSON.stringify(x.uploading)};
  try {
    const done = [];
    for (const f of files) {
      const r = await fetch('/api/konto/upload-url', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cat, name: f.name, size: f.size }) });
      if (!r.ok) throw new Error(await r.text());
      const { url, path } = await r.json();
      const u = await fetch(url, { method: 'PUT', headers: { 'content-type': f.type || 'application/octet-stream', 'x-upsert': 'false' }, body: f });
      if (!u.ok) throw new Error('upload ' + u.status);
      done.push(path); st.textContent = ${JSON.stringify(x.uploading)} + ' ' + done.length + '/' + files.length;
    }
    await fetch('/api/konto/uploaded', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ paths: done }) });
    location.href = '/konto?m=uploaded&lang=${lang}';
  } catch (err) { console.error(err); st.textContent = ${JSON.stringify(x.uploadErr)}; btn.disabled = false; }
});
</script>`;
  }

  let rp = '';
  if (reports) {
    const last = reports[0];
    rp = `<h2>${esc(x.rp)}</h2>${last
      ? `<p>${esc(x.rpDone)} ${esc(fmtT.format(new Date(last.created)))} · <a class="btn" href="/api/konto/file?p=${encodeURIComponent(last.path)}">${esc(x.rpView)}</a></p>${reports.slice(1, 5).map((f) => `<div class="muted"><a class="inv" href="/api/konto/file?p=${encodeURIComponent(f.path)}">${esc(fmtT.format(new Date(f.created)))}</a></div>`).join('')}<p class="row"><a class="inv" href="/konto/report?lang=${lang}">${esc(x.rpNew)}</a></p>
<h2>${esc(x.rpHelp)}</h2><p>${esc(x.rpHelpIntro)}</p><form method="post" action="/api/konto/hilfe"><input type="hidden" name="lang" value="${lang}">
<label for="hp">${esc(x.rpHelpPhone)}</label><input id="hp" name="telefon" type="tel" maxlength="40">
<label for="hm">${esc(x.rpHelpMsg)}</label><textarea id="hm" name="nachricht" rows="3" maxlength="2000"></textarea>
<button type="submit">${esc(x.rpHelp)}</button></form>`
      : `<p>${esc(x.rpIntro)}</p><a class="btn" href="/konto/report?lang=${lang}">${esc(x.rpOpen)}</a>`}`;
  }
  return page(lang, `<div class="top"><h1>${esc(x.title)}</h1>${langLinks(lang)}</div>${note}
<p class="muted">${esc(x.hello(email))} · <a href="/api/konto/logout" style="color:#5f5b55">${esc(x.logout)}</a></p>${rp}${room}<h2>${esc(x.purchases)}</h2>${items}`);
}

export function selbstauskunftPage(lang, sections, values, missing) {
  const x = t(lang);
  const L = (o) => o[lang] || o.de;
  const v = (id) => esc(values?.[id] ?? '');
  const field = (f) => {
    const id = `f_${f.id}`, lab = `${esc(L(f.l))}${f.req ? ' *' : ''}`, req = f.req ? ' required' : '';
    if (f.type === 'textarea') return `<label for="${id}">${lab}</label><textarea id="${id}" name="${f.id}" rows="4" maxlength="4000"${req}>${v(f.id)}</textarea>`;
    if (f.type === 'select') return `<label for="${id}">${lab}</label><select id="${id}" name="${f.id}"${req}><option value="">${esc(x.choose)}</option>${f.o.map((o) => `<option value="${esc(o.de)}"${values?.[f.id] === o.de ? ' selected' : ''}>${esc(L(o))}</option>`).join('')}</select>`;
    if (f.type === 'yesno') return `<fieldset><legend>${lab}</legend><label class="inl"><input type="radio" name="${f.id}" value="nein"${values?.[f.id] === 'nein' ? ' checked' : ''}${req}> ${esc(x.no)}</label><label class="inl"><input type="radio" name="${f.id}" value="ja"${values?.[f.id] === 'ja' ? ' checked' : ''}> ${esc(x.yes)}</label></fieldset>`;
    if (f.type === 'check') return `<label class="inl chk"><input type="checkbox" name="${f.id}" value="ja"${values?.[f.id] ? ' checked' : ''}${req}> ${lab}</label>`;
    const type = f.type === 'number' ? 'text" inputmode="decimal' : f.type;
    return `<label for="${id}">${lab}</label><input id="${id}" name="${f.id}" type="${type}" value="${v(f.id)}" maxlength="300"${req}>`;
  };
  const err = missing?.length ? `<p class="note" role="alert">${esc(x.saReq)} ${esc(missing.join(', '))}</p>` : '';
  return page(lang, `<div class="top"><h1>${esc(x.saTitle)}</h1>${langLinks(lang)}</div><p>${esc(x.saIntro)}</p>${err}
<form method="post" action="/api/konto/selbstauskunft"><input type="hidden" name="lang" value="${lang}">
${sections.map((s) => `<h2>${esc(L(s.t))}</h2>${s.fields.map(field).join('\n')}`).join('\n')}
<button type="submit">${esc(x.saSubmit)}</button></form><p style="margin-top:24px"><a class="inv" href="/konto?lang=${lang}">${esc(x.saBack)}</a></p>`);
}

export function reportPage(lang, sections, values, missing) {
  const x = t(lang);
  const L = (o) => o[lang] || o.de;
  const v = (f) => esc(values?.[f.id] ?? f.def ?? '');
  const field = (f) => {
    const id = `f_${f.id}`, lab = `${esc(L(f.l))}${f.req ? ' *' : ''}`, req = f.req ? ' required' : '';
    if (f.type === 'select') return `<label for="${id}">${lab}</label><select id="${id}" name="${f.id}"${req}><option value="">${esc(x.choose)}</option>${f.opts.map(([k, o]) => `<option value="${esc(k)}"${values?.[f.id] === k ? ' selected' : ''}>${esc(L(o))}</option>`).join('')}</select>`;
    if (f.type === 'yesno') return `<fieldset><legend>${lab}</legend><label class="inl"><input type="radio" name="${f.id}" value="nein"${values?.[f.id] === 'nein' ? ' checked' : ''}${req}> ${esc(x.no)}</label><label class="inl"><input type="radio" name="${f.id}" value="ja"${values?.[f.id] === 'ja' ? ' checked' : ''}> ${esc(x.yes)}</label></fieldset>`;
    if (f.type === 'check') return `<label class="inl chk"><input type="checkbox" name="${f.id}" value="ja"${values?.[f.id] ? ' checked' : ''}${req}> ${lab}</label>`;
    if (f.type === 'number') return `<label for="${id}">${lab}</label><input id="${id}" name="${f.id}" type="text" inputmode="decimal" value="${v(f)}" maxlength="20"${req}>`;
    return `<label for="${id}">${lab}</label><input id="${id}" name="${f.id}" type="text" value="${v(f)}" maxlength="120"${req}>`;
  };
  const err = missing?.length ? `<p class="note" role="alert">${esc(x.saReq)} ${esc(missing.join(', '))}</p>` : '';
  return page(lang, `<div class="top"><h1>${esc(x.rp)}</h1>${langLinks(lang)}</div><p>${esc(x.rpIntroForm)}</p>${err}
<form method="post" action="/api/konto/report" onsubmit="this.querySelector('button').disabled=true"><input type="hidden" name="lang" value="${lang}">
${sections.map((s) => `<h2>${esc(L(s.t))}</h2>${s.fields.map(field).join('\n')}`).join('\n')}
<button type="submit">${esc(x.rpSubmit)}</button></form><p style="margin-top:24px"><a class="inv" href="/konto?lang=${lang}">${esc(x.saBack)}</a></p>`);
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
