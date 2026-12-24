import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { reviewApi, type Reviewer } from "@/lib/reviews";
import { storeText } from "@/i18n/storefront";
import type { JournalLang } from "../types";

type Comment = { id: string; author: string; body: string; createdAt: string };

export function JournalComments({
  articleId,
  articlePath,
  lang,
}: {
  articleId: string;
  articlePath: string;
  lang: JournalLang;
}) {
  const ro = lang === "ro";
  const section = useRef<HTMLElement>(null);
  const draft = useRef<{ id: string; body: string } | null>(null);
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean }>();
  const path = `/api/v1/journal/${encodeURIComponent(articleId)}/comments`;
  useEffect(() => {
    const node = section.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setActive(true);
        observer.disconnect();
      },
      { rootMargin: "280px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const account = useQuery({
    queryKey: ["reviewer"],
    queryFn: () => reviewApi<Reviewer | null>("/api/v1/reviewer"),
    enabled: active,
    staleTime: 30_000,
    retry: false,
  });
  const comments = useInfiniteQuery({
    queryKey: ["journal-comments", articleId],
    queryFn: ({ pageParam, signal }) =>
      reviewApi<{ comments: Comment[]; more: boolean }>(`${path}?offset=${pageParam}`, { signal }),
    initialPageParam: 0,
    getNextPageParam: (last, _pages, offset) =>
      last.more ? offset + last.comments.length : undefined,
    enabled: active,
    retry: false,
    staleTime: 20_000,
  });
  const displayed = new Map(
    comments.data?.pages.flatMap((page) => page.comments.map((item) => [item.id, item] as const)),
  );
  const date = new Intl.DateTimeFormat(ro ? "ro-RO" : "en-GB", {
    dateStyle: "medium",
    timeZone: "Europe/Bucharest",
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const body = String(new FormData(form).get("comment") ?? "").trim();
    if (!body) {
      setFeedback({
        error: true,
        text: ro
          ? "Scrie un comentariu înainte de a-l trimite."
          : "Write a comment before submitting.",
      });
      return;
    }
    if (draft.current?.body !== body) draft.current = { id: crypto.randomUUID(), body };
    setBusy(true);
    setFeedback(undefined);
    try {
      await reviewApi(path, { method: "POST", body: JSON.stringify(draft.current) });
      draft.current = null;
      form.reset();
      setFeedback({
        error: false,
        text: ro
          ? "Comentariul a fost trimis spre moderare."
          : "Your comment was submitted for moderation.",
      });
    } catch (error) {
      setFeedback({
        error: true,
        text:
          error instanceof Error
            ? storeText(error.message)
            : ro
              ? "Comentariul nu a putut fi trimis."
              : "Your comment could not be submitted.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      ref={section}
      id="comentarii"
      className="journal-comments"
      aria-labelledby="journal-comments-title"
    >
      <h2 id="journal-comments-title">
        <MessageCircle aria-hidden size={19} />
        {ro ? "Comentarii" : "Comments"}
      </h2>
      {account.data ? (
        <form onSubmit={(event) => void submit(event)}>
          <label htmlFor="journal-comment">{ro ? "Lasă un comentariu" : "Leave a comment"}</label>
          <textarea
            id="journal-comment"
            name="comment"
            required
            maxLength={1000}
            rows={2}
            disabled={busy}
            aria-describedby="journal-comment-note"
          />
          <small id="journal-comment-note">
            {ro
              ? "După aprobare, comentariul apare cu numele din profil."
              : "Approved comments appear with your profile name."}
          </small>
          <button type="submit" disabled={busy}>
            {busy
              ? ro
                ? "Se trimite…"
                : "Submitting…"
              : ro
                ? "Trimite comentariul"
                : "Submit comment"}
          </button>
          {feedback && <p role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
        </form>
      ) : active && account.isPending ? (
        <p role="status">{ro ? "Se verifică sesiunea…" : "Checking your session…"}</p>
      ) : (
        <Link to="/auth" search={{ role: "client", redirect: `${articlePath}#comentarii` }}>
          {ro ? "Conectează-te pentru a comenta" : "Sign in to comment"}
        </Link>
      )}
      {displayed.size > 0 && (
        <ul className="journal-comments__list">
          {[...displayed.values()].map((item) => (
            <li key={item.id}>
              <span>
                <strong>{item.author || (ro ? "Cititor al Jurnalului" : "Journal reader")}</strong>
                <time dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time>
              </span>
              <p>{item.body}</p>
            </li>
          ))}
        </ul>
      )}
      {comments.hasNextPage && (
        <button
          type="button"
          disabled={comments.isFetchingNextPage}
          onClick={() => void comments.fetchNextPage()}
        >
          {ro ? "Mai multe comentarii" : "More comments"}
        </button>
      )}
      {comments.isError && (
        <button type="button" onClick={() => void comments.refetch()}>
          {ro ? "Reîncarcă comentariile" : "Reload comments"}
        </button>
      )}
    </section>
  );
}
