import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { newOrderCostPlan } from "@/lib/order-cost-plan";
import {
  listOrderCostPlans,
  readOrderCostPlan,
  saveOrderCostPlan,
} from "./order-cost-plan.repository";

describe("saved order cost plans", () => {
  it("isolates owners, protects names and versions, and safely retries a completed write", async () => {
    const sqlite = new DatabaseSync(":memory:");
    try {
      sqlite.exec(`PRAGMA foreign_keys=ON;
        CREATE TABLE admin_users(id TEXT PRIMARY KEY);
        INSERT INTO admin_users VALUES('admin-a'),('admin-b');
        CREATE TABLE schema_metadata(key TEXT PRIMARY KEY,value TEXT,updated_at TEXT);
        INSERT INTO schema_metadata VALUES('schema_version','127',NULL);`);
      sqlite.exec(readFileSync("cloudflare/d1/migrations/0128_admin_order_cost_plans.sql", "utf8"));
      const port = {
        prepare(query: string) {
          const statement = sqlite.prepare(query);
          const binding = {
            args: [] as Array<string | number>,
            bind(...args: Array<string | number>) {
              this.args = args;
              return this;
            },
            async first() {
              return statement.get(...this.args) ?? null;
            },
            async all() {
              return { results: statement.all(...this.args) };
            },
          };
          return binding;
        },
      } as unknown as D1Database;
      const values = { ...newOrderCostPlan(), inbound: 40000 };
      const input = { id: crypto.randomUUID(), name: "Lot   ianuarie", version: 0, values };
      const saved = await saveOrderCostPlan(port, "admin-a", input);
      expect(saved).toMatchObject({ id: input.id, version: 1, name: "Lot ianuarie", values });
      expect(await saveOrderCostPlan(port, "admin-a", input)).toMatchObject({
        id: input.id,
        version: 1,
      });
      await expect(
        saveOrderCostPlan(port, "admin-a", {
          ...input,
          id: crypto.randomUUID(),
          name: "LOT ianuarie",
        }),
      ).rejects.toThrow("deja un plan");
      expect(await listOrderCostPlans(port, "admin-b")).toEqual([]);
      expect(await readOrderCostPlan(port, "admin-b", input.id)).toBeNull();
      await expect(saveOrderCostPlan(port, "admin-b", { ...input, version: 1 })).rejects.toThrow();
      const changed = await saveOrderCostPlan(port, "admin-a", {
        ...input,
        name: "Lot februarie",
        version: 1,
      });
      expect(changed).toMatchObject({ name: "Lot februarie", version: 2 });
      await expect(saveOrderCostPlan(port, "admin-a", { ...input, version: 1 })).rejects.toThrow(
        "altă sesiune",
      );
      expect(await readOrderCostPlan(port, "admin-a", input.id)).toEqual(changed);
      expect(sqlite.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    } finally {
      sqlite.close();
    }
  });
});
