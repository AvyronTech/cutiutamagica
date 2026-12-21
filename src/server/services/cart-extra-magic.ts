import {
  EXTRA_MAGIC_IDS,
  extraMagicSelectionSchema,
  extraMagicTotal,
  type ExtraMagicOption,
  type ExtraMagicSelection,
} from "@/lib/magic-cart";
/** Reuse billable offerings and the workshop's real component/material inventory. */
export async function readExtraMagic(
  db: D1Database,
): Promise<(ExtraMagicOption & { code: string; tax: number; instruction: string })[]> {
  const rows = await db
    .prepare(
      `SELECT s.id,s.name,s.status,json_extract(s.metadata_json,'$.bodies') bodies,b.code,s.tax_rate_bps tax,json_extract(s.metadata_json,'$.instruction') instruction,b.status price_status,b.unit_amount_bani price,json_extract(s.metadata_json,'$.extraMagic.physical') physical FROM service_offerings s JOIN billing_prices b ON b.id=s.id||'-ron' WHERE s.id IN('studio-wrap','extra-priority','extra-body','extra-mechanism','magic-personalised-card')`,
    )
    .all<{
      id: ExtraMagicOption["id"];
      name: string;
      status: string;
      price_status: string;
      price: number;
      physical: number;
      code: string;
      tax: number;
      instruction: string | null;
      bodies: string | null;
    }>();
  const stock = await db
    .prepare(
      "SELECT r.subject,MIN(CAST((m.on_hand-m.reserved)/r.units AS INTEGER)) quantity FROM studio_recipes r JOIN studio_materials m ON m.id=r.material_id WHERE r.subject LIKE 'extra:%' GROUP BY r.subject",
    )
    .all<{ subject: string; quantity: number }>();
  return rows.results
    .filter((r) => EXTRA_MAGIC_IDS.includes(r.id))
    .map((r) => ({
      id: r.id,
      name: r.name,
      price: r.price,
      physical: ["extra-body", "extra-mechanism"].includes(r.id),
      code: r.code,
      tax: r.tax,
      instruction: r.instruction ?? "",
      available: r.status === "active" && r.price_status === "active",
      bodies:
        r.bodies && Array.isArray(JSON.parse(r.bodies)) ? (JSON.parse(r.bodies) as string[]) : [],
      stock: Object.fromEntries(
        stock.results
          .filter((s) => s.subject.startsWith("extra:" + r.id + ":"))
          .map((s) => [s.subject.slice(("extra:" + r.id + ":").length), s.quantity]),
      ),
    }));
}
export async function quoteExtraMagic(
  db: D1Database,
  items: ReadonlyArray<{ productId: string; quantity: number; extras?: ExtraMagicSelection[] }>,
) {
  const options = items.some((i) => i.extras?.length) ? await readExtraMagic(db) : [];
  for (const item of items)
    for (const selected of item.extras ?? []) {
      const option = options.find((o) => o.id === selected.id);
      if (
        !extraMagicSelectionSchema.safeParse(selected).success ||
        item.productId.startsWith("studio-") ||
        !option?.available ||
        (Boolean(option.bodies?.length) && !option.bodies?.includes(item.productId)) ||
        selected.units.some((u) => u < 0 || u >= item.quantity) ||
        new Set(selected.units).size !== selected.units.length
      )
        throw Error("O opțiune Extra Magie nu mai este disponibilă. Verifică selecția din coș.");
      if (option.physical && (option.stock[item.productId] ?? 0) < selected.units.length)
        throw Error("Stoc insuficient pentru componenta suplimentară. Verifică selecția din coș.");
    }
  return { options, total: extraMagicTotal(items, options) };
}
