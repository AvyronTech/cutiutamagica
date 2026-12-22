import { productPhoto, journalEditorialPhoto } from "../media";
import type { JournalArticle } from "../types";

export const youAreMySunshine: JournalArticle = {
  id: "you-are-my-sunshine",
  theme: "povesti",
  tone: "sunshine",
  published: "2026-12-21",
  modified: "2026-12-22",
  order: 3,
  productId: "sunshine",
  hero: journalEditorialPhoto("you-are-my-sunshine"),
  shareImage: "/jurnal/partajare/you-are-my-sunshine-editorial-v2.jpg",
  cta: { kind: "product", productId: "sunshine" },
  related: ["pisicuta-si-luna", "atelierul-de-personalizare"],
  copy: {
    ro: {
      slug: "you-are-my-sunshine-un-dar-pentru-omul-tau",
      title: "You Are My Sunshine: un dar pentru omul care îți luminează ziua",
      seoTitle: "Cutiuța muzicală You Are My Sunshine: cui i se potrivește | Jurnalul Cutiuței",
      description:
        "Ce spune cutiuța muzicală You Are My Sunshine și cui i se potrivește: mesajul de sub capac, lemnul închis, melodia și câteva momente în care are rost să o dăruiești.",
      summary: "Ce transmite mesajul de sub capac și pentru cine este un dar potrivit.",
      intro:
        "Unele daruri vin cu o propoziție gata scrisă. La acest model, ea se află sub capac: „you are my sunshine”, lângă un soare care zâmbește. Rămâne de hotărât doar cui i-o spui.",
      heroAlt:
        "Cutiuța You Are My Sunshine deschisă, cu mesajul și soarele zâmbitor pe capac, lângă o ceașcă de ceai și mimoze în lumina dimineții",
      heroCaption: "Un gest de afecțiune în lumina dimineții. Scenă editorială ilustrativă.",
      shareText:
        "„You are my sunshine”, scris sub capac și cântat din manivelă. Pentru cine este darul acesta?",
      body: [
        { type: "h2", id: "mesajul", text: "O propoziție sub capac" },
        {
          type: "p",
          text: "Pe interiorul capacului, cuvintele sunt scrise ca de mână, în ton deschis pe lemn închis: „you are my sunshine”. Lângă ele, un soare mic, cu raze și cu un zâmbet. Nu este un mesaj solemn. Seamănă mai degrabă cu un bilet lăsat pe masă dimineața.",
        },
        {
          type: "p",
          text: "Aici e discreția unui cadou muzical: un mesaj direct, care spune că prezența cuiva a făcut o zi mai frumoasă. Îl poți oferi persoanei iubite, unei mame, unei surori ori unui prieten care a rămas aproape când ai avut nevoie.",
        },
        { type: "h2", id: "obiectul", text: "Cum arată obiectul" },
        {
          type: "p",
          text: "Cutiuța este din lemn închis la culoare, cu ornamente decorative pe laterale și cu mecanismul metalic la vedere. Închisă, arată pe capac un desen simetric, în ton deschis. Manivela iese din lateral și pune în mișcare melodia, fără baterii.",
        },
        {
          type: "figure",
          image: productPhoto("sunshine", 3, { focus: "50% 62%", aspect: "5 / 4" }),
          alt: "Cutiuța You Are My Sunshine închisă, din lemn închis, cu un desen simetric deschis la culoare pe capac",
          caption: "Închisă, cutiuța păstrează mesajul pentru momentul deschiderii.",
        },
        { type: "h2", id: "melodia", text: "Melodia poartă același nume" },
        {
          type: "p",
          text: "Modelul redă You Are My Sunshine. Cuvintele de sub capac și melodia spun, așadar, același lucru de două ori: o dată pentru ochi, o dată pentru urechi. Cine învârte manivela alege și ritmul, mai repede sau mai rar.",
        },
        { type: "h2", id: "pentru-cine", text: "Cui i se potrivește" },
        {
          type: "list",
          items: [
            "Partenerului sau partenerei, când vrei să spui ceva tandru fără un discurs.",
            "Unui părinte sau unui bunic, ca mulțumire pentru felul în care a fost acolo.",
            "Unui copil mare ori unui frate plecat de acasă, ca semn că lipsește.",
            "Unei prietene care a trecut printr-o perioadă grea și are nevoie de un gest cald.",
          ],
        },
        {
          type: "p",
          text: "Ține cont de un detaliu: este un obiect decorativ, de colecție, recomandat de la 14 ani. Nu este o jucărie pentru copii mici.",
        },
        { type: "h2", id: "cand", text: "Când are rost să o dăruiești" },
        {
          type: "p",
          text: "La aniversarea voastră, de ziua cuiva, ca semn de mulțumire după o perioadă grea sau la revederea cuiva plecat departe. Și într-o zi obișnuită, cutiuța poate fi începutul unei conversații. Un mesaj personal despre o amintire comună îi dă un sens pe care doar voi îl cunoașteți.",
        },
        {
          type: "figure",
          image: productPhoto("sunshine", 6, { focus: "50% 50%", aspect: "5 / 4" }),
          alt: "Cutiuța You Are My Sunshine deschisă, văzută dintr-o parte, cu manivela în față și un cadou cu fundă roșie în fundal",
          caption: "Văzută dintr-o parte: mesajul, mecanismul și manivela.",
        },
        {
          type: "facts",
          items: [
            { label: "Melodie", value: "You Are My Sunshine" },
            { label: "Lemn", value: "închis la culoare, cu ornamente decorative" },
            { label: "Dimensiuni", value: "aprox. 6,5 × 3,8 × 5 cm" },
            { label: "Mecanism", value: "metalic, vizibil, acționat de manivelă" },
            { label: "Vârstă", value: "obiect de colecție, 14+; nu este jucărie" },
          ],
        },
        {
          type: "note",
          text: "Câteva cuvinte scrise de tine, puse lângă cutiuță, fac darul și mai personal. Prețul și disponibilitatea sunt pe pagina modelului.",
        },
      ],
      cta: {
        eyebrow: "Modelul din această poveste",
        title: "You Are My Sunshine",
        text: "Deschide povestea, ascultă melodia și alege darul pentru omul tău.",
        label: "Vezi cutiuța",
      },
    },
    en: {
      slug: "you-are-my-sunshine-a-gift-for-your-person",
      title: "You Are My Sunshine: a gift for the person who brightens your day",
      seoTitle: "The You Are My Sunshine music box: who it suits | The Cutiuța Journal",
      description:
        "What the You Are My Sunshine music box says and who it suits: the words under the lid, the dark wood, the tune and a few moments when giving it makes sense.",
      summary: "What the words under the lid say, and who this gift is right for.",
      intro:
        "Some gifts arrive with the sentence already written. On this model it sits under the lid: “you are my sunshine”, next to a smiling sun. All that is left is deciding who you say it to.",
      heroAlt:
        "The You Are My Sunshine music box with its smiling sun and message, beside tea and mimosa flowers in the morning light",
      heroCaption: "A gesture of affection in the morning light. Illustrative editorial scene.",
      shareText:
        "“You are my sunshine”, written under the lid and played by hand. Who is this gift for?",
      body: [
        { type: "h2", id: "message", text: "A sentence under the lid" },
        {
          type: "p",
          text: "Inside the lid the words look handwritten, pale against dark wood: “you are my sunshine”. Beside them is a small sun with rays and a smile. It is not a solemn message. It is closer to a note left on the table in the morning.",
        },
        {
          type: "p",
          text: "That is the quiet charm of a musical gift: a direct message saying that someone’s presence made a day brighter. Give it to a partner, a mother, a sister or a friend who stayed close when you needed them.",
        },
        { type: "h2", id: "object", text: "What the object looks like" },
        {
          type: "p",
          text: "The box is dark wood with decorative ornament on the sides and the metal movement in view. Closed, the lid shows a symmetrical design in a pale tone. The crank sits at the side and sets the tune going, with no batteries.",
        },
        {
          type: "figure",
          image: productPhoto("sunshine", 3, { focus: "50% 62%", aspect: "5 / 4" }),
          alt: "The You Are My Sunshine box closed, in dark wood, with a pale symmetrical design on the lid",
          caption: "Closed, the box saves its message for the moment it is opened.",
        },
        { type: "h2", id: "melody", text: "The tune shares the name" },
        {
          type: "p",
          text: "This model plays You Are My Sunshine. So the words under the lid and the melody say the same thing twice: once for the eyes, once for the ears. Whoever turns the crank also chooses the pace, quicker or slower.",
        },
        { type: "h2", id: "who-for", text: "Who it suits" },
        {
          type: "list",
          items: [
            "A partner, when you want to say something tender without a speech.",
            "A parent or grandparent, as thanks for the way they were always there.",
            "A grown-up child or a sibling who has moved away, as a sign they are missed.",
            "A friend coming through a hard stretch who could use a warm gesture.",
          ],
        },
        {
          type: "p",
          text: "One detail to keep in mind: this is a decorative collectible recommended from age 14. It is not a toy for young children.",
        },
        { type: "h2", id: "when", text: "When to give it" },
        {
          type: "p",
          text: "For an anniversary, a birthday, a thank-you after a difficult time or a reunion with someone who has been away. On an ordinary day, the little box can also start a conversation. A personal note about a shared memory gives it a meaning only the two of you know.",
        },
        {
          type: "figure",
          image: productPhoto("sunshine", 6, { focus: "50% 50%", aspect: "5 / 4" }),
          alt: "The You Are My Sunshine box open, seen from an angle, with the crank in front and a gift tied with a red ribbon behind",
          caption: "Seen from an angle: the message, the movement and the crank.",
        },
        {
          type: "facts",
          items: [
            { label: "Tune", value: "You Are My Sunshine" },
            { label: "Wood", value: "dark, with decorative ornament" },
            { label: "Size", value: "approx. 6.5 × 3.8 × 5 cm" },
            { label: "Movement", value: "metal, visible, driven by the crank" },
            { label: "Age", value: "collectible, 14+; not a toy" },
          ],
        },
        {
          type: "note",
          text: "A few words in your own handwriting, placed next to the box, make the gift more personal still. Price and availability are on the model's page.",
        },
      ],
      cta: {
        eyebrow: "The model in this story",
        title: "You Are My Sunshine",
        text: "Open the story, hear the melody and choose a gift for your person.",
        label: "See the music box",
      },
    },
  },
};
