import { z } from "zod";
import { authenticateAdminRequest } from "@/lib/admin-auth";
import {
  profileShape,
  type WorkshopBody,
  type WorkshopMechanism,
  type WorkshopExtra,
} from "@/lib/workshop";
import { PERSONALIZATION_BASE_PRICE_BANI } from "@/lib/personalization";
import { reviewJson, sameOrigin } from "../review-accounts";
import { boundedJson } from "./bounded-json";

const edit = z
  .object({
    slug: z.string().min(1).max(128),
    version: z.number().int().nonnegative(),
    measured: z.boolean(),
    profile: profileShape,
  })
  .strict();
export async function handleWorkshop(request: Request, env: Env) {
  const path = new URL(request.url).pathname;
  const adminRoute = path === "/api/v1/admin/workshop";
  if (!adminRoute && path !== "/api/v1/workshop") return null;
  try {
    const admin = adminRoute
      ? await authenticateAdminRequest(
          request,
          env,
          request.method === "GET" ? "catalog.read" : "catalog.write",
        )
      : null;
    if (request.method === "PUT" && admin) {
      sameOrigin(request);
      const parsed = edit.safeParse(await boundedJson(request, 6000));
      if (!parsed.success) return reviewJson({ error: "Profil dimensional invalid." }, 422);
      const d = parsed.data;
      const row = await env.DB.prepare(
        `INSERT INTO studio_profile_versions(product_id,version,profile_json,measured,author)
        SELECT p.id,?2+1,?3,?4,?5 FROM products p WHERE p.slug=?1 AND ?2=COALESCE((SELECT MAX(version) FROM studio_profile_versions WHERE product_id=p.id),0)
        RETURNING version`,
      )
        .bind(d.slug, d.version, JSON.stringify(d.profile), Number(d.measured), admin.id)
        .first();
      return row
        ? reviewJson({ data: row })
        : reviewJson({ error: "Profil modificat între timp sau produs necunoscut." }, 409);
    }
    if (request.method !== "GET") return reviewJson({ error: "Metodă nepermisă." }, 405);
    const [bodies, mechanisms, extras] = await env.DB.batch([
      env.DB.prepare(
        `SELECT p.slug,p.name,s.version,s.profile_json,s.measured FROM studio_profile_versions s JOIN products p ON p.id=s.product_id WHERE p.status='active' AND s.version=(SELECT MAX(version) FROM studio_profile_versions WHERE product_id=p.id) ORDER BY (p.slug='kitten') DESC,p.name`,
      ),
      env.DB.prepare(
        `SELECT b.slug body,p.slug,m.title,c.verified FROM studio_compatibility c JOIN products b ON b.id=c.body_product_id JOIN product_variants v ON v.id=c.mechanism_variant_id JOIN products p ON p.id=v.product_id JOIN melodies m ON m.id=v.melody_id WHERE p.status='active' AND v.status='active' AND p.slug NOT LIKE 'hp-%' AND p.slug!='got-winter' ORDER BY p.name`,
      ),
      env.DB.prepare(
        `SELECT s.id,s.name,s.short_description description,b.unit_amount_bani price,s.status FROM service_offerings s JOIN billing_prices b ON b.id=s.id||'-ron' AND b.service_offering_id=s.id WHERE s.id IN ('studio-fragrance','studio-exterior','studio-wrap','studio-restore') AND s.status NOT IN ('retired','paused') ORDER BY s.rowid`,
      ),
    ]);
    return reviewJson({
      data: {
        base: PERSONALIZATION_BASE_PRICE_BANI,
        bodies: bodies.results.map((raw) => {
          const { profile_json, ...row } = raw as Record<string, unknown>;
          return { ...row, profile: JSON.parse(String(profile_json)) } as WorkshopBody;
        }),
        mechanisms: mechanisms.results as unknown as WorkshopMechanism[],
        extras: extras.results as unknown as WorkshopExtra[],
      },
    });
  } catch (error) {
    const status =
      error && typeof error === "object" && "statusCode" in error ? Number(error.statusCode) : 500;
    return reviewJson(
      { error: status === 403 ? "Acces nepermis." : "Atelierul nu a putut procesa cererea." },
      status,
    );
  }
}
