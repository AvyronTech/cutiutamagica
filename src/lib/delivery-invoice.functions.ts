import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertPermission, requireAdminAuth } from "@/lib/admin-auth";
import {
  readDeliveryFailures,
  registerManualDeliveryFailure,
  reviewDeliveryFailure,
} from "@/server/services/delivery-failures";
const orderId = z.string().regex(/^[\w-]{1,128}$/);
const days = z.union([z.literal(7), z.literal(30), z.literal(90)]);
const cost = z.number().int().min(0).max(1_000_000).nullable();
export const getDeliveryFailures = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(z.object({ days, orderId: orderId.optional() }))
  .handler(({ context, data }) => {
    assertPermission(context.admin, "orders.read");
    assertPermission(context.admin, "operations.read");
    return readDeliveryFailures(env.DB, data.days, data.orderId);
  });
export const reportDeliveryFailure = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(z.object({ orderId, reason: z.enum(["refused", "uncollected"]) }))
  .handler(({ context, data }) => {
    assertPermission(context.admin, "orders.write");
    return registerManualDeliveryFailure(env.DB, data.orderId, data.reason, context.admin.id);
  });
export const saveDeliveryFailure = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(
    z.object({
      orderId,
      approve: z.boolean(),
      received: z.boolean(),
      restock: z.boolean(),
      outboundCostBani: cost,
      returnCostBani: cost,
      costReference: z.string().trim().max(200),
    }),
  )
  .handler(({ context, data }) => {
    assertPermission(context.admin, "orders.write");
    assertPermission(context.admin, "operations.read");
    if (data.restock) assertPermission(context.admin, "inventory.write");
    return reviewDeliveryFailure(env.DB, data, context.admin.id);
  });
export const getInvoiceWorkflowStatus = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "orders.read");
    assertPermission(context.admin, "operations.read");
    const rows = await env.DB.prepare(
      `SELECT w.order_id,o.order_number,w.trigger_event,w.status,w.error_code,w.email_status,w.spv_status,w.spv_checked_at,i.invoice_number,
    d.status AS marketplace_status FROM order_invoice_workflows w JOIN orders o ON o.id=w.order_id LEFT JOIN invoices i ON i.id=w.invoice_id
    LEFT JOIN marketplace_invoice_deliveries d ON d.invoice_id=w.invoice_id ORDER BY w.status='review' DESC,w.updated_at DESC LIMIT 50`,
    ).all<{
      order_id: string;
      order_number: string;
      trigger_event: string;
      status: string;
      error_code: string | null;
      email_status: string;
      spv_status: string;
      spv_checked_at: string | null;
      invoice_number: string | null;
      marketplace_status: string | null;
    }>();
    return rows.results;
  });

export const registerCodCollection = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(z.object({ orderId, amountBani: z.number().int().positive().max(100_000_000) }))
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "orders.write");
    assertPermission(context.admin, "operations.read");
    const { confirmCodCollection } = await import("@/server/services/cod-confirmation");
    const { enqueueAutomaticInvoices } = await import("@/server/services/order-invoice-workflow");
    await confirmCodCollection(env, data.orderId, data.amountBani, context.admin.id);
    await enqueueAutomaticInvoices(env, data.orderId);
    return { ok: true };
  });

export const getDispatchNotices = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(z.object({ orderId: orderId.optional() }))
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "orders.read");
    assertPermission(context.admin, "operations.read");
    const query = `SELECT n.order_id,o.order_number,n.status,n.series,n.number,n.goods_bani,n.error_code,n.issued_at,
    (SELECT i.invoice_number FROM invoices i WHERE i.order_id=o.id AND i.invoice_type='invoice' AND i.status IN('issued','paid') ORDER BY i.issued_at DESC LIMIT 1) AS invoice_number
    FROM order_dispatch_notices n JOIN orders o ON o.id=n.order_id ${data.orderId ? "WHERE n.order_id=?1" : ""} ORDER BY n.updated_at DESC LIMIT 50`;
    return (
      await (data.orderId ? env.DB.prepare(query).bind(data.orderId) : env.DB.prepare(query)).all<{
        order_id: string;
        order_number: string;
        status: string;
        series: string;
        number: string | null;
        goods_bani: number | null;
        error_code: string | null;
        issued_at: string | null;
        invoice_number: string | null;
      }>()
    ).results;
  });
export const openDispatchNotice = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(z.object({ orderId }))
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "orders.read");
    assertPermission(context.admin, "operations.read");
    const { getDispatchNoticePdf } = await import("@/server/services/dispatch-notices");
    return getDispatchNoticePdf(
      env as unknown as import("@/server/integrations/provider-runtime").CommerceEnv,
      data.orderId,
    );
  });
