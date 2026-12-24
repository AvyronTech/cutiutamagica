import { safeErrorMetadata } from "@/server/security/logging";
import { parseCustomerBirthDate } from "@/lib/customer-profile";
import { z } from "zod";
import { boundedJson } from "./bounded-json";
import { currentReviewer, reviewJson } from "../review-accounts";
import {
  CustomerRewardError,
  awardMagicStarsForShare,
  magicRewardsDashboard,
  reconcileMagicStarsAccount,
  redeemMagicStars,
  saveCustomerBirthday,
  saveGiftProfile,
} from "../services/magic-rewards";

const profileSchema = z.object({
  recipients: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  occasions: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  themes: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
});
const eventSchema = z
  .object({
    occasion: z.enum([
      "birthday_partner",
      "relationship_anniversary",
      "child_day",
      "christmas",
      "secret_santa",
      "birthday",
      "other",
    ]),
    personName: z.string().trim().min(1).max(80),
    eventMonth: z.number().int().min(1).max(12),
    eventDay: z.number().int().min(1).max(31),
    reminderDays: z.array(z.number().int().min(0).max(90)).min(1).max(5).default([7, 3]),
    emailEnabled: z.boolean().default(true),
    productSlug: z
      .string()
      .regex(/^[a-z0-9-]{1,128}$/)
      .nullable()
      .default(null),
    greetingCard: z.boolean().default(false),
  })
  .refine(
    ({ eventMonth, eventDay }) => {
      const date = new Date(Date.UTC(2024, eventMonth - 1, eventDay));
      return date.getUTCMonth() === eventMonth - 1 && date.getUTCDate() === eventDay;
    },
    { message: "Data calendaristică nu este validă." },
  );
const birthdaySchema = z
  .object({
    month: z.number().int().min(1).max(12),
    day: z.number().int().min(1).max(31),
  })
  .strict()
  .refine(
    ({ month, day }) => {
      const date = new Date(Date.UTC(2024, month - 1, day));
      return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
    },
    { message: "Data aniversării nu este validă." },
  );
const birthdayUpdateSchema = z.union([
  z.object({ birthDate: z.string().max(10).nullable() }).strict(),
  birthdaySchema,
]);
const shareSchema = z.object({
  channel: z.enum(["native", "facebook", "linkedin", "pinterest", "x", "bluesky"]),
  productId: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{1,128}$/),
  actionId: z.string().uuid(),
});

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin)
    throw new CustomerRewardError("Cerere nepermisă.", 403);
}

export async function handleCustomerLoyalty(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/v1/customer/")) return null;
  try {
    const account = await currentReviewer(request, env);
    if (!account) return reviewJson({ error: { message: "Autentificare necesară." } }, 401);
    if (url.pathname === "/api/v1/customer/shipping-benefit" && request.method === "GET")
      // Older checkout tabs still request the retired offer.
      return reviewJson({ data: { eligible: false } });
    if (url.pathname === "/api/v1/customer/rewards" && request.method === "GET")
      return reviewJson({ data: await magicRewardsDashboard(env.DB, account) });
    if (request.method !== "GET") sameOrigin(request);
    if (url.pathname === "/api/v1/customer/rewards/email-preference" && request.method === "PUT") {
      const data = z.object({ enabled: z.boolean() }).parse(await boundedJson(request, 1_000));
      await env.DB.prepare(
        `UPDATE review_accounts
         SET reward_email_enabled=?2,
             reward_email_opted_in_at=CASE WHEN ?2=1
               THEN COALESCE(reward_email_opted_in_at,strftime('%Y-%m-%dT%H:%M:%fZ','now'))
               ELSE NULL END
         WHERE id=?1 AND status='active'`,
      )
        .bind(account.id, data.enabled ? 1 : 0)
        .run();
      return reviewJson({ data: { enabled: data.enabled } });
    }
    if (url.pathname === "/api/v1/customer/gift-profile" && request.method === "PUT") {
      const data = profileSchema.parse(await boundedJson(request, 12_000));
      await saveGiftProfile(env.DB, account.id, data);
      return reviewJson({ data: { saved: true } });
    }
    if (url.pathname === "/api/v1/customer/gift-calendar" && request.method === "POST") {
      const data = eventSchema.parse(await boundedJson(request, 12_000));
      const id = crypto.randomUUID();
      const product = data.productSlug
        ? await env.DB.prepare(
            "SELECT id FROM products WHERE slug=?1 AND status='active' AND published_at IS NOT NULL AND product_type='music_box' AND storefront_state IN ('available','out_of_stock')",
          )
            .bind(data.productSlug)
            .first<{ id: string }>()
        : null;
      if (data.productSlug && !product)
        throw new CustomerRewardError("Alege o cutiuță publică din catalog.", 400);
      await env.DB.prepare(
        `INSERT INTO gift_calendar_events(
           id,review_account_id,occasion,person_name,event_month,event_day,reminder_days_json,email_enabled,planned_product_id,greeting_card
         ) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)`,
      )
        .bind(
          id,
          account.id,
          data.occasion,
          data.personName,
          data.eventMonth,
          data.eventDay,
          JSON.stringify([...new Set(data.reminderDays)].sort((a, b) => b - a)),
          data.emailEnabled ? 1 : 0,
          product?.id ?? null,
          data.greetingCard ? 1 : 0,
        )
        .run();
      return reviewJson({ data: { id } }, 201);
    }
    const eventMatch = url.pathname.match(/^\/api\/v1\/customer\/gift-calendar\/([a-f0-9-]{36})$/);
    if (eventMatch && request.method === "PATCH") {
      const data = z.object({ emailEnabled: z.boolean() }).parse(await boundedJson(request, 1_000));
      const updated = await env.DB.prepare(
        `UPDATE gift_calendar_events SET email_enabled=?3,
         updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
         WHERE id=?1 AND review_account_id=?2 RETURNING id`,
      )
        .bind(eventMatch[1], account.id, data.emailEnabled ? 1 : 0)
        .first<{ id: string }>();
      if (!updated) return reviewJson({ error: { message: "Momentul nu a fost găsit." } }, 404);
      return reviewJson({ data: { saved: true } });
    }
    if (eventMatch && request.method === "DELETE") {
      await env.DB.prepare("DELETE FROM gift_calendar_events WHERE id=?1 AND review_account_id=?2")
        .bind(eventMatch[1], account.id)
        .run();
      return reviewJson({ data: { deleted: true } });
    }
    if (url.pathname === "/api/v1/customer/rewards/redeem" && request.method === "POST") {
      const { fromCart } = request.body
        ? z
            .object({ fromCart: z.boolean().default(false) })
            .parse(await boundedJson(request, 1_000))
        : { fromCart: false };
      await reconcileMagicStarsAccount(env.DB, account);
      return reviewJson({ data: await redeemMagicStars(env.DB, account.id, fromCart) }, 201);
    }
    if (url.pathname === "/api/v1/customer/rewards/birthday" && request.method === "PUT") {
      const data = birthdayUpdateSchema.parse(await boundedJson(request, 2_000));
      if ("birthDate" in data) {
        const birthday = data.birthDate ? parseCustomerBirthDate(data.birthDate) : null;
        if (data.birthDate !== null && !birthday)
          throw new CustomerRewardError(
            "Introdu o dată de naștere validă în formatul dd/mm/yyyy.",
            400,
          );
        await saveCustomerBirthday(env.DB, account.id, birthday);
        return reviewJson({ data: { saved: true, birthday } });
      }
      await saveCustomerBirthday(env.DB, account.id, data);
      return reviewJson({ data: { saved: true } });
    }
    if (url.pathname === "/api/v1/customer/rewards/share" && request.method === "POST") {
      const data = shareSchema.parse(await boundedJson(request, 2_000));
      const result = await awardMagicStarsForShare(env.DB, { accountId: account.id, ...data });
      return reviewJson({ data: result }, result.awarded ? 201 : 200);
    }
    return reviewJson({ error: { message: "Pagina nu există." } }, 404);
  } catch (error) {
    const status =
      error instanceof z.ZodError ? 400 : error instanceof CustomerRewardError ? error.status : 500;
    if (status === 500) console.error("customer.loyalty_failed", safeErrorMetadata(error));
    return reviewJson(
      {
        error: {
          message:
            error instanceof CustomerRewardError
              ? error.message
              : error instanceof z.ZodError
                ? "Verifică datele introduse."
                : "Operația nu este disponibilă momentan. Încearcă din nou.",
        },
      },
      status,
    );
  }
}
