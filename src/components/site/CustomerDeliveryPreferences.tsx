import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Truck, Search, Check } from "lucide-react";
import { isEnglishStore, storeText } from "@/i18n/storefront";
import { customerProfilePath, type CustomerProfile } from "@/lib/customer-profile";
import {
  customerDeliveryPath,
  type SavedLocker,
  type SavedLockerProvider,
} from "@/lib/customer-delivery";
import { reviewApi } from "@/lib/reviews";
import { toast } from "sonner";

export function CustomerDeliveryPreferences({
  accountId,
  profile,
}: {
  accountId: string;
  profile?: CustomerProfile;
}) {
  const en = isEnglishStore(),
    t = (ro: string, english: string) => (en ? english : ro);
  const client = useQueryClient(),
    [savingAddress, setSavingAddress] = useState(false),
    [provider, setProvider] = useState<SavedLockerProvider>("sameday"),
    [query, setQuery] = useState(""),
    [searched, setSearched] = useState(""),
    [results, setResults] = useState<SavedLocker[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const queryKey = ["customer", accountId, "saved-lockers"];
  const lockers = useQuery({
    queryKey,
    queryFn: () => reviewApi<SavedLocker[]>(customerDeliveryPath),
  });
  async function saveAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingAddress(true);
    try {
      const data = new FormData(event.currentTarget);
      await reviewApi(customerProfilePath, {
        method: "PUT",
        body: JSON.stringify({
          displayName: profile?.displayName ?? String(data.get("displayName")),
          phone: profile?.phone || String(data.get("phone")),
          address: {
            recipientName: String(data.get("displayName")),
            recipientPhone: String(data.get("phone")),
            line1: String(data.get("line1")),
            city: String(data.get("city")),
            county: String(data.get("county")),
            postalCode: String(data.get("postalCode")),
            sector: Number(data.get("sector") || 0),
          },
        }),
      });
      await client.invalidateQueries({ queryKey: ["customer-profile", accountId] });
      toast.success(t("Adresa de curier a fost salvată.", "Courier address saved."));
    } catch (e) {
      toast.error(
        e instanceof Error
          ? storeText(e.message)
          : t("Adresa nu a putut fi salvată.", "Could not save your address."),
      );
    } finally {
      setSavingAddress(false);
    }
  }
  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setResults([]);
    try {
      const q = query.trim();
      const items = await reviewApi<SavedLocker[]>(
        `${customerDeliveryPath}?provider=${provider}&q=${encodeURIComponent(q)}`,
      );
      setResults(items);
      setSearched(q);
      if (!items.length)
        setError(
          t(
            "Nu am găsit puncte. Încearcă altă localitate sau denumire.",
            "No points found. Try another location or name.",
          ),
        );
    } catch (e) {
      setError(
        e instanceof Error
          ? storeText(e.message)
          : t("Căutarea nu este disponibilă momentan.", "Search is temporarily unavailable."),
      );
    } finally {
      setBusy(false);
    }
  }
  async function saveLocker(locker: SavedLocker) {
    setBusy(true);
    setError("");
    try {
      await reviewApi(customerDeliveryPath, {
        method: "PUT",
        body: JSON.stringify({ provider: locker.provider, id: locker.id, query: searched }),
      });
      await client.invalidateQueries({ queryKey });
      setResults([]);
      toast.success(t("Punctul de ridicare a fost salvat.", "Pickup point saved."));
    } catch (e) {
      setError(
        e instanceof Error
          ? storeText(e.message)
          : t("Nu am putut salva punctul.", "Could not save the point."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="account-delivery-preferences">
      <h2>{t("Livrare", "Delivery")}</h2>
      <p>
        {t(
          "Salvează o adresă și punctele preferate pentru comenzile viitoare.",
          "Save an address and your preferred pickup points for future orders.",
        )}
      </p>
      <article className="account-reward-panel">
        <div className="account-reward-heading">
          <Truck size={20} />
          <div>
            <h3>{t("Curier la adresă", "Courier to your address")}</h3>
            <p>
              {t(
                "Aceeași adresă din profil, disponibilă și în checkout.",
                "The same profile address, available at checkout.",
              )}
            </p>
          </div>
        </div>
        {profile ? (
          <form className="customer-magic-form" key={profile.accountId} onSubmit={saveAddress}>
            <div className="account-delivery-fields">
              <label>
                {t("Nume destinatar", "Recipient name")}
                <input
                  name="displayName"
                  defaultValue={profile.address?.recipientName ?? profile.displayName}
                  minLength={2}
                  maxLength={60}
                  required
                />
              </label>
              <label>
                {t("Telefon", "Phone")}
                <input
                  name="phone"
                  type="tel"
                  defaultValue={profile.address?.recipientPhone ?? profile.phone}
                  maxLength={32}
                  required
                />
              </label>
              <label className="account-delivery-full">
                {t("Stradă, număr, bloc, apartament", "Street, number, building, apartment")}
                <input
                  name="line1"
                  defaultValue={profile.address?.line1}
                  minLength={5}
                  maxLength={300}
                  required
                />
              </label>
              <label>
                {t("Județ", "County")}
                <input
                  name="county"
                  defaultValue={profile.address?.county}
                  required
                  maxLength={120}
                />
              </label>
              <label>
                {t("Localitate", "City")}
                <input name="city" defaultValue={profile.address?.city} required maxLength={120} />
              </label>
              <label>
                {t("Cod poștal", "Postal code")}
                <input
                  name="postalCode"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  defaultValue={profile.address?.postalCode}
                  maxLength={6}
                />
              </label>
              <label>
                {t("Sector (București)", "Sector (Bucharest)")}
                <select name="sector" defaultValue={profile.address?.sector ?? 0}>
                  <option value="0">{t("Nu se aplică", "Not applicable")}</option>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button className="magic-button" disabled={savingAddress}>
              {savingAddress ? t("Se salvează…", "Saving…") : t("Salvează adresa", "Save address")}
            </button>
          </form>
        ) : (
          <p>{t("Se încarcă profilul…", "Loading profile…")}</p>
        )}
      </article>
      <article className="account-reward-panel">
        <div className="account-reward-heading">
          <MapPin size={20} />
          <div>
            <h3>{t("Puncte de ridicare", "Pickup points")}</h3>
            <p>
              {t(
                "Caută în directoarele SAMEDAY Easybox și FANbox.",
                "Search the SAMEDAY Easybox and FANbox directories.",
              )}
            </p>
          </div>
        </div>
        <div className="account-saved-lockers">
          {lockers.data?.map((l) => (
            <div key={l.provider}>
              <strong>
                {l.provider === "sameday" ? "SAMEDAY Easybox" : "FANbox"} · {l.name}
              </strong>
              <small>
                {l.address} · {l.city}, {l.county}
              </small>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await reviewApi(`${customerDeliveryPath}?provider=${l.provider}`, {
                      method: "DELETE",
                    });
                    await client.invalidateQueries({ queryKey });
                  } catch (e) {
                    toast.error(
                      e instanceof Error
                        ? storeText(e.message)
                        : t("Încearcă din nou.", "Try again."),
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {t("Elimină", "Remove")}
              </button>
            </div>
          ))}
        </div>
        {lockers.isError && (
          <p role="alert">
            {t(
              "Preferințele nu pot fi încărcate momentan.",
              "Saved preferences are temporarily unavailable.",
            )}
          </p>
        )}
        <div
          className="account-locker-provider"
          role="group"
          aria-label={t("Furnizor locker", "Pickup provider")}
        >
          {(["sameday", "fanbox"] as const).map((p) => (
            <button
              type="button"
              key={p}
              aria-pressed={p === provider}
              disabled={busy}
              onClick={() => {
                setProvider(p);
                setResults([]);
                setError("");
              }}
            >
              {p === "sameday" ? "SAMEDAY Easybox" : "FANbox"}
            </button>
          ))}
        </div>
        <form className="account-locker-search" onSubmit={search}>
          <label>
            {t("Localitate sau denumirea punctului", "City or pickup point name")}
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              minLength={2}
              maxLength={100}
              required
              placeholder={t("Ex. București, Cluj", "E.g. Bucharest, Cluj")}
            />
          </label>
          <button className="magic-button" disabled={busy}>
            <Search size={16} />
            {t("Caută", "Search")}
          </button>
        </form>
        {error && <p role="alert">{error}</p>}
        {results.length > 0 && (
          <div className="account-locker-results">
            {results.map((l) => (
              <button key={l.id} type="button" disabled={busy} onClick={() => void saveLocker(l)}>
                <span>
                  <strong>{l.name}</strong>
                  <small>{l.address}</small>
                </span>
                <Check size={17} aria-hidden />
              </button>
            ))}
          </div>
        )}
        <small>
          {t(
            "Punctele salvate sunt preferințe. Metoda, disponibilitatea și tariful se confirmă la checkout. FANbox rămâne o preferință până la activarea serviciului de expediere.",
            "Saved points are preferences. Method, availability and cost are confirmed at checkout. FANbox remains a preference until that shipping service is enabled.",
          )}
        </small>
      </article>
    </div>
  );
}
