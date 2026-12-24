import { useEffect, useRef, useState } from "react";
import type { PrintProfile } from "@/lib/workshop-print";
export type StockMaterial = {
  id: string;
  code: string;
  name: string;
  unit: string;
  on_hand: number;
  reserved: number;
  version: number;
};
export type Recipe = { material_id: string; subject: string; units: number };
const field = "block w-full rounded bg-slate-800 p-2";
export function WorkshopMaterials({
  materials,
  selection,
  recipes,
  profiles,
  subjects,
  save,
}: {
  materials: StockMaterial[];
  selection: { id: string } | null;
  recipes: Recipe[];
  profiles: PrintProfile[];
  subjects: { id: string; name: string }[];
  save: (v: unknown) => Promise<void>;
}) {
  const [id, select] = useState(""),
    [subject, setSubject] = useState(subjects[0]?.id ?? ""),
    [media, setMedia] = useState("photo");
  const materialDetails = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!selection || !materialDetails.current) return;
    materialDetails.current.open = true;
    select(selection.id);
    materialDetails.current.querySelector("select")?.focus({ preventScroll: true });
  }, [selection]);
  const m = materials.find((m) => m.id === id),
    profile = profiles.find((p) => p.material === media);
  const labels: Record<string, string> = {
    photo: "Hârtie foto",
    label: "Etichetă autoadezivă",
    paper: "Hârtie standard",
    card: "Carton",
  };
  return (
    <>
      <details
        ref={materialDetails}
        id="materiale-atelier"
        className="scroll-mt-24 rounded border p-3"
      >
        <summary>Materiale și consum pe exemplar</summary>
        <label>
          Material
          <select className={field} value={id} onChange={(e) => select(e.target.value)}>
            <option value="">Material nou</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.on_hand - m.reserved} {m.unit} disponibile
              </option>
            ))}
          </select>
        </label>
        <form
          key={id + (m?.version ?? 0)}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void save({
              action: "material",
              id: m?.id ?? crypto.randomUUID(),
              code: f.get("code"),
              name: f.get("name"),
              unit: f.get("unit"),
              onHand: Number(f.get("stock")),
              reason: f.get("reason"),
              version: m?.version ?? 0,
            });
          }}
        >
          <label>
            Cod intern
            <input name="code" className={field} required defaultValue={m?.code} />
          </label>
          <label>
            Denumire
            <input name="name" className={field} required defaultValue={m?.name} />
          </label>
          <label>
            Unitate de consum
            <input name="unit" className={field} required defaultValue={m?.unit} />
          </label>
          <label>
            Stoc fizic
            <input
              name="stock"
              type="number"
              step={1}
              min={m?.reserved ?? 0}
              className={field}
              required
              defaultValue={m?.on_hand}
            />
          </label>
          <label>
            Motivul ajustării
            <input name="reason" className={field} required minLength={3} />
          </label>
          <button className="rounded border p-2">Salvează stocul</button>
        </form>
        {m && (
          <form
            key={id + subject + JSON.stringify(recipes)}
            onSubmit={(e) => {
              e.preventDefault();
              void save({
                action: "recipe",
                material: m.id,
                subject,
                units: Number(new FormData(e.currentTarget).get("units")),
              });
            }}
          >
            <label>
              Consum pentru
              <select
                className={field}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Unități pe exemplar
              <input
                className={field}
                name="units"
                type="number"
                min={0}
                required
                defaultValue={
                  recipes.find((r) => r.material_id === m.id && r.subject === subject)?.units ?? 0
                }
              />
            </label>
            <button className="rounded border p-2">Salvează consumul</button>
          </form>
        )}
      </details>
      <details className="rounded border p-3">
        <summary>Calibrare pe suport · Canon TS705a</summary>
        <label>
          Suport
          <select className={field} value={media} onChange={(e) => setMedia(e.target.value)}>
            {profiles.map((p) => (
              <option key={p.material} value={p.material}>
                {labels[p.material]}
              </option>
            ))}
          </select>
        </label>
        {profile && (
          <form
            key={media + profile.version}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void save({
                action: "printProfile",
                material: media,
                version: profile.version,
                margin: Number(f.get("margin")),
                x: Number(f.get("x")),
                y: Number(f.get("y")),
                quality: f.get("quality"),
                orientation: f.get("orientation"),
                verified: f.has("verified"),
              });
            }}
          >
            <label>
              Margine în mm
              <input
                className={field}
                type="number"
                name="margin"
                step=".1"
                min={3}
                max={40}
                defaultValue={profile.margin_mm}
              />
            </label>
            {(["x", "y"] as const).map((axis) => (
              <label key={axis}>
                Compensare pe axa {axis.toUpperCase()}
                <input
                  name={axis}
                  className={field}
                  type="number"
                  min=".95"
                  max="1.05"
                  step=".0001"
                  defaultValue={axis === "x" ? profile.scale_x : profile.scale_y}
                />
              </label>
            ))}
            <label>
              Orientare
              <select name="orientation" className={field} defaultValue={profile.orientation}>
                <option value="portrait">Portret</option>
                <option value="landscape">Peisaj</option>
              </select>
            </label>
            <label>
              Setarea de calitate din driver
              <input name="quality" className={field} required defaultValue={profile.quality} />
            </label>
            <label className="block">
              <input type="checkbox" name="verified" /> Am imprimat și măsurat proba cu aceste
              setări.
            </label>
            <button className="rounded border p-2">Salvează profilul A4</button>
          </form>
        )}
      </details>
    </>
  );
}
