/** Editorial content is intentionally independent of the live catalog and its mutable prices. */
export const EDITORIAL_PUBLISHED = "2026-12-17";
export const GUIDE_HUB_UPDATED = "2026-12-23";
export const EDITORIAL_AUTHOR = "Redacția Cutiuța Magică";

export type EditorialArticle = {
  slug: string;
  category: string;
  title: string;
  description: string;
  intro: string;
  image: string;
  imageAlt: string;
  sections: { title: string; paragraphs: string[] }[];
  takeaway: string;
  links: { label: string; href: string; description: string }[];
};

export const editorialArticles = [
  {
    slug: "cum-alegi-un-cadou-mic-cu-insemnatate",
    category: "Arta de a dărui",
    title: "Cum alegi un cadou mic, care să însemne mult",
    description:
      "Un ghid pentru daruri cu adevărat personale: pornește de la o amintire, alege o melodie potrivită și adaugă câteva cuvinte care contează.",
    intro:
      "Ai în față o aniversare și o listă de idei care ar putea fi bune pentru oricine. Încearcă o altă întrebare: ce detaliu l-ar face pe omul de lângă tine să zâmbească înainte să afle cât a costat darul? De aici începe o alegere cu sens.",
    image: "/editorial/dar-cu-poveste",
    imageAlt:
      "Cutiuța muzicală neagră You Are My Sunshine, lângă un dar împachetat și o scrisoare, în lumină caldă",
    sections: [
      {
        title: "Pornește de la un detaliu care vă aparține",
        paragraphs: [
          "În loc să decizi dacă o cutiuță este un cadou bun în general, gândește-te la persoana care o va deschide. Are o melodie pe care o fredonează fără să-și dea seama? Îi plac pisicile, amintirile din vacanță sau obiectele pe care le păstrează la birou? Un singur astfel de detaliu îți poate restrânge alegerea mai bine decât zece liste de cadouri.",
          "Pentru cineva drag care locuiește departe, You Are My Sunshine poate fi o invitație la o amintire comună. Pentru o persoană care se bucură de motive nocturne și de pisici, imaginea Pisicuță și Lună poate spune mai mult decât un ambalaj elaborat. Ascultă piesa și privește fotografia fiecărui model înainte de a decide.",
        ],
      },
      {
        title: "Alege experiența pe care o oferi",
        paragraphs: [
          "Unele daruri sunt folosite zilnic, altele rămân pe raft pentru un moment anume. O cutiuță muzicală cu manivelă este un mic obiect decorativ care cere un gest pentru a porni sunetul. Persoana poate alege când o ascultă, chiar și cu capacul închis. Dacă știi că îi plac obiectele mecanice sau lucrurile de ținut aproape, acest detaliu poate deveni parte din dar.",
          "Gândește-te și unde își va găsi locul: pe noptieră, lângă cărțile preferate sau pe birou. Cutiuțele noastre au dimensiuni compacte, iar dimensiunile exacte și fotografiile apar în fișa fiecărui produs.",
        ],
      },
      {
        title: "Cuvintele care însoțesc darul",
        paragraphs: [
          "O dedicație bună poate avea doar două propoziții. Prima numește un moment real: «Mi-am amintit de seara când am ascultat piesa asta împreună.» A doua spune de ce ai ales cadoul: «Aș vrea să ai și tu ceva care să-ți aducă aminte de el.» Scrisul personal are farmecul imperfecțiunilor sale, inclusiv atunci când este puțin stângaci.",
          "Stabilește bugetul înainte de a căuta ambalajul. Verifică prețul actual și livrarea în magazin. Dacă darul trebuie să ajungă până la o anumită dată, lasă timp pentru curier și alege metoda de livrare potrivită. Adevărata surpriză este gestul tău, iar pregătirea din timp îl face mai ușor de oferit.",
        ],
      },
    ],
    takeaway:
      "Alege întâi amintirea, apoi melodia și, la final, ambalajul. Fiecare detaliu va avea un motiv să fie acolo.",
    links: [
      {
        label: "You Are My Sunshine",
        href: "/produs-cutiuta-muzicala-you-are-sunshine",
        description: "Ascultă melodia și explorează cutiuța neagră.",
      },
      {
        label: "Ghiduri de cadouri",
        href: "/ghid-cadouri-personalizate",
        description: "Alege după destinatar, emoție și buget.",
      },
    ],
  },
  {
    slug: "o-melodie-pentru-o-pauza-fara-ecrane",
    category: "Momente de acasă",
    title: "O melodie pentru o pauză fără ecrane",
    description:
      "Cum să creezi un colț de liniște la birou sau acasă cu o mică melodie mecanică, câteva obiecte dragi și un ritual simplu.",
    intro:
      "Uneori, între două sarcini, ai doar câteva clipe la dispoziție. O fereastră deschisă, o ceașcă de ceai, o carte sau câteva note cântate de o cutiuță cu manivelă pot schimba felul în care petreci acea pauză. Îți propunem un mic experiment de zi cu zi.",
    image: "/editorial/pauza-cu-melodie",
    imageAlt:
      "Cutiuță muzicală Pisicuță și Lună pe un birou, lângă un caiet și o ceașcă, la lumina lămpii",
    sections: [
      {
        title: "Pregătește un loc în care îți face plăcere să revii",
        paragraphs: [
          "Nu trebuie să reorganizezi camera. Alege un colț al biroului sau o etajeră lângă locul în care citești. Pune acolo un obiect care contează pentru tine: o fotografie, o carte pe care vrei s-o termini, o amintire dintr-o călătorie. Lasă puțin spațiu liber pentru a ajunge ușor la el. Păstrează lichidele și sursele de căldură la distanță de cutiuța din lemn.",
          "O cutiuță cu manivelă poate deveni parte din acest loc. Îți permite să pornești melodia printr-o mișcare a mâinii, fără pregătiri sau baterii. Sunetul ei discret și tactil are un caracter aparte, pe care îl poți descoperi la audiția din pagina produsului.",
        ],
      },
      {
        title: "Ascultă în ritmul tău",
        paragraphs: [
          "Alege momentul care îți convine: când termini o sarcină, când primești un mesaj de la cineva drag sau când închizi o carte. Pune telefonul deoparte și rotește ușor manivela, într-un ritm constant. Notele vor urma mișcarea ta. Nu forța manivela și nu încerca să o rotești la o viteză nepotrivită doar pentru a reproduce ritmul unei înregistrări.",
          "Poți asculta cu capacul deschis dacă îți place să privești mecanismul sau cu capacul închis, când vrei să păstrezi cutiuța ca obiect decorativ. În ambele situații, manivela este cea care pune în mișcare melodia. Ai nevoie doar de câteva rotații pentru a descoperi dacă îți place gestul.",
        ],
      },
      {
        title: "Un mic ritual pe care îl poți oferi și altcuiva",
        paragraphs: [
          "Dacă ideea îți place, poți dărui o cutiuță unei persoane care lucrează mult la birou, citește seara sau îndrăgește sunetele mecanice. Modelul Pisicuță și Lună are o imagine caldă, cu un personaj care privește o lumină lunară. Poate fi o alegere pentru cineva care iubește pisicile sau obiectele cu atmosferă de poveste.",
          "Atunci când o dăruiești, scrie și cum te-ai gândit că ar folosi-o. De exemplu: «Pentru pauza de după o zi lungă, când vrei să-ți amintești ceva frumos.» Lasă persoana să decidă ce semnificație capătă melodia. Un astfel de obicei rămâne o plăcere personală și poate fi adaptat fiecărei zile.",
        ],
      },
    ],
    takeaway:
      "Nu ai nevoie de un moment perfect. Lasă câteva note să facă parte dintr-o pauză obișnuită, atunci când îți face plăcere.",
    links: [
      {
        label: "Pisicuță și Lună",
        href: "/produs-cutiuta-muzicala-pisicuta-si-luna",
        description: "Descoperă imaginea, melodia și detaliile modelului.",
      },
      {
        label: "Povestea cutiuței",
        href: "/despre-cutiuta",
        description: "Privește cum funcționează mecanismul manual.",
      },
    ],
  },
  {
    slug: "cum-prinde-viata-melodia-intr-o-cutiuta-muzicala",
    category: "Curiozități din atelier",
    title: "Cum prinde viață melodia într-o cutiuță muzicală",
    description:
      "O incursiune în mecanismul manual: ce fac manivela, cilindrul și lamelele metalice, de ce schimbă ritmul și cum le întreții.",
    intro:
      "Când deschizi capacul unei cutiuțe muzicale cu manivelă, găsești un mecanism surprinzător de mic. Un cilindru cu puncte în relief și un pieptene metalic sunt suficiente pentru a da formă unei secvențe de note. Hai să vedem ce se întâmplă de la prima rotire.",
    image: "/editorial/melodia-din-lemn",
    imageAlt:
      "Vedere de aproape a unei cutiuțe muzicale din lemn, cu cilindrul metalic, pieptenele și manivela la vedere",
    sections: [
      {
        title: "De la gest la mișcare",
        paragraphs: [
          "La modelele cu manivelă, rotița din lateral transmite mișcarea către mecanism. Cilindrul se rotește, iar punctele sale în relief trec pe lângă lamelele metalice, numite și dinți ai pieptenelui. Fiecare punct ridică o lamelă, care vibrează după ce este eliberată. Succesiunea acestor întâlniri produce melodia.",
          "Poți observa piesele fără să le atingi dacă deschizi capacul și privești mecanismul dintr-un unghi bun. Caută manivela, cilindrul cu puncte și pieptenele cu lamele paralele. Imaginea din acest articol este ilustrativă. Pentru forma exactă a cutiuței, fotografiile produsului și scena din pagina Despre cutiuță oferă reperele potrivite.",
        ],
      },
      {
        title: "De ce viteza mâinii schimbă cântecul",
        paragraphs: [
          "Poziția punctelor pe cilindru stabilește ordinea notelor. Viteza cu care rotești manivela influențează durata dintre aceste note, astfel încât un ritm mai lent sau mai rapid se poate auzi diferit. Încearcă o rotire lină și constantă. Vei recunoaște melodia în succesiunea ei mecanică, care are propriul farmec față de o înregistrare digitală.",
          "Capacul modelelor cu manivelă pe care le comercializăm nu este un întrerupător. Melodia continuă cât timp rotești manivela, indiferent dacă ai deschis capacul pentru a admira imaginea sau îl păstrezi închis. Un mecanism cu arc și cheiță se comportă diferit, de aceea este util să verifici tipul de funcționare înainte de alegerea unei cutiuțe.",
        ],
      },
      {
        title: "Trei gesturi care ajută mecanismul să rămână în stare bună",
        paragraphs: [
          "Primul gest este să rotești manivela fără să aplici forță. Dacă întâmpini rezistență neobișnuită, oprește-te. Al doilea este să păstrezi cutiuța într-un mediu uscat, ferit de lichide și de căldură directă. Exteriorul din lemn poate fi șters cu o lavetă moale și uscată.",
          "Al treilea gest este să lași cilindrul și pieptenele în poziția lor. Nu introduce obiecte între lamele și nu adăuga ulei, spray sau alte substanțe în mecanism. Dacă observi o problemă, contactează magazinul înainte de a încerca o intervenție. Când vrei să înțelegi sunetul unei alte cutiuțe, poți compara înregistrările puse la dispoziție pe paginile produselor.",
        ],
      },
    ],
    takeaway:
      "Manivela oferă mișcarea, cilindrul ordonează notele, iar lamelele metalice produc sunetul. Un gest mic, câteva componente vizibile, o melodie.",
    links: [
      {
        label: "Despre cutiuța muzicală",
        href: "/despre-cutiuta",
        description: "Explorează scena de construcție și detaliile mecanismului.",
      },
      {
        label: "Colecția de cutiuțe",
        href: "/produse",
        description: "Compară melodiile și fotografiile modelelor disponibile.",
      },
    ],
  },
  {
    slug: "cum-alegi-fotografia-pentru-o-cutiuta-personalizata",
    category: "Personalizare și amintiri",
    title: "Cum alegi fotografia pentru o cutiuță personalizată",
    description:
      "Alege o fotografie care își păstrează expresia într-un format mic. Sfaturi despre rezoluție, încadrare, lumină și alegerea melodiei.",
    intro:
      "O fotografie poate schimba povestea unui obiect. În interiorul unui capac de dimensiuni mici, însă, un detaliu clar și o compoziție simplă au de obicei mai multă expresivitate decât un cadru aglomerat. Iată cum să alegi o imagine care îți reprezintă amintirea.",
    image: "/editorial/fotografia-de-suflet",
    imageAlt:
      "Fotografii tipărite așezate lângă o cutiuță muzicală din lemn, pregătite pentru alegerea unei imagini personale",
    sections: [
      {
        title: "Alege întâi povestea, apoi fotografia",
        paragraphs: [
          "Poate fi o fotografie de la malul mării, imaginea pisicii tale, un loc în care te întorci cu gândul sau o amintire în doi. Uită-te la ea la dimensiune mică, pe ecran, înainte de a o selecta. Se vede ușor subiectul? Ai recunoaște momentul chiar dacă fotografia ar fi cât o palmă? Dacă răspunsul este da, ai un bun punct de plecare.",
          "Pentru o fotografie cu persoane, încearcă un cadru cu fețele bine luminate și cu spațiu în jurul lor. Pentru un peisaj, caută un element care organizează imaginea, de exemplu orizontul sau o siluetă. Dacă folosești o imagine cu alte persoane, alege una pe care ai dreptul să o folosești pentru acest cadou.",
        ],
      },
      {
        title: "Fișierul original și încadrarea contează",
        paragraphs: [
          "Când ai posibilitatea, pornește de la fotografia originală din telefon sau aparat. O captură de ecran ori o imagine retransmisă de multe ori poate să aibă mai puține detalii. În configurator, urmărește cum se adaptează fotografia la limitele capacului. Lasă spațiu în jurul detaliilor importante astfel încât marginile să nu taie fețe sau elemente esențiale.",
          "Poți verifica orientarea, proporțiile și poziția în previzualizarea disponibilă în pagina Personalizează Cutiuța. Nu întinde imaginea pentru a acoperi suprafața. Un decupaj echilibrat păstrează povestea inițială, în timp ce o întindere schimbă formele. Dacă fotografia este veche sau puțin neclară, verifică încadrarea înainte de a decide dacă ai nevoie de o restaurare.",
        ],
      },
      {
        title: "Lasă melodia să completeze imaginea",
        paragraphs: [
          "O fotografie surprinde un moment, iar o melodie îl poate însoți. Ascultă opțiunile din configurator și gândește-te ce ai vrea să simtă persoana care deschide cutiuța. Alege din melodiile efectiv disponibile pentru modelul tău. Pentru un dar destinat altei persoane, încearcă să legi imaginea de o piesă pe care o asociază cu o întâmplare reală.",
          "Revizuiește culoarea cutiuței și previzualizarea înainte de confirmare. Utilizarea unei fotografii personale este un gest intim, iar alegerea finală îți aparține. Dacă nu ai o fotografie potrivită, descoperă imaginile atelierului și verifică direct în configurator ce opțiuni sunt disponibile la momentul comenzii.",
        ],
      },
    ],
    takeaway:
      "O imagine simplă, un subiect clar și o melodie aleasă cu sens pot transforma capacul într-un mic loc pentru o amintire.",
    links: [
      {
        label: "Personalizează Cutiuța",
        href: "/personalizeaza",
        description: "Explorează corpurile, melodiile și previzualizarea imaginii.",
      },
      {
        label: "Idei de cadouri cu poveste",
        href: "/cadouri",
        description: "Descoperă inspirație pentru alte momente.",
      },
    ],
  },
] satisfies EditorialArticle[];

export function editorialArticlePath(slug: string) {
  return `/articole/${slug}`;
}

export function findEditorialArticle(slug: string) {
  return editorialArticles.find((article) => article.slug === slug);
}

export function editorialImage(article: EditorialArticle) {
  return `${article.image}-1600.jpg`;
}
