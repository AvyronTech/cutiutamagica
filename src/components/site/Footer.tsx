import { storeText } from "@/i18n/storefront";
import { isEnglishStore } from "@/i18n/storefront";
import { languagePair } from "@/lib/store-languages";
import { useSyncExternalStore } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { BrandMark } from "./BrandMark";
import { FooterScene } from "./FooterScene";
import avyronLogo from "@/assets/avyron-footer.webp";
import { PHONE_DISPLAY, PHONE_TEL } from "@/lib/whatsapp";
import { openConsentSettings } from "@/lib/cookie-consent";

const navGroups = [
  {
    title: "Alege cutiuța",
    items: [
      { to: "/produse", label: "Cutiuțe" },
      { to: "/cadouri", label: "Idei de cadouri" },
      { to: "/ghid-cadouri-personalizate", label: "Ghid de alegere" },
      { to: "/personalizeaza", label: "Personalizează Cutiuța" },
    ],
  },
  {
    title: "Comanda ta",
    items: [
      { to: "/cos", label: "Coșul meu" },
      { to: "/livrare", label: "Livrare" },
      { to: "/retur", label: "Retur și garanție" },
      { to: "/cont", label: "Contul meu" },
      { to: "/magic-rewards", label: "Magic Rewards" },
    ],
  },
  {
    title: "Informații",
    items: [
      { to: "/despre-cutiuta", label: "Despre cutiuță" },
      { to: "/termeni-de-utilizare", label: "Termeni de utilizare" },
      { to: "/politica-de-confidentialitate", label: "Confidențialitate" },
      { to: "/despre-noi", label: "Despre noi" },
    ],
  },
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

function footerInvitation(path: string) {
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
  const otherLanguage = isEnglishStore() ? "ro" : "en";
  const invitation = footerInvitation(pathname);
  const year = new Date().getFullYear();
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
              <Link to={invitation.to} className="magic-footer-cta">
                {storeText(invitation.label)} <span aria-hidden>↗</span>
              </Link>
            </div>
          </div>
          <address className="magic-footer-contact">
            <div>
              <span>{storeText("Întrebări")}</span>
              <a href="mailto:contact@cutiutamagica.eu">{storeText("contact@cutiutamagica.eu")}</a>
            </div>
            <div>
              <span>{storeText("Comenzi")}</span>
              <a href="mailto:comenzi@cutiutamagica.eu">{storeText("comenzi@cutiutamagica.eu")}</a>
            </div>
            <div>
              <span>{storeText("Telefon")}</span>
              <a href={`tel:${PHONE_TEL}`}>{storeText(PHONE_DISPLAY)}</a>
            </div>
          </address>
        </div>

        <nav className="magic-footer-nav" aria-label={storeText("Navigare subsol")}>
          {navGroups.map((group) => (
            <div key={group.title}>
              <strong>{storeText(group.title)}</strong>
              {group.items
                .filter(
                  (item) =>
                    !(languagePair(pathname)?.ro === "/cos" && item.to === "/personalizeaza"),
                )
                .map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    className={
                      item.to === "/termeni-de-utilizare" ? "magic-footer-terms" : undefined
                    }
                  >
                    {storeText(item.label)}
                    {isEnglishStore() && !languagePair(item.to) ? " (RO)" : ""}
                  </Link>
                ))}
              {group.title === "Informații" && (
                <button
                  type="button"
                  className="magic-footer-cookie-settings"
                  onClick={openConsentSettings}
                >
                  {storeText("Setări cookie-uri")}
                </button>
              )}
            </div>
          ))}
        </nav>

        <div className="magic-footer-bottom">
          <FooterTrustBadges />
          {pair && (
            <a
              href={pair[otherLanguage] + search + hash}
              hrefLang={otherLanguage}
              lang={otherLanguage}
              onClick={() => {
                try {
                  localStorage.setItem("cutiuta:menu-language", otherLanguage);
                } catch {
                  /* optional storage */
                }
              }}
            >
              {storeText(otherLanguage === "en" ? "English" : "Română")}
            </a>
          )}
          <p>
            © {storeText(year)}
            {storeText(" Cutiuța Magică")}
          </p>
        </div>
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
          src="/anpc-sal.webp"
          alt={storeText("ANPC: Soluționarea alternativă a litigiilor")}
          width={234}
          height={58}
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
    </section>
  );
}
