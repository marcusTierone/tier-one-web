// Produktarten Tier One International (BML Advisory GmbH)
// Schlüssel = metadata.key des Stripe-Zahlungslinks
import LOCAL_NAMES from './names.mjs';

const INTAKE = new Set(['check', 'digital_check', 'dossier', 'dossier_komplex']);
const SUB = new Set(['circle_member', 'circle_founding', 'mandate', 'access_monthly', 'access_yearly']);

export function productType(key) {
  if (!key) return null;
  const k = String(key).toLowerCase();
  if (/^(mod|prolog|stufe|komplett)/.test(k)) return 'lib';
  if (INTAKE.has(k)) return 'intake';
  if (SUB.has(k)) return 'sub';
  return 'svc';
}

// Nächster Schritt je Dienstleistung (DE/EN/ES)
export const serviceNext = {
  // Wortgleich mit den Kundenseiten /kunden/d/<slug>.html
  gespraech_team: {
    de: 'Ihr Gespräch ist gebucht: 60 Minuten zu Ihrem Vorhaben, live per Video oder vor Ort, ohne Aufzeichnung. Den Link zur Terminbuchung erhalten Sie per E-Mail. Senden Sie uns vorab die wichtigsten Eckdaten Ihres Vorhabens, damit wir die Zeit gut nutzen.',
    en: 'Your call is booked: 60 minutes on your project, live by video or in person, not recorded. You will receive the booking link by e-mail. Please send us the key facts of your project in advance so we can make good use of the time.',
    es: 'Su reunión está reservada: 60 minutos sobre su proyecto, en vídeo o en persona, sin grabación. Recibirá el enlace para reservar la cita por correo electrónico. Envíenos antes los datos clave de su proyecto para aprovechar bien el tiempo.',
  },
  wertindikation: {
    de: 'Wir beauftragen einen HypZert-zertifizierten Gutachter. Der Gutachter oder unser Team meldet sich innerhalb von zwei Werktagen für Objektunterlagen und Termin. Die Wertindikation erhalten Sie anschließend schriftlich. Sie ist kein Verkehrswertgutachten; ob ein Kapitalgeber sie anerkennt, entscheidet der Kapitalgeber.',
    en: 'We will commission a HypZert-certified valuer. The valuer or our team will contact you within two business days for property documents and an appointment. You will then receive the value indication in writing. It is not a market value appraisal; whether a capital provider accepts it is up to the capital provider.',
    es: 'Encargamos a un tasador certificado HypZert. El tasador o nuestro equipo se pondrá en contacto con usted en dos días hábiles para la documentación del inmueble y la cita. Después recibirá la indicación de valor por escrito. No es una tasación de valor de mercado; si un inversor la acepta, lo decide el inversor.',
  },
  report_privat: {
    de: 'Den Fragebogen füllen Sie in Ihrem Kundenkonto aus, über den Button unten. Sie melden sich mit der E-Mail-Adresse Ihres Kaufs an; das Ausfüllen dauert etwa 10 Minuten. Direkt nach dem Absenden erstellt das System Ihren Report als PDF und sendet ihn Ihnen zusätzlich per E-Mail. Der Report ist keine Beratung, keine Kreditentscheidung und keine Darlehensvermittlung.',
    en: 'Complete the questionnaire in your customer account using the button below. Sign in with the e-mail address you used to buy; it takes about 10 minutes. Right after you submit, the system creates your report as a PDF and also sends it to you by e-mail. The report is not advice, not a credit decision and not loan brokerage.',
    es: 'Rellene el cuestionario en su cuenta de cliente con el botón de abajo. Acceda con el correo de su compra; se tarda unos 10 minutos. Nada más enviarlo, el sistema genera su informe en PDF y se lo envía también por correo. El informe no es asesoramiento, ni una decisión de crédito, ni intermediación de préstamos.',
  },
  _default: {
    de: 'Wir melden uns innerhalb eines Werktags mit dem nächsten Schritt.',
    en: 'We will get back to you within one business day with the next step.',
    es: 'Nos pondremos en contacto con usted en un día hábil con el siguiente paso.',
  },
};
serviceNext.gespraech_ml = {
  de: serviceNext.gespraech_team.de, en: serviceNext.gespraech_team.en, es: serviceNext.gespraech_team.es,
};

// Interne Aufgabe je Dienstleistung (für die Kopie an tierone@)
export const teamTodo = {
  gespraech_team: 'Terminbuchungslink an den Kunden senden', gespraech_ml: 'Terminbuchungslink an den Kunden senden (Marcus)',
  wertindikation: 'Gutachter beauftragen, Kunde innerhalb von 2 Werktagen kontaktieren',
  report_privat: 'Keine Aufgabe: Kunde erstellt den Report selbst im Kundenkonto, Report kommt automatisch als Kopie',
  circle_member: 'Aufnahme bestätigen oder ablehnen (bei Ablehnung voll erstatten)', circle_founding: 'Aufnahme bestätigen oder ablehnen',
  mandate: 'Mandatsvereinbarung und ersten Strategietermin senden', access_monthly: 'Zugang einrichten', access_yearly: 'Zugang einrichten',
};

// Ablauf je Produkt – wortgleich mit den Kundenseiten /kunden/d/<slug>.html und der Stripe-Bestätigung
const DOCS = {
  de: 'Füllen Sie in Ihrem Kundenbereich die Selbstauskunft aus (ca. 10 Minuten) und laden Sie Ihre Unterlagen in Ihren persönlichen Datenraum hoch. Die Liste der benötigten Unterlagen finden Sie unten und im Kundenbereich.',
  en: 'Complete the self-disclosure in your customer area (about 10 minutes) and upload your documents to your personal data room. The list of required documents is below and in your customer area.',
  es: 'Rellene la autodeclaración en su área de cliente (unos 10 minutos) y suba su documentación a su sala de datos personal. La lista de documentos necesarios figura abajo y en su área de cliente.',
};
const DOSSIER = {
  de: [DOCS.de, 'Ihr Dossier erhalten Sie innerhalb von 10 Werktagen nach vollständigen Unterlagen: One-Pager, Memorandum, Besicherungsrechnung, Mittelverwendung und Datenraum.', 'Kapitalgeber sprechen wir nur mit Ihrer Zustimmung an.'],
  en: [DOCS.en, 'You will receive your dossier within 10 business days of receiving all documents: one-pager, memorandum, collateral calculation, use of funds and data room.', 'We only approach capital providers with your consent.'],
  es: [DOCS.es, 'Recibirá su dosier en un plazo de 10 días hábiles tras recibir la documentación completa: one-pager, memorándum, cálculo de garantías, uso de fondos y sala de datos.', 'Solo contactamos con inversores con su consentimiento.'],
};
export const intakeFlow = {
  check: {
    de: [DOCS.de, 'Ihr Ergebnis erhalten Sie innerhalb von 5 Werktagen nach vollständigen Unterlagen.', 'Im Check ist ein Ergebnisgespräch von 20 Minuten mit dem BML-Team enthalten. Den Link zur Terminbuchung erhalten Sie per E-Mail.'],
    en: [DOCS.en, 'You will receive your result within 5 business days of receiving all documents.', 'The Check includes a 20-minute results call with the BML team. You will receive the booking link by e-mail.'],
    es: [DOCS.es, 'Recibirá el resultado en un plazo de 5 días hábiles tras recibir la documentación completa.', 'El análisis incluye una llamada de resultados de 20 minutos con el equipo de BML. Recibirá el enlace para reservar la cita por correo electrónico.'],
  },
  digital_check: {
    de: [DOCS.de, 'Ihre Einschätzung erhalten Sie innerhalb von 48 Stunden nach vollständigen Angaben.'],
    en: [DOCS.en, 'You will receive your assessment within 48 hours of receiving complete information.'],
    es: [DOCS.es, 'Recibirá su valoración en un plazo de 48 horas tras recibir la información completa.'],
  },
  dossier: DOSSIER,
  dossier_komplex: DOSSIER,
};
// Zusatzsatz unter dem Ablauf
export const intakeNote = {
  digital_check: {
    de: 'Wir prüfen das Vorhaben. Eine Finanzierungszusage kann niemand vorab geben.',
    en: 'We review the project. Nobody can give a financing commitment in advance.',
    es: 'Revisamos el proyecto. Nadie puede dar un compromiso de financiación por adelantado.',
  },
};

// Lieferlink aus Rechnungs-Memo lesen
export function deliveryLink(text) {
  if (!text) return null;
  const m = String(text).match(/https:\/\/tierone\.bml-advisory\.com\/kunden\/#[\w-]+/);
  return m ? m[0] : null;
}

// Sprache: Suffix client_reference_id → Checkout-Sprache → Land
export function pickLang(session) {
  const ref = session.client_reference_id || '';
  const s = ref.match(/_(de|en|es)$/i);
  if (s) return s[1].toLowerCase();
  const loc = (session.locale || '').slice(0, 2).toLowerCase();
  if (['de', 'en', 'es'].includes(loc)) return loc;
  const c = session.customer_details?.address?.country;
  if (['DE', 'AT', 'CH', 'LI'].includes(c)) return 'de';
  if (['ES', 'MX', 'AR', 'CO', 'CL', 'PE'].includes(c)) return 'es';
  if (c) return 'en';
  return 'de';
}

// Lesbarer Produktname, falls Stripe keine Positionen liefert
const NAMES = {
  check: 'Finanzierungs-Check', digital_check: 'Digital-Check', dossier: 'Finanzierungsdossier', dossier_komplex: 'Finanzierungsdossier komplex',
  circle_member: 'Tier One Circle', circle_founding: 'Tier One Circle (Founding)', mandate: 'Tier One Mandate',
  access_monthly: 'Tier One Access (monatlich)', access_yearly: 'Tier One Access (jährlich)',
  gespraech_team: 'Gespräch mit dem Team', gespraech_ml: 'Gespräch mit Marcus Lindner', wertindikation: 'Wertindikation',
  report_privat: 'Report Privat', prolog: 'Prolog', komplett: 'Komplettpaket',
};
export function productName(key, lang = 'de') {
  if (!key) return 'Tier One';
  const k = String(key).toLowerCase();
  const loc = LOCAL_NAMES[k.replace(/[^a-z0-9]/g, '')];
  if (loc) return loc[lang] || loc.de;
  if (NAMES[k]) return NAMES[k].startsWith('Tier One') ? NAMES[k] : `Tier One – ${NAMES[k]}`;
  let m = k.match(/^mod_?(\d+)/); if (m) return `${{ de: 'Modul', en: 'Module', es: 'Módulo' }[lang] || 'Modul'} ${m[1].padStart(2, '0')}`;
  m = k.match(/^stufe_?(\d+)/); if (m) return `${{ de: 'Stufenpaket', en: 'Stage package', es: 'Paquete de etapa' }[lang] || 'Stufenpaket'} ${m[1]}`;
  return `Tier One – ${key}`;
}

// Unterlagenliste für die Kaufmail (gleiche Kategorien wie im Datenraum)
export const DOC_LIST = {
  de: ['Unternehmen: Handelsregisterauszug, Gesellschaftsvertrag, Organigramm', 'Finanzen: Jahresabschlüsse der letzten zwei Jahre, aktuelle BWA, Kontoauszüge, Darlehensübersicht', 'Bonität: Bescheinigungen von Finanzamt und Sozialversicherung', 'Objekt: Grundbuchauszug, Flurkarte, Exposé, Mieterliste mit Laufzeiten, Energieausweis, Gebäudeversicherung, Kaufvertrag, Gutachten'],
  en: ['Company: register extract, articles of association, organisation chart', 'Financials: annual accounts for the last two years, current management accounts, bank statements, loan overview', 'Credit: certificates from tax office and social security', 'Property: land register extract, cadastral map, exposé, rent roll with terms, energy certificate, building insurance, purchase contract, valuation'],
  es: ['Empresa: nota del registro mercantil, estatutos, organigrama', 'Finanzas: cuentas anuales de los dos últimos años, balance provisional actual, extractos bancarios, resumen de préstamos', 'Solvencia: certificados de Hacienda y de la Seguridad Social', 'Inmueble: nota simple, plano catastral, dossier, lista de inquilinos con plazos, certificado energético, seguro, contrato de compra, tasación'],
};
