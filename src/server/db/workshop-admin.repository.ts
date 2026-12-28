import type {
  WorkshopOrderCursor,
  WorkshopQueue,
  WorkshopOrderDetails,
  WorkshopOrdersPage,
  WorkshopProject,
  WorkshopSavedSelection,
} from "@/lib/workshop-admin";
import type { UnitSnapshot } from "@/lib/workshop-dossier";
import { toAdminOrderStatus } from "@/lib/order-status";
import { workshopMelodyTitle } from "@/lib/workshop";
import { workshopFramingSchema } from "../services/workshop-framing";

// The manual import stores its configuration in the order line, independently of studio_configurations.
export const workshopOrderLine = `(oi.studio_configuration_id IS NOT NULL
  OR json_extract(oi.personalization_json,'$.source')='admin_manual')`;

const draftCutoff = `julianday('now','-'||(SELECT draft_days FROM studio_settings WHERE id=1)||' days')`;

type Selection = Partial<Omit<UnitSnapshot, "extras">> & {
  version?: number;
  insideCrop?: unknown;
  outsideCrop?: unknown;
  extras?: (UnitSnapshot["extras"][number] | string)[];
  manual?: { photoStatus?: string; photoId?: string; crop?: unknown };
};

function summarizeSelection(
  detail: Selection,
  names: Map<string, string>,
  images: boolean,
): WorkshopSavedSelection {
  const insideId =
    detail.inside || (detail.manual?.photoStatus === "ready" ? detail.manual.photoId : null);
  const artwork = (
    design?: string,
    imageId?: string | null,
    brief?: string,
    framing?: unknown,
  ) => ({
    design: design ? (names.get(design) ?? design) : null,
    attached: Boolean(imageId),
    imageId: images ? (imageId ?? undefined) : undefined,
    brief: brief ?? "",
    crop: workshopFramingSchema.safeParse(framing).data,
  });
  return {
    body: detail.body ?? "",
    finish:
      detail.finish ??
      (detail.body === "kitten" ? "Bej" : detail.body === "sunshine" ? "Negru" : ""),
    melody: detail.melody
      ? workshopMelodyTitle(detail.melody, names.get("melody:" + detail.melody) ?? detail.melody)
      : "",
    version: detail.version,
    innerSize:
      detail.profile?.innerWidth && detail.profile?.innerDepth
        ? { width: detail.profile.innerWidth, height: detail.profile.innerDepth }
        : undefined,
    extras: (detail.extras ?? []).map((extra) =>
      typeof extra === "string" ? (names.get(extra) ?? extra) : extra.name,
    ),
    inside: artwork(
      detail.insideDesign,
      insideId,
      detail.insideBrief,
      detail.insideCrop ?? detail.manual?.crop,
    ),
    outside: artwork(detail.outsideDesign, detail.outside, detail.outsideBrief, detail.outsideCrop),
    original: Boolean(detail.original),
    originalId: images ? (detail.original ?? undefined) : undefined,
  };
}

export async function listWorkshopOrders(
  db: D1Database,
  search: string,
  cursor?: WorkshopOrderCursor,
  queue: WorkshopQueue = "all",
): Promise<WorkshopOrdersPage> {
  const match = `FROM orders o WHERE EXISTS(SELECT 1 FROM order_items oi WHERE oi.order_id=o.id AND ${workshopOrderLine})
    AND (?1='' OR o.id=?1 OR instr(lower(o.order_number||' '||o.customer_name),lower(?1))>0 OR EXISTS(
      SELECT 1 FROM product_serials s JOIN order_items line ON line.id=s.order_item_id
      WHERE line.order_id=o.id AND (s.serial_code=?1 OR s.public_token=?1)
    ))`;
  const pending = `((COALESCE(o.payment_method_requested,'')='card' AND o.payment_status!='paid') OR EXISTS(
    SELECT 1 FROM order_tags t WHERE t.order_id=o.id AND t.tag='studio_payment_unconfirmed'))`;
  const active = `(o.order_status IN ('draft','pending','confirmed','processing') AND o.fulfillment_status NOT IN ('shipped','returned','delivered'))`;
  const processing = `(o.order_status IN ('confirmed','processing') OR o.fulfillment_status IN ('reserved','picking','packed'))`;
  const buckets = {
    all: "1",
    new: `${active} AND NOT ${processing} AND NOT ${pending}`,
    processing: `${active} AND ${processing} AND NOT ${pending}`,
    payment: `${active} AND ${pending}`,
  };
  const totals = cursor
    ? undefined
    : ((await db
        .prepare(
          `SELECT count(*) AS "all",count(*) FILTER(WHERE ${buckets.new}) AS "new",
    count(*) FILTER(WHERE ${buckets.processing}) AS processing,count(*) FILTER(WHERE ${buckets.payment}) AS payment ${match}`,
        )
        .bind(search)
        .first<Record<WorkshopQueue, number>>()) ?? undefined);
  const { results } = await db
    .prepare(
      `SELECT o.id,o.order_number AS orderNumber,o.customer_name AS customer,
    o.placed_at AS placedAt,o.total_bani AS totalBani,o.currency,o.order_status AS orderStatus,
    o.fulfillment_status AS fulfillmentStatus,o.payment_status AS paymentStatus,
    (${active} AND ${pending}) AS paymentPending, SUM(oi.quantity) AS units,
    SUM((SELECT COUNT(*) FROM product_serials s WHERE s.order_item_id=oi.id AND s.public_token IS NOT NULL)) AS producedUnits,
    MAX(oi.studio_configuration_id IS NULL) AS manual
    FROM (SELECT o.* ${match} AND (${buckets[queue]}) AND (?2 IS NULL OR (o.placed_at,o.id)<(?2,?3))
      ORDER BY o.placed_at DESC,o.id DESC LIMIT 26) o
    JOIN order_items oi ON oi.order_id=o.id AND ${workshopOrderLine}
    GROUP BY o.id ORDER BY o.placed_at DESC,o.id DESC`,
    )
    .bind(search, cursor?.placedAt ?? null, cursor?.id ?? null)
    .all<
      Omit<WorkshopOrdersPage["orders"][number], "status" | "manual" | "paymentPending"> & {
        orderStatus: string;
        fulfillmentStatus: string;
        manual: number;
        paymentPending: number;
      }
    >();
  const orders = results
    .slice(0, 25)
    .map(({ orderStatus, fulfillmentStatus, manual, paymentPending, ...order }) => ({
      ...order,
      draft: orderStatus === "draft",
      status: toAdminOrderStatus({ orderStatus, fulfillmentStatus }),
      manual: Boolean(manual),
      paymentPending: Boolean(paymentPending),
    }));
  const last = orders.at(-1);
  return {
    orders,
    totals,
    next: results.length > 25 && last ? { placedAt: last.placedAt, id: last.id } : null,
  };
}

export async function getWorkshopOrderDetails(
  db: D1Database,
  orderId: string,
): Promise<WorkshopOrderDetails> {
  const [lines, materials] = await db.batch([
    db
      .prepare(
        `SELECT oi.id,oi.product_name AS title,oi.sku,oi.variant_name AS finish,
      oi.melody_name AS melody,oi.quantity,oi.line_total_bani AS totalBani,
      oi.personalization_json AS detail,oi.workshop_standard_json AS profile,
      EXISTS(SELECT 1 FROM studio_images i WHERE i.id=json_extract(oi.personalization_json,'$.inside') AND i.erased_at IS NULL) AS hasInside,
      EXISTS(SELECT 1 FROM studio_images i WHERE i.id=json_extract(oi.personalization_json,'$.outside') AND i.erased_at IS NULL) AS hasOutside,
      EXISTS(SELECT 1 FROM studio_images i WHERE i.id=json_extract(oi.personalization_json,'$.original') AND i.erased_at IS NULL) AS hasOriginal
      FROM order_items oi WHERE oi.order_id=?1 AND ${workshopOrderLine} ORDER BY oi.created_at,oi.id`,
      )
      .bind(orderId),
    db
      .prepare(
        `SELECT m.id,m.code,m.name,m.unit,r.state,SUM(r.units) AS units
      FROM studio_material_reservations r JOIN order_items oi ON oi.id=r.item_id
      JOIN studio_materials m ON m.id=r.material_id WHERE oi.order_id=?1
      GROUP BY m.id,r.state ORDER BY m.name,m.id,r.state`,
      )
      .bind(orderId),
  ]);
  return {
    lines: (
      lines.results as {
        id: string;
        title: string;
        sku: string;
        finish: string | null;
        melody: string | null;
        detail: string;
        profile: string | null;
        quantity: number;
        totalBani: number;
        hasInside: number;
        hasOutside: number;
        hasOriginal: number;
      }[]
    ).map((row) => {
      const detail = JSON.parse(row.detail) as Selection;
      const profile = row.profile ? (JSON.parse(row.profile) as Selection) : null;
      const names = new Map((detail.designs ?? []).map(({ id, name }) => [id, name]));
      const selection = summarizeSelection(
        {
          ...detail,
          body: detail.body ?? profile?.body,
          profile: detail.profile ?? profile?.profile,
          finish: detail.finish ?? row.finish ?? profile?.finish,
          melody: detail.melody ?? row.melody ?? profile?.melody,
          inside: row.hasInside ? detail.inside : null,
          outside: row.hasOutside ? detail.outside : null,
          original: row.hasOriginal ? detail.original : null,
        },
        names,
        true,
      );
      return {
        ...selection,
        id: row.id,
        title: row.title,
        sku: detail.sku ?? row.sku,
        code: detail.internalCode ?? "",
        quantity: row.quantity,
        totalBani: row.totalBani,
        manualPhoto: detail.manual?.photoStatus,
      };
    }),
    materials: materials.results as WorkshopOrderDetails["materials"],
  };
}

export async function listWorkshopProjects(db: D1Database) {
  const [projects, labels] = await db.batch([
    db.prepare(`SELECT id,kind,updatedAt,revision,totalBani,detail,cartPending FROM (
      SELECT account_id AS id,'draft' AS kind, updated_at AS updatedAt, revision, NULL AS totalBani, details AS detail,cart_pending AS cartPending
      FROM studio_drafts WHERE julianday(updated_at)>=${draftCutoff}
      UNION ALL
      SELECT c.id,'configuration',c.created_at,NULL,c.total_bani,c.snapshot_json,0 FROM studio_configurations c
      WHERE julianday(c.created_at)>=${draftCutoff}
        AND NOT EXISTS(SELECT 1 FROM order_items oi WHERE oi.studio_configuration_id=c.id)
    ) ORDER BY julianday(updatedAt) DESC, id LIMIT 50`),
    db.prepare(
      `SELECT id,name FROM studio_designs UNION ALL SELECT id,name FROM service_offerings WHERE id LIKE 'studio-%'
      UNION ALL SELECT 'melody:'||p.slug,coalesce(nullif(a.display_name,''),m.title) FROM products p
      JOIN product_variants v ON v.product_id=p.id JOIN melodies m ON m.id=v.melody_id
      LEFT JOIN product_audio_config a ON a.product_id=p.id
      WHERE EXISTS(SELECT 1 FROM studio_compatibility cp WHERE cp.mechanism_variant_id=v.id)`,
    ),
  ]);
  const names = new Map(
    (labels.results as { id: string; name: string }[]).map(({ id, name }) => [id, name]),
  );
  return (
    projects.results as (Omit<WorkshopProject, keyof WorkshopSavedSelection | "cartPending"> & {
      detail: string;
      cartPending: number;
    })[]
  ).map(({ detail, cartPending, ...project }): WorkshopProject => ({
    ...project,
    cartPending: cartPending === 1,
    ...summarizeSelection(JSON.parse(detail) as Selection, names, false),
  }));
}

// Resolve by project, never by an arbitrary upload key. Recheck ownership,
// retention, revision and order linkage even for a previously rendered list.
export async function workshopProjectImage(
  db: D1Database,
  kind: string,
  id: string,
  revision: number,
) {
  if (!id || id.length > 128 || (kind !== "draft" && kind !== "configuration")) return null;
  const draft = kind === "draft";
  if (draft && (!Number.isSafeInteger(revision) || revision < 1)) return null;
  const source = draft
    ? `SELECT account_id,json_extract(details,'$.inside') innerImage,json_extract(details,'$.outside') outerImage,json_extract(details,'$.original') originalImage
     FROM studio_drafts WHERE account_id=?1 AND revision=?2 AND julianday(updated_at)>=${draftCutoff}`
    : `SELECT account_id,inside_id innerImage,outside_id outerImage,original_id originalImage
       FROM studio_configurations c WHERE c.id=?1 AND julianday(c.created_at)>=${draftCutoff}
       AND NOT EXISTS(SELECT 1 FROM order_items oi WHERE oi.studio_configuration_id=c.id)`;
  return db
    .prepare(
      `SELECT i.storage_key,i.bytes FROM (${source}) p JOIN studio_images i
    ON i.account_id=p.account_id AND i.id IN(p.innerImage,p.outerImage,p.originalImage)
    WHERE i.state='ready' AND i.erased_at IS NULL AND i.bytes BETWEEN 1 AND 8388608
      AND i.storage_key='private/personalizations/workshop/'||i.id||'.png'
    ORDER BY (i.id=p.innerImage) DESC,(i.id=p.outerImage) DESC LIMIT 1`,
    )
    .bind(id, ...(draft ? [revision] : []))
    .first<{ storage_key: string; bytes: number }>();
}
