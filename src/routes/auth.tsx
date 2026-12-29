import { isCustomerAccountPath } from "@/lib/store-languages";
import { BrandMark } from "@/components/site/BrandMark";
import googleSignInMark from "@/assets/auth/google-sign-in-g.png?no-inline";
import { StorefrontHomeLink } from "@/components/site/StorefrontHomeLink";
import { PreviousPageLink } from "@/components/site/PreviousPageLink";
import { seoHead } from "@/lib/seo-head";
import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState, type FormEvent, type PointerEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Mail,
  Gift,
  CalendarDays,
  UserRound,
  UserRoundPlus,
} from "lucide-react";
import { z } from "zod";
import { loginAdminAccount } from "@/lib/admin-auth.functions";
import { reviewApi, type CustomerAuthProviders, type Reviewer } from "@/lib/reviews";
import { authDestination, isAdminDestination } from "@/lib/customer-account";

const authSearchSchema = z.object({
  redirect: z.string().optional(),
  role: z.enum(["client", "admin"]).optional(),
  facebook: z.enum(["neconfigurat", "eroare", "asociere"]).optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: authSearchSchema,
  component: AuthPage,
  head: () =>
    seoHead({
      title: "Intră în cont | Cutiuța Magică",
      description:
        "Intră în contul Cutiuța Magică sau creează unul pentru a consulta comenzile, a salva preferințele și a urmări beneficiile Magic Rewards.",
      path: "/auth",
      image: "/partajare/auth.jpg",
      imageAlt: "Bun venit în atelierul Cutiuța Magică",
      robots: "noindex, nofollow",
    }),
});

function readableError(error: unknown): string {
  if (error instanceof Error && error.message && error.message !== "Failed to fetch")
    return error.message;
  return "Autentificarea nu a reușit. Verifică e-mailul și parola.";
}

const fieldClass =
  "mt-2 min-h-12 w-full rounded-lg border border-white/15 bg-black/25 px-3.5 text-base text-white outline-none transition placeholder:text-white/30 focus:border-[#e8c88d]/65 focus:ring-2 focus:ring-[#e8c88d]/15";

function AuthPage() {
  const search = useSearch({ from: "/auth" });
  const customerMode =
    search.role === "client" || (search.role !== "admin" && !isAdminDestination(search.redirect));
  if (customerMode) return <CustomerAuth redirect={search.redirect} facebook={search.facebook} />;
  return <AdminAuth redirect={search.redirect} />;
}

function AdminAuth({ redirect }: { redirect?: string }) {
  const login = useServerFn(loginAdminAccount);
  const reducedMotion = useReducedMotion();
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  function tiltCard(event: PointerEvent<HTMLElement>) {
    if (reducedMotion || event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    setTilt({
      x: ((event.clientY - rect.top) / rect.height - 0.5) * -3.5,
      y: ((event.clientX - rect.left) / rect.width - 0.5) * 4.5,
    });
  }

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const result = await login({
        data: { email: String(form.get("email")), password: String(form.get("password")) },
      });
      window.location.assign(
        authDestination(!redirect || redirect === "/admin" ? result.homePath : redirect, "admin"),
      );
    } catch (cause) {
      setError(readableError(cause));
      setBusy(false);
    }
  }

  return (
    <main className="admin-login relative min-h-[100svh] overflow-hidden bg-[#17100c] text-[#fff9ed]">
      <motion.img
        src="/scenes/music-box-world.webp"
        alt=""
        aria-hidden="true"
        initial={reducedMotion ? false : { scale: 1.04, opacity: 0 }}
        animate={{ scale: 1, opacity: 0.92 }}
        transition={{ duration: 1.2, ease: "easeOut" }}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="admin-login__shade absolute inset-0" />
      <motion.div
        aria-hidden="true"
        animate={reducedMotion ? undefined : { y: [0, -12, 0], opacity: [0.35, 0.6, 0.35] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        className="absolute right-[8%] top-[12%] h-48 w-48 rounded-full bg-[#e8c88d]/10 blur-3xl"
      />

      <div className="relative mx-auto flex min-h-[100svh] w-full max-w-6xl items-center px-4 py-8 sm:px-6 md:px-8 md:py-12">
        <div className="grid w-full gap-8 lg:grid-cols-[minmax(0,1fr)_440px] lg:items-center lg:gap-14">
          <motion.section
            initial={reducedMotion ? false : { opacity: 0, x: -22 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.65 }}
            className="max-w-xl"
          >
            <Link
              to="/"
              className="inline-flex min-h-11 items-center gap-2 text-xs font-medium text-[#e8c88d] transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8c88d]"
            >
              <ArrowLeft size={14} /> Înapoi la magazin
            </Link>
            <div className="mt-5 flex w-fit items-center gap-2 rounded-full border border-[#e8c88d]/30 bg-black/20 px-3 py-1.5 text-[11px] uppercase tracking-[.12em] text-[#f3d9a8] backdrop-blur md:mt-8">
              <Sparkles className="h-3.5 w-3.5" /> Atelierul din culise
            </div>
            <h1 className="mt-5 max-w-lg font-display text-4xl leading-[1.02] sm:text-5xl md:text-6xl">
              Magia din vitrină începe aici.
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-6 text-[#f7ead3]/72 md:text-base">
              Acces securizat la produsele, comenzile și operațiunile magazinului Cutiuța Magică.
            </p>
            <div className="mt-7 hidden gap-3 sm:grid sm:grid-cols-3 lg:grid">
              {[
                [ShieldCheck, "Acces verificat"],
                [LockKeyhole, "Sesiuni protejate"],
                [KeyRound, "E-mail și parolă"],
              ].map(([Icon, label]) => (
                <div
                  key={String(label)}
                  className="rounded-lg border border-white/10 bg-black/15 p-3 text-xs text-[#f7ead3]/75 backdrop-blur"
                >
                  <Icon className="mb-2 h-4 w-4 text-[#e8c88d]" />
                  {String(label)}
                </div>
              ))}
            </div>
          </motion.section>

          <motion.section
            onPointerMove={tiltCard}
            onPointerLeave={() => setTilt({ x: 0, y: 0 })}
            animate={{ rotateX: tilt.x, rotateY: tilt.y }}
            transition={{ type: "spring", stiffness: 180, damping: 22 }}
            style={{ transformPerspective: 1000, transformStyle: "preserve-3d" }}
            className="rounded-2xl border border-white/15 bg-[#20150f]/85 p-5 shadow-2xl backdrop-blur-2xl sm:p-7 md:p-8"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#e8c88d]/30 bg-[#e8c88d]/10">
              <ShieldCheck className="h-5 w-5 text-[#e8c88d]" />
            </div>
            <h2 className="mt-4 font-display text-3xl">Intră în administrare</h2>
            <p className="mt-2 text-sm leading-6 text-[#f7ead3]/65">
              Folosește adresa de e-mail și parola contului administrativ.
            </p>

            <form method="post" onSubmit={submitLogin} className="mt-6 space-y-4">
              <label className="block text-xs font-medium text-[#f7ead3]/80">
                Adresă de e-mail
                <input
                  type="email"
                  name="email"
                  autoComplete="username"
                  inputMode="email"
                  required
                  maxLength={254}
                  className={fieldClass}
                  placeholder="nume@domeniu.ro"
                />
              </label>
              <label className="block text-xs font-medium text-[#f7ead3]/80">
                Parolă
                <span className="relative mt-2 block">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    required
                    maxLength={128}
                    className={`${fieldClass} mt-0 pr-12`}
                    placeholder="Parola contului"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-[#f7ead3]/55 hover:text-white"
                    aria-label={showPassword ? "Ascunde parola" : "Arată parola"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </span>
              </label>
              <SubmitButton busy={busy} />
            </form>

            {error ? (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-300/25 bg-red-950/35 px-3.5 py-3 text-xs leading-5 text-red-100"
              >
                {error}
              </div>
            ) : null}
          </motion.section>
        </div>
      </div>
    </main>
  );
}

function afterCustomerLogin(destination: string) {
  try {
    if (!isCustomerAccountPath(new URL(destination, location.origin).pathname))
      sessionStorage.setItem("cm:newsletter-invite", "1");
  } catch {
    /* The account page works even without storage. */
  }
  window.location.assign(destination);
}
function CustomerAuth({
  redirect,
  facebook,
}: {
  redirect?: string;
  facebook?: "neconfigurat" | "eroare" | "asociere";
}) {
  const providers = useQuery({
    queryKey: ["reviewer-auth-providers"],
    queryFn: () => reviewApi<CustomerAuthProviders>("/api/v1/reviewer/providers"),
    retry: false,
  });
  const [mode, setMode] = useState<"password" | "email" | "forgot" | "register">("password");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [email, setEmail] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [link, setLink] = useState<{ challengeId: string; token: string }>();
  const [confirmLinkEmail, setConfirmLinkEmail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    facebook === "asociere"
      ? "Conectează-te mai întâi cu parola sau prin e-mail, apoi asociază Facebook din setările contului."
      : facebook
        ? "Conectarea cu Facebook nu a reușit. Poți continua prin e-mail."
        : "",
  );

  useEffect(() => {
    const fragment = window.location.hash;
    if (!fragment.startsWith("#email-login=")) return;
    const match = /^#email-login=([0-9a-f-]{36})\.([0-9a-f]{64})$/.exec(fragment);
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname + window.location.search,
    );
    if (match) setLink({ challengeId: match[1], token: match[2] });
    else setError("Linkul este incomplet. Cere un link nou prin e-mail.");
  }, []);

  const destination =
    mode === "forgot" ? "/cont#securitatea-contului" : authDestination(redirect, "client");
  const available = providers.data;
  const oauthProviders = (["google", "apple", "facebook"] as const).filter(
    (provider) => available?.[provider]?.enabled,
  );

  function changeMode(next: typeof mode) {
    setMode(next);
    setChallengeId("");
    setCode("");
    setLink(undefined);
    setConfirmLinkEmail(false);
    setError("");
    if (next !== "password") {
      setPassword("");
      setShowPassword(false);
      if (identifier.includes("@")) setEmail(identifier.trim());
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (link) {
        const result = await reviewApi<{ redirect: string } | { needsEmail: true }>(
          "/api/v1/reviewer/email/link",
          {
            method: "POST",
            body: JSON.stringify({
              ...link,
              remember,
              email: confirmLinkEmail ? email : undefined,
            }),
          },
        );
        if ("needsEmail" in result) {
          setConfirmLinkEmail(true);
          setBusy(false);
          return;
        }
        afterCustomerLogin(authDestination(result.redirect, "client"));
      } else if (mode === "password") {
        await reviewApi<Reviewer>("/api/v1/reviewer/login", {
          method: "POST",
          body: JSON.stringify({ identifier, password, remember }),
        });
        afterCustomerLogin(destination);
      } else if (challengeId) {
        await reviewApi<Reviewer>("/api/v1/reviewer/email/verify", {
          method: "POST",
          body: JSON.stringify({ email, challengeId, code, remember }),
        });
        afterCustomerLogin(destination);
      } else {
        const result = await reviewApi<{ challengeId: string }>("/api/v1/reviewer/email/start", {
          method: "POST",
          body: JSON.stringify({ email, redirect: destination }),
        });
        setChallengeId(result.challengeId);
        setBusy(false);
      }
    } catch (cause) {
      setError(readableError(cause));
      setBusy(false);
    }
  }

  const passwordMode = mode === "password" && !link;
  const title = link
    ? "Confirmă conectarea"
    : challengeId
      ? "Verifică-ți e-mailul"
      : mode === "forgot"
        ? "Recuperează accesul"
        : mode === "email"
          ? "Conectare prin e-mail"
          : mode === "register"
            ? "Creează-ți contul"
            : "Intră în cont";
  const primaryText =
    link || challengeId
      ? "Deschide contul"
      : passwordMode
        ? "Conectează-te"
        : "Trimite linkul de acces";
  const workingText =
    link || challengeId ? "Se verifică…" : passwordMode ? "Se conectează…" : "Se trimite…";

  return (
    <main className="customer-login">
      <picture className="customer-login__picture" aria-hidden="true">
        <source
          media="(max-width: 820px)"
          srcSet="/scenes/landing-hero-atelier-mobile-v2.avif"
          width={720}
          height={1279}
        />
        <img
          className="customer-login__scene"
          src="/scenes/atelier-cinema/workroom-1672.avif"
          srcSet="/scenes/atelier-cinema/workroom-768.avif 768w, /scenes/atelier-cinema/workroom-1672.avif 1672w, /scenes/atelier-cinema/workroom-3840.avif 3840w"
          sizes="100vw"
          width={1672}
          height={941}
          fetchPriority="high"
          alt=""
        />
      </picture>
      <div className="customer-login__shade" aria-hidden="true" />
      <div className="customer-login__layout">
        <nav className="customer-login__navigation" aria-label="Navigare autentificare">
          <StorefrontHomeLink className="customer-login__home">
            <BrandMark className="h-10 w-10" sizes="40px" />
            <span>
              Cutiuța <em>Magică</em>
            </span>
          </StorefrontHomeLink>
          <PreviousPageLink fallbackTo="/" fallbackLabel="Înapoi la magazin" />
        </nav>
        <section className="customer-login__story" aria-labelledby="customer-login-story">
          <p id="customer-login-story" className="customer-login__story-title">
            Toate poveștile tale, <em>într-un singur loc.</em>
          </p>
          <p>Urmărește comenzile, păstrează datele importante și vezi stelele Magic Rewards.</p>
          <div className="customer-login__benefits">
            <span>
              <Gift size={18} aria-hidden /> Comenzi și cadouri
            </span>
            <span>
              <CalendarDays size={18} aria-hidden /> Calendar personal
            </span>
            <span>
              <Sparkles size={18} aria-hidden /> Magic Rewards
            </span>
          </div>
        </section>

        <section className="customer-login__card" aria-labelledby="customer-login-title">
          <div className="customer-login__heading">
            <div className="customer-login__icon" aria-hidden>
              {passwordMode ? <KeyRound size={22} /> : <Mail size={22} />}
            </div>
            <div>
              <p className="customer-login__kicker">Contul Cutiuța Magică</p>
              <h1 id="customer-login-title">{title}</h1>
            </div>
          </div>
          {!passwordMode && (
            <p className="customer-login__intro" aria-live="polite">
              {link
                ? confirmLinkEmail
                  ? "Confirmă adresa la care ai primit linkul."
                  : "Folosește linkul pe care l-ai solicitat pentru a deschide contul în acest browser."
                : challengeId
                  ? `Ți-am trimis un link și un cod la ${email}. Le poți folosi o singură dată, în 10 minute.`
                  : mode === "forgot"
                    ? "După ce te conectezi prin e-mail, poți seta o parolă nouă în cont."
                    : mode === "register"
                      ? "Introdu adresa de e-mail. După confirmare, contul gratuit se creează automat dacă ești la prima vizită."
                      : "Primești un link și un cod de rezervă. Dacă ești la prima vizită, contul se creează când confirmi adresa."}
            </p>
          )}

          <form
            method="post"
            className="customer-login__form"
            onSubmit={(event) => void submit(event)}
            aria-busy={busy}
          >
            {passwordMode ? (
              <>
                <label htmlFor="customer-login-identifier">
                  E-mail, telefon sau nume de utilizator
                </label>
                <span className="customer-login__field">
                  <UserRound size={19} aria-hidden />
                  <input
                    id="customer-login-identifier"
                    name="username"
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    minLength={3}
                    maxLength={254}
                    required
                  />
                </span>
                <label htmlFor="customer-login-password">Parolă</label>
                <span className="customer-login__field customer-login__password-field">
                  <LockKeyhole size={19} aria-hidden />
                  <input
                    id="customer-login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    maxLength={128}
                    required
                  />
                  <button
                    type="button"
                    className="customer-login__reveal"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Ascunde parola" : "Arată parola"}
                  >
                    {showPassword ? (
                      <EyeOff size={18} aria-hidden />
                    ) : (
                      <Eye size={18} aria-hidden />
                    )}
                  </button>
                </span>
              </>
            ) : challengeId ? (
              <>
                <label htmlFor="customer-login-code">Codul de acces</label>
                <input
                  id="customer-login-code"
                  className="customer-login__code"
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 8))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{8}"
                  maxLength={8}
                  required
                  autoFocus
                />
              </>
            ) : !link || confirmLinkEmail ? (
              <>
                <label htmlFor="customer-login-email">Adresa ta de e-mail</label>
                <span className="customer-login__field">
                  <Mail size={19} aria-hidden />
                  <input
                    id="customer-login-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    inputMode="email"
                    maxLength={254}
                    required
                    autoFocus
                  />
                </span>
              </>
            ) : null}
            <div className="customer-login__form-options">
              <label className="customer-login__remember">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                />
                Rămâi conectat
              </label>
              {passwordMode && (
                <button
                  type="button"
                  className="customer-login__text-button"
                  disabled={busy}
                  onClick={() => changeMode("forgot")}
                >
                  Ai uitat parola?
                </button>
              )}
            </div>
            {error && (
              <p className="customer-login__error" role="alert">
                {error}
              </p>
            )}
            {available?.email.enabled === false && !passwordMode && !link && !challengeId && (
              <p className="customer-login__error" role="status">
                Conectarea prin e-mail este momentan indisponibilă.
              </p>
            )}
            <button
              type="submit"
              disabled={
                busy ||
                Boolean(challengeId && code.length !== 8) ||
                (!passwordMode && !link && !challengeId && available?.email.enabled === false)
              }
            >
              {busy ? workingText : primaryText} <ArrowRight size={17} aria-hidden />
            </button>
          </form>

          {passwordMode && (available?.email.enabled !== false || oauthProviders.length > 0) ? (
            <div className="customer-login__alternate">
              <p className="customer-login__divider">sau continuă cu</p>
              <div className="customer-login__providers">
                {oauthProviders.map((provider) => (
                  <a
                    key={provider}
                    className={`customer-login__provider customer-login__provider--${provider}`}
                    href={`/api/v1/reviewer/oauth/${provider}${remember ? "?remember=1" : ""}`}
                  >
                    {provider === "google" ? (
                      <>
                        <img
                          src={googleSignInMark}
                          alt=""
                          width={200}
                          height={204}
                          decoding="async"
                        />
                        <span>Conectează-te cu Google</span>
                      </>
                    ) : (
                      <>
                        <span>Conectează-te cu {provider === "apple" ? "Apple" : "Facebook"}</span>
                        <ArrowRight size={16} aria-hidden />
                      </>
                    )}
                  </a>
                ))}
                {available?.email.enabled !== false && (
                  <button
                    className="customer-login__provider customer-login__provider--email"
                    type="button"
                    disabled={busy}
                    onClick={() => changeMode("email")}
                  >
                    <Mail size={20} aria-hidden />
                    <span>Primește link prin e-mail</span>
                    <ArrowRight size={16} aria-hidden />
                  </button>
                )}
              </div>
            </div>
          ) : !passwordMode ? (
            <div className="customer-login__options">
              <button type="button" disabled={busy} onClick={() => changeMode("password")}>
                Înapoi la conectarea cu parolă
              </button>
              {(link || challengeId) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => changeMode(mode === "password" ? "email" : mode)}
                >
                  Cere un link nou
                </button>
              )}
            </div>
          ) : null}

          <div className="customer-login__footer">
            {passwordMode && available?.email.enabled !== false && (
              <div className="customer-login__registration">
                <button
                  className="customer-login__create"
                  type="button"
                  disabled={busy}
                  onClick={() => changeMode("register")}
                >
                  <UserRoundPlus size={20} aria-hidden />
                  Creează cont
                  <ArrowRight size={17} aria-hidden />
                </button>
              </div>
            )}
            <Link to="/politica-de-confidentialitate" className="customer-login__privacy">
              <ShieldCheck size={15} aria-hidden /> Politica de confidențialitate
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

function SubmitButton({ busy }: { busy: boolean }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#e8c88d] px-4 py-3 text-sm font-semibold text-[#24150d] transition hover:bg-[#f3d9a8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-wait disabled:opacity-70"
    >
      {busy ? (
        <>
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#24150d]/25 border-t-[#24150d]" />{" "}
          Se autentifică...
        </>
      ) : (
        <>
          Autentificare
          <ArrowRight className="h-4 w-4" />
        </>
      )}
    </button>
  );
}
