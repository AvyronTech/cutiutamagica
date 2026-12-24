import { isEnglishStore, storeText } from "@/i18n/storefront";
import { languagePair } from "@/lib/store-languages";
import { storefrontFooterVariant } from "@/lib/storefront-footer";
import { journalLanguagePaths } from "@/features/journal/paths";
import { useSyncExternalStore } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { BrandMark } from "./BrandMark";
import { CurrencyPreference, CurrencyRateNotice } from "./CurrencyPreference";
import { FooterScene } from "./FooterScene";
import avyronLogo from "@/assets/avyron-footer.webp";
import { messageForPath, PHONE_TEL, waLink } from "@/lib/whatsapp";
import { ArrowUpRight, Mail, MessageCircle, Phone } from "lucide-react";
import { openConsentSettings } from "@/lib/cookie-consent";
import "./compact-footer.css";

const navGroups = [
  {
    title: "Alege cutiuța",
    items: [
      { to: "/produse", label: "Cutiuțe" },
      { to: "/melodii", label: "Melodii" },
      { to: "/cadouri", label: "Idei de cadouri" },
      { to: "/ghid-cadouri-personalizate", label: "Ghid de alegere" },
      { to: "/cadouri-corporate", label: "Cadouri Corporate" },
    ],
  },
  {
    title: "Comanda ta",
    items: [
      { to: "/cos", label: "Coșul Meu" },
      { to: "/livrare", label: "Livrare" },
      { to: "/retur", label: "Retur" },
    ],
  },
  {
    title: "Informații",
    items: [
      { to: "/despre-cutiuta", label: "Despre cutiuță" },
      { to: "/termeni-de-utilizare", label: "Termeni de utilizare" },
      { to: "/politica-de-confidentialitate", label: "Confidențialitate & GDPR" },
    ],
  },
] as const;

const workshopLinks = [
  { to: "/cont", label: "Contul Tău" },
  { to: "/despre-noi", label: "Despre Noi" },
  { to: "/magic-rewards", label: "Magic Stars" },
  { to: "/personalizeaza", label: "Personalizează Cutiuța" },
] as const;

const invitations = {
  workshop: {
    title: "Ce fotografie ai pune pe capac?",
    to: "/personalizeaza",
    label: "Personalizează Cutiuța",
  },
  delivery: {
    title: "Vrei să afli cum ajunge cadoul la tine?",
    to: "/livrare",
    label: "Vezi opțiunile de livrare",
  },
  returns: {
    title: "Ai nevoie de ajutor după ce ai deschis coletul?",
    to: "/retur",
    label: "Retur și garanție",
  },
  giftCatalog: {
    title: "Ce melodie i-ar aminti de tine?",
    to: "/produse",
    label: "Vezi toate cutiuțele",
  },
  catalog: {
    title: "Pentru cine alegi următoarea melodie?",
    to: "/produse",
    label: "Descoperă cutiuțele muzicale",
  },
} as const;

function footerInvitation(pathname: string) {
  const path = languagePair(pathname)?.ro ?? pathname;
  if (path === "/cadouri-din-strainatate")
    return {
      title: "Trimite o cutiuță cadou, oriunde te-ai afla.",
      to: "/cadouri-din-strainatate",
      label: "Trimite o Cutiuță Cadou",
    } as const;
  if (path === "/arhiva-colectiilor") return invitations.catalog;
  if (path === "/livrare" || path === "/cont") return invitations.returns;
  if (path === "/comanda" || path === "/personalizeaza") return invitations.delivery;
  if (
    path === "/produse" ||
    path.startsWith("/produs-cutiuta-muzicala-") ||
    path === "/despre-cutiuta"
  )
    return invitations.workshop;
  if (path === "/" || path === "/despre-noi") return invitations.giftCatalog;
  return invitations.catalog;
}

function subscribeToHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function rememberFooterLanguage(language: "ro" | "en") {
  try {
    localStorage.setItem("cutiuta:menu-language", language);
  } catch {
    /* Optional preference storage. */
  }
}

export function Footer({ pathname }: { pathname: string }) {
  const pair = languagePair(pathname);
  const article = useRouterState({
    select: ({ matches }) =>
      matches.find(
        (match) => match.routeId === "/jurnal/$slug" || match.routeId === "/en/journal/$slug",
      )?.loaderData?.article,
  });
  const search = useRouterState({ select: ({ location }) => location.searchStr });
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => "",
  );
  const english = isEnglishStore();
  const otherLanguage = english ? "ro" : "en";
  const year = new Date().getFullYear();
  const variant = storefrontFooterVariant(pathname);
  if (variant === "compact") return <CompactFooter english={english} year={year} />;

  const journal = variant === "journal";
  const journalHome = { ro: "/jurnal", en: journalLanguagePaths["/jurnal"] };
  const translation =
    journal && article
      ? {
          ro: `${journalHome.ro}/${article.copy.ro.slug}`,
          en: `${journalHome.en}/${article.copy.en.slug}`,
        }
      : pair;
  const languageTarget = translation
    ? translation[otherLanguage] + search + hash
    : journal
      ? journalHome[otherLanguage]
      : null;
  const languageLabel =
    journal && !translation
      ? english
        ? "Jurnal în română"
        : "English journal"
      : english
        ? "Română"
        : "English";
  const invitation = footerInvitation(pathname);
  const showCurrency = !journal && (pair?.ro ?? pathname) !== "/comanda";
  return (
    <footer className="magic-footer text-[color:var(--cream)]">
      <FooterScene />
      <div className="magic-footer-details">
        <div className="magic-footer-top">
          <div className="magic-footer-brand">
            <Link to="/" aria-label={storeText("Cutiuța Magică — Acasă")}>
              <BrandMark className="magic-footer-brandmark" sizes="38px" lazy />
              <span>
                {storeText("Cutiuța ")}
                <em>{storeText("Magică")}</em>
              </span>
            </Link>
            <p>{storeText("O cutiuță din lemn, o manivelă și o melodie pentru cineva drag.")}</p>
            <div className="magic-footer-invitation">
              <div className="magic-footer-invitation-copy">
                <h2>{storeText(invitation.title)}</h2>
              </div>
              <Link
                to={invitation.to}
                hash={invitation.to === "/cadouri-din-strainatate" ? "trimite-cadou" : undefined}
                className="magic-footer-cta"
              >
                {storeText(invitation.label)} <span aria-hidden>↗</span>
              </Link>
            </div>
          </div>
          <div className="magic-footer-shortcuts">
            <nav className="magic-footer-workshop" aria-labelledby="footer-workshop-title">
              <strong id="footer-workshop-title">{storeText("Atelierul")}</strong>
              {workshopLinks.map(({ to, label }) => (
                <Link key={to} to={to}>
                  {storeText(label)}
                  {english && !languagePair(to) ? " (RO)" : ""}
                </Link>
              ))}
            </nav>
            <address className="magic-footer-contact">
              <a href={`tel:${PHONE_TEL}`}>
                <Phone aria-hidden /> {storeText("Telefon")}
              </a>
              <a href="mailto:contact@cutiutamagica.eu">
                <Mail aria-hidden /> {storeText("E-mail")}
              </a>
              <a
                href={waLink(messageForPath(pathname, english))}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle aria-hidden /> WhatsApp
              </a>
            </address>
          </div>
        </div>

        <nav className="magic-footer-nav" aria-label={storeText("Navigare subsol")}>
          {navGroups.map((group) => (
            <div key={group.title}>
              <strong>{storeText(group.title)}</strong>
              {group.items.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  className={item.to === "/termeni-de-utilizare" ? "magic-footer-terms" : undefined}
                >
                  {storeText(item.label)}
                  {english && !languagePair(item.to) ? " (RO)" : ""}
                </Link>
              ))}
              {journal && group.title === "Alege cutiuța" && (
                <Link to="/arhiva-colectiilor">{storeText("Arhiva colecțiilor")}</Link>
              )}
              {group.title === "Comanda ta" && (
                <>
                  {pair?.ro !== journalHome.ro && (
                    <a href={journalHome[english ? "en" : "ro"]}>
                      {english ? "The Cutiuța Journal" : "Jurnalul Cutiuței"}
                    </a>
                  )}
                  {(showCurrency || languageTarget) && (
                    <div className="magic-footer-preferences">
                      {showCurrency && <CurrencyPreference english={english} footer />}
                      {languageTarget && (
                        <a
                          className="magic-footer-language"
                          href={languageTarget}
                          hrefLang={otherLanguage}
                          lang={otherLanguage}
                          aria-label={languageLabel}
                          onClick={() => rememberFooterLanguage(otherLanguage)}
                        >
                          <span className="magic-footer-language__short" aria-hidden>
                            {otherLanguage.toUpperCase()}
                          </span>
                          <span className="magic-footer-language__full">{languageLabel}</span>
                        </a>
                      )}
                    </div>
                  )}
                </>
              )}
              {group.title === "Informații" && <FooterInformationActions />}
            </div>
          ))}
        </nav>

        <div className="magic-footer-bottom">
          <FooterTrustBadges />
          <p>
            © {storeText(year)}
            {storeText(" Cutiuța Magică")}
          </p>
        </div>
        {showCurrency && <CurrencyRateNotice english={english} footer />}
      </div>
    </footer>
  );
}

function FooterInformationActions() {
  return (
    <>
      <Link to="/asistent-cadouri">Magic Digital Experiences</Link>
      <button type="button" className="magic-footer-cookie-settings" onClick={openConsentSettings}>
        {storeText("Setări cookie-uri")}
      </button>
    </>
  );
}

function FooterTrustBadges() {
  return (
    <section
      aria-label={storeText("Protecția consumatorului și procesatori de plăți")}
      className="magic-footer-consumer"
    >
      <FooterAnpcBadge />
      <a
        href="https://stripe.com/"
        target="_blank"
        rel="noopener noreferrer"
        className="footer-provider"
      >
        <img
          src="/powered-by-stripe.svg"
          alt={storeText("Powered by Stripe")}
          width="150"
          height="34"
          loading="lazy"
          decoding="async"
        />
      </a>
      <a
        href="https://netopia-payments.com/"
        target="_blank"
        rel="noopener noreferrer"
        className="footer-provider"
      >
        <img
          src="/netopia-payments.svg"
          alt={storeText("NETOPIA Payments")}
          width="90"
          height="34"
          loading="lazy"
          decoding="async"
        />
      </a>
      <FooterAvyron />
    </section>
  );
}

function FooterAnpcBadge() {
  return (
    <a
      href="https://reclamatiisal.anpc.ro"
      target="_blank"
      rel="noopener noreferrer"
      aria-label={storeText("ANPC: Soluționarea alternativă a litigiilor")}
      className="magic-anpc-badge"
    >
      <img
        src="/anpc-sal.png"
        alt={storeText("ANPC: Soluționarea alternativă a litigiilor")}
        width={468}
        height={116}
        loading="lazy"
        decoding="async"
      />
    </a>
  );
}

function FooterAvyron() {
  return (
    <a
      href="https://avyron.ro"
      target="_blank"
      rel="noopener noreferrer"
      aria-label={storeText("Avyron — descoperă-ne")}
      className="magic-footer-avyron"
    >
      <img
        src={avyronLogo}
        alt={storeText("Avyron")}
        width={1774}
        height={485}
        loading="lazy"
        decoding="async"
      />
    </a>
  );
}

function CompactFooter({ english, year }: { english: boolean; year: number }) {
  return (
    <footer
      className="magic-footer magic-footer--compact text-[color:var(--cream)]"
      data-footer-context="context"
    >
      <div className="magic-footer-details context-footer-details">
        <div className="context-footer-top">
          <div className="magic-footer-brand">
            <Link to="/" aria-label={storeText("Cutiuța Magică — Acasă")}>
              <BrandMark className="magic-footer-brandmark" sizes="38px" lazy />
              <span>
                Cutiuța <em>Magică</em>
              </span>
            </Link>
          </div>
          <nav className="context-footer-links" aria-label={storeText("Navigare subsol")}>
            <Link to="/livrare">
              {storeText("Livrare")} <ArrowUpRight size={13} aria-hidden />
            </Link>
            <Link to="/retur">
              {english ? "Returns and warranty" : "Retur și garanție"}
              <ArrowUpRight size={13} aria-hidden />
            </Link>
          </nav>
        </div>

        <nav
          className="context-footer-utility"
          aria-label={english ? "Contact and information" : "Contact și informații"}
        >
          <a href="mailto:contact@cutiutamagica.eu">
            <Mail size={15} aria-hidden /> Contact
          </a>
          <Link to="/termeni-de-utilizare">
            {english ? "Terms of use (RO)" : "Termeni de utilizare"}
          </Link>
          <Link to="/politica-de-confidentialitate">
            {english ? "Privacy (RO)" : "Confidențialitate"}
          </Link>
          <div className="context-footer-information">
            <FooterInformationActions />
          </div>
        </nav>

        <div className="context-footer-end">
          <p>© {year} Cutiuța Magică</p>
          <FooterAnpcBadge />
          <FooterAvyron />
        </div>
      </div>
    </footer>
  );
}
