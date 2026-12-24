import type { Product } from "@/data/products";
import { archiveAudioPaths } from "@/lib/bundled-music-box-audio";
import type { ProductExperience } from "@/lib/use-product-experience";

export type ArchiveLanguage = "ro" | "en";
type Bilingual = Record<ArchiveLanguage, string>;

type HistoricalMelody =
  | { title: string; path: (typeof archiveAudioPaths)[keyof typeof archiveAudioPaths] }
  | { title: string; productSlug: string };

export type VerifiedAudioEntry = NonNullable<ProductExperience["audio"]> & { slug: string };
export const archiveHarryPotterSlug = "hp-keeper";

export type HistoricalBox = {
  id: string;
  title: Bilingual;
  motif: Bilingual;
  story: Bilingual;
  detail: Bilingual;
  melody: HistoricalMelody;
};

export const historicalBoxes: readonly HistoricalBox[] = [
  {
    id: "la-casa-de-papel",
    melody: { title: "La Casa de Papel", path: archiveAudioPaths["la-casa-de-papel"] },
    title: { ro: "La Casa de Papel", en: "Money Heist" },
    motif: { ro: "Curajul de a avea un plan", en: "The courage to have a plan" },
    story: {
      ro: "Masca și gluga roșie de pe capac trimit la universul serialului, iar lista numelor de cod amintește de o echipă în care fiecare personaj are propriul rol. Lemnul natural și gravura ornamentală dau cutiuței o căldură neașteptată, în contrast cu tema dramatică.",
      en: "The mask and red hood on the lid evoke the world of the series, while the code names recall a team in which every character has a role. Natural wood and ornamental engraving lend the box an unexpected warmth beside its dramatic theme.",
    },
    detail: {
      ro: "O amintire pentru cei care găsesc în poveștile cu răsturnări de situație un motiv de a privi dincolo de aparențe.",
      en: "A keepsake for those who love stories full of twists and the unexpected things they reveal.",
    },
  },
  {
    id: "harry-potter-turcoaz",
    melody: { title: "Hedwig’s Theme", productSlug: archiveHarryPotterSlug },
    title: { ro: "Harry Potter · Turcoaz", en: "Harry Potter · Turquoise" },
    motif: {
      ro: "Farmecul unei lumi descoperite în cărți",
      en: "The wonder of a world discovered in books",
    },
    story: {
      ro: "Ediția în nuanțe de turcoaz avea numele Harry Potter gravat pe capac, un interior albastru și ornamente inspirate de motivele clasice. Tonurile sale răcoroase evocă încăperile misterioase, cerneala și paginile unui volum răsfoit la lumina serii.",
      en: "This turquoise edition had Harry Potter lettering engraved on its lid, a blue interior and ornaments inspired by classic patterns. Its cool tones evoke mysterious rooms, ink and a treasured book read by evening light.",
    },
    detail: {
      ro: "Modelul rămâne în album ca o interpretare distinctă de cutiuța Harry Potter din colecția actuală.",
      en: "This model remains in the album as a distinct interpretation, alongside the story of today's Harry Potter music box.",
    },
  },
  {
    id: "star-wars",
    melody: { title: "Star Wars", path: archiveAudioPaths["star-wars"] },
    title: { ro: "Star Wars · The Force", en: "Star Wars · The Force" },
    motif: { ro: "Speranță într-o galaxie de povești", en: "Hope in a galaxy of stories" },
    story: {
      ro: "Pe fondul negru al capacului, mesajul iconic despre Forță capătă tonuri aurii. Contrastul dintre lemn, gravură și mecanism dă modelului aspectul unui mic obiect de colecție inspirat de aventurile cinematografice.",
      en: "Against the black lid, the iconic message about the Force takes on golden tones. Wood, engraving and the mechanical movement give the model the character of a small keepsake inspired by cinematic adventures.",
    },
    detail: {
      ro: "Simbolul Forței vorbește despre curaj, speranță și alegerea de a merge mai departe, chiar și atunci când drumul pare necunoscut.",
      en: "The symbol of the Force speaks of courage, hope and the choice to keep going, even when the path ahead is unknown.",
    },
  },
  {
    id: "craciunul-de-altadata",
    melody: {
      title: "We Wish You a Merry Christmas",
      path: archiveAudioPaths["craciunul-de-altadata"],
    },
    title: { ro: "Crăciunul de altădată", en: "Christmas of Yesteryear" },
    motif: { ro: "Aproape de cei dragi", en: "Close to the people we love" },
    story: {
      ro: "Roșul festiv și ornamentele suspendate gravate pe lemn încadrează o ilustrație caldă: Moș Crăciun citește, înconjurat de căței, lângă brad. Fiecare detaliu amintește de serile de iarnă în care timpul pare să încetinească.",
      en: "Festive red and hanging ornaments engraved into the wood frame a warm illustration: Father Christmas reading among dogs beside the tree. Every detail recalls winter evenings when time seems to slow down.",
    },
    detail: {
      ro: "O poveste despre liniștea de acasă, micile ritualuri de sărbători și bucuria darurilor alese cu grijă.",
      en: "A story about the comfort of home, little holiday rituals and the joy of thoughtfully chosen gifts.",
    },
  },
];

export function historicalBoxRecording(
  { melody }: HistoricalBox,
  verified: readonly VerifiedAudioEntry[],
): { title: string; audio: ProductExperience["audio"] } {
  if ("productSlug" in melody) {
    const audio = verified.find((entry) => entry.slug === melody.productSlug) ?? null;
    return { title: audio?.display_name?.trim() || melody.title, audio };
  }
  return {
    title: melody.title,
    audio: {
      display_name: melody.title,
      media_id: melody.path,
      mime_type: "audio/mp4",
      duration_seconds: 15,
      url: melody.path,
    },
  };
}

const currentStories: Record<string, { title: Bilingual; description: Bilingual }> = {
  "hp-keeper": {
    title: { ro: "Harry Potter WB", en: "Harry Potter WB" },
    description: {
      ro: "Pentru cititorii care s-au întors de nenumărate ori la lumea vrăjitorilor și pentru cei cărora câteva note le amintesc de prima întâlnire cu ea. Capacul ilustrat și lemnul gravat evocă o poveste încă vie.",
      en: "For readers who have returned to the wizarding world time and time again, and those for whom a few notes recall their first encounter with it. An illustrated lid and engraved wood evoke a story that lives on.",
    },
  },
  "got-winter": {
    title: { ro: "Game of Thrones · Winter Is Coming", en: "Game of Thrones · Winter Is Coming" },
    description: {
      ro: "Atmosfera Nordului, simbolul Casei Stark și avertismentul care traversează universul Westerosului se întâlnesc într-un mic dar pentru pasionații de legende, seriale și lumi fantastice.",
      en: "The atmosphere of the North, the emblem of House Stark and the warning that runs through Westeros come together in a little gift for lovers of legends, television and fantasy worlds.",
    },
  },
  kitten: {
    title: { ro: "Pisicuță și Lună", en: "Kitten and Moon" },
    description: {
      ro: "O pisicuță privind spre lună, o imagine a liniștii și a tandreții. Cutiuța se potrivește unui dar de suflet pentru iubitorii de animale, visători sau pentru cineva căruia îi duci dorul.",
      en: "A little cat looking towards the moon: an image of tranquillity and tenderness. A heartfelt gift for animal lovers, dreamers or someone you miss.",
    },
  },
  sunshine: {
    title: { ro: "You Are My Sunshine", en: "You Are My Sunshine" },
    description: {
      ro: "Un mesaj luminos pentru cineva care îți face zilele mai frumoase. Un dar de aniversare, de mulțumire sau o surpriză pentru o persoană importantă în viața ta.",
      en: "A bright message for someone who makes your days warmer. An anniversary gift, a thank-you or a little surprise for someone important in your life.",
    },
  },
  "falling-in-love": {
    title: { ro: "Can’t Help Falling in Love", en: "Can’t Help Falling in Love" },
    description: {
      ro: "Lemn bej, o inimă gravată și un mesaj de iubire care rămâne. Un dar de aniversare pentru două persoane care își construiesc povestea împreună.",
      en: "Beige wood, an engraved heart and a lasting message of love. An anniversary gift for two people building their story together.",
    },
  },
  halloween: {
    title: { ro: "Halloween", en: "Halloween" },
    description: {
      ro: "O incursiune în poveștile de toamnă, pentru cei care îndrăgesc dovlecii, misterul și atmosfera filmelor fantastice. Un obiect aparte într-o colecție personală sau pe o etajeră tematică.",
      en: "A visit to the world of autumn tales, for those who enjoy pumpkins, mystery and the atmosphere of fantasy films. A distinctive piece for a personal collection or themed shelf.",
    },
  },
};

export function collectionCopy(product: Product, lang: ArchiveLanguage) {
  const known = currentStories[product.id];
  return {
    title: known?.title[lang] ?? product.shortName ?? product.name,
    description:
      known?.description[lang] ??
      (lang === "ro" ? product.tagline : "Explore the music box and its story in the collection."),
  };
}

/** A temporary stock outage remains in the current collection. Archived photos are editorial records. */
export function collectionRooms(products: Product[]) {
  return {
    current: products.filter(
      (p) => p.availability === "available" || p.availability === "out_of_stock",
    ),
    upcoming: products.filter((p) => p.availability === "coming_soon"),
  };
}
