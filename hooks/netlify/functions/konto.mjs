// Tier One Kundenbereich: Login per E-Mail-Link, eigene Käufe, persönliche Links
// Seiten: /konto  ·  API: /api/konto/{login,auth,go,invoice,logout}
import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { sign, verify, sessionFrom, COOKIE, normEmail, validEmail } from '../../lib/auth.mjs';
import { stripeGet, sendMail } from '../../lib/services.mjs';
import { deliveryLink, pickLang, productType } from '../../lib/products.mjs';
import { pickUiLang, listPurchases, buyerEmail, loginPage, accountPage, selbstauskunftPage, reportPage, needsDatenraum, hasReport, loginMailHtml, t, html, redirect } from '../../lib/konto.mjs';
import { SECTIONS as RP_SECTIONS, TITLE as RP_TITLE, parseForm as rpParse, compute as rpCompute, buildReportPdf, reportTexts, eur, pct } from '../../lib/report.mjs';
import { CATEGORIES, ALLOWED_EXT, MAX_BYTES, customerFolder, safeFileName, stamp, signedUploadUrl, putObject, signedDownloadUrl, listDatenraum, listFiles, exists } from '../../lib/datenraum.mjs';
import { SECTIONS, TITLE, parseForm, buildPdf } from '../../lib/selbstauskunft.mjs';
import { renderInternalMail } from '../../lib/mail.mjs';
import { INTERNAL } from '../../lib/services.mjs';

export const config = { path: ['/konto', '/konto/', '/konto/*', '/api/konto/*'] };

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

async function datenraumContext(req, api = false) {
  const sess = sessionFrom(req);
  if (!sess) return { error: api ? new Response('Bitte anmelden', { status: 401 }) : redirect('/konto') };
  const purchases = await listPurchases(sess.e);
  if (!needsDatenraum(purchases)) return { error: api ? new Response('Kein Datenraum', { status: 403 }) : redirect('/konto') };
  return { email: sess.e, purchases };
}

async function lastSelbstauskunft(email) {
  try {
    const files = (await listFiles(`${customerFolder(email)}/00_Selbstauskunft`)).filter((f) => /^Selbstauskunft_.*\.json$/.test(f.name)).sort((a, b) => b.name.localeCompare(a.name));
    if (!files[0]) return null;
    const r = await fetch(await signedDownloadUrl(`${customerFolder(email)}/00_Selbstauskunft/${files[0].name}`, 60));
    return r.ok ? (await r.json()).data : null;
  } catch (e) { console.error('selbstauskunft laden', e.message); return null; }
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
      let dr = null;
      if (needsDatenraum(purchases)) { try { dr = await listDatenraum(sess.e); } catch (e) { console.error('datenraum', e.message); } }
      let reports = null;
      if (hasReport(purchases)) {
        try { const rf = `${customerFolder(sess.e)}/06_Report`; reports = (await listFiles(rf)).filter((f) => /^Report_.*\.pdf$/.test(f.name)).sort((a, b) => b.name.localeCompare(a.name)).map((f) => ({ name: f.name, path: `${rf}/${f.name}`, created: f.created_at })); }
        catch (e) { console.error('reports', e.message); reports = []; }
      }
      return html(accountPage(lang, sess.e, purchases, dr, url.searchParams.get('m'), reports));
    }

    // Selbstauskunft online
    if (path === '/konto/selbstauskunft') {
      const ctx = await datenraumContext(req); if (ctx.error) return ctx.error;
      return html(selbstauskunftPage(lang, SECTIONS, await lastSelbstauskunft(ctx.email), null));
    }

    if (path === '/api/konto/selbstauskunft' && req.method === 'POST') {
      const ctx = await datenraumContext(req); if (ctx.error) return ctx.error;
      const form = await req.formData();
      const l = ['de', 'en', 'es'].includes(form.get('lang')) ? form.get('lang') : lang;
      const { data, missing } = parseForm(form, l);
      if (missing.length) return html(selbstauskunftPage(l, SECTIONS, data, missing), 422);
      const when = new Date();
      const product = ctx.purchases.find((p) => p.type === 'intake')?.name || ctx.purchases[0]?.name || '';
      const pdfBytes = await buildPdf(l, data, { email: ctx.email, product, submitted: new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Berlin' }).format(when) });
      const folder = `${customerFolder(ctx.email)}/00_Selbstauskunft`;
      const name = `Selbstauskunft_${stamp(when)}`;
      await putObject(`${folder}/${name}.json`, Buffer.from(JSON.stringify({ submitted: when.toISOString(), email: ctx.email, lang: l, data }, null, 2)), 'application/json');
      await putObject(`${folder}/${name}.pdf`, Buffer.from(pdfBytes), 'application/pdf');
      const attachment = [{ name: `${name}.pdf`, content: Buffer.from(pdfBytes).toString('base64') }];
      const team = renderInternalMail({ title: `Selbstauskunft eingegangen: ${data.firma}`, fields: {
        Kunde: data.firma, Ansprechpartner: data.ansprechpartner, 'E-Mail': ctx.email, Telefon: data.telefon, Produkt: product,
        Kapitalbedarf: data.kapitalbedarf, Assetklasse: data.assetklasse, Zweck: data.zweck, 'Rückstände FA/SV': data.rueckstaende, 'Negative Einträge': data.negativ, PEP: data.pep,
        Datenraum: `Supabase › Storage › datenraum › ${customerFolder(ctx.email)}`, 'Nächster Schritt': 'Plausibilitätscheck (Skill tier-one-fallpruefung), fehlende Unterlagen nachfordern',
      } });
      await sendMail({ to: INTERNAL(), subject: team.subject, html: team.html, attachment, replyTo: ctx.email });
      const x = t(l);
      await sendMail({ to: ctx.email, subject: `${x.saTitle} · Tier One International`, html: loginMailHtml(l, `${url.origin}/konto?lang=${l}`).replace(x.mailIntro, x.saOk).replace(x.mailButton, x.saBack).replace(x.mailIgnore, ''), attachment });
      return redirect(`/konto?m=saOk&lang=${l}`);
    }

    // Report Privat: Unterstützung anfragen (nur interne Mail ans Team, keine automatische Kundenmail)
    if (path === '/api/konto/hilfe' && req.method === 'POST') {
      const sess = sessionFrom(req);
      if (!sess) return redirect(`/konto?lang=${lang}`);
      const purchases = await listPurchases(sess.e);
      if (!hasReport(purchases)) return redirect(`/konto?lang=${lang}`);
      const form = await req.formData();
      const l = ['de', 'en', 'es'].includes(form.get('lang')) ? form.get('lang') : lang;
      if (await rateLimited('hilfe:' + sess.e, 3)) return redirect(`/konto?m=rpLimit&lang=${l}`);
      const folder = `${customerFolder(sess.e)}/06_Report`;
      let last = null, pdfPath = null;
      try {
        const files = (await listFiles(folder)).sort((a, b) => b.name.localeCompare(a.name));
        const j = files.find((x) => /^Report_.*\.json$/.test(x.name));
        const p = files.find((x) => /^Report_.*\.pdf$/.test(x.name));
        if (j) { const r = await fetch(await signedDownloadUrl(`${folder}/${j.name}`, 60)); if (r.ok) last = await r.json(); }
        if (p) pdfPath = `${folder}/${p.name}`;
      } catch (e) { console.error('hilfe laden', e.message); }
      const d = last?.data || {};
      const r = last ? rpCompute(d) : null;
      const team = renderInternalMail({ title: `Lead Report Privat: Unterstützung angefragt – ${d.name || sess.e}`, fields: {
        Kunde: d.name || '–', 'E-Mail': sess.e, Telefon: String(form.get('telefon') || '').slice(0, 40) || '–', Nachricht: String(form.get('nachricht') || '').slice(0, 2000) || '–', Sprache: l.toUpperCase(),
        ...(r ? { Ergebnis: `${r.score}/100 · ${reportTexts('de').verdict[r.verdict]}`, Nutzung: d.nutzung === 'vermietung' ? 'Vermietung' : 'Eigennutzung', Kaufpreis: eur(r.price, 'de'), Eigenkapital: eur(r.equity, 'de'), Darlehen: eur(r.loan, 'de'), 'Nettoeinkommen Haushalt': eur(r.netto, 'de'), 'Verbleibt nach Rate': eur(r.buffer, 'de'), 'Beleihungsauslauf (BW)': pct(r.ltvLending, 'de'), Schufa: d.schufa === 'ja' ? 'negative Einträge' : 'unauffällig' } : { Ergebnis: 'noch kein Report erstellt' }),
        ...(pdfPath ? { 'Report (7 Tage gültig)': await signedDownloadUrl(pdfPath, 7 * 24 * 3600) } : {}),
        'Nächster Schritt': 'Kunde innerhalb eines Werktags kontaktieren; Finanzierungsauftrag Privat anbieten (gesondert vereinbart, unabhängig vom Report). Kundenmail nur nach Freigabe.',
      } });
      await sendMail({ to: INTERNAL(), subject: team.subject, html: team.html, replyTo: sess.e });
      return redirect(`/konto?m=helpOk&lang=${l}`);
    }

    // Bankfähigkeits-Report Privat: Fragebogen und automatische Erstellung
    if (path === '/konto/report' || (path === '/api/konto/report' && req.method === 'POST')) {
      const sess = sessionFrom(req);
      if (!sess) return redirect(`/konto?lang=${lang}`);
      const purchases = await listPurchases(sess.e);
      if (!hasReport(purchases)) return redirect(`/konto?lang=${lang}`);
      const folder = `${customerFolder(sess.e)}/06_Report`;
      if (req.method !== 'POST') {
        let last = null;
        try {
          const j = (await listFiles(folder)).filter((f) => /^Report_.*\.json$/.test(f.name)).sort((a, b) => b.name.localeCompare(a.name))[0];
          if (j) { const r = await fetch(await signedDownloadUrl(`${folder}/${j.name}`, 60)); if (r.ok) last = (await r.json()).data; }
        } catch (e) { console.error('report laden', e.message); }
        return html(reportPage(lang, RP_SECTIONS, last, null));
      }
      const form = await req.formData();
      const l = ['de', 'en', 'es'].includes(form.get('lang')) ? form.get('lang') : lang;
      const { data, missing } = rpParse(form, l);
      if (missing.length) return html(reportPage(l, RP_SECTIONS, data, missing), 422);
      if (await rateLimited('rp:' + sess.e, 10)) return redirect(`/konto?m=rpLimit&lang=${l}`);
      const r = rpCompute(data);
      const when = new Date();
      const date = new Intl.DateTimeFormat(l === 'en' ? 'en-GB' : l, { dateStyle: 'long', timeZone: 'Europe/Berlin' }).format(when);
      const bytes = Buffer.from(await buildReportPdf(l, data, r, { date }));
      const name = `Report_${stamp(when)}`;
      await putObject(`${folder}/${name}.json`, Buffer.from(JSON.stringify({ created: when.toISOString(), email: sess.e, lang: l, data, result: { score: r.score, verdict: r.verdict, lights: r.lights } }, null, 2)), 'application/json');
      await putObject(`${folder}/${name}.pdf`, bytes, 'application/pdf');
      const x = t(l), rx = reportTexts(l);
      const fileName = `Tier-One_${(RP_TITLE[l] || RP_TITLE.de).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z]+/g, '-').replace(/-$/, '')}.pdf`;
      const attachment = [{ name: fileName, content: bytes.toString('base64') }];
      const intro = rx.mail(r.score, rx.verdict[r.verdict]);
      try {
        await sendMail({ to: sess.e, subject: `${RP_TITLE[l] || RP_TITLE.de} · Tier One International`, html: loginMailHtml(l, `${url.origin}/konto?lang=${l}`).replace(x.mailIntro, intro).replace(x.mailButton, x.saBack).replace(x.mailIgnore, ''), attachment });
      } catch (e) { console.error('report mail kunde', e.message); }
      try {
        const team = renderInternalMail({ title: `Report Privat erstellt: ${data.name} (${r.score} Punkte)`, fields: {
          Kunde: data.name, 'E-Mail': sess.e, Ergebnis: `${r.score}/100 · ${reportTexts('de').verdict[r.verdict]}`, Nutzung: data.nutzung === 'vermietung' ? 'Vermietung' : 'Eigennutzung',
          Kaufpreis: eur(r.price, 'de'), Darlehen: eur(r.loan, 'de'), Rate: eur(r.rate, 'de'), 'Verbleibt nach Rate': eur(r.buffer, 'de'), Belastungsquote: pct(r.burden, 'de', 1), 'Beleihungsauslauf (BW)': pct(r.ltvLending, 'de'),
          Datenraum: `Supabase › Storage › datenraum › ${folder}`, Hinweis: r.verdict < 2 ? 'Automatisch erstellt und an den Kunden versendet. Rechnung geht nicht oder knapp auf: möglicher Lead für den Finanzierungsauftrag Privat. Kontaktaufnahme nur nach Freigabe.' : 'Automatisch erstellt und an den Kunden versendet. Gute Ausgangslage; auf Wunsch Angebote einholen.',
        } });
        await sendMail({ to: INTERNAL(), subject: team.subject, html: team.html, attachment, replyTo: sess.e });
      } catch (e) { console.error('report mail team', e.message); }
      return redirect(`/konto?m=rpOk&lang=${l}`);
    }

    // Leeres, ausfüllbares PDF
    if (path === '/api/konto/selbstauskunft.pdf') {
      const bytes = await buildPdf(lang, null);
      const fn = `Tier-One_${(TITLE[lang] || TITLE.de).normalize('NFD').replace(/[^A-Za-z]/g, '')}.pdf`;
      return new Response(bytes, { headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${fn}"`, 'cache-control': 'no-store' } });
    }

    // Upload: signierte Upload-Adresse, Datei geht direkt vom Browser nach Supabase Frankfurt
    if (path === '/api/konto/upload-url' && req.method === 'POST') {
      const ctx = await datenraumContext(req, true); if (ctx.error) return ctx.error;
      const b = await req.json().catch(() => ({}));
      if (!CATEGORIES.includes(b.cat)) return new Response('Kategorie unbekannt', { status: 400 });
      const { name, ext } = safeFileName(b.name);
      if (!ALLOWED_EXT.includes(ext)) return new Response('Dateityp nicht erlaubt', { status: 400 });
      if (!(Number(b.size) > 0 && Number(b.size) <= MAX_BYTES)) return new Response('Datei zu groß (max. 50 MB)', { status: 400 });
      if (await rateLimited('up:' + ctx.email, 200)) return new Response('Zu viele Dateien', { status: 429 });
      const p = `${customerFolder(ctx.email)}/${b.cat}/${stamp()}-${crypto.randomBytes(2).toString('hex')}_${name}`;
      return Response.json({ url: await signedUploadUrl(p), path: p });
    }

    // Upload fertig: Team benachrichtigen
    if (path === '/api/konto/uploaded' && req.method === 'POST') {
      const ctx = await datenraumContext(req, true); if (ctx.error) return ctx.error;
      const b = await req.json().catch(() => ({}));
      const folder = customerFolder(ctx.email) + '/';
      const paths = (Array.isArray(b.paths) ? b.paths : []).filter((p) => typeof p === 'string' && p.startsWith(folder) && !p.includes('..')).slice(0, 50);
      const ok = [];
      for (const p of paths) if (await exists(p)) ok.push(p);
      if (ok.length) {
        const fields = { Kunde: ctx.email, Anzahl: String(ok.length), Datenraum: `Supabase › Storage › datenraum › ${customerFolder(ctx.email)}` };
        for (const p of ok) fields[p.slice(folder.length)] = await signedDownloadUrl(p, 7 * 24 * 3600);
        const m = renderInternalMail({ title: `Unterlagen hochgeladen: ${ctx.email} (${ok.length})`, fields });
        await sendMail({ to: INTERNAL(), subject: m.subject, html: m.html, replyTo: ctx.email });
      }
      return Response.json({ ok: ok.length });
    }

    // Datei aus dem eigenen Datenraum öffnen (kurzlebiger Link)
    if (path === '/api/konto/file') {
      const sess = sessionFrom(req); if (!sess) return redirect('/konto');
      const p = url.searchParams.get('p') || '';
      if (!p.startsWith(customerFolder(sess.e) + '/') || p.includes('..')) return html('Not found', 404);
      return redirect(await signedDownloadUrl(p, 60));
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

    // Weiterleitung direkt nach dem Bezahlen (Stripe after_completion mit {CHECKOUT_SESSION_ID}):
    // bezahlt -> persönliche Produktseite; Zahlung noch offen (z. B. Lastschrift) -> Danke-Seite
    if (path === '/api/konto/weiter') {
      const SITE = 'https://tierone.bml-advisory.com';
      const id = url.searchParams.get('s') || '';
      const page = url.searchParams.get('p') || '';
      if (!/^cs_(live|test)_[\w]+$/.test(id)) return redirect(`${SITE}/danke/?lang=${lang}`);
      let cs;
      try { cs = await stripeGet(`checkout/sessions/${id}`); } catch (e) { console.error('weiter', e.message); return redirect(`${SITE}/danke/?lang=${lang}`); }
      const l = pickLang(cs);
      const typ = productType(cs.metadata?.key) === 'lib' ? 'lib' : 'svc';
      const fresh = Date.now() / 1000 - (cs.created || 0) < 2 * 86400;
      const paid = ['paid', 'no_payment_required'].includes(cs.payment_status) && cs.status === 'complete';
      const link = deliveryLink(cs.invoice_creation?.invoice_data?.description) || (/^[a-z0-9-]{3,60}$/.test(page) ? `${SITE}/kunden/#${page}` : null);
      if (paid && fresh && link) return redirect(link.replace('/kunden/#', `/kunden/?lang=${l}#`));
      return redirect(`${SITE}/danke/?t=${typ}&lang=${l}`);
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
