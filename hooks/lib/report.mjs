// Bankfähigkeits-Report Privat: Fragebogen (DE/EN/ES), Berechnung nach Bankenlogik, PDF im BML-Design
// Rechnerische Einordnung, keine Beratung, keine Kreditentscheidung, keine Darlehensvermittlung.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const o = (de, en, es) => ({ de, en, es });
const L = (x, lang) => (x && (x[lang] || x.de)) || '';

// ---------- Annahmen (offen ausgewiesen im Report) ----------
export const ASSUME = {
  living1: 1000, livingAdult: 500, livingChild: 400, car: 250, // Lebenshaltungspauschalen wie bei Banken üblich (konservativ)
  rentFactor: 0.75, // angerechneter Anteil von Mieteinnahmen
  childBenefit: 255, // Kindergeld je Kind, falls nicht angegeben
  upkeepPerSqm: 3.5, upkeepPctPa: 0.01, // Bewirtschaftung bei Eigennutzung
  notary: 2.0, broker: 3.57, abroad: 10, // Kaufnebenkosten in %
  lendingDiscount: 0.85, // Beleihungswert = Marktwert x 0,85
  stressPp: 2, reserveMin: 200, reservePct: 0.10, retireAge: 67,
};
// Grunderwerbsteuer in % je Bundesland (Stand 2026, ohne Gewähr; frei überschreibbar)
export const GREST = { BW: 5.0, BY: 3.5, BE: 6.0, BB: 6.5, HB: 5.5, HH: 5.5, HE: 6.0, MV: 6.0, NI: 5.0, NW: 6.5, RP: 5.0, SL: 6.5, SN: 5.5, ST: 5.0, SH: 6.5, TH: 5.0 };
const STATES = { BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern', NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen' };

// ---------- Fragebogen ----------
// type: text | number | select | yesno | check ; unit: eur | pct | qm | yrs | n
export const SECTIONS = [
  { id: 'a', t: o('Haushalt', 'Household', 'Hogar'), fields: [
    { id: 'name', type: 'text', req: true, l: o('Vor- und Nachname', 'First and last name', 'Nombre y apellidos') },
    { id: 'alter', type: 'number', unit: 'yrs', req: true, l: o('Alter (Jahre)', 'Age (years)', 'Edad (años)') },
    { id: 'kreditnehmer', type: 'select', req: true, l: o('Wie viele Personen nehmen den Kredit auf?', 'How many people are taking out the loan?', '¿Cuántas personas solicitan el préstamo?'), opts: [['1', o('Eine Person', 'One person', 'Una persona')], ['2', o('Zwei Personen', 'Two people', 'Dos personas')]] },
    { id: 'erwachsene', type: 'number', unit: 'n', req: true, l: o('Erwachsene im Haushalt', 'Adults in the household', 'Adultos en el hogar') },
    { id: 'kinder', type: 'number', unit: 'n', l: o('Kinder im Haushalt', 'Children in the household', 'Hijos en el hogar') },
    { id: 'beschaeftigung', type: 'select', req: true, l: o('Beschäftigung (Hauptverdiener)', 'Employment (main earner)', 'Empleo (sustentador principal)'), opts: [
      ['fest', o('Angestellt, unbefristet', 'Employed, permanent', 'Asalariado, indefinido')], ['befristet', o('Angestellt, befristet oder in der Probezeit', 'Employed, fixed-term or on probation', 'Asalariado, temporal o en período de prueba')],
      ['beamter', o('Beamtet', 'Civil servant', 'Funcionario')], ['selbst', o('Selbständig oder Unternehmer', 'Self-employed or business owner', 'Autónomo o empresario')],
      ['rente', o('In Rente oder Pension', 'Retired', 'Jubilado')], ['sonst', o('Sonstiges', 'Other', 'Otro')]] },
    { id: 'autos', type: 'number', unit: 'n', l: o('Anzahl Autos im Haushalt', 'Number of cars in the household', 'Número de coches en el hogar') },
  ] },
  { id: 'b', t: o('Einnahmen pro Monat', 'Monthly income', 'Ingresos mensuales'), fields: [
    { id: 'netto', type: 'number', unit: 'eur', req: true, l: o('Nettoeinkommen des Haushalts (€, inkl. anteiligem Urlaubs- und Weihnachtsgeld)', 'Household net income (€, incl. pro-rata bonuses)', 'Ingresos netos del hogar (€, incl. pagas extra prorrateadas)') },
    { id: 'kindergeld', type: 'number', unit: 'eur', l: o('Kindergeld (€, leer = automatisch)', 'Child benefit (€, blank = automatic)', 'Prestación por hijos (€, vacío = automático)') },
    { id: 'mieteBestand', type: 'number', unit: 'eur', l: o('Kaltmieten aus bestehenden Immobilien (€)', 'Net rent from existing properties (€)', 'Alquileres netos de inmuebles existentes (€)') },
    { id: 'sonstige', type: 'number', unit: 'eur', l: o('Sonstige regelmäßige Einnahmen (€, z. B. Rente, Unterhalt)', 'Other regular income (€, e.g. pension, maintenance)', 'Otros ingresos regulares (€, p. ej. pensión, manutención)') },
  ] },
  { id: 'c', t: o('Ausgaben pro Monat', 'Monthly expenses', 'Gastos mensuales'), fields: [
    { id: 'warmmiete', type: 'number', unit: 'eur', l: o('Heutige Warmmiete (€, entfällt bei Eigennutzung)', 'Current rent incl. utilities (€, ends if you will live in the property)', 'Alquiler actual con gastos (€, desaparece si vivirá en el inmueble)') },
    { id: 'raten', type: 'number', unit: 'eur', l: o('Raten bestehender Kredite und Leasing (€)', 'Instalments on existing loans and leases (€)', 'Cuotas de préstamos y leasing existentes (€)') },
    { id: 'versicherung', type: 'number', unit: 'eur', l: o('Private Kranken-, Lebens-, BU-Versicherung, feste Sparraten (€)', 'Private health, life, disability insurance, fixed savings (€)', 'Seguros privados de salud, vida, invalidez, ahorro fijo (€)') },
    { id: 'unterhalt', type: 'number', unit: 'eur', l: o('Unterhaltszahlungen (€)', 'Maintenance payments (€)', 'Pensiones alimenticias pagadas (€)') },
    { id: 'kostenBestand', type: 'number', unit: 'eur', l: o('Kosten bestehender Immobilien (€, Hausgeld, Instandhaltung)', 'Costs of existing properties (€, service charges, upkeep)', 'Gastos de inmuebles existentes (€, comunidad, mantenimiento)') },
  ] },
  { id: 'd', t: o('Vorhaben', 'Project', 'Proyecto'), fields: [
    { id: 'nutzung', type: 'select', req: true, l: o('Nutzung', 'Use', 'Uso'), opts: [['eigen', o('Selbst bewohnen', 'Owner-occupied', 'Vivienda propia')], ['vermietung', o('Vermieten', 'Rent out', 'Alquilar')]] },
    { id: 'land', type: 'select', req: true, l: o('Lage', 'Location', 'Ubicación'), opts: [...Object.entries(STATES).map(([k, v]) => [k, o(v, v, v)]), ['XX', o('Anderes Land', 'Other country', 'Otro país')]] },
    { id: 'kaufpreis', type: 'number', unit: 'eur', req: true, l: o('Kaufpreis (€)', 'Purchase price (€)', 'Precio de compra (€)') },
    { id: 'marktwert', type: 'number', unit: 'eur', l: o('Marktwert, falls abweichend (€)', 'Market value if different (€)', 'Valor de mercado si difiere (€)') },
    { id: 'wohnflaeche', type: 'number', unit: 'qm', l: o('Wohnfläche (m²)', 'Living space (m²)', 'Superficie (m²)') },
    { id: 'makler', type: 'yesno', l: o('Fällt eine Maklerprovision an?', 'Is an agent’s fee payable?', '¿Hay comisión de agencia?') },
    { id: 'nebenkostenProzent', type: 'number', unit: 'pct', l: o('Kaufnebenkosten (%, leer = automatisch)', 'Purchase costs (%, blank = automatic)', 'Gastos de compra (%, vacío = automático)') },
    { id: 'modernisierung', type: 'number', unit: 'eur', l: o('Modernisierung oder Renovierung (€)', 'Modernisation or renovation (€)', 'Reforma o renovación (€)') },
    { id: 'eigenkapital', type: 'number', unit: 'eur', req: true, l: o('Eigenkapital, das Sie einsetzen (€)', 'Equity you will contribute (€)', 'Capital propio que aporta (€)') },
    { id: 'mieteNeu', type: 'number', unit: 'eur', l: o('Erwartete Kaltmiete der neuen Immobilie (€, bei Vermietung)', 'Expected net rent of the new property (€, if rented out)', 'Alquiler neto esperado del nuevo inmueble (€, si se alquila)') },
    { id: 'hausgeld', type: 'number', unit: 'eur', l: o('Hausgeld bzw. laufende Kosten der neuen Immobilie (€, leer = Pauschale)', 'Service charges / running costs of the new property (€, blank = flat rate)', 'Gastos corrientes del nuevo inmueble (€, vacío = estimación)') },
    { id: 'zins', type: 'number', unit: 'pct', req: true, l: o('Sollzins aus Ihrem Angebot oder Ihre Annahme (% p. a.)', 'Interest rate from your offer or your assumption (% p.a.)', 'Tipo de interés de su oferta o su supuesto (% anual)') },
    { id: 'tilgung', type: 'number', unit: 'pct', req: true, def: '2', l: o('Anfängliche Tilgung (% p. a.)', 'Initial repayment (% p.a.)', 'Amortización inicial (% anual)') },
  ] },
  { id: 'e', t: o('Bonität', 'Credit standing', 'Solvencia'), fields: [
    { id: 'schufa', type: 'yesno', req: true, l: o('Gibt es negative Einträge bei der Schufa oder anderen Auskunfteien?', 'Are there negative entries with Schufa or other credit bureaus?', '¿Existen registros negativos en la Schufa u otros burós de crédito?') },
  ] },
  { id: 'f', t: o('Bestätigung', 'Confirmation', 'Confirmación'), fields: [
    { id: 'richtig', type: 'check', req: true, l: o('Ich bestätige, dass meine Angaben richtig sind.', 'I confirm that my information is correct.', 'Confirmo que mis datos son correctos.') },
    { id: 'datenschutz', type: 'check', req: true, l: o('Ich habe die Datenschutzerklärung gelesen und bin mit der automatisierten Auswertung meiner Angaben einverstanden.', 'I have read the privacy policy and agree to the automated analysis of my information.', 'He leído la política de privacidad y acepto el análisis automatizado de mis datos.') },
  ] },
];
export const FIELDS = SECTIONS.flatMap((s) => s.fields);
export const TITLE = o('Bankfähigkeits-Report Privat', 'Private Bankability Report', 'Informe de bancabilidad privado');

export function num(v) {
  if (v == null) return NaN;
  let s = String(v).replace(/[\s€%]/g, '').replace(/m²|qm/gi, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

export function parseForm(form, lang) {
  const data = {}; const missing = []; const invalid = [];
  for (const f of FIELDS) {
    let v = form.get(f.id);
    v = v == null ? '' : String(v).trim().slice(0, 200);
    if (f.type === 'check') v = v ? 'ja' : '';
    if (f.type === 'select' && v && !f.opts.some(([k]) => k === v)) v = '';
    if (f.type === 'yesno' && v && !['ja', 'nein'].includes(v)) v = '';
    if (f.type === 'number' && v) { const n = num(v); if (!Number.isFinite(n) || n < 0 || n > 1e9) { invalid.push(L(f.l, lang)); v = ''; } }
    if (f.req && !v) missing.push(L(f.l, lang));
    data[f.id] = v;
  }
  return { data, missing: [...new Set([...missing, ...invalid])] };
}

// ---------- Berechnung ----------
const annuityMonths = (D, i, R) => { const r = i / 12; if (D <= 0) return 0; if (R <= D * r) return Infinity; return r === 0 ? D / R : -Math.log(1 - (r * D) / R) / Math.log(1 + r); };
const restDebt = (D, i, R, m) => { const r = i / 12; if (r === 0) return Math.max(0, D - R * m); const q = Math.pow(1 + r, m); return Math.max(0, D * q - R * (q - 1) / r); };

export function compute(d) {
  const n = (k, def = 0) => { const x = num(d[k]); return Number.isFinite(x) ? x : def; };
  const A = ASSUME;
  const adults = Math.max(1, Math.round(n('erwachsene', 1))), kids = Math.max(0, Math.round(n('kinder'))), cars = Math.max(0, Math.round(n('autos')));
  const eigen = d.nutzung !== 'vermietung';
  const netto = n('netto'), kg = d.kindergeld ? n('kindergeld') : kids * A.childBenefit, sonst = n('sonstige');
  const rentOld = n('mieteBestand') * A.rentFactor, rentNew = eigen ? 0 : n('mieteNeu') * A.rentFactor;
  const income = netto + kg + sonst + rentOld + rentNew;

  const price = n('kaufpreis'), value = n('marktwert') || price, area = n('wohnflaeche'), modern = n('modernisierung'), equity = n('eigenkapital');
  const living = A.living1 + A.livingAdult * (adults - 1) + A.livingChild * kids + A.car * cars;
  const upkeepNew = d.hausgeld ? n('hausgeld') : eigen ? (area ? area * A.upkeepPerSqm : (price * A.upkeepPctPa) / 12) : 0;
  const housing = eigen ? upkeepNew : n('warmmiete') + upkeepNew;
  const other = n('raten') + n('versicherung') + n('unterhalt') + n('kostenBestand');
  const expenses = living + housing + other;
  const surplus = income - expenses;

  const autoNk = d.land === 'XX' ? A.abroad : (GREST[d.land] || 5) + A.notary + (d.makler === 'ja' ? A.broker : 0);
  const nkPct = d.nebenkostenProzent ? n('nebenkostenProzent') : autoNk;
  const nk = price * nkPct / 100;
  const total = price + nk + modern;
  const loan = Math.max(0, total - equity);
  const zins = n('zins') / 100, tilg = n('tilgung', 2) / 100;
  const rate = loan * (zins + tilg) / 12;
  const reserve = Math.max(A.reserveMin, A.reservePct * netto);
  const buffer = surplus - rate;
  const burden = netto + kg + sonst > 0 ? rate / (netto + kg + sonst) : 1;
  const rateStress = loan * (zins + A.stressPp / 100 + tilg) / 12;
  const bufferStress = surplus - rateStress;
  const maxRate = Math.max(0, surplus - reserve);
  const maxLoan = zins + tilg > 0 ? (maxRate * 12) / (zins + tilg) : 0;
  const maxPrice = Math.max(0, (maxLoan + equity - modern) / (1 + nkPct / 100));
  const lendingValue = value * A.lendingDiscount;
  const ltvMarket = value > 0 ? loan / value : 0;
  const ltvLending = lendingValue > 0 ? loan / lendingValue : 0;
  const eqRatio = total > 0 ? equity / total : 0;
  const months = annuityMonths(loan, zins, rate);
  const years = months / 12;
  const endAge = n('alter') + (Number.isFinite(years) ? years : 99);
  const rest10 = restDebt(loan, zins, rate, 120);
  const rate15 = loan * (zins + 0.015) / 12;
  const eqForLtv100 = Math.max(0, loan - lendingValue);

  // Ampeln: 2 = grün, 1 = gelb, 0 = rot
  const lights = {
    haushalt: buffer >= reserve ? 2 : buffer >= 0 ? 1 : 0,
    quote: burden <= 0.35 ? 2 : burden <= 0.45 ? 1 : 0,
    stress: bufferStress >= 0 ? 2 : bufferStress >= -200 ? 1 : 0,
    beleihung: loan === 0 || ltvLending <= 0.8 ? 2 : ltvLending <= 1 ? 1 : 0,
    eigenkapital: equity >= nk + 0.1 * price ? 2 : equity >= nk ? 1 : 0,
    alter: endAge <= A.retireAge ? 2 : endAge <= 75 ? 1 : 0,
    job: ['fest', 'beamter', 'rente'].includes(d.beschaeftigung) ? 2 : 1,
    schufa: d.schufa === 'ja' ? 0 : 2,
  };
  const W = { haushalt: 25, quote: 15, stress: 10, beleihung: 20, eigenkapital: 15, alter: 5, job: 5, schufa: 5 };
  let score = Math.round(Object.entries(W).reduce((s, [k, w]) => s + w * lights[k] * 50, 0) / 100);
  if (lights.schufa === 0) score = Math.min(score, 30);
  if (lights.haushalt === 0) score = Math.min(score, 45);
  if (Object.values(lights).includes(0)) score = Math.min(score, 74);
  const verdict = score >= 75 ? 2 : score >= 50 ? 1 : 0;

  return { adults, kids, cars, eigen, netto, kg, sonst, rentOld, rentNew, income, living, upkeepNew, housing, other, expenses, surplus,
    price, value, area, modern, equity, nkPct, nk, total, loan, zins, tilg, rate, reserve, buffer, burden, rateStress, bufferStress,
    maxRate, maxLoan, maxPrice, lendingValue, ltvMarket, ltvLending, eqRatio, years, endAge, rest10, rate15, eqForLtv100, lights, score, verdict };
}

// ---------- Texte des Reports ----------
const T = {
  de: {
    sub: (name, date) => `Erstellt für ${name} am ${date}`,
    scoreT: 'Ihr Ergebnis', score: 'Punkte von 100',
    verdict: ['Derzeit schwierig', 'Machbar mit Anpassungen', 'Gute Ausgangslage'],
    verdictTxt: [
      'Nach der Standardrechnung der Banken geht es in der jetzigen Form noch nicht auf. Das heißt nicht, dass keine Finanzierung möglich ist. Genau hier setzen wir an.',
      'Die Finanzierung ist rechnerisch möglich, an einzelnen Stellen aber knapp. Mit den Hebeln unten lässt sich die Ausgangslage verbessern.',
      'Ihre Zahlen erfüllen die üblichen Kriterien von Banken. Entscheidend sind jetzt vollständige Unterlagen und das passende Angebot.'],
    lightT: 'Die wichtigsten Kennzahlen', light: ['rot', 'gelb', 'grün'],
    rows: {
      haushalt: 'Haushaltsrechnung: Überschuss nach Rate', quote: 'Belastungsquote: Rate zu Nettoeinkommen', stress: 'Zinsanstieg um 2 Prozentpunkte',
      beleihung: 'Beleihungsauslauf auf den Beleihungswert', eigenkapital: 'Eigenkapital im Verhältnis zu Nebenkosten und Kaufpreis', alter: 'Alter bei vollständiger Tilgung', job: 'Beschäftigung', schufa: 'Auskunfteien' },
    jobTxt: { fest: 'unbefristet angestellt', befristet: 'befristet oder Probezeit', beamter: 'beamtet', selbst: 'selbständig', rente: 'in Rente', sonst: 'Sonstiges' },
    schufaTxt: ['negative Einträge angegeben', 'keine negativen Einträge'],
    hhT: 'Haushaltsrechnung wie bei der Bank (pro Monat)',
    hh: { netto: 'Nettoeinkommen', kg: 'Kindergeld', sonst: 'Sonstige Einnahmen', rentOld: 'Mieteinnahmen Bestand (75 % angerechnet)', rentNew: 'Mieteinnahmen neue Immobilie (75 % angerechnet)', income: 'Einnahmen gesamt',
      living: 'Lebenshaltung (Bankpauschale)', housing: 'Wohnen und Bewirtschaftung', other: 'Kredite, Versicherungen, Unterhalt, Bestandskosten', expenses: 'Ausgaben gesamt', surplus: 'Überschuss vor neuer Rate', rate: 'Neue Rate (Zins und Tilgung)', buffer: 'Verbleibt nach Rate', reserve: 'Empfohlene Reserve' },
    fiT: 'Finanzierung und Beleihung',
    fi: { price: 'Kaufpreis', nk: (p) => `Kaufnebenkosten (${p} %)`, modern: 'Modernisierung', total: 'Gesamtkosten', equity: 'Eigenkapital', loan: 'Darlehensbedarf', eqRatio: 'Eigenkapitalquote',
      value: 'Marktwert', lendingValue: 'Beleihungswert (Annahme: 85 % des Marktwerts)', ltvMarket: 'Beleihungsauslauf auf den Marktwert', ltvLending: 'Beleihungsauslauf auf den Beleihungswert',
      zins: 'Sollzins (Ihre Annahme)', tilg: 'Anfängliche Tilgung', rate: 'Monatliche Rate', rest10: 'Restschuld nach 10 Jahren', years: 'Laufzeit bis zur vollständigen Tilgung', endAge: 'Alter bei vollständiger Tilgung', rateStress: 'Rate bei 2 Prozentpunkten mehr Zins', bufferStress: 'Verbleibt dann nach Rate' },
    yrs: 'Jahre', never: 'keine vollständige Tilgung',
    capT: 'Was rechnerisch tragbar ist',
    cap: { maxRate: 'Tragbare Rate (Überschuss abzüglich Reserve)', maxLoan: 'Tragbares Darlehen bei gleichem Zins und gleicher Tilgung', maxPrice: 'Tragbarer Kaufpreis bei Ihrem Eigenkapital' },
    levT: 'Ihre Hebel',
    lev: {
      price: (x) => `Kaufpreis: Mit Ihren Zahlen ist rechnerisch ein Kaufpreis bis etwa ${x} tragbar.`,
      equity: (x) => `Eigenkapital: Rund ${x} mehr Eigenkapital bringen den Beleihungsauslauf auf 100 % des Beleihungswerts. Darunter werden die Konditionen meist deutlich besser.`,
      tilg: (x) => `Tilgung: Mit 1,5 % statt Ihrer Tilgung sinkt die Rate auf etwa ${x}. Die Laufzeit verlängert sich entsprechend.`,
      costs: 'Ausgaben: Laufende Raten, zum Beispiel für Leasing oder Konsumkredite, vor der Anfrage abzulösen, erhöht den Überschuss direkt.',
      nk: 'Nebenkosten: Banken erwarten, dass mindestens die Kaufnebenkosten aus Eigenkapital bezahlt werden.',
      age: 'Laufzeit: Endet die Tilgung nach Rentenbeginn, verlangen Banken einen Nachweis, dass die Rate auch mit der Rente tragbar ist, oder eine höhere Tilgung.',
      job: 'Beschäftigung: Bei Befristung, Probezeit oder Selbständigkeit helfen zusätzliche Nachweise, etwa Arbeitsvertrag, Bestätigung der Übernahme oder Jahresabschlüsse.',
      schufa: 'Auskunfteien: Mit negativen Einträgen sagen die meisten Banken ab. Prüfen Sie Ihre kostenlose Selbstauskunft und lassen Sie erledigte Einträge löschen.',
      noRoom: 'Spielraum: Mit den heutigen Einnahmen und Ausgaben bleibt nach Bankenlogik kaum Raum für eine neue Rate. Zuerst müssten Ausgaben sinken oder Einnahmen steigen, etwa durch eine zweite verdienende Person im Kredit.',
      ok: 'Ihre Kennzahlen liegen im grünen Bereich. Holen Sie mehrere Angebote ein und achten Sie auf Zinsbindung und Sondertilgung.' },
    docsT: 'Diese Unterlagen verlangen Banken in der Regel',
    docs: ['Personalausweis', 'Gehaltsnachweise der letzten drei Monate und Lohnsteuerbescheinigung, bei Selbständigen zwei bis drei Jahresabschlüsse und Steuerbescheide', 'Kontoauszüge der letzten drei Monate', 'Eigenkapitalnachweis', 'Exposé, Grundbuchauszug, Flurkarte, Wohnflächenberechnung, Energieausweis', 'Bei Eigentumswohnungen: Teilungserklärung, Protokolle der Eigentümerversammlungen, Wirtschaftsplan', 'Übersicht bestehender Kredite'],
    assT: 'Annahmen und Hinweise',
    ass: (a) => [
      `Lebenshaltung: ${a.living1} € für die erste erwachsene Person, ${a.livingAdult} € je weitere, ${a.livingChild} € je Kind und ${a.car} € je Auto. Das entspricht konservativen Pauschalen, wie sie Banken verwenden. Jede Bank rechnet etwas anders.`,
      `Mieteinnahmen werden zu ${Math.round(a.rentFactor * 100)} % angerechnet. Kindergeld wird mit ${a.childBenefit} € je Kind angesetzt, wenn Sie keinen Betrag angegeben haben.`,
      `Bei Eigennutzung ersetzen die laufenden Kosten der neuen Immobilie die heutige Miete. Ohne Angabe rechnen wir mit ${a.upkeepPerSqm.toLocaleString('de-DE')} € je m² oder 1 % des Kaufpreises pro Jahr.`,
      'Kaufnebenkosten: Grunderwerbsteuer des Bundeslandes, rund 2 % für Notar und Grundbuch und, falls angegeben, 3,57 % Maklerprovision. Für andere Länder rechnen wir pauschal mit 10 %, sofern Sie nichts angeben.',
      `Beleihungswert: ${Math.round(a.lendingDiscount * 100)} % des Marktwerts als vereinfachte Annahme. Banken ermitteln ihn selbst und können davon abweichen.`,
      'Den Sollzins haben Sie selbst angegeben. Der Report ist kein Angebot und enthält keine Aussage über aktuelle Konditionen.',
      'Dieser Report ist eine automatisierte, rechnerische Einordnung Ihrer eigenen Angaben. Er ist keine Beratung, keine Kreditentscheidung und keine Darlehensvermittlung. Ob und zu welchen Bedingungen eine Finanzierung zustande kommt, entscheidet allein die Bank.'],
    page: 'Seite',
    helpT: 'So helfen wir weiter',
    help: [
      ['Jede Bank rechnet anders. Lebenshaltungspauschalen, Anrechnung von Mieten, Laufzeiten und Beleihungswerte unterscheiden sich deutlich. Wo eine Bank absagt, passt es bei einer anderen oft doch.', 'Wir kennen die Kriterien vieler Banken und privater Kapitalgeber und wissen, wo Fälle wie Ihrer finanziert werden: mit anderer Struktur, längerer Laufzeit, zusätzlichen Sicherheiten, einer zweiten Person im Kredit oder einer Zwischenlösung, bis die Zahlen passen.'],
      ['Einzelne Kennzahlen sind knapp. Genau dort entscheidet sich, ob eine Bank zusagt und zu welchen Konditionen.', 'Wir bereiten Ihren Fall so auf, wie Banken ihn sehen wollen, und sprechen gezielt die Finanzierer an, bei denen Ihre Zahlen am besten passen.'],
      ['Ihre Zahlen sind gut. Jetzt geht es um das beste Angebot und eine saubere Struktur.', 'Auf Wunsch holen wir vergleichbare Angebote ein und achten auf Zinsbindung, Sondertilgung und Nebenkosten.']],
    helpCta: 'Unterstützung anfragen: im Kundenkonto mit einem Klick oder unter tierone@bml-advisory.com · +49 89 20 94 01 00. Die Begleitung bis zur Finanzierung ist ein eigener, gesondert vereinbarter Auftrag und hat mit diesem Report nichts zu tun.',
    mail: (sc, v) => `Ihr Bankfähigkeits-Report ist fertig. Ergebnis: ${sc} von 100 Punkten, „${v}“. Den vollständigen Report mit Kennzahlen, Hebeln und Annahmen finden Sie im Anhang und jederzeit in Ihrem Kundenbereich. Geht die Rechnung nicht auf, helfen wir Ihnen gern weiter: Im Kundenbereich fragen Sie mit einem Klick Unterstützung an.`,
  },
  en: {
    sub: (name, date) => `Prepared for ${name} on ${date}`,
    scoreT: 'Your result', score: 'points out of 100',
    verdict: ['Difficult at present', 'Feasible with adjustments', 'Good starting position'],
    verdictTxt: [
      'Under the banks’ standard calculation the figures do not yet work in their current form. That does not mean financing is impossible. This is exactly where we come in.',
      'The financing is mathematically possible but tight in places. The levers below can improve your position.',
      'Your figures meet the usual bank criteria. What matters now is a complete set of documents and the right offer.'],
    lightT: 'Key figures', light: ['red', 'amber', 'green'],
    rows: {
      haushalt: 'Household budget: surplus after instalment', quote: 'Debt-to-income: instalment vs net income', stress: 'Interest rate rise of 2 percentage points',
      beleihung: 'Loan-to-lending-value', eigenkapital: 'Equity relative to purchase costs and price', alter: 'Age at full repayment', job: 'Employment', schufa: 'Credit bureaus' },
    jobTxt: { fest: 'permanently employed', befristet: 'fixed-term or probation', beamter: 'civil servant', selbst: 'self-employed', rente: 'retired', sonst: 'other' },
    schufaTxt: ['negative entries stated', 'no negative entries'],
    hhT: 'Household budget the bank’s way (per month)',
    hh: { netto: 'Net income', kg: 'Child benefit', sonst: 'Other income', rentOld: 'Rent from existing properties (75% counted)', rentNew: 'Rent from new property (75% counted)', income: 'Total income',
      living: 'Living costs (bank flat rate)', housing: 'Housing and running costs', other: 'Loans, insurance, maintenance, existing property costs', expenses: 'Total expenses', surplus: 'Surplus before new instalment', rate: 'New instalment (interest and repayment)', buffer: 'Remaining after instalment', reserve: 'Recommended reserve' },
    fiT: 'Financing and lending value',
    fi: { price: 'Purchase price', nk: (p) => `Purchase costs (${p}%)`, modern: 'Modernisation', total: 'Total cost', equity: 'Equity', loan: 'Loan required', eqRatio: 'Equity ratio',
      value: 'Market value', lendingValue: 'Lending value (assumption: 85% of market value)', ltvMarket: 'Loan-to-market-value', ltvLending: 'Loan-to-lending-value',
      zins: 'Interest rate (your assumption)', tilg: 'Initial repayment', rate: 'Monthly instalment', rest10: 'Outstanding balance after 10 years', years: 'Term to full repayment', endAge: 'Age at full repayment', rateStress: 'Instalment at 2 points higher interest', bufferStress: 'Then remaining after instalment' },
    yrs: 'years', never: 'not fully repaid',
    capT: 'What is affordable on paper',
    cap: { maxRate: 'Affordable instalment (surplus minus reserve)', maxLoan: 'Affordable loan at the same rate and repayment', maxPrice: 'Affordable purchase price with your equity' },
    levT: 'Your levers',
    lev: {
      price: (x) => `Price: Based on your figures, a purchase price of up to about ${x} is affordable on paper.`,
      equity: (x) => `Equity: Around ${x} more equity brings the loan to 100% of lending value. Below that, terms are usually much better.`,
      tilg: (x) => `Repayment: With 1.5% instead of your repayment rate the instalment falls to about ${x}. The term becomes longer accordingly.`,
      costs: 'Expenses: Paying off running instalments such as leases or consumer loans before applying directly increases your surplus.',
      nk: 'Purchase costs: Banks expect at least the purchase costs to be paid from equity.',
      age: 'Term: If repayment runs past retirement, banks ask for proof that the instalment is affordable on your pension, or for a higher repayment.',
      job: 'Employment: For fixed-term contracts, probation or self-employment, additional evidence helps, e.g. contract, confirmation of permanent employment or annual accounts.',
      schufa: 'Credit bureaus: Most banks decline with negative entries. Check your free self-disclosure and have settled entries removed.',
      noRoom: 'Headroom: With today’s income and expenses there is hardly any room for a new instalment under bank logic. Expenses would first need to fall or income rise, for example with a second earner on the loan.',
      ok: 'Your figures are in the green range. Obtain several offers and pay attention to the fixed-rate period and special repayments.' },
    docsT: 'Documents banks usually require',
    docs: ['ID card', 'Payslips for the last three months and annual tax statement; for the self-employed two to three years of accounts and tax assessments', 'Bank statements for the last three months', 'Proof of equity', 'Exposé, land register extract, cadastral map, floor area calculation, energy certificate', 'For apartments: declaration of division, owners’ meeting minutes, budget', 'Overview of existing loans'],
    assT: 'Assumptions and notes',
    ass: (a) => [
      `Living costs: €${a.living1} for the first adult, €${a.livingAdult} for each additional adult, €${a.livingChild} per child and €${a.car} per car. These are conservative flat rates of the kind banks use. Each bank calculates slightly differently.`,
      `Rental income is counted at ${Math.round(a.rentFactor * 100)}%. Child benefit is set at €${a.childBenefit} per child if you gave no amount.`,
      `If you live in the property, its running costs replace your current rent. Without details we assume €${a.upkeepPerSqm} per m² or 1% of the price per year.`,
      'Purchase costs: German real estate transfer tax of the state, about 2% for notary and land register and, if stated, a 3.57% agent’s fee. For other countries we assume a flat 10% unless you enter a value.',
      `Lending value: ${Math.round(a.lendingDiscount * 100)}% of market value as a simplified assumption. Banks determine it themselves and may differ.`,
      'You entered the interest rate yourself. This report is not an offer and makes no statement about current terms.',
      'This report is an automated arithmetical assessment of your own information. It is not advice, not a credit decision and not loan brokerage. Whether and on what terms financing is granted is decided solely by the bank.'],
    page: 'Page',
    helpT: 'How we can help',
    help: [
      ['Every bank calculates differently. Living-cost rates, how rent is counted, terms and lending values vary considerably. Where one bank declines, another often says yes.', 'We know the criteria of many banks and private capital providers and where cases like yours get financed: with a different structure, a longer term, additional collateral, a second borrower or an interim solution until the figures work.'],
      ['Some figures are tight. That is exactly where it is decided whether a bank says yes and on what terms.', 'We prepare your case the way banks want to see it and approach the lenders where your figures fit best.'],
      ['Your figures are good. Now it is about the best offer and a sound structure.', 'If you wish, we obtain comparable offers and pay attention to the fixed-rate period, special repayments and costs.']],
    helpCta: 'Request support: with one click in your customer account or at tierone@bml-advisory.com · +49 89 20 94 01 00. Support through to financing is a separate assignment agreed on its own and has nothing to do with this report.',
    mail: (sc, v) => `Your Bankability Report is ready. Result: ${sc} out of 100 points, “${v}”. You will find the full report with key figures, levers and assumptions attached and at any time in your customer area. If the figures do not work out, we are happy to help: request support with one click in your customer area.`,
  },
  es: {
    sub: (name, date) => `Elaborado para ${name} el ${date}`,
    scoreT: 'Su resultado', score: 'puntos de 100',
    verdict: ['Difícil por ahora', 'Viable con ajustes', 'Buen punto de partida'],
    verdictTxt: [
      'Según el cálculo estándar de los bancos, las cifras aún no cuadran en su forma actual. Eso no significa que no haya financiación posible. Justo ahí empezamos nosotros.',
      'La financiación es posible en números, pero ajustada en algunos puntos. Las palancas de abajo pueden mejorar su posición.',
      'Sus cifras cumplen los criterios habituales de los bancos. Ahora lo decisivo es una documentación completa y la oferta adecuada.'],
    lightT: 'Indicadores clave', light: ['rojo', 'amarillo', 'verde'],
    rows: {
      haushalt: 'Presupuesto del hogar: excedente tras la cuota', quote: 'Tasa de esfuerzo: cuota sobre ingresos netos', stress: 'Subida de tipos de 2 puntos',
      beleihung: 'Préstamo sobre valor hipotecario', eigenkapital: 'Capital propio frente a gastos y precio', alter: 'Edad al terminar de amortizar', job: 'Empleo', schufa: 'Burós de crédito' },
    jobTxt: { fest: 'asalariado indefinido', befristet: 'temporal o en prueba', beamter: 'funcionario', selbst: 'autónomo', rente: 'jubilado', sonst: 'otro' },
    schufaTxt: ['registros negativos indicados', 'sin registros negativos'],
    hhT: 'Presupuesto del hogar como lo calcula el banco (al mes)',
    hh: { netto: 'Ingresos netos', kg: 'Prestación por hijos', sonst: 'Otros ingresos', rentOld: 'Alquileres existentes (75 % computable)', rentNew: 'Alquiler del nuevo inmueble (75 % computable)', income: 'Ingresos totales',
      living: 'Gastos de vida (estimación bancaria)', housing: 'Vivienda y gastos corrientes', other: 'Préstamos, seguros, pensiones, gastos de inmuebles', expenses: 'Gastos totales', surplus: 'Excedente antes de la nueva cuota', rate: 'Nueva cuota (intereses y amortización)', buffer: 'Queda tras la cuota', reserve: 'Reserva recomendada' },
    fiT: 'Financiación y valor hipotecario',
    fi: { price: 'Precio de compra', nk: (p) => `Gastos de compra (${p} %)`, modern: 'Reforma', total: 'Coste total', equity: 'Capital propio', loan: 'Préstamo necesario', eqRatio: 'Ratio de capital propio',
      value: 'Valor de mercado', lendingValue: 'Valor hipotecario (supuesto: 85 % del valor de mercado)', ltvMarket: 'Préstamo sobre valor de mercado', ltvLending: 'Préstamo sobre valor hipotecario',
      zins: 'Tipo de interés (su supuesto)', tilg: 'Amortización inicial', rate: 'Cuota mensual', rest10: 'Deuda pendiente a 10 años', years: 'Plazo hasta amortizar por completo', endAge: 'Edad al terminar de amortizar', rateStress: 'Cuota con 2 puntos más de interés', bufferStress: 'Queda entonces tras la cuota' },
    yrs: 'años', never: 'sin amortización completa',
    capT: 'Lo que es asumible en números',
    cap: { maxRate: 'Cuota asumible (excedente menos reserva)', maxLoan: 'Préstamo asumible con el mismo interés y amortización', maxPrice: 'Precio asumible con su capital propio' },
    levT: 'Sus palancas',
    lev: {
      price: (x) => `Precio: con sus cifras es asumible en números un precio de hasta unos ${x}.`,
      equity: (x) => `Capital propio: unos ${x} más de capital propio llevan el préstamo al 100 % del valor hipotecario. Por debajo, las condiciones suelen ser mucho mejores.`,
      tilg: (x) => `Amortización: con un 1,5 % en lugar de su amortización, la cuota baja a unos ${x}. El plazo se alarga en consecuencia.`,
      costs: 'Gastos: cancelar antes de la solicitud cuotas corrientes, como leasing o créditos al consumo, aumenta directamente el excedente.',
      nk: 'Gastos de compra: los bancos esperan que al menos los gastos de compra se paguen con capital propio.',
      age: 'Plazo: si la amortización termina después de la jubilación, los bancos piden demostrar que la cuota es asumible con la pensión o una amortización mayor.',
      job: 'Empleo: con contrato temporal, período de prueba o actividad por cuenta propia ayudan justificantes adicionales, como contrato, confirmación de continuidad o cuentas anuales.',
      schufa: 'Burós de crédito: con registros negativos la mayoría de los bancos rechaza. Revise su autoinforme gratuito y solicite eliminar registros ya resueltos.',
      noRoom: 'Margen: con los ingresos y gastos actuales apenas queda espacio para una nueva cuota según la lógica bancaria. Primero deberían bajar los gastos o subir los ingresos, por ejemplo con una segunda persona con ingresos en el préstamo.',
      ok: 'Sus indicadores están en verde. Pida varias ofertas y fíjese en el período de tipo fijo y en las amortizaciones anticipadas.' },
    docsT: 'Documentos que suelen pedir los bancos',
    docs: ['Documento de identidad', 'Nóminas de los tres últimos meses y certificado anual; para autónomos, dos o tres cuentas anuales y declaraciones de la renta', 'Extractos bancarios de los tres últimos meses', 'Justificante del capital propio', 'Dossier, nota registral, plano catastral, cálculo de superficie, certificado energético', 'Para pisos: división horizontal, actas de la comunidad, presupuesto', 'Resumen de préstamos existentes'],
    assT: 'Supuestos y avisos',
    ass: (a) => [
      `Gastos de vida: ${a.living1} € para el primer adulto, ${a.livingAdult} € por cada adulto más, ${a.livingChild} € por hijo y ${a.car} € por coche. Son estimaciones conservadoras como las que usan los bancos. Cada banco calcula de forma algo distinta.`,
      `Los alquileres computan al ${Math.round(a.rentFactor * 100)} %. La prestación por hijos se fija en ${a.childBenefit} € por hijo si no indicó un importe.`,
      `Si vivirá en el inmueble, sus gastos corrientes sustituyen al alquiler actual. Sin datos, calculamos ${a.upkeepPerSqm.toLocaleString('es-ES')} € por m² o el 1 % del precio al año.`,
      'Gastos de compra: impuesto de transmisiones del estado federado alemán, en torno al 2 % de notaría y registro y, si se indica, un 3,57 % de comisión de agencia. Para otros países calculamos un 10 % si no indica otro valor.',
      `Valor hipotecario: ${Math.round(a.lendingDiscount * 100)} % del valor de mercado como supuesto simplificado. Los bancos lo determinan ellos mismos y puede diferir.`,
      'El tipo de interés lo indicó usted. Este informe no es una oferta y no contiene ninguna afirmación sobre condiciones actuales.',
      'Este informe es una valoración aritmética automatizada de sus propios datos. No es asesoramiento, ni una decisión de crédito, ni intermediación de préstamos. Si se concede una financiación y en qué condiciones lo decide exclusivamente el banco.'],
    page: 'Página',
    helpT: 'Cómo le ayudamos',
    help: [
      ['Cada banco calcula de forma distinta. Los gastos de vida estimados, el cómputo de alquileres, los plazos y los valores hipotecarios varían mucho. Donde un banco rechaza, otro a menudo acepta.', 'Conocemos los criterios de muchos bancos e inversores privados y sabemos dónde se financian casos como el suyo: con otra estructura, un plazo más largo, garantías adicionales, una segunda persona en el préstamo o una solución puente hasta que las cifras encajen.'],
      ['Algunos indicadores están ajustados. Justo ahí se decide si un banco acepta y en qué condiciones.', 'Preparamos su caso como los bancos quieren verlo y nos dirigimos a los financiadores donde mejor encajan sus cifras.'],
      ['Sus cifras son buenas. Ahora se trata de la mejor oferta y una estructura sólida.', 'Si lo desea, obtenemos ofertas comparables y cuidamos el período de tipo fijo, las amortizaciones anticipadas y los gastos.']],
    helpCta: 'Solicitar ayuda: con un clic en su área de cliente o en tierone@bml-advisory.com · +49 89 20 94 01 00. El acompañamiento hasta la financiación es un encargo propio, acordado por separado, y no tiene relación con este informe.',
    mail: (sc, v) => `Su informe de bancabilidad está listo. Resultado: ${sc} de 100 puntos, «${v}». Encontrará el informe completo con indicadores, palancas y supuestos en el adjunto y en cualquier momento en su área de cliente. Si las cifras no cuadran, le ayudamos con gusto: solicite apoyo con un clic en su área de cliente.`,
  },
};
export const reportTexts = (lang) => T[lang] || T.de;

// ---------- Formatierung ----------
const loc = (lang) => (lang === 'en' ? 'en-GB' : lang === 'es' ? 'es-ES' : 'de-DE');
export const eur = (v, lang) => new Intl.NumberFormat(loc(lang), { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(Math.round(v || 0));
export const pct = (v, lang, d = 0) => new Intl.NumberFormat(loc(lang), { style: 'percent', maximumFractionDigits: d, minimumFractionDigits: d }).format(v || 0);
const dec = (v, lang, d = 1) => new Intl.NumberFormat(loc(lang), { maximumFractionDigits: d, minimumFractionDigits: d }).format(v || 0);

export function levers(r, d, lang) {
  const x = reportTexts(lang).lev; const out = [];
  if (r.lights.schufa === 0) out.push(x.schufa);
  if (r.lights.haushalt < 2 || r.lights.quote < 2) out.push(r.maxRate <= 0 || r.maxPrice < 0.25 * r.price ? x.noRoom : x.price(eur(Math.floor(r.maxPrice / 5000) * 5000, lang)));
  if (r.lights.beleihung < 2 && r.eqForLtv100 > 0) out.push(x.equity(eur(Math.ceil(r.eqForLtv100 / 1000) * 1000, lang)));
  if ((r.lights.haushalt < 2 || r.lights.quote < 2) && r.tilg > 0.015) out.push(x.tilg(eur(r.rate15, lang)));
  if (r.lights.haushalt < 2 && num(d.raten) > 0) out.push(x.costs);
  if (r.lights.eigenkapital === 0) out.push(x.nk);
  if (r.lights.alter < 2) out.push(x.age);
  if (r.lights.job < 2) out.push(x.job);
  if (!out.length) out.push(x.ok);
  return out;
}

// ---------- PDF ----------
const BLACK = rgb(0.05, 0.05, 0.047), BEIGE = rgb(0.714, 0.686, 0.639), LIGHT = rgb(0.925, 0.914, 0.89), TEXT = rgb(0.16, 0.16, 0.157), MUTED = rgb(0.37, 0.36, 0.33);
const LC = [rgb(0.70, 0.22, 0.20), rgb(0.85, 0.62, 0.15), rgb(0.27, 0.55, 0.33)];
const clean = (s) => String(s).replace(/ | /g, ' ').replace(/[^\x20-\x7E -ÿ€–—„“”‚‘’…•]/g, '?');
function wrap(text, font, size, width) {
  const out = [];
  for (const para of clean(text).split(/\n/)) {
    let line = '';
    for (const w of para.split(/\s+/)) { const t = line ? line + ' ' + w : w; if (font.widthOfTextAtSize(t, size) > width && line) { out.push(line); line = w; } else line = t; }
    out.push(line);
  }
  return out;
}

export async function buildReportPdf(lang, d, r, meta = {}) {
  const x = reportTexts(lang);
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Tier One International – ${L(TITLE, lang)}`);
  pdf.setAuthor('BML Advisory GmbH · Tier One International');
  const reg = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold), serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const W = 595.28, H = 841.89, M = 48, CW = W - 2 * M;
  let page, y, pageNo = 0;
  const footer = () => {
    page.drawText(clean('BML Advisory GmbH · Tier One International · Gewerbestr. 13 · 82064 Straßlach-Dingharting · HRB 301649 · USt-IdNr. DE454126369'), { x: M, y: 26, size: 7, font: reg, color: MUTED });
    const p = `${x.page} ${pageNo}`; page.drawText(p, { x: W - M - reg.widthOfTextAtSize(p, 7), y: 26, size: 7, font: reg, color: MUTED });
  };
  const newPage = () => {
    if (page) footer();
    page = pdf.addPage([W, H]); pageNo++;
    page.drawRectangle({ x: 0, y: H - 64, width: W, height: 64, color: BLACK });
    page.drawText('Tier One International', { x: M, y: H - 40, size: 18, font: serif, color: LIGHT });
    const tt = clean(L(TITLE, lang)); page.drawText(tt, { x: W - M - reg.widthOfTextAtSize(tt, 10), y: H - 38, size: 10, font: reg, color: BEIGE });
    y = H - 96;
  };
  const need = (h) => { if (y - h < 50) newPage(); };
  const text = (s, { size = 10, font = reg, color = TEXT, gap = 4, width = CW, x0 = M } = {}) => { for (const l of wrap(s, font, size, width)) { need(size + 3); page.drawText(l, { x: x0, y, size, font, color }); y -= size + 3; } y -= gap; };
  const h2 = (s) => { need(48); y -= 6; page.drawRectangle({ x: M, y: y - 6, width: CW, height: 22, color: LIGHT }); page.drawText(clean(s), { x: M + 8, y, size: 11, font: bold, color: TEXT }); y -= 30; };
  const row = (label, value, { strong = false, light = null } = {}) => {
    const lw = CW - 150; const ll = wrap(label, strong ? bold : reg, 9.5, lw);
    need(ll.length * 13 + 4);
    let yy = y;
    if (light != null) { page.drawCircle({ x: M + 5, y: y + 3, size: 4.5, color: LC[light] }); }
    for (const l of ll) { page.drawText(l, { x: M + (light != null ? 16 : 0), y: yy, size: 9.5, font: strong ? bold : reg, color: TEXT }); yy -= 13; }
    const v = clean(value); page.drawText(v, { x: W - M - (strong ? bold : reg).widthOfTextAtSize(v, 9.5), y, size: 9.5, font: strong ? bold : reg, color: TEXT });
    y = yy - 3; page.drawLine({ start: { x: M, y: y + 6 }, end: { x: W - M, y: y + 6 }, thickness: 0.3, color: LIGHT });
  };

  newPage();
  page.drawText(clean(L(TITLE, lang)), { x: M, y, size: 24, font: serif, color: TEXT }); y -= 20;
  text(x.sub(d.name, meta.date || ''), { size: 9, color: MUTED, gap: 14 });

  // Ergebnis
  need(110);
  page.drawRectangle({ x: M, y: y - 84, width: CW, height: 96, color: LIGHT });
  page.drawText(String(r.score), { x: M + 20, y: y - 52, size: 52, font: serif, color: TEXT });
  page.drawText(clean(x.score), { x: M + 22, y: y - 72, size: 8.5, font: reg, color: MUTED });
  page.drawCircle({ x: M + 150, y: y - 18, size: 6, color: LC[r.verdict] });
  page.drawText(clean(x.verdict[r.verdict]), { x: M + 164, y: y - 22, size: 14, font: bold, color: TEXT });
  let yy = y - 42; for (const l of wrap(x.verdictTxt[r.verdict], reg, 9.5, CW - 180)) { page.drawText(l, { x: M + 150, y: yy, size: 9.5, font: reg, color: TEXT }); yy -= 13; }
  y -= 110;

  h2(x.lightT);
  const lv = (k) => r.lights[k];
  row(x.rows.haushalt, eur(r.buffer, lang), { light: lv('haushalt') });
  row(x.rows.quote, pct(r.burden, lang, 1), { light: lv('quote') });
  row(x.rows.stress, eur(r.bufferStress, lang), { light: lv('stress') });
  row(x.rows.beleihung, r.loan ? pct(r.ltvLending, lang) : '–', { light: lv('beleihung') });
  row(x.rows.eigenkapital, eur(r.equity, lang), { light: lv('eigenkapital') });
  row(x.rows.alter, Number.isFinite(r.years) ? `${Math.round(r.endAge)} ${x.yrs}` : x.never, { light: lv('alter') });
  row(x.rows.job, x.jobTxt[d.beschaeftigung] || '–', { light: lv('job') });
  row(x.rows.schufa, x.schufaTxt[d.schufa === 'ja' ? 0 : 1], { light: lv('schufa') });

  h2(x.levT);
  for (const l of levers(r, d, lang)) text('• ' + l, { size: 9.5, gap: 4 });

  h2(x.helpT);
  for (const l of x.help[r.verdict]) text(l, { size: 9.5, gap: 4 });
  text(x.helpCta, { size: 9.5, font: bold, gap: 6 });

  h2(x.hhT);
  const h = x.hh;
  row(h.netto, eur(r.netto, lang));
  if (r.kg) row(h.kg, eur(r.kg, lang));
  if (r.sonst) row(h.sonst, eur(r.sonst, lang));
  if (r.rentOld) row(h.rentOld, eur(r.rentOld, lang));
  if (r.rentNew) row(h.rentNew, eur(r.rentNew, lang));
  row(h.income, eur(r.income, lang), { strong: true });
  row(h.living, '– ' + eur(r.living, lang));
  row(h.housing, '– ' + eur(r.housing, lang));
  if (r.other) row(h.other, '– ' + eur(r.other, lang));
  row(h.expenses, '– ' + eur(r.expenses, lang), { strong: true });
  row(h.surplus, eur(r.surplus, lang), { strong: true });
  row(h.rate, '– ' + eur(r.rate, lang));
  row(h.buffer, eur(r.buffer, lang), { strong: true, light: lv('haushalt') });
  row(h.reserve, eur(r.reserve, lang));

  h2(x.fiT);
  const f = x.fi;
  row(f.price, eur(r.price, lang));
  row(f.nk(dec(r.nkPct, lang, 2)), eur(r.nk, lang));
  if (r.modern) row(f.modern, eur(r.modern, lang));
  row(f.total, eur(r.total, lang), { strong: true });
  row(f.equity, '– ' + eur(r.equity, lang));
  row(f.loan, eur(r.loan, lang), { strong: true });
  row(f.eqRatio, pct(r.eqRatio, lang, 1));
  row(f.value, eur(r.value, lang));
  row(f.lendingValue, eur(r.lendingValue, lang));
  row(f.ltvMarket, pct(r.ltvMarket, lang));
  row(f.ltvLending, pct(r.ltvLending, lang), { light: lv('beleihung') });
  row(f.zins, pct(r.zins, lang, 2));
  row(f.tilg, pct(r.tilg, lang, 2));
  row(f.rate, eur(r.rate, lang), { strong: true });
  row(f.rest10, eur(r.rest10, lang));
  row(f.years, Number.isFinite(r.years) ? `${dec(r.years, lang, 1)} ${x.yrs}` : x.never);
  row(f.endAge, Number.isFinite(r.years) ? `${Math.round(r.endAge)} ${x.yrs}` : x.never, { light: lv('alter') });
  row(f.rateStress, eur(r.rateStress, lang));
  row(f.bufferStress, eur(r.bufferStress, lang), { light: lv('stress') });

  h2(x.capT);
  row(x.cap.maxRate, eur(r.maxRate, lang));
  row(x.cap.maxLoan, eur(Math.floor(r.maxLoan / 1000) * 1000, lang));
  row(x.cap.maxPrice, eur(Math.floor(r.maxPrice / 1000) * 1000, lang), { strong: true });

  h2(x.docsT);
  for (const l of x.docs) text('• ' + l, { size: 9.5, gap: 2 });

  h2(x.assT);
  for (const l of x.ass(ASSUME)) text(l, { size: 8.5, color: MUTED, gap: 5 });
  footer();
  return pdf.save();
}
