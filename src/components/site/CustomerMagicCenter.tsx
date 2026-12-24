import { isEnglishStore, storeText } from "@/i18n/storefront";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell, BellOff, Cake, CalendarDays, Gift, Sparkles, Star, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import type { CustomerAccountSection } from "@/lib/customer-account";
import { isCurrentCustomer } from "@/lib/customer-session";
import { formatCustomerBirthday, type CustomerBirthday } from "@/lib/customer-profile";
import { CustomerBirthDateField } from "./CustomerBirthDateField";
import { CustomerRewardExtras } from "./CustomerRewardExtras";
import { useShop } from "@/store/shop";
import { reviewApi } from "@/lib/reviews";

type Dashboard = {
  program: { enabled: boolean; redemptionThreshold: number; rewardBani: number };
  account: { availableStars: number; lifetimeStars: number; redeemedStars: number };
  activities: Array<{
    code: string;
    name: string;
    description: string;
    stars: number;
    periodLimit: number;
    enabled: boolean;
  }>;
  rewardEmailEnabled: boolean;
  ledger: Array<{
    id: string;
    delta: number;
    reason: string;
    source_type: string;
    activity_code?: string | null;
    note: string | null;
  }>;
  rewards: Array<{
    id: string;
    code: string;
    value_bani: number;
    status: string;
    expires_at: string;
  }>;
  profile: { preferences: Record<string, unknown>; completed: boolean } | null;
  calendar: Array<{
    id: string;
    occasion: string;
    personName: string;
    eventMonth: number;
    eventDay: number;
    reminderDays: number[];
    emailEnabled: boolean;
    productSlug?: string | null;
    productName?: string | null;
    greetingCard?: boolean;
    automatic?: boolean;
  }>;
};

const occasions: Record<string, string> = {
  birthday_partner: "Ziua iubitei / iubitului",
  relationship_anniversary: "Aniversarea relației",
  child_day: "Ziua copilului",
  christmas: "Crăciun",
  secret_santa: "Secret Santa",
  birthday: "Zi de naștere",
  other: "Alt moment",
};

const reasonLabels: Record<string, string> = {
  order_delivered: "Comandă livrată",
  photo_review_approved: "Recenzie cu fotografie aprobată",
  referral_completed: "Recomandare confirmată",
  gift_profile_completed: "Profil de cadouri completat",
  collection_completed: "Colecție completată",
  reward_redeemed: "Beneficiu activat",
  admin_adjustment: "Ajustare verificată",
};

export function CustomerMagicCenter({
  accountId,
  section = "beneficii",
  birthday,
  onBirthdaySave,
}: {
  accountId: string;
  section?: CustomerAccountSection;
  birthday?: CustomerBirthday | null;
  onBirthdaySave: (accountId: string, birthday: CustomerBirthday | null) => void;
}) {
  const active = section === "beneficii" || section === "calendar" || section === "profil";
  const client = useQueryClient();
  const { products } = useShop();
  const [profileOpen, setProfileOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [calendarSaving, setCalendarSaving] = useState(false);
  const [birthdaySaving, setBirthdaySaving] = useState(false);
  const [calendarActionPending, setCalendarActionPending] = useState(false);
  const [emailSaving, setEmailSaving] = useState(false);
  const query = useQuery({
    queryKey: ["customer", accountId, "magic-center"],
    queryFn: () => reviewApi<Dashboard>("/api/v1/customer/rewards"),
    staleTime: 20_000,
    enabled: active,
  });
  const refresh = () =>
    client.invalidateQueries({ queryKey: ["customer", accountId, "magic-center"] });
  const redeem = useMutation({
    mutationFn: () =>
      reviewApi<{ code: string; valueBani: number }>("/api/v1/customer/rewards/redeem", {
        method: "POST",
        body: "{}",
      }),
    onSuccess: async (result) => {
      if (!isCurrentCustomer(client, accountId)) return;
      await refresh();
      toast.success(
        isEnglishStore()
          ? `Code ${result.code} is ready in your account.`
          : `Codul ${result.code} este pregătit în cont.`,
      );
    },
    onError: (error) => toast.error(error.message),
  });

  if (!active && !query.data) return null;
  if (query.isLoading)
    return (
      <section className="customer-magic-center customer-account-status">
        {storeText("Se încarcă secțiunea…")}
      </section>
    );
  if (!query.data || query.isError)
    return (
      <section
        className="customer-magic-center customer-account-status"
        role="alert"
        hidden={!active}
      >
        <p>{storeText("Magic Stars și Calendarul cadourilor nu pot fi încărcate acum.")}</p>
        <button
          className="magic-button"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          {query.isFetching ? storeText("Se reîncearcă…") : storeText("Reîncearcă")}
        </button>
      </section>
    );
  const data = query.data;
  const remaining = Math.max(0, data.program.redemptionThreshold - data.account.availableStars);
  const birthdayActivity = data.activities.find(
    (activity) => activity.code === "birthday_bonus" && activity.enabled,
  );
  const usableRewards = data.rewards.filter(
    (reward) => reward.status === "active" && Date.parse(reward.expires_at) > Date.now(),
  );

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileSaving(true);
    try {
      const form = new FormData(event.currentTarget);
      const split = (name: string) =>
        String(form.get(name) ?? "")
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean);
      await reviewApi("/api/v1/customer/gift-profile", {
        method: "PUT",
        body: JSON.stringify({
          recipients: split("recipients"),
          occasions: split("occasions"),
          themes: split("themes"),
        }),
      });
      await refresh();
      setProfileOpen(false);
      toast.success(storeText("Profilul de cadouri a fost salvat."));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? storeText(error.message)
          : storeText("Profilul nu a putut fi salvat."),
      );
    } finally {
      setProfileSaving(false);
    }
  }

  async function addEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCalendarSaving(true);
    try {
      const target = event.currentTarget;
      const form = new FormData(target);
      const date = String(form.get("date"));
      const parsed = new Date(`${date}T12:00:00`);
      if (!date || Number.isNaN(parsed.getTime())) return;
      await reviewApi("/api/v1/customer/gift-calendar", {
        method: "POST",
        body: JSON.stringify({
          occasion: form.get("occasion"),
          personName: form.get("personName"),
          eventMonth: parsed.getMonth() + 1,
          eventDay: parsed.getDate(),
          reminderDays: [7, 3],
          emailEnabled: form.get("emailEnabled") === "on",
          productSlug: String(form.get("productSlug") || "") || null,
          greetingCard: form.get("greetingCard") === "on",
        }),
      });
      target.reset();
      await refresh();
      setCalendarOpen(false);
      toast.success(storeText("Momentul a fost adăugat în calendar."));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? storeText(error.message)
          : storeText("Momentul nu a putut fi salvat."),
      );
    } finally {
      setCalendarSaving(false);
    }
  }

  async function saveBirthday(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const birthDate = String(new FormData(event.currentTarget).get("birthDate") ?? "");
    if (birthDate === formatCustomerBirthday(birthday)) return;
    setBirthdaySaving(true);
    try {
      const saved = await reviewApi<{ birthday: CustomerBirthday | null }>(
        "/api/v1/customer/rewards/birthday",
        {
          method: "PUT",
          body: JSON.stringify({ birthDate: birthDate || null }),
        },
      );
      if (!isCurrentCustomer(client, accountId)) return;
      onBirthdaySave(accountId, saved.birthday);
      await refresh();
      toast.success(storeText("Ziua ta magică a fost salvată."));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? storeText(error.message)
          : storeText("Data nu a putut fi salvată."),
      );
    } finally {
      setBirthdaySaving(false);
    }
  }

  return (
    <section
      id="beneficii"
      className="customer-magic-center"
      hidden={!active}
      data-account-view={section}
      aria-label={
        section === "calendar"
          ? storeText("Calendarul cadourilor")
          : section === "profil"
            ? storeText("Preferințe pentru cadouri")
            : undefined
      }
      aria-labelledby={section === "beneficii" ? "magic-center-title" : undefined}
    >
      <div className="customer-magic-center__hero" hidden={section !== "beneficii"}>
        <div className="customer-magic-center__orb" aria-hidden>
          <Star />
        </div>
        <div>
          <p className="catalog-eyebrow">
            {data.program.enabled
              ? "Magic Rewards"
              : storeText("Magic Rewards · momentan indisponibil")}
          </p>
          <h2 id="magic-center-title">{data.account.availableStars} Magic Stars ✦</h2>
          <p>
            {remaining
              ? isEnglishStore()
                ? `${remaining} more ${remaining === 1 ? "star" : "stars"} to unlock the ${data.program.rewardBani / 100} lei reward.`
                : `Încă ${remaining} ${remaining === 1 ? "stea" : "stele"} până la beneficiul de ${(data.program.rewardBani / 100).toLocaleString("ro-RO")} lei.`
              : isEnglishStore()
                ? `You can now activate the ${data.program.rewardBani / 100} lei reward.`
                : `Poți activa acum beneficiul de ${(data.program.rewardBani / 100).toLocaleString("ro-RO")} lei.`}
          </p>
        </div>
        <button
          className="magic-button"
          disabled={remaining > 0 || redeem.isPending || !data.program.enabled}
          onClick={() => redeem.mutate()}
        >
          <Gift size={16} />
          {storeText(" Activează beneficiul")}
        </button>
      </div>

      {section === "beneficii" && (
        <CustomerRewardExtras accountId={accountId} enabled={data.program.enabled} />
      )}
      {usableRewards.length > 0 && (
        <div className="customer-reward-codes" hidden={section !== "beneficii"}>
          {usableRewards.map((reward) => (
            <article key={reward.id}>
              <strong>
                {(reward.value_bani / 100).toLocaleString(isEnglishStore() ? "en-GB" : "ro-RO")}
                {storeText(" lei pentru următoarea comandă")}
              </strong>
              <code>{reward.code}</code>
              <small>
                {storeText("Valabil până la")}{" "}
                {new Intl.DateTimeFormat(isEnglishStore() ? "en-GB" : "ro-RO", {
                  dateStyle: "medium",
                }).format(new Date(reward.expires_at))}
              </small>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(reward.code);
                    toast.success(storeText("Codul a fost copiat."));
                  } catch {
                    toast.error(storeText("Copiază codul afișat pentru a-l folosi la comandă."));
                  }
                }}
              >
                {storeText("Copiază codul")}
              </button>
            </article>
          ))}
        </div>
      )}

      <details className="customer-star-history" hidden={section !== "beneficii"}>
        <summary>{storeText("Ultimele activități Magic Stars")}</summary>
        {data.ledger.slice(0, 5).map((item) => (
          <div key={item.id}>
            <span>
              {storeText(
                item.source_type === "reward_activity"
                  ? (item.note ?? "Activitate Magic Rewards")
                  : (reasonLabels[item.reason] ?? item.note ?? "Magic Stars"),
              )}
            </span>
            <strong>
              {item.delta > 0 ? "+" : ""}
              {item.delta} ✦
            </strong>
          </div>
        ))}
        {!data.ledger.length && (
          <p>{storeText("Prima stea apare după un moment eligibil confirmat.")}</p>
        )}
      </details>

      <div className="customer-magic-center__grid">
        <article id="calendar" hidden={section !== "calendar"}>
          <div className="customer-magic-center__heading">
            <div>
              <p className="catalog-eyebrow">{storeText("Calendarul cadourilor")}</p>
              <h2>{storeText("Momentele care merită păstrate")}</h2>
            </div>
            <button
              type="button"
              aria-expanded={calendarOpen}
              aria-controls="customer-calendar-form"
              onClick={() => setCalendarOpen((value) => !value)}
            >
              <CalendarDays size={16} /> {calendarOpen ? storeText("Închide") : storeText("Adaugă")}
            </button>
          </div>
          {calendarOpen && (
            <form
              id="customer-calendar-form"
              className="customer-magic-form"
              onSubmit={(event) => void addEvent(event)}
            >
              <label className="customer-field">
                {storeText("Pentru cine")}
                <input
                  name="personName"
                  aria-label={storeText("Persoana căreia îi dăruiești")}
                  required
                  maxLength={80}
                  placeholder="Maria"
                />
              </label>
              <select name="occasion" aria-label={storeText("Ocazia")} defaultValue="birthday">
                {Object.entries(occasions).map(([value, label]) => (
                  <option value={value} key={value}>
                    {storeText(label)}
                  </option>
                ))}
              </select>
              <label className="customer-field">
                {storeText("Data momentului")}
                <input name="date" type="date" aria-label={storeText("Data momentului")} required />
              </label>
              <small>{storeText("Moment anual: păstrăm ziua și luna, fără an.")}</small>
              <label className="customer-field">
                {isEnglishStore() ? "Planned music box" : "Cutiuța programată"}
                <select name="productSlug" defaultValue="">
                  <option value="">{isEnglishStore() ? "Choose later" : "Alege mai târziu"}</option>
                  {products
                    .filter((p) => p.availability !== "coming_soon" && p.offerListed !== false)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {storeText(p.shortName ?? p.name)}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                <input name="greetingCard" type="checkbox" />
                {isEnglishStore()
                  ? " Add a greeting card to the plan"
                  : " Include o felicitare în plan"}
              </label>
              <label>
                <input name="emailEnabled" type="checkbox" defaultChecked />
                {storeText(" E-mail cu 7 și 3 zile înainte")}
              </label>
              <button className="magic-button" disabled={calendarSaving}>
                {storeText(calendarSaving ? "Se salvează…" : "Salvează momentul")}
              </button>
            </form>
          )}
          <div className="customer-calendar-list">
            {data.calendar.length ? (
              data.calendar.map((event) => (
                <div key={event.id}>
                  <span>
                    <strong>
                      {event.automatic ? storeText(event.personName) : event.personName}
                    </strong>
                    <small>
                      {storeText(occasions[event.occasion])} ·{" "}
                      {String(event.eventDay).padStart(2, "0")}/
                      {String(event.eventMonth).padStart(2, "0")}
                      {event.productName ? ` · ${storeText(event.productName)}` : ""}
                      {event.greetingCard
                        ? ` · ${isEnglishStore() ? "Greeting card" : "Felicitare"}`
                        : ""}
                      {event.automatic
                        ? storeText(" · din profilul tău")
                        : event.emailEnabled
                          ? isEnglishStore()
                            ? ` · reminder ${event.reminderDays.join(" and ")} days beforehand`
                            : ` · memento cu ${event.reminderDays.join(" și ")} zile înainte`
                          : storeText(" · mementouri oprite")}
                    </small>
                  </span>
                  {event.automatic ? (
                    <Link to="/cont" hash="profil" className="customer-account-control">
                      {storeText("Editează în profil")}
                    </Link>
                  ) : (
                    <span className="customer-calendar-actions">
                      <button
                        type="button"
                        aria-label={
                          event.emailEnabled
                            ? `${storeText("Oprește mementourile pentru")} ${event.personName}`
                            : `${storeText("Activează mementourile pentru")} ${event.personName}`
                        }
                        disabled={calendarActionPending}
                        onClick={async () => {
                          setCalendarActionPending(true);
                          try {
                            await reviewApi(`/api/v1/customer/gift-calendar/${event.id}`, {
                              method: "PATCH",
                              body: JSON.stringify({ emailEnabled: !event.emailEnabled }),
                            });
                            await refresh();
                            toast.success(
                              event.emailEnabled
                                ? storeText("Mementourile au fost oprite.")
                                : storeText("Mementourile au fost activate."),
                            );
                          } catch (error) {
                            toast.error(
                              error instanceof Error
                                ? storeText(error.message)
                                : storeText("Preferința nu a putut fi salvată."),
                            );
                          } finally {
                            setCalendarActionPending(false);
                          }
                        }}
                      >
                        {event.emailEnabled ? <Bell size={15} /> : <BellOff size={15} />}
                      </button>
                      <button
                        type="button"
                        aria-label={`${storeText("Șterge momentul pentru")} ${event.personName}`}
                        disabled={calendarActionPending}
                        onClick={async () => {
                          setCalendarActionPending(true);
                          try {
                            await reviewApi(`/api/v1/customer/gift-calendar/${event.id}`, {
                              method: "DELETE",
                            });
                            await refresh();
                            toast.success(storeText("Momentul a fost șters."));
                          } catch (error) {
                            toast.error(
                              error instanceof Error
                                ? storeText(error.message)
                                : storeText("Momentul nu a putut fi șters."),
                            );
                          } finally {
                            setCalendarActionPending(false);
                          }
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </span>
                  )}
                </div>
              ))
            ) : (
              <p>{storeText("Adaugă primul moment și îți amintim discret, la timp.")}</p>
            )}
          </div>
        </article>

        <article hidden={section !== "profil"}>
          <div className="customer-magic-center__heading">
            <div>
              <p className="catalog-eyebrow">{storeText("Profil de cadouri")}</p>
              <h2>{storeText("Preferințele tale")}</h2>
            </div>
            <button
              type="button"
              aria-expanded={profileOpen}
              aria-controls="customer-gift-profile-form"
              onClick={() => setProfileOpen((value) => !value)}
            >
              <Sparkles size={16} />{" "}
              {profileOpen
                ? storeText("Închide")
                : data.profile?.completed
                  ? storeText("Actualizează")
                  : storeText("Completează")}
            </button>
          </div>
          {profileOpen && (
            <form
              id="customer-gift-profile-form"
              className="customer-magic-form"
              onSubmit={(event) => void saveProfile(event)}
            >
              <label className="customer-field">
                {storeText("Pentru cine dăruiești")}
                <input
                  name="recipients"
                  aria-label={storeText("Pentru cine dăruiești")}
                  placeholder={storeText("Pentru cine: iubită, mamă, colegă")}
                  defaultValue={
                    Array.isArray(data.profile?.preferences.recipients)
                      ? data.profile?.preferences.recipients.join(", ")
                      : ""
                  }
                />
              </label>
              <label className="customer-field">
                {storeText("Ocazii preferate")}
                <input
                  name="occasions"
                  aria-label={storeText("Ocazii preferate")}
                  placeholder={storeText("Ocazii: aniversare, Crăciun")}
                  defaultValue={
                    Array.isArray(data.profile?.preferences.occasions)
                      ? data.profile.preferences.occasions.join(", ")
                      : ""
                  }
                />
              </label>
              <label className="customer-field">
                {storeText("Teme preferate")}
                <input
                  name="themes"
                  aria-label={storeText("Teme preferate")}
                  placeholder={storeText("Teme preferate: fantasy, pisici")}
                  defaultValue={
                    Array.isArray(data.profile?.preferences.themes)
                      ? data.profile.preferences.themes.join(", ")
                      : ""
                  }
                />
              </label>
              <small>{storeText("Separă opțiunile prin virgulă.")}</small>
              <button className="magic-button" disabled={profileSaving}>
                {storeText(profileSaving ? "Se salvează…" : "Salvează profilul")}
              </button>
            </form>
          )}
          {birthday !== undefined && (
            <form className="customer-birthday" onSubmit={(event) => void saveBirthday(event)}>
              <span>
                <Cake size={15} aria-hidden />
                <span>
                  <strong>{storeText("Ziua ta magică")}</strong>
                  <small>
                    {birthdayActivity
                      ? `+${birthdayActivity.stars} ✦ ${storeText("o dată pe an")}`
                      : storeText("Apare automat în Calendarul cadourilor.")}
                  </small>
                </span>
              </span>
              <CustomerBirthDateField birthday={birthday} />
              <button disabled={birthdaySaving} type="submit">
                {birthdaySaving ? storeText("Se salvează…") : storeText("Salvează")}
              </button>
            </form>
          )}

          <label className="mt-4 flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={data.rewardEmailEnabled}
              disabled={emailSaving}
              onChange={async (event) => {
                setEmailSaving(true);
                const enabled = event.currentTarget.checked;
                try {
                  await reviewApi("/api/v1/customer/rewards/email-preference", {
                    method: "PUT",
                    body: JSON.stringify({ enabled }),
                  });
                  await refresh();
                  toast.success(
                    enabled
                      ? storeText("Noutățile despre stelele tale sunt active.")
                      : storeText("Noutățile despre stele au fost oprite."),
                  );
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? storeText(error.message)
                      : storeText("Preferința nu a putut fi salvată."),
                  );
                } finally {
                  setEmailSaving(false);
                }
              }}
            />
            <span>
              {storeText(
                "Primește un singur e-mail despre stelele câștigate într-o zi. Poți opri oricând mesajele.",
              )}
            </span>
          </label>
        </article>
      </div>
      <div className="customer-reward-activities" hidden={section !== "beneficii"}>
        <div>
          <p className="catalog-eyebrow">{storeText("Activități disponibile")}</p>
          <h3>{storeText("Fiecare gest are o valoare clară.")}</h3>
        </div>
        <div>
          {data.activities
            .filter((activity) => activity.enabled)
            .map((activity) => (
              <span key={activity.code}>
                <strong>+{activity.stars} ✦</strong>
                <span>{storeText(activity.name)}</span>
                {activity.code === "social_share" && activity.periodLimit > 0 ? (
                  <small>
                    max. {activity.periodLimit}
                    {storeText("/zi")}
                  </small>
                ) : null}
              </span>
            ))}
        </div>
      </div>
    </section>
  );
}
