import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { reviewApi, type Reviewer } from "@/lib/reviews";
import { isEnglishStore } from "@/i18n/storefront";
import type { Preference, PreferenceAction } from "@/lib/newsletter";
import { isCurrentCustomer } from "@/lib/customer-session";

const endpoint = "/api/v1/reviewer/newsletter";
const soft =
  "min-h-11 rounded-xl border border-[#dcb87c]/40 px-4 py-2 text-sm text-[#ffe4b9] hover:bg-white/10 disabled:opacity-50";
export function NewsletterPreference({
  account,
  profile = false,
}: {
  account: Reviewer;
  profile?: boolean;
}) {
  const en = isEnglishStore();
  const t = (ro: string, english: string) => (en ? english : ro);
  const client = useQueryClient();
  const key = ["customer", "newsletter", account.id];
  const [message, setMessage] = useState("");
  const preference = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => reviewApi<Preference>(endpoint, { signal }),
    retry: false,
    refetchOnWindowFocus: "always",
    gcTime: 0,
  });
  const data = preference.data;
  const update = useMutation({
    mutationFn: async (action: PreferenceAction) => {
      await client.cancelQueries({ queryKey: key });
      return reviewApi<Preference>(endpoint, {
        method: "POST",
        body: JSON.stringify({ accountId: account.id, revision: data?.revision, action }),
      });
    },
    onSuccess: (result, action) => {
      if (result.accountId !== account.id || !isCurrentCustomer(client, account.id)) return;
      client.setQueryData(key, result);
      const messages = {
        subscribe: t(
          "Abonare confirmată. Poți schimba oricând alegerea din „Profil și acces”.",
          "You’re subscribed. You can change your preference in your profile.",
        ),
        unsubscribe: t(
          "Abonarea a fost oprită. Vei primi în continuare mesajele despre comenzi.",
          "You’re unsubscribed. You’ll still receive order updates.",
        ),
        later: t(
          "Vom reveni cu invitația după 30 de zile. Te poți abona și din profil.",
          "We’ll ask again after 30 days. You can also subscribe from your profile.",
        ),
        decline: t(
          "Am salvat alegerea. Nu îți vom mai afișa invitația.",
          "Preference saved. We won’t show this invitation again.",
        ),
      };
      const expected =
        action === "subscribe"
          ? result.status === "active"
          : action === "unsubscribe"
            ? result.status === "unsubscribed"
            : action === "decline"
              ? result.revision === "declined"
              : result.status === "none" && !result.prompt && result.revision !== "declined";
      setMessage(
        expected
          ? messages[action]
          : t(
              "Preferința s-a schimbat între timp. Verifică starea din profil.",
              "Your preference has changed. Check your profile.",
            ),
      );
    },
  });
  if (preference.isError || (data && data.accountId !== account.id))
    return profile ? (
      <p role="alert">
        {t("Nu am putut verifica abonarea.", "Could not verify subscription.")}{" "}
        <button type="button" className={soft} onClick={() => void preference.refetch()}>
          {t("Reîncearcă", "Retry")}
        </button>
      </p>
    ) : null;
  if (!data) return null;
  const blocked = data.status === "bounced" || data.status === "complained";
  const active = data.status === "active";
  const pending = data.status === "pending";
  const show = profile || data.prompt;
  if (!show && !message) return null;
  const submit = (action: PreferenceAction) => {
    setMessage("");
    update.mutate(action);
  };
  return (
    <aside
      aria-label="Newsletter"
      className="mx-auto my-5 max-w-[1080px] rounded-2xl border border-[#dcb87c]/40 bg-[#261c16] p-4 text-left text-[#fae8cd] shadow-sm sm:p-5"
    >
      {show && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1 basis-72">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-[#ecc38a]">
              <Mail size={16} aria-hidden />
              Newsletter · Cutiuța Magică
            </div>
            <h2 className="mt-2 text-xl font-semibold leading-tight text-[#fff3dd]">
              {blocked
                ? t("Abonare indisponibilă", "Subscription unavailable")
                : active
                  ? t("Ești abonat la newsletter", "You’re subscribed")
                  : pending
                    ? t("Confirmi cererea de abonare?", "Confirm your subscription?")
                    : !data.prompt
                      ? t("Newsletterul este oprit", "Newsletter is off")
                      : t(
                          "Vrei să afli când apare o melodie nouă?",
                          "Would you like to hear when we add a new tune?",
                        )}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#eadbc5]">
              {blocked ? (
                t(
                  "Nu putem trimite newsletterul la această adresă. Ne poți contacta dacă ai nevoie de ajutor.",
                  "We can’t send newsletters to this address. Contact us for help.",
                )
              ) : (
                <>
                  {active
                    ? t("Primești noutăți și oferte la ", "News and offers go to ")
                    : t(
                        "Îți putem trimite prin e-mail noutăți despre cutiuțe, idei de cadouri și oferte la ",
                        "We can email you new arrivals, gift ideas and offers at ",
                      )}
                  <strong className="[overflow-wrap:anywhere]">{account.email}</strong>.{" "}
                  {t(
                    "Te poți dezabona oricând din profil.",
                    "Unsubscribe anytime from your profile.",
                  )}
                </>
              )}
            </p>
            <a
              href="/politica-de-confidentialitate"
              className="mt-2 inline-block text-xs text-[#ecc38a] underline underline-offset-4"
            >
              {t("Cum folosim adresa ta", "Privacy policy (RO)")}
            </a>
          </div>
          {!blocked && (
            <div className="flex flex-wrap items-center gap-2 sm:max-w-sm">
              {!active && (
                <button
                  type="button"
                  disabled={update.isPending}
                  className="min-h-11 rounded-xl bg-[#f2d5a5] px-4 py-2 text-sm font-semibold text-[#302013] hover:bg-[#fae6c6] disabled:opacity-50"
                  onClick={() => submit("subscribe")}
                >
                  {pending
                    ? t("Confirm abonarea", "Confirm subscription")
                    : t("Da, mă abonez", "Yes, subscribe me")}
                </button>
              )}
              {data.prompt && (
                <>
                  <button
                    type="button"
                    disabled={update.isPending}
                    className={soft}
                    onClick={() => submit("later")}
                  >
                    {t("Mai târziu", "Later")}
                  </button>
                  <button
                    type="button"
                    disabled={update.isPending}
                    className={soft}
                    onClick={() => submit("decline")}
                  >
                    {t("Nu doresc", "No thanks")}
                  </button>
                </>
              )}
              {(active || pending) && (
                <button
                  type="button"
                  disabled={update.isPending}
                  className={soft}
                  onClick={() => submit("unsubscribe")}
                >
                  {pending
                    ? t("Retrag cererea", "Cancel request")
                    : t("Dezabonează-mă", "Unsubscribe")}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      <p role="status" className="text-sm leading-6 text-[#fae8cd] empty:hidden">
        {update.isPending ? t("Salvăm alegerea…", "Saving…") : message}
      </p>
      {update.isError && (
        <p role="alert" className="mt-2 text-sm text-rose-200">
          {t(
            "Nu am putut confirma alegerea. Verifică starea din profil înainte să reîncerci.",
            "We couldn’t confirm your choice. Check your profile before retrying.",
          )}
        </p>
      )}
    </aside>
  );
}

export default function RedirectNewsletter() {
  const account = useQuery({
    queryKey: ["reviewer"],
    queryFn: () => reviewApi<Reviewer | null>("/api/v1/reviewer"),
    retry: false,
  });
  return account.data ? (
    <div className="px-4">
      <NewsletterPreference account={account.data} key={account.data.id} />
    </div>
  ) : null;
}
