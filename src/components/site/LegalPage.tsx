import type { ReactNode } from "react";
import { ArrowDownRight, ChevronDown } from "lucide-react";
import type { getPublicSeller } from "@/lib/legal.functions";
import { normalizeRomanianDisplayText } from "@/lib/romanian-text";
import "./legal-page.css";

type LegalLink = { id: string; title: string };

function LegalContents({ links }: { links: readonly LegalLink[] }) {
  return (
    <ol>
      {links.map(({ id, title }) => (
        <li key={id}>
          <a href={`#${id}`}>{title}</a>
        </li>
      ))}
    </ol>
  );
}

export function LegalPage({
  theme,
  title,
  intro,
  children,
  updatedAt = "15 septembrie 2026",
  contents,
  quickLinks,
  contentsAtEnd = false,
}: {
  theme: "termeni" | "confidentialitate";
  title: string;
  intro: string;
  children: ReactNode;
  updatedAt?: string;
  contents: readonly LegalLink[];
  quickLinks: readonly LegalLink[];
  contentsAtEnd?: boolean;
}) {
  const scene = `/scenes/legal/${theme}`;
  return (
    <article className="legal-page" data-legal-theme={theme}>
      <header className="legal-page__hero">
        <div className="legal-page__heading">
          <p className="legal-page__eyebrow">Cutiuța Magică</p>
          <h1>{title}</h1>
          <p className="legal-page__intro">{intro}</p>
          <p className="legal-page__revision">Actualizat la {updatedAt}</p>
        </div>
        <picture aria-hidden="true">
          <source
            type="image/avif"
            srcSet={`${scene}-480.avif 480w, ${scene}-960.avif 960w`}
            sizes="(max-width: 760px) calc(100vw - 28px), 480px"
          />
          <img
            src={`${scene}-480.webp`}
            srcSet={`${scene}-480.webp 480w, ${scene}-960.webp 960w`}
            sizes="(max-width: 760px) calc(100vw - 28px), 480px"
            alt=""
            width={960}
            height={640}
            decoding="async"
          />
        </picture>
      </header>
      <nav className="legal-page__quick-links" aria-label="Acces rapid">
        {quickLinks.map(({ id, title }) => (
          <a key={id} href={`#${id}`}>
            {title} <ArrowDownRight size={17} aria-hidden />
          </a>
        ))}
      </nav>
      <div className={`legal-page__layout${contentsAtEnd ? " legal-page__layout--stacked" : ""}`}>
        {!contentsAtEnd && (
          <>
            <nav className="legal-page__contents-desktop" aria-label="Cuprins">
              <p>Cuprins</p>
              <LegalContents links={contents} />
            </nav>
            <details className="legal-page__contents-mobile">
              <summary>
                Cuprins <ChevronDown size={18} aria-hidden />
              </summary>
              <nav aria-label="Cuprins">
                <LegalContents links={contents} />
              </nav>
            </details>
          </>
        )}
        <div className="legal-page__body">{children}</div>
        {contentsAtEnd && (
          <nav className="legal-page__contents-end" aria-labelledby="legal-contents-title">
            <h2 id="legal-contents-title">Cuprins</h2>
            <LegalContents links={contents} />
          </nav>
        )}
      </div>
    </article>
  );
}
export function LegalSection({
  title,
  children,
  id,
}: {
  title: string;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined}>
      <h2 id={id ? `${id}-title` : undefined} className="mb-3 font-display text-2xl">
        {title}
      </h2>
      <div className="space-y-3 text-muted-foreground">{children}</div>
    </section>
  );
}
export function SellerIdentity({
  seller,
}: {
  seller: Awaited<ReturnType<typeof getPublicSeller>>;
}) {
  return (
    <address className="not-italic">
      <strong>{normalizeRomanianDisplayText(seller.legal_name)}</strong>
      <br />
      CUI {seller.tax_id}
      <br />
      {seller.registration_number && (
        <>
          Registrul Comerțului: {normalizeRomanianDisplayText(seller.registration_number)}
          <br />
        </>
      )}
      <a href={`mailto:${seller.public_email || "contact@cutiutamagica.eu"}`}>
        {seller.public_email || "contact@cutiutamagica.eu"}
      </a>
      {seller.public_phone && (
        <>
          <br />
          Telefon: {seller.public_phone}
        </>
      )}
    </address>
  );
}
