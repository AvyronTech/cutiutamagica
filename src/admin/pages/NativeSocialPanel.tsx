import { AdminAccessContext } from "@/admin/access-context";
import { socialConnection, socialMessage, type SocialCredential } from "@/lib/social-connection";
import { useContext, useRef, useState, type FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CalendarDays, CheckCircle2, Plug, RefreshCw } from "lucide-react";
import {
  officialSocial,
  nativeChannels,
  nativeSocialDraftSchema,
  type NativeChannel,
} from "@/lib/native-social-contracts";
import {
  connectNativeSocial,
  cancelNativeSocial,
  getNativeSocialCalendar,
  getNativePostActivity,
  importNativeSocial,
  saveNativeSocialDraft,
  verifyNativeSocial,
} from "@/lib/native-social.functions";
import { useWorkspaceActive } from "@/admin/workspace-activity";

const field =
  "min-h-10 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-slate-100";
const button =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-amber-200/30 px-3 py-2 text-sm font-medium text-amber-100 hover:bg-amber-200/10 disabled:opacity-50";
const label = { facebook: "Facebook", instagram: "Instagram", threads: "Threads" };
const time = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("ro-RO", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Europe/Bucharest",
      }).format(new Date(value))
    : "Neprogramat";
export default function NativeSocialPanel({ mode }: { mode: "connections" | "calendar" }) {
  const active = useWorkspaceActive();
  const permissions = useContext(AdminAccessContext);
  const canConnect = permissions.includes("integrations.write");
  const canSync = permissions.includes("marketing.write");
  const setup = useRef<HTMLDetailsElement>(null);
  const providerField = useRef<HTMLSelectElement>(null);
  function openSetup(provider: SocialCredential) {
    if (!setup.current || !providerField.current) return;
    setup.current.open = true;
    providerField.current.form?.reset();
    providerField.current.value = provider;
    providerField.current.focus();
    setup.current.scrollIntoView({ block: "center", behavior: "auto" });
  }
  const client = useQueryClient();
  const load = useServerFn(getNativeSocialCalendar);
  const connect = useServerFn(connectNativeSocial);
  const verify = useServerFn(verifyNativeSocial);
  const sync = useServerFn(importNativeSocial);
  const make = useServerFn(saveNativeSocialDraft);
  const cancel = useServerFn(cancelNativeSocial);
  const readActivity = useServerFn(getNativePostActivity);
  const [activityPost, setActivityPost] = useState("");
  const [comments, setComments] = useState<{ id: string; text: string; time: string }[]>([]);
  const data = useQuery({
    queryKey: ["admin", "native-social"],
    queryFn: () => load(),
    enabled: active,
    staleTime: 60_000,
  });
  const [channel, setChannel] = useState<NativeChannel>("facebook");
  const [filter, setFilter] = useState("all");
  const [submitError, setSubmitError] = useState("");
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["admin", "native-social"] }),
      client.invalidateQueries({ queryKey: ["admin", "marketing"] }),
      client.invalidateQueries({ queryKey: ["admin", "social-dashboard"] }),
    ]);
  };
  const operation = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: refresh,
    onError: (e) => {
      toast.error(e.message);
      void refresh();
    },
  });
  const connections = nativeChannels.map((item) => {
    const account = data.data?.accounts.find((a) => a.id === officialSocial[item].accountId);
    const missing = data.data?.missing[item] ?? null;
    return { item, account, missing, ...socialConnection(item, account, missing) };
  });
  const ready = connections.filter((c) => c.ready);
  function synchronize(channels: NativeChannel[]) {
    operation.mutate(async () => {
      for (const item of channels) {
        try {
          const result = await sync({ data: { channel: item } });
          toast.success(
            label[item] +
              " · " +
              result.published +
              " postări și " +
              result.scheduled +
              " programări citite",
          );
        } catch {
          toast.error(label[item] + " · Import nereușit. Verifică din nou conexiunea.");
        }
      }
    });
  }
  const submitConnection = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const provider = String(values.get("provider")) as
      | "meta_social"
      | "meta_social_app"
      | "threads_social"
      | "meta_webhook_secret"
      | "meta_webhook_verify";
    const token = String(values.get("token"));
    operation.mutate(async () => {
      await connect({ data: { provider, token } });
      form.reset();
      toast.success("Token salvat criptat. Verifică identitatea și permisiunile contului.");
    });
  };
  const submitDraft = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const caption = String(values.get("caption"));
    const media = String(values.get("media"))
      .split(/\n/)
      .map((value) => value.trim())
      .filter(Boolean)
      .map((url) => ({
        url,
        kind: url.toLowerCase().endsWith(".mp4")
          ? ("video" as const)
          : String(values.get("mediaKind")) === "video"
            ? ("video" as const)
            : ("image" as const),
        alt: String(values.get("alt")),
      }));
    const date = new Date(String(values.get("date")));
    if (!Number.isFinite(date.getTime())) {
      setSubmitError("Alege o dată și oră validă.");
      return;
    }
    const checked = nativeSocialDraftSchema.safeParse({
      channel,
      format: values.get("format"),
      caption,
      media,
      scheduledAt: date.toISOString(),
      confirmedMediaRights: values.get("rights") === "on",
    });
    if (!checked.success) {
      setSubmitError(checked.error.issues[0]?.message ?? "Verifică datele.");
      return;
    }
    setSubmitError("");
    operation.mutate(async () => {
      await make({ data: checked.data });
      form.reset();
      toast.success("Draftul exact a fost trimis în coada de aprobare.");
    });
  };
  return (
    <section className="space-y-4 rounded-2xl border border-white/10 bg-slate-900/70 p-4 md:p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">
            {mode === "connections" ? (
              <>
                <Plug className="mr-2 inline" size={18} />
                Conexiuni API directe
              </>
            ) : (
              <>
                <CalendarDays className="mr-2 inline" size={18} />
                Calendar editorial
              </>
            )}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Importul citește până la 25 de postări recente pe rețea și 25 de programări Facebook.
            Rapoartele Metricool se actualizează separat.
          </p>
        </div>
        <button className={button} disabled={data.isFetching} onClick={() => void data.refetch()}>
          <RefreshCw size={15} />
          Reîncarcă starea
        </button>
      </header>
      {data.isError && (
        <p role="alert" className="text-sm text-rose-200">
          Datele conexiunilor nu sunt disponibile.
        </p>
      )}
      {mode === "connections" ? (
        <>
          {data.data && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-950/40 p-3">
              <p className="text-sm text-slate-300">
                <strong className="text-white">
                  {ready.length} din {connections.length}
                </strong>{" "}
                conturi pregătite pentru import direct
              </p>
              {canSync && ready.length > 0 && (
                <button
                  className={button}
                  disabled={operation.isPending}
                  onClick={() => synchronize(ready.map((c) => c.item))}
                >
                  <RefreshCw size={15} />
                  Sincronizează conturile verificate
                </button>
              )}
            </div>
          )}
          {data.isLoading && <p role="status">Se verifică starea conexiunilor…</p>}
          {data.data && (
            <div className="grid gap-3 lg:grid-cols-3">
              {connections.map(({ item, account, missing, ready, title, detail }) => (
                <article
                  key={item}
                  className="flex min-w-0 flex-col gap-3 rounded-xl border border-slate-700 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-white">{label[item]}</h3>
                    <span className={ready ? "text-xs text-emerald-300" : "text-xs text-amber-200"}>
                      {ready && <CheckCircle2 className="mr-1 inline" size={13} />}
                      {title}
                    </span>
                  </div>
                  <div className="space-y-1 break-words text-xs leading-5 text-slate-300">
                    <p>
                      {item === "facebook" ? "" : "@"}
                      {officialSocial[item].label}
                      {account?.externalId && ready ? " · " + account.externalId : ""}
                    </p>
                    {detail && <p className="text-amber-100">{detail}</p>}
                    {account?.verifiedAt && (
                      <p>Ultima verificare reușită · {time(account.verifiedAt)}</p>
                    )}
                    <p>
                      {account?.lastSyncedAt
                        ? "Ultimul import · " + time(account.lastSyncedAt)
                        : "Niciun import direct până acum"}
                    </p>
                    {account?.expiresAt && <p>Expirare · {time(account.expiresAt)}</p>}
                  </div>
                  <div className="mt-auto flex flex-wrap gap-2">
                    {canConnect &&
                      (missing ? (
                        <button
                          className={button}
                          disabled={operation.isPending}
                          onClick={() => openSetup(missing)}
                        >
                          Configurează accesul
                        </button>
                      ) : (
                        <button
                          className={button}
                          disabled={operation.isPending}
                          onClick={() =>
                            operation.mutate(async () => {
                              const result = await verify({ data: { channel: item } });
                              if (!result.connected) toast.error(socialMessage(result.error));
                              else
                                toast.success(
                                  label[item] + " · Identitate și permisiuni verificate",
                                );
                            })
                          }
                        >
                          Verifică
                        </button>
                      ))}
                    {ready && canSync && (
                      <button
                        className={button}
                        disabled={operation.isPending}
                        onClick={() => synchronize([item])}
                      >
                        Sincronizează
                      </button>
                    )}
                    {!canConnect && !ready && (
                      <p className="text-xs text-slate-400">
                        Configurarea necesită un administrator cu acces la integrări.
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
          {canConnect && (
            <details ref={setup} className="rounded-xl border border-slate-700 p-3">
              <summary className="cursor-pointer text-sm font-semibold text-slate-200">
                Acces securizat · Facebook, Instagram și Threads
              </summary>
              <form
                onSubmit={submitConnection}
                className="mt-3 grid gap-3 md:grid-cols-[1fr_2fr_auto]"
              >
                <label className="text-xs text-slate-300">
                  Acreditare
                  <select
                    ref={providerField}
                    name="provider"
                    onChange={(event) => {
                      const token = event.currentTarget.form?.elements.namedItem("token");
                      if (token instanceof HTMLInputElement) token.value = "";
                    }}
                    className={field}
                  >
                    <option value="meta_social">Acces la pagina Facebook și la Instagram</option>
                    <option value="meta_social_app">
                      Acces aplicație Meta · verificarea permisiunilor
                    </option>
                    <option value="threads_social">Acces Threads</option>
                    <option value="meta_webhook_secret">Meta App secret · semnătură webhook</option>
                    <option value="meta_webhook_verify">Meta webhook · token verificare</option>
                  </select>
                </label>
                <label className="text-xs text-slate-300">
                  Token
                  <input
                    autoComplete="off"
                    type="password"
                    name="token"
                    required
                    minLength={20}
                    maxLength={4096}
                    className={field}
                  />
                </label>
                <button className={`${button} self-end`} disabled={operation.isPending}>
                  Salvează securizat
                </button>
              </form>
              <p className="mt-2 text-xs text-slate-400">
                Callback webhook: https://cutiutamagica.eu/api/v1/webhooks/meta-social. Tokenurile
                sunt păstrate criptat în seiful existent. Verificarea confirmă contul și
                permisiunile înainte de publicare.
              </p>
            </details>
          )}
          <div className="rounded-xl bg-slate-950/60 p-3 text-sm text-slate-300">
            <p className="font-medium">Meta Commerce și Marketplace</p>
            <p className="mt-1 text-xs">
              Catalogul oficial folosește feedul comercial al magazinului. Listările Marketplace
              depind de eligibilitatea programului Marketplace Partner.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                className={button}
                href="https://business.facebook.com/commerce/1155045433900574/products?business_id=4351412681840128"
                target="_blank"
                rel="noreferrer"
              >
                Commerce Manager
              </a>
              <a
                className={button}
                href="https://cutiutamagica.eu/google-products.xml"
                target="_blank"
                rel="noreferrer"
              >
                Feed oficial
              </a>
              <a
                className={button}
                href="https://app.metricool.com/"
                target="_blank"
                rel="noreferrer"
              >
                Metricool · secundar
              </a>
            </div>
          </div>
        </>
      ) : (
        <>
          <details className="rounded-xl border border-slate-700 p-3">
            <summary className="cursor-pointer text-sm font-semibold text-amber-100">
              Adaugă o postare API
            </summary>
            <form onSubmit={submitDraft} className="mt-3 space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-xs text-slate-300">
                  Canal
                  <select
                    className={field}
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as NativeChannel)}
                  >
                    {nativeChannels.map((item) => (
                      <option key={item} value={item}>
                        {label[item]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-slate-300">
                  Format
                  <select name="format" className={field}>
                    <option value="post">Postare</option>
                    <option value="carousel">Carusel</option>
                    <option value="video">Video</option>
                    {channel !== "threads" && (
                      <>
                        <option value="reel">Reel</option>
                        <option value="story">Story</option>
                      </>
                    )}
                  </select>
                </label>
                <label className="text-xs text-slate-300">
                  Ora de publicare (locală)
                  <input className={field} type="datetime-local" name="date" required />
                </label>
              </div>
              <label className="block text-xs text-slate-300">
                Textul final
                <textarea
                  className={field}
                  name="caption"
                  rows={4}
                  maxLength={channel === "threads" ? 500 : 2200}
                />
              </label>
              <label className="block text-xs text-slate-300">
                Materiale publice · câte un URL pe rând
                <textarea
                  className={field}
                  name="media"
                  rows={3}
                  placeholder="https://cutiutamagica.eu/media/…"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-slate-300">
                  Tip material
                  <select name="mediaKind" className={field}>
                    <option value="image">Imagine JPEG/PNG</option>
                    <option value="video">Video MP4</option>
                  </select>
                </label>
                <label className="text-xs text-slate-300">
                  Text alternativ
                  <input className={field} name="alt" maxLength={300} />
                </label>
              </div>
              <label className="flex items-start gap-2 text-xs text-slate-300">
                <input type="checkbox" name="rights" required />
                Confirm că materialele au drepturi verificate și că plasamentul nu există deja în
                calendarul extern.
              </label>
              {submitError && (
                <p role="alert" className="text-sm text-rose-200">
                  {submitError}
                </p>
              )}
              <button disabled={operation.isPending} className={button}>
                Trimite spre aprobare
              </button>
              <p className="text-xs text-slate-400">
                Publicarea se execută după aprobările existente, în intervalul procesării orare. Un
                rezultat incert rămâne oprit pentru reconciliere.
              </p>
            </form>
          </details>
          <div className="flex gap-2">
            <label className="sr-only" htmlFor="calendar-channel">
              Filtrează canalul
            </label>
            <select
              id="calendar-channel"
              className={`${field} max-w-48`}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">Toate canalele</option>
              {[...nativeChannels, "tiktok"].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            {(data.data?.posts ?? [])
              .filter((post) => filter === "all" || post.provider === filter)
              .map((post) => (
                <article
                  key={post.id}
                  className="rounded-lg border border-slate-700 bg-slate-950/35 p-3"
                >
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400">
                    <span className="font-semibold text-amber-100">
                      {time(post.scheduledAt ?? post.publishedAt)}
                    </span>
                    <span>
                      {post.provider} · {post.format}
                    </span>
                    <span>
                      {post.delivery === "native_api"
                        ? "API direct"
                        : post.delivery === "external_import"
                          ? "Import platformă"
                          : "Flux existent"}
                    </span>
                    <span>{post.deliveryStatus ?? post.status}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-sm text-slate-200">
                    {post.caption}
                  </p>
                  {post.status === "published" &&
                    post.externalId &&
                    nativeChannels.includes(post.provider as NativeChannel) && (
                      <div className="mt-2">
                        <button
                          className={button}
                          disabled={operation.isPending}
                          onClick={() =>
                            operation.mutate(async () => {
                              setComments(await readActivity({ data: { postId: post.id } }));
                              setActivityPost(post.id);
                            })
                          }
                        >
                          Comentarii și răspunsuri
                        </button>
                        {activityPost === post.id && (
                          <div className="mt-2 space-y-2">
                            {comments.length ? (
                              comments.map((comment) => (
                                <div
                                  key={comment.id}
                                  className="rounded border border-white/10 p-2 text-xs text-slate-300"
                                >
                                  <p>{comment.text}</p>
                                  <p className="text-slate-500">{comment.time}</p>
                                </div>
                              ))
                            ) : (
                              <p className="text-xs text-slate-400">
                                Nu sunt comentarii disponibile.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  {post.delivery === "native_api" &&
                    ["review", "approved", "scheduled", "publishing"].includes(post.status) &&
                    (!post.deliveryStatus || post.deliveryStatus === "pending") && (
                      <button
                        className={`${button} mt-2`}
                        disabled={operation.isPending}
                        onClick={() => {
                          if (window.confirm("Anulezi această programare API?"))
                            operation.mutate(async () => {
                              await cancel({ data: { postId: post.id } });
                              toast.success("Programarea a fost anulată");
                            });
                        }}
                      >
                        Anulează programarea
                      </button>
                    )}
                  {post.errorCode && (
                    <p className="mt-1 text-xs text-rose-200">
                      {post.errorCode === "token_missing" || post.errorCode === "app_token_missing"
                        ? socialMessage(post.errorCode)
                        : post.errorMessage || socialMessage(post.errorCode)}
                    </p>
                  )}
                </article>
              ))}
          </div>
        </>
      )}
    </section>
  );
}
