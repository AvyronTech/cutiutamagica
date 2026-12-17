import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { editorialImage, type EditorialArticle } from "@/data/editorial-articles";

export function EditorialCards({ articles }: { articles: readonly EditorialArticle[] }) {
  return (
    <div className="editorial-cards">
      {articles.map((article) => (
        <Link
          key={article.slug}
          to="/articole/$slug"
          params={{ slug: article.slug }}
          className="editorial-card"
        >
          <img
            src={article.image + "-800.jpg"}
            srcSet={article.image + "-800.jpg 800w, " + editorialImage(article) + " 1600w"}
            sizes="(max-width: 580px) 90vw, (max-width: 1100px) 45vw, 510px"
            width={800}
            height={450}
            alt={article.imageAlt}
            loading="lazy"
            decoding="async"
          />
          <div className="editorial-card__copy">
            <span className="editorial-kicker">{article.category}</span>
            <h3>{article.title}</h3>
            <p>{article.description}</p>
            <span className="editorial-card__action">
              Citește articolul <ArrowUpRight size={16} aria-hidden />
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
