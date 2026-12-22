import { productPhoto, journalEditorialPhoto } from "../media";
import type { JournalArticle } from "../types";

export const catDeMicaEOCutiuta: JournalArticle = {
  id: "cat-de-mica-e-o-cutiuta",
  theme: "atelier",
  tone: "pumpkin",
  published: "2026-12-21",
  modified: "2026-12-22",
  order: 6,
  hero: journalEditorialPhoto("dimensiuni"),
  shareImage: "/jurnal/partajare/dimensiuni-editorial-v2.jpg",
  cta: { kind: "product", productId: "halloween" },
  related: ["winter-is-coming", "cum-alegi-un-easybox"],
  copy: {
    ro: {
      slug: "cat-de-mica-e-de-fapt-o-cutiuta-muzicala",
      title: "Cât de mică e, de fapt, o cutiuță muzicală?",
      seoTitle: "Cât de mică e o cutiuță muzicală? Dimensiuni reale | Jurnalul Cutiuței",
      description:
        "Dimensiunile reale ale unei cutiuțe muzicale cu manivelă, pe exemplul modelului Halloween: 6,4 × 3,8 × 5 cm, comparate cu un card bancar.",
      summary: "Trei cifre, o comparație cu un card bancar și locurile în care încape.",
      intro:
        "În fotografii, o cutiuță muzicală pare adesea mai mare decât este. Pe scurt: modelul Halloween măsoară 6,4 × 3,8 × 5 cm. Pe masă ocupă mai puțin loc decât un card bancar. Mai jos, cifrele pe rând și ce înseamnă ele când o ții în mână.",
      heroAlt:
        "Cutiuța muzicală Halloween deschisă, lângă o ceașcă și un creion, pe un birou din lemn",
      heroCaption:
        "Modelul Halloween, alături de obiecte de zi cu zi pentru orientare vizuală. Scenă editorială ilustrativă.",
      shareText: "6,4 × 3,8 × 5 cm: cât de mică e, de fapt, o cutiuță muzicală cu manivelă.",
      body: [
        { type: "h2", id: "cifrele", text: "Cele trei cifre" },
        {
          type: "p",
          text: "Ca reper, cutiuța Halloween măsoară aproximativ 6,4 × 3,8 × 5 cm. Trei dimensiuni care îți permit să îți imaginezi cum încape lângă cărțile preferate sau cum se simte în palmă.",
        },
        {
          type: "size",
          width: "6,4 cm",
          depth: "3,8 cm",
          height: "5 cm",
          caption:
            "Schemă desenată după dimensiunile din fișa modelului Halloween. Nu este la scară pe ecran.",
        },
        { type: "h2", id: "comparatie", text: "Lângă un card bancar" },
        {
          type: "p",
          text: "Un card bancar obișnuit are aproximativ 8,6 × 5,4 cm. Așezată pe masă, cutiuța acoperă 6,4 × 3,8 cm, deci mai puțin decât cardul, pe ambele laturi. Înălțimea ei, 5 cm, este puțin mai mică decât latura scurtă a cardului.",
        },
        {
          type: "p",
          text: "Cu alte cuvinte, dacă ai un card la îndemână, ai și un reper bun: cutiuța este mai scurtă și mai îngustă decât el și cam la fel de înaltă cât este cardul de lat.",
        },
        { type: "h2", id: "loc", text: "Unde încape" },
        {
          type: "p",
          text: "La asemenea dimensiuni, își găsește loc pe un raft cu cărți, pe marginea unui birou, pe o noptieră sau într-un colț de vitrină. Poate rămâne la îndemână și îți poate oferi un răgaz muzical între două activități.",
        },
        {
          type: "figure",
          image: productPhoto("halloween", 5, { focus: "50% 58%", aspect: "5 / 4" }),
          alt: "Cutiuța muzicală Halloween închisă, din lemn închis, cu manivela în lateral, între dovleci și cărți",
          caption: "Închisă, cutiuța este un volum compact; manivela iese puțin în lateral.",
        },
        { type: "h2", id: "manivela", text: "Manivela și capacul cer puțin loc în plus" },
        {
          type: "p",
          text: "Cifrele descriu corpul cutiuței. Manivela iese în lateral și are nevoie de loc ca să se rotească, iar capacul se ridică atunci când vrei să vezi mecanismul. Lasă câțiva centimetri liberi în dreapta și deasupra, mai ales dacă o așezi între cărți.",
        },
        { type: "h2", id: "de-ce", text: "De ce contează mărimea" },
        {
          type: "p",
          text: "Pentru că schimbă felul în care o dăruiești. Un obiect atât de mic poate încăpea într-un ambalaj compact, cu mecanismul protejat. Iar cine o primește nu trebuie să îi caute un loc: o poate ține aproape, acolo unde lucrează sau citește.",
        },
        {
          type: "note",
          text: "Celelalte modele au dimensiuni apropiate, dar nu identice. Verifică cifrele din fișa fiecărui model înainte să comanzi.",
        },
      ],
      cta: {
        eyebrow: "Modelul folosit ca exemplu",
        title: "Halloween",
        text: "Vezi fotografia cu dimensiunile, galeria și disponibilitatea pe pagina modelului.",
        label: "Vezi cutiuța",
      },
    },
    en: {
      slug: "how-small-is-a-music-box-really",
      title: "How small is a music box, really?",
      seoTitle: "How small is a hand-cranked music box? Real dimensions | The Cutiuța Journal",
      description:
        "The real size of a hand-cranked music box, using the Halloween model as the example: 6.4 × 3.8 × 5 cm, compared with a bank card.",
      summary: "Three numbers, a comparison with a bank card and the places it fits.",
      intro:
        "In photographs a music box often looks bigger than it is. The short answer: the Halloween model measures 6.4 × 3.8 × 5 cm. On a table it takes up less room than a bank card. Below are the numbers one by one, and what they mean in the hand.",
      heroAlt: "The Halloween music box open beside a teacup and pencil on a wooden desk",
      heroCaption:
        "The Halloween model beside everyday objects for visual context. Illustrative editorial scene.",
      shareText: "6.4 × 3.8 × 5 cm: how small a hand-cranked music box really is.",
      body: [
        { type: "h2", id: "numbers", text: "The three numbers" },
        {
          type: "p",
          text: "As a reference, the Halloween music box measures approximately 6.4 × 3.8 × 5 cm. Three dimensions that help you imagine how it fits beside your favourite books or feels in your palm.",
        },
        {
          type: "size",
          width: "6.4 cm",
          depth: "3.8 cm",
          height: "5 cm",
          caption:
            "Diagram drawn from the dimensions in the Halloween model's listing. Not to scale on screen.",
        },
        { type: "h2", id: "comparison", text: "Next to a bank card" },
        {
          type: "p",
          text: "A standard bank card is roughly 8.6 × 5.4 cm. Standing on a table, the box covers 6.4 × 3.8 cm, so less than the card on both sides. Its height, 5 cm, is slightly less than the short edge of the card.",
        },
        {
          type: "p",
          text: "In other words, if you have a card within reach you have a good yardstick: the box is shorter and narrower than the card, and about as tall as the card is wide.",
        },
        { type: "h2", id: "place", text: "Where it fits" },
        {
          type: "p",
          text: "At that size it finds a place on a bookshelf, the edge of a desk, a bedside table or a corner of a display cabinet. You can keep it within reach for a musical pause between activities.",
        },
        {
          type: "figure",
          image: productPhoto("halloween", 5, { focus: "50% 58%", aspect: "5 / 4" }),
          alt: "The Halloween music box closed, in dark wood, with the crank at the side, among pumpkins and books",
          caption: "Closed, the box is a compact block; the crank sticks out a little at the side.",
        },
        { type: "h2", id: "crank", text: "The crank and the lid need a little extra room" },
        {
          type: "p",
          text: "The numbers describe the body of the box. The crank sticks out at the side and needs room to turn, and the lid lifts when you want to see the movement. Leave a few centimetres free to the right and above, especially if you stand it between books.",
        },
        { type: "h2", id: "why", text: "Why size matters" },
        {
          type: "p",
          text: "Because it changes how you give it. Something this small fits into compact gift packaging, with its mechanism protected. And whoever receives it does not have to find it a spot: they can keep it close, wherever they work or read.",
        },
        {
          type: "note",
          text: "The other models are close in size but not identical. Check the figures in each model's listing before you order.",
        },
      ],
      cta: {
        eyebrow: "The model used as the example",
        title: "Halloween",
        text: "See the photograph with the dimensions, the gallery and availability on the model's page.",
        label: "See the music box",
      },
    },
  },
};
