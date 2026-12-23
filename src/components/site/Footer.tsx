import { isEnglishStore, storeText } from "@/i18n/storefront";
import { languagePair } from "@/lib/store-languages";
import { storefrontMenuKeys, menuDestinations } from "@/lib/storefront-navigation";
import { isJournalPath, JOURNAL_ARCHIVE_STORY_PATH } from "@/features/journal/paths";
import { useSyncExternalStore } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { BrandMark } from "./BrandMark";
import { CurrencyPreference, CurrencyRateNotice } from "./CurrencyPreference";
import { FooterScene } from "./FooterScene";
import avyronLogo from "@/assets/avyron-footer.webp";
import { messageForPath, PHONE_TEL, waLink } from "@/lib/whatsapp";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { openConsentSettings } from "@/lib/cookie-consent";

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

export function Footer({ pathname }: { pathname: string }) {
  const pair = languagePair(pathname);
  const search = useRouterState({ select: ({ location }) => location.searchStr });
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => "",
  );
  const english = isEnglishStore();
  const otherLanguage = english ? "ro" : "en";
  const invitation = footerInvitation(pathname);
  const home = (pair?.ro ?? pathname) === "/";
  const menuKeys = storefrontMenuKeys(pathname);
  const contextualItems = menuKeys
    .filter((key) => !["delivery", "returns", "about", "personalize", "journal"].includes(key))
    .map((key) => menuDestinations[key]);
  const year = new Date().getFullYear();
  if (isJournalPath(pathname) || pathname === JOURNAL_ARCHIVE_STORY_PATH)
    return <JournalFooter english={english} year={year} />;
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
              {workshopLinks
                .filter(
                  ({ to }) => to !== "/personalizeaza" || home || menuKeys.includes("personalize"),
                )
                .map(({ to, label }) => (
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
              {(home || group.title !== "Alege cutiuța"
                ? [...group.items]
                : contextualItems.map(({ to, label }) => ({ to, label }))
              ).map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  className={item.to === "/termeni-de-utilizare" ? "magic-footer-terms" : undefined}
                >
                  {storeText(item.label)}
                  {english && !languagePair(item.to) ? " (RO)" : ""}
                </Link>
              ))}
              {group.title === "Comanda ta" && (
                <>
                  <a href={english ? "/en/journal" : "/jurnal"}>
                    {english ? "The Cutiuța Journal" : "Jurnalul Cutiuței"}
                  </a>
                  <Link to="/asistent-cadouri">Magic Digital Experiences</Link>
                  <div className="magic-footer-preferences">
                    <CurrencyPreference english={english} footer />
                    {pair && (
                      <a
                        className="magic-footer-language"
                        href={pair[otherLanguage] + search + hash}
                        hrefLang={otherLanguage}
                        lang={otherLanguage}
                        aria-label={otherLanguage === "en" ? "English" : "Română"}
                        onClick={() => {
                          try {
                            localStorage.setItem("cutiuta:menu-language", otherLanguage);
                          } catch {
                            /* optional storage */
                          }
                        }}
                      >
                        <span className="magic-footer-language__short" aria-hidden>
                          {otherLanguage.toUpperCase()}
                        </span>
                        <span className="magic-footer-language__full">
                          {otherLanguage === "en" ? "English" : "Română"}
                        </span>
                      </a>
                    )}
                  </div>
                </>
              )}
              {group.title === "Informații" && (
                <>
                  <button
                    type="button"
                    className="magic-footer-cookie-settings"
                    onClick={openConsentSettings}
                  >
                    {storeText("Setări cookie-uri")}
                  </button>
                </>
              )}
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
        <CurrencyRateNotice english={english} footer />
      </div>
    </footer>
  );
}

function FooterTrustBadges() {
  return (
    <section
      aria-label={storeText("Protecția consumatorului și procesatori de plăți")}
      className="magic-footer-consumer"
    >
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

/** A journal visit ends with a few relevant routes back to the shop and legal preferences. */
function JournalFooter({ english, year }: { english: boolean; year: number }) {
  return (
    <footer className="magic-footer magic-footer--journal text-[color:var(--cream)]">
      <FooterScene />
      <div className="magic-footer-details">
        <div className="journal-footer-layout">
          <div className="magic-footer-brand">
            <Link to="/" aria-label={english ? "Cutiuța Magică — Home" : "Cutiuța Magică — Acasă"}>
              <BrandMark className="magic-footer-brandmark" sizes="38px" lazy />
              <span>
                Cutiuța <em>Magică</em>
              </span>
            </Link>
            <p>
              {english
                ? "Stories, melodies and thoughtful gifts."
                : "Povești, melodii și daruri alese cu suflet."}
            </p>
            <div className="journal-footer-cta">
              <Link to="/produse" className="magic-footer-cta">
                {english ? "Discover the music boxes" : "Descoperă cutiuțele"}{" "}
                <span aria-hidden>↗</span>
              </Link>
            </div>
          </div>
          <nav aria-label={english ? "Explore" : "Descoperă"}>
            <strong>{english ? "Explore" : "Descoperă"}</strong>
            <a href={english ? "/en/journal" : "/jurnal"}>
              {english ? "The Cutiuța Journal" : "Jurnalul Cutiuței"}
            </a>
            <Link to="/ghid-cadouri-personalizate">
              {english ? "Gift guides" : "Ghiduri de cadouri"}
            </Link>
            <Link to="/personalizeaza">
              {english ? "Personalise your music box" : "Personalizează Cutiuța"}
            </Link>
            <Link to="/melodii">{english ? "Melodies" : "Melodii"}</Link>
          </nav>
          <nav aria-label={english ? "Help & information" : "Ajutor și informații"}>
            <strong>{english ? "Help & information" : "Ajutor și informații"}</strong>
            <Link to="/livrare">{english ? "Delivery" : "Livrare"}</Link>
            <Link to="/retur">{english ? "Returns" : "Retur"}</Link>
            <a href="mailto:contact@cutiutamagica.eu">{english ? "Contact us" : "Contact"}</a>
            <Link to="/termeni-de-utilizare">
              {english ? "Terms of use (RO)" : "Termeni de utilizare"}
            </Link>
            <Link to="/politica-de-confidentialitate">
              {english ? "Privacy & GDPR (RO)" : "Confidențialitate & GDPR"}
            </Link>
            <button
              type="button"
              className="magic-footer-cookie-settings"
              onClick={openConsentSettings}
            >
              {english ? "Cookie settings" : "Setări cookie-uri"}
            </button>
          </nav>
        </div>
        <div className="journal-footer-end">
          <FooterAvyron />
          <CurrencyPreference english={english} footer />
          <p>© {year} Cutiuța Magică</p>
        </div>
        <CurrencyRateNotice english={english} footer />
      </div>
    </footer>
  );
}
