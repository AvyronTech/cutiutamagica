import { z } from "zod";

export const orderPlanLimits = {
  units: 100_000,
  months: 60,
  money: 100_000_000,
  delivery: 8,
  extras: 20,
};
export const orderPlanCurrencies = ["RON", "EUR", "USD", "CNY"] as const;
export type OrderPlanCurrency = (typeof orderPlanCurrencies)[number];
const money = z.number().int().min(0).max(orderPlanLimits.money);
const id = z.string().regex(/^[a-zA-Z0-9-]{1,48}$/);
const lineName = z.string().trim().min(1).max(64);

export const orderCostPlanSchema = z
  .object({
    currency: z.enum(orderPlanCurrencies),
    units: z.number().int().min(1).max(orderPlanLimits.units),
    orders: z.number().int().min(1).max(orderPlanLimits.units),
    months: z.number().int().min(0).max(orderPlanLimits.months),
    unitCost: money.nullable(),
    inbound: money,
    importVat: money,
    duty: money,
    receiving: money,
    storagePerMonth: money,
    handlingPerOrder: money,
    salePerOrder: money.nullable(),
    ads: money,
    adsBasis: z.enum(["lot", "order"]),
    deliveryId: id,
    delivery: z
      .array(
        z.object({
          id,
          name: lineName,
          charge: money.nullable(),
          customerShipping: money,
        }),
      )
      .min(1)
      .max(orderPlanLimits.delivery),
    extras: z
      .array(
        z.object({
          id,
          name: lineName,
          amount: money,
          basis: z.enum(["lot", "unit", "month", "order"]),
        }),
      )
      .max(orderPlanLimits.extras),
  })
  .superRefine((plan, context) => {
    if (plan.orders > plan.units) {
      context.addIssue({
        code: "custom",
        path: ["orders"],
        message: "Comenzile estimate pot avea cel puțin o bucată fiecare.",
      });
    }
    const deliveryIds = new Set(plan.delivery.map((option) => option.id));
    if (deliveryIds.size !== plan.delivery.length || !deliveryIds.has(plan.deliveryId)) {
      context.addIssue({
        code: "custom",
        path: ["delivery"],
        message: "Alege o opțiune de livrare validă.",
      });
    }
    if (new Set(plan.extras.map((line) => line.id)).size !== plan.extras.length) {
      context.addIssue({
        code: "custom",
        path: ["extras"],
        message: "Costurile suplimentare trebuie să aibă identificatori diferiți.",
      });
    }
  });

export type OrderCostPlan = z.infer<typeof orderCostPlanSchema>;

export function newOrderCostPlan(currency: OrderPlanCurrency = "RON"): OrderCostPlan {
  return {
    currency,
    units: 100,
    orders: 100,
    months: 1,
    unitCost: null,
    inbound: 0,
    importVat: 0,
    duty: 0,
    receiving: 0,
    storagePerMonth: 0,
    handlingPerOrder: 0,
    salePerOrder: null,
    ads: 0,
    adsBasis: "lot",
    deliveryId: "courier",
    delivery: [
      { id: "courier", name: "Curier la adresă", charge: null, customerShipping: 0 },
      { id: "locker", name: "Locker", charge: null, customerShipping: 0 },
    ],
    extras: [],
  };
}

export function estimateOrderCost(plan: OrderCostPlan) {
  const purchase = plan.unitCost == null ? null : plan.unitCost * plan.units;
  const landed =
    purchase == null ? null : purchase + plan.inbound + plan.importVat + plan.duty + plan.receiving;
  const storage = plan.storagePerMonth * plan.months;
  const handling = plan.handlingPerOrder * plan.orders;
  const ads = plan.ads * (plan.adsBasis === "order" ? plan.orders : 1);
  const multipliers = { lot: 1, unit: plan.units, month: plan.months, order: plan.orders };
  const extras = plan.extras.reduce((sum, line) => sum + line.amount * multipliers[line.basis], 0);
  const base = landed == null ? null : landed + storage + handling + ads + extras;
  const scenarios = plan.delivery.map((option) => {
    const delivery = option.charge == null ? null : option.charge * plan.orders;
    const total = base == null || delivery == null ? null : base + delivery;
    const revenue =
      plan.salePerOrder == null
        ? null
        : (plan.salePerOrder + option.customerShipping) * plan.orders;
    const result = total == null || revenue == null ? null : revenue - total;
    return {
      ...option,
      delivery,
      total,
      revenue,
      result,
      margin: result != null && revenue != null && revenue > 0 ? (result / revenue) * 100 : null,
      costPerOrder: total == null ? null : Math.round(total / plan.orders),
      breakEven:
        total == null
          ? null
          : Math.max(0, Math.ceil(total / plan.orders) - option.customerShipping),
    };
  });
  return {
    purchase,
    landed,
    landedPerUnit: landed == null ? null : Math.round(landed / plan.units),
    storage,
    handling,
    ads,
    extras,
    scenarios,
    selected: scenarios.find((option) => option.id === plan.deliveryId) ?? scenarios[0],
  };
}

export function parseOrderPlanMoney(text: string): number | null {
  const normalized = text.trim().replace(",", ".");
  if (!/^\d{0,7}(?:\.\d{0,2})?$/.test(normalized) || !/\d/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return minor <= orderPlanLimits.money ? minor : null;
}

export const orderPlanNameSchema = z.string().trim().min(1).max(88);
export const savedOrderPlanInput = z.object({
  id: z.string().uuid(),
  version: z.number().int().min(0).max(1_000_000),
  name: orderPlanNameSchema,
  values: orderCostPlanSchema,
});
export type SavedOrderPlanInput = z.infer<typeof savedOrderPlanInput>;
export type OrderPlanSummary = { id: string; name: string; version: number; updatedAt: string };
export type SavedOrderPlan = OrderPlanSummary & { values: OrderCostPlan };
