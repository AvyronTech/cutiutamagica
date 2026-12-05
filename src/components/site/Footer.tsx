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
      { to: "/personalizeaza", label: "Personalizează Cutiuța" },
    ],
  },
  {
    title: "Comanda ta",
    items: [
      { to: "/comanda", label: "Comandă" },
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
      { to: "/termeni-de-utilizare", label: "Termeni" },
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
  guide: {
    title: "Ce melodie i-ar aminti de tine?",
    to: "/ghid-cadouri-personalizate",
    label: "Găsește un cadou pe gustul său",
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
  if (path === "/" || path === "/despre-noi") return invitations.guide;
  return invitations.catalog;
}

export function Footer({ pathname }: { pathname: string }) {
  if (pathname === "/en" || pathname.startsWith("/en/")) return <EnglishFooter />;
  const invitation = footerInvitation(pathname);
  const year = new Date().getFullYear();
  return (
    <footer className="magic-footer text-[color:var(--cream)]">
      <div className="magic-footer-details">
        <div className="magic-footer-top">
          <div className="magic-footer-brand">
            <Link to="/" aria-label="Cutiuța Magică — Acasă">
              <BrandMark className="magic-footer-brandmark" sizes="38px" lazy />
              <span>
                Cutiuța <em>Magică</em>
              </span>
            </Link>
            <p>O cutiuță din lemn, o manivelă și o melodie pentru cineva drag.</p>
            <div className="magic-footer-invitation">
              <div className="magic-footer-invitation-copy">
                <h2>{invitation.title}</h2>
              </div>
              <Link to={invitation.to} className="magic-footer-cta">
                {invitation.label} <span aria-hidden>↗</span>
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
                <Link key={item.label} to={item.to}>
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
          <a href="/en" hrefLang="en" lang="en">
            English
          </a>
          <p>© {year} Cutiuța Magică</p>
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
    </section>
  );
}

function EnglishFooter() {
  const groups = [
    [
      "Shop",
      [
        ["Music boxes", "/en/music-boxes"],
        ["Personalise a box", "/en/personalised-music-box"],
        ["Gift ideas", "/en/gift-ideas"],
      ],
    ],
    [
      "Your order",
      [
        ["Delivery", "/en/delivery"],
        ["Returns", "/en/returns"],
        ["Magic Rewards", "/en/magic-rewards"],
      ],
    ],
    [
      "Our workshop",
      [
        ["Inside a music box", "/en/how-a-music-box-works"],
        ["About us", "/en/about-us"],
        ["Terms (RO)", "/termeni-de-utilizare"],
        ["Privacy (RO)", "/politica-de-confidentialitate"],
      ],
    ],
  ] as const;
  return (
    <footer className="magic-footer text-[color:var(--cream)]">
      <div className="magic-footer-details">
        <div className="magic-footer-top">
          <div className="magic-footer-brand">
            <a href="/en">
              <BrandMark className="magic-footer-brandmark" sizes="38px" lazy /> Cutiuța Magică
            </a>
            <p>A wooden box, a familiar melody and someone special.</p>
          </div>
          <address>
            <a href="mailto:contact@cutiutamagica.eu">contact@cutiutamagica.eu</a>
            <br />
            <a href={`tel:${PHONE_TEL}`}>{PHONE_DISPLAY}</a>
          </address>
        </div>
        <nav className="magic-footer-nav" aria-label="Footer navigation">
          {groups.map(([group, items]) => (
            <div key={group}>
              <strong>{group}</strong>
              {items.map(([label, href]) => (
                <a href={href} key={href}>
                  {label}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <button onClick={openConsentSettings}>Cookie settings</button>
        <div className="magic-footer-bottom">
          <FooterTrustBadges />
          <a
            href="/"
            hrefLang="ro"
            lang="ro"
            onClick={() => {
              try {
                localStorage.setItem("cutiuta:menu-language", "ro");
              } catch {
                /* optional */
              }
            }}
          >
            Română
          </a>
          <p>© {new Date().getFullYear()} Cutiuța Magică</p>
        </div>
      </div>
    </footer>
  );
}
