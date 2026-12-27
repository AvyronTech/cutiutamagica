import storeEnglish from "@/i18n/en.json";
import { englishPaths, languagePair } from "./store-languages";
import type { JournalArticle } from "@/features/journal/types";
import { journalArticles } from "@/features/journal/content";
import { journalArticlePath } from "@/features/journal/logic";
import { editorialArticles, editorialArticlePath } from "@/data/editorial-articles";
import { giftGuides } from "@/data/gift-guides";
import { productPath } from "@/lib/product-url";
import { SITE_ORIGIN } from "@/lib/seo-head";
import type { CatalogProduct } from "@/server/db/catalog.repository";

const english = storeEnglish as Readonly<Record<string, string>>;

export type LlmsProduct = Pick<
  CatalogProduct,
  "slug" | "name" | "shortDescription" | "description" | "availability" | "melody"
>;

function plain(value: string): string {
  return value
    .replaceAll("[", " ")
    .replaceAll("]", " ")
    .replace(/[()\r\n<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function link(label: string, path: string, description?: string): string {
  return `- [${plain(label)}](${SITE_ORIGIN}${path})${description ? `: ${plain(description)}` : ""}`;
}

export function renderLlmsTxt(products: LlmsProduct[], extra: JournalArticle[] = []): string {
  const priority = (p: LlmsProduct) =>
    Number(p.slug === "kitten" && p.availability === "available");
  const ordered = [...products].sort((a, b) => priority(b) - priority(a));
  const lines = [
    "# Cutiuța Magică",
    "> Magazin online din România cu cutiuțe muzicale din lemn, cu manivelă și mecanism manual. Informațiile despre preț și disponibilitate se verifică în pagina fiecărui produs.",
    "",
    "## Magazin și informații utile",
    link("Acasă", "/", "Prezentarea magazinului și a colecției."),
    link("Catalogul de cutiuțe muzicale", "/produse", "Produse și disponibilitate actuală."),
    link(
      "Melodiile Cutiuței Magice",
      "/melodii",
      "Audiții verificate și modelele care cântă fiecare piesă.",
    ),
    link("Despre Cutiuța Magică", "/despre-cutiuta", "Povestea și selecția magazinului."),
    link("Despre firma vânzătoare", "/despre-noi", "Date despre operatorul magazinului."),
    link(
      "Personalizează Cutiuța",
      "/personalizeaza",
      "Configurator 3D pentru cutiuțe muzicale personalizate cu fotografie. Alege corpul bej sau negru, ascultă melodia și verifică imaginea de pe capac înainte de comandă.",
    ),
    link(
      "Cadouri Corporate B2B",
      "/cadouri-corporate",
      "Cutiuțe muzicale cu logo și nume, 149 lei pe bucată, transport gratuit de la 10 și reducere 10% de la 20. Configurator și cerere de ofertă.",
    ),
    link(
      "Trimite un cadou în România din străinătate",
      "/cadouri-din-strainatate",
      "Alegerea cutiuțelor, felicitare, destinatar în România și plata online.",
    ),
    link(
      "Arhiva colecțiilor",
      "/arhiva-colectiilor",
      "Ediții istorice, modele actuale și modele în pregătire.",
    ),
    link(
      "Jurnalul Cutiuței",
      "/jurnal",
      "Povești, semnificația melodiilor, ghiduri tehnice și de livrare.",
    ),
    link(
      "Asistent de cadouri",
      "/asistent-cadouri",
      "Recomandări din catalogul real după destinatar, ocazie, temă și buget, cu melodii și prețuri disponibile.",
    ),
    link(
      "Mesaje și urări",
      "/mesaje-si-urari",
      "Bibliotecă de mesaje originale și generator local pentru urări, dedicații, aniversări și sărbători.",
    ),
    link(
      "Felicitări personalizate",
      "/felicitari-personalizate",
      "Configurare gratuită de felicitări digitale și posibilitatea adăugării unei felicitări tipărite la cutiuță, 45 lei.",
    ),
    link("Magic Rewards", "/magic-rewards", "Regulile programului de fidelitate."),
    link(
      "Livrare",
      "/livrare",
      "Curier la adresă, SAMEDAY easybox și FANbox. Verifică disponibilitatea, costul și termenul pentru destinația aleasă la checkout.",
    ),
    link("Retur și garanție", "/retur", "Condiții și pași pentru retur."),
    "",
    "## English pages",
    ...Object.entries(englishPaths)
      .filter(([ro]) => ro !== "/cos")
      .map(([ro, en]) =>
        link(
          {
            "/": "Wooden music boxes and gifts",
            "/produse": "Music box collection",
            "/melodii": "Music box melodies and listening samples",
            "/despre-cutiuta": "How a music box works",
            "/despre-noi": "About Cutiuța Magică and the shop operator",
            "/personalizeaza": "Personalisation studio",
            "/livrare": "Delivery in Romania",
            "/retur": "Returns and warranty",
            "/ghid-cadouri-personalizate": "Gift guides, music box mechanisms and care",
            "/asistent-cadouri": "Gift finder for music boxes",
            "/mesaje-si-urari": "Personalised messages and wishes",
            "/felicitari-personalizate": "Custom greeting card maker",
            "/cadouri-corporate": "Personalised corporate music box gifts",
            "/cadouri-din-strainatate": "Send a music box gift to Romania",
            "/arhiva-colectiilor": "Music box collection archive",
          }[ro] ?? "Wooden music box shop",
          en,
        ),
      ),
    ...ordered.map((product) => {
      const melody = product.melody && (english[product.melody] ?? product.melody);
      return link(
        english[product.name] ?? product.name,
        languagePair(productPath(product.slug))!.en,
        melody ? `Melody: ${melody}.` : undefined,
      );
    }),
    "",
    "## Ghiduri pentru alegerea cadoului",
    link(
      "Toate ghidurile",
      "/cadouri",
      "Ghiduri de cadouri muzicale după ocazie, destinatar sau pasiune, cu repere pentru buget și emoție.",
    ),
    link(
      "Ghiduri de cadouri și detalii tehnice",
      "/ghid-cadouri-personalizate",
      "Cadouri după destinatar, sub 150 și 200 lei, după dor, recunoștință, iubire sau nostalgie. Cadouri cu fotografii și melodii, ghiduri despre funcționare, întreținere și mecanisme.",
    ),
    ...giftGuides.map((guide) => link(guide.title, `/cadouri/${guide.slug}`, guide.description)),
    "",
    "## Jurnalul Cutiuței Magice",
    ...editorialArticles.map((article) =>
      link(article.title, editorialArticlePath(article.slug), article.description),
    ),
    link("The Cutiuța Journal", "/en/journal"),
    ...[...journalArticles, ...extra].flatMap((article) =>
      (["ro", "en"] as const).map((lang) =>
        link(
          article.copy[lang].title,
          journalArticlePath(article, lang),
          article.copy[lang].description,
        ),
      ),
    ),
    "",
    "## Cum alegi o cutiuță muzicală",
    "Cutiuțele cântă când rotești manivela, fără baterii. Pagina Melodii grupează modelele după piesă și oferă o audiție separată pentru fiecare înregistrare publică.",
    "Pentru un cadou cu fotografie și melodie la alegere, folosește pagina Personalizează Cutiuța. Configuratorul arată cum se încadrează fotografia pe interiorul capacului. Prețul, opțiunile și disponibilitatea se confirmă pentru configurația aleasă.",
    "În checkout poți compara opțiunile de livrare aplicabile destinației. Condițiile de transport gratuit, informațiile despre retur și regulile Magic Rewards sunt în paginile dedicate.",
    "",
    "## Produse publicate",
    ...ordered.map((product) =>
      link(
        product.name,
        productPath(product.slug),
        `${product.shortDescription || product.description}${product.melody ? ` Melodie: ${product.melody}.` : ""} ${product.availability === "available" ? "Disponibilitatea și prețul actual sunt pe pagină." : "Verifică disponibilitatea actuală pe pagină."}`,
      ),
    ),
    "",
    "## Liste de URL-uri canonice",
    link("Sitemap XML", "/sitemap-index.xml", "Pagini esențiale, produse publicate și ghiduri."),
    link("Sitemap text", "/sitemap.txt", "Aceleași pagini publice, într-o listă simplă."),
    "",
  ];
  return lines.join("\n");
}
