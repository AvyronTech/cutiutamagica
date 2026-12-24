import { storeText } from "@/i18n/storefront";
import { useId, useRef, useState, type FormEvent } from "react";
import { Camera, Check, ChevronDown, ImagePlus, MapPin, Trash2, UserRound } from "lucide-react";
import {
  avatarEdge,
  avatarUploadLimit,
  customerAvatarPath,
  customerAvatarPresetUrl,
  customerAvatars,
  customerProfilePath,
  formatCustomerBirthday,
  isCustomerAvatarPreset,
  type CustomerAvatar,
  type CustomerAvatarPreset,
  type CustomerProfile,
} from "@/lib/customer-profile";
import { isBucharest } from "@/lib/bucharest-sector";
import { reviewApi } from "@/lib/reviews";
import { imageDimensions } from "@/lib/workshop-image";
import { CustomerBirthDateField } from "./CustomerBirthDateField";

export function CustomerProfileAvatar({
  avatar,
  name,
}: {
  avatar?: CustomerAvatar | null;
  name: string;
}) {
  const src = avatar && ("preset" in avatar ? customerAvatarPresetUrl(avatar.preset) : avatar.url);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <span className="customer-avatar" aria-hidden="true">
      {src ? (
        <img src={src} alt="" width={avatarEdge} height={avatarEdge} decoding="async" />
      ) : (
        initials || <UserRound size={23} />
      )}
    </span>
  );
}

async function prepareAvatar(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw new Error(storeText("Alege o fotografie JPG, PNG sau WebP de cel mult 10 MB."));
  if (file.type !== "image/webp")
    imageDimensions(new Uint8Array(await file.arrayBuffer()), file.type);
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    const edge = Math.min(width, height);
    if (!edge || width * height > 32_000_000)
      throw new Error(storeText("Alege o imagine de până la 32 megapixeli."));
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = avatarEdge;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error(storeText("Browserul nu a putut pregăti imaginea."));
    context.fillStyle = "#fff6e8";
    context.fillRect(0, 0, avatarEdge, avatarEdge);
    context.drawImage(
      image,
      (width - edge) / 2,
      (height - edge) / 2,
      edge,
      edge,
      0,
      0,
      avatarEdge,
      avatarEdge,
    );
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.88),
    );
    if (!blob || blob.size > avatarUploadLimit)
      throw new Error(storeText("Poza nu a putut fi pregătită pentru profil."));
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function CustomerProfilePanel({
  profile,
  email,
  onSave,
}: {
  profile: CustomerProfile;
  email: string;
  onSave: (profile: CustomerProfile) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const galleryId = useId();
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [busy, setBusy] = useState<"avatar" | "details" | null>(null);
  const [feedback, setFeedback] = useState<{
    area: "avatar" | "details";
    text: string;
    error?: boolean;
  }>();
  const savedAddress = profile.addressDraft ?? profile.address;
  const [city, setCity] = useState(savedAddress?.city ?? "");
  const [county, setCounty] = useState(savedAddress?.county ?? "");
  const [addressVersion, setAddressVersion] = useState(0);
  const inBucharest = isBucharest(city, county);
  const preset = profile.avatar && "preset" in profile.avatar ? profile.avatar.preset : null;

  async function saveAvatar(value: File | CustomerAvatarPreset | null) {
    setBusy("avatar");
    setFeedback(undefined);
    try {
      const updated = await reviewApi<CustomerProfile>(
        customerAvatarPath,
        value instanceof File
          ? {
              method: "POST",
              headers: { "content-type": "image/jpeg" },
              body: await prepareAvatar(value),
            }
          : { method: "PUT", body: JSON.stringify({ preset: value }) },
      );
      onSave(updated);
      setFeedback({
        area: "avatar",
        text: value
          ? storeText("Imaginea de profil a fost salvată.")
          : storeText("Imaginea de profil a fost eliminată."),
      });
    } catch (error) {
      setFeedback({
        area: "avatar",
        text: error instanceof Error ? error.message : storeText("Imaginea nu a putut fi salvată."),
        error: true,
      });
    } finally {
      setBusy(null);
    }
  }

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const birthDate = text("birthDate");
    const line1 = text("address"),
      postalCode = text("postalCode");
    const address =
      action === "remove-address" || ![line1, city.trim(), county.trim(), postalCode].some(Boolean)
        ? null
        : {
            line1,
            city,
            county,
            postalCode,
            sector: Number(form.get("sector") ?? 0),
            recipientName: savedAddress?.recipientName,
            recipientPhone: savedAddress?.recipientPhone,
          };
    setBusy("details");
    setFeedback(undefined);
    try {
      const updated = await reviewApi<CustomerProfile>(customerProfilePath, {
        method: "PUT",
        body: JSON.stringify({
          displayName: text("displayName"),
          phone: text("phone"),
          address,
          ...(action !== "remove-address" && birthDate !== formatCustomerBirthday(profile.birthday)
            ? { birthDate: birthDate || null }
            : {}),
        }),
      });
      onSave(updated);
      if (action === "remove-address") {
        setCity("");
        setCounty("");
        setAddressVersion((version) => version + 1);
      }
      setFeedback({
        area: "details",
        text:
          action === "remove-address"
            ? storeText("Adresa salvată a fost eliminată.")
            : storeText("Datele profilului au fost salvate."),
      });
    } catch (error) {
      setFeedback({
        area: "details",
        text:
          error instanceof Error
            ? storeText(error.message)
            : storeText("Datele nu au putut fi salvate."),
        error: true,
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <section
        className="customer-profile-identity customer-avatar-panel"
        aria-labelledby="customer-avatar-title"
      >
        <div className="customer-avatar-panel__intro">
          <CustomerProfileAvatar avatar={profile.avatar} name={profile.displayName} />
          <div>
            <h2 id="customer-avatar-title">{storeText("Imagine de profil")}</h2>
            <p>{storeText("Alege un personaj din atelier sau folosește o fotografie.")}</p>
          </div>
        </div>
        <div className="customer-profile-actions">
          <button
            type="button"
            className="customer-account-control"
            aria-expanded={galleryOpen}
            aria-controls={galleryOpen ? galleryId : undefined}
            onClick={() => setGalleryOpen(!galleryOpen)}
          >
            <Camera size={16} aria-hidden />
            {storeText(" Avatarele atelierului")} <ChevronDown size={14} aria-hidden />
          </button>
          <button
            type="button"
            disabled={busy !== null}
            className="customer-account-control"
            onClick={() => fileInput.current?.click()}
          >
            <ImagePlus size={16} aria-hidden />
            {storeText(" Încarcă fotografie")}
          </button>
          <input
            ref={fileInput}
            hidden
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label={storeText("Fotografie de profil")}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void saveAvatar(file);
            }}
          />
          {profile.avatar && (
            <button
              type="button"
              disabled={busy !== null}
              className="customer-profile-text-button"
              onClick={() => void saveAvatar(null)}
            >
              {storeText("Elimină imaginea")}
            </button>
          )}
        </div>
        {galleryOpen && (
          <ul
            id={galleryId}
            className="customer-avatar-gallery"
            aria-label={storeText("Avatarele atelierului")}
          >
            {Object.entries(customerAvatars).map(([id, label]) => {
              if (!isCustomerAvatarPreset(id)) return null;
              return (
                <li key={id}>
                  <button
                    type="button"
                    title={storeText(label)}
                    aria-label={storeText(label)}
                    aria-pressed={preset === id}
                    disabled={busy !== null}
                    onClick={() => void saveAvatar(id)}
                  >
                    <img
                      loading="lazy"
                      decoding="async"
                      src={customerAvatarPresetUrl(id)}
                      alt=""
                      width={72}
                      height={72}
                    />
                    {preset === id && <Check size={16} aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p>{storeText("Fotografia ta rămâne privată. JPG, PNG sau WebP, până la 10 MB.")}</p>
        {busy === "avatar" && <p role="status">{storeText("Se salvează imaginea…")}</p>}
        {feedback?.area === "avatar" && (
          <p role={feedback.error ? "alert" : "status"}>{storeText(feedback.text)}</p>
        )}
      </section>

      <form
        className="customer-profile-identity customer-profile-form"
        onSubmit={(event) => void saveDetails(event)}
      >
        <h2>{storeText("Datele tale")}</h2>
        <fieldset disabled={busy !== null}>
          <div className="customer-profile-fields">
            <label>
              {storeText("Nume afișat")}
              <input
                name="displayName"
                defaultValue={profile.displayName}
                autoComplete="nickname"
                minLength={2}
                maxLength={60}
              />
            </label>
            <label>
              {storeText("Număr de telefon")}
              <input
                name="phone"
                type="tel"
                defaultValue={profile.phone}
                autoComplete="tel"
                maxLength={32}
                placeholder={storeText("07… sau +40…")}
              />
            </label>
            <label className="customer-profile-fields__wide">
              {storeText("E-mail")}
              <input type="email" value={email} readOnly autoComplete="email" />
            </label>
            <CustomerBirthDateField
              birthday={profile.birthday}
              className="customer-profile-fields__wide"
            />
          </div>
        </fieldset>
        <fieldset
          className="customer-profile-address"
          disabled={busy !== null}
          key={addressVersion}
        >
          <legend>
            <MapPin size={16} aria-hidden />
            {storeText(" Adresă de livrare")}
          </legend>
          <div className="customer-profile-fields">
            <label className="customer-profile-fields__wide">
              {storeText("Stradă și număr")}
              <input
                name="address"
                defaultValue={savedAddress?.line1}
                autoComplete="shipping street-address"
                maxLength={300}
                placeholder={storeText("Stradă, număr, bloc, apartament")}
              />
            </label>
            <label>
              {storeText("Localitate")}
              <input
                name="city"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                autoComplete="shipping address-level2"
                maxLength={120}
              />
            </label>
            <label>
              {storeText("Județ")}
              <input
                name="county"
                value={county}
                onChange={(event) => setCounty(event.target.value)}
                autoComplete="shipping address-level1"
                maxLength={120}
              />
            </label>
            {inBucharest && (
              <label>
                {storeText("Sector")}
                <select name="sector" defaultValue={savedAddress?.sector || ""}>
                  <option value="">{storeText("Alege sectorul")}</option>
                  {[1, 2, 3, 4, 5, 6].map((sector) => (
                    <option key={sector} value={sector}>
                      {storeText("Sector ")}
                      {sector}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {storeText("Cod poștal")}
              <input
                name="postalCode"
                defaultValue={savedAddress?.postalCode}
                autoComplete="shipping postal-code"
                inputMode="numeric"
                pattern="[0-9]{0,6}"
                maxLength={6}
              />
            </label>
          </div>
        </fieldset>
        {profile.addressDraft && (
          <p>
            {storeText(
              "Adresa incompletă a fost salvată în profil. O poți completa mai târziu pentru a o folosi la livrare.",
            )}
          </p>
        )}
        <div className="customer-profile-actions">
          <button type="submit" className="magic-button" disabled={busy !== null}>
            {busy === "details" ? storeText("Se salvează…") : storeText("Salvează profilul")}
          </button>
          {savedAddress && (
            <button
              type="submit"
              value="remove-address"
              formNoValidate
              className="customer-profile-text-button"
              disabled={busy !== null}
            >
              <Trash2 size={15} aria-hidden />
              {storeText(" Elimină adresa")}
            </button>
          )}
        </div>
        {feedback?.area === "details" && (
          <p role={feedback.error ? "alert" : "status"}>{storeText(feedback.text)}</p>
        )}
      </form>
    </>
  );
}
