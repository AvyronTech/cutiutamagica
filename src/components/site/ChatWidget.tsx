import { storeText, storeHref } from "@/i18n/storefront";
import { storefrontRequest } from "@/lib/storefront-request";
import { DEFAULT_CHAT_SIDE, publishChatPlacement } from "@/lib/floating-widgets";
import { currentVisualEffectsTier, type VisualEffectsTier } from "@/lib/visual-performance";
import { useLocation } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { LoaderCircle, MessageCircle, MessageCircleMore, Send, X } from "lucide-react";

type PublicChatConfig = {
  enabled: boolean;
  availability: "online" | "offline" | "auto";
  position: "left" | "right";
  accentColor: string;
  welcomeTitle: string;
  welcomeMessage: string;
  offlineMessage: string;
  responseTimeLabel: string;
  requireConsent: boolean;
  collectName: boolean;
  collectEmail: boolean;
  quickReplies: string[];
  aiEnabled: boolean;
};

type ChatMessage = {
  id: string;
  senderType: "visitor" | "admin" | "system" | "assistant";
  body: string;
  createdAt: string;
  readAt: string | null;
};

type ChatSession = { conversationId: string; accessToken: string };

const SESSION_KEY = "cutiuta:chat-session:v1";
const VISITOR_KEY = "cutiuta:chat-visitor:v1";

function loadSession(): ChatSession | null {
  try {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      /* Old storage may be blocked. */
    }
    const parsed = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? "null") as ChatSession | null;
    return parsed?.conversationId && parsed.accessToken ? parsed : null;
  } catch {
    return null;
  }
}

function visitorKey(): string {
  try {
    const current = localStorage.getItem(VISITOR_KEY);
    if (current) return current;
    const value = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
    localStorage.setItem(VISITOR_KEY, value);
    return value;
  } catch {
    return crypto.randomUUID();
  }
}

async function responseData<T>(response: Response): Promise<T> {
  const payload = (await response.json()) as { data?: T; error?: { message?: string } };
  if (!response.ok || !payload.data)
    throw new Error(payload.error?.message ?? "Cererea nu a reușit.");
  return payload.data;
}

function restoreChatFocus(trigger: HTMLButtonElement | null) {
  const target =
    document.body.dataset.storeWidgets === "visible"
      ? trigger
      : document.getElementById("continut-principal");
  target?.focus({ preventScroll: true });
}

export function ChatWidget() {
  const pathname = useLocation().pathname;
  const [config, setConfig] = useState<PublicChatConfig | null>(null);
  const [open, setOpen] = useState(false);
  const side = DEFAULT_CHAT_SIDE;
  const [session, setSession] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [effects, setEffects] = useState<VisualEffectsTier>("minimal");
  const listRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const bubbleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    storefrontRequest("/api/v1/chat/config", { signal: controller.signal })
      .then((response) => responseData<PublicChatConfig>(response))
      .then((data) => {
        if (!active) return;
        setConfig(data);
        setSession(loadSession());
      })
      .catch(() => {
        if (active) setConfig(null);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (!open || !session) return;
    let active = true;
    let inFlight = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    const load = async () => {
      if (!active || inFlight || document.hidden) return;
      inFlight = true;
      try {
        const response = await storefrontRequest(
          `/api/v1/chat/conversations/${session.conversationId}/messages`,
          {
            headers: { authorization: `Bearer ${session.accessToken}` },
            signal: controller.signal,
          },
        );
        if (response.status === 401) {
          try {
            sessionStorage.removeItem(SESSION_KEY);
          } catch {
            /* Storage may be unavailable. */
          }
          if (active) {
            setSession(null);
            setMessages([]);
            setError(
              "Conversația anterioară a expirat. Trimite un mesaj pentru a începe una nouă.",
            );
          }
          return;
        }
        const data = await responseData<ChatMessage[]>(response);
        if (active) setMessages(data);
      } catch {
        // Keep the last successful transcript visible during transient network errors.
      } finally {
        inFlight = false;
        if (active && !document.hidden) timer = setTimeout(load, 3000);
      }
    };
    void load();
    const visibility = () => {
      clearTimeout(timer);
      if (!document.hidden) void load();
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [open, session]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "auto" });
  }, [messages, open]);

  useEffect(() => {
    publishChatPlacement({ side, open: Boolean(config?.enabled && open) });
  }, [side, open, config?.enabled]);
  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener("cutiuta:cart-open", close);
    return () => {
      window.removeEventListener("cutiuta:cart-open", close);
      publishChatPlacement({ side: DEFAULT_CHAT_SIDE, open: false });
    };
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    setEffects(currentVisualEffectsTier());
    const viewport = window.visualViewport;
    let frame = 0;
    const update = () => {
      frame = 0;
      widgetRef.current?.style.setProperty(
        "--chat-visible-height",
        `${viewport?.height ?? window.innerHeight}px`,
      );
      widgetRef.current?.style.setProperty("--chat-visible-top", `${viewport?.offsetTop ?? 0}px`);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        requestAnimationFrame(() => restoreChatFocus(bubbleRef.current));
      }
    };
    update();
    panelRef.current?.focus({ preventScroll: true });
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("keydown", onKey);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!config?.enabled) return null;
  const activeConfig = config;

  async function createSession(): Promise<ChatSession> {
    const response = await storefrontRequest("/api/v1/chat/conversations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        consent,
        sourcePath: `${location.pathname}${location.search}`,
        visitorKey: visitorKey(),
        context: { referrer: document.referrer || undefined },
      }),
    });
    const created = await responseData<ChatSession>(response);
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(created));
    } catch {
      /* A tab can still chat without storage. */
    }
    setSession(created);
    return created;
  }

  async function ensureSession(): Promise<ChatSession> {
    return session ?? createSession();
  }

  async function sendMessage(body: string) {
    const clean = body.trim();
    if (!clean || sending) return;
    if (activeConfig.requireConsent && !consent && !session) {
      setError("Bifează acordul pentru a trimite mesajul.");
      return;
    }
    setSending(true);
    setError("");
    const optimistic: ChatMessage = {
      id: crypto.randomUUID(),
      senderType: "visitor",
      body: clean,
      createdAt: new Date().toISOString(),
      readAt: null,
    };
    try {
      const activeSession = await ensureSession();
      setMessages((current) => [...current, optimistic]);
      setMessage("");
      const postMessage = (currentSession: ChatSession) =>
        storefrontRequest(`/api/v1/chat/conversations/${currentSession.conversationId}/messages`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${currentSession.accessToken}`,
          },
          body: JSON.stringify({ messageId: optimistic.id, body: clean }),
        });
      const response = await postMessage(activeSession);
      if (response.status === 401) {
        try {
          sessionStorage.removeItem(SESSION_KEY);
        } catch {
          /* Storage may be unavailable. */
        }
        setSession(null);
        setMessages([]);
        throw new Error(
          "Conversația anterioară a expirat. Confirmă acordul și trimite mesajul din nou.",
        );
      }
      await responseData<{ accepted: boolean }>(response);
    } catch (caught) {
      setMessages((current) => current.filter((item) => item.id !== optimistic.id));
      setMessage(clean);
      setError(caught instanceof Error ? caught.message : "Mesajul nu a putut fi trimis.");
    } finally {
      setSending(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void sendMessage(message);
  }

  const operatorOnline = activeConfig.availability !== "offline";
  const collapseChat = () => {
    setOpen(false);
    requestAnimationFrame(() => restoreChatFocus(bubbleRef.current));
  };

  return (
    <div
      ref={widgetRef}
      className="chat-widget"
      data-side={side}
      data-open={open}
      data-effects={effects}
      data-home={pathname === "/"}
      style={{ "--chat-accent": activeConfig.accentColor } as React.CSSProperties}
    >
      {open && (
        <>
          <button
            type="button"
            className="chat-backdrop"
            aria-label={storeText("Restrânge fereastra de chat")}
            onClick={collapseChat}
          />
          <section
            ref={panelRef}
            id="cutiuta-chat-panel"
            tabIndex={-1}
            className="chat-panel flex flex-col rounded-2xl border border-white/50 bg-[#fffaf1] shadow-2xl"
            role="region"
            aria-label={storeText("Chat Cutiuța Magică")}
          >
            <header className="relative overflow-hidden bg-[#35251d] px-4 py-3.5 text-white">
              <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(circle_at_80%_15%,#eabf70,transparent_38%)]" />
              <div className="relative flex items-center gap-3">
                <div className="chat-panel__avatar grid h-10 w-10 shrink-0 place-items-center rounded-md border border-amber-200/35 bg-amber-100/10">
                  <MessageCircleMore size={18} className="text-amber-200" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-display text-lg font-semibold">
                    {storeText(activeConfig.welcomeTitle)}
                  </h2>
                </div>
                <button
                  className="rounded-md p-2 text-white/70 hover:bg-white/10 hover:text-white"
                  onClick={collapseChat}
                  aria-label={storeText("Restrânge chatul la bulă")}
                  title={storeText("Restrânge chatul")}
                >
                  <X size={18} />
                </button>
              </div>
              <p
                className="chat-panel__subtitle relative mt-2 flex items-center justify-center gap-1.5 text-amber-50/75"
                data-ai={activeConfig.aiEnabled || undefined}
              >
                <span
                  aria-hidden
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${operatorOnline ? "bg-emerald-400" : "bg-amber-400"}`}
                />
                {storeText(
                  activeConfig.aiEnabled
                    ? "Asistent virtual · răspuns în câteva clipe"
                    : operatorOnline
                      ? activeConfig.responseTimeLabel
                      : "Mesajele rămân salvate",
                )}
              </p>
            </header>

            <div
              ref={listRef}
              className="chat-transcript flex-1 space-y-3 overflow-y-auto px-3 py-4"
              role="log"
              aria-relevant="additions text"
              aria-live="polite"
            >
              <div className="max-w-[88%] rounded-lg rounded-tl-sm border border-amber-900/10 bg-white px-3 py-2.5 text-sm leading-relaxed text-[#4b382d] shadow-sm">
                {storeText(
                  activeConfig.aiEnabled
                    ? activeConfig.welcomeMessage
                    : operatorOnline
                      ? activeConfig.welcomeMessage
                      : activeConfig.offlineMessage,
                )}
              </div>
              {messages.length === 0 && activeConfig.quickReplies.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {activeConfig.quickReplies.map((reply) => (
                    <button
                      key={reply}
                      onClick={() => void sendMessage(reply)}
                      className="rounded-full border border-[#a8733d]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#654527] transition hover:border-[#a8733d] hover:bg-amber-50"
                    >
                      {storeText(reply)}
                    </button>
                  ))}
                </div>
              )}
              {messages.map((item) => {
                const mine = item.senderType === "visitor";
                return (
                  <div key={item.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[85%] rounded-lg px-3 py-2 text-sm leading-relaxed shadow-sm ${mine ? "rounded-br-sm bg-[var(--chat-accent)] text-white" : "rounded-bl-sm border border-amber-900/10 bg-white text-[#4b382d]"}`}
                    >
                      {item.senderType === "assistant" && (
                        <span className="mb-1 block text-[10px] font-semibold text-[#8b5a2b]">
                          {storeText("Asistent virtual")}
                        </span>
                      )}
                      <span className="chat-message-body">{item.body}</span>
                      <span
                        className={`mt-1 block text-[9px] ${mine ? "text-white/65" : "text-[#8b735f]"}`}
                      >
                        {storeText(
                          new Intl.DateTimeFormat("ro-RO", {
                            hour: "2-digit",
                            minute: "2-digit",
                          }).format(new Date(item.createdAt)),
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {!session && (activeConfig.collectName || activeConfig.collectEmail) && (
              <div className="grid grid-cols-2 gap-2 border-t border-[#6d4a2b]/10 bg-white/60 px-3 pt-3">
                {activeConfig.collectName && (
                  <input
                    aria-label={storeText("Prenume")}
                    autoComplete="given-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={100}
                    placeholder={storeText("Prenume")}
                    className="min-w-0 rounded-md border border-[#8d6b4e]/25 bg-white px-2.5 py-2 text-xs outline-none focus:border-[var(--chat-accent)]"
                  />
                )}
                {activeConfig.collectEmail && (
                  <input
                    aria-label={storeText("E-mail")}
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    maxLength={254}
                    type="email"
                    placeholder={storeText("E-mail")}
                    className="min-w-0 rounded-md border border-[#8d6b4e]/25 bg-white px-2.5 py-2 text-xs outline-none focus:border-[var(--chat-accent)]"
                  />
                )}
              </div>
            )}
            {activeConfig.requireConsent && !session && (
              <label className="flex items-start gap-2 bg-white/60 px-3 pt-2 text-[10px] leading-snug text-[#705946]">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  {storeText("Sunt de acord cu prelucrarea mesajului conform")}{" "}
                  <a href={storeHref("/politica-de-confidentialitate")} className="underline">
                    {storeText("politicii de confidențialitate")}
                  </a>
                  .
                </span>
              </label>
            )}
            {error && (
              <p className="bg-white/60 px-3 pt-2 text-xs text-red-700" role="alert">
                {storeText(error)}
              </p>
            )}
            <form
              onSubmit={submit}
              className="flex items-end gap-2 border-t border-[#6d4a2b]/10 bg-white/75 p-3"
            >
              <textarea
                aria-label={storeText("Mesajul tău")}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    submit(event);
                  }
                }}
                rows={1}
                maxLength={2000}
                placeholder={storeText("Scrie un mesaj...")}
                className="max-h-24 min-h-11 flex-1 resize-none rounded-lg border border-[#8d6b4e]/25 bg-white px-3 py-2.5 text-sm text-[#3c2b22] outline-none focus:border-[var(--chat-accent)]"
              />
              <button
                disabled={sending || !message.trim()}
                className="grid h-11 w-11 place-items-center rounded-lg bg-[var(--chat-accent)] text-white transition hover:brightness-110 disabled:opacity-45"
                aria-label={storeText("Trimite mesajul")}
              >
                {sending ? <LoaderCircle size={17} className="animate-spin" /> : <Send size={17} />}
              </button>
            </form>
          </section>
        </>
      )}

      <button
        ref={bubbleRef}
        type="button"
        hidden={open}
        aria-controls="cutiuta-chat-panel"
        className="chat-bubble store-widget-trigger relative grid h-12 w-12 touch-manipulation place-items-center rounded-full border border-white/60 bg-[#3a281f] text-amber-100 shadow-[0_12px_35px_rgba(52,35,26,0.35)] transition-[transform,box-shadow] hover:shadow-[0_15px_38px_rgba(52,35,26,0.45)]"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-label={storeText("Deschide chatul")}
        title={storeText("Deschide chatul")}
      >
        <span
          className="absolute inset-[-4px] -z-10 rounded-full border border-amber-500/20"
          aria-hidden
        />
        <MessageCircle size={19} />
        {!open && (
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#fffaf1] bg-emerald-500" />
        )}
      </button>
    </div>
  );
}
