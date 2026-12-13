export type ErrorPageOptions = {
  status?: number | "offline";
  english?: boolean;
  signInHref?: "/cont" | "/auth";
};

// Fixed public copy. Exception messages, request URLs and customer data never enter this catalogue.
const messages: Record<number | "offline", [string, string, string, string]> = {
  400: [
    "Linkul nu s-a deschis corect.",
    "Verifică adresa paginii sau alege o cutiuță din colecția noastră.",
    "This link could not be opened.",
    "Check the page address or discover a music box in our collection.",
  ],
  401: [
    "Povestea ta începe cu o conectare.",
    "Conectează-te pentru a ajunge în siguranță la contul tău.",
    "Your story starts with signing in.",
    "Sign in to reach your account securely.",
  ],
  403: [
    "Această ușă rămâne închisă.",
    "Pagina nu este disponibilă pentru acest acces. Poți continua în magazin sau ne poți scrie pentru ajutor.",
    "This door stays closed.",
    "This page is not available with your current access. Continue to the shop or contact us for help.",
  ],
  404: [
    "Povestea continuă pe altă pagină.",
    "Pagina căutată nu se mai află aici. Cutiuțele și melodiile lor te așteaptă în colecție.",
    "The story continues on another page.",
    "This page is not here. Our music boxes and their melodies are waiting in the collection.",
  ],
  405: [
    "Acest pas nu este disponibil aici.",
    "Deschide din nou pagina din magazin pentru a continua.",
    "This action is not available here.",
    "Open the page again from the shop to continue.",
  ],
  408: [
    "Am așteptat puțin prea mult.",
    "Conexiunea a durat mai mult decât ne așteptam. Încearcă din nou când semnalul este stabil.",
    "That took a little too long.",
    "The connection took longer than expected. Try again when your signal is stable.",
  ],
  410: [
    "Acest capitol s-a încheiat.",
    "Pagina a fost retrasă. Descoperă cutiuțele care își caută acum o nouă poveste.",
    "This chapter has closed.",
    "This page has been retired. Discover the music boxes waiting for a new story.",
  ],
  413: [
    "Fișierul are nevoie de mai puțin spațiu.",
    "Revino la formular și alege un fișier mai mic, în limitele indicate acolo.",
    "This file needs to be smaller.",
    "Return to the form and choose a smaller file within the limits shown there.",
  ],
  415: [
    "Fișierul nu poate fi deschis aici.",
    "Alege unul dintre formatele acceptate în formular și încearcă din nou.",
    "This file format is not supported here.",
    "Choose one of the formats accepted by the form and try again.",
  ],
  421: [
    "Ai ajuns la o altă intrare.",
    "Continuă pe adresa oficială a magazinului, unde fiecare cutiuță își are locul.",
    "You have reached a different entrance.",
    "Continue to the official shop, where every music box has its place.",
  ],
  422: [
    "Mai este un detaliu de verificat.",
    "Revino la formular și verifică informațiile marcate înainte de a continua.",
    "One detail needs another look.",
    "Return to the form and check the highlighted information before continuing.",
  ],
  429: [
    "Un mic răgaz, apoi continuăm.",
    "Au venit multe solicitări într-un timp scurt. Așteaptă puțin înainte să încerci din nou.",
    "A short pause, then we continue.",
    "Several requests arrived in a short time. Please wait a moment before trying again.",
  ],
  500: [
    "O mică pauză în atelier.",
    "Pagina nu s-a încărcat de această dată. Încearcă din nou sau scrie-ne dacă problema continuă.",
    "A short pause in the workshop.",
    "The page could not load this time. Try again, or contact us if the problem continues.",
  ],
  501: [
    "Acest pas nu este disponibil momentan.",
    "Continuă din magazin sau scrie-ne pentru ajutor.",
    "This step is not available at the moment.",
    "Continue from the shop or contact us for help.",
  ],
  502: [
    "O clipă între două melodii.",
    "Legătura cu magazinul a fost întreruptă temporar. Încearcă din nou în câteva momente.",
    "A moment between two melodies.",
    "The connection to the shop was briefly interrupted. Please try again in a few moments.",
  ],
  503: [
    "Atelierul ia un scurt răgaz.",
    "Magazinul nu este disponibil momentan. Revino în câteva clipe sau scrie-ne pentru ajutor.",
    "The workshop is taking a short pause.",
    "The shop is temporarily unavailable. Come back in a moment or contact us for help.",
  ],
  504: [
    "Melodia se lasă puțin așteptată.",
    "Pagina a răspuns prea târziu. Verifică legătura la internet și încearcă din nou.",
    "This melody is taking a little longer.",
    "The page took too long to respond. Check your internet connection and try again.",
  ],
  offline: [
    "Povestea te așteaptă și fără semnal.",
    "Conexiunea cu magazinul nu este disponibilă. Verifică internetul și reîncearcă. Dacă tocmai ai plasat o comandă, verifică e-mailul de confirmare înainte să o trimiți din nou.",
    "Your story will wait for your signal.",
    "The shop cannot be reached. Check your connection and try again. If you have just placed an order, check your confirmation email before submitting it again.",
  ],
};

export const errorPageStyles = `
.cm-error{box-sizing:border-box;min-height:100svh;display:grid;place-items:center;isolation:isolate;position:relative;overflow:hidden;padding:32px 20px;background:#17130f;color:#f8efdf;font:16px/1.65 system-ui,-apple-system,sans-serif;text-align:center;color-scheme:dark}
.cm-error::before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(ellipse at 18% 15%,#99704340,transparent 52%),radial-gradient(ellipse at 90% 85%,#a4783a26,transparent 50%),repeating-linear-gradient(105deg,transparent 0 90px,#c5a36705 91px 92px)}
.cm-error__card{width:100%;max-width:640px;margin:auto;padding:clamp(24px,5vw,56px);box-sizing:border-box;border:1px solid #d5b67b40;border-radius:28px;background:linear-gradient(145deg,#32291dba,#191611ee);box-shadow:0 24px 80px #0005}
.cm-error__brand{color:#ebd1a2;text-decoration:none;font:600 16px/1.4 Georgia,serif;letter-spacing:.08em;display:inline-flex;align-items:center;gap:12px}.cm-error__brand svg{width:46px;height:46px;flex-shrink:0}
.cm-error__code{margin:28px 0 12px;color:#d4b87f;font-size:12px;letter-spacing:.2em;text-transform:uppercase}.cm-error h1{font:400 clamp(29px,5vw,44px)/1.16 Georgia,serif;letter-spacing:-.02em;margin:0 0 20px;text-wrap:balance}.cm-error__copy{color:#ded3c1;margin:0 auto 28px;max-width:46ch;text-wrap:pretty}
.cm-error__actions{display:flex;justify-content:center;flex-wrap:wrap;gap:12px}.cm-error__button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 20px;box-sizing:border-box;border:1px solid #d1b27870;border-radius:999px;color:#f8efdf;text-decoration:none;font-weight:600;font-size:14px;transition:background .18s ease,transform .18s ease}.cm-error__button--primary{background:#e8c996;color:#241c12;border-color:#e8c996}.cm-error__button:hover{background:#594630;transform:translateY(-1px)}.cm-error__button--primary:hover{background:#f5dbb1;color:#241c12}
.cm-error a:focus-visible{outline:3px solid #f4d396;outline-offset:5px}.cm-error__help{color:#c6baa5;margin:26px 0 0;font-size:13px}.cm-error__help a{color:#ead4ae;text-underline-offset:4px;overflow-wrap:anywhere}.cm-error__signature{font:italic 16px Georgia,serif;color:#c6ac80;margin:30px 0 0}
@media(max-width:360px){.cm-error{padding:20px 12px}.cm-error__card{padding:28px 18px}.cm-error__actions{flex-direction:column}.cm-error__button{width:100%}}@media(prefers-reduced-motion:reduce){.cm-error__button{transition:none}.cm-error__button:hover{transform:none}}`;

export function errorPageContent({ status = 500, english = false }: ErrorPageOptions = {}) {
  const normalized =
    status === "offline"
      ? status
      : Number.isInteger(status) && status >= 400 && status <= 599
        ? status
        : 500;
  const key = Object.hasOwn(messages, normalized)
    ? normalized
    : Number(normalized) >= 500
      ? 503
      : 400;
  const copy = messages[key];
  return {
    status: normalized,
    english,
    title: copy[english ? 2 : 0],
    description: copy[english ? 3 : 1],
    home: english ? "/en" : "/",
    catalog: english ? "/en/music-boxes" : "/produse",
    retry:
      normalized === "offline" ||
      normalized === 408 ||
      normalized === 429 ||
      Number(normalized) >= 500,
  };
}

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!,
  );
}

export function errorPageMarkup(options: ErrorPageOptions = {}) {
  const c = errorPageContent(options),
    en = c.english,
    login = c.status === 401;
  const primaryHref = login
    ? options.signInHref === "/auth"
      ? "/auth"
      : "/cont"
    : c.retry
      ? ""
      : c.catalog;
  const primary = login
    ? en
      ? "Sign in"
      : "Conectează-te"
    : c.retry
      ? en
        ? "Try again"
        : "Reîncearcă"
      : en
        ? "Discover the music boxes"
        : "Descoperă cutiuțele";
  return `<main class="cm-error"><section class="cm-error__card" aria-labelledby="cm-error-title">
<a class="cm-error__brand" href="${c.home}"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m11 31 21-9 21 9v20L32 60 11 51V31Zm0 0 21 10 21-10M32 41v19M11 31V11L32 3l21 8v20M11 11l21 10 21-10M32 21v20M53 41l7-3v8"/><path d="M26 30c5 3 8-7 12-4M23 45l4 2m10 3 5-2"/></svg><span>Cutiuța Magică</span></a>
<p class="cm-error__code">${c.status === "offline" ? (en ? "Connection unavailable" : "Fără conexiune") : `HTTP ${c.status}`}</p>
<h1 id="cm-error-title">${escapeHtml(c.title)}</h1><p class="cm-error__copy">${escapeHtml(c.description)}</p>
<nav class="cm-error__actions" aria-label="${en ? "Continue your visit" : "Continuă vizita"}"><a class="cm-error__button cm-error__button--primary" href="${primaryHref}">${primary}</a><a class="cm-error__button" href="${c.home}">${en ? "Back to the story" : "Înapoi la poveste"}</a></nav>
<p class="cm-error__help">${en ? "Need a hand?" : "Ai nevoie de ajutor?"} <a href="mailto:contact@cutiutamagica.eu">contact@cutiutamagica.eu</a><br/><a href="tel:+40734605742">0734 605 742</a></p><p class="cm-error__signature">${en ? "A melody. A story." : "O melodie. O poveste."}</p>
</section></main>`;
}

export function renderErrorPage(options: ErrorPageOptions = {}): string {
  const c = errorPageContent(options);
  return `<!doctype html><html lang="${c.english ? "en" : "ro"}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><meta name="robots" content="noindex, nofollow"/><meta name="theme-color" content="#17130f"/><title>${escapeHtml(c.title)} · Cutiuța Magică</title><meta name="description" content="${escapeHtml(c.description)}"/><style>html,body{margin:0} ${errorPageStyles.trim()}</style></head><body>${errorPageMarkup(options)}</body></html>`;
}
