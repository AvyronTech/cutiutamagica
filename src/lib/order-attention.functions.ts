import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { assertPermission, requireAdminAuth } from "@/lib/admin-auth";
import { assertSameOrigin } from "@/server/security/policy";
import { attentionSettingsSchema, type AttentionSettings } from "@/lib/order-attention";
export const getAttentionSettings = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(({ context }) => {
    assertPermission(context.admin, "orders.read");
    return env.DB.prepare(
      "SELECT dispatch_hours,invoice_hours,cod_hours FROM order_attention_settings WHERE id=1",
    ).first<AttentionSettings>();
  });
export const saveAttentionSettings = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(attentionSettingsSchema)
  .handler(async ({ context, data }) => {
    assertSameOrigin(getRequest());
    assertPermission(context.admin, "team.write");
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE order_attention_settings SET dispatch_hours=?1,invoice_hours=?2,cod_hours=?3 WHERE id=1",
      ).bind(data.dispatch_hours, data.invoice_hours, data.cod_hours),
      env.DB.prepare(
        "INSERT INTO audit_log(id,actor_admin_user_id,actor_label,action,entity_type,entity_id,after_json,metadata_json) VALUES(?1,?2,?3,'orders.attention.settings','order_attention_settings','1',?4,'{}')",
      ).bind(crypto.randomUUID(), context.admin.id, context.admin.email, JSON.stringify(data)),
    ]);
    return data;
  });
