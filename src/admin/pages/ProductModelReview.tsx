import { lazy, Suspense, useState } from "react";
import { toast } from "sonner";
const ProductModelViewer = lazy(() => import("@/components/product-model/ProductModelViewer"));
type ModelAsset = {
  id: string;
  title: string | null;
  version: number;
  marketing_approved: number;
  rights_status: string;
  public_access: number;
  status: string;
  tags_json: string;
};
const button =
  "min-h-10 rounded-lg border border-cyan-300/40 px-3 py-2 text-xs font-medium text-cyan-100 disabled:opacity-40";
export function ProductModelReview({
  product,
  models,
  cover,
  config,
  onChanged,
  upload,
}: {
  product: { id: string; name: string };
  models: ModelAsset[];
  cover: { id: string; url: string } | null;
  config: (Record<string, string | number | null> & { frames?: unknown[] }) | null;
  onChanged: () => Promise<unknown>;
  upload: React.ReactNode;
}) {
  const [selection, setSelection] = useState(
      String(config?.primary_media_id ?? models[0]?.id ?? ""),
    ),
    [busy, setBusy] = useState(false),
    [confirmed, setConfirmed] = useState(false);
  const model = models.find((m) => m.id === selection) ?? models[0];
  async function request(url: string, body: unknown) {
    const response = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = (await response.json()) as { error?: { message?: string } };
    if (!response.ok) throw new Error(result.error?.message ?? "Configurația nu poate fi salvată.");
  }
  async function save(action: "approve" | "publish" | "hide") {
    if (!model) return;
    setBusy(true);
    try {
      const settings = {
        section: "spin360",
        expectedVersion: Number(config?.version ?? 0),
        enabled: action === "publish",
        spinType: "glb_model",
        coverMediaId: cover?.id ?? null,
        primaryMediaId: model.id,
        frameMediaIds: [],
        status: "ready",
      };
      if (action === "hide")
        await request(`/api/v1/admin/products/${product.id}/experience`, settings);
      await request(`/api/v1/admin/media/${model.id}`, {
        expectedVersion: model.version,
        marketingApproved: action !== "hide",
        publicAccess: action === "publish",
        status: action === "publish" ? "active" : "draft",
      });
      if (action !== "hide")
        await request(`/api/v1/admin/products/${product.id}/experience`, settings);
      await onChanged();
      setConfirmed(false);
      toast.success(
        action === "publish"
          ? "Modelul aprobat apare la finalul galeriei."
          : action === "approve"
            ? "Model aprobat vizual; publicarea și drepturile rămân separate."
            : "Model ascuns din galerie.",
      );
    } catch (error) {
      await onChanged();
      toast.error(error instanceof Error ? error.message : "Modelul nu poate fi salvat.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4 rounded-xl border border-cyan-300/20 bg-[#101a2c] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">Modelul 3D al acestei cutiuțe</h2>
          <p className="mt-1 text-xs text-slate-400">
            Revizuiește pe desktop și mobil. Fotografiile rămân primele; modelul public aprobat va
            fi ultimul element din galerie.
          </p>
        </div>
        {upload}
      </div>
      {model ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,1fr)]">
          <Suspense
            fallback={
              <div className="aspect-square" role="status">
                Se încarcă previzualizarea…
              </div>
            }
          >
            <ProductModelViewer
              key={model.id}
              url={`/api/v1/admin/media/${model.id}/content`}
              poster={cover?.url}
              title={product.name}
            />
          </Suspense>
          <div className="space-y-4 text-sm text-slate-300">
            <label className="block text-xs">
              Versiunea modelului
              <select
                className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-950 p-3 text-white"
                value={model.id}
                onChange={(event) => {
                  setSelection(event.target.value);
                  setConfirmed(false);
                }}
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title ?? m.id}
                  </option>
                ))}
              </select>
            </label>
            <p className="rounded-lg border border-amber-300/20 p-3 text-xs leading-5 text-amber-100">
              Ciornă construită din fotografiile catalogului. Dimensiunile de randare nu sunt
              măsurători validate. Fețele care nu apar în fotografii, baza și îmbinările trebuie
              verificate pe produs înainte de aprobare; nu sunt reproduceri certificate 1:1.
            </p>
            <p className="text-xs">
              Aprobare vizuală:{" "}
              <strong>{model.marketing_approved ? "aprobat" : "în așteptare"}</strong>
              <br />
              Drepturi:{" "}
              <strong>{model.rights_status === "cleared" ? "verificate" : "de verificat"}</strong>
              <br />
              În galerie:{" "}
              <strong>
                {config?.enabled && config?.primary_media_id === model.id ? "da" : "nu"}
              </strong>
            </p>
            <label className="flex gap-2 text-xs leading-5">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              Am verificat capacul, corpul, gravurile, mecanismul și rotirea; sunt de acord cu
              fidelitatea modelului.
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                className={button}
                disabled={busy || !confirmed}
                onClick={() => void save("approve")}
              >
                Aprobă vizual
              </button>
              <button
                className={button}
                disabled={busy || !confirmed || model.rights_status !== "cleared"}
                onClick={() => void save("publish")}
              >
                Aprobă și afișează în galerie
              </button>
              <button
                className={button}
                disabled={busy || !config?.enabled}
                onClick={() => void save("hide")}
              >
                Ascunde din galerie
              </button>
            </div>
            {model.rights_status !== "cleared" && (
              <p className="text-xs leading-5 text-slate-400">
                Publicarea necesită și verificarea drepturilor fișierului. Aprobarea vizuală nu
                înlocuiește licența pentru marcă, ilustrație sau muzică. Documentele pregătite sunt
                în fila Documente.
              </p>
            )}
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-400">
          Niciun model GLB încărcat. Fișierul este păstrat privat până la aprobare.
        </p>
      )}
    </section>
  );
}
