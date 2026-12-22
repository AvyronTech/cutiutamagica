import { MAGIC_CARD_ID, MAGIC_CARD_PRICE_BANI } from "@/lib/magic-card-order";
import { googleShopEvent } from "@/lib/google-analytics";
import { Link } from "@tanstack/react-router";
import { sendTransfer } from "@/features/magic/local-store";
import { Gift, ArrowRight } from "lucide-react";
import { isEnglishStore } from "@/i18n/storefront";
import { useDisplayMoney } from "@/store/store-preferences-context";
import { useShop, type CartItem } from "@/store/shop";
import { type ExtraMagicId } from "@/lib/magic-cart";
import "./product-extra-magic.css";

const labels = {
  "studio-wrap": ["Ambalaj Cutie Premium", "Premium gift box"],
  "extra-priority": ["Procesare Prioritară în atelier", "Priority atelier processing"],
  "extra-body": ["Cutiuță din lemn fără mecanism", "Wooden box without mechanism"],
  "extra-mechanism": ["Mecanism muzical suplimentar", "Additional musical mechanism"],
  [MAGIC_CARD_ID]: ["Felicitare personalizată", "Personalised greeting card"],
} as const;
const descriptions = {
  "studio-fragrance": [
    "O notă parfumată de atelier pentru momentul deschiderii.",
    "A delicate atelier fragrance for the moment you open the box.",
  ],
  "studio-wrap": [
    "Ambalaj elegant, pregătit pentru a fi oferit cadou.",
    "Elegant packaging, ready to give as a gift.",
  ],
  "extra-priority": [
    "Comanda intră cu prioritate în pregătire. Transportul are un termen separat.",
    "Your order receives priority in the atelier. Carrier transit time is separate.",
  ],
  "extra-body": [
    "Același model din lemn, fără mecanismul muzical.",
    "The same wooden model, without the musical mechanism.",
  ],
  "extra-mechanism": [
    "Un mecanism separat, cu aceeași melodie ca modelul ales, fără cutiuță.",
    "A separate mechanism, playing the chosen model’s melody, without the wooden box.",
  ],
} as const;
const initialPrices = {
  "studio-wrap": 2000,
  "extra-priority": 2500,
  "extra-body": 4500,
  "extra-mechanism": 5900,
  [MAGIC_CARD_ID]: MAGIC_CARD_PRICE_BANI,
};
function extraMagicLabel(id: ExtraMagicId, en: boolean, name?: string) {
  if (id === "extra-priority") return labels[id][en ? 1 : 0];
  return name && name !== labels[id][0] ? name : labels[id][en ? 1 : 0];
}
export function ProductExtraMagic({
  productId,
  quantity,
  fragrance,
  selected,
  onFragrance,
  onChange,
}: {
  productId: string;
  quantity: number;
  fragrance: boolean;
  selected: ExtraMagicId[];
  onFragrance: (v: boolean) => void;
  onChange: (id: ExtraMagicId, v: boolean) => void;
}) {
  const { extraMagicOptions, fragranceAvailable, itemsDetailed } = useShop();
  const en = isEnglishStore(),
    money = useDisplayMoney();
  const card = extraMagicOptions.find((option) => option.id === MAGIC_CARD_ID);
  const cardAvailable =
    card?.available && (!card.bodies?.length || card.bodies.includes(productId));
  const existing = itemsDetailed.find((item) => item.id === productId);
  return (
    <details className="product-share extra-magic">
      <summary className="product-share__heading">
        <span className="product-share__emblem" aria-hidden>
          <Gift size={18} />
        </span>
        <strong>{en ? "Add Extra Magic" : "Adaugă Extra Magie"}</strong>
      </summary>
      <div className="extra-magic__options">
        <label>
          <input
            type="checkbox"
            checked={fragrance}
            disabled={!fragranceAvailable && !fragrance}
            onChange={(e) => {
              onFragrance(e.target.checked);
              googleShopEvent("extra_magic_select", {
                item_id: productId,
                extra_id: "studio-fragrance",
                selected: e.target.checked,
              });
            }}
          />
          <span>
            <span className="extra-magic__title">
              {en ? "Atelier fragrance" : "Parfum de Atelier"}
            </span>
            <small>{descriptions["studio-fragrance"][en ? 1 : 0]}</small>
            {!fragranceAvailable && (
              <small>{en ? "Currently unavailable" : "Momentan indisponibil"}</small>
            )}
          </span>
          <b>+{money(1500)}</b>
        </label>
        {(
          ["studio-wrap", "extra-priority", MAGIC_CARD_ID, "extra-body", "extra-mechanism"] as const
        ).map((id) => {
          if (id === MAGIC_CARD_ID)
            return cardAvailable ? (
              <Link
                key={id}
                className="extra-magic__card"
                to="/felicitari-personalizate"
                onClick={() => sendTransfer({ productSlug: productId })}
              >
                <ArrowRight size={16} aria-hidden />
                <span>
                  <span className="extra-magic__title">{labels[MAGIC_CARD_ID][en ? 1 : 0]}</span>
                  <small>
                    {en
                      ? "Create your card and add it to the selected music box."
                      : "Creează felicitarea și atașeaz-o cutiuței alese."}
                  </small>
                </span>
                <b>+{money(card.price)}</b>
              </Link>
            ) : null;
          const option = extraMagicOptions.find((o) => o.id === id);
          const available =
            option?.available &&
            (!option.bodies?.length || option.bodies.includes(productId)) &&
            (!option.physical ||
              (option.stock[productId] ?? 0) >=
                quantity + (existing?.extras?.find((extra) => extra.id === id)?.units.length ?? 0));
          return (
            <label key={id}>
              <input
                type="checkbox"
                checked={selected.includes(id)}
                disabled={!available && !selected.includes(id)}
                onChange={(e) => {
                  onChange(id, e.target.checked);
                  googleShopEvent("extra_magic_select", {
                    item_id: productId,
                    extra_id: id,
                    selected: e.target.checked,
                  });
                }}
              />
              <span>
                <span className="extra-magic__title">{extraMagicLabel(id, en, option?.name)}</span>
                <small>{descriptions[id][en ? 1 : 0]}</small>
                {!available && (
                  <small>{en ? "Currently unavailable" : "Momentan indisponibil"}</small>
                )}
              </span>
              <b>+{money(option?.price ?? initialPrices[id])}</b>
            </label>
          );
        })}
        <p>
          {en
            ? "Options apply to the boxes you add now. Priority is charged once per order."
            : "Opțiunile se aplică exemplarelor adăugate acum. Prioritatea se taxează o singură dată pe comandă."}
        </p>
      </div>
    </details>
  );
}
/** Reuse the same selections; no second cart or price store. */
export function CartExtraMagic({ item, compact = false }: { item: CartItem; compact?: boolean }) {
  const { extraMagicOptions, setExtraMagic } = useShop();
  const en = isEnglishStore(),
    money = useDisplayMoney();
  if (!item.extras?.length) return null;
  return (
    <div className="cart-extra-magic">
      {item.extras.map((e) => {
        const option = extraMagicOptions.find((o) => o.id === e.id);
        return (
          <div key={e.id}>
            <span>
              {extraMagicLabel(e.id, en, option?.name)} ·{" "}
              {e.id === "extra-priority"
                ? en
                  ? "once per order"
                  : "o dată pe comandă"
                : `${e.units.length} ${en ? "pcs" : "buc."}`}{" "}
              {e.id !== "extra-priority" && (
                <> · +{money((option?.price ?? initialPrices[e.id]) * e.units.length)}</>
              )}
            </span>
            {(!option?.available ||
              (option.bodies?.length && !option.bodies.includes(item.id)) ||
              (option.physical && (option.stock[item.id] ?? 0) < e.units.length)) && (
              <p role="alert">
                {en
                  ? "This option is no longer available for the selected quantity. Remove it to continue."
                  : "Această opțiune nu mai este disponibilă pentru cantitatea aleasă. Debifeaz-o pentru a continua."}
              </p>
            )}
            {!compact && e.id === MAGIC_CARD_ID && (
              <div>
                {e.designs?.map(({ unit }) => (
                  <button
                    type="button"
                    className="text-xs underline"
                    key={unit}
                    onClick={() => setExtraMagic(item.id, e.id, unit, false)}
                  >
                    {en ? "Remove card · box" : "Elimină felicitarea · cutiuța"} {unit + 1}
                  </button>
                ))}
              </div>
            )}
            {!compact && e.id !== MAGIC_CARD_ID && (
              <div>
                {Array.from({ length: item.qty }, (_, unit) => (
                  <label key={unit}>
                    <input
                      type="checkbox"
                      checked={e.units.includes(unit)}
                      onChange={(event) => setExtraMagic(item.id, e.id, unit, event.target.checked)}
                    />
                    {en ? "Box" : "Cutiuța"} {unit + 1}
                  </label>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
