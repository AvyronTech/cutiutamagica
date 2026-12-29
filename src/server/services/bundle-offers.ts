import {
  bundleRules,
  defaultBundles,
  bundleState,
  bucharestDay,
  bundleEdit,
  unitForRule,
} from "@/lib/bundle-offers";
import { excludedWorkspaceSlugs } from "@/lib/inventory-workspace";
import type { z } from "zod";
const key = "commerce.same_model_offers";
export async function readBundles(db: D1Database) {
  const row = await db
    .prepare("SELECT version,value_json FROM operational_settings WHERE key=?1")
    .bind(key)
    .first<{ version: number; value_json: string }>();
  return {
    version: row?.version ?? 0,
    rules: row ? bundleRules.parse(JSON.parse(row.value_json)) : defaultBundles,
  };
}
export async function activeBundles(db: D1Database) {
  const { rules } = await readBundles(db);
  const today = bucharestDay();
  return rules.filter((rule) => bundleState(rule, today) === "Activă");
}
export async function writeBundle(
  db: D1Database,
  admin: string,
  input: z.infer<typeof bundleEdit>,
) {
  const { version, rule } = bundleEdit.parse(input);
  const previous = await readBundles(db);
  const conflict = "Ofertele au fost modificate între timp. Reîncarcă pagina înainte de salvare.";
  if (version !== previous.version) throw Error(conflict);
  if (rule.enabled) {
    const products = await db
      .prepare(
        `SELECT pi.price_bani price FROM products p
 JOIN product_variants pv ON pv.product_id=p.id
 JOIN price_list_items pi ON pi.variant_id=pv.id AND pi.min_quantity=1
 JOIN price_lists pl ON pl.id=pi.price_list_id AND pl.status='active'
 JOIN channel_listings cl ON cl.product_id=p.id AND cl.variant_id=pv.id AND cl.channel_id=pl.channel_id
 WHERE pl.channel_id='channel_website' AND cl.status='active' AND p.product_type='music_box' AND p.status='active'
 AND (?1 IS NULL OR p.slug=?1) AND p.slug NOT IN (?2,?3,?4)`,
      )
      .bind(rule.product, ...excludedWorkspaceSlugs)
      .all<{ price: number }>();
    if (!products.results.length) throw Error("Nu există un model activ pentru selecția ta.");
    if (!products.results.some(({ price }) => unitForRule(price, rule) < price))
      throw Error(
        "Oferta trebuie să reducă prețul cel puțin unui model și să lase un preț pozitiv.",
      );
  }
  const old = previous.rules.find((r) => r.id === rule.id);
  if (
    previous.rules.some(
      (r) =>
        r.id !== rule.id && r.name.toLocaleLowerCase("ro") === rule.name.toLocaleLowerCase("ro"),
    )
  )
    throw Error("Există deja o ofertă cu acest nume.");
  const rules = bundleRules.parse(
    old ? previous.rules.map((r) => (r.id === rule.id ? rule : r)) : [...previous.rules, rule],
  );
  const now = new Date().toISOString();
  const write =
    version === 0
      ? db
          .prepare(
            "INSERT INTO operational_settings(key,value_json,updated_by,updated_at) VALUES(?1,?2,?3,?4) ON CONFLICT(key) DO NOTHING",
          )
          .bind(key, JSON.stringify(rules), admin, now)
      : db
          .prepare(
            "UPDATE operational_settings SET value_json=?2,updated_by=?3,updated_at=?4,version=version+1 WHERE key=?1 AND version=?5",
          )
          .bind(key, JSON.stringify(rules), admin, now, version);
  const [result] = await db.batch([
    write,
    db
      .prepare(
        `INSERT INTO audit_log(id,actor_admin_user_id,action,entity_type,entity_id,before_json,after_json)
 SELECT ?1,?2,'promotion.saved','bundle_offer',?3,?4,?5 WHERE changes()=1`,
      )
      .bind(crypto.randomUUID(), admin, rule.id, JSON.stringify(old ?? null), JSON.stringify(rule)),
  ]);
  if (!result.meta.changes) throw Error(conflict);
  return { version: version + 1 };
}
