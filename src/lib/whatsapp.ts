import { languagePair } from "@/lib/store-languages";
import { isProductPath } from "@/lib/product-url";

// Brand contact helpers — centralized so messages stay consistent.
export const WA_PHONE = "40734605742"; // RO prefix, no leading 0
export const PHONE_TEL = "+40734605742";
export const PHONE_DISPLAY = "+40 734 605 742";

export function waLink(message: string) {
  return `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(message)}`;
}

/** Pre-written, context-aware WhatsApp opener based on the current route. */
export function messageForPath(pathname: string, english = pathname.startsWith("/en")): string {
  pathname = languagePair(pathname)?.ro ?? pathname;
  if (english) {
    if (isProductPath(pathname))
      return "Hello! I am interested in the music box I am viewing on your website. Is it available, and when could it arrive?";
    if (pathname.startsWith("/produse"))
      return "Hello! I would like to order a music box and would appreciate a recommendation. Could you help me choose?";
    if (pathname.startsWith("/comanda"))
      return "Hello! I have a question about my order. Could you help me, please?";
    if (pathname.startsWith("/personalizeaza"))
      return "Hello! I would like to personalise a music box. Could you help me with the photo and melody options?";
    return "Hello! I would like to learn more about your music boxes. Thank you!";
  }
  if (isProductPath(pathname))
    return "Bună! Sunt interesat(ă) de cutiuța muzicală pe care tocmai o privesc pe site. Îmi puteți spune dacă e disponibilă și în cât timp ajunge?";
  if (pathname.startsWith("/produse"))
    return "Bună! Vreau să comand o cutiuță muzicală și aș avea nevoie de o recomandare. Mă puteți ghida prin modele?";
  if (pathname.startsWith("/comanda"))
    return "Bună! Am o întrebare legată de comanda mea în curs. Mă puteți ajuta, vă rog?";
  if (pathname.startsWith("/poveste"))
    return "Bună! Mi-a plăcut povestea atelierului și aș vrea să aflu mai multe despre cutiuțele voastre.";
  return "Bună! Aș vrea mai multe detalii despre cutiuțele muzicale de la voi. Mulțumesc!";
}

export const B2B_MESSAGE =
  "Bună! Reprezint o firmă / brand și sunt interesat(ă) de o colaborare B2B cu Cutiuța Magică (cadouri corporate, comenzi în volum, personalizări). Putem discuta opțiunile?";
