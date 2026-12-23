import { Link } from "@tanstack/react-router";
import { isEnglishStore } from "@/i18n/storefront";
import { journalLanguagePaths } from "../paths";

// Contextual links from existing store pages to their corresponding published editorial articles.
const readingLinks: Record<
  string,
  { path: Exclude<keyof typeof journalLanguagePaths, "/jurnal">; ro: string; en: string }
> = {
  kitten: {
    path: "/jurnal/pisicuta-si-luna-ilustratia-de-pe-capac",
    ro: "Citește povestea Pisicuță și Lună",
    en: "Read the Kitten and Moon story",
  },
  sunshine: {
    path: "/jurnal/you-are-my-sunshine-un-dar-pentru-omul-tau",
    ro: "Citește povestea You Are My Sunshine",
    en: "Read the You Are My Sunshine story",
  },
  "got-winter": {
    path: "/jurnal/winter-is-coming-lupul-si-lemnul-negru",
    ro: "Citește povestea Winter Is Coming",
    en: "Read the Winter Is Coming story",
  },
  workshop: {
    path: "/jurnal/ce-poti-alege-in-atelierul-de-personalizare",
    ro: "Ce poți alege în Atelierul de personalizare",
    en: "What you can choose in the Personalisation Workshop",
  },
  delivery: {
    path: "/jurnal/cum-alegi-un-easybox-si-unde-vezi-termenul",
    ro: "Cum alegi un easybox și unde vezi termenul",
    en: "How to choose an easybox and see the delivery estimate",
  },
  dimensions: {
    path: "/jurnal/cat-de-mica-e-de-fapt-o-cutiuta-muzicala",
    ro: "Cât de mică este, de fapt, o cutiuță muzicală?",
    en: "How small is a music box, really?",
  },
};

export function JournalReadingLink({ topic, className }: { topic: string; className?: string }) {
  const entry = readingLinks[topic];
  if (!entry) return null;
  const english = isEnglishStore();
  return english ? (
    <Link
      to="/en/journal/$slug"
      params={{ slug: journalLanguagePaths[entry.path].slice("/en/journal/".length) }}
      className={className}
    >
      {entry.en} ↗
    </Link>
  ) : (
    <Link
      to="/jurnal/$slug"
      params={{ slug: entry.path.slice("/jurnal/".length) }}
      className={className}
    >
      {entry.ro} ↗
    </Link>
  );
}
