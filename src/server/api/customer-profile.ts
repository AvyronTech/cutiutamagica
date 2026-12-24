import { z } from "zod";
import {
  avatarEdge,
  avatarUploadLimit,
  customerAvatarPath,
  customerProfilePath,
  isCustomerAvatarPreset,
  parseCustomerBirthDate,
  type CustomerProfile,
  type CustomerProfileAddress,
} from "@/lib/customer-profile";
import { imageDimensions } from "@/lib/workshop-image";
import { isBucharest } from "@/lib/bucharest-sector";
import { normalizeCustomerPhone } from "../customer-password";
import {
  currentReviewer,
  ensureCommerceCustomer,
  requestIP,
  reviewFailure,
  reviewJson,
  reviewRate,
  sameOrigin,
} from "../review-accounts";
import { safeErrorMetadata } from "../security/logging";
import { boundedBytes, boundedJson } from "./bounded-json";

const addressSchema = z
  .object({
    recipientName: z.string().trim().min(2).max(120).optional(),
    recipientPhone: z.string().trim().max(32).optional(),
    line1: z.string().trim().max(300).default(""),
    city: z.string().trim().max(120).default(""),
    county: z.string().trim().max(120).default(""),
    postalCode: z
      .string()
      .trim()
      .regex(/^[0-9]{0,6}$/)
      .default(""),
    sector: z.number().int().min(0).max(6).default(0),
  })
  .strict();
const profileInput = z
  .object({
    displayName: z
      .string()
      .trim()
      .max(60)
      .refine((name) => !name || name.length >= 2)
      .optional(),
    phone: z.string().trim().max(32).optional(),
    address: addressSchema.nullable().optional(),
    birthDate: z.string().max(10).nullable().optional(),
  })
  .strict();
const avatarInput = z
  .object({ preset: z.string().max(32).refine(isCustomerAvatarPreset).nullable() })
  .strict();

type ProfileRow = {
  display_name: string;
  customer_id: string | null;
  phone: string | null;
  avatar_preset: string | null;
  avatar_object_key: string | null;
  birth_month: number | null;
  birth_day: number | null;
  birth_year: number | null;
  profile_address_draft_json: string | null;
};

const avatarKeyPattern = /^private\/customer-avatars\/[a-f0-9-]{36}\.jpg$/;
const profileAddressId = (id: string) => `profile-address:${id}`;

async function profileRow(db: D1Database, id: string) {
  return db
    .prepare(
      `SELECT a.display_name,c.id AS customer_id,
          COALESCE(a.contact_phone_e164,a.phone_e164) AS phone,a.avatar_preset,a.avatar_object_key,
          a.birth_month,a.birth_day,a.birth_year,a.profile_address_draft_json
     FROM review_accounts a LEFT JOIN customers c ON c.id=a.customer_id AND c.status='active'
     WHERE a.id=?1 AND a.status='active'`,
    )
    .bind(id)
    .first<ProfileRow>();
}

async function profile(db: D1Database, id: string, known?: ProfileRow): Promise<CustomerProfile> {
  const row = known ?? (await profileRow(db, id));
  if (!row) throw reviewFailure("Sesiunea a expirat.", 401);
  const address = row.customer_id
    ? await db
        .prepare(
          `SELECT full_name AS recipientName,phone_e164 AS recipientPhone,line1,city,county,COALESCE(postal_code,'') AS postalCode,sector
       FROM customer_addresses WHERE id=?1 AND customer_id=?2`,
        )
        .bind(profileAddressId(id), row.customer_id)
        .first<CustomerProfileAddress>()
    : null;
  const objectKey = row.avatar_object_key;
  const preset = row.avatar_preset;
  return {
    accountId: id,
    displayName: row.display_name,
    phone: row.phone ?? "",
    address,
    addressDraft: row.profile_address_draft_json
      ? addressSchema.parse(JSON.parse(row.profile_address_draft_json))
      : null,
    birthday:
      row.birth_day && row.birth_month
        ? { day: row.birth_day, month: row.birth_month, year: row.birth_year }
        : null,
    avatar:
      objectKey && avatarKeyPattern.test(objectKey)
        ? { url: `${customerAvatarPath}?v=${objectKey.split("/").at(-1)}` }
        : preset && isCustomerAvatarPreset(preset)
          ? { preset }
          : null,
  };
}

function profilePhone(value: string) {
  const compact = value.replace(/[\s().-]/g, "");
  return /^0[1-9]\d{8}$/.test(compact) ? `+40${compact.slice(1)}` : normalizeCustomerPhone(compact);
}

async function saveProfile(
  request: Request,
  env: Env,
  reviewer: NonNullable<Awaited<ReturnType<typeof currentReviewer>>>,
) {
  const result = profileInput.safeParse(await boundedJson(request, 3000));
  if (!result.success) throw reviewFailure("Verifică numele, telefonul și adresa de livrare.");
  const { displayName, address, birthDate, phone: rawPhone } = result.data;
  const birthday = birthDate ? parseCustomerBirthDate(birthDate) : null;
  if (birthDate != null && !birthday)
    throw reviewFailure("Introdu o dată de naștere validă în formatul dd/mm/yyyy.");
  const phone = rawPhone ? profilePhone(rawPhone) : null;
  if (rawPhone && !phone)
    throw reviewFailure("Introdu un număr de telefon valid, de exemplu 07… sau +40….");
  let row = await profileRow(env.DB, reviewer.id);
  if (!row) throw reviewFailure("Sesiunea a expirat.", 401);
  const recipientPhone = address?.recipientPhone
    ? profilePhone(address.recipientPhone)
    : (phone ?? row.phone);
  if (address?.recipientPhone && !recipientPhone)
    throw reviewFailure("Introdu un număr de telefon valid pentru destinatar.");
  const completeAddress =
    address &&
    recipientPhone &&
    address.line1.length >= 5 &&
    address.city.length >= 2 &&
    address.county.length >= 2 &&
    (!address.postalCode || address.postalCode.length === 6) &&
    (!isBucharest(address.city, address.county) || address.sector > 0);
  if (completeAddress && !row.customer_id) {
    await ensureCommerceCustomer(env, reviewer);
    row = await profileRow(env.DB, reviewer.id);
    if (!row?.customer_id) throw reviewFailure("Adresa nu poate fi salvată în acest cont.", 409);
  }

  const update = env.DB.prepare(
    `UPDATE review_accounts SET
       display_name=COALESCE(?2,display_name),contact_phone_e164=COALESCE(?3,contact_phone_e164),
       profile_address_draft_json=CASE WHEN ?4 THEN ?5 ELSE profile_address_draft_json END,
       birth_day=CASE WHEN ?6 THEN ?7 ELSE birth_day END,
       birth_month=CASE WHEN ?6 THEN ?8 ELSE birth_month END,
       birth_year=CASE WHEN ?6 THEN ?9 ELSE birth_year END
     WHERE id=?1 AND status='active'`,
  ).bind(
    reviewer.id,
    displayName || null,
    phone,
    Number(address !== undefined),
    address && !completeAddress ? JSON.stringify(address) : null,
    Number(birthDate !== undefined),
    birthday?.day ?? null,
    birthday?.month ?? null,
    birthday?.year ?? null,
  );
  const addressId = profileAddressId(reviewer.id);
  const customerId = row.customer_id;
  const statements = [update];
  if (address && completeAddress && recipientPhone && customerId) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO customer_addresses(
         id,customer_id,label,full_name,phone_e164,line1,city,county,postal_code,sector,country_code
       ) SELECT ?1,?2,'Livrare',?3,?4,?5,?6,?7,?8,?9,'RO'
       WHERE EXISTS (
         SELECT 1 FROM review_accounts a JOIN customers c ON c.id=a.customer_id
         WHERE a.id=?10 AND a.customer_id=?2 AND a.status='active' AND c.status='active'
       )
       ON CONFLICT(id) DO UPDATE SET full_name=excluded.full_name,phone_e164=excluded.phone_e164,
         line1=excluded.line1,city=excluded.city,county=excluded.county,postal_code=excluded.postal_code,
         sector=excluded.sector,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE customer_addresses.customer_id=excluded.customer_id`,
      ).bind(
        addressId,
        customerId,
        address.recipientName ?? (displayName || row.display_name),
        recipientPhone,
        address.line1,
        address.city,
        address.county,
        address.postalCode || null,
        isBucharest(address.city, address.county) ? address.sector : 0,
        reviewer.id,
      ),
    );
  } else if (address === null && customerId) {
    statements.push(
      env.DB.prepare(
        `DELETE FROM customer_addresses WHERE id=?1 AND customer_id=?2
       AND EXISTS (SELECT 1 FROM review_accounts WHERE id=?3 AND customer_id=?2 AND status='active')`,
      ).bind(addressId, customerId, reviewer.id),
    );
  }
  await env.DB.batch(statements);
  return reviewJson({ data: await profile(env.DB, reviewer.id) });
}

async function eraseAvatar(env: Env, key: string | null) {
  if (!key || !avatarKeyPattern.test(key)) return;
  try {
    await env.MEDIA.delete(key);
  } catch (error) {
    console.warn("customer.avatar_cleanup_failed", safeErrorMetadata(error));
  }
}

async function saveAvatar(request: Request, env: Env, id: string, row: ProfileRow) {
  let preset: string | null = null;
  let objectKey: string | null = null;
  if (request.method === "PUT") {
    const result = avatarInput.safeParse(await boundedJson(request, 500));
    if (!result.success) throw reviewFailure("Alege o imagine din colecția de profil.");
    preset = result.data.preset;
  } else {
    if (request.headers.get("content-type") !== "image/jpeg")
      throw reviewFailure("Fotografia trebuie trimisă în format JPEG.", 415);
    const bytes = await boundedBytes(request, avatarUploadLimit);
    const formatMessage = "Fotografia nu este validă. Alege o altă imagine.";
    let dimensions;
    try {
      dimensions = imageDimensions(bytes, "image/jpeg");
    } catch {
      throw reviewFailure(formatMessage, 415);
    }
    if (
      dimensions.width !== avatarEdge ||
      dimensions.height !== avatarEdge ||
      bytes.at(-2) !== 0xff ||
      bytes.at(-1) !== 0xd9
    )
      throw reviewFailure(formatMessage, 415);
    objectKey = `private/customer-avatars/${crypto.randomUUID()}.jpg`;
    await env.MEDIA.put(objectKey, bytes, { httpMetadata: { contentType: "image/jpeg" } });
  }
  let updated;
  try {
    updated = await env.DB.prepare(
      `UPDATE review_accounts SET avatar_preset=?2,avatar_object_key=?3
       WHERE id=?1 AND status='active' AND avatar_preset IS ?4 AND avatar_object_key IS ?5
       RETURNING id`,
    )
      .bind(id, preset, objectKey, row.avatar_preset, row.avatar_object_key)
      .first<{ id: string }>();
  } catch (error) {
    if (objectKey) {
      // The write may have committed even if D1 did not acknowledge it.
      const observed = await profileRow(env.DB, id).catch(() => undefined);
      if (observed !== undefined && observed?.avatar_object_key !== objectKey)
        await eraseAvatar(env, objectKey);
    }
    throw error;
  }
  if (!updated) {
    await eraseAvatar(env, objectKey);
    throw reviewFailure("Imaginea s-a schimbat între timp. Reîncarcă profilul.", 409);
  }
  await eraseAvatar(env, row.avatar_object_key);
  return reviewJson({ data: await profile(env.DB, id) });
}

export async function handleCustomerProfile(request: Request, env: Env): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (path !== customerProfilePath && path !== customerAvatarPath) return null;
  try {
    const reviewer = await currentReviewer(request, env);
    if (!reviewer) throw reviewFailure("Conectează-te pentru a accesa profilul.", 401);
    if (request.method === "GET") {
      const row = await profileRow(env.DB, reviewer.id);
      if (!row) throw reviewFailure("Sesiunea a expirat.", 401);
      if (path === customerProfilePath)
        return reviewJson({ data: await profile(env.DB, reviewer.id, row) });
      const key = row.avatar_object_key;
      const version = new URL(request.url).searchParams.get("v");
      const object =
        key && avatarKeyPattern.test(key) && (!version || key.endsWith("/" + version))
          ? await env.MEDIA.get(key)
          : null;
      if (!object) throw reviewFailure("Imaginea nu a fost găsită.", 404);
      return new Response(object.body, {
        headers: {
          "content-type": "image/jpeg",
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff",
          "cross-origin-resource-policy": "same-origin",
        },
      });
    }
    sameOrigin(request);
    if (path === customerProfilePath && request.method === "PUT") {
      await reviewRate(env, [`customer-details:${reviewer.id}`], 12);
      return await saveProfile(request, env, reviewer);
    }
    if (path === customerAvatarPath && ["POST", "PUT"].includes(request.method)) {
      await reviewRate(
        env,
        [`customer-avatar:${reviewer.id}`, `customer-avatar-ip:${requestIP(request)}`],
        20,
      );
      const row = await profileRow(env.DB, reviewer.id);
      if (!row) throw reviewFailure("Sesiunea a expirat.", 401);
      return await saveAvatar(request, env, reviewer.id, row);
    }
    throw reviewFailure("Metodă nepermisă.", 405);
  } catch (error) {
    const status =
      error && typeof error === "object" && "statusCode" in error ? Number(error.statusCode) : 500;
    if (status >= 500) console.error("customer.profile_failed", safeErrorMetadata(error));
    return reviewJson(
      {
        error: {
          message:
            status < 500 && error instanceof Error
              ? error.message
              : "Profilul nu este disponibil momentan.",
        },
      },
      status,
    );
  }
}
