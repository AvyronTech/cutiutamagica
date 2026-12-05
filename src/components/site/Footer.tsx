import { Link } from "@tanstack/react-router";
import { BrandMark } from "./BrandMark";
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
      { to: "/personalizeaza", label: "Personalizare" },
    ],
  },
  {
    title: "Comanda ta",
    items: [
      { to: "/comanda", label: "Comandă" },
      { to: "/livrare", label: "Livrare, retur și garanție" },
      { to: "/livrare", hash: "formular-retur", label: "Retrageți-vă din contract aici" },
      { to: "/cont", label: "Contul meu" },
      { to: "/magic-rewards", label: "Magic Rewards" },
    ],
  },
  {
    title: "Informații",
    items: [
      { to: "/despre-cutiuta", label: "Despre cutiuță" },
      { to: "/termeni-de-utilizare", label: "Termeni" },
      { to: "/politica-de-confidentialitate", label: "Confidențialitate" },
      { to: "/despre-noi", label: "Despre noi" },
    ],
  },
] as const;

export function Footer({ pathname }: { pathname: string }) {
  const workshopLink = pathname === "/produse" || pathname.startsWith("/produs-cutiuta-muzicala-");
  const orderHelp = pathname === "/comanda" || pathname === "/cont";
  const year = new Date().getFullYear();
  return (
    <footer className="magic-footer text-[color:var(--cream)]">
      <div className="magic-footer-details">
        <div className="magic-footer-top">
          <div className="magic-footer-brand">
            <Link to="/" aria-label="Cutiuța Magică — Acasă">
              <BrandMark className="magic-footer-brandmark" lazy />
              <span>
                Cutiuța <em>Magică</em>
              </span>
            </Link>
            <p>O cutiuță din lemn, o manivelă și o melodie pentru cineva drag.</p>
            <div className="magic-footer-invitation">
              <div className="magic-footer-invitation-copy">
                <h2>
                  {orderHelp
                    ? "Ai nevoie de ajutor cu o comandă?"
                    : workshopLink
                      ? "Ce fotografie ai pune pe capac?"
                      : "Ce melodie ai alege pentru cineva drag?"}
                </h2>
              </div>
              <Link
                to={orderHelp ? "/livrare" : workshopLink ? "/personalizeaza" : "/produse"}
                className="magic-footer-cta"
              >
                {orderHelp
                  ? "Livrare, retur și garanție"
                  : workshopLink
                    ? "Personalizează o cutiuță"
                    : "Explorează cutiuțele muzicale"}{" "}
                <span aria-hidden>↗</span>
              </Link>
            </div>
          </div>
          <address className="magic-footer-contact">
            <div>
              <span>Întrebări</span>
              <a href="mailto:contact@cutiutamagica.eu">contact@cutiutamagica.eu</a>
            </div>
            <div>
              <span>Comenzi</span>
              <a href="mailto:comenzi@cutiutamagica.eu">comenzi@cutiutamagica.eu</a>
            </div>
            <div>
              <span>Telefon</span>
              <a href={`tel:${PHONE_TEL}`}>{PHONE_DISPLAY}</a>
            </div>
          </address>
        </div>

        <nav className="magic-footer-nav" aria-label="Navigare subsol">
          {navGroups.map((group) => (
            <div key={group.title}>
              <strong>{group.title}</strong>
              {group.items.map((item) => (
                <Link key={item.label} to={item.to} hash={"hash" in item ? item.hash : undefined}>
                  {item.label}
                </Link>
              ))}
              {group.title === "Informații" && (
                <button
                  type="button"
                  className="magic-footer-cookie-settings"
                  onClick={openConsentSettings}
                >
                  Setări cookie-uri
                </button>
              )}
            </div>
          ))}
        </nav>

        <div className="magic-footer-bottom">
          <FooterTrustBadges />
          <p>© {year} Cutiuța Magică</p>
          <a
            href="https://avyron.ro"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Avyron — descoperă-ne"
            className="magic-footer-avyron"
          >
            <img
              src={avyronLogo}
              alt="Avyron"
              width={1774}
              height={485}
              loading="lazy"
              decoding="async"
            />
          </a>
        </div>
      </div>
    </footer>
  );
}

function FooterTrustBadges() {
  return (
    <section
      aria-label="Protecția consumatorului și procesatori de plăți"
      className="magic-footer-consumer"
    >
      <a
        href="https://reclamatiisal.anpc.ro"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="ANPC: Soluționarea alternativă a litigiilor"
        className="magic-anpc-badge"
      >
        <img
          src="/anpc-sal.webp"
          alt="ANPC: Soluționarea alternativă a litigiilor"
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
          alt="Powered by Stripe"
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
          alt="NETOPIA Payments"
          width="90"
          height="34"
          loading="lazy"
          decoding="async"
        />
      </a>
    </section>
  );
}
