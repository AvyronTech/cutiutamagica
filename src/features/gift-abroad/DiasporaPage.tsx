import {
  ArrowRight,
  Gift,
  HeartHandshake,
  MapPin,
  Music2,
  PackageCheck,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useShop } from "@/store/shop";
import { ProductImage } from "@/components/site/ProductImage";
import { isEnglishStore } from "@/i18n/storefront";
import { productLink } from "@/lib/product-url";
import { GiftWizard } from "./GiftWizard";
import { GiftAudio } from "./GiftAudio";
import { giftModels, giftModelName } from "./model";
import "./gift-abroad.css";
export function DiasporaPage() {
  const en = isEnglishStore(),
    t = (ro: string, english: string) => (en ? english : ro);
  const { products } = useShop();
  const models = giftModels
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const journey = [
    {
      icon: Music2,
      title: t("Alege cutiuța care îi seamănă", "Choose their music box"),
      text: t(
        "Ascultă melodiile, alege unul sau mai multe daruri și, dacă dorești, creează o cutiuță cu fotografia ta.",
        "Listen to the melodies, choose one or more gifts and, if you wish, create a box with your own photograph.",
      ),
    },
    {
      icon: Gift,
      title: t("Lasă un gând de suflet", "Leave a heartfelt thought"),
      text: t(
        "Adaugă o felicitare cu mesajul tău și parfumul discret al atelierului, pentru o surpriză personală.",
        "Add a greeting card with your own words and the atelier's subtle fragrance for a personal surprise.",
      ),
    },
    {
      icon: Truck,
      title: t("Alege destinația și achită online", "Choose the destination and pay online"),
      text: t(
        "Completează datele destinatarului, alege curierul sau easyboxul disponibil și confirmă totalul prin plată securizată cu cardul.",
        "Enter the recipient's details, choose an available courier or locker and confirm the total with secure card payment.",
      ),
    },
    {
      icon: PackageCheck,
      title: t("Darul ajunge acasă", "The gift arrives home"),
      text: t(
        "Destinatarul primește notificarea livrării. Documentele fiscale ajung la cumpărător, iar coletul este achitat în avans.",
        "The recipient receives delivery notifications. Billing documents go to the buyer, and the parcel is paid for in advance.",
      ),
    },
  ];
  const faq = [
    {
      q: t(
        "Pot trimite un cadou din Italia, Germania, Franța sau Marea Britanie?",
        "Can I send a gift from Italy, Germany, France or the UK?",
      ),
      a: t(
        "Da, poți plasa comanda din străinătate și achita online dacă emitentul cardului autorizează tranzacția. Coletul se livrează la o destinație din România.",
        "Yes, order from abroad and pay online if your card issuer authorises the transaction. The parcel is delivered to a destination in Romania.",
      ),
    },
    {
      q: t("Cum ajunge cadoul la destinatar?", "How does the gift reach the recipient?"),
      a: t(
        "Poți alege livrarea prin curier la adresă sau într-un locker disponibil. Introdu numele și telefonul destinatarului, pentru notificările de livrare.",
        "Choose courier delivery to an address or an available locker. Enter the recipient's name and phone number for delivery notifications.",
      ),
    },
    {
      q: t("Cât durează livrarea?", "How quickly will it arrive?"),
      a: t(
        "După alegerea destinației vei vedea tariful opțiunii disponibile. Estimarea livrării apare dacă metoda selectată o furnizează; altfel, termenul se confirmă la expediere. Pentru cutiuțele care necesită personalizare, timpul de pregătire în atelier se adaugă înaintea transportului.",
        "After choosing the destination, you will see the price of the available delivery option. An estimate is displayed if the selected method provides one; otherwise, the timing is confirmed at dispatch. For boxes requiring personalisation, atelier preparation time comes before shipping.",
      ),
    },
    {
      q: t("Destinatarul trebuie să plătească ceva?", "Does the recipient need to pay anything?"),
      a: t(
        "Achitarea se face online în lei înainte de expediere. Destinatarul nu are ramburs de plătit, iar factura se transmite cumpărătorului conform fluxului magazinului.",
        "Payment is made online in RON before dispatch. The recipient has no cash-on-delivery charge, and the invoice is sent to the buyer through the store's billing process.",
      ),
    },
    {
      q: t(
        "Pot alege două cutiuțe sau o cutiuță personalizată?",
        "Can I choose two music boxes or a personalised one?",
      ),
      a: t(
        "Poți combina modelele disponibile și configura cutiuțe personalizate din atelier. Prețurile, reducerile de cantitate și disponibilitatea se actualizează din catalog.",
        "Combine available models and configure personalised music boxes in the atelier. Prices, quantity discounts and availability follow the live catalogue.",
      ),
    },
    {
      q: t("Pot adăuga un mesaj?", "Can I include a message?"),
      a: t(
        "Da. Alege o felicitare de atelier, cu mesajul și modelul preferat. Poți adăuga și parfum pentru fiecare cutiuță în parte.",
        "Yes. Choose an atelier greeting card with your own message and preferred design. You can also add fragrance to each music box individually.",
      ),
    },
  ];
  return (
    <article className="gift-abroad" lang={en ? "en" : "ro"}>
      <header className="gift-hero">
        <div className="gift-hero-inset">
          <div className="gift-hero-copy">
            <span className="gift-eyebrow">
              {t("Pentru cei plecați departe", "For those living far away")}
            </span>
            <h1>
              {t("Un cadou de departe.", "A gift from far away.")}{" "}
              <em>{t("O melodie aproape.", "A melody close to home.")}</em>
            </h1>
            <p>
              {t(
                "Distanța nu schimbă lucrurile care contează. Trimite în România o cutiuță muzicală care îi amintește cuiva drag că te gândești la el.",
                "Distance cannot change what matters. Send a music box to Romania to remind someone special that you are thinking of them.",
              )}
            </p>
            <div className="gift-hero-actions">
              <a className="gift-primary" href="#trimite-cadou">
                {t("Trimite o Cutiuță Cadou", "Send a music box gift")} <ArrowRight size={17} />
              </a>
              <a href="#drumul-darului" className="gift-secondary">
                {t("Cum se trimite cadoul", "How to send your gift")}
              </a>
            </div>
          </div>
          <picture>
            <source media="(max-width:640px)" srcSet="/editorial/dar-cu-poveste-800.webp" />
            <img
              src="/editorial/dar-cu-poveste-1600.webp"
              width={1600}
              height={900}
              fetchPriority="high"
              decoding="async"
              alt={t(
                "Cutiuța muzicală You Are My Sunshine și un cadou cu scrisoare",
                "You Are My Sunshine music box beside a present and letter",
              )}
            />
          </picture>
        </div>
        <div className="gift-hero-benefits">
          <div>
            <MapPin />
            <strong>{t("Oriunde ai fi", "Wherever you are")}</strong>
            <p>
              {t(
                "Destinație în România, la adresă sau locker.",
                "Delivery in Romania to an address or locker.",
              )}
            </p>
          </div>
          <div>
            <HeartHandshake />
            <strong>{t("Un dar cu însemnătate", "A meaningful gift")}</strong>
            <p>
              {t(
                "O melodie, o fotografie sau un mesaj ales de tine.",
                "A melody, a photograph or a message you choose.",
              )}
            </p>
          </div>
          <div>
            <ShieldCheck />
            <strong>{t("O surpriză fără griji", "A worry-free surprise")}</strong>
            <p>
              {t(
                "Achitat în avans, pregătit cu grijă în atelier.",
                "Paid in advance and prepared with care in the atelier.",
              )}
            </p>
          </div>
        </div>
      </header>
      <section id="drumul-darului" className="gift-content">
        <div className="gift-section-title">
          <span className="gift-eyebrow">{t("Drumul darului", "The gift's journey")}</span>
          <h2>{t("Patru pași, de la tine până la ei", "Four steps, from you to them")}</h2>
          <p>
            {t(
              "Când nu poți fi acolo, lasă muzica să spună ceea ce simți.",
              "When you cannot be there, let music say how you feel.",
            )}
          </p>
        </div>
        <div className="gift-journey-grid">
          {journey.map(({ icon: Icon, title, text }, i) => (
            <article key={title}>
              <span className="gift-journey-icon">
                <Icon size={22} />
              </span>
              <small>
                {t("Pasul", "Step")} {i + 1}
              </small>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="gift-content gift-selection">
        <div className="gift-section-title">
          <span className="gift-eyebrow">{t("O selecție mică", "A small selection")}</span>
          <h2>
            {t("Două cutiuțe, două feluri de dor", "Two music boxes, two ways to say I miss you")}
          </h2>
          <p>
            {t(
              "Un cadou muzical pentru aniversări, familie sau pur și simplu pentru cineva care îți lipsește.",
              "A musical gift for birthdays, family or simply someone you miss.",
            )}
          </p>
        </div>
        <div className="gift-showcase">
          {models.map((p) => (
            <article key={p.id}>
              <Link {...productLink(p.id)}>
                <ProductImage
                  src={p.image}
                  alt={giftModelName(p.id, en)}
                  width={640}
                  height={640}
                />
              </Link>
              <div>
                <h3>{giftModelName(p.id, en)}</h3>
                <p>
                  {p.id === "kitten"
                    ? t(
                        "O pisicuță sub lună, pentru cineva cu suflet blând. Un gest mic, cu o poveste care rămâne.",
                        "A kitten beneath the moon, for someone with a gentle soul. A small gesture with a lasting story.",
                      )
                    : t(
                        "Pentru părinți, partener sau prietenul care îți aduce lumină chiar și atunci când ești departe.",
                        "For parents, a partner or the friend who brings light to your day even when you're far away.",
                      )}
                </p>
                <GiftAudio slug={p.id} melody={p.melody} en={en} />
                <Link {...productLink(p.id)}>
                  {t("Descoperă cutiuța", "Discover the music box")} <ArrowRight size={15} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
      <GiftWizard en={en} />
      <section className="gift-content gift-faq">
        <div className="gift-section-title">
          <span className="gift-eyebrow">{t("Întrebări concrete", "Practical questions")}</span>
          <h2>{t("Înainte să trimiți darul", "Before sending your gift")}</h2>
          <p>
            {t(
              "Un cadou unic, comandat de oriunde și livrat rapid în România, în funcție de model, destinație și serviciul ales.",
              "A unique gift ordered from wherever you are and delivered quickly in Romania, depending on the model, destination and selected service.",
            )}
          </p>
        </div>
        <div>
          {faq.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>
      <div className="gift-closing">
        <h2>{t("Mai aproape, printr-o melodie.", "Closer, through a melody.")}</h2>
        <a href="#trimite-cadou" className="gift-primary">
          {t("Trimite o Cutiuță Cadou", "Send a music box gift")} <ArrowRight size={17} />
        </a>
        <Link to="/livrare">{t("Detalii despre livrare", "Delivery information")}</Link>
      </div>
    </article>
  );
}
