import { isEnglishStore } from "@/i18n/storefront";
import { safeJsonLd } from "@/lib/product-discovery";
import { SITE_ORIGIN, seoHead } from "@/lib/seo-head";
import { RECIPIENTS, options } from "./taxonomy";
import styles from "./magic.css?url";
import { magicPaths, type MagicTool } from "./paths";

export type MagicPageCopy = {
  nav: string;
  eyebrow: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  imageAlt: string;
  faqTitle: string;
  faq: readonly (readonly [question: string, answer: string])[];
};

export const magicCopy: Record<MagicTool, { ro: MagicPageCopy; en: MagicPageCopy }> = {
  library: {
    ro: {
      nav: "Mesaje și urări",
      eyebrow: "Magic Message Studio",
      title: "Mesaje și urări personalizate, generator gratuit | Cutiuța Magică",
      description:
        "Mesaje și urări pentru zile de naștere, Dragobete, 8 Martie, nuntă sau botez. Alege tonul potrivit, copiază textul și salvează gratuit preferatele.",
      h1: "Mesaje și urări pentru oamenii dragi",
      lead: "Descoperă mesaje originale pentru aniversări, iubire, dor, familie și sărbători. Dacă nu găsești unul potrivit, creează un text în funcție de persoană, ocazie și ton, apoi așază-l pe o felicitare.",
      imageAlt: "Rafturi cu cărți vechi într-o bibliotecă luminată cald",
      faqTitle: "Întrebări despre biblioteca de mesaje",
      faq: [
        [
          "Pot folosi mesajele gratuit?",
          "Da. Mesajele sunt scrise pentru Cutiuța Magică și le poți copia, adapta și trimite liber, pe felicitări, în mesaje sau alături de un cadou.",
        ],
        [
          "Unde se păstrează mesajele preferate?",
          "Doar în browserul tău, pe acest dispozitiv. Nu se creează cont și nu trimitem lista nicăieri. O poți șterge oricând din bibliotecă.",
        ],
        [
          "Cum adaptez un mesaj pentru o anumită persoană?",
          "Apasă pe „Personalizează” ca să adaugi prenumele și semnătura, sau pe „Pe felicitare” ca să-l așezi direct pe un șablon.",
        ],
        [
          "Ce se întâmplă dacă nu găsesc o urare potrivită?",
          "Generatorul compune un mesaj nou în funcție de persoană, ocazie, ton și lungime, chiar în browser. Îl poți modifica înainte de a-l folosi.",
        ],
      ],
    },
    en: {
      nav: "Messages & wishes",
      eyebrow: "Magic Message Studio",
      title: "Personalised messages and wishes – free generator | Cutiuța Magică",
      description:
        "Find a birthday wish, a Valentine’s note or a message for a wedding or a new baby. Choose a tone, copy the text and save your favourites for free.",
      h1: "Messages and wishes for the people you love",
      lead: "Find original messages for birthdays, love, family, holidays and missing someone. If none fits, compose a wish for the recipient and occasion, then place it on a greeting card.",
      imageAlt: "Shelves of old books in a warmly lit library",
      faqTitle: "Questions about the message library",
      faq: [
        [
          "Are the messages free to use?",
          "Yes. They are written for Cutiuța Magică and you can copy, adapt and send them freely, on cards, in texts or alongside a gift.",
        ],
        [
          "Where are my favourite messages kept?",
          "Only in your browser, on this device. No account is created and the list is not sent anywhere. You can delete it at any time from the library.",
        ],
        [
          "How do I adapt a message for one person?",
          "Choose “Personalise” to add a first name and a signature, or “On a card” to place it straight onto a template.",
        ],
        [
          "What if I cannot find a suitable wish?",
          "The generator composes a new message based on the recipient, occasion, tone and length in your browser. You can edit it before using it.",
        ],
      ],
    },
  },
  gifts: {
    ro: {
      nav: "Asistent cadouri",
      eyebrow: "Magic Gift Finder",
      title: "Asistent de cadouri: găsește cutiuța potrivită | Cutiuța Magică",
      description:
        "Răspunde la câteva întrebări despre persoana și ocazia pentru care cauți un dar și vezi ce cutiuță muzicală din colecție se potrivește, cu preț și melodie.",
      h1: "Ce cutiuță i se potrivește?",
      lead: "Câteva întrebări scurte despre omul pentru care alegi. La final vezi o recomandare din colecția noastră, cu motivele pentru care se potrivește.",
      imageAlt: "Atelier cu cutiuțe muzicale din lemn, la lumina lumânărilor",
      faqTitle: "Întrebări despre asistentul de cadouri",
      faq: [
        [
          "De unde vin recomandările?",
          "Din colecția Cutiuța Magică aflată acum în magazin. Vezi prețul și disponibilitatea reale, iar recomandarea se bazează pe reguli simple legate de răspunsurile tale.",
        ],
        [
          "Trebuie să răspund la toate întrebările?",
          "Nu. Poți omite orice întrebare; ajunge un singur răspuns ca să primești o sugestie.",
        ],
        [
          "Pot asculta melodia înainte să aleg?",
          "Da, acolo unde cutiuța are o mostră audio, o poți asculta direct din recomandare.",
        ],
        [
          "Pot trimite și o felicitare cu darul ales?",
          "Da. Creează o felicitare cu dedicația ta, iar pentru 45 lei o poți adăuga în format A6 tipărit la cutiuța aleasă, cu livrare în România.",
        ],
      ],
    },
    en: {
      nav: "Gift finder",
      eyebrow: "Magic Gift Finder",
      title: "Gift finder: choose the right music box | Magic Gift Finder",
      description:
        "Answer a few questions about the person and the occasion and see which music box from the collection fits, with its price and melody.",
      h1: "Which music box suits them?",
      lead: "A few short questions about the person you are choosing for. At the end you see one recommendation from our collection, with the reasons it fits.",
      imageAlt: "Workshop with wooden music boxes by candlelight",
      faqTitle: "Questions about the gift finder",
      faq: [
        [
          "Where do the recommendations come from?",
          "From the Cutiuța Magică collection currently in the shop. You see the real price and availability, and the suggestion follows simple rules based on your answers.",
        ],
        [
          "Do I have to answer every question?",
          "No. You can skip any question; a single answer is enough to get a suggestion.",
        ],
        [
          "Can I listen to the melody before choosing?",
          "Yes, where a music box has an audio sample you can play it straight from the recommendation.",
        ],
        [
          "Can I send a greeting card with my gift?",
          "Yes. Create a card with your own dedication, then add a printed A6 card to your chosen music box for 45 RON, with delivery in Romania.",
        ],
      ],
    },
  },
  cards: {
    ro: {
      nav: "Felicitări",
      eyebrow: "Magic Cards",
      title: "Felicitări personalizate online, gratuit | Magic Cards",
      description:
        "Creează felicitări cu dedicația ta, gratuit. Alege un șablon, descarcă PNG sau PDF ori adaugă o felicitare A6 tipărită la cutiuța muzicală pentru 45 lei.",
      h1: "Creează o felicitare cu vorbele tale",
      lead: "Alege un șablon, scrie dedicația și vezi pe loc cum arată. Descarci felicitarea gratuit sau o adaugi pe cea tipărită A6 direct la cutiuța muzicală, pentru 45 lei.",
      imageAlt: "Masă de lucru cu felicitări, panglici și flori uscate",
      faqTitle: "Întrebări despre felicitări",
      faq: [
        [
          "În ce formate pot descărca felicitarea?",
          "Ca imagine PNG, în format pătrat, vertical pentru story sau 4:5 pentru mesaje, și ca PDF. Formatul A6 are 105 × 148 mm și este pregătit pentru imprimare.",
        ],
        [
          "Felicitarea mea este încărcată undeva?",
          "Felicitarea digitală se creează în browser. Când alegi să o adaugi în coș, configurația este salvată pentru tipărire și livrare împreună cu cutiuța.",
        ],
        [
          "Pot continua mai târziu?",
          "Da. Apasă pe „Salvează aici” și felicitarea rămâne pe acest dispozitiv până o ștergi.",
        ],
        [
          "Cum comand felicitarea tipărită?",
          "După personalizare, alege formatul A6 și cutiuța căreia îi va fi alăturată. Felicitarea costă 45 lei pe exemplar. Vezi totalul și costul livrării în fluxul obișnuit de comandă.",
        ],
      ],
    },
    en: {
      nav: "Cards",
      eyebrow: "Magic Cards",
      title: "Free online greeting card maker | Magic Cards",
      description:
        "Design a free greeting card with your own message. Download a PNG or PDF, or add a printed A6 card to a music box delivered in Romania for 45 RON.",
      h1: "Make a card in your own words",
      lead: "Pick a template, write a dedication and preview it instantly. Download it free, or add its printed A6 version to a music box for 45 RON.",
      imageAlt: "Craft table with greeting cards, ribbons and dried flowers",
      faqTitle: "Questions about the card maker",
      faq: [
        [
          "Which formats can I download?",
          "A PNG image in square, vertical story or 4:5 message format, and a PDF. The A6 format is 105 × 148 mm and ready to print.",
        ],
        [
          "Is my card uploaded anywhere?",
          "The digital card is created in your browser. If you add the printed card to your basket, the design is saved for printing and delivery with your music box.",
        ],
        [
          "Can I continue later?",
          "Yes. Choose “Save here” and the card stays on this device until you delete it.",
        ],
        [
          "How do I order a printed card?",
          "After personalising it, select A6 and the music box you want to send it with. The card costs 45 RON per copy. The total and delivery cost are shown in the usual checkout.",
        ],
      ],
    },
  },
};

/** Complete indexable metadata for the RO/EN pair. */
export function magicHead(tool: MagicTool, noindex = false) {
  const english = isEnglishStore();
  const copy = magicCopy[tool][english ? "en" : "ro"];
  const pair = magicPaths[tool];
  const url = SITE_ORIGIN + (english ? pair.en : pair.ro);
  const seo = seoHead({
    title: copy.title,
    description: copy.description,
    path: pair.ro,
    image: `/partajare/${pair.ro.slice(1)}.jpg`,
    imageAlt: copy.imageAlt,
    robots: noindex ? "noindex, follow" : "index, follow, max-image-preview:large",
  });
  return {
    meta: seo.meta,
    links: [...seo.links, { rel: "stylesheet", href: styles }],
    scripts: [
      {
        type: "application/ld+json",
        children: safeJsonLd({
          "@context": "https://schema.org",
          "@graph": [
            ...(tool === "library"
              ? [
                  {
                    "@type": "ItemList",
                    "@id": url + "#recipients",
                    name: english ? "Messages by recipient" : "Mesaje după destinatar",
                    itemListElement: options(RECIPIENTS, english ? "en" : "ro").map(
                      ({ label }, i) => ({
                        "@type": "ListItem",
                        position: i + 1,
                        name: label,
                      }),
                    ),
                  },
                ]
              : []),
            {
              "@type": "WebApplication",
              ...(tool === "library" ? { about: { "@id": url + "#recipients" } } : {}),
              "@id": `${url}#app`,
              name: copy.h1,
              url,
              description: copy.description,
              inLanguage: english ? "en" : "ro-RO",
              applicationCategory: "LifestyleApplication",
              operatingSystem: "Any",
              browserRequirements: "Requires JavaScript",
              isAccessibleForFree: true,
              offers: { "@type": "Offer", price: "0", priceCurrency: "RON" },
              publisher: { "@id": `${SITE_ORIGIN}/#organization` },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                {
                  "@type": "ListItem",
                  position: 1,
                  name: english ? "Home" : "Acasă",
                  item: SITE_ORIGIN + (english ? "/en" : "/"),
                },
                { "@type": "ListItem", position: 2, name: copy.eyebrow, item: url },
              ],
            },
          ],
        }),
      },
    ],
  };
}
