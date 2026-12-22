import { useState, useRef, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Copy, Gift, Images, Star } from "lucide-react";
import { isEnglishStore, storeText } from "@/i18n/storefront";
import { useShop } from "@/store/shop";
import { reviewApi } from "@/lib/reviews";
import { storefrontRequest } from "@/lib/storefront-request";
import { saveReviewWithPhoto, type SavedReview } from "@/lib/review-submission";
import { trackGrowthEvent } from "@/lib/growth-events";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ProductImage } from "./ProductImage";
import { toast } from "sonner";
import type { Product } from "@/data/products";

type Extras = {
  collections: { id: string; name: string; models: { id: string; slug: string; name: string }[] }[];
  submissions: {
    id: string;
    collectionId: string;
    collectionName: string;
    status: string;
    moderationNote: string | null;
    createdAt: string;
  }[];
  reviews: { slug: string; status: string }[];
  awarded: string[];
  referral: {
    code: {
      code: string;
      expiresAt: string;
      remaining: number;
      friendRewardBani: number;
      stars: number;
    } | null;
    canGenerate: boolean;
  };
};
const endpoint = "/api/v1/customer/rewards/collections";
function useExtras(accountId: string) {
  return useQuery({
    queryKey: ["customer", accountId, "reward-extras"],
    queryFn: () => reviewApi<Extras>(endpoint),
    staleTime: 15000,
  });
}

export function CustomerRewardExtras({
  accountId,
  enabled,
}: {
  accountId: string;
  enabled: boolean;
}) {
  const en = isEnglishStore(),
    t = (ro: string, english: string) => (en ? english : ro);
  const query = useExtras(accountId),
    client = useQueryClient();
  const [collectionId, setCollectionId] = useState(""),
    [busy, setBusy] = useState(false),
    [referralBusy, setReferralBusy] = useState(false),
    [feedback, setFeedback] = useState(""),
    [photoCount, setPhotoCount] = useState(0);
  const refresh = () =>
    client.invalidateQueries({ queryKey: ["customer", accountId, "reward-extras"] });
  const data = query.data;
  if (!data)
    return (
      <p role="status">
        {query.isError
          ? t(
              "Beneficiile suplimentare nu pot fi încărcate.",
              "Additional benefits could not be loaded.",
            )
          : t("Se încarcă beneficiile…", "Loading benefits…")}
      </p>
    );
  const code = data.referral.code;
  const selected = data.collections.find((c) => c.id === collectionId);
  const collectionLabel = (name: string) =>
    name === "Toate cutiuțele muzicale" ? t(name, "All music boxes") : storeText(name);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setFeedback("");
    try {
      const input = new FormData(form);
      const res = await storefrontRequest(endpoint, {
        method: "POST",
        credentials: "same-origin",
        body: input,
      });
      const body = (await res.json()) as { error?: { message?: string } };
      if (!res.ok)
        throw Error(
          storeText(body.error?.message) ??
            t("Nu am putut salva fotografiile.", "Could not save your photos."),
        );
      form.reset();
      setPhotoCount(0);
      setCollectionId("");
      await refresh();
      setFeedback(
        t(
          "Colecția a fost trimisă. Vom verifica fotografiile înainte de acordarea stelelor.",
          "Your collection has been submitted. We will review the photos before awarding stars.",
        ),
      );
    } catch (e) {
      setFeedback(e instanceof Error ? storeText(e.message) : t("Încearcă din nou.", "Try again."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="account-reward-extras">
      <article className="account-reward-panel">
        <div className="account-reward-heading">
          <Gift size={20} />
          <div>
            <h3>{t("Prieten recomandat", "Refer a friend")}</h3>
            <p>
              {code
                ? t(
                    `Prietenul primește ${code.friendRewardBani / 100} lei reducere, iar tu ${code.stars} ✦ după livrarea eligibilă.`,
                    `Your friend gets RON ${code.friendRewardBani / 100} off, and you earn ${code.stars} ✦ after eligible delivery.`,
                  )
                : t(
                    "Codul de recomandare se activează după o comandă livrată eligibilă.",
                    "Your referral code becomes available after an eligible delivered order.",
                  )}
            </p>
          </div>
        </div>
        {code ? (
          <div className="account-referral-code">
            <code>{code.code}</code>
            <button
              type="button"
              className="magic-button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(code.code);
                  toast.success(t("Cod copiat.", "Code copied."));
                } catch {
                  toast.error(t("Copiază codul afișat.", "Copy the displayed code."));
                }
              }}
            >
              <Copy size={15} />
              {t("Copiază codul", "Copy code")}
            </button>
            <small>
              {t("Utilizări rămase", "Uses remaining")} {code.remaining} ·{" "}
              {new Date(code.expiresAt).toLocaleDateString(en ? "en-GB" : "ro-RO")}
            </small>
          </div>
        ) : (
          data.referral.canGenerate && (
            <button
              type="button"
              className="magic-button"
              disabled={referralBusy || !enabled}
              onClick={async () => {
                setReferralBusy(true);
                try {
                  await reviewApi("/api/v1/customer/rewards/referral", {
                    method: "POST",
                    body: "{}",
                  });
                  await refresh();
                } catch (e) {
                  toast.error(
                    e instanceof Error
                      ? storeText(e.message)
                      : t("Încearcă din nou.", "Try again."),
                  );
                } finally {
                  setReferralBusy(false);
                }
              }}
            >
              {t("Generează codul unic", "Generate your unique code")}
            </button>
          )
        )}
      </article>
      <article className="account-reward-panel">
        <div className="account-reward-heading">
          <Images size={20} />
          <div>
            <h3>
              {t("Colecție completată", "Complete a collection")} <span>+15 ✦</span>
            </h3>
            <p>
              {t(
                "Alege colecția, încarcă fotografii și trimite-le pentru verificare.",
                "Choose a collection and upload photos for review.",
              )}
            </p>
          </div>
        </div>
        <form className="customer-magic-form" onSubmit={submit}>
          <label>
            {t("Colecția", "Collection")}
            <select
              name="collectionId"
              value={collectionId}
              required
              onChange={(e) => setCollectionId(e.target.value)}
            >
              <option value="">{t("Alege colecția", "Choose a collection")}</option>
              {data.collections.map((c) => (
                <option
                  key={c.id}
                  value={c.id}
                  disabled={
                    data.awarded.includes(c.id) ||
                    data.submissions.some((s) => s.collectionId === c.id && s.status !== "rejected")
                  }
                >
                  {collectionLabel(c.name)} ({c.models.length})
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <p className="account-collection-models">
              {selected.models.map((m) => storeText(m.name)).join(" · ")}
            </p>
          )}
          <label>
            {t("Fotografiile colecției", "Collection photos")}
            <span className="account-photo-picker">
              <input
                type="file"
                name="photos"
                multiple
                accept="image/jpeg,image/png"
                required
                onChange={(event) => setPhotoCount(event.currentTarget.files?.length ?? 0)}
              />
              <span aria-hidden="true">
                <Images size={18} />{" "}
                {photoCount
                  ? `${photoCount} ${t("fotografii selectate", "photos selected")}`
                  : t("Alege fotografii", "Choose photos")}
              </span>
            </span>
            <small>
              {t(
                "1–3 fotografii JPEG sau PNG, maximum 5 MB fiecare (12 MB în total).",
                "1–3 JPEG or PNG photos, up to 5 MB each (12 MB total).",
              )}
            </small>
            <small>
              {t(
                "Fotografiile sunt private. Încarcă doar imagini cu cutiuțele, fără fețe sau documente personale.",
                "Photos are private. Upload only images of the music boxes, without faces or personal documents.",
              )}
            </small>
          </label>
          <label>
            {t("Detalii suplimentare (opțional)", "Additional details (optional)")}
            <textarea name="note" rows={2} maxLength={800} />
          </label>
          <button className="magic-button" disabled={busy || !enabled || !selected}>
            {busy
              ? t("Se trimite…", "Submitting…")
              : t("Trimite spre verificare", "Submit for review")}
          </button>
        </form>
        {feedback && <p role="status">{feedback}</p>}
        {data.submissions.map((s) => (
          <div key={s.id} className="account-collection-status">
            <strong>{collectionLabel(s.collectionName)}</strong>
            <span>
              {s.status === "approved"
                ? t("Aprobată", "Approved")
                : s.status === "rejected"
                  ? t("Respinsă", "Rejected")
                  : t("În verificare", "Under review")}
            </span>
            {s.moderationNote && <small>{s.moderationNote}</small>}
          </div>
        ))}
      </article>
    </div>
  );
}

export function AccountReviewCarousel({ accountId }: { accountId: string }) {
  const en = isEnglishStore(),
    t = (ro: string, english: string) => (en ? english : ro);
  const { products } = useShop(),
    query = useExtras(accountId),
    client = useQueryClient(),
    rail = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<Product | null>(null),
    [rating, setRating] = useState(0),
    [saving, setSaving] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState<SavedReview | null>(null),
    [reviewPhoto, setReviewPhoto] = useState(false);
  const models = products.filter(
    (p) => p.availability !== "coming_soon" && p.offerListed !== false,
  );
  const reviewStatus = (id: string) => query.data?.reviews.find((r) => r.slug === id)?.status;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || (!rating && !saved)) return;
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      const photo = form.get("photo");
      await saveReviewWithPhoto({
        draft: {
          productSlug: selected.id,
          rating,
          body: form.get("body"),
          language: en ? "en" : "ro",
          consent: form.get("consent") === "on",
        },
        photo: photo instanceof File ? photo : undefined,
        saved,
        onSaved: setSaved,
      });
      trackGrowthEvent("review_submitted", {
        productSlug: selected.id,
        quantity: 1,
        properties: { rating, mode: "account", scope: "product" },
      });
      await client.invalidateQueries({ queryKey: ["customer", accountId, "reward-extras"] });
      await client.invalidateQueries({ queryKey: ["customer", accountId, "magic-center"] });
      setSelected(null);
      setSaved(null);
      setRating(0);
      toast.success(
        t(
          "Recenzia a fost trimisă. Stelele se acordă după aprobare.",
          "Review submitted. Stars are awarded after approval.",
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? storeText(e.message) : t("Încearcă din nou.", "Try again."));
    } finally {
      setSaving(false);
    }
  }
  if (!models.length) return null;
  return (
    <section
      className="account-review-carousel"
      aria-label={t("Scrie o recenzie", "Write a review")}
    >
      <div className="account-review-heading">
        <div>
          <p className="catalog-eyebrow">Magic Stars</p>
          <h2>{t("Povestea ta contează", "Your story matters")}</h2>
          <p>
            {t(
              "Alege cutiuța și lasă o recenzie. Stelele apar după aprobare.",
              "Choose a music box and leave a review. Stars appear after approval.",
            )}
          </p>
        </div>
        <div className="account-carousel-arrows">
          <button
            type="button"
            aria-label={t("Anterior", "Previous")}
            onClick={() => rail.current?.scrollBy({ left: -220, behavior: "auto" })}
          >
            <ArrowLeft />
          </button>
          <button
            type="button"
            aria-label={t("Următor", "Next")}
            onClick={() => rail.current?.scrollBy({ left: 220, behavior: "auto" })}
          >
            <ArrowRight />
          </button>
        </div>
      </div>
      <div ref={rail} className="account-review-rail">
        {models.map((p) => {
          const s = reviewStatus(p.id);
          return (
            <button
              key={p.id}
              type="button"
              className="account-review-product"
              disabled={!query.data || Boolean(s)}
              onClick={() => {
                setSelected(p);
                setReviewPhoto(false);
                setRating(0);
                setSaved(null);
                setError("");
              }}
            >
              <ProductImage src={p.image} alt={p.name} width={280} height={280} sizes="150px" />
              <strong>{storeText(p.shortName ?? p.name)}</strong>
              <span>
                {s === "approved"
                  ? t("Recenzie aprobată", "Review approved")
                  : s === "pending"
                    ? t("În verificare", "Under review")
                    : s === "rejected"
                      ? t("Recenzie verificată", "Review reviewed")
                      : t("Scrie o recenzie", "Write a review")}
              </span>
            </button>
          );
        })}
      </div>
      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open && !saving) {
            if (saved)
              void client.invalidateQueries({ queryKey: ["customer", accountId, "reward-extras"] });
            setSelected(null);
            setSaved(null);
            setRating(0);
            setError("");
          }
        }}
      >
        <DialogContent className="account-review-dialog">
          <DialogTitle>{t("Recenzia ta", "Your review")}</DialogTitle>
          <DialogDescription className="account-review-description">
            {storeText(selected?.name ?? "")}
          </DialogDescription>
          <form className="customer-magic-form" onSubmit={submit}>
            <div role="group" aria-label={t("Evaluare", "Rating")} className="account-review-stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  aria-label={`${n} ${t("stele", "stars")}`}
                  aria-pressed={n === rating}
                  disabled={Boolean(saved)}
                  onClick={() => setRating(n)}
                >
                  <Star fill={n <= rating ? "currentColor" : "none"} />
                </button>
              ))}
            </div>
            <label>
              {t("Povestește experiența ta", "Tell us about your experience")}
              <textarea
                name="body"
                required={!saved}
                minLength={10}
                maxLength={1200}
                rows={4}
                readOnly={Boolean(saved)}
              />
            </label>
            <label>
              {t("Fotografie (opțional)", "Photo (optional)")}
              <span className="account-photo-picker">
                <input
                  type="file"
                  name="photo"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => setReviewPhoto(Boolean(event.currentTarget.files?.length))}
                />
                <span aria-hidden="true">
                  <Images size={18} />{" "}
                  {reviewPhoto
                    ? t("Fotografie selectată", "Photo selected")
                    : t("Alege fotografia", "Choose photo")}
                </span>
              </span>
            </label>
            <label className="account-inline-check">
              <input type="checkbox" name="consent" required={!saved} />
              {t(
                "Sunt de acord cu publicarea recenziei după moderare.",
                "I agree to publication after moderation.",
              )}
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="magic-button" disabled={saving || (!rating && !saved)}>
              {saving
                ? t("Se trimite…", "Submitting…")
                : saved
                  ? t("Reîncearcă fotografia", "Retry photo")
                  : t("Trimite recenzia", "Submit review")}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
