import { storeFormat, storeText } from "@/i18n/storefront";
import { Link } from "@tanstack/react-router";
import type { Product } from "@/data/products";
import { giftGuidesForProduct } from "@/data/gift-guides";

export function ProductMakingNote() {
  return (
    <aside className="product-making-note" aria-label={storeText("Procesul de fabricare")}>
      <Link to="/despre-cutiuta" className="product-making-note__link">
        <span>
          <small>{storeText("Dincolo de capac")}</small>
          <strong>{storeText("Vezi cum prinde viață cutiuța")}</strong>
        </span>
        <span aria-hidden="true">↗</span>
      </Link>
    </aside>
  );
}

export function ProductDiscovery({ product }: { product: Product }) {
  const content = product.discovery;
  if (!content?.intro) return null;
  const guides = giftGuidesForProduct(product.id)
    .filter((g) => !["secret-santa", "mos-nicolae"].includes(g.slug))
    .sort(
      (a, b) => Number(b.slug === "iubitori-de-pisici") - Number(a.slug === "iubitori-de-pisici"),
    )
    .slice(0, 8);
  return (
    <>
      <details className="product-discovery" aria-labelledby="discovery-title">
        <summary className="product-discovery__heading">
          <h2 id="discovery-title">{storeText("Idei de dăruit")}</h2>
        </summary>
        <div className="product-discovery__grid">
          <article>
            <h3>{storeText("Pentru cine")}</h3>
            <p>{storeText(content.audience)}</p>
          </article>
          <article>
            <h3>{storeText("Ocazii")}</h3>
            <ul className="discovery-occasions">
              {content.occasions.map((text) => (
                <li key={text}>{storeText(text)}</li>
              ))}
            </ul>
          </article>
          <article>
            <h3>{storeText("Unde își găsește locul")}</h3>
            <ul className="discovery-moments">
              {content.moments.map((text) => (
                <li key={text}>{storeText(text)}</li>
              ))}
            </ul>
          </article>
        </div>
        {!!content.fitReasons?.length && (
          <section className="discovery-fit" aria-labelledby="discovery-fit-title">
            <h3 id="discovery-fit-title">{storeText("I se potrivește?")}</h3>
            <p>{storeText("Câteva semne că ai găsit un dar pe gustul său.")}</p>
            <ul>
              {content.fitReasons.map((text) => (
                <li key={text}>{storeText(text)}</li>
              ))}
            </ul>
          </section>
        )}
        <details className="discovery-guides">
          <summary>{storeText("Explorează ghidurile de cadouri")}</summary>
          <nav
            aria-label={storeText("Ghiduri de cadouri potrivite acestui produs")}
            className="discovery-links"
          >
            {guides.map((guide) => (
              <Link key={guide.slug} to="/cadouri/$ocazie" params={{ ocazie: guide.slug }}>
                {storeText(guide.label)} ↗
              </Link>
            ))}
            <Link to="/cadouri">{storeText("Toate ghidurile ↗")}</Link>
          </nav>
        </details>
      </details>
      <section className="product-faq" aria-labelledby="product-faq-title">
        <h2 id="product-faq-title">{storeText("Întrebări frecvente")}</h2>
        <div className="discovery-questions">
          <details name="product-faq">
            <summary>{storeText("Ce melodie redă acest model?")}</summary>
            <p>
              {product.melody
                ? storeFormat`Melodia prezentată pentru acest model este ${product.melody}. Dacă fragmentul audio este disponibil în pagină, îl poți asculta înainte de a alege.`
                : storeText(
                    "Consultă detaliile modelului și cere confirmarea melodiei înainte de comandă.",
                  )}
            </p>
          </details>
          <details name="product-faq">
            <summary>{storeText("Cum funcționează manivela?")}</summary>
            <p>
              {storeText(
                "Melodia se aude cât timp rotești ușor manivela, atât cu capacul deschis, cât și cu el închis. Când te oprești, se oprește și muzica. Nu ai nevoie de baterii sau de o aplicație; rotește fără să forțezi mecanismul.",
              )}
            </p>
          </details>
          <details name="product-faq">
            <summary>{storeText("Pot alege altă melodie sau alt capac?")}</summary>
            <p>
              {storeText(
                "Modelul vine cu melodia și ilustrația prezentate în această pagină. Compară celelalte cutiuțe pentru alte teme. O dedicație pe un bilețel poate face darul personal fără să modifice produsul.",
              )}
            </p>
          </details>
          <details name="product-faq">
            <summary>{storeText("Cât de mare este cutiuța?")}</summary>
            <p>
              {storeText(
                "Este un obiect compact, potrivit pentru birou, bibliotecă sau vitrină. Dimensiunile exacte sunt în „Povestea cutiuței”, la „Dimensiuni”.",
              )}
            </p>
          </details>
          <details name="product-faq">
            <summary>{storeText("Primesc și decorurile din fotografii?")}</summary>
            <p>
              {storeText(
                "Nu. Comanda include numai cutiuța aleasă. Decorurile folosite pentru atmosferă în fotografii nu fac parte din produs.",
              )}
            </p>
          </details>
          <details name="product-faq">
            <summary>{storeText("Cum o păstrez frumoasă?")}</summary>
            <p>
              {storeText(
                "Păstreaz-o într-un loc uscat, departe de umezeală și soare puternic. Șterge lemnul cu o lavetă moale și rotește manivela fără să o forțezi.",
              )}
            </p>
          </details>
        </div>
      </section>
    </>
  );
}
