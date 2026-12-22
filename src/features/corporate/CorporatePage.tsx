import { useDisplayMoney } from "@/store/store-preferences-context";
import { IndicativePriceNote } from "@/components/site/CurrencyPreference";
import { useState, useRef, useEffect, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BadgePercent,
  Building2,
  CheckCircle2,
  ImagePlus,
  Music2,
  PackageCheck,
  PenLine,
  Truck,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { isEnglishStore, storeHref } from "@/i18n/storefront";
import { PreviousPageLink } from "@/components/site/PreviousPageLink";
import { GiftAudio } from "@/features/gift-abroad/GiftAudio";
import { trackGrowthEvent } from "@/lib/growth-events";
import { productPath } from "@/lib/product-url";
import { imageDimensions } from "@/lib/workshop-image";
import {
  corporateQuote,
  CORPORATE_MAX_QUANTITY,
  type CorporateNames,
  type CorporateRequest,
} from "./model";
import "./corporate.css";

type Frame = CorporateRequest["frame"];
const initialFrame: Frame = { x: 0, y: 0, scale: 1 };
const emptyName: CorporateNames = { name: "", lines: [] };
const boxImage = "/corporate/box.webp";
function ExampleMark() {
  return (
    <span className="corporate-monogram">
      <span>◇</span>
      <strong>ATELIER</strong>
      <small>STUDIO</small>
    </span>
  );
}
function Box({
  logo,
  frame = initialFrame,
  person,
  black,
  example,
  onClick,
  index,
  en,
}: {
  logo?: string;
  frame?: Frame;
  person?: CorporateNames;
  black?: boolean;
  example?: boolean;
  onClick?: () => void;
  index?: number;
  en: boolean;
}) {
  const label = index ? `${en ? "Music box" : "Cutiuța"} ${index}` : undefined;
  const contents = (
    <>
      <img
        src={black ? "/corporate/box-black.webp" : boxImage}
        width="720"
        height="700"
        alt=""
        decoding="async"
        loading="lazy"
      />
      <span className="corporate-lid">
        <span className="corporate-lid-logo">
          {logo ? (
            <img
              src={logo}
              alt=""
              style={{
                transform: `translate(${frame.x / 2}%, ${frame.y / 2}%) scale(${frame.scale})`,
              }}
            />
          ) : example ? (
            <ExampleMark />
          ) : (
            <span className="corporate-logo-placeholder">{en ? "Your logo" : "Logoul tău"}</span>
          )}
        </span>
        {person && (person.name || person.lines.some(Boolean)) && (
          <span className="corporate-lid-name">
            <strong>{person.name}</strong>
            {person.lines.filter(Boolean).map((line, i) => (
              <small key={i}>{line}</small>
            ))}
          </span>
        )}
      </span>
    </>
  );
  return (
    <div className={`corporate-box ${black ? "is-black" : ""} ${person?.name ? "has-name" : ""}`}>
      {onClick ? (
        <button
          type="button"
          className="corporate-box-button"
          aria-label={`${label} — ${en ? "Personalise" : "Personalizează"}`}
          onClick={onClick}
        >
          {contents}
          <span className="corporate-box-number">
            <PenLine size={12} />
            {label}
          </span>
        </button>
      ) : (
        <div className="corporate-box-button">{contents}</div>
      )}
    </div>
  );
}
function Showcase({ en }: { en: boolean }) {
  return (
    <div
      className="corporate-showcase"
      aria-label={
        en ? "Five illustrative corporate music boxes" : "Exemplu de cinci cutiuțe corporate"
      }
    >
      {[0, 1, 2, 3, 4].map((n) => (
        <Box
          key={n}
          en={en}
          example={n !== 0 && n !== 4}
          person={
            n === 0
              ? { name: "Ana Popescu", lines: [en ? "Thank you, Ana" : "Mulțumim, Ana"] }
              : n === 4
                ? {
                    name: "Mihai Ionescu",
                    lines: [en ? "For your dedication" : "Pentru implicare"],
                  }
                : undefined
          }
        />
      ))}
    </div>
  );
}
export function CorporatePage() {
  const en = isEnglishStore();
  const money = useDisplayMoney();
  const t = (ro: string, eng: string) => (en ? eng : ro);
  const [model, setModel] = useState<CorporateRequest["model"]>("corporate");
  const [finish, setFinish] = useState<CorporateRequest["finish"]>("beige"),
    [melody, setMelody] = useState<CorporateRequest["melody"]>("kitten");
  const [qty, setQty] = useState(20),
    [qtyInput, setQtyInput] = useState("20"),
    [page, setPage] = useState(0),
    [editing, setEditing] = useState<number | null>(null),
    [names, setNames] = useState<Record<string, CorporateNames>>({});
  const [logo, setLogo] = useState<{ url: string; blob: Blob } | null>(null),
    [frame, setFrame] = useState<Frame>(initialFrame),
    [photoError, setPhotoError] = useState(""),
    [pendingPhoto, setPendingPhoto] = useState(false);
  const [saving, setSaving] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState<string | null>(null);
  const requestId = useRef<string | null>(null),
    fileRef = useRef<HTMLInputElement>(null),
    editorRef = useRef<HTMLDialogElement>(null),
    imageSequence = useRef(0);
  useEffect(
    () => () => {
      if (logo) URL.revokeObjectURL(logo.url);
    },
    [logo],
  );
  const quote = corporateQuote(qty);
  const chooseModel = (value: CorporateRequest["model"]) => {
    setModel(value);
    setSaved(null);
    requestId.current = null;
    trackGrowthEvent("personalization_start", {
      properties: { experience: "corporate", model: value },
    });
    document.getElementById("corporate-configurator")?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };
  function updateQty(value: number) {
    const next = Math.max(1, Math.min(CORPORATE_MAX_QUANTITY, Math.trunc(value) || 1));
    setQty(next);
    setPage((previous) => Math.min(previous, Math.floor((next - 1) / 5)));
  }
  function changeQty(value: string) {
    setQtyInput(value);
    const number = Number(value);
    if (Number.isInteger(number) && number >= 1 && number <= CORPORATE_MAX_QUANTITY) {
      updateQty(number);
    }
  }
  function commitQty() {
    const next =
      qtyInput === ""
        ? qty
        : Math.max(1, Math.min(CORPORATE_MAX_QUANTITY, Math.trunc(Number(qtyInput)) || 1));
    updateQty(next);
    setQtyInput(String(next));
  }
  async function acceptImage(file?: File) {
    if (!file) return;
    const seq = ++imageSequence.current;
    setPendingPhoto(true);
    setPhotoError("");
    try {
      if (file.size > 8 * 1024 * 1024) throw Error();
      imageDimensions(new Uint8Array(await file.arrayBuffer()), file.type);
      const image = await createImageBitmap(file, { imageOrientation: "from-image" });
      const ratio = Math.min(1, 1440 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * ratio));
      canvas.height = Math.max(1, Math.round(image.height * ratio));
      const context = canvas.getContext("2d");
      if (!context) {
        image.close();
        throw Error();
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close();
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob || blob.size > 8 * 1024 * 1024) throw Error();
      if (seq !== imageSequence.current) return;
      setLogo({ url: URL.createObjectURL(blob), blob });
      setFrame(initialFrame);
    } catch {
      if (seq === imageSequence.current)
        setPhotoError(
          t(
            "Alege o imagine PNG sau JPEG validă, de cel mult 8 MB.",
            "Choose a valid PNG or JPEG up to 8 MB.",
          ),
        );
    } finally {
      if (seq === imageSequence.current) setPendingPhoto(false);
    }
  }
  function openName(n: number) {
    setEditing(n);
    editorRef.current?.showModal();
  }
  function editName(value: CorporateNames) {
    if (editing !== null) setNames((previous) => ({ ...previous, [editing]: value }));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || saved || pendingPhoto) return;
    setSaving(true);
    setError("");
    const values = new FormData(event.currentTarget);
    if (values.get("authorizedArtwork") !== "on") {
      setSaving(false);
      return;
    }
    const read = (key: string) => String(values.get(key) || "").trim();
    if (!requestId.current) requestId.current = crypto.randomUUID();
    const request: CorporateRequest = {
      id: requestId.current,
      model,
      finish,
      melody,
      quantity: qty,
      frame,
      names:
        model === "corporate"
          ? Object.fromEntries(Object.entries(names).filter(([n]) => Number(n) <= qty))
          : {},
      authorizedArtwork: true,
      company: read("company"),
      taxId: read("taxId"),
      contact: read("contact"),
      email: read("email"),
      phone: read("phone"),
      town: read("town"),
      county: read("county"),
      address: read("address"),
      date: read("date"),
      notes: read("notes"),
      lang: en ? "en" : "ro",
    };
    const body = new FormData();
    body.set("request", JSON.stringify(request));
    if (model === "corporate" && logo) body.set("logo", logo.blob, "logo.png");
    try {
      const response = await fetch("/api/v1/corporate", { method: "POST", body });
      const result = (await response.json()) as { data?: { id: string } };
      if (!response.ok || !result.data?.id) throw Error();
      setSaved(result.data.id);
      trackGrowthEvent("corporate_quote_submitted");
    } catch {
      setError(
        t(
          "Cererea nu a putut fi trimisă. Verifică datele și reîncearcă.",
          "We could not submit your request. Check the details and try again.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }
  const currentPerson = editing !== null ? names[editing] || emptyName : emptyName;
  const choices = [
    {
      id: "sunshine" as const,
      title: "You Are My Sunshine",
      desc: t(
        "Un gând luminos pentru echipe, invitați și parteneri.",
        "A bright thought for teams, guests and partners.",
      ),
      photo: "/produse/sunshine/card.webp",
      melody: "You Are My Sunshine",
    },
    {
      id: "got-winter" as const,
      title: "Winter Is Coming",
      desc: t(
        "Un simbol al loialității și al poveștilor care rămân.",
        "A symbol of loyalty and stories that stay with us.",
      ),
      photo: "/produse/got-winter/card.webp",
      melody: "Winter Is Coming",
    },
    {
      id: "corporate" as const,
      title: t("Cutiuța Corporate", "Corporate music box"),
      desc: t(
        "Identitatea firmei și un mesaj pentru fiecare om.",
        "Your company's identity and a message for each person.",
      ),
      photo: "",
      melody: "You Are My Sunshine",
    },
  ];
  return (
    <article className="corporate-page">
      <header className="corporate-hero">
        <picture>
          <source media="(max-width: 720px)" srcSet="/corporate/office-768.webp" />
          <img
            src="/corporate/office-1440.webp"
            srcSet="/corporate/office-768.webp 768w, /corporate/office-1440.webp 1440w, /corporate/office-1920.webp 1672w"
            sizes="100vw"
            width="1672"
            height="941"
            fetchPriority="high"
            alt={t(
              "Cutiuțe muzicale personalizate într-un birou modern, deasupra orașului",
              "Personalised wooden music boxes in a modern office above the city",
            )}
          />
        </picture>
        <div className="corporate-hero-back">
          <PreviousPageLink fallbackTo="/" fallbackLabel="Înapoi acasă" />
        </div>
        <div className="corporate-hero-content">
          <p className="corporate-kicker">
            {t("Pentru echipe, parteneri și evenimente", "For teams, partners and events")}
          </p>
          <h1>
            {t(
              "Cadouri corporate care păstrează o poveste",
              "Corporate gifts with a story to keep",
            )}
          </h1>
          <p>
            {t(
              "O melodie dintr-o cutiuță de lemn, logoul firmei și numele celui care o primește. Spune mulțumesc într-un mod pe care oamenii îl pot păstra aproape.",
              "A melody from a wooden music box, your company logo and the recipient's name. Say thank you in a way people can keep close.",
            )}
          </p>
          <a className="corporate-primary" href="#corporate-configurator">
            {t("Configurează cadourile", "Design your gifts")}
            <ArrowDown size={17} />
          </a>
        </div>
      </header>
      <section className="corporate-section corporate-intro">
        <p className="corporate-kicker">
          {t("Un dar comun. O poveste personală.", "One shared gift. A personal story.")}
        </p>
        <h2>{t("Cinci cutiuțe, cinci amintiri", "Five music boxes, five memories")}</h2>
        <p>
          {t(
            "Aceeași identitate de companie, cu un detaliu dedicat fiecărui coleg. Descoperă cum poate arăta o colecție pentru echipa ta.",
            "A shared company identity, with an individual detail for every colleague. Explore how a collection for your team could look.",
          )}
        </p>
        <Showcase en={en} />
        <small>
          {t(
            "Exemplu de personalizare cu o identitate și nume ilustrative.",
            "Illustrative personalisation with sample branding and names.",
          )}
        </small>
      </section>
      <section className="corporate-section">
        <div className="corporate-section-heading">
          <p className="corporate-kicker">
            {t("Alege felul în care dăruiești", "Choose how you give")}
          </p>
          <h2>{t("O melodie potrivită fiecărei echipe", "A melody for every team")}</h2>
        </div>
        <div className="corporate-choices">
          {choices.map((choice) => (
            <article
              key={choice.id}
              className={
                choice.id === "corporate" ? "corporate-choice featured" : "corporate-choice"
              }
            >
              {choice.photo ? (
                <div className="corporate-choice-photo">
                  <img
                    src={choice.photo}
                    alt={choice.title}
                    loading="lazy"
                    width="640"
                    height="640"
                  />
                  {choice.id === "sunshine" && (
                    <Link
                      className="corporate-kitten-thumb"
                      to={storeHref(productPath("kitten"))}
                      aria-label={t("Vezi Pisicuța și Luna", "View Kitten and Moon")}
                    >
                      <img
                        src="/produse/kitten/card-thumb.webp"
                        alt={t("Pisicuța și Luna", "Kitten and Moon")}
                        loading="lazy"
                        width="128"
                        height="128"
                      />
                    </Link>
                  )}
                </div>
              ) : (
                <div className="corporate-choice-box">
                  <Box en={en} example />
                </div>
              )}
              <div>
                <h3>{choice.title}</h3>
                <p>{choice.desc}</p>
                <GiftAudio
                  slug={choice.id === "corporate" ? melody : choice.id}
                  en={en}
                  melody={choice.id === "got-winter" ? undefined : choice.melody}
                />
                <button
                  type="button"
                  className="corporate-secondary"
                  onClick={() => chooseModel(choice.id)}
                >
                  {choice.id === "corporate"
                    ? t("Personalizează", "Personalise")
                    : t("Alege modelul", "Choose model")}
                  <ArrowRight size={14} />
                </button>
                {choice.id !== "corporate" && (
                  <Link className="corporate-model-link" to={storeHref(productPath(choice.id))}>
                    {t("Vezi cutiuța", "View music box")}
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="corporate-section corporate-config" id="corporate-configurator">
        <div className="corporate-section-heading">
          <p className="corporate-kicker">{t("Atelier pentru echipe", "The team atelier")}</p>
          <h2>{t("Cutiuța Corporate", "Corporate music box")}</h2>
          <p>
            {t(
              "Pregătește grafica de pe capac, alege finisajul și adaugă numele colegilor. Trimite apoi configurația pentru confirmarea ofertei.",
              "Prepare the lid artwork, choose a finish and add each colleague’s name. Submit your configuration to confirm the offer.",
            )}
          </p>
        </div>
        <div className="corporate-offers">
          <span>
            <Truck size={20} />
            {t("Transport gratuit de la 10 cutiuțe", "Free delivery from 10 boxes")}
          </span>
          <span>
            <BadgePercent size={20} />
            {t("10% reducere de la 20 cutiuțe", "10% off from 20 boxes")}
          </span>
          <span>
            {money(14900)} / {t("cutiuță", "box")}
          </span>
        </div>
        <form
          onSubmit={submit}
          onChange={() => {
            if (error) {
              requestId.current = null;
              setError("");
            }
          }}
        >
          <div className="corporate-config-panel">
            <div className="corporate-config-visual">
              <div className="corporate-panel-caption">
                <span>{t("Previzualizare personalizare", "Personalisation preview")}</span>
                <span>{t("Interiorul capacului", "Inside the lid")}</span>
              </div>
              {model === "corporate" ? (
                <>
                  <div className="corporate-showcase corporate-config-boxes">
                    {Array.from({ length: 5 }, (_, i) => {
                      const index = page * 5 + i + 1;
                      return (
                        <Box
                          key={index}
                          index={index}
                          en={en}
                          logo={logo?.url}
                          frame={frame}
                          person={names[index]}
                          black={finish === "black"}
                          onClick={index <= qty ? () => openName(index) : undefined}
                        />
                      );
                    })}
                  </div>
                  <div className="corporate-preview-nav">
                    <button
                      type="button"
                      disabled={page === 0}
                      onClick={() => setPage(page - 1)}
                      aria-label={t("Anterior", "Previous")}
                    >
                      <ArrowLeft size={16} />
                    </button>
                    <span>
                      {t("Cutiuțele", "Boxes")} {page * 5 + 1}–{Math.min(qty, page * 5 + 5)} / {qty}
                    </span>
                    <button
                      type="button"
                      disabled={(page + 1) * 5 >= qty}
                      onClick={() => setPage(page + 1)}
                      aria-label={t("Următor", "Next")}
                    >
                      <ArrowRight size={16} />
                    </button>
                  </div>
                  <p>
                    {t(
                      "Apasă o cutiuță pentru nume și până la cinci rânduri suplimentare.",
                      "Select a box to add a name and up to five extra lines.",
                    )}
                  </p>
                </>
              ) : (
                <img
                  className="corporate-standard-preview"
                  src={
                    model === "sunshine"
                      ? "/produse/sunshine/card.webp"
                      : "/produse/got-winter/card.webp"
                  }
                  alt={model}
                  width="640"
                  height="640"
                />
              )}
            </div>
            <div className="corporate-controls">
              <div className="corporate-model-quantity">
                <label>
                  {t("Model", "Model")}
                  <select
                    value={model}
                    onChange={(e) => setModel(e.target.value as CorporateRequest["model"])}
                  >
                    {choices.map((choice) => (
                      <option key={choice.id} value={choice.id}>
                        {choice.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="corporate-quantity">
                  {t("Cantitate", "Quantity")}
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max={CORPORATE_MAX_QUANTITY}
                    step="1"
                    value={qtyInput}
                    onChange={(e) => changeQty(e.target.value)}
                    onBlur={commitQty}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitQty();
                      }
                    }}
                  />
                </label>
              </div>
              {model === "corporate" && (
                <>
                  <fieldset>
                    <legend>{t("Culoarea cutiuței", "Music box colour")}</legend>
                    <div className="corporate-colours">
                      {(
                        [
                          ["beige", t("Bej natural", "Natural beige")],
                          ["black", t("Negru", "Black")],
                        ] as const
                      ).map(([v, label]) => (
                        <button
                          type="button"
                          key={v}
                          aria-pressed={finish === v}
                          onClick={() => setFinish(v)}
                        >
                          <span className={`swatch ${v}`} />
                          {label}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <label>
                    {t("Melodie", "Melody")}
                    <select
                      value={melody}
                      onChange={(e) => setMelody(e.target.value as CorporateRequest["melody"])}
                    >
                      <option value="sunshine">You Are My Sunshine</option>
                      <option value="kitten">
                        {t(
                          "You Are My Sunshine · Pisicuță și Lună",
                          "You Are My Sunshine · Kitten & Moon",
                        )}
                      </option>
                    </select>
                  </label>
                  <GiftAudio slug={melody} en={en} melody="You Are My Sunshine" />
                  <div className="corporate-upload">
                    <button
                      type="button"
                      className="corporate-secondary"
                      onClick={() => fileRef.current?.click()}
                    >
                      <ImagePlus size={16} />
                      {t("Încarcă logo sau imagine", "Upload logo or image")}
                    </button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/png,image/jpeg"
                      hidden
                      onChange={(e) => void acceptImage(e.target.files?.[0])}
                    />
                    <small>{t("PNG sau JPEG · maximum 8 MB", "PNG or JPEG · maximum 8 MB")}</small>
                    {pendingPhoto && (
                      <small role="status">
                        {t("Se pregătește imaginea…", "Preparing image…")}
                      </small>
                    )}
                    {photoError && <small role="alert">{photoError}</small>}
                    {logo && (
                      <>
                        <div className="corporate-frame">
                          {(
                            [
                              ["x", t("Orizontal", "Horizontal"), -100, 100, 1],
                              ["y", t("Vertical", "Vertical"), -100, 100, 1],
                              ["scale", t("Dimensiune", "Size"), 0.5, 2, 0.05],
                            ] as const
                          ).map(([key, label, min, max, step]) => (
                            <label key={key}>
                              {label}
                              <input
                                type="range"
                                min={min}
                                max={max}
                                step={step}
                                value={frame[key]}
                                onChange={(e) =>
                                  setFrame({ ...frame, [key]: Number(e.target.value) })
                                }
                              />
                            </label>
                          ))}
                        </div>
                        <div className="corporate-mini-actions">
                          <button type="button" onClick={() => setFrame(initialFrame)}>
                            {t("Centrează", "Centre")}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              URL.revokeObjectURL(logo.url);
                              setLogo(null);
                              setFrame(initialFrame);
                              if (fileRef.current) fileRef.current.value = "";
                            }}
                          >
                            {t("Elimină", "Remove")}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
            <div className="corporate-quote">
              <div>
                <p className="corporate-kicker">
                  {t("Valoarea estimată a proiectului", "Estimated project value")}
                </p>
                <strong>{money(quote.merchandise)}</strong>
                <small>
                  {qty} × {money(14900)}
                  {quote.discount > 0
                    ? ` · ${t("Economie", "Savings")} ${money(quote.discount)}`
                    : ""}
                </small>
                <IndicativePriceNote english={en} />
              </div>
              <span className="corporate-delivery">
                <Truck size={19} />
                {quote.freeShipping
                  ? t("Transport gratuit în România", "Free delivery in Romania")
                  : t("Transportul se confirmă în ofertă", "Delivery confirmed in the quote")}
              </span>
            </div>
          </div>
          <div className="corporate-brief">
            <h3>{t("Pentru ofertă", "Request a quote")}</h3>
            <p>
              {t(
                "Spune-ne cine pregătește darurile, unde vor ajunge și până când ai nevoie de ele.",
                "Tell us who is arranging the gifts, where they should arrive and when you need them.",
              )}
            </p>
            <div className="corporate-fields">
              {(
                [
                  ["company", t("Companie", "Company"), "organization", true],
                  ["contact", t("Persoana de contact", "Contact name"), "name", true],
                  ["email", t("E-mail", "Email"), "email", true],
                  ["phone", t("Telefon", "Phone"), "tel", true],
                  ["taxId", t("CUI / cod fiscal (opțional)", "Tax ID (optional)"), "off", false],
                  ["county", t("Județ", "County"), "address-level1", true],
                  ["town", t("Localitate în România", "Town in Romania"), "address-level2", true],
                  ["date", t("Data dorită (opțional)", "Preferred date (optional)"), "off", false],
                  [
                    "address",
                    t("Adresa de livrare (opțional)", "Delivery address (optional)"),
                    "street-address",
                    false,
                  ],
                ] as const
              ).map(([key, label, auto, required]) => (
                <label key={key} className={`corporate-field corporate-field--${key}`}>
                  {label}
                  <input
                    name={key}
                    type={
                      key === "email"
                        ? "email"
                        : key === "phone"
                          ? "tel"
                          : key === "date"
                            ? "date"
                            : "text"
                    }
                    autoComplete={auto}
                    required={required}
                    maxLength={key === "address" ? 240 : key === "email" ? 254 : 160}
                  />
                </label>
              ))}
              <label className="corporate-notes">
                {t("Alte detalii (opțional)", "Other details (optional)")}
                <textarea name="notes" rows={3} maxLength={1500} />
              </label>
            </div>
            <label className="corporate-authorize">
              <input type="checkbox" required name="authorizedArtwork" />{" "}
              {t(
                "Confirm că am dreptul de a folosi logoul, imaginile și numele transmise pentru această ofertă.",
                "I confirm that I am authorised to use the logo, images and names submitted for this quote.",
              )}
            </label>
            <p className="corporate-form-note">
              {t(
                "Cantitatea, designul, termenul și adresa se confirmă împreună înainte de înregistrarea comenzii. Datele sunt folosite pentru pregătirea ofertei conform politicii de confidențialitate.",
                "Quantity, design, delivery date and address are confirmed with you before the order is placed. Your details are used to prepare the quote under our privacy policy.",
              )}{" "}
              <Link to="/politica-de-confidentialitate">{t("Confidențialitate", "Privacy")}</Link>
            </p>
            {error && (
              <p role="alert" className="corporate-error">
                {error}
              </p>
            )}
            {saved ? (
              <p className="corporate-success" role="status">
                <CheckCircle2 size={20} />
                {t(
                  "Cererea a fost salvată. Referință:",
                  "Your request has been saved. Reference:",
                )}{" "}
                {saved.slice(0, 8).toUpperCase()}
              </p>
            ) : (
              <button type="submit" disabled={saving || pendingPhoto} className="corporate-primary">
                {saving
                  ? t("Se trimite…", "Sending…")
                  : t("Trimite cererea de ofertă", "Request your quote")}
                <ArrowRight size={17} />
              </button>
            )}
          </div>
        </form>
        <dialog
          aria-labelledby="corporate-name-heading"
          ref={editorRef}
          className="corporate-dialog"
          onClose={() => setEditing(null)}
          onClick={(e) => {
            if (e.target === e.currentTarget) editorRef.current?.close();
          }}
        >
          <div className="corporate-dialog-inner">
            <button
              className="corporate-dialog-close"
              type="button"
              onClick={() => editorRef.current?.close()}
              aria-label={t("Închide", "Close")}
            >
              ×
            </button>
            <h3 id="corporate-name-heading">
              {t("Personalizează cutiuța", "Personalise box")} {editing}
            </h3>
            <div className="corporate-dialog-preview">
              <Box
                en={en}
                logo={logo?.url}
                frame={frame}
                person={currentPerson}
                black={finish === "black"}
              />
            </div>
            <label>
              {t("Numele angajatului", "Employee name")}
              <input
                maxLength={70}
                value={currentPerson.name}
                onChange={(e) => editName({ ...currentPerson, name: e.target.value })}
              />
            </label>
            {currentPerson.lines.map((line, i) => (
              <label key={i}>
                {t("Rând suplimentar", "Additional line")} {i + 1}
                <span className="corporate-line">
                  <input
                    value={line}
                    maxLength={75}
                    onChange={(e) =>
                      editName({
                        ...currentPerson,
                        lines: currentPerson.lines.map((v, n) => (n === i ? e.target.value : v)),
                      })
                    }
                  />
                  <button
                    type="button"
                    aria-label={t("Elimină rândul", "Remove line")}
                    onClick={() =>
                      editName({
                        ...currentPerson,
                        lines: currentPerson.lines.filter((_, n) => n !== i),
                      })
                    }
                  >
                    ×
                  </button>
                </span>
              </label>
            ))}
            <button
              type="button"
              disabled={currentPerson.lines.length >= 5}
              className="corporate-secondary"
              onClick={() => editName({ ...currentPerson, lines: [...currentPerson.lines, ""] })}
            >
              {t("Adaugă rând", "Add a line")} ({currentPerson.lines.length}/5)
            </button>
            <button
              type="button"
              className="corporate-primary"
              onClick={() => editorRef.current?.close()}
            >
              {t("Gata", "Done")}
              <CheckCircle2 size={17} />
            </button>
          </div>
        </dialog>
      </section>
      <section className="corporate-section corporate-process">
        <h2>{t("De la idee la cadoul de pe birou", "From idea to a gift on their desk")}</h2>
        <div>
          {[
            {
              icon: Building2,
              title: t("Identitatea echipei", "Your team’s identity"),
              body: t(
                "Logo comun, nume individuale și finisajul preferat.",
                "Shared logo, individual names and your preferred finish.",
              ),
            },
            {
              icon: Music2,
              title: t("Confirmare cu atelierul", "Atelier confirmation"),
              body: t(
                "Verificăm grafica, disponibilitatea și cantitatea înainte de ofertă.",
                "We check artwork, availability and quantity before the quote.",
              ),
            },
            {
              icon: PackageCheck,
              title: t("Pregătire și livrare", "Preparation and delivery"),
              body: t(
                "Stabilim termenul pentru cadourile pregătite și expedierea în România.",
                "We agree the timeline and delivery in Romania.",
              ),
            },
          ].map(({ icon: Icon, title, body }) => (
            <article key={title}>
              <Icon size={24} />
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="corporate-section corporate-faq">
        <h2>{t("Întrebări despre cadourile corporate", "Corporate gift questions")}</h2>
        {[
          [
            t("Cât costă o cutiuță corporate?", "How much does a corporate music box cost?"),
            t(
              `Prețul de bază este ${money(14900)} pentru fiecare cutiuță din ofertă. De la 20 de exemplare reducerea este de 10% (${money(13410)} pe cutiuță). Oferta este confirmată în RON.`,
              `The base price is ${money(14900)} per box. Orders from 20 boxes receive 10% off (${money(13410)} per box). The quote is confirmed in RON.`,
            ),
          ],
          [
            t("Când beneficiez de transport gratuit?", "When is delivery free?"),
            t(
              "Începând cu 10 cutiuțe, livrarea în România este gratuită. Sub acest prag confirmăm costul în ofertă.",
              "From 10 boxes, delivery in Romania is free. Below that threshold, delivery is confirmed in the quote.",
            ),
          ],
          [
            t(
              "Pot adăuga un nume diferit pe fiecare capac?",
              "Can every lid have a different name?",
            ),
            t(
              "Da. Pe modelul Corporate poți adăuga logoul firmei, numele fiecărei persoane și până la cinci rânduri suplimentare. Verificăm împreună încadrarea înainte de producție.",
              "Yes. On the Corporate model you can add your logo, each person's name and up to five extra lines. We review the layout before production.",
            ),
          ],
          [
            t(
              "Cum se comandă pentru o echipă sau un eveniment?",
              "How do I order for a team or event?",
            ),
            t(
              "Trimite configurația, datele de contact și cantitatea. Atelierul confirmă disponibilitatea, termenul, designul și detaliile comenzii.",
              "Submit your design, contact details and quantity. The atelier confirms availability, timeline, design and order details.",
            ),
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
        <a href="#corporate-configurator" className="corporate-primary">
          {t("Pregătește oferta echipei tale", "Prepare your team’s quote")}
          <ArrowRight size={17} />
        </a>
      </section>
    </article>
  );
}
