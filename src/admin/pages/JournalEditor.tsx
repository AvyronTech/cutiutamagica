import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { journalDraftSchema } from "@/features/journal/editorial-contracts";
import { getJournalDrafts } from "@/lib/journal-editorial.functions";
import { journalCtaProblem, journalServices } from "@/features/journal/cta";
import type { JournalCopy, JournalBlock, JournalCta } from "@/features/journal/types";
import { JournalCommentModeration } from "./JournalCommentModeration";
const input =
  "mt-1 min-h-10 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-slate-100";
const button =
  "rounded-lg border border-amber-200/30 px-3 py-2 text-sm font-medium text-amber-100 hover:bg-amber-200/10 disabled:opacity-50";
const fields = [
  ["slug", "Adresă URL (slug)"],
  ["title", "Titlu H1"],
  ["seoTitle", "Titlu SEO / preview"],
  ["description", "Descriere SEO / preview"],
  ["summary", "Rezumat pentru card"],
  ["intro", "Introducere"],
  ["heroAlt", "Descriere alternativă a imaginii"],
  ["heroCaption", "Legendă imagine"],
  ["shareText", "Text pentru distribuire"],
] as const;
const ctaFields = [
  ["eyebrow", "Supratitlu"],
  ["title", "Titlu recomandare"],
  ["text", "Descriere"],
  ["label", "Text buton"],
] as const;
const bodyText = (blocks: JournalBlock[]) =>
  blocks
    .map((block) =>
      block.type === "h2"
        ? `## ${block.text}`
        : block.type === "p" || block.type === "note"
          ? block.text
          : block.type === "list"
            ? block.items.join("\n")
            : block.type === "facts"
              ? block.items.map((i) => `${i.label}: ${i.value}`).join("\n")
              : block.caption,
    )
    .join("\n\n");
async function jpeg(file: File, cover: boolean) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = cover ? Math.min(1, 3840 / Math.max(bitmap.width, bitmap.height)) : 1;
    const canvas = document.createElement("canvas");
    canvas.width = cover ? Math.round(bitmap.width * scale) : 1200;
    canvas.height = cover ? Math.round(bitmap.height * scale) : 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Imaginea nu poate fi procesată.");
    const factor = Math.max(canvas.width / bitmap.width, canvas.height / bitmap.height);
    const width = bitmap.width * factor,
      height = bitmap.height * factor;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.94),
    );
    if (!blob) throw new Error("Imaginea nu poate fi salvată.");
    return new File([blob], cover ? "cover.jpg" : "share.jpg", { type: "image/jpeg" });
  } finally {
    bitmap.close();
  }
}
export default function JournalEditor({ onSaved }: { onSaved?: () => void }) {
  const get = useServerFn(getJournalDrafts);
  const client = useQueryClient();
  const data = useQuery({
    queryKey: ["admin", "journal-editorial"],
    queryFn: () => get(),
    retry: false,
    staleTime: 30_000,
  });
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cta, setCta] = useState<JournalCta>({ kind: "workshop" });
  const ctaProblem = journalCtaProblem(cta, data.data?.products ?? []);
  const entry = data.data?.drafts.find((item) => item.id === selected);
  const article = entry?.article;
  const formCopy = (form: FormData, lang: "ro" | "en") => ({
    ...Object.fromEntries(fields.map(([key]) => [key, String(form.get(`${lang}-${key}`) ?? "")])),
    body: String(form.get(`${lang}-body`) ?? ""),
    cta: Object.fromEntries(
      ctaFields.map(([key]) => [key, String(form.get(`${lang}-cta-${key}`) ?? "")]),
    ),
  });
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const publish =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "publish";
    try {
      const sources = String(form.get("sources") ?? "")
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const [label, url] = line.split("|").map((value) => value.trim());
          return { label, url };
        });
      if (publish && ctaProblem) throw new Error(ctaProblem);
      const draft = journalDraftSchema.parse({
        id: entry?.id,
        revision: entry?.revision,
        theme: form.get("theme"),
        tone: form.get("tone"),
        cta,
        copy: { ro: formCopy(form, "ro"), en: formCopy(form, "en") },
        sources,
        publish,
        rightsConfirmed: form.get("rights") === "on",
      });
      const cover = form.get("cover");
      const share = form.get("share");
      const payload = new FormData();
      payload.set("article", JSON.stringify(draft));
      if (cover instanceof File && cover.size) payload.set("cover", await jpeg(cover, true));
      const source =
        share instanceof File && share.size
          ? share
          : cover instanceof File && cover.size
            ? cover
            : null;
      if (source) payload.set("share", await jpeg(source, false));
      const response = await fetch("/api/v1/admin/journal", {
        method: "POST",
        body: payload,
        credentials: "same-origin",
      });
      const result = (await response.json()) as { data?: { id: string }; error?: string };
      if (!response.ok || !result.data)
        throw new Error(result.error ?? "Articolul nu a putut fi salvat.");
      setSelected(result.data.id);
      toast.success(publish ? "Articol publicat în RO și EN" : "Ciornă salvată");
      await client.invalidateQueries({ queryKey: ["admin", "journal-editorial"] });
      await client.invalidateQueries({ queryKey: ["admin", "storefront-experiences"] });
      onSaved?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verifică datele articolului.");
    } finally {
      setBusy(false);
    }
  }
  if (data.isError)
    return (
      <p role="alert" className="text-sm text-rose-200">
        Editorul necesită permisiunea marketing.write.
      </p>
    );
  if (data.isPending) return <p className="text-sm text-slate-300">Se încarcă editorul…</p>;
  return (
    <section
      id="journal-editor"
      className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-4 text-slate-100"
    >
      <header>
        <h2 className="text-lg font-semibold">Redacția Jurnalului</h2>
        <p className="mt-1 text-sm text-slate-400">
          Ciorne, versiuni bilingve, copertă și previzualizare. Publicarea actualizează automat
          documentele de indexare.
        </p>
      </header>
      <JournalCommentModeration />
      {Boolean(data.data?.legacyCtaIssues.length) && (
        <div className="text-sm text-amber-200" role="status">
          <p>Destinații de verificat în articolele editoriale existente (gestionate în cod)</p>
          <ul className="list-disc pl-5">
            {data.data?.legacyCtaIssues.map((issue) => (
              <li key={issue.id}>
                {issue.title} — {issue.problem}
              </li>
            ))}
          </ul>
        </div>
      )}
      <label className="block text-xs">
        Articol
        <select
          className={input}
          value={selected}
          onChange={(e) => {
            setSelected(e.target.value);
            setCta(
              data.data?.drafts.find((a) => a.id === e.target.value)?.article.cta ?? {
                kind: "workshop",
              },
            );
          }}
        >
          <option value="">Articol nou</option>
          {data.data?.drafts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.status === "published" ? "Publicat" : "Ciornă"} · {a.article.copy.ro.title}
            </option>
          ))}
        </select>
      </label>
      <form className="space-y-4" onSubmit={submit} key={`${selected}:${entry?.revision ?? 0}`}>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs">
            Temă
            <select name="theme" className={input} defaultValue={article?.theme ?? "atelier"}>
              <option value="povesti">Povești</option>
              <option value="atelier">Atelier</option>
              <option value="magazin">Magazin</option>
              <option value="colectii">Colecții</option>
            </select>
          </label>
          <label className="text-xs">
            Atmosferă
            <select name="tone" className={input} defaultValue={article?.tone ?? "workshop"}>
              {["winter", "kitten", "sunshine", "workshop", "delivery", "pumpkin"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            Destinație comercială
            <select
              className={input}
              value={cta.kind}
              onChange={(e) => {
                const kind = e.target.value as JournalCta["kind"];
                setCta(
                  kind === "product"
                    ? { kind, productId: "" }
                    : kind === "service"
                      ? { kind, serviceId: "" }
                      : { kind },
                );
              }}
            >
              <option value="workshop">Personalizează Cutiuța</option>
              <option value="delivery">Livrare</option>
              <option value="product">Produs</option>
              <option value="service">Alt serviciu</option>
            </select>
          </label>
          {cta.kind === "product" && (
            <label className="text-xs">
              Produs
              <select
                name="productId"
                className={input}
                value={cta.productId}
                onChange={(event) => setCta({ kind: "product", productId: event.target.value })}
              >
                <option value="">Selectează</option>
                {cta.productId && !data.data?.products.some((p) => p.slug === cta.productId) && (
                  <option value={cta.productId}>
                    Produs indisponibil public ({cta.productId})
                  </option>
                )}
                {data.data?.products.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {cta.kind === "service" && (
            <label className="text-xs">
              Serviciu
              <select
                className={input}
                value={cta.serviceId}
                onChange={(event) => setCta({ kind: "service", serviceId: event.target.value })}
              >
                <option value="">Selectează</option>
                {cta.serviceId &&
                  !journalServices.some((service) => service.id === cta.serviceId) && (
                    <option value={cta.serviceId}>Serviciu indisponibil ({cta.serviceId})</option>
                  )}
                {journalServices.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {ctaProblem && (
          <p role="status" className="text-sm text-amber-200">
            {ctaProblem}{" "}
            {entry?.status === "published"
              ? "Alege o destinație validă pentru actualizarea articolului."
              : "Ciorna poate fi salvată."}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs">
            Copertă articol (minim 1200px)
            <input
              type="file"
              name="cover"
              accept="image/jpeg,image/png,image/webp"
              className={input}
              required={!article}
            />
          </label>
          <label className="text-xs">
            Imagine separată de distribuire (opțional)
            <input
              type="file"
              name="share"
              accept="image/jpeg,image/png,image/webp"
              className={input}
            />
          </label>
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {(["ro", "en"] as const).map((lang) => {
            const copy: JournalCopy | undefined = article?.copy[lang];
            return (
              <fieldset
                key={lang}
                className="min-w-0 space-y-3 rounded-xl border border-slate-700 p-3"
              >
                <legend className="px-2 text-sm font-semibold text-amber-100">
                  {lang === "ro" ? "Română" : "English"}
                </legend>
                {fields.map(([key, label]) => (
                  <label key={key} className="block text-xs">
                    {label}
                    <input
                      className={input}
                      name={`${lang}-${key}`}
                      defaultValue={copy?.[key] ?? ""}
                      required
                      readOnly={key === "slug" && entry?.status === "published"}
                    />
                  </label>
                ))}
                <label className="block text-xs">
                  Articol · ## pentru subtitluri, paragrafe separate prin rând liber
                  <textarea
                    className={input}
                    rows={12}
                    name={`${lang}-body`}
                    defaultValue={copy ? bodyText(copy.body) : ""}
                    required
                  />
                </label>
                {ctaFields.map(([key, label]) => (
                  <label className="block text-xs" key={key}>
                    {label}
                    <input
                      className={input}
                      name={`${lang}-cta-${key}`}
                      defaultValue={copy?.cta[key] ?? ""}
                      required
                    />
                  </label>
                ))}
              </fieldset>
            );
          })}
        </div>
        <label className="block text-xs">
          Surse (opțional, denumire | URL pe fiecare rând)
          <textarea
            className={input}
            name="sources"
            rows={3}
            defaultValue={article?.sources?.map((s) => `${s.label} | ${s.url}`).join("\n")}
          />
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="rights" required />
          Confirm drepturile imaginilor și verificarea editorială a textului.
        </label>
        {error && (
          <p role="alert" className="text-sm text-rose-200">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          {entry?.status !== "published" && (
            <button value="draft" className={button} disabled={busy}>
              Salvează ciorna
            </button>
          )}
          <button
            value="publish"
            className="rounded-lg bg-amber-200 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50"
            disabled={busy}
          >
            {entry?.status === "published" ? "Publică actualizarea" : "Publică articolul RO/EN"}
          </button>
        </div>
      </form>
    </section>
  );
}
