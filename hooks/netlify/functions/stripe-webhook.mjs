// Tier One International – Stripe-Webhook → Kauf-Mails über Brevo
// Endpunkt: https://tierone-hooks.netlify.app/api/stripe-webhook
// Umgebungsvariablen (nur in Netlify, nie im Code):
//   STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, BREVO_API_KEY
//   optional: MAIL_FROM (tierone@bml-advisory.com), MAIL_INTERNAL (tierone@bml-advisory.com), MAIL_DRY_RUN=1
import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { productType, deliveryLink, pickLang } from '../../lib/products.mjs';
import { renderCustomerMail, renderInternalMail } from '../../lib/mail.mjs';

export const config = { path: '/api/stripe-webhook' };

const env = (k, d) => (globalThis.Netlify?.env?.get(k) ?? process.env[k] ?? d);
const FROM = () => env('MAIL_FROM', 'tierone@bml-advisory.com');
const INTERNAL = () => env('MAIL_INTERNAL', 'tierone@bml-advisory.com');

// ---------- Stripe ----------
export function verifySignature(raw, header, secret, toleranceSec = 300, now = Date.now()) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map((x) => x.split('=')).filter((x) => x.length === 2).map(([a, b]) => [a.trim(), b]));
  const t = Number(parts.t);
  if (!t || Math.abs(now / 1000 - t) > toleranceSec) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
  const sigs = header.split(',').filter((x) => x.trim().startsWith('v1=')).map((x) => x.trim().slice(3));
  return sigs.some((s) => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

async function stripeGet(path) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, { headers: { Authorization: `Bearer ${env('STRIPE_SECRET_KEY')}` } });
  if (!r.ok) throw new Error(`Stripe ${path}: ${r.status}`);
  return r.json();
}

async function fetchPdfBase64(url) {
  try {
    const r = await fetch(url, { redirect: 'follow' });
    if (!r.ok) return null;
    return Buffer.from(await r.arrayBuffer()).toString('base64');
  } catch { return null; }
}

// ---------- Brevo ----------
async function sendMail({ to, toName, subject, html, attachment, replyTo }) {
  const body = {
    sender: { name: 'Tier One International', email: FROM() },
    to: [{ email: to, ...(toName ? { name: toName } : {}) }],
    replyTo: { email: replyTo || FROM(), name: 'Tier One International' },
    subject, htmlContent: html,
    ...(attachment ? { attachment } : {}),
  };
  if (env('MAIL_DRY_RUN') === '1') { console.log('[DRY RUN]', to, subject); return; }
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env('BREVO_API_KEY'), 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Brevo ${r.status}: ${await r.text()}`);
}

// ---------- Dublettenschutz: jede Mail-Art höchstens einmal je Kauf ----------
async function once(id, fn) {
  const store = getStore('email_log');
  if (await store.get(id)) return false;
  await fn();
  await store.set(id, new Date().toISOString());
  return true;
}

// ---------- Verarbeitung ----------
async function handleSession(session, mode) {
  const key = session.metadata?.key || null;
  const type = productType(key);
  const email = session.customer_details?.email || session.customer_email;
  const name = session.customer_details?.individual_name || session.customer_details?.name || '';
  const lang = pickLang(session);

  // Zusatzdaten sind optional: wenn Stripe sie nicht liefert, geht die Mail trotzdem raus
  const items = await stripeGet(`checkout/sessions/${session.id}/line_items?limit=5`).catch((e) => { console.error(e.message); return null; });
  const product = items?.data?.map((i) => i.description).filter(Boolean).join(', ') || key || 'Tier One';

  let invoice = null;
  if (session.invoice) invoice = await stripeGet(`invoices/${typeof session.invoice === 'string' ? session.invoice : session.invoice.id}`).catch((e) => { console.error(e.message); return null; });
  const link = deliveryLink(invoice?.description) || deliveryLink(session.invoice_creation?.invoice_data?.description);

  let kind = null;
  if (mode === 'paid') kind = type;
  if (mode === 'pending') kind = 'pending';
  if (mode === 'failed') kind = 'failed';

  // Kundenmail nur für Tier-One-Produkte mit Schlüssel (BML-Fastlane-Links ohne key: nur interne Kopie)
  let customerSent = 'nein';
  if (kind && email && type) {
    let attachment;
    if (mode === 'paid' && invoice?.invoice_pdf) {
      const b64 = await fetchPdfBase64(invoice.invoice_pdf);
      if (b64) attachment = [{ name: `Rechnung-${invoice.number || invoice.id}.pdf`, content: b64 }];
    }
    const mail = renderCustomerMail(kind, { lang, name, product, key, link, invoiceUrl: invoice?.hosted_invoice_url, hasPdf: !!attachment });
    const sent = await once(`${session.id}:${kind}`, () => sendMail({ to: email, toName: name, subject: mail.subject, html: mail.html, attachment }));
    customerSent = sent ? 'ja' : 'bereits gesendet';
  }

  const titles = { paid: 'Neuer Kauf', pending: 'Kauf, Zahlung ausstehend', failed: 'Zahlung fehlgeschlagen' };
  const internal = renderInternalMail({
    title: `${titles[mode]}: ${product}`,
    fields: {
      Kunde: name, 'E-Mail': email, Firma: session.customer_details?.business_name || '', Land: session.customer_details?.address?.country || '',
      Produkt: product, Schlüssel: key || '–', Produktart: type || 'ohne Schlüssel (keine Kundenmail)',
      Betrag: `${((session.amount_total || 0) / 100).toFixed(2)} ${(session.currency || 'eur').toUpperCase()}`,
      Rabattcode: session.discounts?.length ? 'ja' : 'nein', Sprache: lang, 'Kundenmail gesendet': customerSent,
      Rechnung: invoice?.hosted_invoice_url || '–', Lieferlink: link || '–', Session: session.id,
    },
  });
  await once(`${session.id}:internal:${mode}`, () => sendMail({ to: INTERNAL(), subject: internal.subject, html: internal.html, replyTo: email }));
}

async function handleInternalOnly(event) {
  const o = event.data.object;
  const title = event.type === 'invoice.payment_failed' ? `Rechnungszahlung fehlgeschlagen: ${o.number || o.id}` : `Abo beendet: ${o.id}`;
  const mail = renderInternalMail({
    title,
    fields: { Ereignis: event.type, Kunde: o.customer_name || o.customer || '', 'E-Mail': o.customer_email || '', Betrag: o.amount_due != null ? `${(o.amount_due / 100).toFixed(2)} ${(o.currency || '').toUpperCase()}` : '–', Marke: o.metadata?.brand || '–', ID: o.id },
  });
  await once(`${event.id}:internal`, () => sendMail({ to: INTERNAL(), subject: mail.subject, html: mail.html }));
}

export default async (req) => {
  if (req.method !== 'POST') return new Response('ok', { status: 200 });
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get('stripe-signature'), env('STRIPE_WEBHOOK_SECRET'))) {
    return new Response('invalid signature', { status: 400 });
  }
  const event = JSON.parse(raw);
  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const s = event.data.object;
        const paid = s.payment_status === 'paid' || s.payment_status === 'no_payment_required';
        await handleSession(s, paid ? 'paid' : 'pending');
        break;
      }
      case 'checkout.session.async_payment_succeeded': await handleSession(event.data.object, 'paid'); break;
      case 'checkout.session.async_payment_failed': await handleSession(event.data.object, 'failed'); break;
      case 'invoice.payment_failed':
      case 'customer.subscription.deleted': await handleInternalOnly(event); break;
      default: break;
    }
  } catch (e) {
    console.error(event.type, event.id, e);
    // Fehlergrund ohne Schlüssel zurückgeben, damit er in Stripe unter „Webhook-Zustellungen“ lesbar ist
    const msg = String(e?.message || e).replace(/(sk|rk)_(live|test)_\w+|xkeysib-[\w-]+|whsec_\w+/g, '***').slice(0, 500);
    return new Response(`error: ${msg}`, { status: 500 }); // Stripe wiederholt die Zustellung
  }
  return new Response(JSON.stringify({ received: true }), { status: 200, headers: { 'content-type': 'application/json' } });
};
