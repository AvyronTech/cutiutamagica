import { trackGrowthEvent } from "@/lib/growth-events";
import { useEffect, useRef, useState } from "react";
export function VoteNotification({
  candidateId,
  title,
  en,
}: {
  candidateId: string;
  title: string;
  en: boolean;
}) {
  const t = (ro: string, english: string) => (en ? english : ro);
  const [open, setOpen] = useState(false),
    [email, setEmail] = useState(""),
    [status, setStatus] = useState<"idle" | "busy" | "saved" | "error" | "cancelled">("idle");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  async function subscribe() {
    setStatus("busy");
    try {
      const r = await fetch("/api/v1/magic-vote/notification", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ candidateId, email, locale: en ? "en" : "ro", website: "" }),
      });
      if (!r.ok) throw Error();
      setEmail("");
      setOpen(false);
      setStatus("saved");
      trackGrowthEvent("vote_notification_signup", { once: `vote-notification:${candidateId}` });
    } catch {
      setStatus("error");
    }
  }
  async function cancel() {
    setStatus("busy");
    try {
      const r = await fetch("/api/v1/magic-vote/notification", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ candidateId }),
      });
      if (!r.ok) throw Error();
      setOpen(false);
      setEmail("");
      setStatus("cancelled");
    } catch {
      setStatus("error");
    }
  }
  return (
    <div
      className="magic-vote__notification"
      aria-label={t("Notificare disponibilitate", "Availability notification")}
    >
      {status !== "saved" && !open && (
        <button
          type="button"
          className="magic-vote__notify-toggle"
          aria-expanded={false}
          onClick={() => {
            setOpen(true);
            setStatus("idle");
          }}
        >
          {t("Anunță-mă când apare", "Notify me when available")}
        </button>
      )}
      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void subscribe();
          }}
          className="magic-vote__notify-form"
        >
          <label htmlFor={`vote-email-${candidateId}`}>
            {t("Adresa de e-mail", "Email address")}
          </label>
          <input
            id={`vote-email-${candidateId}`}
            ref={input}
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <small>
            {t("O singură notificare pentru acest model.", "One notification for this model only.")}
          </small>
          <button type="submit" disabled={status === "busy"}>
            {t("Activează notificarea", "Activate notification")}
          </button>
          <button
            type="button"
            className="magic-vote__notify-toggle"
            onClick={() => {
              setOpen(false);
              setEmail("");
              setStatus("idle");
            }}
            disabled={status === "busy"}
          >
            {t("Închide", "Close")}
          </button>
        </form>
      )}
      {status === "saved" && (
        <p role="status">
          {t(`Înscriere confirmată pentru ${title}.`, `Notification registered for ${title}.`)}
        </p>
      )}
      {status === "cancelled" && (
        <p role="status">
          {t("Cererea de notificare a fost retrasă.", "Notification request withdrawn.")}
        </p>
      )}
      {status === "error" && (
        <p role="alert">
          {t(
            "Notificarea nu a putut fi salvată. Încearcă mai târziu.",
            "Unable to save the notification. Try again later.",
          )}
        </p>
      )}
      {(open || status === "saved") && (
        <button
          type="button"
          className="magic-vote__notify-toggle"
          disabled={status === "busy"}
          onClick={() => void cancel()}
        >
          {t("Renunță la notificare", "Withdraw notification")}
        </button>
      )}
    </div>
  );
}
