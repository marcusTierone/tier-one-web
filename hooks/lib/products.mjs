// Produktarten Tier One International (BML Advisory GmbH)
// Schlüssel = metadata.key des Stripe-Zahlungslinks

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
  gespraech_team: {
    de: 'Unser Team meldet sich innerhalb eines Werktags bei Ihnen und stimmt den Termin ab.',
    en: 'Our team will contact you within one business day to schedule the call.',
    es: 'Nuestro equipo se pondrá en contacto con usted en un día hábil para fijar la cita.',
  },
  gespraech_ml: {
    de: 'Marcus Lindner meldet sich persönlich innerhalb von zwei Werktagen, um den Termin abzustimmen.',
    en: 'Marcus Lindner will contact you personally within two business days to schedule the call.',
    es: 'Marcus Lindner se pondrá en contacto con usted personalmente en dos días hábiles para fijar la cita.',
  },
  wertindikation: {
    de: 'Bitte laden Sie in Ihrem persönlichen Bereich die Objektunterlagen hoch. Die Wertindikation erhalten Sie, sobald die Unterlagen vollständig vorliegen.',
    en: 'Please upload the property documents in your personal area. You will receive the value indication once the documents are complete.',
    es: 'Suba la documentación del inmueble en su área personal. Recibirá la indicación de valor en cuanto la documentación esté completa.',
  },
  report_privat: {
    de: 'In Ihrem persönlichen Bereich finden Sie die nächsten Schritte für Ihren Report.',
    en: 'Your personal area shows the next steps for your report.',
    es: 'En su área personal encontrará los próximos pasos para su informe.',
  },
  _default: {
    de: 'Wir melden uns innerhalb eines Werktags mit dem nächsten Schritt.',
    en: 'We will get back to you within one business day with the next step.',
    es: 'Nos pondremos en contacto con usted en un día hábil con el siguiente paso.',
  },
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
export function productName(key) {
  if (!key) return 'Tier One';
  const k = String(key).toLowerCase();
  if (NAMES[k]) return `Tier One – ${NAMES[k]}`;
  let m = k.match(/^mod_?(\d+)/); if (m) return `Tier One – Modul ${m[1]}`;
  m = k.match(/^stufe_?(\d+)/); if (m) return `Tier One – Stufe ${m[1]}`;
  return `Tier One – ${key}`;
}

// Unterlagenliste für die Kaufmail (gleiche Kategorien wie im Datenraum)
export const DOC_LIST = {
  de: ['Unternehmen: Handelsregisterauszug, Gesellschaftsvertrag, Organigramm', 'Finanzen: Jahresabschlüsse der letzten zwei Jahre, aktuelle BWA, Kontoauszüge, Darlehensübersicht', 'Bonität: Bescheinigungen von Finanzamt und Sozialversicherung', 'Objekt: Grundbuchauszug, Flurkarte, Exposé, Mieterliste mit Laufzeiten, Energieausweis, Gebäudeversicherung, Kaufvertrag, Gutachten'],
  en: ['Company: register extract, articles of association, organisation chart', 'Financials: annual accounts for the last two years, current management accounts, bank statements, loan overview', 'Credit: certificates from tax office and social security', 'Property: land register extract, cadastral map, exposé, rent roll with terms, energy certificate, building insurance, purchase contract, valuation'],
  es: ['Empresa: nota del registro mercantil, estatutos, organigrama', 'Finanzas: cuentas anuales de los dos últimos años, balance provisional actual, extractos bancarios, resumen de préstamos', 'Solvencia: certificados de Hacienda y de la Seguridad Social', 'Inmueble: nota simple, plano catastral, dossier, lista de inquilinos con plazos, certificado energético, seguro, contrato de compra, tasación'],
};
