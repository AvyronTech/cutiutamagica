import { trackGrowthEvent } from "@/lib/growth-events";
import { Link } from "@tanstack/react-router";
import { useShop } from "@/store/shop";
import { useDisplayMoney } from "@/store/store-preferences-context";
import { isAvailable } from "@/data/products";
import { storeText } from "@/i18n/storefront";
import { MAGIC_CARD_ID, MAGIC_CARD_PRICE_BANI, printableCard } from "@/lib/magic-card-order";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Check,
  Download,
  FileDown,
  RotateCcw,
  Save,
  Share2,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cardPdf, cardPng, ensureCardFonts } from "../card-export";
import {
  CARD_FORMATS,
  CARD_TEMPLATES,
  DEFAULT_CARD,
  drawCardArt,
  parseCardState,
  renderCard,
  templateById,
  type CardAlign,
  type CardFont,
  type CardFormat,
  type CardPosition,
  type CardState,
  type CardTemplate,
} from "../card-render";
import { CARDS_KEY, MAX_SAVED_CARDS, readJson, takeTransfer, writeJson } from "../local-store";
import { cleanInput, generateOriginalMessage, INPUT_LIMITS } from "../message-engine";
import { OCCASIONS, RECIPIENTS, type Occasion, type Recipient } from "../taxonomy";
import { googleShopEvent } from "@/lib/google-analytics";
import { downloadBlob } from "../share";
import { MagicShell } from "./MagicShell";
import { useMagicLang } from "./useMagicLang";
import { useFlash } from "./useFlash";

type SavedCard = { id: string; savedAt: string; state: CardState };

function parseSavedCards(raw: unknown): SavedCard[] {
  if (!Array.isArray(raw)) return [];
  const list: SavedCard[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const { id, savedAt, state } = item as Record<string, unknown>;
    const parsed = parseCardState(state, cleanInput);
    if (
      parsed &&
      typeof id === "string" &&
      /^[a-z0-9]{1,24}$/.test(id) &&
      typeof savedAt === "string" &&
      Number.isFinite(Date.parse(savedAt))
    )
      list.push({ id, savedAt, state: parsed });
    if (list.length >= MAX_SAVED_CARDS) break;
  }
  return list;
}

function TemplateThumb({
  template,
  selected,
  name,
  onPick,
}: {
  template: CardTemplate;
  selected: boolean;
  name: string;
  onPick: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (context) drawCardArt(context, 160, 200, { template: template.id, palette: 0 });
  }, [template.id]);
  return (
    <button type="button" className="mgx-thumb" aria-pressed={selected} onClick={onPick}>
      <canvas ref={canvas} width={160} height={200} aria-hidden />
      {name}
    </button>
  );
}

const inkChoices = ["#f6ecd8", "#ffffff", "#e0b96a", "#35261a", "#7d1f2a"] as const;

export function CardsPage() {
  const { lang, english, tr } = useMagicLang();
  const {
    products,
    cart,
    hydrated,
    extraMagicOptions,
    addToCart,
    attachMagicCard,
    catalogPending,
  } = useShop();
  const money = useDisplayMoney();
  const [target, setTarget] = useState("");
  const [targetUnit, setTargetUnit] = useState("");
  const [orderStatus, setOrderStatus] = useState<"idle" | "added" | "failed">("idle");
  const availableProducts = products.filter((p) => isAvailable(p) && p.price != null);
  const cardService = extraMagicOptions.find((o) => o.id === MAGIC_CARD_ID);
  const item = cart.find((i) => i.id === target);
  const product = availableProducts.find((p) => p.id === target);
  const occupied = item?.extras?.find((e) => e.id === MAGIC_CARD_ID)?.units ?? [];
  const freeUnits = Array.from({ length: item?.qty ?? 0 }, (_, i) => i).filter(
    (i) => !occupied.includes(i),
  );
  const canAddNew = Boolean(product && (item?.qty ?? 0) < (product.purchaseLimit ?? 5));
  const choice =
    targetUnit === "new" && canAddNew
      ? "new"
      : freeUnits.includes(Number(targetUnit)) && targetUnit !== ""
        ? targetUnit
        : freeUnits.length
          ? String(freeUnits[0])
          : canAddNew
            ? "new"
            : "";
  const sample: CardState = {
    ...DEFAULT_CARD,
    format: "a6",
    title: tr("La mulți ani!", "Happy birthday!"),
    message: tr(
      "Să-ți fie anul ca o cutiuță muzicală: de fiecare dată când o deschizi, să găsești ceva frumos înăuntru.",
      "May your year be like a music box: every time you open it, may you find something lovely inside.",
    ),
  };
  const [card, setCard] = useState<CardState>(sample);
  const [saved, setSaved] = useState<SavedCard[]>([]);
  const [fits, setFits] = useState(true);
  const [busy, setBusy] = useState<"png" | "pdf" | "share" | null>(null);
  const [file, setFile] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState(false);
  const [canShareFiles, setCanShareFiles] = useState(false);
  const [flashed, flash] = useFlash();
  const canvas = useRef<HTMLCanvasElement>(null);
  const format = CARD_FORMATS[card.format];
  const previewWidth = 540;
  const previewHeight = Math.round((previewWidth * format.h) / format.w);

  useEffect(() => {
    setSaved(parseSavedCards(readJson(CARDS_KEY)));
    const incoming = takeTransfer();
    if (incoming?.productSlug) setTarget(incoming.productSlug);
    if (incoming) {
      const occasion =
        incoming.occasion && incoming.occasion in OCCASIONS ? (incoming.occasion as Occasion) : "";
      const recipient =
        incoming.recipient && incoming.recipient in RECIPIENTS
          ? (incoming.recipient as Recipient)
          : "any";
      const design =
        occasion === "love"
          ? { template: "inimi", title: lang === "en" ? "With love" : "Cu dragoste" }
          : occasion === "christmas"
            ? { template: "fulgi", title: lang === "en" ? "Merry Christmas!" : "Crăciun fericit!" }
            : occasion === "birthday"
              ? {
                  template: "sarbatoare",
                  title: lang === "en" ? "Happy birthday!" : "La mulți ani!",
                }
              : occasion === "thanks"
                ? { template: "melodie", title: lang === "en" ? "Thank you" : "Mulțumesc" }
                : {
                    template: "stele",
                    title: lang === "en" ? "A thought for you" : "Un gând pentru tine",
                  };
      setCard((current) => ({
        ...current,
        ...design,
        ...(incoming.text ? { title: "" } : {}),
        message: cleanInput(
          incoming.text || generateOriginalMessage({ occasion, recipient, length: "short" }, lang),
          INPUT_LIMITS.message,
        ),
      }));
    }
    try {
      setCanShareFiles(
        typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [new File([""], "a.png", { type: "image/png" })] }),
      );
    } catch {
      setCanShareFiles(false);
    }
  }, [lang]);

  useEffect(() => {
    let cancelled = false;
    const draw = () => {
      const context = canvas.current?.getContext("2d");
      if (!context || cancelled) return;
      setFits(renderCard(context, previewWidth, previewHeight, card).fits);
    };
    draw();
    // Draw again once the brand fonts are ready, so the preview matches the export.
    void ensureCardFonts(card)
      .then(draw)
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [card, previewHeight]);

  useEffect(
    () => () => {
      if (file) URL.revokeObjectURL(file.url);
    },
    [file],
  );

  const set = (patch: Partial<CardState>) => {
    trackGrowthEvent("personalization_start", { once: "card-personalization-start" });
    setOrderStatus("idle");
    setCard((current) => ({ ...current, ...patch }));
  };
  const fileName = (extension: string) =>
    `${english ? "greeting-card" : "felicitare"}-cutiuta-magica-${card.format}.${extension}`;
  const produce = async (kind: "png" | "pdf") => {
    setBusy(kind);
    setError(false);
    try {
      const blob = kind === "png" ? await cardPng(card) : await cardPdf(card);
      const name = fileName(kind);
      downloadBlob(blob, name);
      // Kept as a visible link too: some mobile browsers ignore a download started after waiting.
      setFile({ url: URL.createObjectURL(blob), name });
      trackGrowthEvent("greeting_card_export");
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  };
  const share = async () => {
    setBusy("share");
    setError(false);
    try {
      const blob = await cardPng(card);
      const name = fileName("png");
      await navigator.share({ files: [new File([blob], name, { type: "image/png" })] });
    } catch (reason) {
      if ((reason as { name?: string })?.name !== "AbortError") setError(true);
    } finally {
      setBusy(null);
    }
  };
  const persist = (list: SavedCard[]) => {
    setSaved(list);
    writeJson(CARDS_KEY, list.length ? list : null);
  };
  const seg = <T extends string>(
    current: T,
    values: readonly (readonly [T, string, React.ReactNode?])[],
    onPick: (value: T) => void,
  ) => (
    <div className="mgx-seg">
      {values.map(([value, text, icon]) => (
        <button
          key={value}
          type="button"
          className="mgx-btn mgx-btn--small"
          aria-pressed={current === value}
          onClick={() => onPick(value)}
          aria-label={icon ? text : undefined}
        >
          {icon ?? text}
        </button>
      ))}
    </div>
  );
  const palettes = templateById(card.template).palettes;
  const field = (
    name: "recipient" | "title" | "signature",
    text: string,
    max: number,
    placeholder: string,
  ) => (
    <label className="mgx-field">
      <span>{text}</span>
      <input
        value={card[name]}
        maxLength={max}
        autoComplete="off"
        placeholder={placeholder}
        onChange={(event) => set({ [name]: cleanInput(event.target.value, max) })}
      />
    </label>
  );

  return (
    <MagicShell tool="cards">
      <div className="mgx-two mgx-two--editor">
        <section
          className="mgx-glass mgx-stage mgx-sticky"
          aria-label={tr("Previzualizare", "Preview")}
        >
          <canvas
            ref={canvas}
            className="mgx-canvas"
            width={previewWidth}
            height={previewHeight}
            role="img"
            aria-label={tr(
              `Felicitare: ${card.title || "fără titlu"}. ${card.message}`,
              `Greeting card: ${card.title || "untitled"}. ${card.message}`,
            )}
          />
          <p className="mgx-muted" role="status" style={{ margin: 0, textAlign: "center" }}>
            {fits
              ? `${english ? format.en : format.ro} · ${format.w} × ${format.h} px${format.mm ? ` · ${format.mm[0]} × ${format.mm[1]} mm` : ""}`
              : tr(
                  "Textul este prea lung pentru acest format. Scurtează-l sau alege un format mai înalt.",
                  "The text is too long for this format. Shorten it or pick a taller format.",
                )}
          </p>
          <div className="mgx-row" style={{ justifyContent: "center" }}>
            <button
              type="button"
              className="mgx-btn mgx-btn--gold"
              disabled={busy !== null}
              onClick={() => void produce("png")}
            >
              <Download aria-hidden />
              {busy === "png"
                ? tr("Se pregătește…", "Preparing…")
                : tr("Descarcă PNG", "Download PNG")}
            </button>
            <button
              type="button"
              className="mgx-btn"
              disabled={busy !== null}
              onClick={() => void produce("pdf")}
            >
              <FileDown aria-hidden />
              {busy === "pdf"
                ? tr("Se pregătește…", "Preparing…")
                : tr("Descarcă PDF", "Download PDF")}
            </button>
            {canShareFiles && (
              <button
                type="button"
                className="mgx-btn"
                disabled={busy !== null}
                onClick={() => void share()}
              >
                <Share2 aria-hidden />
                {tr("Distribuie", "Share")}
              </button>
            )}
          </div>
          <a className="mgx-link" href="#magic-card-order">
            {tr("Adaugă felicitarea la o cutiuță", "Add your card to a music box")}
          </a>
          {file && (
            <p className="mgx-muted" style={{ margin: 0, textAlign: "center" }}>
              {tr("Descărcarea nu a pornit? ", "Download did not start? ")}
              <a className="mgx-link" href={file.url} download={file.name}>
                {tr("Salvează fișierul", "Save the file")}
              </a>
            </p>
          )}
          {error && (
            <p className="mgx-status" role="alert">
              {tr(
                "Fișierul nu a putut fi creat. Încearcă din nou.",
                "The file could not be created. Please try again.",
              )}
            </p>
          )}
        </section>

        <section className="mgx-glass mgx-panel" aria-label={tr("Editor", "Editor")}>
          <h2 className="mgx-h2">{tr("Alege un șablon", "Pick a template")}</h2>
          <div className="mgx-templates">
            {CARD_TEMPLATES.map((template) => (
              <TemplateThumb
                key={template.id}
                template={template}
                name={english ? template.en : template.ro}
                selected={card.template === template.id}
                onPick={() => set({ template: template.id, palette: 0, color: "" })}
              />
            ))}
          </div>

          <h3 className="mgx-h3">{tr("Paletă", "Palette")}</h3>
          <div className="mgx-swatches">
            {palettes.map((palette, index) => (
              <button
                key={index}
                type="button"
                className="mgx-swatch"
                aria-pressed={card.palette === index}
                aria-label={tr(`Paleta ${index + 1}`, `Palette ${index + 1}`)}
                style={{
                  background: `linear-gradient(135deg, ${palette[0]} 50%, ${palette[3]} 50%)`,
                }}
                onClick={() => set({ palette: index, color: "" })}
              />
            ))}
          </div>

          <h3 className="mgx-h3">{tr("Format", "Format")}</h3>
          {seg<CardFormat>(
            card.format,
            (Object.keys(CARD_FORMATS) as CardFormat[]).map(
              (key) => [key, english ? CARD_FORMATS[key].en : CARD_FORMATS[key].ro] as const,
            ),
            (value) => set({ format: value }),
          )}

          <h3 className="mgx-h3">{tr("Textul tău", "Your text")}</h3>
          <div className="mgx-stack">
            {field(
              "recipient",
              tr("Pentru cine (opțional)", "For whom (optional)"),
              40,
              tr("Pentru Ioana", "For Emma"),
            )}
            {field(
              "title",
              tr("Titlu", "Title"),
              INPUT_LIMITS.title,
              tr("La mulți ani!", "Happy birthday!"),
            )}
            <label className="mgx-field">
              <span>{tr("Dedicație", "Dedication")}</span>
              <textarea
                value={card.message}
                maxLength={INPUT_LIMITS.message}
                placeholder={tr("Scrie aici mesajul tău", "Write your message here")}
                onChange={(event) =>
                  set({ message: cleanInput(event.target.value, INPUT_LIMITS.message) })
                }
              />
              <small>
                {card.message.length} / {INPUT_LIMITS.message}
              </small>
            </label>
            {field(
              "signature",
              tr("Semnătură (opțional)", "Signature (optional)"),
              INPUT_LIMITS.signature,
              tr("Cu drag, Andrei", "With love, James"),
            )}
          </div>

          <h3 className="mgx-h3">{tr("Literă", "Lettering")}</h3>
          {seg<CardFont>(
            card.font,
            [
              ["serif", tr("Clasic", "Classic")],
              ["italic", tr("Cursiv", "Italic")],
              ["sans", tr("Modern", "Modern")],
            ],
            (value) => set({ font: value }),
          )}
          <label className="mgx-field" style={{ marginTop: "0.75rem" }}>
            <span>
              {tr("Mărimea textului", "Text size")}: {Math.round(card.scale * 100)}%
            </span>
            <input
              className="mgx-range"
              type="range"
              min={0.7}
              max={1.4}
              step={0.05}
              value={card.scale}
              onChange={(event) => set({ scale: Number(event.target.value) })}
            />
          </label>
          <label className="mgx-check">
            <input
              type="checkbox"
              checked={card.autoFit}
              onChange={(event) => set({ autoFit: event.target.checked })}
            />
            {tr("Potrivește automat textul în pagină", "Fit the text to the page automatically")}
          </label>

          <h3 className="mgx-h3">{tr("Culoarea textului", "Text colour")}</h3>
          <div className="mgx-swatches">
            <button
              type="button"
              className="mgx-swatch"
              aria-pressed={card.color === ""}
              onClick={() => set({ color: "" })}
            >
              {tr("Auto", "Auto")}
            </button>
            {inkChoices.map((color) => (
              <button
                key={color}
                type="button"
                className="mgx-swatch"
                aria-pressed={card.color === color}
                aria-label={tr(`Culoare ${color}`, `Colour ${color}`)}
                style={{ background: color }}
                onClick={() => set({ color })}
              />
            ))}
          </div>

          <h3 className="mgx-h3">{tr("Aliniere și poziție", "Alignment and position")}</h3>
          <div className="mgx-row">
            {seg<CardAlign>(
              card.align,
              [
                ["left", tr("Aliniat la stânga", "Align left"), <AlignLeft key="l" aria-hidden />],
                ["center", tr("Centrat", "Centred"), <AlignCenter key="c" aria-hidden />],
                [
                  "right",
                  tr("Aliniat la dreapta", "Align right"),
                  <AlignRight key="r" aria-hidden />,
                ],
              ],
              (value) => set({ align: value }),
            )}
            {seg<CardPosition>(
              card.position,
              [
                ["top", tr("Sus", "Top")],
                ["middle", tr("Mijloc", "Middle")],
                ["bottom", tr("Jos", "Bottom")],
              ],
              (value) => set({ position: value }),
            )}
          </div>

          <div className="mgx-row" style={{ marginTop: "1.25rem" }}>
            <button
              type="button"
              className="mgx-btn"
              onClick={() => {
                const id = Date.now().toString(36);
                persist(
                  [{ id, savedAt: new Date().toISOString(), state: card }, ...saved].slice(
                    0,
                    MAX_SAVED_CARDS,
                  ),
                );
                flash("save");
              }}
            >
              {flashed === "save" ? <Check aria-hidden /> : <Save aria-hidden />}
              {flashed === "save"
                ? tr("Salvat pe acest dispozitiv", "Saved on this device")
                : tr("Salvează aici", "Save here")}
            </button>
            <button type="button" className="mgx-btn" onClick={() => set(sample)}>
              <RotateCcw aria-hidden />
              {tr("Resetează", "Reset")}
            </button>
          </div>

          {saved.length > 0 && (
            <>
              <h3 className="mgx-h3">{tr("Felicitările tale salvate", "Your saved cards")}</h3>
              <ul className="mgx-saved">
                {saved.map((item) => (
                  <li key={item.id}>
                    <span>
                      {item.state.title ||
                        item.state.message.slice(0, 40) ||
                        tr("Felicitare fără text", "Card without text")}
                      {" · "}
                      {new Date(item.savedAt).toLocaleDateString(lang === "en" ? "en-GB" : "ro-RO")}
                    </span>
                    <span className="mgx-row">
                      <button
                        type="button"
                        className="mgx-btn mgx-btn--small"
                        onClick={() => set(item.state)}
                      >
                        {tr("Deschide", "Open")}
                      </button>
                      <button
                        type="button"
                        className="mgx-btn mgx-btn--small"
                        aria-label={tr("Șterge felicitarea salvată", "Delete the saved card")}
                        onClick={() => persist(saved.filter((entry) => entry.id !== item.id))}
                      >
                        <Trash2 aria-hidden />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="mgx-btn mgx-btn--small"
                style={{ marginTop: "0.6rem" }}
                onClick={() => persist([])}
              >
                <Trash2 aria-hidden />
                {tr("Șterge toate felicitările salvate", "Delete all saved cards")}
              </button>
            </>
          )}
        </section>
      </div>
      <section
        id="magic-card-order"
        className="mgx-glass mgx-card-order"
        aria-label={tr("Felicitare lângă cutiuță", "Greeting card with your music box")}
      >
        <div className="mgx-card-order__summary">
          <h3 className="mgx-h3">
            {tr("Trimite felicitarea cu o cutiuță", "Send a card with a music box")}
          </h3>
          <strong>+{money(cardService?.price ?? MAGIC_CARD_PRICE_BANI)}</strong>
        </div>
        <p className="mgx-muted">
          {tr(
            "Felicitarea personalizată este tipărită în format A6 și pusă lângă cutiuța aleasă. Crearea și descărcarea digitală rămân gratuite.",
            "Your personalised A6 greeting card is printed and packed with the selected music box. Digital creation and download are free.",
          )}
        </p>
        {card.format !== "a6" ? (
          <button
            type="button"
            className="mgx-btn"
            onClick={() => setCard((current) => ({ ...current, format: "a6" }))}
          >
            {tr("Previzualizează formatul A6 pentru comandă", "Preview A6 for your order")}
          </button>
        ) : (
          <>
            <label className="mgx-field">
              <span>{tr("Alege cutiuța", "Select a music box")}</span>
              <select
                value={target}
                disabled={catalogPending}
                onChange={(e) => {
                  setTarget(e.target.value);
                  setTargetUnit("");
                  setOrderStatus("idle");
                }}
              >
                <option value="">{tr("Selectează un model", "Choose a model")}</option>
                {availableProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {storeText(p.shortName || p.name)} · {money(Math.round((p.price ?? 0) * 100))}
                  </option>
                ))}
              </select>
            </label>
            {target && (
              <label className="mgx-field">
                <span>{tr("Unde adăugăm felicitarea?", "Where should we add the card?")}</span>
                <select
                  value={choice}
                  onChange={(e) => {
                    setTargetUnit(e.target.value);
                    setOrderStatus("idle");
                  }}
                >
                  {freeUnits.map((unit) => (
                    <option value={unit} key={unit}>
                      {tr("Cutiuța din coș", "Music box in basket")} {unit + 1}
                    </option>
                  ))}
                  {canAddNew && (
                    <option value="new">
                      {tr("Adaugă o cutiuță nouă", "Add a new music box")}
                    </option>
                  )}
                  {!choice && (
                    <option value="">{tr("Nicio cutiuță liberă", "No available box")}</option>
                  )}
                </select>
              </label>
            )}
            <button
              type="button"
              className="mgx-btn mgx-btn--gold"
              disabled={
                orderStatus === "added" ||
                !hydrated ||
                !target ||
                !choice ||
                !cardService?.available ||
                !fits ||
                !printableCard(card).success
              }
              onClick={() => {
                const parsed = printableCard(card);
                if (!parsed.success) return;
                const ok =
                  choice === "new"
                    ? addToCart(target, 1, { card: parsed.data }) === 1
                    : attachMagicCard(target, Number(choice), parsed.data);
                setOrderStatus(ok ? "added" : "failed");
                if (ok) {
                  trackGrowthEvent("greeting_card_added");
                  googleShopEvent("extra_magic_select", {
                    item_id: target,
                    extra_id: MAGIC_CARD_ID,
                    selected: true,
                  });
                }
                setTargetUnit("");
              }}
            >
              {choice === "new"
                ? tr("Adaugă cutiuța și felicitarea în coș", "Add music box and card to basket")
                : tr(
                    "Adaugă felicitarea la cutiuța din coș",
                    "Add greeting card to the music box in basket",
                  )}
            </button>
            {!catalogPending && !cardService?.available && (
              <p role="status" className="mgx-muted">
                {tr(
                  "Imprimarea nu este disponibilă momentan.",
                  "Printing is temporarily unavailable.",
                )}
              </p>
            )}
            {orderStatus === "added" && (
              <p role="status" className="mgx-status">
                <Check size={16} />{" "}
                {tr("Felicitarea a fost salvată în coș.", "Your card is saved in the basket.")}{" "}
                <Link to="/cos" className="mgx-link">
                  {tr("Vezi coșul", "View basket")}
                </Link>{" "}
                <button type="button" className="mgx-link" onClick={() => setOrderStatus("idle")}>
                  {tr("Adaugă altă felicitare", "Add another card")}
                </button>
              </p>
            )}
            {orderStatus === "failed" && (
              <p role="alert" className="mgx-status">
                {tr(
                  "Selecția nu a putut fi adăugată. Verifică disponibilitatea cutiuței.",
                  "We could not add this selection. Check the music box availability.",
                )}
              </p>
            )}
          </>
        )}
      </section>
    </MagicShell>
  );
}
