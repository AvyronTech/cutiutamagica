import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Gift, QrCode } from "lucide-react";
import { emptyGift, type GiftDraft } from "@/lib/gift-mode";
import {
  cartSessionSnapshot,
  loadCartSession,
  pendingCartGift,
  scheduleCartSession,
  serverCartSessionSnapshot,
  subscribeCartSession,
} from "@/lib/cart-session-client";
import { isEnglishStore } from "@/i18n/storefront";
import { googleShopEvent } from "@/lib/google-analytics";
import "@/styles/gift-vote.css";

const recipientAutocomplete = {
  name: "name",
  phone: "tel",
  address: "street-address",
  city: "address-level2",
  county: "address-level1",
  postalCode: "postal-code",
} as const;
export function GiftModeFields({
  value,
  onChange,
}: {
  value: GiftDraft;
  onChange: (value: GiftDraft) => void;
}) {
  const en = isEnglishStore(),
    t = (ro: string, english: string) => (en ? english : ro);
  return (
    <section className="gift-mode" aria-label="Magic Gift Mode">
      <label className="gift-mode__toggle">
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={(e) => {
            onChange({ ...value, enabled: e.target.checked });
            googleShopEvent("gift_mode_select", { selected: e.target.checked });
          }}
        />
        <Gift size={18} />
        <span>{t("Această comandă este un cadou", "This order is a gift")}</span>
      </label>
      {value.enabled && (
        <div className="gift-mode__body">
          <p>
            {t(
              "Pregătim cutiuțele fără etichete comerciale cu preț. Factura ajunge la tine, după emitere.",
              "We prepare the music boxes without retail price labels. The invoice is sent to you once issued.",
            )}
          </p>
          <label className="gift-mode__toggle">
            <input
              type="checkbox"
              checked={value.directDelivery}
              onChange={(e) => onChange({ ...value, directDelivery: e.target.checked })}
            />
            {t("Trimite direct persoanei dragi", "Send directly to someone special")}
          </label>
          {value.directDelivery && (
            <div className="gift-recipient">
              <p>
                {t(
                  "Datele tale din checkout rămân pentru facturare. Pentru curier, completează adresa destinatarului. Pentru easybox sunt suficiente numele și telefonul, apoi alegi punctul în checkout. La ramburs, destinatarul achită coletul; suma apare pe documentul curierului.",
                  "Your checkout details are used for billing. For courier delivery, enter the recipient’s address. For a locker, their name and phone are enough; choose the locker at checkout. With cash on delivery, the recipient pays and the carrier document shows the amount.",
                )}
              </p>
              {(["name", "phone", "address", "city", "county", "postalCode"] as const).map(
                (key) => (
                  <label
                    key={key}
                    className={key === "address" ? "gift-recipient__address" : undefined}
                  >
                    {
                      {
                        name: t("Nume destinatar", "Recipient name"),
                        phone: t("Telefon destinatar", "Recipient phone"),
                        address: t("Adresa destinatarului", "Recipient address"),
                        city: t("Localitate destinatar", "Recipient city"),
                        county: t("Județ destinatar", "Recipient county"),
                        postalCode: t("Cod poștal destinatar", "Recipient postcode"),
                      }[key]
                    }
                    <input
                      maxLength={
                        key === "address"
                          ? 300
                          : key === "phone"
                            ? 30
                            : key === "postalCode"
                              ? 20
                              : 120
                      }
                      type={key === "phone" ? "tel" : "text"}
                      name={`recipient-${key}`}
                      autoComplete={`section-recipient shipping ${recipientAutocomplete[key]}`}
                      inputMode={key === "postalCode" ? "numeric" : undefined}
                      autoCapitalize={key === "phone" || key === "postalCode" ? "off" : "words"}
                      enterKeyHint={key === "postalCode" ? "done" : "next"}
                      value={value.recipient[key]}
                      onChange={(e) =>
                        onChange({
                          ...value,
                          recipient: { ...value.recipient, [key]: e.target.value },
                        })
                      }
                    />
                  </label>
                ),
              )}
              <label>
                {t("Sector (doar București)", "District (Bucharest only)")}
                <select
                  value={value.recipient.sector}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      recipient: { ...value.recipient, sector: Number(e.target.value) },
                    })
                  }
                >
                  <option value={0}>—</option>
                  {[1, 2, 3, 4, 5, 6].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          <label className="gift-dedication">
            <span>
              <QrCode size={16} />{" "}
              {t("Câteva cuvinte, doar pentru voi", "A few words, just for you")}
            </span>
            <textarea
              rows={3}
              maxLength={800}
              value={value.dedication}
              onChange={(e) => onChange({ ...value, dedication: e.target.value })}
              placeholder={t(
                "O dedicație care va însoți melodia…",
                "A dedication to go with the melody…",
              )}
            />
          </label>
          <small>
            {t(
              "Opțional, fără cost. După confirmarea comenzii primești linkul și QR-ul dedicației, pe care le poți trimite destinatarului. Linkul este disponibil 90 de zile și poate fi deschis de oricine îl primește. Nu include date sensibile.",
              "Optional and free. After confirmation you receive the dedication link and QR to share with the recipient. The link is available for 90 days and can be opened by anyone who receives it. Please leave out sensitive information.",
            )}
          </small>
          <p>
            {t(
              "Pentru încă un strop de magie, poți alege mai sus parfumul de atelier: 15 lei pentru fiecare cutiuță selectată.",
              "For a little extra magic, choose Atelier Fragrance above: 15 RON for each selected music box.",
            )}
          </p>
        </div>
      )}
    </section>
  );
}
export function CartGiftMode({ accountId }: { accountId?: string }) {
  const [value, setValue] = useState(emptyGift);
  const [error, setError] = useState(false);
  const edited = useRef(false);
  const session = useSyncExternalStore(
    subscribeCartSession,
    cartSessionSnapshot,
    serverCartSessionSnapshot,
  );

  useEffect(() => {
    let active = true;
    edited.current = false;
    const saved = cartSessionSnapshot();
    setValue(
      pendingCartGift() ??
        (saved.accountId === (accountId ?? null) ? saved.checkout?.gift : undefined) ??
        emptyGift(),
    );
    void loadCartSession(true)
      .then((data) => {
        if (!active) return;
        if (!edited.current) setValue(pendingCartGift() ?? data.checkout?.gift ?? emptyGift());
        setError(false);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [accountId]);

  return (
    <div>
      <GiftModeFields
        value={value}
        onChange={(gift) => {
          edited.current = true;
          setValue(gift);
          scheduleCartSession({ checkout: { gift } });
        }}
      />
      {(error || session.saveUnavailable) && (
        <p role="status">
          {isEnglishStore()
            ? "Saving for later is temporarily unavailable. You can continue in this tab."
            : "Salvarea pentru mai târziu este momentan indisponibilă. Poți continua în această filă."}
        </p>
      )}
    </div>
  );
}
