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
        <img src={page.scene} alt="" fetchPriority="high" />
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
