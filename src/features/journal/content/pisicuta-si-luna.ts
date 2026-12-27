import { productPhoto, journalEditorialPhoto } from "../media";
import type { JournalArticle } from "../types";

export const pisicutaSiLuna: JournalArticle = {
  id: "pisicuta-si-luna",
  theme: "povesti",
  tone: "kitten",
  published: "2026-12-21",
  modified: "2026-12-27",
  order: 2,
  productId: "kitten",
  hero: journalEditorialPhoto("pisicuta-si-luna"),
  shareImage: "/jurnal/partajare/pisicuta-si-luna-editorial-v2.jpg",
  cta: { kind: "product", productId: "kitten" },
  related: ["you-are-my-sunshine", "winter-is-coming"],
  copy: {
    ro: {
      slug: "pisicuta-si-luna-ilustratia-de-pe-capac",
      title: "Pisicuță și Lună: o mică poveste printre stele",
      seoTitle: "Pisicuță și Lună: cutiuța muzicală ilustrată | Jurnal",
      description:
        "Detaliile cutiuței muzicale Pisicuță și Lună: ilustrația colorată de sub capac, lemnul deschis cu ornamente, mecanismul la vedere și melodia Can’t Help Falling in Love.",
      summary:
        "Ilustrația de sub capac, ornamentele din lemn deschis și melodia Can’t Help Falling in Love.",
      intro:
        "La acest model, imaginea nu stă la exterior. Pisicuța și sfera ei luminoasă se află pe interiorul capacului, așa că apar abia când cutiuța se deschide. Restul obiectului este lemn deschis la culoare, cu ornamente mărunte.",
      heroAlt:
        "Cutiuța Pisicuță și Lună, cu pisicuța portocalie și sfera luminoasă pe capac, pe o pernă verde în lumina lunii",
      heroCaption: "Ilustrația de sub capac, într-o seară cu lună. Scenă editorială ilustrativă.",
      shareText:
        "O pisicuță, o lună cât o minge și melodia Can’t Help Falling in Love: detaliile cutiuței Pisicuță și Lună.",
      body: [
        { type: "h2", id: "ilustratia", text: "Ce descoperă un iubitor de pisici sub capac?" },
        {
          type: "p",
          text: "O pisicuță portocalie stă pe lăbuțele din spate și atinge o sferă plină de lumină, ca o lună coborâtă la îndemână. În jur sunt câțiva fluturi și un fundal întunecat, presărat cu stele. Culorile calde ale blăniței și strălucirea sferei ies în față tocmai pentru că fondul este închis.",
        },
        {
          type: "p",
          text: "Este o imagine tandră, fără text. Nu spune nimănui ce să simtă; lasă loc pentru povestea celui care o primește, fie că are o pisică portocalie acasă, fie că doar îi plac nopțile senine.",
        },
        { type: "h2", id: "lemnul", text: "Lemnul deschis și ornamentele" },
        {
          type: "p",
          text: "Corpul cutiuței este din lemn deschis la culoare, cu modele gravate. Pe laterale se repetă un ornament cu frunze și romburi, iar capacul închis poartă un desen simetric, ca o rozetă încadrată de un chenar. Îmbinările de la colțuri alternează tonuri deschise și închise.",
        },
        {
          type: "figure",
          image: productPhoto("kitten", 3, { focus: "50% 60%", aspect: "5 / 4" }),
          alt: "Cutiuța Pisicuță și Lună închisă, din lemn deschis, cu un desen simetric pe capac și ornamente pe laterale",
          caption: "Cu capacul lăsat, ilustrația rămâne o surpriză; se văd doar ornamentele.",
        },
        {
          type: "p",
          text: "Contrastul dintre exteriorul liniștit și imaginea colorată din interior este miezul acestui model. Pe raft pare un obiect decorativ din lemn. Deschisă, devine un mic tablou.",
        },
        { type: "h2", id: "mecanismul", text: "Sub ilustrație, mecanismul" },
        {
          type: "p",
          text: "Când ridici capacul, sub imagine apare mecanismul metalic: pieptenele, cilindrul cu știfturi și axul care duce la manivela din lateral. Rotești manivela și melodia pornește, fără baterii. Te oprești, se oprește și ea.",
        },
        {
          type: "figure",
          image: productPhoto("kitten", 6, { focus: "50% 55%", aspect: "5 / 4" }),
          alt: "Cutiuța Pisicuță și Lună văzută dintr-o parte, cu mecanismul metalic vizibil și manivela în lateral",
          caption: "Din lateral se văd bine mecanismul și manivela.",
        },
        { type: "h2", id: "melodia", text: "Melodia: Can’t Help Falling in Love" },
        {
          type: "p",
          text: "Melodia Can’t Help Falling in Love însoțește ilustrația de pe capac. Lumina lunii, curiozitatea pisicuței și linia melodică aduc împreună un sentiment de tandrețe. E un cadou firesc pentru un iubitor de pisici, pentru un prieten drag sau pentru cineva căruia îi simți lipsa. Rotește manivela în ritmul tău, chiar și cu capacul închis.",
        },
        {
          type: "facts",
          items: [
            { label: "Melodie", value: "Can’t Help Falling in Love" },
            { label: "Lemn", value: "deschis la culoare, cu modele gravate" },
            { label: "Dimensiuni", value: "aprox. 6,4 × 3,6 × 5 cm" },
            { label: "Funcționare", value: "mecanică, prin rotirea manuală a manivelei" },
            { label: "Vârstă", value: "obiect decorativ, de colecție, 14+; nu este jucărie" },
          ],
        },
        { type: "h2", id: "unde-sta", text: "Unde stă bine" },
        {
          type: "p",
          text: "Fiind mică, încape pe o noptieră, pe un birou sau pe un raft, lângă cărți. Lemnul deschis o face ușor de potrivit într-o cameră luminoasă. Dacă vrei ca ilustrația să se vadă, o poți lăsa cu capacul ridicat.",
        },
        {
          type: "note",
          text: "Pentru o amintire care să aibă locul ei, alege un mesaj scurt scris de tine și oferă cutiuța într-un moment de liniște.",
        },
      ],
      cta: {
        eyebrow: "Modelul din această poveste",
        title: "Pisicuță și Lună",
        text: "Privește ilustrația de aproape și ascultă melodia care însoțește povestea.",
        label: "Vezi cutiuța",
      },
    },
    en: {
      slug: "kitten-and-moon-the-picture-under-the-lid",
      title: "Kitten and Moon: a little story among the stars",
      seoTitle: "Kitten and Moon music box: lid artwork | Journal",
      description:
        "The details of the Kitten and Moon music box: the colour artwork under the lid, pale wood with fine ornament, an open mechanism and the melody Can’t Help Falling in Love.",
      summary:
        "The artwork under the lid, the pale ornamented wood and the melody Can’t Help Falling in Love.",
      intro:
        "On this model the picture is not on the outside. The kitten and its glowing sphere sit on the inside of the lid, so they only appear when the box is opened. Everything else is pale wood covered in fine ornament.",
      heroAlt:
        "The Kitten and Moon music box on a green cushion by a moonlit window, with the orange kitten and glowing sphere on its lid",
      heroCaption: "The artwork inside the lid on a moonlit evening. Illustrative editorial scene.",
      shareText:
        "A kitten, a moon the size of a ball and the melody Can’t Help Falling in Love: the Kitten and Moon music box in detail.",
      body: [
        { type: "h2", id: "artwork", text: "What will a cat lover find under the lid?" },
        {
          type: "p",
          text: "An orange kitten sits up on its hind legs and touches a sphere full of light, like a moon brought within reach. A few butterflies drift around it, against a dark background scattered with stars. The warm fur and the glow of the sphere come forward precisely because everything behind them is dark.",
        },
        {
          type: "p",
          text: "It is a gentle image with no words on it. It does not tell anyone how to feel; it leaves room for the story of the person receiving it, whether they share a home with a ginger cat or simply love a clear night sky.",
        },
        { type: "h2", id: "wood", text: "Pale wood, fine ornament" },
        {
          type: "p",
          text: "The body is made of light-coloured wood with engraved patterns. The sides repeat a motif of leaves and diamonds, and the closed lid carries a symmetrical design, a kind of rosette inside a border. The corner joints alternate light and dark tones.",
        },
        {
          type: "figure",
          image: productPhoto("kitten", 3, { focus: "50% 60%", aspect: "5 / 4" }),
          alt: "The Kitten and Moon box closed, in pale wood, with a symmetrical design on the lid and ornament on the sides",
          caption: "With the lid down the picture stays a surprise; only the ornament shows.",
        },
        {
          type: "p",
          text: "That contrast between a calm exterior and a colourful interior is the heart of this model. On a shelf it reads as a decorative wooden object. Open, it becomes a small painting.",
        },
        { type: "h2", id: "mechanism", text: "Beneath the picture, the movement" },
        {
          type: "p",
          text: "Lift the lid and the metal movement appears under the image: the comb, the pinned cylinder and the shaft leading to the crank at the side. Turn the crank and the tune starts, with no batteries. Stop, and it stops with you.",
        },
        {
          type: "figure",
          image: productPhoto("kitten", 6, { focus: "50% 55%", aspect: "5 / 4" }),
          alt: "The Kitten and Moon box seen from an angle, with the metal movement visible and the crank at the side",
          caption: "From the side, the movement and the crank are easy to see.",
        },
        { type: "h2", id: "melody", text: "The tune: Can’t Help Falling in Love" },
        {
          type: "p",
          text: "Can’t Help Falling in Love accompanies the artwork under the lid. Moonlight, the curious kitten and the familiar tune together evoke a feeling of tenderness. It makes a thoughtful gift for a cat lover, a dear friend or someone you miss. Turn the crank at your own pace, even with the lid closed.",
        },
        {
          type: "facts",
          items: [
            { label: "Tune", value: "Can’t Help Falling in Love" },
            { label: "Wood", value: "light-coloured, with engraved patterns" },
            { label: "Size", value: "approx. 6.4 × 3.6 × 5 cm" },
            { label: "How it works", value: "mechanical, by turning the crank by hand" },
            { label: "Age", value: "decorative collectible, 14+; not a toy" },
          ],
        },
        { type: "h2", id: "where", text: "Where it sits well" },
        {
          type: "p",
          text: "Being small, it fits on a bedside table, a desk or a shelf beside books. The pale wood is easy to place in a bright room. If you want the picture on display, simply leave the lid up.",
        },
        {
          type: "note",
          text: "For a memory with a place of its own, add a short note in your own words and give the box in a quiet moment.",
        },
      ],
      cta: {
        eyebrow: "The model in this story",
        title: "Kitten and Moon",
        text: "See the artwork up close and listen to the tune that accompanies the story.",
        label: "See Kitten and Moon",
      },
    },
  },
};
