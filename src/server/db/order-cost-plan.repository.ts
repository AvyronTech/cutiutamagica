import {
  orderCostPlanSchema,
  type OrderPlanSummary,
  type SavedOrderPlan,
  type SavedOrderPlanInput,
} from "@/lib/order-cost-plan";

type PlanRow = OrderPlanSummary & { payload: string };
const columns = "id,name,version,updated_at AS updatedAt";
const fullColumns = `${columns},payload_json AS payload`;
const readRow = ({ payload, ...summary }: PlanRow): SavedOrderPlan => ({
  ...summary,
  values: orderCostPlanSchema.parse(JSON.parse(payload)),
});

export async function listOrderCostPlans(
  db: D1Database,
  ownerId: string,
): Promise<OrderPlanSummary[]> {
  const result = await db
    .prepare(
      `SELECT ${columns} FROM admin_order_cost_plans WHERE owner_admin_id=?1 ORDER BY updated_at DESC,id`,
    )
    .bind(ownerId)
    .all<OrderPlanSummary>();
  return result.results;
}

export async function readOrderCostPlan(db: D1Database, ownerId: string, id: string) {
  const row = await db
    .prepare(`SELECT ${fullColumns} FROM admin_order_cost_plans WHERE owner_admin_id=?1 AND id=?2`)
    .bind(ownerId, id)
    .first<PlanRow>();
  return row ? readRow(row) : null;
}

export async function saveOrderCostPlan(
  db: D1Database,
  ownerId: string,
  input: SavedOrderPlanInput,
) {
  const name = input.name.replace(/\s+/gu, " ").trim();
  const normalized = name.normalize("NFKC").toLocaleLowerCase("ro-RO");
  const payload = JSON.stringify(orderCostPlanSchema.parse(input.values));
  const time = new Date().toISOString();
  const statement =
    input.version === 0
      ? db
          .prepare(
            `INSERT INTO admin_order_cost_plans(id,owner_admin_id,name,name_key,payload_json,created_at,updated_at)
          VALUES(?1,?2,?3,?4,?5,?6,?6) ON CONFLICT DO NOTHING RETURNING ${fullColumns}`,
          )
          .bind(input.id, ownerId, name, normalized, payload, time)
      : db
          .prepare(
            `UPDATE admin_order_cost_plans SET name=?3,name_key=?4,payload_json=?5,updated_at=?6,version=version+1
          WHERE id=?1 AND owner_admin_id=?2 AND version=?7 AND NOT EXISTS(
            SELECT 1 FROM admin_order_cost_plans other WHERE other.owner_admin_id=?2 AND other.name_key=?4 AND other.id<>?1
          ) RETURNING ${fullColumns}`,
          )
          .bind(input.id, ownerId, name, normalized, payload, time, input.version);
  const row = await statement.first<PlanRow>();
  if (row) return readRow(row);
  const current = await readOrderCostPlan(db, ownerId, input.id);
  if (
    current &&
    current.version === input.version + 1 &&
    current.name === name &&
    JSON.stringify(current.values) === payload
  ) {
    return current;
  }
  if (input.version > 0 && current?.version !== input.version)
    throw new Error(
      "Planul a fost actualizat în altă sesiune. Redeschide-l pentru a încărca versiunea salvată.",
    );
  throw new Error("Ai deja un plan cu acest nume. Alege alt nume sau deschide planul existent.");
}
