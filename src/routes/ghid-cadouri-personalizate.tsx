import { GUIDE_HUB_UPDATED, editorialArticles } from "@/data/editorial-articles";
import { JOURNAL_ARCHIVE_STORY_SLUG } from "@/features/journal/paths";
import guideStyles from "@/components/site/guide-hub.css?url";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Gift, Heart, BookOpen, Settings2, Music2, Camera } from "lucide-react";
import { seoHead } from "@/lib/seo-head";
import { isEnglishStore, storeHref, storeText } from "@/i18n/storefront";
import { useShop } from "@/store/shop";
import { productsUnderBudget } from "@/lib/guide-budget";
import { productLink } from "@/lib/product-url";
import { ProductImage } from "@/components/site/ProductImage";
import { ProductPrice } from "@/components/site/ProductPrice";
import { isAvailable } from "@/data/products";

const copy = (ro: string, en: string) => (isEnglishStore() ? en : ro);
const title = () =>
  copy(
    "Ghiduri de cadouri: pentru cine, bugete și emoții",
    "Gift guides: recipients, budgets and feelings",
  );
const searchTitle = () =>
  copy("Ghiduri de cadouri: bugete și emoții", "Gift guides: budgets and feelings");
const description = () =>
  copy(
    "Alege o cutiuță muzicală după destinatar, emoție și buget. Compară idei de cadouri sub 150 sau 200 lei și află cum îngrijești mecanismul.",
    "Choose a music box by recipient, feeling and budget: under RON 150 or 200. Ideas for family, friends and story lovers, plus practical care guides.",
  );
export const Route = createFileRoute("/ghid-cadouri-personalizate")({
  component: GuidePage,
  head: () => ({
    ...seoHead({
      title: `${searchTitle()} | Cutiuța Magică`,
      description: description(),
      path: "/ghid-cadouri-personalizate",
      image: "/partajare/ghid-cadouri-personalizate.jpg",
      imageAlt: copy(
        "Ghiduri de cadouri muzicale, de la emoție la detaliile cutiuței",
        "Music box gift guides, from feelings to practical details",
      ),
    }),
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: title(),
          description: description(),
          url: "https://cutiutamagica.eu" + storeHref("/ghid-cadouri-personalizate"),
          inLanguage: isEnglishStore() ? "en-GB" : "ro-RO",
          dateModified: GUIDE_HUB_UPDATED,
          mainEntity: {
            "@type": "ItemList",
            name: copy("Cuprins ghiduri", "Guide contents"),
            itemListElement: [
              ["destinatar", copy("Pentru cine", "For whom")],
              ["buget", copy("După buget", "By budget")],
              ["emotie", copy("După emoție", "By feeling")],
              ["personalizate", copy("Personalizate", "Personalised")],
              ["tehnice", copy("Ghiduri tehnice", "Technical guides")],
            ].map(([fragment, name], i) => ({
              "@type": "ListItem",
              position: i + 1,
              name,
              url:
                "https://cutiutamagica.eu" +
                storeHref("/ghid-cadouri-personalizate") +
                "#" +
                fragment,
            })),
          },
          about: [
            copy("Cadouri după destinatar", "Gifts by recipient"),
            copy("Cadouri după buget", "Gifts by budget"),
            copy("Cadouri după emoție", "Gifts by feeling"),
            copy(
              "Cadouri personalizate cu fotografii și melodii",
              "Personalised gifts with photographs and melodies",
            ),
            copy("Ghiduri tehnice pentru cutiuțe muzicale", "Technical guides to music boxes"),
          ].map((name) => ({ "@type": "Thing", name })),
        }),
      },
    ],
  }),
});
function GuidePage() {
  const { products, promotion } = useShop();
  const [budget, setBudget] = useState(150);
  const selected = productsUnderBudget(products, budget);
  const emotions = [
    {
      label: copy("Dor", "Missing someone"),
      text: copy(
        "Când vă despart orașe sau zile pline, alege un semn care poate rămâne aproape. O melodie cunoscută spune «m-am gândit la tine» fără să ceară multe cuvinte.",
        "When distance or busy days keep you apart, choose a small reminder that stays close. A familiar melody can say ‘I thought of you’ without a long message.",
      ),
      ids: ["sunshine", "kitten"],
    },
    {
      label: copy("Recunoștință", "Gratitude"),
      text: copy(
        "Pentru omul care te-a ascultat, te-a ajutat sau ți-a făcut loc în ziua lui. Leagă darul de un gest concret și adaugă, în cuvintele tale, motivul pentru care îi mulțumești.",
        "For the person who listened, helped or made time for you. Connect the gift to a real gesture and tell them, in your own words, what you are grateful for.",
      ),
      ids: ["sunshine", "hp-keeper"],
    },
    {
      label: copy("Iubire", "Love"),
      text: copy(
        "O aniversare în doi sau o zi fără dată specială: contează legătura dintre voi. Alege imaginea și melodia care vă seamănă, nu un mesaj care ar putea fi pentru oricine.",
        "An anniversary together or an ordinary day: your connection matters most. Choose the image and melody that feel like you, rather than a message that could be for anyone.",
      ),
      ids: ["falling-in-love", "kitten", "sunshine"],
    },
    {
      label: copy("Nostalgie", "Nostalgia"),
      text: copy(
        "O carte recitită, un serial urmărit împreună, o toamnă cu prietenii. Un cadou nostalgic pornește de la o amintire reală și o aduce în prezent prin câteva note.",
        "A book reread, a series watched together, an autumn with friends. A nostalgic gift starts with a real memory and brings it into the present through a few notes.",
      ),
      ids: ["hp-keeper", "got-winter", "halloween"],
    },
  ];
  const technical = [
    {
      title: copy("Cum funcționează cutiuțele muzicale", "How music boxes work"),
      body: copy(
        "Rotești manivela, cilindrul se mișcă, iar pinii săi ating lamelele metalice ale pieptenelui. Vibrația lor produce notele. La modelele noastre cu manivelă, melodia continuă cât timp rotești; nu sunt necesare baterii. Poți asculta și cu capacul închis, deoarece capacul nu este un întrerupător.",
        "Turn the crank and the cylinder moves, its pins plucking the metal comb’s tines. Their vibration makes the notes. Our hand-cranked models play while you turn, without batteries. They also play with the lid closed: the lid is not an on/off switch.",
      ),
    },
    {
      title: copy(
        "Întreținere: gesturi mici, pentru mult timp",
        "Care: small habits for lasting enjoyment",
      ),
      body: copy(
        "Șterge exteriorul cu o lavetă moale și uscată. Păstrează cutiuța într-un loc uscat, ferit de soare direct, lichide și surse de căldură. Rotește manivela ușor, fără forțare; nu introduce obiecte între lamele și nu aplica ulei sau spray în mecanism. Dacă observi o problemă, oprește folosirea și contactează-ne înainte de a încerca o intervenție.",
        "Wipe the exterior with a soft, dry cloth. Keep the box dry and away from direct sun, liquids and heat. Turn the crank gently; do not force it, insert objects between the tines or apply oil or sprays to the mechanism. If something seems wrong, stop using it and contact us before attempting a repair.",
      ),
    },
    {
      title: copy(
        "Mecanisme: cilindru, pieptene și manivelă",
        "Mechanisms: cylinder, comb and crank",
      ),
      body: copy(
        "Cilindrul stabilește succesiunea notelor, pieptenele metalic produce sunetul, iar manivela transmite mișcarea. Schimbarea vitezei mâinii schimbă ritmul. Un model cu manivelă nu trebuie confundat cu unul cu cheiță și arc, care poate cânta după armare. Verifică mecanismul și audiția fiecărui produs; o melodie diferită nu înseamnă neapărat un mecanism vizibil diferit.",
        "The cylinder sets the sequence, the metal comb produces the sound and the crank supplies movement. Your turning speed changes the tempo. A hand-cranked model differs from a spring-wound box that can play after winding. Check each product’s mechanism and actual recording; a different tune does not necessarily mean a visibly different mechanism.",
      ),
    },
  ];
  return (
    <>
      <link rel="stylesheet" href={guideStyles} precedence="guide-hub" />
      <article className="guide-hub">
        <header className="guide-hub__hero">
          <picture aria-hidden>
            <source
              media="(max-width: 640px)"
              srcSet="/scenes/catalog-atelier-mobile.avif"
              type="image/avif"
            />
            <source srcSet="/scenes/catalog-atelier.avif" type="image/avif" />
            <img
              src="/scenes/catalog-atelier.webp"
              alt=""
              width={1536}
              height={1024}
              fetchPriority="high"
            />
          </picture>
          <div>
            <h1>{copy("Ghiduri de cadouri", "Gift guides")}</h1>
            <p>
              {copy(
                "Alege cutiuța potrivită în funcție de destinatar, buget și preferințe. Află cum funcționează, cum se personalizează și cum se îngrijește.",
                "Find the right music box for your recipient, budget and preferences. Learn how it works, how to personalise it and how to care for it.",
              )}
            </p>
          </div>
        </header>
        <nav className="guide-hub__nav" aria-label={copy("Cuprins ghiduri", "Guide contents")}>
          <a href="#destinatar">{copy("Pentru cine", "For whom")}</a>
          <a href="#buget">
            <Gift size={16} aria-hidden />
            {copy("După buget", "By budget")}
          </a>
          <a href="#emotie">
            <Heart size={16} aria-hidden />
            {copy("După emoție", "By feeling")}
          </a>
          <a href="#personalizate">
            <Camera size={16} aria-hidden />
            {copy("Personalizate", "Personalised")}
          </a>
          <a href="#tehnice">
            <Settings2 size={16} aria-hidden />
            {copy("Ghiduri tehnice", "Technical guides")}
          </a>
        </nav>
        <div className="guide-hub__content">
          <section id="destinatar" aria-labelledby="recipient-title">
            <h2 id="recipient-title">
              {copy("Cui i se potrivește cadoul?", "Who would enjoy this gift?")}
            </h2>
            <p>
              {copy(
                "Pornește de la un detaliu pe care îl cunoști despre persoana dragă: un cântec, o pasiune sau un moment trăit împreună.",
                "Start with something you know about them: a tune, an interest or a moment you have shared.",
              )}
            </p>
            <div className="guide-recipients">
              {[
                [
                  "Pentru partener sau cineva din familie",
                  "For your partner or someone in the family",
                  "You Are My Sunshine spune cald «mă bucur că ești aici»: pentru o aniversare, o mulțumire sau o zi obișnuită pe care vrei să o luminezi.",
                  "You Are My Sunshine is a warm way to say ‘I am glad you are here’: for a birthday, a thank-you or an ordinary day you want to brighten.",
                ],
                [
                  "Pentru un prieten sau un coleg",
                  "For a friend or colleague",
                  "Un model cu pisicuță poate însoți un gând bun pentru cineva care iubește animalele, micile obiecte de pe birou și pauzele cu o melodie.",
                  "A cat-themed box can carry a kind thought for someone who loves animals, small desk treasures and a musical pause.",
                ],
                [
                  "Pentru pasionații de cărți și lumi fantastice",
                  "For readers and fantasy fans",
                  "Alege după universul preferat: Harry Potter, Winter Is Coming sau atmosfera de Halloween. Ascultă melodia modelului și vezi dacă îi amintește de o poveste dragă.",
                  "Choose their favourite world: Harry Potter, Winter Is Coming or a Halloween atmosphere. Listen to the model’s tune and see whether it recalls a story they love.",
                ],
              ].map(([title, english, body, englishBody]) => (
                <div key={title}>
                  <h3>{copy(title, english)}</h3>
                  <p>{copy(body, englishBody)}</p>
                </div>
              ))}
            </div>
          </section>
          <section id="buget" aria-labelledby="budget-title">
            <h2 id="budget-title">{copy("Cadouri după buget", "Gifts by budget")}</h2>
            <p>
              {copy(
                "Un cadou atent ales nu are nevoie de un buget fără limită. Pornește de la suma pentru o cutiuță; costul livrării se verifică separat în checkout.",
                "A thoughtful gift does not need an unlimited budget. Start with the price of one box; delivery is calculated separately at checkout.",
              )}
            </p>
            <div
              className="guide-budget-options"
              role="group"
              aria-label={copy("Alege bugetul în lei", "Choose a budget in RON")}
            >
              {[150, 200].map((limit) => (
                <button
                  key={limit}
                  type="button"
                  aria-pressed={budget === limit}
                  onClick={() => setBudget(limit)}
                >
                  <strong>{copy(`Cadouri sub ${limit} lei`, `Gifts under RON ${limit}`)}</strong>
                  <span>
                    {limit === 150
                      ? copy(
                          "Un gest mic, ales pentru cineva anume.",
                          "A small gesture, chosen for someone special.",
                        )
                      : copy(
                          "Mai mult loc pentru a alege după poveste.",
                          "More room to choose by story.",
                        )}
                  </span>
                </button>
              ))}
            </div>
            <p className="guide-hub__hint" aria-live="polite">
              {selected.length}{" "}
              {copy(
                selected.length === 1
                  ? "model disponibil în bugetul ales. Limitele sunt în RON, indiferent de moneda de afișare."
                  : "modele disponibile în bugetul ales. Limitele sunt în RON, indiferent de moneda de afișare.",
                selected.length === 1
                  ? "model available within this budget. Limits are in RON, regardless of display currency."
                  : "models available within this budget. Limits are in RON, regardless of display currency.",
              )}
            </p>
            <div className="guide-budget-products">
              {selected.map((product) => (
                <Link key={product.id} {...productLink(product.id)}>
                  <ProductImage
                    src={product.image}
                    alt={storeText(product.shortName || product.name)}
                    sizes="(max-width: 640px) 42vw, 180px"
                    width={320}
                    height={320}
                    loading="lazy"
                  />
                  <h3>{storeText(product.shortName || product.name)}</h3>
                  <ProductPrice
                    product={product}
                    promotion={promotion}
                    showSavings={false}
                    showQuantityLabel={false}
                    size="compact"
                  />
                </Link>
              ))}
            </div>
            {!selected.length && (
              <p>
                {copy(
                  "Momentan nu avem modele disponibile în acest buget. Poți verifica toate cutiuțele sau alege un alt prag.",
                  "No models are currently available within this budget. Browse all music boxes or choose another limit.",
                )}
              </p>
            )}
          </section>
          <section id="emotie" aria-labelledby="emotion-title">
            <h2 id="emotion-title">{copy("Cadouri după emoție", "Gifts by feeling")}</h2>
            <p>
              {copy(
                "Înainte de «ce să cumpăr?», încearcă «ce vreau să simtă?». Nu există o melodie potrivită tuturor; există detaliul care are sens pentru persoana ta.",
                "Before asking ‘what should I buy?’, ask ‘what would I like them to feel?’. No melody suits everyone; the right detail means something to your person.",
              )}
            </p>
            <div className="guide-emotions">
              {emotions.map((emotion) => (
                <article key={emotion.label}>
                  <Heart size={18} aria-hidden />
                  <h3>{emotion.label}</h3>
                  <p>{emotion.text}</p>
                  <div>
                    {emotion.ids
                      .map((id) => products.find((product) => product.id === id))
                      .filter((product) => !!product && isAvailable(product))
                      .map((product) => (
                        <Link key={product!.id} {...productLink(product!.id)}>
                          {storeText(product!.shortName || product!.name)}
                          <span aria-hidden> ↗</span>
                        </Link>
                      ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section id="personalizate" aria-labelledby="personal-title">
            <h2 id="personal-title">
              {copy(
                "Cadouri personalizate: fotografii și melodii",
                "Personalised gifts: photographs and melodies",
              )}
            </h2>
            <div className="guide-personal">
              <div>
                <Camera size={20} aria-hidden />
                <h3>{copy("Cadouri cu fotografii", "Gifts with photographs")}</h3>
                <p>
                  {copy(
                    "O fotografie dintr-o călătorie, un portret sau o amintire de familie poate deveni punctul de plecare al unui cadou personalizat. În atelier poți explora imaginea de pe capac, încadrarea ei și finisajul cutiuței.",
                    "A travel photograph, a portrait or a family memory can be the starting point for a personalised gift. In the studio, explore the lid image, its framing and the music box finish.",
                  )}
                </p>
              </div>
              <div>
                <Music2 size={20} aria-hidden />
                <h3>{copy("Cadouri cu melodii", "Gifts with melodies")}</h3>
                <p>
                  {copy(
                    "Alege după cântecul care vă apropie sau după o poveste preferată. Ascultă fragmentul real înainte să decizi: modelele standard păstrează melodia lor, iar atelierul prezintă separat opțiunile de personalizare.",
                    "Choose a tune that brings you closer or recalls a favourite story. Listen to the actual passage before deciding: standard models keep their melody, while the studio presents personalisation options separately.",
                  )}
                </p>
              </div>
            </div>
            <div className="guide-hub__links">
              <Link to="/personalizeaza" className="guide-hub__action">
                {copy("Personalizează cutiuța", "Personalise your music box")} ↗
              </Link>
              <Link to="/melodii" className="guide-hub__action">
                {copy("Ascultă melodiile", "Listen to the melodies")} ↗
              </Link>
            </div>
          </section>
          <section id="tehnice" aria-labelledby="technical-title">
            <h2 id="technical-title">{copy("Ghiduri tehnice", "Technical guides")}</h2>
            <p>
              {copy(
                "Câteva repere pentru a înțelege mecanismul și a păstra plăcerea acelui sunet simplu, făcut fără baterii.",
                "A few practical details to understand the mechanism and enjoy its simple, battery-free sound.",
              )}
            </p>
            <div className="guide-technical">
              {technical.map((guide, i) => (
                <details key={guide.title} open={i === 0}>
                  <summary>
                    <BookOpen size={18} aria-hidden />
                    {guide.title}
                  </summary>
                  <p>{guide.body}</p>
                </details>
              ))}
            </div>
            <Link to="/despre-cutiuta" className="guide-hub__action">
              {copy(
                "Dincolo de capac: vezi cum prinde viață cutiuța",
                "Beneath the lid: see how the music box comes to life",
              )}{" "}
              ↗
            </Link>
          </section>
          {!isEnglishStore() && (
            <section
              id="articole"
              className="guide-readings"
              aria-labelledby="guide-readings-title"
            >
              <h2 id="guide-readings-title">Ghiduri de aprofundare</h2>
              <ul>
                {editorialArticles
                  .filter((article) => article.slug !== JOURNAL_ARCHIVE_STORY_SLUG)
                  .map((article) => (
                    <li key={article.slug}>
                      <Link to="/articole/$slug" params={{ slug: article.slug }}>
                        {article.title} <span aria-hidden>↗</span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          )}
          <aside className="guide-hub__more">
            <Gift size={22} aria-hidden />
            <h2>
              {copy("Mai întâi persoana. Apoi ocazia.", "The person first. Then the occasion.")}
            </h2>
            <p>
              {copy(
                "Pentru aniversare, Dragobete, 8 Martie sau o mulțumire fără dată în calendar, începe cu pasiunile destinatarului. Privește imaginile, ascultă melodia și citește enciclopedia fiecărui model înainte să alegi.",
                "For an anniversary, Valentine’s Day, 8 March or a thank-you with no date in the calendar, start with the recipient’s interests. Look at the images, listen to the tune and read each model’s encyclopedia before choosing.",
              )}
            </p>
            <div>
              <Link to="/produse">{copy("Vezi toate cutiuțele", "See all music boxes")} ↗</Link>
              <Link to="/cadouri">
                {copy(
                  "Idei după persoană, ocazie și pasiune",
                  "Ideas by recipient, occasion and interest",
                )}
                {isEnglishStore() ? " (RO)" : ""} ↗
              </Link>
            </div>
          </aside>
          <aside
            className="guide-journal-link"
            aria-label={copy("Jurnalul Cutiuței", "The Cutiuța Journal")}
          >
            <div>
              <h2>{copy("Jurnalul Cutiuței", "The Cutiuța Journal")}</h2>
              <p>
                {copy(
                  "Povești, simboluri și lecturi despre lumea cutiuțelor muzicale.",
                  "Stories, symbolism and essays about the world of music boxes.",
                )}
              </p>
            </div>
            <Link to="/jurnal">{copy("Răsfoiește jurnalul", "Explore the journal")} ↗</Link>
          </aside>
        </div>
      </article>
    </>
  );
}
