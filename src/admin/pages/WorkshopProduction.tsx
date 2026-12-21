import { workshopRequest } from "../workshop-request";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { WorkshopUnit, UnitSnapshot } from "@/lib/workshop-dossier";
const stages = {
  validation: "Validare producție",
  graphics: "Pregătire grafică",
  print: "Imprimare",
  assembly: "Asamblare",
  checked: "Verificată",
  packed: "Ambalată",
  shipped: "Expediată",
  returned: "Returnată",
  blocked: "Blocată intern",
};
export function WorkshopProduction({ orderId }: { orderId?: string } = {}) {
  const [search, setSearch] = useState(""),
    [query, setQuery] = useState(""),
    [notice, setNotice] = useState(""),
    cache = useQueryClient();
  const list = useQuery({
    queryKey: ["studio-production", orderId, query],
    queryFn: () =>
      workshopRequest<WorkshopUnit[]>(
        `production?${new URLSearchParams(orderId ? { orderId } : { q: query })}`,
      ),
  });
  async function stage(u: WorkshopUnit, value: string) {
    try {
      await workshopRequest("production", {
        action: "stage",
        serial: u.id,
        stage: value,
        note: "",
        previous: u.previous,
      });
      await cache.invalidateQueries({ queryKey: ["studio-production"] });
    } catch (e) {
      setNotice(String(e));
    }
  }
  const [picked, setPicked] = useState<string[]>([]),
    [format, setFormat] = useState("photo");
  async function pdf(u: WorkshopUnit, preview: boolean) {
    const tab = preview ? window.open("about:blank", "_blank") : null;
    if (tab) tab.opener = null;
    try {
      const files = await (await import("@/lib/workshop-dossier")).unitFiles(u);
      const bytes = files[format + ".pdf"];
      if (!bytes) throw Error("Materialul nu este disponibil pentru acest exemplar.");
      const url = URL.createObjectURL(
        new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
      );
      if (tab) tab.location.href = url;
      else {
        const a = document.createElement("a");
        a.href = url;
        a.download = u.serial_code + "-" + format + ".pdf";
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch (e) {
      tab?.close();
      setNotice(String(e));
    }
  }
  async function batch() {
    try {
      const bytes = await (
        await import("@/lib/workshop-dossier")
      ).batchZip((list.data ?? []).filter((u) => picked.includes(u.id)));
      const url = URL.createObjectURL(
        new Blob([new Uint8Array(bytes)], { type: "application/zip" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = orderId && list.data?.[0] ? list.data[0].order_number + "-A4.zip" : "lot-A4.zip";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) {
      setNotice(String(e));
    }
  }
  async function download(u: WorkshopUnit) {
    try {
      const { dossierZip } = await import("@/lib/workshop-dossier");
      const bytes = await dossierZip(u),
        url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/zip" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = u.serial_code + ".zip";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setNotice("Dosarul a fost generat.");
    } catch (e) {
      setNotice(String(e));
    }
  }
  return (
    <section className="space-y-3 rounded-xl border border-white/10 bg-[#0c1625] p-3">
      <h3 className="text-sm font-semibold">Exemplare și documente de producție</h3>
      {!orderId && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(search.trim().split("/").pop() ?? "");
          }}
        >
          <label>
            Comandă, Magic ID sau link QR{" "}
            <input
              className="rounded bg-slate-800 p-2"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>{" "}
          <button className="rounded border p-2">Caută</button>
        </form>
      )}
      {list.data?.length ? (
        <div className="flex flex-wrap gap-3">
          <label>
            Document
            <select
              className="bg-slate-800"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
            >
              <option value="photo">Imagini de capac</option>
              <option value="label">Etichete QR</option>
              <option value="paper">Magic Guide</option>
              <option value="card">Certificat</option>
            </select>
          </label>
          {picked.length > 0 && (
            <button onClick={() => void batch()}>Exportă lotul A4 ({picked.length})</button>
          )}
        </div>
      ) : null}
      {list.isPending ? (
        <p role="status" className="text-sm text-slate-400">
          Se încarcă exemplarele…
        </p>
      ) : list.isError ? (
        <p role="alert">
          Exemplarele nu au putut fi încărcate.{" "}
          <button className="underline" onClick={() => void list.refetch()}>
            Reîncearcă
          </button>
        </p>
      ) : list.data?.length === 0 ? (
        <p className="text-sm text-slate-400">
          {orderId
            ? "Exemplarele vor apărea aici când comanda intră în producție."
            : "Nu sunt exemplare pentru această selecție."}
        </p>
      ) : null}
      {list.data?.map((u) => {
        const s = JSON.parse(u.snapshot) as UnitSnapshot;
        return (
          <details key={u.id} className="rounded border p-3">
            <summary>
              {Boolean(u.priority) && (
                <strong className="mr-2 text-amber-300">Prioritate atelier</strong>
              )}
              {!orderId && (
                <>
                  {s.standard ? "Standard" : "Personalizată"} · {u.order_number} ·{" "}
                </>
              )}
              {u.serial_code} · {stages[u.stage as keyof typeof stages]}
            </summary>
            <label>
              <input
                type="checkbox"
                checked={picked.includes(u.id)}
                onChange={(e) =>
                  setPicked(
                    e.target.checked ? [...picked, u.id] : picked.filter((id) => id !== u.id),
                  )
                }
              />{" "}
              Include în lotul de imprimare
            </label>
            <p>
              {s.product} · {s.finish} · {s.melody}
            </p>
            {!s.standard && (
              <section
                className="mt-2 rounded border border-slate-700 p-3 space-y-2"
                aria-label="Specificația aprobată de client"
              >
                <strong>Specificația aprobată de client</strong>
                <p>
                  Revizie{" "}
                  {s.draftRevision ?? s.approvalId?.slice(0, 8).toUpperCase() ?? "confirmată"} ·
                  profil fizic {s.version ?? "nespecificat"} · {s.total / 100} lei/exemplar
                </p>
                <p>
                  Finisaj {s.finish} · {s.profile?.tone} · {s.melody}
                </p>
                {(["inside", "outside"] as const).map((side) => {
                  const id = s[side],
                    crop = side === "inside" ? s.insideCrop : s.outsideCrop;
                  const design = s.designs?.find(
                    (d) => d.id === (side === "inside" ? s.insideDesign : s.outsideDesign),
                  );
                  return id || design ? (
                    <figure key={side} className="inline-block max-w-[220px] mr-3 align-top">
                      <figcaption>
                        {side === "inside" ? "Capac interior" : "Capac exterior"}
                      </figcaption>
                      <img
                        className="w-full rounded object-contain"
                        src={id ? `/api/v1/admin/workshop/images/${id}` : design?.url}
                        alt="Încadrare aprobată"
                        referrerPolicy="no-referrer"
                      />
                      {crop && (
                        <p className="text-xs">
                          Zoom {crop.zoom} · rotație {crop.angle}° · poziție {crop.x}, {crop.y}
                        </p>
                      )}
                    </figure>
                  ) : null;
                })}
                <p>Opțiuni: {s.extras.map((e) => e.name).join(", ") || "—"}</p>
                {s.measured !== 1 && (
                  <p role="status" className="text-amber-200">
                    Profil fizic neverificat. Documentul nu este gata pentru imprimare.
                  </p>
                )}
              </section>
            )}
            {u.printState && (
              <p>
                Documente ·{" "}
                {
                  {
                    pending: "în așteptare",
                    running: "în pregătire",
                    done: "arhivate",
                    blocked: "necesită pregătire",
                  }[u.printState]
                }{" "}
                {u.printNote}
              </p>
            )}
            {u.printState === "blocked" && (
              <button
                onClick={async () => {
                  try {
                    await workshopRequest("production", { action: "retryPrint", serial: u.id });
                    await cache.invalidateQueries({ queryKey: ["studio-production"] });
                  } catch (e) {
                    setNotice(String(e));
                  }
                }}
              >
                Reia pregătirea documentelor
              </button>
            )}
            {u.archive && u.archive !== "[]" && (
              <details>
                <summary>Documente arhivate</summary>
                <ul>
                  {(JSON.parse(u.archive) as { revision: number; material: string }[]).map(
                    (doc) => (
                      <li key={doc.revision + doc.material}>
                        <a
                          href={
                            "/api/v1/admin/workshop/documents/" +
                            u.id +
                            "/" +
                            doc.revision +
                            "/" +
                            doc.material
                          }
                          download
                        >
                          {
                            (
                              {
                                photo: "Fotografii",
                                label: "Etichete",
                                paper: "Ghid",
                                card: "Certificat",
                              } as Record<string, string>
                            )[doc.material]
                          }{" "}
                          · revizia {doc.revision}
                        </a>
                      </li>
                    ),
                  )}
                </ul>
              </details>
            )}
            <p>{[s.sku, s.internalCode].filter(Boolean).join(" · ")}</p>
            <p>
              {s.extras
                .map((e) => [e.name, e.sku || e.code].filter(Boolean).join(" · "))
                .join(", ")}
            </p>
            <p>
              {s.insideBrief} {s.outsideBrief}
            </p>
            {[
              ["Interior", s.inside],
              ["Exterior", s.outside],
              ["Original pentru restaurare", s.original],
            ].map(([label, id]) =>
              id ? (
                <a
                  className="mr-3 underline"
                  key={label}
                  href={"/api/v1/admin/workshop/images/" + id}
                  target="_blank"
                  rel="noreferrer"
                >
                  {label}
                </a>
              ) : null,
            )}
            {(["inside", "outside"] as const)
              .filter(
                (side) =>
                  !s.standard &&
                  (side === "inside" || s.extras.some((e) => e.id === "studio-exterior")),
              )
              .map((side) => (
                <label key={side} className="my-2 block">
                  Grafică pregătită · {side === "inside" ? "interior" : "exterior"}
                  <input
                    type="file"
                    accept="image/png"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const r = await fetch(
                          "/api/v1/admin/workshop/production/" + u.id + "/" + side,
                          { method: "POST", headers: { "content-type": "image/png" }, body: f },
                        );
                        if (!r.ok) throw Error(((await r.json()) as { error: string }).error);
                        await cache.invalidateQueries({ queryKey: ["studio-production"] });
                        setNotice("Versiune de producție salvată.");
                      } catch (err) {
                        setNotice(String(err));
                      }
                    }}
                  />
                </label>
              ))}
            <div className="flex flex-wrap gap-3">
              <a href={"/magic-id/" + u.public_token} target="_blank" rel="noreferrer">
                Pagina Magic ID
              </a>
              <label>
                Etapă{" "}
                <select
                  className="bg-slate-800"
                  value={u.stage}
                  onChange={(e) => void stage(u, e.target.value)}
                >
                  {Object.entries(stages).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <button onClick={() => void pdf(u, true)}>Previzualizează și imprimă PDF</button>
              <button onClick={() => void pdf(u, false)}>Descarcă documentul</button>
              <button onClick={() => void download(u)}>Descarcă dosarul ZIP</button>
            </div>
          </details>
        );
      })}
      <p role="status">{notice}</p>
    </section>
  );
}
