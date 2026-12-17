import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { handleReviews, listPublicReviewRatings, listReviews } from "./api/reviews";
import { handleReviewAccount, currentReviewer, digest } from "./review-accounts";
import { authenticateAdminRequest } from "@/lib/admin-auth";
import { validReviewSource } from "@/lib/reviews";
vi.mock("@/lib/admin-auth", () => ({
  authenticateAdminRequest: vi.fn(async () => ({ id: "test-admin", email: "test@example.test" })),
}));
let sqlite: DatabaseSync;
class Statement {
  private args: Record<string, SQLInputValue> = {};
  constructor(private sql: string) {}
  bind(...args: SQLInputValue[]) {
    this.args = Object.fromEntries(args.map((v, i) => [`?${i + 1}`, v]));
    return this;
  }
  execute() {
    const q = sqlite.prepare(this.sql);
    const result = q.run(this.args);
    return { success: true, meta: { changes: Number(result.changes) } };
  }
  async run() {
    return this.execute();
  }
  async all() {
    return { results: sqlite.prepare(this.sql).all(this.args) };
  }
  async first() {
    return sqlite.prepare(this.sql).get(this.args) ?? null;
  }
}
function bindings() {
  const cache = new Map<string, string>();
  const media = new Map<string, { bytes: ArrayBuffer; contentType: string }>();
  return {
    DB: {
      prepare: (sql: string) => new Statement(sql),
      async batch(statements: Statement[]) {
        sqlite.exec("BEGIN");
        try {
          const results = statements.map((s) => s.execute());
          sqlite.exec("COMMIT");
          return results;
        } catch (e) {
          sqlite.exec("ROLLBACK");
          throw e;
        }
      },
    },
    CACHE: {
      async get(k: string) {
        return cache.get(k) ?? null;
      },
      async put(k: string, v: string) {
        cache.set(k, v);
      },
      async delete(k: string) {
        cache.delete(k);
      },
    },
    MEDIA: {
      async put(
        key: string,
        body: BodyInit,
        options?: { httpMetadata?: { contentType?: string } },
      ) {
        const bytes = await new Response(body).arrayBuffer();
        media.set(key, {
          bytes,
          contentType: options?.httpMetadata?.contentType || "application/octet-stream",
        });
        return { size: bytes.byteLength };
      },
      async get(key: string) {
        const object = media.get(key);
        return (
          object && {
            body: object.bytes.slice(0),
            httpEtag: '"local-test-photo"',
            writeHttpMetadata(headers: Headers) {
              headers.set("content-type", object.contentType);
            },
          }
        );
      },
      async delete(key: string) {
        media.delete(key);
      },
    },
  } as unknown as Env;
}

let env: Env;
beforeEach(() => {
  sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON");
  const dir = resolve("cloudflare/d1/migrations"),
    files = readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .sort();
  for (const file of files.filter((f) => f.slice(0, 4) < "0019"))
    sqlite.exec(readFileSync(resolve(dir, file), "utf8"));
  for (const file of ["0001_music_boxes.sql", "0002_vinted_catalog.sql", "0003_vinted_prices.sql"])
    sqlite.exec(readFileSync(resolve("cloudflare/d1/seed", file), "utf8"));
  sqlite.exec(
    "INSERT INTO admin_users(id,external_subject,email) VALUES('test-admin','test-admin','test@example.test')",
  );
  for (const file of files.filter((f) => f.slice(0, 4) >= "0019"))
    sqlite.exec(readFileSync(resolve(dir, file), "utf8"));
  env = bindings();
  Object.assign(env, { APP_ENV: "production", PUBLIC_SITE_URL: "https://cutiutamagica.eu" });
});
afterEach(() => {
  sqlite.close();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
function request(path: string, body?: unknown, cookie?: string, method = body ? "POST" : "GET") {
  return new Request(`https://cutiutamagica.eu/api/v1/${path}`, {
    method,
    headers: {
      origin: "https://cutiutamagica.eu",
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
const input = {
  productSlug: "hp-keeper",
  displayName: "Andreea M.",
  email: "private@example.test",
  rating: 4,
  body: "O cutiuță cu detalii frumoase și mecanism interesant.",
  language: "ro",
  countryCode: "RO",
  consent: true,
};
async function submit(body: unknown = input, cookie?: string) {
  return (await handleReviews(request("reviews", body, cookie), env))!;
}
async function moderate(id: string, status = "approved", version = 1) {
  return (await handleReviews(
    request(
      `admin/reviews/${id}`,
      { status, expectedVersion: version, featured: false, note: "Notă privată" },
      undefined,
      "PATCH",
    ),
    env,
  ))!;
}
async function reviewId() {
  const r = await submit();
  expect(r.status).toBe(201);
  return ((await r.json()) as { data: { id: string } }).data.id;
}

describe("reviews and moderation using real SQLite", () => {
  it("only exposes approved ratings grouped by visible product", async () => {
    const id = await reviewId();
    expect((await moderate(id)).ok).toBe(true);
    sqlite
      .prepare(
        `INSERT INTO product_reviews(id,product_id,display_name,rating,body,language,origin,status)
         SELECT 'approved-second',product_id,'Second reviewer',5,'A verified local test review.','ro','guest','approved'
         FROM product_reviews WHERE id=?
         UNION ALL
         SELECT 'pending-review',product_id,'Third reviewer',1,'This review is not published.','ro','guest','pending'
         FROM product_reviews WHERE id=?`,
      )
      .run(id, id);
    expect(await listPublicReviewRatings(env)).toEqual({ "hp-keeper": { total: 2, average: 4.5 } });
    sqlite.exec("UPDATE products SET published_at=NULL WHERE slug='hp-keeper'");
    expect(await listPublicReviewRatings(env)).toEqual({});
  });

  it("keeps imported ratings out of Google aggregates while retaining visible source attribution", async () => {
    const id = await reviewId();
    await moderate(id);
    sqlite
      .prepare(
        `INSERT INTO product_reviews(id,product_id,display_name,rating,body,language,source,source_url,origin,status)
      SELECT 'imported-schema-test',product_id,'External customer',1,'A genuine externally sourced opinion.','en','trendyol','https://www.trendyol.com/product/reviews','import','approved' FROM product_reviews WHERE id=?`,
      )
      .run(id);
    const data = await listReviews(env, "hp-keeper");
    expect(data).toMatchObject({ total: 2, average: 2.5, nativeTotal: 1, nativeAverage: 4 });
    expect(data.reviews.find((r) => r.id === id)).toMatchObject({
      schemaEligible: true,
      publishedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
    expect(data.reviews.find((r) => r.id === "imported-schema-test")).toMatchObject({
      schemaEligible: false,
      publishedAt: null,
      source: "trendyol",
    });
  });

  it("keeps guests pending until explicit admin approval, excludes private data, and allows withdrawal", async () => {
    const id = await reviewId();
    expect((await listReviews(env, "hp-keeper")).reviews).toHaveLength(0);
    expect((await moderate(id)).status).toBe(200);
    const visible = await listReviews(env, "hp-keeper");
    expect(visible.total).toBe(1);
    expect(visible.average).toBe(4);
    expect(visible.reviews[0]).toMatchObject({
      productSlug: "hp-keeper",
      displayName: "Andreea M.",
      source: "store",
      countryCode: "RO",
    });
    expect(visible.reviews[0].productName).not.toContain("14+");
    expect(JSON.stringify(visible)).not.toMatch(/private@example|Notă privată|password|account_id/);
    expect((await moderate(id, "pending", 2)).status).toBe(200);
    expect((await listReviews(env, null)).total).toBe(0);
  });
  it("protects moderation by permission, origin and optimistic concurrency with an audit trail", async () => {
    const id = await reviewId();
    vi.mocked(authenticateAdminRequest).mockRejectedValueOnce(
      Object.assign(new Error("Interzis"), { statusCode: 403 }),
    );
    expect((await moderate(id)).status).toBe(403);
    expect((await moderate(id)).status).toBe(200);
    expect((await moderate(id, "rejected")).status).toBe(409);
    expect(
      sqlite.prepare("SELECT count(*) n FROM audit_log WHERE action='review.moderated'").get()!.n,
    ).toBe(1);
    expect(authenticateAdminRequest).toHaveBeenLastCalledWith(
      expect.any(Request),
      env,
      "catalog.write",
    );
  });
  it("deletes a review from active moderation and restores it without changing submission time", async () => {
    const id = await reviewId();
    const submittedAt = "2026-12-17T05:23:41.123Z";
    sqlite.prepare("UPDATE product_reviews SET created_at=? WHERE id=?").run(submittedAt, id);
    expect((await moderate(id, "approved")).status).toBe(200);
    expect((await listReviews(env, null)).total).toBe(1);

    expect((await moderate(id, "deleted", 2)).status).toBe(200);
    expect((await listReviews(env, null)).total).toBe(0);
    expect(await listPublicReviewRatings(env)).toEqual({});
    const active = (await handleReviews(request("admin/reviews?status=all"), env))!;
    expect(((await active.json()) as { data: unknown }).data).toMatchObject({
      reviews: [],
      counts: [{ status: "deleted", count: 1 }],
    });
    const archive = (await handleReviews(request("admin/reviews?status=deleted"), env))!;
    expect(
      ((await archive.json()) as { data: { reviews: unknown[] } }).data.reviews[0],
    ).toMatchObject({
      id,
      status: "deleted",
      createdAt: submittedAt,
      version: 3,
      featured: 0,
    });
    expect((await moderate(id, "approved", 3)).status).toBe(409);
    expect(() =>
      sqlite.prepare("UPDATE product_reviews SET status='approved' WHERE id=?").run(id),
    ).toThrow();

    expect((await moderate(id, "pending", 3)).status).toBe(200);
    const pending = (await handleReviews(request("admin/reviews?status=pending"), env))!;
    expect(
      ((await pending.json()) as { data: { reviews: unknown[] } }).data.reviews[0],
    ).toMatchObject({
      id,
      status: "pending",
      createdAt: submittedAt,
      deletedAt: null,
      version: 4,
    });
    expect((await moderate(id, "approved", 4)).status).toBe(200);
    expect((await listReviews(env, null)).total).toBe(1);
    expect(
      sqlite.prepare("SELECT created_at,deleted_at FROM product_reviews WHERE id=?").get(id),
    ).toMatchObject({ created_at: submittedAt, deleted_at: null });
    expect(
      sqlite
        .prepare("SELECT count(*) n FROM audit_log WHERE entity_id=? AND action='review.moderated'")
        .get(id)!.n,
    ).toBe(4);
  });
  it("validates stars, guest data, consent, honeypot and body size", async () => {
    for (const extra of [
      { rating: 0 },
      { rating: 6 },
      { rating: 2.5 },
      { email: "invalid" },
      { displayName: "A" },
      { consent: false },
      { countryCode: "ZZ" },
      { website: "spam" },
    ])
      expect((await submit({ ...input, ...extra })).status).toBe(400);
    expect((await submit({ ...input, body: "x".repeat(9000) })).status).toBe(413);
    const forged = request("reviews", input);
    forged.headers.set("origin", "https://other.test");
    expect((await handleReviews(forged, env))!.status).toBe(403);
  });
  it("ignores forged approval, source and account identity from public submissions", async () => {
    expect(
      (
        await submit({
          ...input,
          status: "approved",
          source: "emag",
          featured: true,
          account_id: "forged",
        })
      ).status,
    ).toBe(201);
    expect(
      sqlite.prepare("SELECT status,source,featured,account_id FROM product_reviews").get(),
    ).toMatchObject({ status: "pending", source: "store", featured: 0, account_id: null });
    expect((await submit()).status).toBe(409);
  });
  it("keeps personalized reviews separate from catalog reviews and their ratings", async () => {
    sqlite.prepare("UPDATE products SET storefront_state='available' WHERE slug='kitten'").run();
    const wrongBody = await submit({ ...input, scope: "workshop" });
    expect(wrongBody.status).toBe(404);

    const normal = await submit({ ...input, productSlug: "kitten", rating: 5 });
    const workshop = await submit({
      ...input,
      productSlug: "kitten",
      scope: "workshop",
      rating: 2,
    });
    expect(normal.status).toBe(201);
    expect(workshop.status).toBe(201);
    const normalId = (await normal.json<{ data: { id: string } }>()).data.id;
    const workshopId = (await workshop.json<{ data: { id: string } }>()).data.id;
    expect((await listReviews(env, null, 0, 20, "workshop")).total).toBe(0);
    expect((await moderate(normalId)).status).toBe(200);
    expect((await moderate(workshopId)).status).toBe(200);
    expect((await listReviews(env, "kitten")).reviews.map((review) => review.id)).toEqual([
      normalId,
    ]);
    expect(await listPublicReviewRatings(env)).toEqual({ kitten: { total: 1, average: 5 } });
    const atelier = await listReviews(env, null, 0, 20, "workshop");
    expect(atelier).toMatchObject({
      total: 1,
      average: 2,
      nativeTotal: 0,
      reviews: [
        {
          id: workshopId,
          scope: "workshop",
          productName: "Cutiuță muzicală personalizată · Bej",
          schemaEligible: false,
        },
      ],
    });
    const admin = (await handleReviews(
      request("admin/reviews?status=approved&scope=workshop"),
      env,
    ))!;
    expect((await admin.json<{ data: { reviews: unknown[] } }>()).data.reviews).toMatchObject([
      { id: workshopId },
    ]);
  });
  it("permits an authenticated atelier reviewer to upload a photo, visible to admins before approval and public only after approval", async () => {
    const accountId = "workshop-review-account";
    const token = "a".repeat(64);
    sqlite
      .prepare(
        "INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES(?,?,?,?,?)",
      )
      .run(
        accountId,
        "atelier@example.test",
        "Atelier test",
        "unused-test-hash",
        "unused-test-salt",
      );
    sqlite
      .prepare("INSERT INTO review_sessions(token_hash,account_id,expires_at) VALUES(?,?,?)")
      .run(await digest(token), accountId, Math.floor(Date.now() / 1000) + 3600);
    const cookie = `cm_reviewer=${token}`;
    const review = await submit({ ...input, productSlug: "kitten", scope: "workshop" }, cookie);
    expect(review.status).toBe(201);
    const id = (await review.json<{ data: { id: string } }>()).data.id;
    const image = readFileSync(resolve("public/icon-192.png"));
    const form = new FormData();
    form.set("photo", new File([new Uint8Array(image)], "review-test.png", { type: "image/png" }));
    const upload = new Request(`https://cutiutamagica.eu/api/v1/reviews/${id}/photo`, {
      method: "POST",
      headers: { origin: "https://cutiutamagica.eu", cookie },
      body: form,
    });
    expect((await handleReviews(upload, env))!.status).toBe(201);
    expect((await handleReviews(request(`review-media/${id}`), env))!.status).toBe(404);
    vi.mocked(authenticateAdminRequest).mockRejectedValueOnce(
      Object.assign(new Error("Interzis"), { statusCode: 403 }),
    );
    expect((await handleReviews(request(`admin/reviews/${id}/photo`), env))!.status).toBe(403);
    const adminPhoto = (await handleReviews(request(`admin/reviews/${id}/photo`), env))!;
    expect(adminPhoto.status).toBe(200);
    expect(adminPhoto.headers.get("cache-control")).toBe("private, no-store");
    expect(adminPhoto.headers.get("content-type")).toBe("image/png");
    expect((await moderate(id)).status).toBe(200);
    const reviews = await listReviews(env, null, 0, 20, "workshop");
    expect(reviews.reviews[0]).toMatchObject({
      scope: "workshop",
      photoUrl: `/api/v1/review-media/${id}`,
    });
    const photo = (await handleReviews(request(`review-media/${id}`), env))!;
    expect(photo.status).toBe(200);
    expect(photo.headers.get("cache-control")).toBe("public, no-cache, must-revalidate");
    expect(await photo.arrayBuffer()).toEqual(await adminPhoto.arrayBuffer());
    expect((await moderate(id, "pending", 2)).status).toBe(200);
    const withdrawnPhoto = (await handleReviews(request(`review-media/${id}`), env))!;
    expect(withdrawnPhoto.status).toBe(404);
    expect(withdrawnPhoto.headers.get("cache-control")).toBe("no-store");
  });
  it("accepts reviews for launched and sold-out models but rejects future products", async () => {
    sqlite
      .prepare("UPDATE products SET storefront_state='coming_soon' WHERE slug=?")
      .run(input.productSlug);
    const future = await submit();
    expect(future.status).toBe(409);
    expect((await future.json()) as object).toMatchObject({
      error: { message: "Poți trimite o recenzie după lansarea cutiuței." },
    });
    expect(sqlite.prepare("SELECT COUNT(*) AS count FROM product_reviews").get()!.count).toBe(0);
    expect((await listReviews(env, input.productSlug)).total).toBe(0);

    sqlite
      .prepare("UPDATE products SET storefront_state='out_of_stock' WHERE slug=?")
      .run(input.productSlug);
    expect((await submit()).status).toBe(201);

    sqlite
      .prepare("UPDATE products SET storefront_state='available' WHERE slug=?")
      .run(input.productSlug);
    expect((await submit({ ...input, email: "another@example.test" })).status).toBe(201);
    expect(sqlite.prepare("SELECT COUNT(*) AS count FROM product_reviews").get()!.count).toBe(2);
  });
  it("accepts critical reviews and limits repeated submissions atomically", async () => {
    expect((await submit({ ...input, rating: 1 })).status).toBe(201);
    for (let i = 0; i < 5; i++) await submit({ ...input, email: `person${i}@example.test` });
    expect((await submit({ ...input, email: "overflow@example.test" })).status).toBe(429);
  });
  it("requires a real platform URL and queues imported reviews without publishing", async () => {
    const imported = {
      ...input,
      source: "emag",
      sourceUrl: "https://emag.ro/product/reviews/123",
      authentic: true,
    };
    expect(
      (await handleReviews(
        request("admin/reviews/import", {
          ...imported,
          sourceUrl: "https://emag.ro.evil.test/review",
        }),
        env,
      ))!.status,
    ).toBe(400);
    const r = (await handleReviews(request("admin/reviews/import", imported), env))!;
    expect(r.status).toBe(201);
    expect((await listReviews(env, null)).total).toBe(0);
    const id = ((await r.json()) as { data: { id: string } }).data.id;
    expect((await moderate(id)).status).toBe(200);
    expect((await listReviews(env, null)).reviews[0]).toMatchObject({
      source: "emag",
      sourceUrl: imported.sourceUrl,
    });
    expect((await handleReviews(request("admin/reviews/import", imported), env))!.status).toBe(409);
  });
  it("never inserts sample reviews or public demonstration metadata in any environment", async () => {
    for (const APP_ENV of ["local", "production"]) {
      Object.assign(env, {
        APP_ENV,
        PUBLIC_SITE_URL: APP_ENV === "local" ? "http://localhost:3000" : "https://cutiutamagica.eu",
      });
      const result = await listReviews(env, null);
      expect(result.reviews).toEqual([]);
      expect(result.total).toBe(0);
      expect(result.average).toBeNull();
      expect(result).not.toHaveProperty("demo");
    }
  });
  it("removes 14+ from titles while retaining product age information in details", () => {
    expect(sqlite.prepare("SELECT COUNT(*) n FROM products WHERE name LIKE '%14+%'").get()!.n).toBe(
      0,
    );
    expect(
      sqlite.prepare("SELECT details_json FROM products WHERE slug='hp-keeper'").get()!
        .details_json,
    ).toContain("14+");
  });
  it("only accepts source URLs belonging to the named platform", () => {
    expect(validReviewSource("facebook", "https://www.facebook.com/page/reviews/12")).toBe(true);
    expect(validReviewSource("emag", "https://emag.ro/")).toBe(false);
    expect(validReviewSource("emag", "javascript:alert(1)")).toBe(false);
    expect(validReviewSource("olx", "https://olx.ro@evil.test/review")).toBe(false);
  });
});

describe("customer Google OpenID Connect accounts", () => {
  function enableGoogle() {
    Object.assign(env, {
      CUSTOMER_GOOGLE_CLIENT_ID: "google-client-id.apps.googleusercontent.com",
      CUSTOMER_GOOGLE_CLIENT_SECRET: "google-client-secret",
    });
  }

  async function beginGoogleLogin() {
    const response = (await handleReviewAccount(request("reviewer/oauth/google"), env))!;
    expect(response.status).toBe(302);
    const location = new URL(response.headers.get("location")!);
    const state = location.searchParams.get("state")!;
    const stateCookie = response.headers.get("set-cookie")!;
    return { location, state, stateCookie };
  }

  it("keeps OAuth visibly disabled until the two Worker secrets exist", async () => {
    const providers = (await handleReviewAccount(request("reviewer/providers"), env))!;
    expect(await providers.json()).toEqual({
      data: {
        google: { enabled: false },
        apple: { enabled: false },
        email: { enabled: false },
        facebook: { enabled: false },
      },
    });

    const start = (await handleReviewAccount(request("reviewer/oauth/google"), env))!;
    expect(start.status).toBe(302);
    expect(start.headers.get("location")).toBe("https://cutiutamagica.eu/cont?auth=neconfigurat");
  });

  it("starts Google authorization with a short-lived, HttpOnly state cookie", async () => {
    enableGoogle();
    const { location, stateCookie } = await beginGoogleLogin();
    expect(location.origin).toBe("https://accounts.google.com");
    expect(location.searchParams.get("scope")).toBe("openid email profile");
    expect(location.searchParams.get("response_type")).toBe("code");
    expect(location.searchParams.get("redirect_uri")).toBe(
      "https://cutiutamagica.eu/api/v1/reviewer/oauth/google/callback",
    );
    expect(stateCookie).toContain("cm_customer_oauth_state=");
    expect(stateCookie).toContain("HttpOnly");
    expect(stateCookie).toContain("SameSite=Lax");
    expect(stateCookie).toContain("Secure");
  });

  it("creates an OAuth-only account, session and trusted review identity", async () => {
    enableGoogle();
    const { state, stateCookie } = await beginGoogleLogin();
    const providerFetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ access_token: "google-access-token-for-test", token_type: "Bearer" }),
      )
      .mockResolvedValueOnce(
        Response.json({
          sub: "google-subject-123",
          email: "member@example.test",
          email_verified: true,
          name: "Maria P.",
        }),
      );
    vi.stubGlobal("fetch", providerFetch);

    const callback = (await handleReviewAccount(
      request(
        `reviewer/oauth/google/callback?code=valid-code&state=${state}`,
        undefined,
        stateCookie,
      ),
      env,
    ))!;
    expect(callback.status).toBe(302);
    expect(callback.headers.get("location")).toBe("https://cutiutamagica.eu/cont");
    expect(providerFetch).toHaveBeenCalledTimes(2);

    const cookies = callback.headers.get("set-cookie")!;
    expect(cookies).toContain("cm_reviewer=");
    expect(cookies).toContain("HttpOnly");
    expect(cookies).toContain("SameSite=Strict");
    const session = cookies.match(/cm_reviewer=[a-f0-9]{64}/)?.[0];
    expect(session).toBeTruthy();
    expect(
      sqlite.prepare("SELECT email,display_name,auth_mode FROM review_accounts").get(),
    ).toMatchObject({ email: "member@example.test", display_name: "Maria P.", auth_mode: "oauth" });
    expect(
      sqlite.prepare("SELECT provider,provider_subject FROM review_oauth_identities").get(),
    ).toMatchObject({ provider: "google", provider_subject: "google-subject-123" });

    expect(await currentReviewer(request("reviewer", undefined, session), env)).toMatchObject({
      displayName: "Maria P.",
    });
    const password = "o-parola-lunga-google-2026";
    const saved = (await handleReviewAccount(
      request("reviewer/password", { password }, session),
      env,
    ))!;
    expect(saved.status).toBe(200);
    expect(
      (await handleReviewAccount(
        request("reviewer/login", { identifier: "member@example.test", password }),
        env,
      ))!.status,
    ).toBe(200);
    expect(
      (
        await submit(
          { ...input, email: "forged@example.test", displayName: "Pretend author" },
          session,
        )
      ).status,
    ).toBe(201);
    expect(
      sqlite.prepare("SELECT display_name,email,origin,status FROM product_reviews").get(),
    ).toMatchObject({
      display_name: "Maria P.",
      email: "member@example.test",
      origin: "account",
      status: "pending",
    });
  });

  it("rejects forged OAuth state and direct unverified registration", async () => {
    enableGoogle();
    const { stateCookie } = await beginGoogleLogin();
    const forged = (await handleReviewAccount(
      request(
        "reviewer/oauth/google/callback?code=valid-code&state=forged-state",
        undefined,
        stateCookie,
      ),
      env,
    ))!;
    expect(forged.status).toBe(302);
    expect(forged.headers.get("location")).toBe("https://cutiutamagica.eu/cont?auth=eroare");
    expect((await handleReviewAccount(request("reviewer/register", {}), env))!.status).toBe(410);
  });
});

describe("customer Apple authorization", () => {
  it("requires complete server secrets and binds the callback to the browser state", async () => {
    const disabled = (await handleReviewAccount(request("reviewer/oauth/apple"), env))!;
    expect(disabled.headers.get("location")).toBe(
      "https://cutiutamagica.eu/cont?auth=neconfigurat",
    );
    Object.assign(env, {
      CUSTOMER_APPLE_CLIENT_ID: "eu.cutiutamagica.web",
      CUSTOMER_APPLE_TEAM_ID: "TESTTEAM01",
      CUSTOMER_APPLE_KEY_ID: "TESTKEY01",
      CUSTOMER_APPLE_PRIVATE_KEY: "test-key",
    });
    const providers = (await handleReviewAccount(request("reviewer/providers"), env))!;
    expect(await providers.json()).toMatchObject({ data: { apple: { enabled: true } } });
    const start = (await handleReviewAccount(request("reviewer/oauth/apple?remember=1"), env))!;
    const authorization = new URL(start.headers.get("location")!);
    expect(authorization.origin).toBe("https://appleid.apple.com");
    expect(authorization.searchParams.get("response_mode")).toBe("form_post");
    expect(authorization.searchParams.get("nonce")).toBe(authorization.searchParams.get("state"));
    expect(start.headers.get("set-cookie")).toContain("SameSite=None; Secure");
    const forged = (await handleReviewAccount(
      new Request("https://cutiutamagica.eu/api/v1/reviewer/oauth/apple/callback", {
        method: "POST",
        headers: {
          cookie: start.headers.get("set-cookie") ?? "",
          "content-type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ code: "forged-code", state: "forged-state" }),
      }),
      env,
    ))!;
    expect(forged.headers.get("location")).toBe("https://cutiutamagica.eu/cont?auth=eroare");
  });
});

describe("customer email access", () => {
  it("issues a short-lived code, creates a customer session, and rejects replay", async () => {
    const send = vi.fn(async (_message: { text: string }) => ({ messageId: "email-test-1" }));
    Object.assign(env, { EMAIL: { send } });
    const providers = (await handleReviewAccount(request("reviewer/providers"), env))!;
    expect(await providers.json()).toMatchObject({ data: { email: { enabled: true } } });

    const start = (await handleReviewAccount(
      request("reviewer/email/start", { email: "maria@example.test" }),
      env,
    ))!;
    expect(start.status).toBe(200);
    const startBody = await start.text();
    const { data: challenge } = JSON.parse(startBody) as { data: { challengeId: string } };
    const sent = send.mock.calls[0]?.[0];
    const code = sent.text.match(/\bcodul (\d{8})\./)?.[1];
    expect(code).toMatch(/^\d{8}$/);
    expect(startBody).not.toContain(code);

    const verify = (await handleReviewAccount(
      request("reviewer/email/verify", {
        email: "maria@example.test",
        challengeId: challenge.challengeId,
        code,
      }),
      env,
    ))!;
    expect(verify.status).toBe(200);
    const session = verify.headers.get("set-cookie")?.match(/cm_reviewer=[a-f0-9]{64}/)?.[0];
    expect(session).toBeTruthy();
    expect(await currentReviewer(request("reviewer", undefined, session), env)).toMatchObject({
      email: "maria@example.test",
    });
    expect(
      sqlite
        .prepare("SELECT customer_id FROM review_accounts WHERE email='maria@example.test'")
        .get(),
    ).toMatchObject({
      customer_id: expect.any(String),
    });
    const replay = (await handleReviewAccount(
      request("reviewer/email/verify", {
        email: "maria@example.test",
        challengeId: challenge.challengeId,
        code,
      }),
      env,
    ))!;
    expect(replay.status).toBe(401);
  });

  it("lets a verified customer use e-mail, phone or a case-insensitive username", async () => {
    const send = vi.fn(async (_message: { text: string }) => ({ messageId: "email-test-2" }));
    Object.assign(env, { EMAIL: { send } });
    const start = (await handleReviewAccount(
      request("reviewer/email/start", { email: "client@example.test" }),
      env,
    ))!;
    const { data: challenge } = (await start.json()) as { data: { challengeId: string } };
    const code = send.mock.calls[0]?.[0].text.match(/\bcodul (\d{8})\./)?.[1];
    const verified = (await handleReviewAccount(
      request("reviewer/email/verify", {
        email: "client@example.test",
        challengeId: challenge.challengeId,
        code,
        remember: true,
      }),
      env,
    ))!;
    const session = verified.headers.get("set-cookie")?.match(/cm_reviewer=[a-f0-9]{64}/)?.[0];
    expect(verified.headers.get("set-cookie")).toContain("Max-Age=2592000");
    const setPassword = (await handleReviewAccount(
      request(
        "reviewer/password",
        {
          password: "o-parola-lunga-sigura-2026",
          phone: "0722 123 456",
          username: "Client.Test",
        },
        session,
      ),
      env,
    ))!;
    expect(setPassword.status).toBe(200);
    expect(
      sqlite
        .prepare(
          "SELECT phone_e164,password_hash,username FROM review_accounts WHERE email='client@example.test'",
        )
        .get(),
    ).toMatchObject({
      phone_e164: "+40722123456",
      username: "client.test",
      password_hash: expect.stringMatching(/^pbkdf2-sha256:/),
    });
    const wrong = (await handleReviewAccount(
      request("reviewer/login", {
        identifier: "client@example.test",
        password: "wrong",
      }),
      env,
    ))!;
    expect(wrong.status).toBe(401);
    for (const identifier of ["client@example.test", "0722 123 456", "CLIENT.TEST"]) {
      const login = (await handleReviewAccount(
        request("reviewer/login", {
          identifier,
          password: "o-parola-lunga-sigura-2026",
        }),
        env,
      ))!;
      expect(login.status).toBe(200);
      expect(login.headers.get("set-cookie")).toContain("Max-Age=86400");
      const { data } = (await login.json()) as { data: Record<string, unknown> };
      expect(Object.keys(data).sort()).toEqual(["displayName", "email", "id"]);
    }
  });
});

describe("customer email access links", () => {
  async function sendLink(redirect?: string) {
    const send = vi.fn(async (_message: { text: string }) => ({ messageId: "email-link-test" }));
    Object.assign(env, { EMAIL: { send } });
    const start = (await handleReviewAccount(
      request("reviewer/email/start", { email: "link@example.test", redirect }),
      env,
    ))!;
    expect(start.status).toBe(200);
    const {
      data: { challengeId },
    } = (await start.json()) as { data: { challengeId: string } };
    const mail = send.mock.calls[0][0].text;
    const url = new URL(mail.match(/https:\/\/\S+/)![0]);
    const [id, token] = url.hash.replace("#email-login=", "").split(".");
    expect(url.search).toBe("");
    expect(url.pathname).toBe("/auth");
    expect(id).toBe(challengeId);
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    const cookie = start.headers.get("set-cookie")!.split(";")[0];
    expect(cookie).toMatch(/^__Host-cm_customer_email_browser=/);
    return { challengeId, token, cookie, code: mail.match(/\b\d{8}\b/)![0] };
  }

  it("uses a single shared challenge for the link and code, and preserves a safe return path", async () => {
    const { challengeId, token, code, cookie } = await sendLink("/comanda");
    const wrong = (await handleReviewAccount(
      request("reviewer/email/link", { challengeId, token: "1".repeat(64) }),
      env,
    ))!;
    expect(wrong.status).toBe(401);
    const link = (await handleReviewAccount(
      request("reviewer/email/link", { challengeId, token, remember: true }, cookie),
      env,
    ))!;
    expect(link.status).toBe(200);
    expect(link.headers.get("set-cookie")).toContain("Max-Age=2592000");
    expect(await link.json()).toEqual({ data: { redirect: "/comanda" } });
    expect(
      (await handleReviewAccount(request("reviewer/email/link", { challengeId, token }), env))
        ?.status,
    ).toBe(401);
    expect(
      (
        await handleReviewAccount(
          request("reviewer/email/verify", { challengeId, code, email: "link@example.test" }),
          env,
        )
      )?.status,
    ).toBe(401);
    expect(
      sqlite.prepare("SELECT link_hash FROM customer_login_challenges WHERE id=?").get(challengeId)
        ?.link_hash,
    ).not.toBe(token);
  });

  it("asks for the e-mail address in a new browser and normalizes external destinations", async () => {
    const { challengeId, token } = await sendLink("//example.test");
    expect(
      sqlite
        .prepare("SELECT return_path FROM customer_login_challenges WHERE id=?")
        .get(challengeId)?.return_path,
    ).toBe("/cont");
    const foreign = request("reviewer/email/link", { challengeId, token });
    foreign.headers.set("origin", "https://example.test");
    expect((await handleReviewAccount(foreign, env))?.status).toBe(403);
    const ask = (await handleReviewAccount(
      request("reviewer/email/link", { challengeId, token }),
      env,
    ))!;
    expect(await ask.json()).toEqual({ data: { needsEmail: true } });
    expect(ask.headers.get("set-cookie")).toBeNull();
    const verify = (email: string) =>
      handleReviewAccount(request("reviewer/email/link", { challengeId, token, email }), env);
    expect((await verify("other@example.test"))?.status).toBe(401);
    expect((await verify("link@example.test"))?.status).toBe(200);
  });

  it("rejects expired links", async () => {
    const { challengeId, token, cookie } = await sendLink();
    sqlite.prepare("UPDATE customer_login_challenges SET expires_at=1 WHERE id=?").run(challengeId);
    const expired = await handleReviewAccount(
      request("reviewer/email/link", { challengeId, token }, cookie),
      env,
    );
    expect(expired?.status).toBe(401);
  });
});

describe("customer Facebook login", () => {
  const subject = "37204924";
  const accountToken = "f".repeat(64);
  const accountCookie = "__Host-cm_reviewer=" + accountToken;
  beforeEach(async () => {
    Object.assign(env, {
      CUSTOMER_FACEBOOK_APP_ID: "12345",
      CUSTOMER_FACEBOOK_APP_SECRET: "test-secret",
    });
    sqlite.exec(
      "INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES('fb-test','member@example.test','Membru','test','test')",
    );
    sqlite
      .prepare(
        "INSERT INTO review_sessions(token_hash,account_id,expires_at) VALUES(?,'fb-test',?)",
      )
      .run(await digest(accountToken), Math.floor(Date.now() / 1000) + 600);
  });

  async function start(link = false) {
    const response = (await handleReviewAccount(
      link
        ? request("reviewer/oauth/facebook/link", {}, accountCookie)
        : request("reviewer/oauth/facebook"),
      env,
    ))!;
    expect(response.status).toBe(303);
    const authorization = new URL(response.headers.get("location")!);
    expect(authorization.origin).toBe("https://www.facebook.com");
    const state = authorization.searchParams.get("state")!;
    const cookie = response.headers.get("set-cookie")!.split(";")[0];
    return { state, cookie };
  }

  function mockMeta(appId = "12345") {
    const fetchMock = vi.fn(async (url: URL) => {
      if (url.pathname.endsWith("/access_token"))
        return Response.json({ access_token: "mock-token" });
      expect(url.pathname).toBe("/v27.0/debug_token");
      return Response.json({
        data: { app_id: appId, user_id: subject, is_valid: true, type: "USER" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  async function callback(state: string, cookie?: string) {
    return (await handleReviewAccount(
      request(`reviewer/oauth/facebook/callback?code=mock&state=${state}`, undefined, cookie),
      env,
    ))!;
  }

  it("only signs in after explicit linking from a live signed-in customer session", async () => {
    mockMeta();
    const guest = await start();
    const unlinked = await callback(guest.state, guest.cookie);
    expect(unlinked.headers.get("location")).toContain("facebook=asociere");
    expect(unlinked.headers.get("set-cookie")).not.toContain("cm_reviewer=");
    const link = await start(true);
    const linked = await callback(link.state, link.cookie);
    expect(linked.headers.get("location")).toContain("facebook=conectat");
    expect(
      sqlite.prepare("SELECT account_id FROM review_facebook_identities").get()?.account_id,
    ).toBe("fb-test");
    const login = await start();
    const signedIn = await callback(login.state, login.cookie);
    expect(signedIn.headers.get("location")).toBe("https://cutiutamagica.eu/cont");
    expect(signedIn.headers.get("set-cookie")).toMatch(/__Host-cm_reviewer=[a-f0-9]{64}/);
  });

  it("rejects callback state mismatches, other apps and association after session revocation", async () => {
    const link = await start(true);
    const fetchMock = mockMeta("87954");
    expect((await callback(link.state, undefined)).headers.get("location")).toContain(
      "facebook=eroare",
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect((await callback(link.state, link.cookie)).headers.get("location")).toContain(
      "facebook=eroare",
    );
    mockMeta();
    sqlite.exec("DELETE FROM review_sessions");
    expect((await callback(link.state, link.cookie)).headers.get("location")).toContain(
      "facebook=eroare",
    );
    expect(sqlite.prepare("SELECT count(*) AS n FROM review_facebook_identities").get()?.n).toBe(0);
  });
});
