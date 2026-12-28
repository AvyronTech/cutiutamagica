import { MagicVote } from "@/components/site/MagicVote";
import { getPublicMagicVote } from "@/lib/magic-vote.functions";
import { LANDING_CHAPTER } from "@/lib/landing-chapters";
import { storeSchema } from "@/i18n/store-schema";
import { isEnglishStore, storeHref, storeText } from "@/i18n/storefront";
import { ReviewCarousel } from "@/components/site/ReviewCarousel";
import { getLandingMusic } from "@/lib/landing-music.functions";
import { DEFAULT_LANDING_MUSIC } from "@/lib/landing-music";
import { getPublicReviewRatings, getPublicReviews } from "@/lib/reviews.functions";
import { HeroWorld, HeroStoryBridge } from "@/components/site/HeroWorld";
import { SceneAtmosphere } from "@/components/site/SceneAtmosphere";
import { BrandMark } from "@/components/site/BrandMark";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUpRight, Sparkles } from "lucide-react";
import { isAvailable } from "@/data/products";
import { ProductCarouselSection } from "@/components/site/ProductCarouselSection";
import { ConnectSection } from "@/components/site/ConnectSection";
import { RotatingSpotlight } from "@/components/site/RotatingSpotlight";
import { UpcomingCollection } from "@/components/site/UpcomingCollection";
import { ChapterBackdrop } from "@/components/site/ChapterBackdrop";
import { chapterMobileAvif } from "@/lib/chapter-artwork";
import { PersonalizationSpotlight } from "@/components/site/PersonalizationSpotlight";
import { HeroProductRotator } from "@/components/site/HeroProductRotator";
import { GiftCalendarSpotlight } from "@/components/site/GiftCalendarSpotlight";
import { MagicRewardsSpotlight } from "@/components/site/MagicRewardsSpotlight";
import { getPublicMagicRewards } from "@/lib/magic-rewards.functions";
import { collectionProducts } from "@/lib/collections";
import { useShop } from "@/store/shop";
import bgEmotie from "@/assets/bg-emotie.webp";
import { seoHead, SITE_ORIGIN } from "@/lib/seo-head";
import { productPath } from "@/lib/product-url";

export const Route = createFileRoute("/")({
  component: Index,
  loader: async () => {
    const [reviews, ratings, rewards, backgroundMusic, voteCandidates] = await Promise.all([
      getPublicReviews({ data: { slug: null } }),
      getPublicReviewRatings().catch(() => ({})),
      getPublicMagicRewards(),
      getLandingMusic().catch(() => [DEFAULT_LANDING_MUSIC]),
      getPublicMagicVote().catch(() => undefined),
    ]);
    return { reviews, ratings, rewards, backgroundMusic, voteCandidates };
  },
  head: () =>
    seoHead({
      title: "Cutiuțe muzicale din lemn și idei de cadouri | Cutiuța Magică",
      description:
        "Descoperă Pisicuță și Lună și celelalte cutiuțe muzicale cu manivelă. Ascultă melodiile, alege un cadou și verifică livrarea în România.",
      path: "/",
      image: "/partajare/acasa.jpg",
      imageAlt: "Cutiuță muzicală din lemn cu manivelă, pregătită pentru un cadou",
    }),
});

function Index() {
  const { products } = useShop();
  const { reviews, ratings, rewards, voteCandidates } = Route.useLoaderData();
  const english = isEnglishStore();
  const homeUrl = SITE_ORIGIN + storeHref("/");
  const heroProducts = products
    .filter(isAvailable)
    .sort(
      (a, b) =>
        Number(b.id === "kitten") - Number(a.id === "kitten") ||
        Number(Boolean(b.featured)) - Number(Boolean(a.featured)),
    );
  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${homeUrl}#featured-products`,
    name: "Cutiuțe muzicale disponibile",
    numberOfItems: heroProducts.length,
    itemListElement: heroProducts.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: SITE_ORIGIN + productPath(product.id),
      name: product.name,
    })),
  };
  return (
    <div className="magic-landing">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: storeSchema(collectionSchema),
        }}
      />
      {
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: storeSchema({
              "@context": "https://schema.org",
              "@type": "WebPage",
              "@id": `${homeUrl}#webpage`,
              url: homeUrl,
              name: english
                ? "Wooden music boxes from Cutiuța Magică"
                : "Cutiuțe muzicale din lemn de la Cutiuța Magică",
              inLanguage: english ? "en-GB" : "ro-RO",
              isPartOf: { "@id": `${SITE_ORIGIN}/#website` },
              mainEntity: { "@id": collectionSchema["@id"] },
            }),
          }}
        />
      }
      <HeroWorld>
        <section
          id="inceput"
          data-world="hero"
          className="magic-hero"
          aria-labelledby="hero-heading"
        >
          <SceneAtmosphere />
          <div className="hero-magic-ambience" aria-hidden>
            <span className="hero-magic-glint hero-magic-glint--one">✦</span>
            <span className="hero-magic-glint hero-magic-glint--two">✧</span>
          </div>
          <div className="magic-hero-inner">
            <div className="hero-copy">
              <h1 id="hero-heading">
                <span className="hero-solar-line">{storeText("Cutiuțe muzicale.")}</span>
                <br />
                <em className="hero-solar-line">{storeText("Povești de dăruit.")}</em>
              </h1>
              <p className="scene-eyebrow">
                <span className="tiny-star">✧</span>
                {storeText(" Lemn. Manivelă. Melodie.")}
              </p>
              <p className="hero-description">
                {storeText(
                  "Învârți manivela și începe melodia. Fiecare cutiuță din lemn păstrează o lume pe care cineva drag o va recunoaște.",
                )}
              </p>
            </div>
            <div className="hero-object">
              <span className="hero-object-kicker">
                {storeText("O mică lume, gata să fie descoperită")}
              </span>
              {heroProducts.length ? (
                <HeroProductRotator products={heroProducts} />
              ) : (
                <div className="hero-photo hero-photo--empty" aria-hidden="true">
                  <BrandMark className="h-2/3 w-2/3" />
                </div>
              )}
              <div className="hero-discovery">
                <Link
                  to="/produse"
                  className="magic-button"
                  aria-label={`${storeText("Găsește cutiuța ta")} — ${storeText("Explorează toate cutiuțele")}`}
                >
                  {storeText("Găsește cutiuța ta")}
                  <ArrowUpRight size={17} aria-hidden />
                </Link>
                <p className="hero-footnote">
                  {storeText("Cutiuțe muzicale din lemn · mecanism manual · fără baterii")}
                </p>
              </div>
              <Link to="/despre-cutiuta" className="hero-about">
                <span className="hero-about-spark" aria-hidden="true">
                  <Sparkles size={19} />
                </span>
                <span>
                  <small>{storeText("Dincolo de capac")}</small>
                  <strong>{storeText("Despre")}</strong>
                </span>
                <ArrowUpRight size={19} />
              </Link>
            </div>
          </div>
          <a className="hero-scroll" href="#povesti">
            {storeText("Intră în poveste ")}
            <ArrowDown size={15} />
          </a>
        </section>
        <HeroStoryBridge />
        <ProductCarouselSection
          id="povesti"
          scene="story"
          number={LANDING_CHAPTER.story}
          eyebrow={storeText("Pentru cei care cred în povești")}
          title={storeText("Descoperă povestea.")}
          description={storeText(
            "Universuri pe care le iubești, păstrate într-o cutiuță. Alege melodia care te duce înapoi.",
          )}
          sharedWorld
          bgImage="/scenes/library.webp"
          mobileImage="/scenes/library-mobile.webp"
          spotlight={
            <RotatingSpotlight products={collectionProducts(products, "story")} ratings={ratings} />
          }
        />
        <ProductCarouselSection
          id="emotii"
          scene="emotion"
          number={LANDING_CHAPTER.emotion}
          eyebrow={storeText("Pentru cineva care înseamnă totul")}
          title={storeText("Trăiește emoția.")}
          description={storeText(
            "Uneori, «mă gândesc la tine» încape într-o melodie. Un dar mic, cu un loc mare în suflet.",
          )}
          bgImage={bgEmotie}
          spotlight={
            <RotatingSpotlight
              products={collectionProducts(products, "emotion")}
              ratings={ratings}
            />
          }
        />
        <ProductCarouselSection
          id="dedicate"
          scene="dedicated"
          number={LANDING_CHAPTER.dedicated}
          eyebrow={storeText("Pentru micile lumi ale fiecăruia")}
          title={storeText("Cutiuțe dedicate.")}
          description={storeText(
            "Pentru iubitorii de pisici, de mister și de lucruri care îi reprezintă. Alege cutiuța care îți amintește de ei.",
          )}
          bgImage="/scenes/landing-dedicated-v2.webp"
          mobileImage="/scenes/landing-dedicated-mobile-v2.webp"
          spotlight={
            <RotatingSpotlight
              products={collectionProducts(products, "dedicated")}
              ratings={ratings}
            />
          }
        />
        <div className="landing-future-chapters">
          <ChapterBackdrop
            source="/scenes/catalog-atelier.webp"
            mobile="/scenes/catalog-atelier-mobile.webp"
            mobileAvif={chapterMobileAvif["/scenes/catalog-atelier-mobile.webp"]}
            width={1672}
            height={941}
          />
          <UpcomingCollection />
          <MagicVote initialCandidates={voteCandidates} />
        </div>
        <PersonalizationSpotlight />
        <section className="story-invitation" data-world="future">
          <p className="scene-eyebrow">{storeText("Dincolo de capac")}</p>
          <h2>
            {storeText("Cum prinde viață")}
            <br />
            <em>{storeText("o melodie?")}</em>
          </h2>
          <p>
            {storeText("Lemn gravat. Un mecanism mic. Și gestul tău, care le pune în mișcare.")}
          </p>
          <Link className="magic-button magic-button--outline" to="/despre-cutiuta">
            {storeText("Intră în cutiuță")}
            <ArrowUpRight size={17} />
          </Link>
        </section>
        <ReviewCarousel data={reviews} />
        <GiftCalendarSpotlight />
        <MagicRewardsSpotlight program={rewards.program} activities={rewards.activities} />
        <section
          data-world="atelier"
          className="landing-about-entry"
          aria-labelledby="landing-about-title"
        >
          <div>
            <p className="scene-eyebrow">
              {english ? "From our workshop to their door" : "Cine se află în spatele poveștii"}
            </p>
            <h2 id="landing-about-title">
              {english
                ? "Sending a musical gift to someone in Romania?"
                : "Alegem melodii care apropie oamenii."}
            </h2>
            <p>
              {english
                ? "Listen to the tune first, then choose a box that reminds you of them. At checkout, use their delivery address to see available courier and locker options, with prices in Romanian lei."
                : "Descoperă cum alegem cutiuțele, ce detalii contează pentru noi și de ce fiecare comandă începe cu o emoție, nu cu un produs."}
            </p>
          </div>
          <Link
            to={english ? "/livrare" : "/despre-noi"}
            className="magic-button magic-button--outline"
          >
            {english ? "Delivery options" : "Despre noi "}
            <ArrowUpRight size={17} aria-hidden />
          </Link>
        </section>
        <section className="landing-faq" data-world="atelier" aria-labelledby="faq-heading">
          <p className="scene-eyebrow">{storeText("Lucrurile simple, explicate")}</p>
          <h2 id="faq-heading">
            {storeText("Puțin lemn.")}
            <br />
            <em>{storeText("Multă magie.")}</em>
          </h2>
          <div>
            {[
              [
                "Cum începe melodia?",
                "Rotești ușor manivela laterală. Mecanismul cântă cât timp o învârți, fără baterii și fără încărcare.",
              ],
              [
                "Cât de mare este cutiuța?",
                "Este un obiect compact, care încape în palmă. Dimensiunile exacte ale fiecărui model sunt în pagina lui.",
              ],
              [
                "Pot asculta înainte să aleg?",
                "În pagina produsului găsești butonul de audiție atunci când este disponibilă înregistrarea acelei cutiuțe.",
              ],
              [
                "Este potrivită pentru copii?",
                "Modelele prezentate sunt obiecte decorative și de colecție, nu jucării. Verifică recomandarea de vârstă și detaliile fiecărui produs.",
              ],
              ...(english
                ? [
                    [
                      "Can I send a music box to someone in Romania?",
                      "Yes. Choose the recipient’s address or an available locker in Romania. Delivery options, costs and delivery estimates are shown at checkout.",
                    ],
                    [
                      "How can I pay for a gift from abroad?",
                      "Choose an available online payment method at checkout to pay for your gift before it is sent. The final cost is shown in Romanian lei (RON).",
                    ],
                  ]
                : [
                    [
                      "Cât durează transportul?",
                      "Cutiuțele standard ajung, de regulă, în 2–3 zile lucrătoare. Pentru modelele speciale și personalizate, termenul estimat este de 4–7 zile lucrătoare, după confirmarea detaliilor.",
                    ],
                    [
                      "Cum pot plăti?",
                      "În pagina de comandă vezi metodele de plată disponibile și costurile înainte să confirmi. Pentru ramburs, achiți coletul la livrare.",
                    ],
                  ]),
            ].map(([q, a]) => (
              <details key={q}>
                <summary>
                  {storeText(q)}
                  <span aria-hidden>+</span>
                </summary>
                <p>{storeText(a)}</p>
              </details>
            ))}
          </div>
        </section>
        <ConnectSection />
      </HeroWorld>
    </div>
  );
}
