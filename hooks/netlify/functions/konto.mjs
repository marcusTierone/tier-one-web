// Tier One Kundenbereich: Login per E-Mail-Link, eigene Käufe, persönliche Links
// Seiten: /konto  ·  API: /api/konto/{login,auth,go,invoice,logout}
import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { sign, verify, sessionFrom, COOKIE, normEmail, validEmail } from '../../lib/auth.mjs';
import { stripeGet, sendMail } from '../../lib/services.mjs';
import { deliveryLink } from '../../lib/products.mjs';
import { pickUiLang, listPurchases, buyerEmail, loginPage, accountPage, loginMailHtml, t, html, redirect } from '../../lib/konto.mjs';

export const config = { path: ['/konto', '/konto/', '/api/konto/*'] };

const LOGIN_TTL = 30 * 60;
const SESSION_TTL = 7 * 24 * 3600;
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 32);

async function rateLimited(key, max) {
  const store = getStore('konto_rl');
  const slot = `${hash(key)}:${Math.floor(Date.now() / 3600000)}`;
  const n = Number((await store.get(slot)) || 0) + 1;
  await store.set(slot, String(n));
  return n > max;
}

async function ownedSession(req) {
  const sess = sessionFrom(req);
  if (!sess) return { error: redirect('/konto') };
  const id = new URL(req.url).searchParams.get('s') || '';
  if (!/^cs_(live|test)_[\w]+$/.test(id)) return { error: html('Not found', 404) };
  const cs = await stripeGet(`checkout/sessions/${id}`);
  if (normEmail(cs.customer_details?.email) !== normEmail(sess.e)) return { error: html('Not found', 404) };
  return { cs };
}

export default async (req) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/$/, '');
  const lang = pickUiLang(req);

  try {
    // Seite
    if (path === '/konto') {
      const sess = sessionFrom(req);
      if (!sess) return html(loginPage(lang, url.searchParams.get('m')));
      const purchases = await listPurchases(sess.e);
      return html(accountPage(lang, sess.e, purchases));
    }

    // Anmeldelink anfordern
    if (path === '/api/konto/login' && req.method === 'POST') {
      const form = await req.formData();
      const l = ['de', 'en', 'es'].includes(form.get('lang')) ? form.get('lang') : lang;
      const raw = String(form.get('email') || '');
      if (form.get('website')) return redirect(`/konto?m=sent&lang=${l}`); // Bot-Falle
      if (!validEmail(normEmail(raw))) return redirect(`/konto?lang=${l}`);
      const ip = req.headers.get('x-nf-client-connection-ip') || 'x';
      if ((await rateLimited('e:' + normEmail(raw), 5)) || (await rateLimited('ip:' + ip, 20))) return redirect(`/konto?m=limit&lang=${l}`);
      const email = await buyerEmail(raw);
      if (email) {
        const token = sign({ p: 'login', e: email, j: crypto.randomUUID(), l }, LOGIN_TTL);
        const link = `${url.origin}/api/konto/auth?t=${encodeURIComponent(token)}`;
        await sendMail({ to: email, subject: t(l).mailSubject, html: loginMailHtml(l, link) });
      }
      // Antwort immer gleich: verrät nicht, ob es Käufe zu der Adresse gibt
      return redirect(`/konto?m=sent&lang=${l}`);
    }

    // Anmeldelink: GET zeigt nur einen Knopf (Mail-Scanner lösen ihn so nicht aus), POST meldet an
    if (path === '/api/konto/auth') {
      const token = req.method === 'POST' ? String((await req.formData()).get('t') || '') : url.searchParams.get('t');
      const p = verify(token, 'login');
      if (!p) return redirect(`/konto?m=expired&lang=${lang}`);
      if (req.method !== 'POST') {
        const x = t(p.l);
        return html(`<!doctype html><html lang="${p.l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Tier One</title></head>
<body style="margin:0;background:#ECE9E3;font:16px/1.6 Jost,Helvetica,Arial,sans-serif;color:#2a2a28"><div style="max-width:480px;margin:80px auto;background:#fff;padding:36px 32px;text-align:center">
<p style="font:500 26px Georgia,serif;margin:0 0 20px">Tier One International</p><form method="post"><input type="hidden" name="t" value="${token.replace(/"/g, '')}">
<button style="padding:13px 24px;background:#0d0d0c;color:#ECE9E3;border:0;font:inherit;cursor:pointer">${x.mailButton}</button></form></div></body></html>`);
      }
      const used = getStore('konto_used');
      if (await used.get(p.j)) return redirect(`/konto?m=expired&lang=${p.l}`);
      await used.set(p.j, String(p.exp));
      const session = sign({ p: 'session', e: p.e }, SESSION_TTL);
      return redirect(`/konto?lang=${p.l}`, { 'set-cookie': `${COOKIE}=${encodeURIComponent(session)}; Path=/; Max-Age=${SESSION_TTL}; HttpOnly; Secure; SameSite=Lax` });
    }

    // Persönlicher Produktlink: nur mit Anmeldung und nur für eigene Käufe
    if (path === '/api/konto/go') {
      const { cs, error } = await ownedSession(req);
      if (error) return error;
      const link = deliveryLink(cs.invoice_creation?.invoice_data?.description);
      return link ? redirect(link) : redirect('/konto');
    }

    if (path === '/api/konto/invoice') {
      const { cs, error } = await ownedSession(req);
      if (error) return error;
      if (!cs.invoice) return redirect('/konto');
      const inv = await stripeGet(`invoices/${typeof cs.invoice === 'string' ? cs.invoice : cs.invoice.id}`);
      return inv.hosted_invoice_url ? redirect(inv.hosted_invoice_url) : redirect('/konto');
    }

    if (path === '/api/konto/logout') {
      return redirect(`/konto?lang=${lang}`, { 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` });
    }

    return html('Not found', 404);
  } catch (e) {
    console.error('konto', path, e);
    return html('<p style="font-family:sans-serif;padding:40px">Es ist ein Fehler aufgetreten. Bitte versuchen Sie es gleich noch einmal oder schreiben Sie an tierone@bml-advisory.com.</p>', 500);
  }
};
