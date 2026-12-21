import { productPhoto } from "../media";
import type { JournalArticle } from "../types";

const bottom = { focus: "50% 100%", aspect: "16 / 15" };
const closed = { focus: "50% 100%", aspect: "8 / 7" };

export const winterIsComing: JournalArticle = {
  id: "winter-is-coming",
  theme: "povesti",
  tone: "winter",
  published: "2026-12-21",
  order: 1,
  productId: "got-winter",
  // Decupaj fără ornamentul de sus al fotografiei din magazin.
  hero: { src: "/jurnal/hero-desktop.webp", width: 1120, height: 1050, focus: "50% 60%" },
  shareImage: "/jurnal/partajare/winter-is-coming.jpg",
  toc: true,
  sources: [
    {
      url: "https://georgerrmartin.com/grrm_merch/game-of-thrones-house-stark-poster-11x17/",
      label: "George R. R. Martin — House Stark",
    },
    {
      url: "https://www.hbomax.com/tc/en/show/4f6b4985-2dc9-4ab6-ac79-d60f0860b0ac/s1/e1-winter-is-coming/83eca32a-12d2-4e05-8245-e17855c9e390",
      label: "HBO — Game of Thrones, S1 E1",
    },
    {
      url: "https://www.sky.com/watch/game-of-thrones/season-1-guide",
      label: "Sky — Game of Thrones, Season 1",
    },
  ],
  cta: { kind: "product", productId: "got-winter" },
  related: ["pisicuta-si-luna", "cat-de-mica-e-o-cutiuta"],
  copy: {
    ro: {
      slug: "winter-is-coming-lupul-si-lemnul-negru",
      title: "Winter Is Coming: Casa Stark, lupul Nordului și melodia unei lumi",
      seoTitle: "Winter Is Coming: semnificația Casei Stark | Jurnalul Cutiuței",
      description:
        "Descoperă simbolurile Casei Stark din Game of Thrones, semnificația devizei Winter Is Coming și povestea cutiuței muzicale care poartă ecoul Nordului.",
      summary:
        "Ce leagă deviza Casei Stark, lupul din Winterfell și melodia care a făcut Westeros de neuitat.",
      intro:
        "Există lumi în care trei cuvinte sunt suficiente ca să-ți aduci aminte de tot. Pentru generații de spectatori ai serialului Game of Thrones, Winter Is Coming înseamnă Nordul, zidurile din Winterfell și familia Stark. Povestea acestei cutiuțe începe cu simbolurile din Westeros și continuă cu o melodie pe care o aduci la viață cu mâna ta.",
      heroAlt:
        "Cutiuța muzicală Winter Is Coming deschisă, din lemn negru, cu lupul pe panoul din față, lângă o lumânare și cărți vechi",
      heroCaption: "Winter Is Coming, cu capacul ridicat. Fotografie din galeria modelului.",
      shareText:
        "Un lup, trei cuvinte și o manivelă: cutiuța muzicală Winter Is Coming, privită de aproape.",
      body: [
        { type: "h2", id: "casa-stark", text: "Casa Stark și moștenirea Nordului" },
        {
          type: "p",
          text: "În universul creat de George R. R. Martin, Casa Stark își are reședința la Winterfell, fortăreața îndelung legată de conducătorii Nordului. Contrastul dintre această lume rece, aspră și curțile sudice, în care alianțele se pot schimba într-o singură conversație, conferă Nordului o identitate aparte. Povestea familiei este și o poveste despre datoria față de cei apropiați, alegeri grele și prețul loialității.",
        },
        {
          type: "p",
          text: "Încă din episodul de debut al serialului, intitulat chiar Winter Is Coming, îl întâlnim pe Eddard (Ned) Stark la Winterfell, în timp ce primește vești neliniștitoare de dincolo de liniștea aparentă a vieții de familie. Sosirea regelui Robert schimbă direcția poveștii. Pentru cititor ori spectator, momentul are farmecul începutului: încă nu știm toate drumurile pe care le vor urma personajele, dar semnele lumii lor sunt deja acolo.",
        },
        { type: "h2", id: "lupul", text: "De ce lupul este un simbol atât de puternic" },
        {
          type: "p",
          text: "Simbolul heraldic al Casei Stark este lupul cenușiu uriaș, direwolf. În primul episod, întâlnirea copiilor familiei cu puii acestor animale leagă emblema de experiența lor personală. Fiecare poveste se construiește în jurul unei relații, iar lupul devine un semn al apartenenței la aceeași casă.",
        },
        {
          type: "p",
          text: "Lupul poate sugera instinct, solidaritate și rezistență. În lectura noastră, este și imaginea unei familii care trebuie să rămână unită atunci când lumea din jur se schimbă. De aceea un contur simplu al animalului poate evoca atât de multe amintiri unui fan, chiar și în absența unui portret al personajelor.",
        },
        { type: "h2", id: "deviza", text: "Ce înseamnă cu adevărat Winter Is Coming" },
        {
          type: "p",
          text: "Deviza Casei Stark, Winter Is Coming, poate fi tradusă prin „Vine iarna”. În Westeros, anotimpurile au durate incerte, iar iarna poate însemna ani de lipsuri și pericole. În aceste condiții, cele trei cuvinte sunt o chemare la pregătire, cumpătare și vigilență. Ele aduc aminte că liniștea de azi merită prețuită și că deciziile luate la timp contează.",
        },
        {
          type: "p",
          text: "Această idee explică de ce deviza a rămas în memoria publicului și dincolo de serial. Poate fi citită și ca o invitație la perseverență: să păstrezi ce contează, să îți amintești cine ești și să privești cu luciditate spre viitor. Este o interpretare a temelor poveștii, pe care fiecare fan o poate simți în felul său.",
        },
        { type: "h2", id: "inchisa", text: "Simbolurile Casei Stark pe lemnul cutiuței" },
        {
          type: "p",
          text: "Cu capacul lăsat, cutiuța este un volum mic de lemn negru. Pe capac se citește numele Game of Thrones, iar pe panoul din față apare capul de lup, desenat într-un ton deschis care se desprinde limpede de fondul închis.",
        },
        {
          type: "p",
          text: "Colțurile păstrează îmbinările la vedere, iar manivela iese din lateral. Nimic nu este ascuns: înțelegi din prima privire că obiectul se pune în mișcare cu mâna.",
        },
        {
          type: "figure",
          image: productPhoto("got-winter", 3, closed),
          alt: "Cutiuța Winter Is Coming închisă, cu numele Game of Thrones pe capac și lupul pe panoul din față",
          caption: "Cu capacul lăsat: numele pe capac, lupul pe față, manivela în lateral.",
        },
        { type: "h2", id: "trei-cuvinte", text: "Trei cuvinte sub capac" },
        {
          type: "p",
          text: "Mesajul care dă numele modelului nu se vede de la început. Apare abia când ridici capacul: „Winter Is Coming”, scris cu litere mari pe interiorul lui, așezat ca un mic afiș deasupra mecanismului.",
        },
        {
          type: "p",
          text: "De aici vine o parte din farmecul modelului. Cine îl primește descoperă întâi lupul, apoi cuvintele, apoi sunetul. Sunt trei momente scurte, în ordinea în care se deschide orice cutie.",
        },
        { type: "h2", id: "mecanism", text: "Mecanismul rămâne la vedere" },
        {
          type: "p",
          text: "Sub capac nu este un compartiment de depozitare. Acolo se află mecanismul muzical: un pieptene metalic, un cilindru cu știfturi și axul manivelei. Când rotești, cilindrul atinge lamelele pieptenelui și melodia pornește, fără baterii.",
        },
        {
          type: "p",
          text: "Ritmul îl dai tu. O rotire liniștită lasă notele să se audă una câte una; o rotire grăbită le strânge. Cutiuța cântă doar cât timp miști manivela, așa că melodia se oprește exact când te oprești și tu.",
        },
        {
          type: "figure",
          image: productPhoto("got-winter", 1, bottom),
          alt: "Cutiuța Winter Is Coming deschisă, cu mecanismul metalic vizibil sub capacul cu mesaj",
          caption: "Capacul ridicat lasă la vedere pieptenele, cilindrul și axul manivelei.",
        },
        { type: "h2", id: "melodie", text: "Melodia: tema principală Game of Thrones" },
        {
          type: "p",
          text: "Modelul redă tema principală Game of Thrones. Pe un mecanism cu manivelă, o temă cunoscută sună altfel decât în amintire: mai mică, mai apropiată, cu fiecare notă ciupită pe rând. Tema readuce în minte atmosfera unei lumi de fortărețe și drumuri lungi, înainte ca povestea să reînceapă în imaginația ta. Poți asculta fragmentul pe pagina cutiuței, apoi încerca propriul ritm.",
        },
        { type: "h2", id: "loc", text: "Unde își găsește locul" },
        {
          type: "p",
          text: "Este un obiect decorativ de colecție pentru raftul cu cărți fantasy, o vitrină cu obiecte îndrăgite ori biroul la care îți iei un răgaz între două proiecte. Culoarea închisă și gravurile îl așază firesc printre coperți vechi și hărți.",
        },
        {
          type: "facts",
          items: [
            { label: "Melodie", value: "Game of Thrones — Main Theme" },
            { label: "Lemn", value: "negru, cu desen în ton deschis" },
            { label: "Dimensiuni", value: "aprox. 6,5 × 4 × 5 cm" },
            { label: "Funcționare", value: "mecanică, prin rotirea manivelei" },
            { label: "Vârstă", value: "obiect decorativ, de colecție, 14+; nu este jucărie" },
          ],
        },
        { type: "h2", id: "pentru-cine", text: "Cui i se potrivește" },
        {
          type: "p",
          text: "Este potrivită pentru cineva care a urmărit serialul, citește romanele fantasy, adună obiecte cu semnificație sau își amintește serile petrecute discutând despre Westeros. La o aniversare, un schimb de cadouri ori o vizită la un vechi prieten, lupul și melodia îi vor spune că ai ținut minte lumea lui preferată.",
        },
        {
          type: "note",
          text: "Înainte să alegi darul, deschide galeria modelului și ascultă melodia. Acolo găsești și disponibilitatea actuală.",
        },
      ],
      cta: {
        eyebrow: "Modelul din această poveste",
        title: "Winter Is Coming",
        text: "Ascultă ecoul Nordului și descoperă detaliile cutiuței cu lup și manivelă.",
        label: "Vezi cutiuța",
      },
    },
    en: {
      slug: "winter-is-coming-the-wolf-and-the-black-wood",
      title: "Winter Is Coming: House Stark, the wolf of the North and a familiar melody",
      seoTitle: "Winter Is Coming: the meaning of House Stark | The Cutiuța Journal",
      description:
        "Discover the symbolism of House Stark in Game of Thrones, the meaning behind Winter Is Coming and the wooden music box that recalls the world of the North.",
      summary:
        "The words of House Stark, the wolf of Winterfell and the melody that made Westeros unforgettable.",
      intro:
        "Some fictional worlds come back to us in just three words. For generations of Game of Thrones viewers, Winter Is Coming evokes the North, the walls of Winterfell and the Stark family. The story of this music box begins with the symbols of Westeros and continues with a melody you bring to life by hand.",
      heroAlt:
        "The Winter Is Coming music box in black wood, lid open, with the wolf on the front panel, beside a candle and old books",
      heroCaption: "Winter Is Coming with the lid raised. Photograph from the model's gallery.",
      shareText:
        "A wolf, three words and a hand crank: the Winter Is Coming music box, seen up close.",
      body: [
        { type: "h2", id: "house-stark", text: "House Stark and the legacy of the North" },
        {
          type: "p",
          text: "In the world created by George R. R. Martin, House Stark is seated at Winterfell, the fortress long associated with the rulers of the North. The contrast between this harsh, cold realm and the southern courts, where alliances can change in a single conversation, gives the North its distinctive character. The family’s story also explores duty to loved ones, difficult choices and the price of loyalty.",
        },
        {
          type: "p",
          text: "The series premiere, itself called Winter Is Coming, introduces Eddard (Ned) Stark at Winterfell as unsettling news reaches him beyond the apparent calm of family life. King Robert’s arrival shifts the direction of the story. For a reader or viewer, there is a particular charm to this beginning: we do not yet know where the characters’ journeys will take them, but the signs of their world are already there.",
        },
        { type: "h2", id: "wolf", text: "Why the wolf is such a powerful symbol" },
        {
          type: "p",
          text: "House Stark’s heraldic emblem is the grey direwolf. In the first episode, the family’s children encounter a litter of these creatures, connecting the emblem with their own lives. Each story grows around a relationship, and the wolf becomes a sign of belonging to the same house.",
        },
        {
          type: "p",
          text: "The wolf can evoke instinct, solidarity and resilience. In our reading, it also represents a family that must hold together as the world around them changes. That is why a simple outline of the animal can stir so many memories for a fan, even without a portrait of the characters.",
        },
        { type: "h2", id: "words", text: "What Winter Is Coming really means" },
        {
          type: "p",
          text: "House Stark’s words, Winter Is Coming, carry particular weight in Westeros, where the length of the seasons is uncertain and winter may bring years of scarcity and danger. They are a call for preparation, restraint and vigilance. They remind us to value the calm we have today and to make timely decisions.",
        },
        {
          type: "p",
          text: "That idea helps explain why the words have stayed with audiences beyond the series. They can also be read as an invitation to perseverance: to protect what matters, remember who you are and face the future with clarity. It is an interpretation of the story’s themes that every fan may feel in their own way.",
        },
        { type: "h2", id: "closed", text: "The symbols of the North, engraved in wood" },
        {
          type: "p",
          text: "With the lid down, the box is a small block of black wood. The lid carries the Game of Thrones name and the front panel a wolf's head, drawn in a pale tone that stands out cleanly against the dark surface.",
        },
        {
          type: "p",
          text: "The corner joints are left visible and the crank sits out to one side. Nothing is hidden: one glance tells you this is an object you set in motion by hand.",
        },
        {
          type: "figure",
          image: productPhoto("got-winter", 3, closed),
          alt: "The Winter Is Coming box closed, with the Game of Thrones name on the lid and the wolf on the front panel",
          caption: "Lid down: the name on top, the wolf on the front, the crank at the side.",
        },
        { type: "h2", id: "three-words", text: "Three words under the lid" },
        {
          type: "p",
          text: "The line that gives the model its name is not visible at first. It only appears when you lift the lid: “Winter Is Coming”, set in capitals on the inside, like a small poster above the mechanism.",
        },
        {
          type: "p",
          text: "That order is part of the charm. Whoever receives it meets the wolf first, then the words, then the sound. Three short moments, in the sequence any box opens.",
        },
        { type: "h2", id: "mechanism", text: "The mechanism stays on show" },
        {
          type: "p",
          text: "There is no storage compartment under the lid. That space belongs to the musical movement: a metal comb, a pinned cylinder and the crank shaft. As you turn, the pins pluck the teeth of the comb and the tune begins. No batteries involved.",
        },
        {
          type: "p",
          text: "You set the tempo. A slow turn lets each note ring on its own; a hurried one crowds them together. The box only plays while the crank moves, so the music stops exactly when you do.",
        },
        {
          type: "figure",
          image: productPhoto("got-winter", 1, bottom),
          alt: "The Winter Is Coming box open, showing the metal movement beneath the lettered lid",
          caption: "With the lid up you can see the comb, the cylinder and the crank shaft.",
        },
        { type: "h2", id: "melody", text: "The tune: the Game of Thrones main theme" },
        {
          type: "p",
          text: "This model plays the Game of Thrones main theme. On a hand-cranked movement a familiar theme sounds different from the one in your head: smaller, closer, every note plucked in turn. The theme recalls a world of fortresses and long journeys before the story begins again in your imagination. You can listen to the sample on the product page and discover your own pace.",
        },
        { type: "h2", id: "place", text: "Where it belongs" },
        {
          type: "p",
          text: "It is a decorative collectible for a fantasy bookshelf, a cabinet of treasured objects or the desk where you take a quiet break between projects. Its dark finish and engraved artwork sit naturally beside old book spines and maps.",
        },
        {
          type: "facts",
          items: [
            { label: "Tune", value: "Game of Thrones — Main Theme" },
            { label: "Wood", value: "black, with pale artwork" },
            { label: "Size", value: "approx. 6.5 × 4 × 5 cm" },
            { label: "How it works", value: "mechanical, by turning the crank" },
            { label: "Age", value: "decorative collectible, 14+; not a toy" },
          ],
        },
        { type: "h2", id: "who-for", text: "Who it suits" },
        {
          type: "p",
          text: "It suits someone who followed the series, loves fantasy novels, collects objects with meaning, or remembers evenings spent discussing Westeros. At a birthday, a gift exchange or a visit to an old friend, the wolf and the melody tell them you remembered their favourite world.",
        },
        {
          type: "note",
          text: "Before choosing the gift, explore the product gallery and listen to its melody. The current availability is shown there too.",
        },
      ],
      cta: {
        eyebrow: "The model in this story",
        title: "Winter Is Coming",
        text: "Listen to the echo of the North and discover the music box with its wolf and hand crank.",
        label: "See the music box",
      },
    },
  },
};
