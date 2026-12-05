import scene440 from "@/assets/mobile/music-box-world-440.avif";
import scene768 from "@/assets/mobile/music-box-world-768.avif";
import scene1035 from "@/assets/mobile/music-box-world-1035.avif";
import { englishStore, type EnglishPath } from "@/data/english-store";
import { seoHead } from "@/lib/seo-head";
import { productPath } from "@/lib/product-url";
import type { CatalogProduct } from "@/server/db/catalog.repository";
export function englishHead(path: EnglishPath) {
  const page = englishStore[path];
  return seoHead({
    path,
    title: page.title + " | Cutiuța Magică",
    description: page.intro,
    image: "/partajare/" + path.replaceAll("/", "-").slice(1) + ".jpg",
    imageAlt: page.title,
  });
}
export function EnglishStorePage({
  path,
  catalog = [],
}: {
  path: EnglishPath;
  catalog?: CatalogProduct[];
}) {
  const page = englishStore[path];
  return (
    <article className="english-store">
      <header>
        {path === "/en" ? (
          <picture>
            <source
              type="image/avif"
              srcSet={`${scene440} 440w, ${scene768} 768w, ${scene1035} 1035w`}
              sizes="(max-width: 1180px) 94vw, 1110px"
            />
            <img src={page.scene} alt="" width="1035" height="800" fetchPriority="high" />
          </picture>
        ) : (
          <img src={page.scene} alt="" fetchPriority="high" />
        )}
        <div>
          <h1>{page.title}</h1>
          <p>{page.intro}</p>
        </div>
      </header>
      <section>
        <h2>{page.heading}</h2>
        <p>{page.body}</p>
        <a className="magic-button" href={page.href}>
          {page.action}
        </a>
        {catalog.length > 0 && (
          <ul className="english-catalog">
            {catalog.map((p) => (
              <li key={p.slug}>
                <a href={productPath(p.slug)}>
                  {p.imageUrl && (
                    <img src={p.imageUrl} alt="" loading="lazy" width="300" height="240" />
                  )}
                  <strong>{p.melody || p.shortName || p.name}</strong>
                  <span>
                    {p.availability === "available"
                      ? "Available"
                      : p.availability === "coming_soon"
                        ? "Coming soon"
                        : "Out of stock"}
                    {p.price != null &&
                      " · " +
                        new Intl.NumberFormat("en-GB", {
                          style: "currency",
                          currency: p.currency,
                        }).format(p.price)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}
