import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  profileFields,
  profileShape,
  type WorkshopCatalog,
  type WorkshopBody,
} from "@/lib/workshop";
async function download(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function WorkshopProfiles() {
  const query = useQuery({
    queryKey: ["admin", "workshop"],
    queryFn: async () => {
      const r = await fetch("/api/v1/admin/workshop");
      if (!r.ok) throw Error();
      return ((await r.json()) as { data: WorkshopCatalog }).data;
    },
  });
  const cache = useQueryClient(),
    [slug, setSlug] = useState("kitten"),
    [newSlug, createFor] = useState(""),
    [message, setMessage] = useState(""),
    [labelW, setLabelW] = useState(48),
    [labelH, setLabelH] = useState(24);
  const catalog = query.data,
    body = catalog?.bodies.find((b) => b.slug === slug) ?? catalog?.bodies[0];
  async function pdf(brand: boolean) {
    try {
      const engine = await import("@/lib/workshop-print");
      if (!brand) await download(await engine.calibrationPdf(), "Canon-TS705a-calibrare-A4.pdf");
      else {
        const r = await fetch("/icon-192.png");
        if (!r.ok) throw Error("Sigla nu este disponibilă.");
        const result = await engine.printSheets(
          [{ id: "Brand QR", type: "brand", width: labelW, height: labelH, material: "label" }],
          new Uint8Array(await r.arrayBuffer()),
        );
        await download(result.get("label")!, "Cutiuta-Magica-eticheta-brand-A4.pdf");
      }
      setMessage("PDF pregătit pentru descărcare.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Export indisponibil.");
    }
  }
  return (
    <section className="space-y-4 rounded-2xl border border-white/15 bg-slate-900 p-5">
      <h2 className="text-xl font-semibold">Profiluri tehnice și imprimare</h2>
      {body && catalog ? (
        <>
          <label>
            Corp fizic{" "}
            <select
              className="bg-slate-800 p-2"
              value={body.slug}
              onChange={(e) => setSlug(e.target.value)}
            >
              {catalog.bodies.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Profil pentru alt produs
            <select
              className="bg-slate-800 p-2"
              value={newSlug}
              onChange={(e) => createFor(e.target.value)}
            >
              <option value="">Alege un produs</option>
              {catalog.unprofiled?.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          {newSlug && (
            <p>
              Completează măsurătorile noului corp. Formularul pornește de la geometria profilului
              selectat.
            </p>
          )}
          <ProfileForm
            key={newSlug || body.slug + body.version}
            body={newSlug ? { ...body, slug: newSlug, version: 0, measured: 0 } : body}
            saved={async () => {
              if (newSlug) {
                setSlug(newSlug);
                createFor("");
              }
              await cache.invalidateQueries({ queryKey: ["admin", "workshop"] });
              await cache.invalidateQueries({ queryKey: ["workshop-catalog"] });
            }}
          />
        </>
      ) : (
        <p>
          {query.isLoading
            ? "Se încarcă profilurile…"
            : "Profilurile nu sunt disponibile pentru acest cont."}
        </p>
      )}
      <fieldset className="space-y-2">
        <legend>Canon PIXMA TS705a · A4</legend>
        <p>
          Imprimă la 100% și măsoară riglele pe ambele axe. Dimensiunile etichetei se stabilesc după
          măsurarea corpului.
        </p>
        <button className="rounded border p-2" onClick={() => void pdf(false)}>
          Descarcă foaia de calibrare
        </button>
        <div className="flex flex-wrap gap-3">
          <label>
            Lățime etichetă (mm){" "}
            <input
              className="w-16 bg-slate-800"
              type="number"
              value={labelW}
              onChange={(e) => setLabelW(Number(e.target.value))}
            />
          </label>
          <label>
            Înălțime (mm){" "}
            <input
              className="w-16 bg-slate-800"
              type="number"
              value={labelH}
              onChange={(e) => setLabelH(Number(e.target.value))}
            />
          </label>
          <button className="rounded border p-2" onClick={() => void pdf(true)}>
            Descarcă eticheta de brand
          </button>
        </div>
      </fieldset>
      <p role="status">{message}</p>
    </section>
  );
}
function ProfileForm({ body, saved }: { body: WorkshopBody; saved: () => Promise<void> }) {
  const [p, edit] = useState(body.profile),
    [measured, setMeasured] = useState(!!body.measured),
    [message, status] = useState(""),
    [busy, setBusy] = useState(false);
  const changed = (v: typeof p) => {
    edit(v);
    setMeasured(false);
  };
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!profileShape.safeParse(p).success) {
          status("Verifică geometria și suprafețele.");
          return;
        }
        setBusy(true);
        try {
          const r = await fetch("/api/v1/admin/workshop", {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ slug: body.slug, version: body.version, profile: p, measured }),
          });
          if (!r.ok) throw Error(((await r.json()) as { error: string }).error);
          await saved();
        } catch (e) {
          status(e instanceof Error ? e.message : "Salvare indisponibilă.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <p>
        Versiunea {body.version} ·{" "}
        {body.measured ? "Măsurat în atelier" : "Estimare pentru vizualizare"}
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {(Object.keys(profileFields) as (keyof typeof profileFields)[]).map((k) => (
          <label key={k}>
            {profileFields[k]} ({k === "opening" ? "°" : "mm"})
            <input
              className="block w-full rounded bg-slate-800 p-1"
              required
              type="number"
              step=".1"
              value={p[k] ?? ""}
              onChange={(e) => changed({ ...p, [k]: Number(e.target.value) })}
            />
          </label>
        ))}
        <label>
          Mesaj pe eticheta de brand
          <input
            maxLength={55}
            value={p.labelMessage ?? ""}
            onChange={(e) => changed({ ...p, labelMessage: e.target.value })}
          />
        </label>
        <label>
          Poziție QR pe etichetă
          <select
            value={p.labelQrSide ?? "left"}
            onChange={(e) => changed({ ...p, labelQrSide: e.target.value as "left" | "right" })}
          >
            <option value="left">Stânga</option>
            <option value="right">Dreapta</option>
          </select>
        </label>
        <label>
          Cerneală text etichetă
          <select
            value={p.labelInk ?? "walnut"}
            onChange={(e) =>
              changed({ ...p, labelInk: e.target.value as "walnut" | "navy" | "black" })
            }
          >
            <option value="walnut">Nuc</option>
            <option value="navy">Bleumarin</option>
            <option value="black">Negru</option>
          </select>
        </label>
        <label>
          Font etichetă
          <select
            value={p.labelFont ?? "sans"}
            onChange={(e) => changed({ ...p, labelFont: e.target.value as "sans" | "serif" })}
          >
            <option value="sans">Helvetica</option>
            <option value="serif">Times</option>
          </select>
        </label>
        <label>
          Finisaj
          <input
            className="block w-full bg-slate-800 p-1"
            value={p.finish}
            onChange={(e) => changed({ ...p, finish: e.target.value })}
          />
        </label>
        {(
          [
            ["material", "Material"],
            ["hinge", "Tip balama"],
            ["adhesive", "Adeziv compatibil"],
            ["assembly", "Instrucțiuni interne de asamblare"],
          ] as const
        ).map(([field, label]) => (
          <label key={field}>
            {label}
            <input
              className="block w-full bg-slate-800 p-1"
              value={p[field] ?? ""}
              onChange={(e) => changed({ ...p, [field]: e.target.value })}
            />
          </label>
        ))}
        {(
          [
            ["corners", "Rază colț (mm)"],
            ["tolerance", "Toleranță de tăiere (mm)"],
            ["weight", "Greutate (g)"],
            ["roughness", "Rugozitate material 3D"],
          ] as const
        ).map(([field, label]) => (
          <label key={field}>
            {label}
            <input
              className="block w-full bg-slate-800 p-1"
              type="number"
              step=".01"
              value={p[field] ?? ""}
              onChange={(e) =>
                changed({ ...p, [field]: e.target.value ? Number(e.target.value) : undefined })
              }
            />
          </label>
        ))}
        <label>
          Manivelă
          <select
            className="block bg-slate-800 p-1"
            value={p.crankSide ?? "right"}
            onChange={(e) => changed({ ...p, crankSide: e.target.value as "left" | "right" })}
          >
            <option value="right">Dreapta</option>
            <option value="left">Stânga</option>
          </select>
        </label>
        <label>
          Nuanță de referință
          <input
            className="block"
            type="color"
            value={p.tone}
            onChange={(e) => changed({ ...p, tone: e.target.value })}
          />
        </label>
      </div>
      <label className="block">
        <input type="checkbox" checked={measured} onChange={(e) => setMeasured(e.target.checked)} />{" "}
        Am verificat fizic dimensiunile acestei versiuni.
      </label>
      <button disabled={busy} className="rounded border p-2">
        Salvează versiunea
      </button>
      <span role="status">{message}</span>
    </form>
  );
}
