// Selbstauskunft Tier One: Felder (DE/EN/ES), Prüfung, PDF (ausgefüllt oder als ausfüllbares Formular)
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const yn = { de: ['Nein', 'Ja'], en: ['No', 'Yes'], es: ['No', 'Sí'] };
const opt = (de, en, es) => ({ de, en, es });

// type: text | number | email | tel | textarea | select | yesno | check
export const SECTIONS = [
  { id: 'a', t: opt('Antragsteller', 'Applicant', 'Solicitante'), fields: [
    { id: 'firma', type: 'text', req: true, l: opt('Firma bzw. Name', 'Company or name', 'Empresa o nombre') },
    { id: 'rechtsform', type: 'text', l: opt('Rechtsform', 'Legal form', 'Forma jurídica') },
    { id: 'anschrift', type: 'text', req: true, l: opt('Anschrift', 'Address', 'Dirección') },
    { id: 'ansprechpartner', type: 'text', req: true, l: opt('Ansprechpartner', 'Contact person', 'Persona de contacto') },
    { id: 'telefon', type: 'tel', req: true, l: opt('Telefon', 'Phone', 'Teléfono') },
    { id: 'branche', type: 'text', l: opt('Branche', 'Industry', 'Sector') },
    { id: 'gruendung', type: 'number', l: opt('Gründungsjahr', 'Year founded', 'Año de fundación') },
    { id: 'mitarbeiter', type: 'number', l: opt('Mitarbeiter', 'Employees', 'Empleados') },
    { id: 'umsatz', type: 'number', l: opt('Umsatz letztes Geschäftsjahr (€)', 'Revenue last financial year (€)', 'Facturación último ejercicio (€)') },
    { id: 'ergebnis', type: 'number', l: opt('Ergebnis vor Steuern letztes Geschäftsjahr (€)', 'Pre-tax result last financial year (€)', 'Resultado antes de impuestos último ejercicio (€)') },
  ] },
  { id: 'b', t: opt('Vorhaben', 'Project', 'Proyecto'), fields: [
    { id: 'zweck', type: 'select', req: true, l: opt('Zweck', 'Purpose', 'Finalidad'), o: [
      opt('Kauf', 'Acquisition', 'Compra'), opt('Refinanzierung', 'Refinancing', 'Refinanciación'), opt('Projektentwicklung', 'Development', 'Promoción'),
      opt('Bau / Sanierung', 'Construction / refurbishment', 'Construcción / rehabilitación'), opt('Betriebsmittel / Liquidität', 'Working capital / liquidity', 'Circulante / liquidez'),
      opt('Eigenkapital freisetzen', 'Equity release', 'Liberar capital'), opt('Sonstiges', 'Other', 'Otro')] },
    { id: 'assetklasse', type: 'select', req: true, l: opt('Assetklasse', 'Asset class', 'Tipo de activo'), o: [
      opt('Wohnen', 'Residential', 'Residencial'), opt('Gewerbe', 'Commercial', 'Comercial'), opt('Projektentwicklung', 'Development', 'Promoción'),
      opt('Hotel', 'Hotel', 'Hotel'), opt('Energie', 'Energy', 'Energía'), opt('Unternehmen', 'Company', 'Empresa')] },
    { id: 'kapitalbedarf', type: 'number', req: true, l: opt('Kapitalbedarf (€)', 'Capital required (€)', 'Capital necesario (€)') },
    { id: 'eigenkapital', type: 'number', l: opt('Eigenkapital / eigene Mittel (€)', 'Equity / own funds (€)', 'Fondos propios (€)') },
    { id: 'laufzeit', type: 'number', l: opt('Gewünschte Laufzeit (Monate)', 'Desired term (months)', 'Plazo deseado (meses)') },
    { id: 'zeitpunkt', type: 'text', req: true, l: opt('Bis wann wird das Kapital benötigt?', 'By when is the capital needed?', '¿Para cuándo necesita el capital?') },
    { id: 'beschreibung', type: 'textarea', req: true, l: opt('Kurzbeschreibung des Vorhabens', 'Short description of the project', 'Breve descripción del proyecto') },
  ] },
  { id: 'c', t: opt('Objekt und Sicherheiten', 'Property and collateral', 'Inmueble y garantías'), fields: [
    { id: 'objekt', type: 'text', l: opt('Objektadresse', 'Property address', 'Dirección del inmueble') },
    { id: 'objektwert', type: 'number', l: opt('Kaufpreis bzw. Marktwert (€)', 'Purchase price or market value (€)', 'Precio de compra o valor de mercado (€)') },
    { id: 'sicherheiten', type: 'textarea', l: opt('Angebotene Sicherheiten (z. B. Grundschuld, Rang)', 'Collateral offered (e.g. land charge, rank)', 'Garantías ofrecidas (p. ej. hipoteca, rango)') },
    { id: 'bestand', type: 'textarea', l: opt('Bestehende Finanzierungen (Bank, Restschuld, Rate, Laufzeit)', 'Existing financing (bank, balance, instalment, term)', 'Financiación existente (banco, saldo, cuota, plazo)') },
  ] },
  { id: 'd', t: opt('Ertragsqualität (bei Immobilien)', 'Income quality (real estate)', 'Calidad de ingresos (inmuebles)'), fields: [
    { id: 'miete', type: 'number', l: opt('Gesamtmiete pro Jahr (€)', 'Total rent per year (€)', 'Renta total anual (€)') },
    { id: 'nichtumlage', type: 'number', l: opt('Nicht umlagefähige Kosten pro Jahr (€)', 'Non-recoverable costs per year (€)', 'Gastos no repercutibles anuales (€)') },
    { id: 'leerstand', type: 'number', l: opt('Leerstand (%)', 'Vacancy (%)', 'Desocupación (%)') },
    { id: 'restlaufzeit', type: 'number', l: opt('Ø Restlaufzeit der Mietverträge (Jahre)', 'Avg. remaining lease term (years)', 'Plazo medio restante de alquileres (años)') },
    { id: 'groessterMieter', type: 'number', l: opt('Anteil größter Mieter an der Miete (%)', 'Share of largest tenant in rent (%)', 'Peso del mayor inquilino en la renta (%)') },
  ] },
  { id: 'e', t: opt('Bonität', 'Credit standing', 'Solvencia'), fields: [
    { id: 'rueckstaende', type: 'yesno', req: true, l: opt('Bestehen Rückstände bei Finanzamt oder Sozialversicherung?', 'Are there arrears with tax office or social security?', '¿Existen atrasos con Hacienda o la Seguridad Social?') },
    { id: 'negativ', type: 'yesno', req: true, l: opt('Gibt es negative Einträge bei Auskunfteien (z. B. Schufa, Creditreform)?', 'Are there negative credit bureau entries?', '¿Existen registros negativos en burós de crédito?') },
    { id: 'bonitaetHinweis', type: 'textarea', l: opt('Erläuterung (falls ja)', 'Explanation (if yes)', 'Explicación (si procede)') },
  ] },
  { id: 'f', t: opt('Geldwäschegesetz', 'Anti-money laundering', 'Prevención del blanqueo'), fields: [
    { id: 'pep', type: 'yesno', req: true, l: opt('Sind Sie, ein Familienmitglied oder eine Ihnen nahestehende Person eine politisch exponierte Person (PEP)?', 'Are you, a family member or a close associate a politically exposed person (PEP)?', '¿Es usted, un familiar o una persona allegada una persona del medio político (PEP)?') },
    { id: 'wb', type: 'textarea', req: true, l: opt('Wirtschaftlich Berechtigte (Name, Anteil über 25 %)', 'Beneficial owners (name, share above 25%)', 'Titulares reales (nombre, participación superior al 25 %)') },
  ] },
  { id: 'g', t: opt('Bestätigung', 'Confirmation', 'Confirmación'), fields: [
    { id: 'richtig', type: 'check', req: true, l: opt('Ich bestätige, dass meine Angaben richtig und vollständig sind.', 'I confirm that my information is correct and complete.', 'Confirmo que mis datos son correctos y completos.') },
    { id: 'datenschutz', type: 'check', req: true, l: opt('Ich habe die Datenschutzerklärung gelesen und bin mit der Auswertung meiner Angaben, auch KI-gestützt, einverstanden.', 'I have read the privacy policy and agree to the analysis of my information, including AI-assisted analysis.', 'He leído la política de privacidad y acepto el análisis de mis datos, incluido el asistido por IA.') },
  ] },
];

export const FIELDS = SECTIONS.flatMap((s) => s.fields);
export const TITLE = opt('Selbstauskunft', 'Self-disclosure', 'Autodeclaración');

const L = (o, lang) => o[lang] || o.de;

// Formular prüfen, Werte bereinigen
export function parseForm(form, lang) {
  const data = {}; const missing = [];
  for (const f of FIELDS) {
    let v = form.get(f.id);
    v = v == null ? '' : String(v).trim().slice(0, f.type === 'textarea' ? 4000 : 300);
    if (f.type === 'check') v = v ? 'ja' : '';
    if (f.type === 'number' && v) v = v.replace(/[^\d,.-]/g, '');
    if (f.req && !v) missing.push(L(f.l, lang));
    data[f.id] = v;
  }
  return { data, missing };
}

export function displayValue(f, v, lang) {
  if (!v) return '–';
  if (f.type === 'yesno') return v === 'ja' ? yn[lang][1] : yn[lang][0];
  if (f.type === 'check') return yn[lang][1];
  if (f.type === 'select') { const o = f.o.find((x) => x.de === v); return o ? L(o, lang) : v; }
  if (f.type === 'number' && /€/.test(f.l.de)) { const n = Number(v.replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? new Intl.NumberFormat('de-DE').format(n) + ' €' : v; }
  return v;
}

// ---------- PDF ----------
const BLACK = rgb(0.05, 0.05, 0.047), BEIGE = rgb(0.714, 0.686, 0.639), LIGHT = rgb(0.925, 0.914, 0.89), TEXT = rgb(0.16, 0.16, 0.157), MUTED = rgb(0.37, 0.36, 0.33);
const clean = (s) => String(s).replace(/[^\x20-\x7E -ÿ€–—„“”‚‘’…•]/g, '?'); // WinAnsi

function wrap(text, font, size, width) {
  const out = [];
  for (const para of clean(text).split(/\n/)) {
    let line = '';
    for (const w of para.split(/\s+/)) {
      const t = line ? line + ' ' + w : w;
      if (font.widthOfTextAtSize(t, size) > width && line) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out;
}

/**
 * values = null → ausfüllbares Formular (leeres PDF), sonst ausgefüllte Selbstauskunft
 * meta: { email, submitted, product }
 */
export async function buildPdf(lang, values, meta = {}) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Tier One International – ${L(TITLE, lang)}`);
  pdf.setAuthor('BML Advisory GmbH · Tier One International');
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const form = values ? null : pdf.getForm();
  const W = 595.28, H = 841.89, M = 48, CW = W - 2 * M;
  let page, y, pageNo = 0;

  const footer = () => {
    page.drawText(clean(`BML Advisory GmbH · Tier One International · Gewerbestr. 13 · 82064 Straßlach-Dingharting · HRB 301649 · USt-IdNr. DE454126369`), { x: M, y: 26, size: 7, font: reg, color: MUTED });
    page.drawText(String(pageNo), { x: W - M - 8, y: 26, size: 7, font: reg, color: MUTED });
  };
  const newPage = () => {
    if (page) footer();
    page = pdf.addPage([W, H]); pageNo++;
    page.drawRectangle({ x: 0, y: H - 64, width: W, height: 64, color: BLACK });
    page.drawText('Tier One International', { x: M, y: H - 40, size: 18, font: serif, color: LIGHT });
    page.drawText(clean(L(TITLE, lang)), { x: W - M - reg.widthOfTextAtSize(clean(L(TITLE, lang)), 10), y: H - 38, size: 10, font: reg, color: BEIGE });
    y = H - 96;
  };
  const need = (h) => { if (y - h < 50) newPage(); };
  newPage();

  page.drawText(clean(L(TITLE, lang)), { x: M, y, size: 24, font: serif, color: TEXT }); y -= 22;
  const sub = values
    ? `${meta.product ? meta.product + ' · ' : ''}${meta.email || ''}${meta.submitted ? ' · ' + meta.submitted : ''}`
    : L(opt('Bitte ausfüllen und in Ihrem Kundenbereich unter „Selbstauskunft“ hochladen oder an tierone@bml-advisory.com senden.', 'Please complete and upload in your customer area under “Self-disclosure” or send to tierone@bml-advisory.com.', 'Rellénela y súbala en su área de cliente en «Autodeclaración» o envíela a tierone@bml-advisory.com.'), lang);
  for (const l of wrap(sub, reg, 9, CW)) { page.drawText(l, { x: M, y, size: 9, font: reg, color: MUTED }); y -= 12; }
  y -= 10;

  for (const s of SECTIONS) {
    need(40);
    page.drawRectangle({ x: M, y: y - 6, width: CW, height: 22, color: LIGHT });
    page.drawText(clean(L(s.t, lang)), { x: M + 8, y: y, size: 11, font: bold, color: TEXT }); y -= 30;
    for (const f of s.fields) {
      const label = L(f.l, lang) + (f.req ? ' *' : '');
      const labelLines = wrap(label, reg, 8.5, CW);
      if (values) {
        const val = displayValue(f, values[f.id], lang);
        const valLines = wrap(val, bold, 10, CW);
        need(labelLines.length * 11 + valLines.length * 13 + 8);
        for (const l of labelLines) { page.drawText(l, { x: M, y, size: 8.5, font: reg, color: MUTED }); y -= 11; }
        for (const l of valLines) { page.drawText(l, { x: M, y, size: 10, font: bold, color: TEXT }); y -= 13; }
        y -= 6;
      } else {
        const h = f.type === 'textarea' ? 54 : f.type === 'check' || f.type === 'yesno' ? 14 : 18;
        need(labelLines.length * 11 + h + 10);
        if (f.type === 'check' || f.type === 'yesno') {
          const opts = f.type === 'check' ? [yn[lang][1]] : yn[lang];
          for (const l of labelLines) { page.drawText(l, { x: M, y, size: 8.5, font: reg, color: TEXT }); y -= 11; }
          let x = M;
          opts.forEach((o, i) => {
            const cb = form.createCheckBox(`${f.id}_${i}`);
            cb.addToPage(page, { x, y: y - 10, width: 11, height: 11, borderColor: BEIGE, borderWidth: 1 });
            page.drawText(clean(o), { x: x + 16, y: y - 8, size: 9, font: reg, color: TEXT });
            x += 70;
          });
          y -= 22;
        } else {
          for (const l of labelLines) { page.drawText(l, { x: M, y, size: 8.5, font: reg, color: MUTED }); y -= 11; }
          const tf = form.createTextField(f.id);
          if (f.type === 'textarea') tf.enableMultiline();
          tf.addToPage(page, { x: M, y: y - h + 6, width: CW, height: h, borderColor: BEIGE, borderWidth: 1, backgroundColor: rgb(1, 1, 1) });
          tf.setFontSize(9);
          y -= h + 4;
        }
      }
    }
    y -= 6;
  }
  need(60);
  if (values) {
    for (const l of wrap(L(opt('Elektronisch übermittelt über den Tier-One-Kundenbereich. Ob eine Finanzierung zustande kommt, entscheiden allein Bank oder Kapitalgeber.', 'Submitted electronically via the Tier One customer area. Whether financing is granted is decided solely by the bank or capital provider.', 'Enviada electrónicamente desde el área de cliente de Tier One. La concesión de financiación depende exclusivamente del banco o del inversor.'), lang), reg, 8, CW)) { page.drawText(l, { x: M, y, size: 8, font: reg, color: MUTED }); y -= 10; }
  } else {
    y -= 10;
    page.drawLine({ start: { x: M, y }, end: { x: M + 200, y }, thickness: 0.5, color: TEXT });
    page.drawLine({ start: { x: M + 260, y }, end: { x: M + CW, y }, thickness: 0.5, color: TEXT });
    page.drawText(clean(L(opt('Ort, Datum', 'Place, date', 'Lugar, fecha'), lang)), { x: M, y: y - 11, size: 8, font: reg, color: MUTED });
    page.drawText(clean(L(opt('Unterschrift', 'Signature', 'Firma'), lang)), { x: M + 260, y: y - 11, size: 8, font: reg, color: MUTED });
  }
  footer();
  return pdf.save();
}
