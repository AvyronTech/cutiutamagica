import { englishPaths, languagePair } from "./store-languages";
import { isWorkshopOrderingEnabled } from "./workshop-availability";
import { giftGuides } from "@/data/gift-guides";
import { productPath } from "@/lib/product-url";
import { SITE_ORIGIN } from "@/lib/seo-head";
import type { CatalogProduct } from "@/server/db/catalog.repository";

export type LlmsProduct = Pick<
  CatalogProduct,
  "slug" | "name" | "shortDescription" | "description" | "availability"
>;

function plain(value: string): string {
  return value
    .replaceAll("[", " ")
    .replaceAll("]", " ")
    .replace(/[()\r\n<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

function link(label: string, path: string, description?: string): string {
  return `- [${plain(label)}](${SITE_ORIGIN}${path})${description ? `: ${plain(description)}` : ""}`;
}

export function renderLlmsTxt(products: LlmsProduct[]): string {
  const lines = [
    "# Cutiuța Magică",
    "> Magazin online din România cu cutiuțe muzicale din lemn, cu manivelă și mecanism manual. Informațiile despre preț și disponibilitate se verifică în pagina fiecărui produs.",
    "",
    "## Magazin și informații utile",
    link(
      "English store",
      "/en",
      "Wooden music boxes, gift guides, delivery and returns. Personalised orders are coming soon.",
    ),
    link("Acasă", "/", "Prezentarea magazinului și a colecției."),
    link("Catalogul de cutiuțe muzicale", "/produse", "Produse și disponibilitate actuală."),
    link("Despre Cutiuța Magică", "/despre-cutiuta", "Povestea și selecția magazinului."),
    link("Despre firma vânzătoare", "/despre-noi", "Date despre operatorul magazinului."),
    link(
      "Personalizează Cutiuța",
      "/personalizeaza",
      isWorkshopOrderingEnabled()
        ? "Configurator 3D pentru cutiuțe muzicale personalizate cu fotografie. Alege corpul bej sau negru, ascultă melodia și verifică imaginea de pe capac înainte de comandă."
        : "Previzualizare 3D: corp bej sau negru, fotografie pe capac și audiție. Configuratorul rămâne deschis; comenzile personalizate sunt în curând disponibile.",
    ),
    link(
      "Personalised music boxes",
      "/en/personalised-music-box",
      isWorkshopOrderingEnabled()
        ? "Choose a finish, melody and photograph for the lid. Explore the studio and available gift options."
        : "Explore the 3D preview, colours, photographs and melodies. The configurator stays open; personalised orders are coming soon.",
    ),
    link("Magic Rewards", "/magic-rewards", "Regulile programului de fidelitate."),
    link(
      "Livrare",
      "/livrare",
      "Curier la adresă și SAMEDAY easybox; oferta finală apare în checkout.",
    ),
    link("Retur și garanție", "/retur", "Condiții și pași pentru retur."),
    link("Termeni de utilizare", "/termeni-de-utilizare", "Condițiile magazinului."),
    link(
      "Politica de confidențialitate",
      "/politica-de-confidentialitate",
      "Prelucrarea datelor personale.",
    ),
    "",
    "## English pages",
    ...Object.entries(englishPaths)
      .filter(([ro]) => ro !== "/cos")
      .map(([ro, en]) =>
        link(
          {
            "/": "Wooden music boxes and gifts",
            "/produse": "Music box collection",
            "/despre-cutiuta": "How a music box works",
            "/personalizeaza": "Personalisation studio",
            "/livrare": "Delivery in Romania",
            "/retur": "Returns and warranty",
          }[ro] ?? "English store page",
          en,
        ),
      ),
    ...products.map((product) =>
      link(product.name + " — English", languagePair(productPath(product.slug))!.en),
    ),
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
      "Cadouri după destinatar, sub 150 și 200 lei, după dor, recunoștință, iubire sau nostalgie. Cadouri cu fotografii și melodii, ghiduri despre funcționare, întreținere și mecanisme. Comenzile personalizate sunt în curând disponibile.",
    ),
    link(
      "Gift and technical guides — English",
      "/en/gift-guides",
      "Gifts by recipient, budget and feeling; music box mechanisms and care. Personalised orders are coming soon.",
    ),
    ...giftGuides.map((guide) => link(guide.title, `/cadouri/${guide.slug}`, guide.description)),
    "",
    "## Opțiuni la comandă — Extra Magie",
    "În paginile produselor disponibile, clientul poate selecta separat Parfum de Atelier, Ambalaj Cutie Premium și Procesare Prioritară în atelier. Prețurile, compatibilitatea și disponibilitatea se verifică pe pagină și în checkout. Prioritatea se taxează o singură dată pe comandă; livrarea afișată este estimativă.",
    "Corpul din lemn fără mecanism și mecanismul suplimentar pot fi comandate numai când există stoc separat confirmat. Nu presupune disponibilitatea lor din stocul cutiuțelor complete. Opțiunile nu schimbă prețul de bază al produsului afișat în datele structurate.",
    "",
    "## Cadouri și alegerea viitoarelor modele",
    "În coș, Magic Gift Mode permite pregătirea fără etichete comerciale cu preț, date distincte pentru destinatar și cumpărător, factură către cumpărător și dedicație digitală opțională prin QR. Dedicațiile sunt private, temporare și nu trebuie indexate ori colectate.",
    "Magic Vote — Decide Magia este secțiunea 05 de pe landing page, imediat după 04. Votarea fără cont este disponibilă numai pentru propuneri activate de administrator; pozițiile cu imagine universală sunt în pregătire, fără promisiune de stoc sau precomandă.",
    "",
    "## Magic Referral, cont și preferințe",
    "Magic Referral folosește programul existent Magic Rewards: 30 de stele pentru recomandarea confirmată după prima livrare eligibilă a prietenului, în locul voucherului recomandantului de 15 lei. Reducerea prietenului rămâne 15 lei. Stelele sunt înregistrate o singură dată; simpla distribuire a unui link nu confirmă o comandă.",
    "Urmărirea fără cont se deschide prin linkul personal din e-mailul comenzii. Linkurile private nu trebuie indexate, distribuite sau colectate. Instalarea aplicației administrative este disponibilă numai administratorilor autentificați; magazinul public rămâne accesibil în browser.",
    "Preferințele de monedă și accesibilitate sunt locale. EUR este doar afișare orientativă; plata și facturarea se fac în RON. Filtrele de colecție și disponibilitate se pot păstra pe dispozitiv, fără memorarea textului liber de căutare.",
    "",
    "## Produse publicate",
    ...products.map((product) =>
      link(
        product.name,
        productPath(product.slug),
        `${product.shortDescription || product.description} ${product.availability === "available" ? "Disponibilitatea și prețul actual sunt pe pagină." : "Verifică disponibilitatea actuală pe pagină."}`,
      ),
    ),
    "",
    "## Liste de URL-uri canonice",
    link("Index sitemapuri", "/sitemap.xml", "Pagini esențiale, produse publicate și ghiduri."),
    link("Sitemap text", "/sitemap.txt", "Aceleași pagini publice, într-o listă simplă."),
    "",
  ];
  return lines.join("\n");
}
