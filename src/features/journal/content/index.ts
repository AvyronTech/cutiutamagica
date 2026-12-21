import { productPhoto } from "../media";
import type { JournalArticle, JournalLang, JournalTheme } from "../types";
import { atelierulDePersonalizare } from "./atelierul-de-personalizare";
import { catDeMicaEOCutiuta } from "./cat-de-mica-e-o-cutiuta";
import { cumAlegiUnEasybox } from "./cum-alegi-un-easybox";
import { pisicutaSiLuna } from "./pisicuta-si-luna";
import { winterIsComing } from "./winter-is-coming";
import { youAreMySunshine } from "./you-are-my-sunshine";

/** Numai articole complete, RO și EN. Ciornele celorlalte modele stau în docs/journal. */
export const journalArticles: JournalArticle[] = [
  winterIsComing,
  pisicutaSiLuna,
  youAreMySunshine,
  atelierulDePersonalizare,
  cumAlegiUnEasybox,
  catDeMicaEOCutiuta,
];

/** Povestea recomandată pe prima pagină a Jurnalului. */
export const JOURNAL_FEATURED_ID = "winter-is-coming";

export const journalThemes: JournalTheme[] = [
  {
    id: "povesti",
    image: productPhoto("kitten", 6, { focus: "50% 55%" }),
    copy: {
      ro: {
        name: "Poveștile cutiuțelor",
        description:
          "Câte un model, privit de aproape: ce se vede pe lemn, ce melodie cântă și cui i se potrivește.",
        imageAlt: "Cutiuța muzicală Pisicuță și Lună deschisă, văzută dintr-o parte",
      },
      en: {
        name: "Music box stories",
        description:
          "One model at a time, seen up close: what the wood shows, which tune it plays and who it suits.",
        imageAlt: "The Kitten and Moon music box open, seen from an angle",
      },
    },
  },
  {
    id: "atelier",
    image: {
      src: "/atelier/construction/bench-v2-768.webp",
      avifSrcSet:
        "/atelier/construction/bench-v2-768.avif 768w, /atelier/construction/bench-v2-1152.avif 1152w",
      width: 768,
      height: 512,
      focus: "70% 50%",
    },
    copy: {
      ro: {
        name: "Din atelier",
        description:
          "Obiectul în sine: dimensiuni, lemn, mecanism și detalii care nu se văd din prima.",
        imageAlt: "Decor de atelier cu o masă de lucru din lemn și o lampă aprinsă",
      },
      en: {
        name: "From the workshop",
        description:
          "The object itself: size, wood, movement and the details you miss at first glance.",
        imageAlt: "A workshop scene with a wooden workbench and a lit lamp",
      },
    },
  },
  {
    id: "magazin",
    image: productPhoto("sunshine", 1, { focus: "50% 50%" }),
    copy: {
      ro: {
        name: "Cum folosești magazinul",
        description:
          "De la alegerea fotografiei până la livrare, idei și răspunsuri pentru un cadou pregătit cu grijă.",
        imageAlt: "Cutiuța muzicală You Are My Sunshine deschisă, lângă un cadou împachetat",
      },
      en: {
        name: "Using the shop",
        description:
          "From choosing a photograph to arranging delivery, thoughtful advice for a gift made personal.",
        imageAlt: "The You Are My Sunshine music box open, next to a wrapped gift",
      },
    },
  },
  {
    // Fără articole confirmate: tema există în model, dar nu se afișează.
    id: "colectii",
    image: productPhoto("got-winter", 3, { focus: "50% 70%" }),
    copy: {
      ro: {
        name: "Colecții și noutăți",
        description: "Ce apare nou în magazin, atunci când există ceva confirmat de anunțat.",
        imageAlt: "Cutiuța muzicală Winter Is Coming închisă",
      },
      en: {
        name: "Collections and news",
        description: "What is new in the shop, whenever there is something confirmed to announce.",
        imageAlt: "The Winter Is Coming music box closed",
      },
    },
  },
];

export const journalUi: Record<
  JournalLang,
  {
    brand: string;
    journal: string;
    shop: string;
    switchLabel: string;
    switchTo: string;
    heroText: string;
    heroPrimary: string;
    featured: string;
    themesTitle: string;
    themesText: string;
    latestTitle: string;
    latestText: string;
    read: string;
    minutes: (n: number) => string;
    published: string;
    contents: string;
    share: string;
    shareTitle: string;
    copy: string;
    copied: string;
    copyFailed: string;
    shared: string;
    shareFailed: string;
    related: string;
    breadcrumb: string;
    backToJournal: string;
    notFoundTitle: string;
    notFoundText: string;
    sizeWidth: string;
    sizeDepth: string;
    sizeHeight: string;
    sizeAlt: (w: string, d: string, h: string) => string;
  }
> = {
  ro: {
    brand: "Cutiuța Magică",
    journal: "Jurnalul Cutiuței",
    shop: "Magazin",
    switchLabel: "Read this page in English",
    switchTo: "EN",
    heroText:
      "Poveștile din spatele melodiilor, simbolurile universurilor îndrăgite și secretele unui dar ales cu grijă. Răsfoiește inspirația și descoperă detaliile din atelierul Cutiuței Magice.",
    heroPrimary: "Descoperă jurnalul",
    featured: "Povestea recomandată",
    themesTitle: "Explorează pe teme",
    themesText: "Alege universul care te inspiră sau găsește răspunsul la întrebarea ta.",
    latestTitle: "Ultimele articole",
    latestText: "Trei lecturi care te apropie de lumea cutiuțelor muzicale.",
    read: "Citește articolul",
    minutes: (n) => (n === 1 ? "1 minut de lectură" : `${n} minute de lectură`),
    published: "Publicat pe",
    contents: "În acest articol",
    share: "Distribuie",
    shareTitle: "Trimite articolul mai departe",
    copy: "Copiază linkul",
    copied: "Linkul a fost copiat.",
    copyFailed: "Linkul nu a putut fi copiat. Îl poți copia din bara de adresă.",
    shared: "Articolul a fost distribuit.",
    shareFailed: "Distribuirea nu a pornit. Poți folosi „Copiază linkul”.",
    related: "Citește și",
    breadcrumb: "Ești aici",
    backToJournal: "Înapoi la Jurnal",
    notFoundTitle: "Articolul nu a fost găsit",
    notFoundText: "Adresa nu corespunde niciunui articol din Jurnal.",
    sizeWidth: "lățime",
    sizeDepth: "adâncime",
    sizeHeight: "înălțime",
    sizeAlt: (w, d, h) =>
      `Schemă a unei cutiuțe muzicale: lățime ${w}, adâncime ${d}, înălțime ${h}.`,
  },
  en: {
    brand: "Cutiuța Magică",
    journal: "The Cutiuța Journal",
    shop: "Shop",
    switchLabel: "Citește pagina în română",
    switchTo: "RO",
    heroText:
      "The stories behind the melodies, the symbols of beloved fictional worlds and the art of choosing a meaningful gift. Explore the inspiration and craft of Cutiuța Magică.",
    heroPrimary: "Explore the journal",
    featured: "Featured story",
    themesTitle: "Explore by theme",
    themesText: "Find a world that inspires you or an answer to a practical question.",
    latestTitle: "Latest articles",
    latestText: "Three reads that bring you closer to the world of music boxes.",
    read: "Read the article",
    minutes: (n) => `${n} min read`,
    published: "Published",
    contents: "In this article",
    share: "Share",
    shareTitle: "Pass this article on",
    copy: "Copy link",
    copied: "Link copied.",
    copyFailed: "The link could not be copied. You can copy it from the address bar.",
    shared: "Article shared.",
    shareFailed: "Sharing did not start. You can use “Copy link” instead.",
    related: "Read next",
    breadcrumb: "You are here",
    backToJournal: "Back to the Journal",
    notFoundTitle: "Article not found",
    notFoundText: "This address does not match any article in the Journal.",
    sizeWidth: "width",
    sizeDepth: "depth",
    sizeHeight: "height",
    sizeAlt: (w, d, h) => `Diagram of a music box: ${w} wide, ${d} deep, ${h} high.`,
  },
};
