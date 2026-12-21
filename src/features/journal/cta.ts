import { productPath } from "@/lib/product-url";
import { languagePair } from "@/lib/store-languages";
import { experiencePages, menuDestinations } from "@/lib/storefront-navigation";
import type { JournalCta, JournalLang } from "./types";

// Service references use stable navigation IDs; paths and translations come from
// the existing storefront registry. Editorial and private destinations are excluded.
export const journalServices = [
  {
    id: "workshop",
    ro: menuDestinations.personalize.to,
    label: menuDestinations.personalize.label,
  },
  { id: "delivery", ro: menuDestinations.delivery.to, label: menuDestinations.delivery.label },
  ...experiencePages.filter(({ id }) => id !== "archive" && id !== "journal"),
];

type PublicProductReference = { slug: string };

export function journalCtaHref(
  cta: JournalCta,
  lang: JournalLang,
  products: readonly PublicProductReference[],
): string | null {
  if (cta.kind === "product") {
    if (!products.some(({ slug }) => slug === cta.productId)) return null;
    return languagePair(productPath(cta.productId))?.[lang] ?? null;
  }
  const id = cta.kind === "service" ? cta.serviceId : cta.kind;
  const service = journalServices.find((entry) => entry.id === id);
  if (!service) return null;
  // In particular, never infer an English route from a Romanian-only service.
  return lang === "ro" ? service.ro : (languagePair(service.ro)?.en ?? null);
}

export function journalCtaProblem(cta: JournalCta, products: readonly PublicProductReference[]) {
  if (!journalCtaHref(cta, "ro", products)) return "Alege o destinație CTA publică și validă.";
  if (!journalCtaHref(cta, "en", products))
    return "Destinația CTA nu are o versiune disponibilă în engleză.";
  return null;
}

export function journalCtaCopy(
  copy: { eyebrow: string; title: string; text: string; label: string },
  lang: JournalLang,
  unavailable: boolean,
) {
  if (!unavailable) return copy;
  return lang === "ro"
    ? {
        eyebrow: "Din colecție",
        title: "Descoperă modelul",
        text: "Consultă pagina cutiuței pentru detalii și disponibilitatea actuală.",
        label: "Vezi modelul",
      }
    : {
        eyebrow: "From the collection",
        title: "Discover the model",
        text: "Visit the music box page for details and current availability.",
        label: "View the model",
      };
}
