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

// Ablauf der Checks (aus dem Skill tier-one-kauf-automation)
export const intakeFlow = {
  check: {
    de: ['Selbstauskunft ausfüllen', 'Unterlagen hochladen', 'Ergebnis 5 Werktage nach vollständigen Unterlagen', '20-Minuten-Ergebnisgespräch'],
    en: ['Complete the self-disclosure', 'Upload your documents', 'Result 5 business days after complete documents', '20-minute results call'],
    es: ['Rellenar la autodeclaración', 'Subir la documentación', 'Resultado 5 días hábiles tras la documentación completa', 'Llamada de resultados de 20 minutos'],
  },
  digital_check: {
    de: ['Selbstauskunft ausfüllen', 'Unterlagen hochladen', 'Einschätzung 48 Stunden nach vollständigen Angaben'],
    en: ['Complete the self-disclosure', 'Upload your documents', 'Assessment 48 hours after complete information'],
    es: ['Rellenar la autodeclaración', 'Subir la documentación', 'Valoración 48 horas tras la información completa'],
  },
};
intakeFlow.dossier = intakeFlow.check;
intakeFlow.dossier_komplex = intakeFlow.check;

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
