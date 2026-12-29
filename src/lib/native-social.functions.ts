import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertPermission, requireAdminAuth } from "@/lib/admin-auth";
import { nativeChannels, nativeSocialDraftSchema } from "./native-social-contracts";
import {
  createNativeSocialDraft,
  cancelNativeSocialDraft,
  inspectNativeConnection,
  syncNativeCalendar,
  readNativeCalendar,
  readNativePostActivity,
} from "@/server/services/native-social";
import { missingSocialCredential } from "./social-connection";
import { credentialStatuses, storeCredential } from "@/server/services/growth-settings";

export const getNativeSocialCalendar = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "marketing.read");
    const [calendar, credentials] = await Promise.all([
      readNativeCalendar(env.DB),
      credentialStatuses(env),
    ]);
    const configured = new Set(
      credentials.filter((item) => item.configured).map((item) => item.provider),
    );
    return {
      ...calendar,
      missing: {
        facebook: missingSocialCredential("facebook", configured),
        instagram: missingSocialCredential("instagram", configured),
        threads: missingSocialCredential("threads", configured),
      },
    };
  });
export const connectNativeSocial = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(
    z.object({
      provider: z.enum([
        "meta_social",
        "meta_social_app",
        "threads_social",
        "meta_webhook_secret",
        "meta_webhook_verify",
      ]),
      token: z.string().trim().min(20).max(4096),
    }),
  )
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "integrations.write");
    await storeCredential(env, data.provider, data.token, context.admin.id);
    if (data.provider === "meta_webhook_secret" || data.provider === "meta_webhook_verify")
      return { ok: true };
    // Replacing a credential invalidates the previously checked account until re-verification.
    const ids =
      data.provider === "threads_social"
        ? ["social_threads_business"]
        : ["social_facebook_page", "social_instagram_business"];
    await env.DB.batch(
      ids.map((id) =>
        env.DB.prepare(
          "UPDATE social_api_connections SET status='setup_required',verified_at=NULL,expires_at=NULL,error_code=NULL WHERE account_id=?",
        ).bind(id),
      ),
    );
    return { ok: true };
  });
export const verifyNativeSocial = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(z.object({ channel: z.enum(nativeChannels) }))
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "integrations.write");
    return inspectNativeConnection(env, data.channel, context.admin.id);
  });
export const importNativeSocial = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(z.object({ channel: z.enum(nativeChannels) }))
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "marketing.write");
    try {
      return await syncNativeCalendar(env, data.channel, context.admin.id);
    } catch {
      throw new Error(
        "Calendarul nu a putut fi sincronizat. Verifică tokenul și permisiunile din Meta.",
      );
    }
  });
export const saveNativeSocialDraft = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(nativeSocialDraftSchema)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "marketing.write");
    return createNativeSocialDraft(env, data, context.admin.id);
  });

export const getNativePostActivity = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(z.object({ postId: z.string().max(128) }))
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "marketing.read");
    try {
      return await readNativePostActivity(env, data.postId);
    } catch {
      throw new Error(
        "Comentariile sau răspunsurile necesită permisiunea corespunzătoare pentru acest cont.",
      );
    }
  });

export const cancelNativeSocial = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(z.object({ postId: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "marketing.write");
    return cancelNativeSocialDraft(env, data.postId, context.admin.id);
  });
