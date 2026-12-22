import { SavedWorkshop } from "@/components/workshop/SavedWorkshop";
import { createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Box,
  CalendarDays,
  Camera,
  CreditCard,
  ChevronDown,
  LogOut,
  Package,
  ShoppingBag,
  Repeat2,
  ShieldCheck,
  Sparkles,
  Gift,
  Star,
  UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  formatPersonalizationPrice,
  personalizationMelodies,
  personalizationReference,
  type PersonalizationRequestSummary,
} from "@/lib/personalization";
import { reviewApi, type CustomerAuthProviders, type Reviewer } from "@/lib/reviews";
import {
  clearCustomerSession,
  isCurrentCustomer,
  updateCurrentCustomer,
} from "@/lib/customer-session";
import {
  CustomerProfileAvatar,
  CustomerProfilePanel,
} from "@/components/site/CustomerProfilePanel";
import { customerProfilePath, type CustomerProfile } from "@/lib/customer-profile";
import { PreviousPageLink } from "@/components/site/PreviousPageLink";
import { AccountReviewCarousel } from "@/components/site/CustomerRewardExtras";
import { CustomerDeliveryPreferences } from "@/components/site/CustomerDeliveryPreferences";
import { CustomerMagicCenter } from "@/components/site/CustomerMagicCenter";
import { seoHead } from "@/lib/seo-head";
import { customerAccountSection, customerAccountSections } from "@/lib/customer-account";
import { customerLaunch } from "@/lib/customer-launch";
import { useShop } from "@/store/shop";
import { isEnglishStore, storeText } from "@/i18n/storefront";

export const Route = createFileRoute("/cont")({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    mod?: "creare";
    auth?: "neconfigurat" | "eroare";
    card?: "return" | "cancelled";
    facebook?: "conectat" | "eroare";
  } => ({
    ...(search.mod === "creare" ? { mod: "creare" as const } : {}),
    ...(search.auth === "neconfigurat" || search.auth === "eroare" ? { auth: search.auth } : {}),
    ...(search.card === "return" || search.card === "cancelled" ? { card: search.card } : {}),
    ...(search.facebook === "conectat" || search.facebook === "eroare"
      ? { facebook: search.facebook }
      : {}),
  }),
  component: CustomerAccount,
  head: () =>
    seoHead({
      title: "Contul meu | Cutiuța Magică",
      description:
        "Spațiul tău Cutiuța Magică pentru comenzi, Magic Stars, calendarul cadourilor, recenzii și preferințe.",
      path: "/cont",
      image: isEnglishStore() ? "/partajare/en-account.jpg" : "/partajare/cont.jpg",
      imageAlt: "Contul Cutiuța Magică pentru comenzi și beneficii",
      robots: "noindex, nofollow",
    }),
});

const statusLabels: Record<PersonalizationRequestSummary["status"], string> = {
  received: "Primită",
  contacted: "Contactată",
  approved: "Confirmată",
  in_production: "În lucru",
  shipped: "Expediată",
  cancelled: "Anulată",
};

type CustomerBilling = {
  orders: Array<{
    orderNumber: string;
    directGift?: number;
    orderStatus: string;
    paymentStatus: string;
    totalBani: number;
    currency: string;
    placedAt: string;
    fulfillmentStatus: string;
    items: Array<{
      name: string;
      quantity: number;
      totalBani: number;
      serviceId?: string | null;
      extraUnits?: number[] | null;
    }>;
  }>;
  paymentMethods: Array<{
    id: string;
    provider: string;
    displayLabel: string;
    brand: string | null;
    last4: string | null;
    expiryMonth: number | null;
    expiryYear: number | null;
    isDefault: number;
    status: string;
  }>;
  subscriptions: Array<{
    id: string;
    provider: string;
    status: string;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: number;
    label: string;
    serviceName: string | null;
    unitAmountBani: number;
    currency: string;
    intervalUnit: string;
    intervalCount: number;
  }>;
  cardSavingEnabled: boolean;
  orderPage: number;
  hasMoreOrders: boolean;
};

const orderLabels: Record<string, string> = {
  draft: "În pregătire",
  pending: "Primită",
  confirmed: "Confirmată",
  processing: "În lucru",
  completed: "Finalizată",
  cancelled: "Anulată",
  unpaid: "neachitată",
  authorized: "autorizată",
  paid: "achitată",
  partially_refunded: "rambursată parțial",
  refunded: "rambursată",
  failed: "eșuată",
  unfulfilled: "în așteptare",
  reserved: "rezervată",
  picking: "în pregătire",
  packed: "ambalată",
  shipped: "expediată",
  delivered: "livrată",
  returned: "returnată",
};

const sectionIcons = {
  comenzi: Package,
  beneficii: Star,
  calendar: CalendarDays,
  cadouri: Gift,
  portofel: CreditCard,
  profil: UserRound,
};

function CustomerAccount() {
  const { auth, card, facebook } = Route.useSearch();
  const locationHash = useRouterState({ select: (state) => state.location.hash });
  const queryClient = useQueryClient();
  const section = customerAccountSection(locationHash);
  const { totalQty } = useShop();
  const [orderPage, setOrderPage] = useState(0);
  const account = useQuery({
    queryKey: ["reviewer"],
    queryFn: () => reviewApi<Reviewer | null>("/api/v1/reviewer"),
    retry: false,
    staleTime: 30_000,
  });
  const profile = useQuery({
    queryKey: ["customer-profile", account.data?.id],
    queryFn: () => reviewApi<CustomerProfile>(customerProfilePath),
    enabled: Boolean(account.data?.id),
    retry: false,
    staleTime: 30_000,
  });
  const authProviders = useQuery({
    queryKey: ["reviewer-auth-providers"],
    queryFn: () => reviewApi<CustomerAuthProviders>("/api/v1/reviewer/providers"),
    enabled: Boolean(account.data && section === "profil"),
    retry: false,
  });
  const requests = useQuery({
    queryKey: ["personalization-requests", account.data?.id],
    queryFn: () => reviewApi<PersonalizationRequestSummary[]>("/api/v1/personalization/requests"),
    enabled: !!account.data,
    retry: false,
  });
  const billing = useQuery({
    queryKey: ["customer-billing", account.data?.id, orderPage],
    queryFn: () => reviewApi<CustomerBilling>(`/api/v1/customer/billing?page=${orderPage}`),
    enabled: !!account.data && (section === "comenzi" || section === "portofel"),
    retry: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cardConsent, setCardConsent] = useState(false);
  const [cardBusy, setCardBusy] = useState(false);
  const [cardFeedback, setCardFeedback] = useState("");
  const [accountPassword, setAccountPassword] = useState("");
  const [accountPhone, setAccountPhone] = useState("");
  const [showAccountPassword, setShowAccountPassword] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [securityBusy, setSecurityBusy] = useState(false);
  const [securitySaved, setSecuritySaved] = useState(false);
  const [securityError, setSecurityError] = useState("");

  useEffect(() => {
    if (locationHash.replace(/^#/, "") === "securitatea-contului") setSecurityOpen(true);
  }, [locationHash]);

  function saveProfileInAccount(updated: CustomerProfile) {
    if (!account.data || !isCurrentCustomer(queryClient, updated.accountId)) return;
    queryClient.setQueryData(["customer-profile", updated.accountId], updated);
    updateCurrentCustomer(queryClient, { ...account.data, displayName: updated.displayName });
  }

  async function saveCustomerPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSecurityBusy(true);
    setSecuritySaved(false);
    setSecurityError("");
    try {
      await reviewApi("/api/v1/reviewer/password", {
        method: "POST",
        body: JSON.stringify({
          password: accountPassword,
          phone: accountPhone || undefined,
          username: String(form.get("loginUsername") || "").trim() || undefined,
        }),
      });
      setAccountPassword("");
      setSecuritySaved(true);
    } catch (caught) {
      setSecurityError(
        caught instanceof Error ? caught.message : storeText("Parola nu a putut fi salvată."),
      );
    } finally {
      setSecurityBusy(false);
    }
  }

  async function addCard() {
    const accountId = account.data?.id;
    if (!cardConsent) {
      setCardFeedback(storeText("Confirmă acordul pentru salvarea cardului, apoi continuă."));
      document.getElementById("wallet-card-consent")?.focus();
      return;
    }
    setCardBusy(true);
    setCardFeedback("");
    try {
      const result = await reviewApi<{ url: string }>("/api/v1/customer/billing/cards/setup", {
        method: "POST",
        body: JSON.stringify({ consent: cardConsent }),
      });
      if (accountId && isCurrentCustomer(queryClient, accountId))
        window.location.assign(result.url);
    } catch (caught) {
      setCardFeedback(
        caught instanceof Error
          ? caught.message
          : storeText("Salvarea cardului nu poate fi pornită."),
      );
      setCardBusy(false);
    }
  }

  async function removeCard(id: string) {
    setCardBusy(true);
    setError("");
    try {
      await reviewApi(`/api/v1/customer/billing/cards/${id}`, { method: "DELETE" });
      await queryClient.invalidateQueries({ queryKey: ["customer-billing"] });
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : storeText("Cardul nu poate fi eliminat acum."),
      );
    } finally {
      setCardBusy(false);
    }
  }

  async function logout(allDevices = false) {
    setBusy(true);
    try {
      await reviewApi(allDevices ? "/api/v1/reviewer/logout-all" : "/api/v1/reviewer/logout", {
        method: "POST",
      });
      await clearCustomerSession(queryClient);
      setAccountPassword("");
      setAccountPhone("");
      setSecurityOpen(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : storeText("Deconectarea nu a reușit."));
    } finally {
      setBusy(false);
    }
  }

  if (account.isLoading) {
    return (
      <div className="customer-account-page customer-account-loading">
        {storeText("Se deschide contul tău…")}
      </div>
    );
  }

  if (account.isError) {
    return (
      <section className="customer-account-page" role="alert">
        <h1>{storeText("Contul nu poate fi încărcat acum.")}</h1>
        <p>{storeText("Reîncearcă pentru a-ți regăsi datele și comenzile.")}</p>
        <button
          className="magic-button"
          onClick={() => void account.refetch()}
          disabled={account.isFetching}
        >
          {account.isFetching ? storeText("Se reîncearcă…") : storeText("Reîncearcă")}
        </button>
      </section>
    );
  }

  if (!account.data) {
    const customerAuthMessage =
      auth === "neconfigurat"
        ? storeText("Această opțiune de conectare nu este disponibilă. Încearcă o altă metodă.")
        : auth === "eroare"
          ? storeText("Autentificarea externă nu a putut fi finalizată. Încearcă din nou.")
          : "";
    return (
      <div className="customer-account-page customer-account-page--guest">
        <div className="customer-account-back">
          <PreviousPageLink fallbackTo="/" fallbackLabel="Înapoi acasă" />
        </div>
        <div className="customer-account-atmosphere" aria-hidden>
          <i />
          <i />
          <i />
          <span className="customer-account-orbit customer-account-orbit--one" />
          <span className="customer-account-orbit customer-account-orbit--two" />
        </div>
        <header className="customer-account-story">
          <p className="catalog-eyebrow">
            <Sparkles size={14} />
            {storeText(" Poveștile tale, într-un singur loc")}
          </p>
          <h1>
            {storeText("Mai simplu să dăruiești. ")}
            <em>{storeText("Mai ușor să-ți amintești.")}</em>
          </h1>
          <p>
            {storeText(
              "Un cont gratuit îți păstrează comenzile, preferințele și momentele importante aproape — într-un singur loc.",
            )}
          </p>
        </header>

        <section
          className="customer-auth-card customer-auth-card--dimensional"
          aria-labelledby="customer-auth-title"
        >
          <div className="customer-oauth-panel">
            <div className="customer-auth-icon" aria-hidden>
              <UserRound />
            </div>
            <p className="customer-auth-kicker">{storeText("Logare și înregistrare")}</p>
            <h2 id="customer-auth-title">{storeText("Intră în contul tău")}</h2>
            <p>{storeText("Regăsește comenzile, momentele importante și beneficiile tale.")}</p>
            <Link
              className="customer-google-button"
              to="/auth"
              search={isEnglishStore() ? { redirect: "/en/account" } : {}}
            >
              <span aria-hidden>✦</span>
              {storeText(" Intră în cont")}
              {isEnglishStore() ? " (RO)" : ""}
              <ArrowRight size={16} />
            </Link>
            {customerAuthMessage && (
              <p className="personalization-error" role="alert">
                {storeText(customerAuthMessage)}
              </p>
            )}
            <div className="customer-auth-assurance">
              <ShieldCheck aria-hidden />
              <span>
                {storeText(
                  "Folosește parola contului sau opțiunile disponibile pe pagina de conectare.",
                )}
              </span>
            </div>
            <p className="customer-auth-legal">
              {storeText("Consultă")}{" "}
              <Link to="/politica-de-confidentialitate">
                {storeText("Politica de confidențialitate")}
                {isEnglishStore() ? " (RO)" : ""}
              </Link>
              {storeText(" pentru detalii despre datele tale.")}
            </p>
          </div>
        </section>

        <section
          className="customer-account-overview"
          aria-label={storeText("Beneficiile contului")}
        >
          <div className="customer-account-benefits">
            <article>
              <span aria-hidden>
                <Star />
              </span>
              <div>
                <strong>Magic Stars ✦</strong>
                <small>
                  {storeText(
                    "Contul, comenzile, recenziile aprobate și distribuirile adună stele.",
                  )}
                </small>
              </div>
            </article>
            <article>
              <span aria-hidden>
                <CalendarDays />
              </span>
              <div>
                <strong>{storeText("Momente importante")}</strong>
                <small>
                  {storeText("Păstrezi ideile și ocaziile care merită un cadou memorabil.")}
                </small>
              </div>
            </article>
            <article>
              <span aria-hidden>
                <Camera />
              </span>
              <div>
                <strong>{storeText("Recenzii și preferințe")}</strong>
                <small>
                  {storeText("Publici recenzii și păstrezi preferințele pentru următorul cadou.")}
                </small>
              </div>
            </article>
          </div>
          <div className="customer-account-story__actions">
            <Link className="magic-button magic-button--outline" to="/magic-rewards">
              {storeText("Descoperă Magic Rewards")}
              {isEnglishStore() ? " (RO)" : ""} <ArrowRight size={17} />
            </Link>
            <Link to="/produse">{storeText("Descoperă cutiuțele")}</Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="customer-account-page customer-dashboard" data-account-section={section}>
      <div className="customer-dashboard-topline">
        <PreviousPageLink fallbackTo="/" fallbackLabel="Înapoi acasă" />
        <button
          type="button"
          className="customer-signout"
          onClick={() => void logout()}
          disabled={busy}
        >
          <LogOut size={16} aria-hidden />{" "}
          {busy ? storeText("Se închide…") : storeText("Deconectează-te")}
        </button>
      </div>
      <header className="customer-dashboard-header">
        <div className="customer-dashboard-identity">
          <Link
            to="/cont"
            hash="profil"
            hashScrollIntoView={false}
            aria-label={storeText("Editează profilul")}
          >
            <CustomerProfileAvatar avatar={profile.data?.avatar} name={account.data.displayName} />
          </Link>
          <div>
            <p className="catalog-eyebrow">{storeText("Contul meu")}</p>
            <h1>
              {storeText("Bun venit, ")}
              {account.data.displayName}.
            </h1>
            <p>{account.data.email}</p>
          </div>
        </div>
        <div className="customer-dashboard-header__actions">
          {totalQty > 0 && (
            <Link to="/cos" className="customer-dashboard-cart">
              <ShoppingBag size={16} aria-hidden />
              {storeText(" Coșul meu (")}
              {totalQty})
            </Link>
          )}
          <Link to={totalQty > 0 ? "/comanda" : "/produse"} className="magic-button">
            {totalQty > 0 ? storeText("Continuă comanda") : storeText("Vezi cutiuțele")}
            <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      </header>

      {error && (
        <p className="personalization-error" role="alert">
          {storeText(error)}
        </p>
      )}

      {card === "return" && (
        <p className="customer-account-notice" role="status">
          {storeText(
            "Configurarea s-a încheiat. Cardul va apărea în Portofel după confirmare; reîncarcă pagina dacă încă nu îl vezi.",
          )}
        </p>
      )}
      {card === "cancelled" && (
        <p className="customer-account-notice" role="status">
          {storeText("Salvarea cardului a fost anulată. Nu s-a făcut nicio plată.")}
        </p>
      )}

      <nav className="customer-account-nav" aria-label={storeText("Secțiunile contului")}>
        {customerAccountSections.map((item) => {
          const Icon = sectionIcons[item.id];
          return (
            <Link
              key={item.id}
              to="/cont"
              hash={item.id}
              activeOptions={{ exact: true, includeHash: true, includeSearch: false }}
              resetScroll={false}
              hashScrollIntoView={false}
              aria-current={section === item.id ? "page" : undefined}
            >
              <Icon size={17} aria-hidden />
              {storeText(item.label)}
            </Link>
          );
        })}
        {requests.data?.length || requests.isError ? (
          <Link
            to="/cont"
            hash="cereri"
            activeOptions={{ exact: true, includeHash: true, includeSearch: false }}
            resetScroll={false}
            hashScrollIntoView={false}
            aria-current={section === "cereri" ? "page" : undefined}
          >
            <Box size={17} aria-hidden />
            {storeText("Cererile mele")}
          </Link>
        ) : null}
      </nav>

      <section
        id="profil"
        className="customer-profile-panel"
        hidden={section !== "profil"}
        aria-label={storeText("Profil și acces")}
      >
        {profile.data ? (
          <CustomerProfilePanel
            key={account.data.id}
            profile={profile.data}
            email={account.data.email}
            onSave={saveProfileInAccount}
          />
        ) : profile.isError ? (
          <div className="customer-profile-identity" role="alert">
            <p>{storeText("Datele profilului nu au putut fi încărcate.")}</p>
            <button
              type="button"
              className="customer-account-control"
              disabled={profile.isFetching}
              onClick={() => void profile.refetch()}
            >
              {storeText("Reîncearcă")}
            </button>
          </div>
        ) : (
          <p className="customer-account-notice" role="status">
            {storeText("Se încarcă profilul…")}
          </p>
        )}

        <details
          id="securitatea-contului"
          className="customer-security customer-security--compact"
          open={securityOpen}
          onToggle={(event) => setSecurityOpen(event.currentTarget.open)}
        >
          <summary>
            <span>
              <h2 id="customer-security-title">{storeText("Date de conectare")}</h2>
              <small>{storeText("Schimbi datele de acces numai când ai nevoie")}</small>
            </span>
            <ChevronDown size={18} aria-hidden />
          </summary>
          <form onSubmit={(event) => void saveCustomerPassword(event)}>
            <p>
              {storeText("Setează parola și alege cum vrei să te conectezi la următoarea vizită.")}
            </p>
            <label>
              {storeText("E-mail pentru conectare")}
              <input
                type="email"
                name="username"
                value={account.data.email}
                autoComplete="username"
                readOnly
              />
            </label>
            <label>
              {storeText("Parolă nouă (minimum 12 caractere)")}
              <span className="customer-security__password">
                <input
                  type={showAccountPassword ? "text" : "password"}
                  value={accountPassword}
                  onChange={(event) => setAccountPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowAccountPassword(!showAccountPassword)}
                  aria-label={
                    showAccountPassword ? storeText("Ascunde parola") : storeText("Arată parola")
                  }
                >
                  {showAccountPassword ? storeText("Ascunde") : storeText("Arată")}
                </button>
              </span>
            </label>
            <label>
              {storeText("Nume de utilizator (opțional)")}
              <input
                type="text"
                name="loginUsername"
                defaultValue={account.data.username ?? ""}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                minLength={3}
                maxLength={32}
                pattern={"[A-Za-z][A-Za-z0-9._\\-]{2,31}"}
                aria-describedby="customer-username-hint"
              />
              <small id="customer-username-hint">
                {storeText(
                  "3–32 de caractere, începând cu o literă. Poți folosi litere fără diacritice, cifre, punct, cratimă și linie de subliniere.",
                )}
              </small>
            </label>
            <label>
              {storeText("Telefon pentru conectare")}
              <input
                type="tel"
                value={accountPhone}
                onChange={(event) => setAccountPhone(event.target.value)}
                autoComplete="tel"
                placeholder={storeText("07… sau +40…")}
                maxLength={32}
              />
            </label>
            <button type="submit" disabled={securityBusy || accountPassword.length < 12}>
              {securityBusy ? storeText("Se salvează…") : storeText("Salvează parola")}
            </button>
            {securityError && (
              <p className="personalization-error" role="alert">
                {storeText(securityError)}
              </p>
            )}
            {securitySaved && (
              <p role="status">
                {storeText("Parola a fost salvată. O poți folosi la următoarea conectare.")}
              </p>
            )}
          </form>
          {authProviders.data?.facebook?.enabled && (
            <form method="post" action="/api/v1/reviewer/oauth/facebook/link">
              <p>{storeText("Asociază Facebook pentru a-l folosi la următoarele conectări.")}</p>
              <button type="submit">{storeText("Asociază contul Facebook")}</button>
              {facebook === "conectat" && (
                <p role="status">{storeText("Contul Facebook a fost asociat.")}</p>
              )}
              {facebook === "eroare" && (
                <p className="personalization-error" role="alert">
                  {storeText(
                    "Asocierea cu Facebook nu a reușit. Verifică dacă l-ai asociat deja unui cont.",
                  )}
                </p>
              )}
            </form>
          )}
        </details>

        <details className="customer-security customer-security--compact">
          <summary>
            <span>
              <h2>{storeText("Dispozitive conectate")}</h2>
              <small>{storeText("Închide sesiunile contului de pe toate dispozitivele.")}</small>
            </span>
            <ChevronDown size={18} aria-hidden />
          </summary>
          <button
            type="button"
            className="customer-signout customer-signout--light"
            disabled={busy}
            onClick={() => void logout(true)}
          >
            {storeText("Deconectare de pe toate dispozitivele")}
          </button>
        </details>
      </section>

      {section === "cadouri" && (
        <section
          className="customer-profile-panel space-y-4"
          aria-label={storeText("Cadouri și povești")}
        >
          <h2 className="text-xl font-semibold">{storeText("Cadouri și povești")}</h2>
          <p>
            {storeText(
              "Pregătește o surpriză pentru cineva drag sau descoperă semnificația unei melodii.",
            )}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              {
                to: "/cadouri-din-strainatate",
                title: "Cadou de departe",
                detail: "Trimite direct în România, cu felicitare și plată online.",
              },
              {
                to: "/personalizeaza",
                title: "Atelierul tău",
                detail: "Creează o cutiuță cu o fotografie și o melodie.",
              },
              {
                to: "/jurnal",
                title: "Jurnalul Cutiuței",
                detail: "Povești, melodii, ghiduri de alegere și întreținere.",
              },
              {
                to: "/arhiva-colectiilor",
                title: "Arhiva colecțiilor",
                detail: "Modele din trecut, colecția actuală și ce urmează.",
              },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="rounded-xl border border-amber-900/20 bg-white/70 p-4 text-slate-800"
              >
                <strong>{storeText(item.title)} ↗</strong>
                <p className="mt-1 text-sm text-slate-600">{storeText(item.detail)}</p>
              </Link>
            ))}
          </div>
          <Link to="/cont" hash="comenzi" className="magic-button">
            {storeText("Vezi comenzile tale")}
          </Link>
        </section>
      )}
      <CustomerMagicCenter key={account.data.id} accountId={account.data.id} section={section} />

      <section
        id="comenzi"
        className="customer-requests"
        hidden={section !== "comenzi"}
        aria-labelledby="customer-orders-title"
      >
        <div className="customer-requests-heading">
          <div>
            <p className="catalog-eyebrow">{storeText("Activitatea ta")}</p>
            <h2 id="customer-orders-title">{storeText("Comenzi")}</h2>
          </div>
        </div>
        {billing.isLoading ? (
          <p>{storeText("Se încarcă situația contului…")}</p>
        ) : billing.isError ? (
          <div className="personalization-error" role="alert">
            <p>{storeText("Situația comenzilor nu poate fi încărcată acum.")}</p>
            <button
              className="magic-button magic-button--outline"
              onClick={() => void billing.refetch()}
              disabled={billing.isFetching}
            >
              {billing.isFetching ? storeText("Se reîncearcă…") : storeText("Reîncearcă")}
            </button>
          </div>
        ) : (
          <div className="customer-billing-grid grid gap-4">
            <article className="rounded-2xl border border-slate-200/70 bg-white/70 p-5 lg:col-span-2">
              {billing.data?.orders.length ? (
                <ul className="mt-3 grid gap-3 text-sm md:grid-cols-2">
                  {billing.data.orders.map((order) => (
                    <li
                      key={order.orderNumber}
                      className="rounded-xl border border-slate-200 bg-white/75 p-4"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <strong>{order.orderNumber}</strong>
                        {Boolean(order.directGift) && (
                          <span className="ml-2 text-xs font-medium text-amber-800">
                            {storeText("Cadou de departe")}
                          </span>
                        )}
                        <time dateTime={order.placedAt} className="text-xs text-slate-500">
                          {new Intl.DateTimeFormat(isEnglishStore() ? "en-GB" : "ro-RO", {
                            dateStyle: "medium",
                          }).format(new Date(order.placedAt))}
                        </time>
                      </div>
                      <strong className="mt-2 block text-slate-800">
                        {(order.totalBani / 100).toLocaleString(
                          isEnglishStore() ? "en-GB" : "ro-RO",
                          {
                            style: "currency",
                            currency: order.currency,
                          },
                        )}
                      </strong>
                      <p className="mt-1 text-xs text-slate-600">
                        {storeText(orderLabels[order.orderStatus] ?? order.orderStatus)}
                        {storeText(" · plată")}{" "}
                        {storeText(orderLabels[order.paymentStatus] ?? order.paymentStatus)}
                        {(order.orderStatus !== "cancelled" ||
                          ["shipped", "delivered", "returned"].includes(
                            order.fulfillmentStatus,
                          )) && (
                          <>
                            {storeText(" · livrare ")}
                            {storeText(
                              orderLabels[order.fulfillmentStatus] ?? order.fulfillmentStatus,
                            )}
                          </>
                        )}
                      </p>
                      {order.items.length > 0 && (
                        <ul className="mt-3 border-t border-slate-100 pt-2 text-xs text-slate-600">
                          {order.items.map((item, index) => (
                            <li
                              key={`${index}-${item.name}`}
                              className="flex items-start justify-between gap-2 py-1"
                            >
                              <span className="min-w-0">
                                {item.quantity} ×{" "}
                                {item.name
                                  .split(" · ")
                                  .map((part) => storeText(part))
                                  .join(" · ")}
                                {item.serviceId === "extra-priority" ? (
                                  <small className="block text-slate-500">
                                    {isEnglishStore() ? "Once per order" : "O dată pe comandă"}
                                  </small>
                                ) : item.extraUnits?.length ? (
                                  <small className="block text-slate-500">
                                    {isEnglishStore() ? "Music boxes" : "Cutiuțele"}{" "}
                                    {item.extraUnits.map((unit) => unit + 1).join(", ")}
                                  </small>
                                ) : null}
                              </span>
                              <span className="shrink-0 tabular-nums">
                                {(item.totalBani / 100).toLocaleString(
                                  isEnglishStore() ? "en-GB" : "ro-RO",
                                  { style: "currency", currency: order.currency },
                                )}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="customer-orders-empty">
                  <p>{storeText("Aici urmărești comenzile tale, plata și livrarea.")}</p>
                  <Link to="/produse" className="magic-button">
                    {storeText("Alege prima cutiuță ")}
                    <ArrowRight size={16} />
                  </Link>
                </div>
              )}
              {(orderPage > 0 || billing.data?.hasMoreOrders) && (
                <div className="mt-4 flex items-center gap-3 text-sm">
                  <button
                    type="button"
                    className="customer-account-control"
                    disabled={orderPage === 0 || billing.isFetching}
                    onClick={() => setOrderPage((page) => page - 1)}
                  >
                    {storeText("Mai noi")}
                  </button>
                  <span>
                    {storeText("Pagina ")}
                    {orderPage + 1}
                  </span>
                  <button
                    type="button"
                    className="customer-account-control"
                    disabled={!billing.data?.hasMoreOrders || billing.isFetching}
                    onClick={() => setOrderPage((page) => page + 1)}
                  >
                    {storeText("Mai vechi")}
                  </button>
                </div>
              )}
            </article>
          </div>
        )}
      </section>

      {section === "comenzi" && <SavedWorkshop account={account.data.id} />}

      <section
        id="portofel"
        className="customer-requests"
        hidden={section !== "portofel"}
        aria-labelledby="customer-wallet-title"
      >
        <div className="customer-requests-heading">
          <div>
            <p className="catalog-eyebrow">{storeText("Plăți rapide și sigure")}</p>
            <h2 id="customer-wallet-title">
              {isEnglishStore() ? "Wallet & delivery" : "Portofel și livrare"}
            </h2>
          </div>
          <Link
            className="magic-button magic-button--outline"
            to={totalQty ? "/comanda" : "/produse"}
          >
            {totalQty ? storeText("Continuă comanda") : storeText("Vezi colecția")}{" "}
            <ArrowRight size={16} />
          </Link>
        </div>
        <p className="mb-4 inline-flex items-center gap-2 text-sm text-slate-500">
          <ShieldCheck size={16} />
          {storeText(" Datele complete ale cardului nu sunt stocate aici.")}
        </p>
        {billing.isLoading ? (
          <p>{storeText("Se încarcă portofelul…")}</p>
        ) : billing.isError ? (
          <div className="personalization-error" role="alert">
            <p>{storeText("Portofelul nu poate fi încărcat acum.")}</p>
            <button
              className="magic-button magic-button--outline"
              onClick={() => void billing.refetch()}
              disabled={billing.isFetching}
            >
              {billing.isFetching ? storeText("Se reîncearcă…") : storeText("Reîncearcă")}
            </button>
          </div>
        ) : (
          <div className="customer-billing-grid grid gap-4 lg:grid-cols-2">
            <article className="rounded-2xl border border-slate-200/70 bg-white/70 p-5">
              <CreditCard aria-hidden />
              <h3 className="mt-3 font-semibold">{storeText("Metode salvate")}</h3>
              {billing.data?.paymentMethods.length ? (
                <ul className="mt-3 space-y-3 text-sm">
                  {billing.data.paymentMethods.map((method) => (
                    <li
                      key={method.id}
                      className="flex items-start justify-between gap-2 border-t border-slate-200 pt-2"
                    >
                      <span>
                        <strong>{method.displayLabel}</strong>
                        <span className="block text-slate-600">
                          {method.expiryMonth && method.expiryYear
                            ? `${storeText("Expiră")} ${String(method.expiryMonth).padStart(2, "0")}/${method.expiryYear}`
                            : storeText("Card salvat securizat")}
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={cardBusy}
                        onClick={() => void removeCard(method.id)}
                        className="customer-profile-text-button"
                      >
                        {storeText("Elimină")}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-600">
                  {storeText("Nu ai încă un card salvat.")}
                </p>
              )}
              {billing.data?.cardSavingEnabled && (
                <div className="mt-4 border-t border-slate-200 pt-4">
                  <label className="flex items-start gap-2 text-xs leading-5 text-slate-700">
                    <input
                      id="wallet-card-consent"
                      type="checkbox"
                      checked={cardConsent}
                      onChange={(event) => {
                        setCardConsent(event.target.checked);
                        setCardFeedback("");
                      }}
                      className="mt-1"
                    />
                    {storeText(
                      "Sunt de acord să salvez acest card pentru plăți viitoare inițiate de mine. Datele complete sunt păstrate securizat de procesatorul de plăți.",
                    )}
                  </label>
                  <button
                    type="button"
                    disabled={cardBusy}
                    onClick={() => void addCard()}
                    className="magic-button mt-3 disabled:opacity-50"
                  >
                    {storeText(cardBusy ? "Se deschide pagina securizată…" : "Adaugă card")}
                  </button>
                  {cardFeedback && (
                    <p className="mt-2 text-xs text-rose-700" role="alert">
                      {storeText(cardFeedback)}
                    </p>
                  )}
                </div>
              )}
              {!billing.data?.cardSavingEnabled && (
                <p className="mt-3 text-xs text-slate-600" role="status">
                  {storeText(
                    "Adăugarea unui card nu este disponibilă momentan. Poți folosi metodele afișate la finalizarea comenzii.",
                  )}
                </p>
              )}
            </article>
            {!!billing.data?.subscriptions.length && (
              <article className="rounded-2xl border border-slate-200/70 bg-white/70 p-5">
                <Repeat2 aria-hidden />
                <h3 className="mt-3 font-semibold">{storeText("Plăți recurente")}</h3>
                {billing.data?.subscriptions.length ? (
                  <ul className="mt-3 space-y-3 text-sm">
                    {billing.data.subscriptions.map((subscription) => (
                      <li key={subscription.id}>
                        <strong>{subscription.serviceName || subscription.label}</strong>
                        <span className="block text-slate-600">
                          {storeText(
                            (
                              {
                                active: "Activ",
                                trialing: "Perioadă de probă",
                                past_due: "Plată în așteptare",
                                unpaid: "Neachitat",
                                paused: "În pauză",
                                incomplete: "În curs de activare",
                              } as Record<string, string>
                            )[subscription.status] ?? "În actualizare",
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-slate-600">
                    {storeText("Nu ai abonamente active.")}
                  </p>
                )}
              </article>
            )}
          </div>
        )}
        {section === "portofel" && (
          <CustomerDeliveryPreferences accountId={account.data.id} profile={profile.data} />
        )}
      </section>

      <section
        id="cereri"
        className="customer-requests"
        hidden={section !== "cereri"}
        aria-labelledby="customer-requests-title"
      >
        <div className="customer-requests-heading">
          <div>
            <p className="catalog-eyebrow">{storeText("Atelierul tău")}</p>
            <h2 id="customer-requests-title">{storeText("Cereri de personalizare")}</h2>
          </div>
          {customerLaunch.personalizationRequests && (
            <Link className="magic-button" to="/personalizeaza">
              {storeText("Personalizează Cutiuța ")}
              <ArrowRight size={16} />
            </Link>
          )}
        </div>
        {requests.isLoading ? (
          <p>{storeText("Se încarcă cererile…")}</p>
        ) : requests.isError ? (
          <div className="personalization-error" role="alert">
            <p>{storeText("Cererile nu pot fi încărcate acum.")}</p>
            <button
              className="magic-button magic-button--outline"
              onClick={() => void requests.refetch()}
              disabled={requests.isFetching}
            >
              {requests.isFetching ? storeText("Se reîncearcă…") : storeText("Reîncearcă")}
            </button>
          </div>
        ) : requests.data?.length ? (
          <div className="customer-request-list">
            {requests.data.map((request) => {
              const melody = personalizationMelodies.find((item) => item.id === request.melody);
              return (
                <article key={request.id}>
                  <div className={"customer-request-box customer-request-box--" + request.boxColor}>
                    <Box aria-hidden />
                  </div>
                  <div>
                    <p>{personalizationReference(request.id)}</p>
                    <h3>
                      {storeText("Cutiuță ")}
                      {request.boxColor === "black"
                        ? storeText("neagră")
                        : storeText("galbenă")} · {melody?.label}
                    </h3>
                    <small>
                      {new Intl.DateTimeFormat(isEnglishStore() ? "en-GB" : "ro-RO", {
                        dateStyle: "long",
                      }).format(new Date(request.createdAt))}
                      {request.giftWrap ? storeText(" · ambalare specială") : ""}
                    </small>
                  </div>
                  <div className="customer-request-state">
                    <span data-status={request.status}>
                      {storeText(statusLabels[request.status])}
                    </span>
                    <strong>{formatPersonalizationPrice(request.totalBani)}</strong>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="customer-requests-empty">
            <Sparkles aria-hidden />
            <h3>{storeText("Nu ai cereri înregistrate.")}</h3>
            <p>
              {storeText(
                "Atelierul de personalizare este în pregătire. Între timp, descoperă colecția disponibilă.",
              )}
            </p>
            <Link to="/produse">{storeText("Vezi cutiuțele")}</Link>
          </div>
        )}
      </section>
      {section === "beneficii" && <AccountReviewCarousel accountId={account.data.id} />}
    </div>
  );
}
