import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowRight, Music2 } from "lucide-react";
import { MelodySample } from "@/components/site/MelodySample";
import { ArchiveMelodySample } from "@/features/collection-archive/ArchiveMelodySample";
import { archiveHarryPotterSlug, historicalBoxes } from "@/features/collection-archive/model";
import { ProductImage } from "@/components/site/ProductImage";
import { catalogProducts } from "@/lib/catalog-products";
import { storeSchema } from "@/i18n/store-schema";
import { productLink, productPath } from "@/lib/product-url";
import { seoHead } from "@/lib/seo-head";
import { loadStorefrontPricing } from "@/lib/storefront-pricing";
import { getVerifiedMelodyAudio } from "@/lib/melody-catalog.functions";
import { melodyGroups } from "@/lib/melody-collection";
import { isEnglishStore, storeText } from "@/i18n/storefront";
import "./melodies.css";

export const Route = createFileRoute("/melodii")({
  loader: async ({ context }) => {
    const [{ catalog }, audio] = await Promise.all([
      loadStorefrontPricing(context.queryClient),
      getVerifiedMelodyAudio(),
    ]);
    const groups = melodyGroups(catalogProducts(catalog));
    const visible = new Set(groups.flatMap((group) => group.products.map((product) => product.id)));
    return {
      groups,
      audio: audio.filter((entry) => visible.has(entry.slug)),
      archiveAudio: audio.filter((entry) => entry.slug === archiveHarryPotterSlug),
    };
  },
  head: ({ loaderData }) => {
    const products = loaderData?.groups.flatMap((group) => group.products) ?? [];
    const seo = seoHead({
      path: "/melodii",
      title: isEnglishStore()
        ? "Music box melodies | Cutiuța Magică"
        : "Melodiile Cutiuței Magice | Cutiuțe muzicale",
      description: isEnglishStore()
        ? "Listen to the music boxes by tune. Compare Kitten and Moon with the engraved heart design and check which models are available in Romania."
        : "Ascultă melodiile cutiuțelor muzicale. Compară Pisicuță și Lună cu modelul cu inimă gravată și descoperă ce cutiuțe cântă piesa preferată.",
      image: "/partajare/melodii.jpg",
      imageAlt: isEnglishStore()
        ? "You Are My Sunshine and Kitten and Moon music boxes"
        : "Cutiuțele muzicale You Are My Sunshine și Pisicuță și Lună",
    });
    return {
      ...seo,
      scripts: products.length
        ? [
            {
              type: "application/ld+json",
              children: storeSchema({
                "@context": "https://schema.org",
                "@type": "ItemList",
                numberOfItems: products.length,
                itemListElement: products.map((p, index) => ({
                  "@type": "ListItem",
                  position: index + 1,
                  name: p.name,
                  url: "https://cutiutamagica.eu" + productPath(p.id),
                })),
              }),
            },
          ]
        : [],
    };
  },
  component: MelodiesPage,
});

const differences: Record<string, [string, string]> = {
  kitten: [
    "Pisicuța, luna luminoasă și fluturii colorează interiorul capacului.",
    "A kitten, a glowing moon and butterflies colour the inside of the lid.",
  ],
  sunshine: [
    "Mesajul «You Are My Sunshine» pe capac.",
    "The words ‘You Are My Sunshine’ on the lid.",
  ],
  "hp-keeper": [
    "Capacul tematic Harry Potter și mecanismul metalic vizibil.",
    "The Harry Potter-themed lid and visible metal mechanism.",
  ],
  "got-winter": [
    "Lupul și mesajul Winter Is Coming pe lemnul negru.",
    "The wolf and Winter Is Coming message on dark wood.",
  ],
  halloween: [
    "Ilustrație tematică și decor în nuanțe de toamnă.",
    "A Halloween illustration in autumnal tones.",
  ],
  "falling-in-love": [
    "Inima gravată și mesajul «Can’t Help Falling in Love».",
    "An engraved heart and the words ‘Can’t Help Falling in Love’.",
  ],
};

function MelodiesPage() {
  const { groups, audio, archiveAudio } = Route.useLoaderData();
  const en = isEnglishStore();
  const text = (ro: string, english: string) => (en ? english : ro);
  const orderedGroups = [...groups].sort((a, b) => b.products.length - a.products.length);
  return (
    <div className="melodies-page">
      <header className="melodies-hero">
        <picture className="melodies-hero__art" aria-hidden="true">
          <source media="(max-width: 760px)" srcSet="/scenes/music-box-world-mobile.webp" />
          <img
            src="/scenes/music-box-world.webp"
            width={1600}
            height={800}
            alt=""
            fetchPriority="high"
            decoding="async"
          />
        </picture>
        <div className="melodies-hero__copy">
          <Music2 className="melodies-hero__mark" aria-hidden />
          <h1>{text("Melodiile Cutiuței Magice", "The melodies of Cutiuța Magică")}</h1>
          <p>
            {text(
              "Ascultă o melodie și descoperă cutiuțele care o cântă.",
              "Listen to a tune and discover the music boxes that play it.",
            )}
          </p>
          <a className="magic-button melodies-explore" href="#colectie-melodii">
            {text("Explorează melodiile", "Explore the melodies")}{" "}
            <ArrowDown size={18} aria-hidden />
          </a>
        </div>
      </header>
      <section
        id="colectie-melodii"
        className="melodies-collection"
        aria-labelledby="melodies-collection-title"
      >
        <h2 id="melodies-collection-title">{text("Alege o melodie", "Find your melody")}</h2>
        {orderedGroups.map((group) => (
          <section
            key={group.key}
            className="melody-group"
            data-multiple={group.products.length > 1}
            aria-labelledby={`melody-${encodeURIComponent(group.key)}`}
          >
            <div className="melody-group__heading">
              <Music2 aria-hidden size={24} />
              <div>
                <h3 id={`melody-${encodeURIComponent(group.key)}`}>{storeText(group.title)}</h3>
                <p>
                  {group.products.length > 1
                    ? text(
                        "Aceeași melodie, povești diferite pe capac.",
                        "One tune, different stories on the lid.",
                      )
                    : text(
                        "Descoperă ilustrația și mecanismul cutiuței.",
                        "Discover the illustration and the music box mechanism.",
                      )}
                </p>
              </div>
            </div>
            <div className="melody-group__cards">
              {group.products.map((product) => {
                const recording = audio.find((entry) => entry.slug === product.id) ?? null;
                return (
                  <article className="melody-model" key={product.id}>
                    <Link {...productLink(product.id)} className="melody-model__image">
                      <ProductImage
                        src={product.image}
                        alt={storeText(product.name)}
                        sizes="(max-width: 760px) 42vw, 240px"
                      />
                    </Link>
                    <div className="melody-model__content">
                      <h4>{storeText(product.name)}</h4>
                      <p>{differences[product.id]?.[en ? 1 : 0] ?? storeText(product.tagline)}</p>
                      <p className="melody-model__status" data-availability={product.availability}>
                        {product.availability === "available"
                          ? text("În stoc", "In stock")
                          : product.availability === "coming_soon"
                            ? text("În curând", "Coming soon")
                            : text("Momentan epuizată", "Currently out of stock")}
                      </p>
                      <div className="melody-model__actions">
                        {recording ? (
                          <MelodySample
                            slug={product.id}
                            melody={group.title}
                            verifiedAudio={recording}
                            modelName={storeText(product.shortName || product.name)}
                            placement="card-action"
                            showTitle={false}
                          />
                        ) : (
                          <span className="melody-model__quiet">
                            {text(
                              "Audiție indisponibilă momentan",
                              "Recording currently unavailable",
                            )}
                          </span>
                        )}
                        <Link {...productLink(product.id)} className="melody-model__link">
                          {text("Vezi cutiuța", "View the music box")} <ArrowRight size={16} />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
        {!groups.length && (
          <p>
            {text(
              "Colecția de melodii este momentan indisponibilă.",
              "The melody collection is currently unavailable.",
            )}
          </p>
        )}
      </section>
      <section
        id="piese-care-au-fost"
        className="melodies-collection melodies-archive"
        aria-labelledby="melodies-archive-title"
      >
        <h2 id="melodies-archive-title">
          {text("Piese care au fost", "Melodies from past editions")}
        </h2>
        <p>
          {text(
            "Ascultă melodiile cutiuțelor păstrate în arhivă și redescoperă edițiile care le cântau.",
            "Listen to recordings from the archive and rediscover the music boxes that played them.",
          )}
        </p>
        {historicalBoxes.map((box) => (
          <article key={box.id} className="melodies-archive__edition">
            <h3>{box.title[en ? "en" : "ro"]}</h3>
            <ArchiveMelodySample box={box} lang={en ? "en" : "ro"} verified={archiveAudio} />
            <Link to="/arhiva-colectiilor" hash={box.id} className="melody-model__link">
              {text("Vezi ediția în arhivă", "View the edition in the archive")}{" "}
              <ArrowRight size={16} aria-hidden />
            </Link>
          </article>
        ))}
      </section>
    </div>
  );
}
