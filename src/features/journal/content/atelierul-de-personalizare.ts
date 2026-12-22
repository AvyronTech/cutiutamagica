import { journalEditorialPhoto } from "../media";
import type { JournalArticle } from "../types";

export const atelierulDePersonalizare: JournalArticle = {
  id: "atelierul-de-personalizare",
  theme: "magazin",
  tone: "workshop",
  published: "2026-12-21",
  modified: "2026-12-22",
  order: 4,
  hero: journalEditorialPhoto("atelierul-de-personalizare"),
  shareImage: "/jurnal/partajare/atelierul-de-personalizare-editorial-v2.jpg",
  toc: true,
  cta: { kind: "workshop" },
  related: ["cum-alegi-un-easybox", "you-are-my-sunshine"],
  copy: {
    ro: {
      slug: "ce-poti-alege-in-atelierul-de-personalizare",
      title: "Ce poți alege în Atelierul de personalizare",
      seoTitle: "Atelierul de personalizare: ce poți alege, pas cu pas | Jurnalul Cutiuței",
      description:
        "Un tur al Atelierului de personalizare: culoarea lemnului, melodia, imaginea de pe capac, descrierea pentru atelier, previzualizarea 3D și rezumatul configurației.",
      summary: "Cum transformi o fotografie și o melodie preferată într-un dar cu poveste proprie.",
      intro:
        "O fotografie dintr-o călătorie, o imagine de familie sau cântecul pe care îl asociezi cu o persoană dragă pot deveni începutul unei cutiuțe muzicale personale. În Atelier alegi corpul, melodia și imaginea, apoi vezi cum se întâlnesc în configurator.",
      heroAlt:
        "Cutiuță muzicală bej cu o fotografie de munte pe capac, lângă mostre de lemn și fotografii pe masa de atelier",
      heroCaption: "Exemplu ilustrativ de personalizare cu fotografie, realizat pentru articol.",
      shareText:
        "Lemnul, melodia, imaginea de pe capac: ce poți alege în Atelierul de personalizare Cutiuța Magică.",
      body: [
        { type: "h2", id: "lemnul", text: "1. Lemnul: bej sau negru" },
        {
          type: "p",
          text: "Prima alegere este corpul cutiuței. Atelierul propune lemn bej sau lemn negru, în secțiunea „Corpul cutiuței”. Culoarea schimbă mult felul în care arată imaginea de pe capac, așa că merită să te uiți la previzualizare cu ambele variante.",
        },
        { type: "h2", id: "melodia", text: "2. Melodia, cu audiție" },
        {
          type: "p",
          text: "Alege melodia care îți amintește de destinatar și ascultă fragmentul atunci când este disponibil. Opțiunile afișate în Atelier reflectă mecanismele pe care le poți selecta în acel moment.",
        },
        { type: "h2", id: "imaginea", text: "3. Imaginea de pe capac" },
        {
          type: "p",
          text: "Imaginea poate porni de la o amintire personală sau din colecția atelierului. Ai următoarele posibilități, în funcție de opțiunile afișate:",
        },
        {
          type: "list",
          items: [
            "Fotografia ta: o încarci, apoi o poți roti, mări și deplasa până când încadrarea îți place.",
            "O imagine din colecția atelierului, dacă vrei să încerci un desen gata făcut.",
            "„Design realizat în atelier”: în locul unei fotografii descrii în cuvinte compoziția dorită, iar atelierul lucrează după specificațiile confirmate acolo.",
          ],
        },
        {
          type: "p",
          text: "Secțiunea principală se numește „Imaginea interioară” și privește interiorul capacului. Pentru unele configurații, pagina afișează și un câmp separat pentru imaginea de pe exterior.",
        },
        { type: "h2", id: "previzualizarea", text: "4. Previzualizarea 3D" },
        {
          type: "p",
          text: "Pe măsură ce alegi, cutiuța se actualizează într-o previzualizare 3D. O poți extinde, poți deschide capacul și poți vedea cum stă imaginea pe lemnul ales. Este cel mai bun loc în care să verifici dacă un chip nu a rămas prea aproape de margine.",
        },
        {
          type: "note",
          text: "Previzualizarea este o reprezentare pe ecran. Te ajută să verifici încadrarea și combinația de culori; obiectul real poate arăta ușor diferit.",
        },
        { type: "h2", id: "detalii", text: "5. Detalii de atelier" },
        {
          type: "p",
          text: "În „Detalii de atelier” găsești opțiunile suplimentare disponibile pentru configurația aleasă. Fiecare detaliu selectat și costul său sunt reflectate în rezumat, pentru ca darul să fie exact cum îl dorești.",
        },
        { type: "h2", id: "rezumatul", text: "6. Rezumatul: „Configurația ta”" },
        {
          type: "p",
          text: "La final, pagina strânge totul într-un rezumat: ce imagine ai ales pentru interior, prețul cutiuței personalizate, opțiunile adăugate și subtotalul. Dedesubt apar tarife orientative de transport, iar tariful final se stabilește după ce alegi livrarea.",
        },
        {
          type: "p",
          text: "Confirmă alegerile înainte de comandă și folosește pașii de livrare și plată afișați în configurator. Dacă ai nevoie de mai mult timp, salvează personalizarea folosind opțiunea disponibilă pe pagină și revino când ești pregătit.",
        },
        { type: "h2", id: "inainte", text: "Înainte să începi" },
        {
          type: "list",
          items: [
            "Pregătește fotografia originală, nu o captură de ecran.",
            "Hotărăște-te la o melodie ascultând-o, nu doar citindu-i numele.",
            "Dacă darul trebuie să ajungă la o dată anume, citește și pagina despre livrare înainte de a comanda.",
          ],
        },
      ],
      cta: {
        eyebrow: "Încearcă-l singur",
        title: "Atelierul de personalizare",
        text: "Alege lemnul, ascultă melodiile și așază imaginea pe capac.",
        label: "Descoperă Atelierul",
      },
    },
    en: {
      slug: "what-you-can-choose-in-the-personalisation-workshop",
      title: "What you can choose in the Personalisation Workshop",
      seoTitle: "The Personalisation Workshop: your choices, step by step | The Cutiuța Journal",
      description:
        "A tour of the Personalisation Workshop: wood colour, tune, the picture on the lid, a written brief for the workshop, the 3D preview and the summary of your design.",
      summary:
        "How to turn a photograph and a favourite melody into a gift with a story of its own.",
      intro:
        "A photograph from a trip, a family picture or a song that reminds you of someone dear can be the starting point for your own music box. In the Workshop you choose the body, tune and picture, then see them come together in the configurator.",
      heroAlt:
        "A beige music box with a mountain photograph on its lid, beside wood samples and photographs on a workshop table",
      heroCaption: "Illustrative example of photo personalisation created for the article.",
      shareText:
        "Wood, tune, picture on the lid: what you can choose in the Cutiuța Magică Personalisation Workshop.",
      body: [
        { type: "h2", id: "wood", text: "1. The wood: beige or black" },
        {
          type: "p",
          text: "The first choice is the body of the box. The Workshop offers beige wood or black wood. The colour changes how the picture on the lid reads, so it is worth checking the preview with both.",
        },
        { type: "h2", id: "tune", text: "2. The tune, with a listen" },
        {
          type: "p",
          text: "Pick the tune that reminds you of the recipient, and listen to the sample where available. The options shown in the Workshop reflect the mechanisms you can select at that moment.",
        },
        { type: "h2", id: "picture", text: "3. The picture on the lid" },
        {
          type: "p",
          text: "Your image can begin with a personal memory or a design from the Workshop. These are the possibilities, depending on the options shown:",
        },
        {
          type: "list",
          items: [
            "Your own photograph: upload it, then rotate, zoom and move it until the framing feels right.",
            "An image from the Workshop's collection, if you would rather try a ready-made design.",
            "A design made in the workshop: instead of a photograph you describe the composition in words, and the workshop works from the brief you confirm there.",
          ],
        },
        {
          type: "p",
          text: "The main section concerns the inside of the lid. For some configurations the page also shows a separate field for a picture on the outside.",
        },
        { type: "h2", id: "preview", text: "4. The 3D preview" },
        {
          type: "p",
          text: "As you choose, the box updates in a 3D preview. You can expand it, open the lid and see how the picture sits on the wood you picked. It is the best place to check that a face has not ended up too close to the edge.",
        },
        {
          type: "note",
          text: "The preview is an on-screen representation. It helps you check framing and colour combinations; the real object may look slightly different.",
        },
        { type: "h2", id: "extras", text: "5. Workshop details" },
        {
          type: "p",
          text: "Workshop details shows the extras available for your chosen design. Each selected detail and its cost appears in the summary, so you can prepare the gift as you wish.",
        },
        { type: "h2", id: "summary", text: "6. The summary of your design" },
        {
          type: "p",
          text: "At the end the page gathers everything into a summary: the picture you chose for the inside, the price of the personalised box, any extras and the subtotal. Below that come indicative shipping rates; the final rate is set once you choose a delivery method.",
        },
        {
          type: "p",
          text: "Confirm your choices before ordering, then follow the delivery and payment steps shown in the configurator. If you need longer, use the save option offered on the page and return when you are ready.",
        },
        { type: "h2", id: "before", text: "Before you start" },
        {
          type: "list",
          items: [
            "Have the original photograph ready, not a screenshot.",
            "Settle on a tune by listening to it, not just by reading its name.",
            "If the gift has to arrive by a certain date, read the delivery page as well before you order.",
          ],
        },
      ],
      cta: {
        eyebrow: "Try it yourself",
        title: "The Personalisation Workshop",
        text: "Pick the wood, listen to the tunes and place your picture on the lid.",
        label: "Discover the Workshop",
      },
    },
  },
};
