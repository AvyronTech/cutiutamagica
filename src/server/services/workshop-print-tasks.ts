import { savedManualWorkshopPhotoKey } from "./workshop-framing";
import { withCartFragrance, workshopCartSelectionsSql } from "./cart-fragrance";
import type { UnitSnapshot, WorkshopUnit } from "@/lib/workshop-dossier";
import { printSheets, type PrintTile } from "@/lib/workshop-print";
import { narrativeTiles } from "@/lib/workshop-copy";
export async function enqueueWorkshopPrints(env: Env) {
  const rows = await env.DB.prepare(
    "SELECT serial_id FROM studio_print_tasks WHERE state IN ('pending','running') AND next_at<=unixepoch() ORDER BY next_at,serial_id LIMIT 5",
  ).all<{ serial_id: string }>();
  if (rows.results.length)
    await env.COMMERCE_EVENTS.sendBatch(
      rows.results.map((r) => ({
        body: { version: 7, type: "workshop.print", serial: r.serial_id },
        contentType: "json" as const,
      })),
    );
}
async function asset(env: Env, path: string) {
  const r = await env.ASSETS.fetch("https://cutiutamagica.eu" + path);
  if (!r.ok) throw Error("Materialul public de tipar lipsește.");
  return new Uint8Array(await r.arrayBuffer());
}
async function privateImage(env: Env, id: string) {
  const row = await env.DB.prepare(
    "SELECT storage_key FROM studio_images WHERE id=?1 AND erased_at IS NULL AND state='ready'",
  )
    .bind(id)
    .first<{ storage_key: string }>();
  const key = row?.storage_key ?? (await savedManualWorkshopPhotoKey(env.DB, id));
  const obj = key && (await env.MEDIA.get(key));
  if (!obj || obj.size > 8 * 1024 * 1024)
    throw Error("Fotografia de producție este indisponibilă.");
  return new Uint8Array(await obj.arrayBuffer());
}
async function designImage(env: Env, url: string) {
  if (url === "/atelier/kitten-1.jpg" || url === "/atelier/sunshine-1.jpg") return asset(env, url);
  if (/^\/atelier\/designs\/cinema-v1\/[a-z]+\.jpg$/.test(url)) return asset(env, url);
  if (/^\/atelier\/designs\/[a-z]+\.svg$/.test(url))
    return asset(env, url.replace(/\.svg$/, ".png"));
  const id = /^\/media\/([A-Za-z0-9_-]+)$/.exec(url)?.[1];
  if (!id) throw Error("Design indisponibil.");
  const row = await env.DB.prepare(
    "SELECT r2_key FROM product_media WHERE id=?1 AND media_type='image' AND status='active' AND rights_status='cleared' AND marketing_approved=1",
  )
    .bind(id)
    .first<{ r2_key: string }>();
  const obj = row && (await env.MEDIA.get(row.r2_key));
  if (!obj || obj.size > 8 * 1024 * 1024) throw Error("Materialul autorizat este indisponibil.");
  return new Uint8Array(await obj.arrayBuffer());
}
export async function runWorkshopPrint(env: Env, id: string) {
  const claim = crypto.randomUUID();
  const task = await env.DB.prepare(
    "UPDATE studio_print_tasks SET state='running',next_at=unixepoch()+900,claim=?2,attempt=attempt+1 WHERE serial_id=?1 AND state IN('pending','running') AND next_at<=unixepoch() RETURNING revision,attempt",
  )
    .bind(id, claim)
    .first<{ revision: number; attempt: number }>();
  if (!task) return;
  try {
    const unit = await env.DB.prepare(
      `SELECT s.id,s.serial_code,s.public_token,s.studio_unit unit,s.created_at issued,o.order_number,${workshopCartSelectionsSql} cartSelections,coalesce(oi.workshop_standard_json,oi.personalization_json) snapshot,
 coalesce((SELECT image_id FROM studio_production_images WHERE serial_id=s.id AND side='inside' ORDER BY version DESC LIMIT 1),
          CASE WHEN json_extract(oi.personalization_json,'$.manual.photoStatus')='ready' THEN json_extract(oi.personalization_json,'$.manual.photoId') END) processedInside,
 (SELECT image_id FROM studio_production_images WHERE serial_id=s.id AND side='outside' ORDER BY version DESC LIMIT 1) processedOutside,
 (SELECT json_object('name',name,'number',number,'total',total,'story',story) FROM studio_edition_units WHERE order_item_id=oi.id AND unit=s.studio_unit) certificate
 FROM product_serials s JOIN order_items oi ON oi.id=s.order_item_id JOIN orders o ON o.id=oi.order_id WHERE s.id=?1 AND o.order_status!='cancelled'
 AND NOT ((o.order_status='completed' OR o.fulfillment_status IN ('delivered','returned')) AND julianday('now')-julianday(o.updated_at)>(SELECT photo_days FROM studio_settings WHERE id=1))`,
    )
      .bind(id)
      .first<WorkshopUnit & { cartSelections: string }>();
    if (!unit) {
      await env.DB.prepare(
        "UPDATE studio_print_tasks SET state='done',detail='Comandă închisă',claim=NULL WHERE serial_id=?1 AND claim=?2",
      )
        .bind(id, claim)
        .run();
      return;
    }
    const s = JSON.parse(withCartFragrance(unit).snapshot) as UnitSnapshot;
    if (s.measured === 0 || (s.standard && !s.measured)) {
      await env.DB.prepare(
        "UPDATE studio_print_tasks SET state='blocked',claim=NULL,detail='Profilul fizic al exemplarului nu era verificat la înregistrare.' WHERE serial_id=?1 AND claim=?2",
      )
        .bind(id, claim)
        .run();
      return;
    }
    const p = s.profile,
      tiles = narrativeTiles(unit, s),
      needs: string[] = [];
    if (!s.guide) needs.push("Conținut Magic Guide indisponibil în versiunea confirmată.");
    if (!p.labelWidth || !p.labelHeight) throw Error("Profil de etichetă incomplet.");
    tiles.push(
      {
        type: "brand",
        labelStyle: p,
        id: unit.serial_code + " brand",
        material: "label",
        width: p.labelWidth,
        height: p.labelHeight,
      },
      {
        type: "identity",
        labelStyle: p,
        id: unit.serial_code + " ID",
        material: "label",
        width: p.labelWidth,
        height: p.labelHeight,
        url: "https://cutiutamagica.eu/magic-id/" + unit.public_token,
        label: unit.serial_code,
      },
    );
    for (const [side, source, processed, designId, w, h] of [
      ["interior", s.inside, unit.processedInside, s.insideDesign, p.innerWidth, p.innerDepth],
      ["exterior", s.outside, unit.processedOutside, s.outsideDesign, p.outerWidth, p.outerDepth],
    ] as const) {
      if (s.standard && !(side === "interior" && processed)) continue;
      if (side === "exterior" && !s.extras.some((e) => e.id === "studio-exterior")) continue;
      const design = s.designs?.find((d) => d.id === designId);
      if (
        !processed &&
        ((!source && !design) ||
          (side === "interior" && s.extras.some((e) => e.id === "studio-restore")))
      ) {
        needs.push("Pregătire grafică " + side);
        continue;
      }
      const image =
        processed || source
          ? await privateImage(env, (processed || source)!)
          : await designImage(env, design!.url);
      tiles.push({
        id: unit.serial_code + " " + side,
        material: "photo",
        type: "image",
        width: w,
        height: h,
        image,
        crop: !!design && !processed,
      });
    }
    const sheets = await printSheets(tiles, await asset(env, "/icon-192.png"), 10, s.printProfiles);
    for (const [material, bytes] of sheets) {
      const key =
        "private/personalizations/workshop/print/" +
        id +
        "/" +
        task.revision +
        "/" +
        material +
        ".pdf";
      const valid = await env.DB.prepare(
        "SELECT 1 FROM studio_print_tasks WHERE serial_id=?1 AND claim=?2 AND revision=?3",
      )
        .bind(id, claim, task.revision)
        .first();
      if (!valid) return;
      await env.DB.prepare(
        "INSERT INTO studio_document_exports(serial_id,revision,material,storage_key) VALUES(?1,?2,?3,?4) ON CONFLICT(serial_id,revision,material) DO NOTHING",
      )
        .bind(id, task.revision, material, key)
        .run();
      const row = await env.DB.prepare(
        "SELECT bytes FROM studio_document_exports WHERE storage_key=?1 AND erased_at IS NULL",
      )
        .bind(key)
        .first<{ bytes: number }>();
      if (!row || row.bytes) continue;
      await env.MEDIA.put(key, new Uint8Array(bytes), {
        onlyIf: { etagDoesNotMatch: "*" },
        httpMetadata: { contentType: "application/pdf", cacheControl: "private, no-store" },
      });
      const obj = await env.MEDIA.head(key);
      if (!obj) throw Error("Arhivarea va fi reluată.");
      await env.DB.prepare(
        "UPDATE studio_document_exports SET bytes=?2 WHERE storage_key=?1 AND erased_at IS NULL",
      )
        .bind(key, obj.size)
        .run();
    }
    await env.DB.prepare(
      "UPDATE studio_print_tasks SET state=?3,detail=?4,claim=NULL WHERE serial_id=?1 AND claim=?2",
    )
      .bind(id, claim, needs.length ? "blocked" : "done", needs.join(" · "))
      .run();
  } catch {
    await env.DB.prepare(
      "UPDATE studio_print_tasks SET state=?3,next_at=unixepoch()+600,claim=NULL,detail='Verifică materialele și profilul de imprimare.' WHERE serial_id=?1 AND claim=?2",
    )
      .bind(id, claim, task.attempt >= 3 ? "blocked" : "pending")
      .run();
  }
}
