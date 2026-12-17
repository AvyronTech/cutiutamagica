import { describe, expect, it } from "vitest";
import {
  estimateOrderCost,
  detailOrderCostPlan,
  newDetailedOrderCostPlan,
  newOrderCostPlan,
  orderCostPlanSchema,
  parseOrderPlanMoney,
} from "./order-cost-plan";

describe("Calculator Brut", () => {
  it("allocates lot, unit, monthly and per-order charges and compares alternative delivery prices", () => {
    const plan = newOrderCostPlan();
    Object.assign(plan, {
      units: 120,
      orders: 100,
      months: 3,
      unitCost: 1750,
      inbound: 60000,
      importVat: 38000,
      duty: 16000,
      receiving: 9000,
      storagePerMonth: 9000,
      handlingPerOrder: 350,
      ads: 450,
      adsBasis: "order",
      salePerOrder: 7900,
    });
    plan.delivery[0] = { ...plan.delivery[0], charge: 1650, customerShipping: 1200 };
    plan.delivery[1] = { ...plan.delivery[1], charge: 1100, customerShipping: 500 };
    plan.extras = [
      { id: "broker", name: "Broker", amount: 12500, basis: "lot" },
      { id: "insurance", name: "Asigurare", amount: 1500, basis: "month" },
      { id: "label", name: "Etichetă", amount: 100, basis: "unit" },
      { id: "packing", name: "Ambalare", amount: 75, basis: "order" },
    ];
    const result = estimateOrderCost(orderCostPlanSchema.parse(plan));
    expect(result).toMatchObject({
      landed: 333000,
      landedPerUnit: 2775,
      storage: 27000,
      handling: 35000,
      ads: 45000,
      extras: 36500,
    });
    expect(result.selected).toMatchObject({
      id: "courier",
      costPerOrder: 6415,
      breakEven: 5215,
      total: 641500,
      revenue: 910000,
      result: 268500,
    });
    expect(result.scenarios[1]).toMatchObject({
      id: "locker",
      total: 586500,
      revenue: 840000,
      result: 253500,
    });
  });

  it("keeps missing costs distinct from zero and rounds the break-even price upwards", () => {
    const plan = newOrderCostPlan();
    plan.units = 3;
    plan.orders = 3;
    plan.unitCost = 100;
    plan.inbound = 1;
    expect(estimateOrderCost(plan).selected?.total).toBeNull();
    plan.delivery[0].charge = 0;
    expect(estimateOrderCost(plan).selected).toMatchObject({
      total: 301,
      costPerOrder: 100,
      breakEven: 101,
      result: null,
    });
    plan.salePerOrder = 0;
    expect(estimateOrderCost(plan).selected).toMatchObject({
      revenue: 0,
      result: -301,
      margin: null,
    });
  });

  it("accepts Romanian decimal entry and rejects invalid plans", () => {
    expect(parseOrderPlanMoney("10,25")).toBe(1025);
    expect(parseOrderPlanMoney(".75")).toBe(75);
    for (const invalid of ["", "−1", "99.999", "1e2", "1000000.01"])
      expect(parseOrderPlanMoney(invalid)).toBeNull();
    const plan = newOrderCostPlan();
    expect(orderCostPlanSchema.safeParse({ ...plan, orders: plan.units + 1 }).success).toBe(false);
    expect(orderCostPlanSchema.safeParse({ ...plan, deliveryId: "missing" }).success).toBe(false);
    expect(
      orderCostPlanSchema.safeParse({
        ...plan,
        extras: [
          { id: "same", name: "A", amount: 0, basis: "order" },
          { id: "same", name: "B", amount: 0, basis: "lot" },
        ],
      }).success,
    ).toBe(false);
  });
});

describe("multi-product plans with shared shipping", () => {
  it("charges one shipment for different products and quantities, and saves the composition", () => {
    const plan = newDetailedOrderCostPlan();
    plan.products = [
      { id: "beige", name: "Bej", units: 2, unitCost: 5000, salePrice: 13900 },
      { id: "black", name: "Negru", units: 1, unitCost: 6000, salePrice: 14900 },
    ];
    plan.delivery[0].charge = 1199;
    plan.delivery[0].customerShipping = 1199;
    plan.extras = [{ id: "pack", name: "Ambalare", amount: 200, basis: "unit" }];
    const saved = orderCostPlanSchema.parse(JSON.parse(JSON.stringify(plan)));
    expect(estimateOrderCost(saved)).toMatchObject({
      units: 3,
      purchase: 16000,
      productRevenue: 42700,
      extras: 600,
      selected: { delivery: 1199, total: 17799, revenue: 43899, result: 26100 },
    });
    saved.orders = 2;
    expect(estimateOrderCost(saved).selected).toMatchObject({
      delivery: 2398,
      total: 18998,
      revenue: 45098,
    });
    saved.delivery[0].customerShipping = 0;
    expect(estimateOrderCost(saved).selected?.revenue).toBe(42700);
    expect(estimateOrderCost(saved).selected?.delivery).toBe(2398);
  });

  it("preserves historical plans exactly when detailing their products", () => {
    const old = newOrderCostPlan();
    old.units = 120;
    old.orders = 100;
    old.unitCost = 1750;
    old.salePerOrder = 7900;
    old.delivery[0].charge = 1199;
    const raw = JSON.parse(JSON.stringify(old));
    delete raw.products;
    delete raw.salesBasis;
    const parsed = orderCostPlanSchema.parse(raw);
    expect(estimateOrderCost(detailOrderCostPlan(parsed))).toEqual(estimateOrderCost(parsed));
  });

  it("does not treat incomplete product prices as zero", () => {
    const plan = newDetailedOrderCostPlan();
    plan.delivery[0].charge = 0;
    expect(estimateOrderCost(plan)).toMatchObject({
      purchase: null,
      productRevenue: null,
      selected: { total: null, revenue: null },
    });
    plan.products[0].unitCost = 0;
    plan.products[0].salePrice = 0;
    expect(estimateOrderCost(plan).selected).toMatchObject({
      total: 0,
      revenue: 0,
      result: 0,
      margin: null,
    });
  });

  it("rejects duplicate products, excess quantities and more parcels than pieces", () => {
    const plan = newDetailedOrderCostPlan();
    expect(orderCostPlanSchema.safeParse({ ...plan, orders: 2 }).success).toBe(false);
    expect(
      orderCostPlanSchema.safeParse({ ...plan, products: [plan.products[0], plan.products[0]] })
        .success,
    ).toBe(false);
    expect(
      orderCostPlanSchema.safeParse({
        ...plan,
        products: [
          { ...plan.products[0], units: 100000 },
          { ...plan.products[0], id: "two", units: 1 },
        ],
      }).success,
    ).toBe(false);
    expect(orderCostPlanSchema.safeParse({ ...plan, products: [] }).success).toBe(false);
    expect(
      orderCostPlanSchema.safeParse({ ...plan, products: [{ ...plan.products[0], unitCost: -1 }] })
        .success,
    ).toBe(false);
  });
});
