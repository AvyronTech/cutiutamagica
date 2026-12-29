import { preferenceAction } from "@/lib/newsletter";
import { savePreference, newsletterPreference } from "./services/newsletter";
import { enqueueOrderEmails } from "@/server/queue/order-email";
import { reviewFailure } from "./review-error";
import { safeErrorMetadata } from "./security/logging";
import { z } from "zod";
import type { Reviewer } from "@/lib/reviews";
import { authDestination } from "@/lib/customer-account";
import { readProviderJson } from "./integrations/provider-runtime";
import { credential } from "./services/growth-settings";
import { hasEmailTransport, sendEmail } from "./integrations/resend";
import { boundedJson } from "./api/bounded-json";
import type { CommerceEnv } from "./integrations/provider-runtime";
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from "jose";
import {
  hashCustomerPassword,
  normalizeCustomerPhone,
  verifyCustomerPassword,
} from "./customer-password";

type CustomerOAuthEnv = Env & {
  CUSTOMER_GOOGLE_CLIENT_ID?: string;
  CUSTOMER_GOOGLE_CLIENT_SECRET?: string;
  CUSTOMER_APPLE_CLIENT_ID?: string;
  CUSTOMER_APPLE_TEAM_ID?: string;
  CUSTOMER_APPLE_KEY_ID?: string;
  CUSTOMER_APPLE_PRIVATE_KEY?: string;
  CUSTOMER_FACEBOOK_APP_ID?: string;
  CUSTOMER_FACEBOOK_APP_SECRET?: string;
};
export { reviewFailure } from "./review-error";
export const reviewJson = (data: unknown, status = 200, headers: HeadersInit = {}) => {
  const safeHeaders = new Headers(headers);
  safeHeaders.set("cache-control", "private, no-store");
  return Response.json(data, { status, headers: safeHeaders });
};
export async function digest(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}
export function sameOrigin(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    throw reviewFailure("Origine nepermisă.", 403);
}
export async function reviewRate(env: Env, keys: string[], limit: number) {
  const bucket = Math.floor(Date.now() / 900000),
    expires = (bucket + 2) * 900;
  for (const key of keys) {
    const row = await env.DB.prepare(
      "INSERT INTO review_rate_limits(key,count,expires_at) VALUES(?1,1,?2) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count",
    )
      .bind(`${bucket}:${await digest(key)}`, expires)
      .first<{ count: number }>();
    if (!row || row.count > limit)
      throw reviewFailure("Prea multe încercări. Revino peste câteva minute.", 429);
  }
  await env.DB.prepare("DELETE FROM review_rate_limits WHERE expires_at<?1")
    .bind(Math.floor(Date.now() / 1000))
    .run();
}
export function requestIP(request: Request) {
  return request.headers.get("cf-connecting-ip") || "local";
}
const cookieName = "cm_reviewer";
const hostCookieName = "__Host-cm_reviewer";
const oauthStateCookie = "cm_customer_oauth_state";
const appleStateCookie = "cm_customer_apple_state";
const emailBrowserCookie = "cm_customer_email_browser";
const facebookStateCookie = "cm_customer_facebook_state";
const facebookCallback = "/api/v1/reviewer/oauth/facebook/callback";
const facebookGraph = "https://graph.facebook.com/v27.0";
const customerEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
});
const customerCodeSchema = customerEmailSchema.extend({
  challengeId: z.string().uuid(),
  code: z.string().regex(/^\d{8}$/),
});
const customerPasswordSchema = z.string().min(12).max(128);
const customerLoginSchema = z.object({
  identifier: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(128),
  remember: z.boolean().optional(),
});
const customerPasswordSetupSchema = z.object({
  password: customerPasswordSchema,
  phone: z.string().trim().max(32).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z][a-z0-9._-]{2,31}$/)
    .optional(),
});

function requestCookie(request: Request, name: string) {
  return request.headers
    .get("cookie")
    ?.split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(name + "="))
    ?.slice(name.length + 1);
}

function token(request: Request) {
  const values = (request.headers.get("cookie") || "").split(";").map((v) => v.trim());
  const preferred = values.filter((v) => v.startsWith(hostCookieName + "="));
  const selected = preferred.length
    ? preferred
    : values.filter((v) => v.startsWith(cookieName + "="));
  if (selected.length !== 1) return null;
  const value = selected[0].slice(selected[0].indexOf("=") + 1);
  return /^[a-f0-9]{64}$/.test(value) ? value : null;
}
function cookie(request: Request, value: string, seconds = 604800) {
  const secure = new URL(request.url).protocol === "https:";
  return `${secure ? hostCookieName : cookieName}=${value}; Path=${secure ? "/" : "/api/v1/"}; HttpOnly; SameSite=Strict; Max-Age=${seconds}${secure ? "; Secure" : ""}`;
}

function oauthCookie(request: Request, value: string, seconds = 600) {
  return `${oauthStateCookie}=${value}; Path=/api/v1/reviewer/oauth/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${new URL(request.url).protocol === "https:" ? "; Secure" : ""}`;
}

function appleOauthCookie(value: string, seconds = 600) {
  return `${appleStateCookie}=${value}; Path=/api/v1/reviewer/oauth/apple/callback; HttpOnly; SameSite=None; Secure; Max-Age=${seconds}`;
}

function emailBrowserCookieName(request: Request) {
  return new URL(request.url).protocol === "https:"
    ? `__Host-${emailBrowserCookie}`
    : emailBrowserCookie;
}

function emailBrowserCookieHeader(request: Request, value: string) {
  const secure = new URL(request.url).protocol === "https:";
  return `${emailBrowserCookieName(request)}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=600${secure ? "; Secure" : ""}`;
}

async function googleOAuthCredentials(env: CustomerOAuthEnv) {
  const runtime = env as CommerceEnv;
  const [clientId, clientSecret] = await Promise.all([
    credential(runtime, "customer_google_client_id"),
    credential(runtime, "customer_google_client_secret"),
  ]);
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

function appleOAuthCredentials(env: CustomerOAuthEnv) {
  const {
    CUSTOMER_APPLE_CLIENT_ID: clientId,
    CUSTOMER_APPLE_TEAM_ID: teamId,
    CUSTOMER_APPLE_KEY_ID: keyId,
    CUSTOMER_APPLE_PRIVATE_KEY: privateKey,
  } = env;
  return clientId && teamId && keyId && privateKey
    ? { clientId, teamId, keyId, privateKey: privateKey.replace(/\\n/g, "\n") }
    : null;
}

function randomHex(bytesLength = 32) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytesLength)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function safeDisplayName(value: unknown, email: string) {
  const name = typeof value === "string" ? value.trim().slice(0, 60) : "";
  if (name.length >= 2) return name;
  const fallback =
    email
      .split("@")[0]
      ?.replace(/[._-]+/g, " ")
      .trim() ?? "";
  return fallback.length >= 2 ? fallback.slice(0, 60) : "Client Cutiuța Magică";
}

function customerRedirect(request: Request, status?: "neconfigurat" | "eroare") {
  const url = new URL("/cont", request.url);
  if (status) url.searchParams.set("auth", status);
  return Response.redirect(url.toString(), 302);
}

function sameToken(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1)
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}

async function createReviewerSession(
  request: Request,
  env: Env,
  account: Reviewer,
  remember = false,
) {
  const value = randomHex();
  const lifetime = remember ? 30 * 86400 : 86400;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM review_sessions WHERE expires_at<?1").bind(
      Math.floor(Date.now() / 1000),
    ),
    env.DB.prepare(
      "INSERT INTO review_sessions(token_hash,account_id,expires_at) VALUES(?1,?2,?3)",
    ).bind(await digest(value), account.id, Math.floor(Date.now() / 1000) + lifetime),
  ]);
  const headers = new Headers({ "set-cookie": cookie(request, value, lifetime) });
  if (new URL(request.url).protocol === "https:")
    headers.append(
      "set-cookie",
      `${cookieName}=; Path=/api/v1/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`,
    );
  const { id, displayName, email } = account;
  return reviewJson({ data: { id, displayName, email } }, 200, headers);
}

async function startCustomerEmailLogin(request: Request, env: Env) {
  const data = customerEmailSchema
    .extend({ redirect: z.string().max(400).optional() })
    .parse(await boundedJson(request, 2_000));
  await reviewRate(
    env,
    [`customer-email-ip:${requestIP(request)}`, `customer-email-address:${data.email}`],
    5,
  );
  if (!(await hasEmailTransport(env)))
    throw reviewFailure("Autentificarea prin e-mail nu este disponibilă momentan.", 503);

  const challengeId = crypto.randomUUID();
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 100_000_000).padStart(8, "0");
  const linkToken = randomHex();
  const browserToken = randomHex();
  const accessUrl = new URL("/auth", (env as CommerceEnv).PUBLIC_SITE_URL || request.url);
  accessUrl.hash = `email-login=${challengeId}.${linkToken}`;
  const expiresAt = Math.floor(Date.now() / 1000) + 600;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM customer_login_challenges WHERE expires_at<?1").bind(
      Math.floor(Date.now() / 1000),
    ),
    env.DB.prepare(
      `INSERT INTO customer_login_challenges(
         id,email_normalized,code_hash,expires_at,link_hash,link_browser_hash,return_path
       ) VALUES(?1,?2,?3,?4,?5,?6,?7)`,
    ).bind(
      challengeId,
      data.email,
      await digest(`${challengeId}:${code}`),
      expiresAt,
      await digest(linkToken),
      await digest(browserToken),
      authDestination(data.redirect, "client"),
    ),
  ]);
  try {
    await sendEmail(env, {
      to: data.email,
      subject: "Linkul tău de acces · Cutiuța Magică",
      text: `Intră în cont: ${accessUrl.href}\n\nDeschide linkul în același browser în care ai cerut accesul sau introdu acolo codul ${code}. Ai 10 minute pentru a confirma accesul o singură dată. Dacă nu ai cerut acest mesaj, îl poți ignora.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#302219"><p>Cutiuța Magică</p><h1>Conectează-te la contul tău</h1><p><a style="display:inline-block;background:#e9c78e;color:#241b14;border-radius:8px;padding:12px 20px;font-weight:bold" href="${accessUrl.href}">Deschide linkul de acces</a></p><p>Deschide linkul în același browser în care ai cerut accesul sau introdu acolo codul de mai jos.</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>Ai 10 minute pentru a confirma accesul o singură dată. Dacă nu ai cerut acest mesaj, îl poți ignora.</p></div>`,
      idempotencyKey: `customer-login/${challengeId}`,
      entityType: "customer_login_challenge",
      entityId: challengeId,
    });
  } catch (error) {
    await env.DB.prepare("DELETE FROM customer_login_challenges WHERE id=?1")
      .bind(challengeId)
      .run();
    throw error;
  }
  return reviewJson({ data: { challengeId, expiresInSeconds: 600 } }, 200, {
    "set-cookie": emailBrowserCookieHeader(request, browserToken),
  });
}

async function verifyCustomerEmailLogin(request: Request, env: Env) {
  const data = customerCodeSchema
    .extend({ remember: z.boolean().optional() })
    .parse(await boundedJson(request, 2_000));
  await reviewRate(env, [`customer-code-ip:${requestIP(request)}`], 30);
  const now = Math.floor(Date.now() / 1000);
  const attempt = await env.DB.prepare(
    `UPDATE customer_login_challenges SET attempts=attempts+1
     WHERE id=?1 AND email_normalized=?2 AND consumed_at IS NULL
       AND expires_at>?3 AND attempts<5
     RETURNING code_hash`,
  )
    .bind(data.challengeId, data.email, now)
    .first<{ code_hash: string }>();
  if (!attempt || !sameToken(attempt.code_hash, await digest(`${data.challengeId}:${data.code}`)))
    throw reviewFailure("Cod invalid sau expirat. Cere un cod nou.", 401);
  const consumed = await env.DB.prepare(
    `UPDATE customer_login_challenges SET consumed_at=?2
     WHERE id=?1 AND consumed_at IS NULL AND expires_at>?2
     RETURNING id`,
  )
    .bind(data.challengeId, now)
    .first<{ id: string }>();
  if (!consumed) throw reviewFailure("Codul a fost deja folosit.", 401);
  return openCustomerEmailAccount(request, env, data.email, data.remember);
}

async function verifyCustomerEmailLink(request: Request, env: Env) {
  const data = z
    .object({
      challengeId: z.string().uuid(),
      token: z.string().regex(/^[a-f0-9]{64}$/),
      email: customerEmailSchema.shape.email.optional(),
      remember: z.boolean().optional(),
    })
    .parse(await boundedJson(request, 2_000));
  await reviewRate(env, [`customer-link-ip:${requestIP(request)}`], 30);
  const tokenHash = await digest(data.token);
  const now = Math.floor(Date.now() / 1000);
  const challenge = await env.DB.prepare(
    `SELECT email_normalized,link_browser_hash FROM customer_login_challenges
     WHERE id=?1 AND link_hash=?2 AND consumed_at IS NULL AND expires_at>?3`,
  )
    .bind(data.challengeId, tokenHash, now)
    .first<{ email_normalized: string; link_browser_hash: string | null }>();
  const invalidMessage = "Linkul este invalid, a expirat sau a fost deja folosit.";
  if (!challenge) throw reviewFailure(invalidMessage, 401);
  const browserToken = requestCookie(request, emailBrowserCookieName(request));
  const sameBrowser =
    browserToken &&
    /^[a-f0-9]{64}$/.test(browserToken) &&
    challenge.link_browser_hash &&
    sameToken(challenge.link_browser_hash, await digest(browserToken));
  if (!sameBrowser && !data.email) return reviewJson({ data: { needsEmail: true } });
  if (!sameBrowser && data.email !== challenge.email_normalized)
    throw reviewFailure(
      "Adresa nu corespunde linkului. Verifică e-mailul pe care l-ai folosit.",
      401,
    );
  const consumed = await env.DB.prepare(
    `UPDATE customer_login_challenges SET consumed_at=?3
     WHERE id=?1 AND link_hash=?2 AND consumed_at IS NULL AND expires_at>?3
     RETURNING email_normalized,return_path`,
  )
    .bind(data.challengeId, tokenHash, Math.floor(Date.now() / 1000))
    .first<{ email_normalized: string; return_path: string | null }>();
  if (!consumed) throw reviewFailure(invalidMessage, 401);
  const response = await openCustomerEmailAccount(
    request,
    env,
    consumed.email_normalized,
    data.remember,
  );
  return reviewJson(
    { data: { redirect: authDestination(consumed.return_path ?? undefined, "client") } },
    response.status,
    response.headers,
  );
}

async function openCustomerEmailAccount(
  request: Request,
  env: Env,
  email: string,
  remember?: boolean,
) {
  let account = await env.DB.prepare(
    "SELECT id,display_name AS displayName,email FROM review_accounts WHERE email=?1 AND status='active'",
  )
    .bind(email)
    .first<Reviewer>();
  if (!account) {
    const id = crypto.randomUUID();
    const displayName = safeDisplayName(null, email);
    await env.DB.prepare(
      `INSERT OR IGNORE INTO review_accounts(
         id,email,display_name,password_hash,password_salt,status,auth_mode
       ) VALUES(?1,?2,?3,?4,?5,'active','password')`,
    )
      .bind(id, email, displayName, randomHex(), randomHex(16))
      .run();
    account = await env.DB.prepare(
      "SELECT id,display_name AS displayName,email FROM review_accounts WHERE email=?1 AND status='active'",
    )
      .bind(email)
      .first<Reviewer>();
    if (account?.id === id) await enqueueOrderEmails(env, id);
  }
  if (!account) throw reviewFailure("Contul nu poate fi deschis acum.", 409);
  await ensureCommerceCustomer(env, account);
  return createReviewerSession(request, env, account, remember);
}

async function loginCustomerPassword(request: Request, env: Env) {
  const data = customerLoginSchema.parse(await boundedJson(request, 2_000));
  const email = data.identifier.toLowerCase();
  const phone = normalizeCustomerPhone(data.identifier);
  await reviewRate(
    env,
    [`customer-password-ip:${requestIP(request)}`, `customer-password-id:${email}`],
    6,
  );
  const account = await env.DB.prepare(
    `SELECT id,display_name AS displayName,email,password_hash AS passwordHash,password_salt AS passwordSalt
     FROM review_accounts WHERE (email=?1 OR phone_e164=?2 OR username=?1) AND status='active' LIMIT 1`,
  )
    .bind(email, phone)
    .first<Reviewer & { passwordHash: string; passwordSalt: string }>();
  const valid = await verifyCustomerPassword(
    data.password,
    account?.passwordHash ?? "",
    account?.passwordSalt ?? "",
  );
  if (!account || !valid)
    throw reviewFailure(
      "Datele de conectare nu sunt corecte. Poți folosi codul primit pe e-mail pentru acces.",
      401,
    );
  await ensureCommerceCustomer(env, account);
  return createReviewerSession(request, env, account, data.remember);
}

async function setCustomerPassword(request: Request, env: Env) {
  const account = await currentReviewer(request, env);
  if (!account) throw reviewFailure("Conectează-te pentru a seta parola.", 401);
  const data = customerPasswordSetupSchema.parse(await boundedJson(request, 2_000));
  const phone = data.phone ? normalizeCustomerPhone(data.phone) : null;
  if (data.phone && !phone) throw reviewFailure("Numărul de telefon nu este valid.");
  await reviewRate(env, [`customer-password-setup:${account.id}`], 5);
  const { hash, salt } = await hashCustomerPassword(data.password);
  try {
    const saved = await env.DB.prepare(
      `UPDATE review_accounts SET password_hash=?2,password_salt=?3,phone_e164=COALESCE(?4,phone_e164),
       username=COALESCE(?5,username)
       WHERE id=?1 AND status='active'`,
    )
      .bind(account.id, hash, salt, phone, data.username ?? null)
      .run();
    if (saved.meta.changes !== 1)
      throw reviewFailure("Sesiunea a expirat. Conectează-te din nou pentru a salva parola.", 401);
  } catch (error) {
    if (error instanceof Error && /UNIQUE constraint/i.test(error.message)) {
      if (error.message.includes("username"))
        throw reviewFailure("Acest nume de utilizator este deja folosit.", 409);
      throw reviewFailure("Acest număr de telefon este deja asociat unui cont.", 409);
    }
    throw error;
  }
  return reviewJson({ data: { saved: true } });
}

export async function ensureCommerceCustomer(env: Env, account: Reviewer) {
  const now = new Date().toISOString();
  const normalizedEmail = account.email.trim().toLowerCase();
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR IGNORE INTO customers(
         id,account_subject,email,email_normalized,full_name,customer_type,status,
         metadata_json,created_at,updated_at
       ) VALUES(?1,?2,?3,?4,?5,'registered','active',?6,?7,?7)`,
    ).bind(
      `customer-account-${account.id}`,
      account.id,
      account.email,
      normalizedEmail,
      account.displayName,
      JSON.stringify({ source: "customer_oauth" }),
      now,
    ),
    env.DB.prepare(
      `UPDATE review_accounts
       SET customer_id=COALESCE(
         customer_id,
         (SELECT id FROM customers WHERE account_subject=?1 LIMIT 1),
         (SELECT id FROM customers WHERE email_normalized=?2 LIMIT 1)
       )
       WHERE id=?1`,
    ).bind(account.id, normalizedEmail),
    env.DB.prepare(
      `UPDATE customers
       SET customer_type='registered', account_subject=COALESCE(account_subject, ?1),
           updated_at=?3
       WHERE email_normalized=?2 AND status='active'
         AND (account_subject IS NULL OR account_subject=?1)`,
    ).bind(account.id, normalizedEmail, now),
  ]);
}

async function startGoogleOAuth(request: Request, env: CustomerOAuthEnv) {
  const credentials = await googleOAuthCredentials(env);
  if (!credentials) return customerRedirect(request, "neconfigurat");
  await reviewRate(env, ["oauth-start:" + requestIP(request)], 20);
  const state = `${new URL(request.url).searchParams.get("remember") === "1" ? "r" : "s"}${randomHex()}`;
  const redirectUri = new URL("/api/v1/reviewer/oauth/google/callback", request.url).toString();
  const authorization = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorization.search = new URLSearchParams({
    client_id: credentials.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
  }).toString();
  return new Response(null, {
    status: 302,
    headers: { location: authorization.toString(), "set-cookie": oauthCookie(request, state) },
  });
}

async function finishGoogleOAuth(request: Request, env: CustomerOAuthEnv) {
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const expectedState = requestCookie(request, oauthStateCookie) ?? "";
  const code = url.searchParams.get("code") ?? "";
  const credentials = await googleOAuthCredentials(env);
  if (
    !credentials ||
    !state ||
    !expectedState ||
    !sameToken(state, expectedState) ||
    !code ||
    url.searchParams.has("error")
  )
    return customerRedirect(request, "eroare");

  const redirectUri = new URL("/api/v1/reviewer/oauth/google/callback", request.url).toString();
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
    redirect: "manual",
  });
  const tokenPayload = await readProviderJson(tokenResponse, 32_768);
  const tokenData = z
    .object({ access_token: z.string().min(16).max(8192), token_type: z.string() })
    .safeParse(tokenPayload);
  if (!tokenResponse.ok || !tokenData.success) return customerRedirect(request, "eroare");

  const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${tokenData.data.access_token}` },
    redirect: "manual",
  });
  const profilePayload = await readProviderJson(profileResponse, 32_768);
  const profile = z
    .object({
      sub: z.string().min(1).max(255),
      email: z
        .string()
        .email()
        .max(254)
        .transform((value) => value.toLowerCase()),
      email_verified: z.boolean(),
      name: z.string().max(200).optional(),
    })
    .safeParse(profilePayload);
  if (!profileResponse.ok || !profile.success || !profile.data.email_verified)
    return customerRedirect(request, "eroare");

  const identity = await env.DB.prepare(
    `SELECT a.id,a.display_name AS displayName,a.email
     FROM review_oauth_identities oi
     JOIN review_accounts a ON a.id=oi.account_id
     WHERE oi.provider='google' AND oi.provider_subject=?1 AND a.status='active'`,
  )
    .bind(profile.data.sub)
    .first<Reviewer>();
  let account = identity;
  if (!account) {
    const existing = await env.DB.prepare(
      "SELECT id,display_name AS displayName,email FROM review_accounts WHERE email=?1 AND status='active'",
    )
      .bind(profile.data.email)
      .first<Reviewer>();
    const accountId = existing?.id ?? crypto.randomUUID();
    const displayName = safeDisplayName(profile.data.name, profile.data.email);
    const now = new Date().toISOString();
    if (existing) {
      await env.DB.batch([
        env.DB.prepare(
          "UPDATE review_accounts SET auth_mode='oauth',display_name=?2 WHERE id=?1",
        ).bind(accountId, displayName),
        env.DB.prepare(
          `INSERT INTO review_oauth_identities(provider,provider_subject,account_id,email_at_link,created_at,updated_at)
           VALUES('google',?1,?2,?3,?4,?4)`,
        ).bind(profile.data.sub, accountId, profile.data.email, now),
      ]);
    } else {
      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO review_accounts(
             id,email,display_name,password_hash,password_salt,status,auth_mode
           ) VALUES(?1,?2,?3,?4,?5,'active','oauth')`,
        ).bind(accountId, profile.data.email, displayName, randomHex(), randomHex(16)),
        env.DB.prepare(
          `INSERT INTO review_oauth_identities(provider,provider_subject,account_id,email_at_link,created_at,updated_at)
           VALUES('google',?1,?2,?3,?4,?4)`,
        ).bind(profile.data.sub, accountId, profile.data.email, now),
      ]);
    }
    if (!existing) await enqueueOrderEmails(env, accountId);
    account = { id: accountId, displayName, email: profile.data.email };
  }
  await ensureCommerceCustomer(env, account);
  const response = await createReviewerSession(request, env, account, state.startsWith("r"));
  const headers = new Headers(response.headers);
  headers.append("set-cookie", oauthCookie(request, "", 0));
  headers.set("location", new URL("/cont", request.url).toString());
  return new Response(null, { status: 302, headers });
}

const appleJwks = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));

async function startAppleOAuth(request: Request, env: CustomerOAuthEnv) {
  const credentials = appleOAuthCredentials(env);
  if (!credentials || new URL(request.url).protocol !== "https:")
    return customerRedirect(request, "neconfigurat");
  await reviewRate(env, [`apple-oauth-start:${requestIP(request)}`], 20);
  const state = `${new URL(request.url).searchParams.get("remember") === "1" ? "r" : "s"}${randomHex()}`;
  const redirectUri = new URL("/api/v1/reviewer/oauth/apple/callback", request.url).toString();
  const authorization = new URL("https://appleid.apple.com/auth/authorize");
  authorization.search = new URLSearchParams({
    client_id: credentials.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    response_mode: "form_post",
    scope: "name email",
    state,
    nonce: state,
  }).toString();
  return new Response(null, {
    status: 302,
    headers: { location: authorization.toString(), "set-cookie": appleOauthCookie(state) },
  });
}

async function finishAppleOAuth(request: Request, env: CustomerOAuthEnv) {
  const credentials = appleOAuthCredentials(env);
  if (!credentials) return customerRedirect(request, "neconfigurat");
  if (Number(request.headers.get("content-length") ?? 0) > 8192)
    return customerRedirect(request, "eroare");
  const form = await request.formData();
  const state = String(form.get("state") ?? "");
  const code = String(form.get("code") ?? "");
  const expected = requestCookie(request, appleStateCookie) ?? "";
  if (
    !state ||
    !expected ||
    !sameToken(state, expected) ||
    !code ||
    code.length > 4096 ||
    form.has("error")
  )
    return customerRedirect(request, "eroare");
  const key = await importPKCS8(credentials.privateKey, "ES256");
  const now = Math.floor(Date.now() / 1000);
  const clientSecret = await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: credentials.keyId })
    .setIssuer(credentials.teamId)
    .setSubject(credentials.clientId)
    .setAudience("https://appleid.apple.com")
    .setIssuedAt(now)
    .setExpirationTime(now + 300)
    .sign(key);
  const redirectUri = new URL("/api/v1/reviewer/oauth/apple/callback", request.url).toString();
  const tokenResponse = await fetch("https://appleid.apple.com/auth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: credentials.clientId,
      client_secret: clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
    redirect: "manual",
  });
  const tokenPayload = await readProviderJson(tokenResponse, 32_768);
  const token = z.object({ id_token: z.string().min(50).max(8192) }).safeParse(tokenPayload);
  if (!tokenResponse.ok || !token.success) return customerRedirect(request, "eroare");
  const verified = await jwtVerify(token.data.id_token, appleJwks, {
    issuer: "https://appleid.apple.com",
    audience: credentials.clientId,
    algorithms: ["RS256"],
  });
  if (verified.payload.nonce !== state) return customerRedirect(request, "eroare");
  const subject = verified.payload.sub;
  const email =
    typeof verified.payload.email === "string" ? verified.payload.email.toLowerCase() : null;
  const emailVerified =
    verified.payload.email_verified === true || verified.payload.email_verified === "true";
  if (!subject || !emailVerified || !email || !z.string().email().safeParse(email).success)
    return customerRedirect(request, "eroare");
  let account = await env.DB.prepare(
    `SELECT a.id,a.display_name AS displayName,a.email FROM review_apple_identities ai
     JOIN review_accounts a ON a.id=ai.account_id
     WHERE ai.provider_subject=?1 AND a.status='active'`,
  )
    .bind(subject)
    .first<Reviewer>();
  if (!account) {
    const existing = await env.DB.prepare(
      "SELECT id,display_name AS displayName,email FROM review_accounts WHERE email=?1 AND status='active'",
    )
      .bind(email)
      .first<Reviewer>();
    const id = existing?.id ?? crypto.randomUUID();
    const displayName = safeDisplayName(null, email);
    await env.DB.batch([
      ...(existing
        ? []
        : [
            env.DB.prepare(
              `INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt,status,auth_mode)
         VALUES(?1,?2,?3,?4,?5,'active','oauth')`,
            ).bind(id, email, displayName, randomHex(), randomHex(16)),
          ]),
      env.DB.prepare(
        "INSERT INTO review_apple_identities(provider_subject,account_id,email_at_link) VALUES(?1,?2,?3)",
      ).bind(subject, id, email),
    ]);
    if (!existing) await enqueueOrderEmails(env, id);
    account = existing ?? { id, email, displayName };
  }
  await ensureCommerceCustomer(env, account);
  const response = await createReviewerSession(request, env, account, state.startsWith("r"));
  const headers = new Headers(response.headers);
  headers.append("set-cookie", appleOauthCookie("", 0));
  headers.set("location", new URL("/cont", request.url).toString());
  return new Response(null, { status: 303, headers });
}
function facebookCredentials(env: CustomerOAuthEnv) {
  const { CUSTOMER_FACEBOOK_APP_ID: clientId, CUSTOMER_FACEBOOK_APP_SECRET: secret } = env;
  return clientId && /^\d+$/.test(clientId) && secret ? { clientId, secret } : null;
}

function facebookStateHeader(request: Request, value: string, seconds = 600) {
  const secure = new URL(request.url).protocol === "https:";
  return `${facebookStateCookie}=${value}; Path=${facebookCallback}; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure ? "; Secure" : ""}`;
}

function facebookRedirect(request: Request, path: string, status = 303) {
  return new Response(null, {
    status,
    headers: {
      "cache-control": "private, no-store",
      "referrer-policy": "no-referrer",
      "set-cookie": facebookStateHeader(request, "", 0),
      location: new URL(path, request.url).href,
    },
  });
}

async function startFacebookOAuth(request: Request, env: CustomerOAuthEnv, link = false) {
  const credentials = facebookCredentials(env);
  if (!credentials) return facebookRedirect(request, "/auth?facebook=neconfigurat");
  await reviewRate(env, [`facebook-oauth-start:${requestIP(request)}`], 20);
  const url = new URL(request.url);
  const state = `${link ? "l" : url.searchParams.get("remember") === "1" ? "r" : "s"}${randomHex()}`;
  if (link) {
    const sessionToken = token(request);
    if (!sessionToken || !(await currentReviewer(request, env)))
      return facebookRedirect(request, "/auth");
    const now = Math.floor(Date.now() / 1000);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM customer_facebook_link_requests WHERE expires_at<=?1").bind(now),
      env.DB.prepare(
        "INSERT INTO customer_facebook_link_requests(state_hash,session_hash,expires_at) VALUES(?1,?2,?3)",
      ).bind(await digest(state), await digest(sessionToken), now + 600),
    ]);
  }
  const authorization = new URL("https://www.facebook.com/v27.0/dialog/oauth");
  authorization.search = new URLSearchParams({
    client_id: credentials.clientId,
    redirect_uri: new URL(facebookCallback, request.url).href,
    response_type: "code",
    state,
  }).toString();
  return new Response(null, {
    status: 303,
    headers: {
      location: authorization.href,
      "cache-control": "private, no-store",
      "referrer-policy": "no-referrer",
      "set-cookie": facebookStateHeader(request, state),
    },
  });
}

async function facebookSubject(
  request: Request,
  credentials: { clientId: string; secret: string },
  code: string,
) {
  const exchange = new URL(facebookGraph + "/oauth/access_token");
  exchange.search = new URLSearchParams({
    code,
    client_id: credentials.clientId,
    client_secret: credentials.secret,
    redirect_uri: new URL(facebookCallback, request.url).href,
  }).toString();
  const response = await fetch(exchange, { redirect: "error", signal: AbortSignal.timeout(8000) });
  const tokenResult = z
    .object({ access_token: z.string().min(1).max(8192) })
    .safeParse(await readProviderJson(response, 16_384));
  if (!response.ok || !tokenResult.success) return null;
  const inspection = new URL(facebookGraph + "/debug_token");
  inspection.searchParams.set("input_token", tokenResult.data.access_token);
  const inspected = await fetch(inspection, {
    headers: { authorization: `Bearer ${credentials.clientId}|${credentials.secret}` },
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  const parsed = z
    .object({
      data: z.object({
        app_id: z
          .union([
            z.string().regex(/^\d+$/),
            z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
          ])
          .transform(String),
        user_id: z.string().regex(/^\d{1,40}$/),
        is_valid: z.literal(true),
        type: z.literal("USER"),
      }),
    })
    .safeParse(await readProviderJson(inspected, 16_384));
  return inspected.ok && parsed.success && parsed.data.data.app_id === credentials.clientId
    ? parsed.data.data.user_id
    : null;
}

async function finishFacebookOAuth(request: Request, env: CustomerOAuthEnv) {
  const params = new URL(request.url).searchParams;
  const state = params.get("state") ?? "";
  const link = state.startsWith("l");
  const failure = link ? "/cont?facebook=eroare#securitatea-contului" : "/auth?facebook=eroare";
  const code = params.get("code");
  const credentials = facebookCredentials(env);
  if (
    !credentials ||
    !/^[lrs][a-f0-9]{64}$/.test(state) ||
    !sameToken(state, requestCookie(request, facebookStateCookie) ?? "") ||
    !code ||
    code.length > 4096 ||
    params.has("error")
  )
    return facebookRedirect(request, failure);
  await reviewRate(env, [`facebook-oauth-finish:${requestIP(request)}`], 30);
  const subject = await facebookSubject(request, credentials, code);
  if (!subject) return facebookRedirect(request, failure);

  if (link) {
    const now = Math.floor(Date.now() / 1000);
    const pending = await env.DB.prepare(
      `DELETE FROM customer_facebook_link_requests WHERE state_hash=?1 AND expires_at>?2
       RETURNING session_hash`,
    )
      .bind(await digest(state), now)
      .first<{ session_hash: string }>();
    if (!pending) return facebookRedirect(request, failure);
    const linked = await env.DB.prepare(
      `INSERT INTO review_facebook_identities(provider_subject,account_id)
       SELECT ?1,s.account_id FROM review_sessions s JOIN review_accounts a ON a.id=s.account_id
       WHERE s.token_hash=?2 AND s.expires_at>?3 AND a.status='active'
       ON CONFLICT DO NOTHING RETURNING account_id`,
    )
      .bind(subject, pending.session_hash, now)
      .first<{ account_id: string }>();
    return facebookRedirect(
      request,
      linked ? "/cont?facebook=conectat#securitatea-contului" : failure,
    );
  }

  const account = await env.DB.prepare(
    `SELECT a.id,a.display_name AS displayName,a.email FROM review_facebook_identities i
     JOIN review_accounts a ON a.id=i.account_id
     WHERE i.provider_subject=?1 AND a.status='active'`,
  )
    .bind(subject)
    .first<Reviewer>();
  if (!account) return facebookRedirect(request, "/auth?facebook=asociere");
  await ensureCommerceCustomer(env, account);
  const session = await createReviewerSession(request, env, account, state.startsWith("r"));
  const headers = new Headers(session.headers);
  headers.append("set-cookie", facebookStateHeader(request, "", 0));
  headers.set("location", new URL("/cont", request.url).href);
  headers.set("referrer-policy", "no-referrer");
  return new Response(null, { status: 303, headers });
}

export async function currentReviewer(request: Request, env: Env): Promise<Reviewer | null> {
  const value = token(request);
  if (!value) return null;
  return env.DB.prepare(
    "SELECT a.id,a.display_name AS displayName,a.email,a.username FROM review_sessions s JOIN review_accounts a ON a.id=s.account_id WHERE s.token_hash=?1 AND s.expires_at>?2 AND a.status='active'",
  )
    .bind(await digest(value), Math.floor(Date.now() / 1000))
    .first<Reviewer>();
}
export async function handleReviewAccount(request: Request, env: Env): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (!path.startsWith("/api/v1/reviewer")) return null;
  try {
    const customerEnv = env as CustomerOAuthEnv;
    if (path === "/api/v1/reviewer/providers" && request.method === "GET")
      return reviewJson({
        data: {
          google: { enabled: Boolean(await googleOAuthCredentials(customerEnv)) },
          apple: { enabled: Boolean(appleOAuthCredentials(customerEnv)) },
          email: { enabled: await hasEmailTransport(env) },
          facebook: { enabled: Boolean(facebookCredentials(customerEnv)) },
        },
      });
    if (path === "/api/v1/reviewer/oauth/google" && request.method === "GET")
      return startGoogleOAuth(request, customerEnv);
    if (path === "/api/v1/reviewer/oauth/google/callback" && request.method === "GET")
      return finishGoogleOAuth(request, customerEnv);
    if (path === "/api/v1/reviewer/oauth/apple" && request.method === "GET")
      return startAppleOAuth(request, customerEnv);
    if (path === "/api/v1/reviewer/oauth/apple/callback" && request.method === "POST")
      return finishAppleOAuth(request, customerEnv);
    if (path === "/api/v1/reviewer/oauth/facebook" && request.method === "GET")
      return await startFacebookOAuth(request, customerEnv);
    if (path === facebookCallback && request.method === "GET")
      return await finishFacebookOAuth(request, customerEnv);
    if (path === "/api/v1/reviewer/newsletter") {
      if (request.method !== "GET" && request.method !== "POST")
        throw reviewFailure("Metodă nepermisă.", 405);
      if (request.method === "POST") sameOrigin(request);
      const account = await currentReviewer(request, env);
      if (!account) throw reviewFailure("Conectează-te pentru a gestiona newsletterul.", 401);
      if (request.method === "GET")
        return reviewJson({ data: await newsletterPreference(env.DB, account.id) });
      const parsed = preferenceAction.safeParse(await boundedJson(request, 2000));
      if (!parsed.success || parsed.data.accountId !== account.id)
        throw reviewFailure("Verifică sesiunea contului.", 400);
      await reviewRate(env, ["newsletter:" + account.id], 30);
      return reviewJson({
        data: await savePreference(
          env.DB,
          account.id,
          parsed.data.action,
          parsed.data.revision,
          await digest(account.email.trim().toLowerCase()),
        ),
      });
    }
    if (path === "/api/v1/reviewer" && request.method === "GET")
      return reviewJson({ data: await currentReviewer(request, env) });
    if (request.method !== "POST") throw reviewFailure("Metodă nepermisă.", 405);
    sameOrigin(request);
    if (path === "/api/v1/reviewer/oauth/facebook/link") {
      return await startFacebookOAuth(request, customerEnv, true);
    }
    if (path === "/api/v1/reviewer/profile") {
      const account = await currentReviewer(request, env);
      if (!account) throw reviewFailure("Autentificare necesară.", 401);
      const parsed = z
        .object({ displayName: z.string().trim().min(2).max(60) })
        .safeParse(await boundedJson(request, 2_000));
      if (!parsed.success)
        throw reviewFailure("Numele afișat trebuie să aibă între 2 și 60 de caractere.");
      const data = parsed.data;
      await reviewRate(env, [`customer-profile:${account.id}`], 10);
      const saved = await env.DB.prepare(
        "UPDATE review_accounts SET display_name=?2 WHERE id=?1 AND status='active'",
      )
        .bind(account.id, data.displayName)
        .run();
      if (saved.meta.changes !== 1)
        throw reviewFailure("Sesiunea a expirat. Conectează-te din nou.", 401);
      return reviewJson({ data: { ...account, displayName: data.displayName } });
    }
    if (path === "/api/v1/reviewer/email/start") return await startCustomerEmailLogin(request, env);
    if (path === "/api/v1/reviewer/email/verify")
      return await verifyCustomerEmailLogin(request, env);
    if (path === "/api/v1/reviewer/email/link") return await verifyCustomerEmailLink(request, env);
    if (path === "/api/v1/reviewer/login") return await loginCustomerPassword(request, env);
    if (path === "/api/v1/reviewer/password") return await setCustomerPassword(request, env);
    if (path === "/api/v1/reviewer/logout" || path === "/api/v1/reviewer/logout-all") {
      if (path.endsWith("logout-all")) {
        const account = await currentReviewer(request, env);
        if (!account) throw reviewFailure("Autentificare necesară.", 401);
        await env.DB.prepare("DELETE FROM review_sessions WHERE account_id=?1")
          .bind(account.id)
          .run();
      }
      const value = token(request);
      if (value)
        await env.DB.prepare("DELETE FROM review_sessions WHERE token_hash=?1")
          .bind(await digest(value))
          .run();
      const headers = new Headers({ "set-cookie": cookie(request, "", 0) });
      if (new URL(request.url).protocol === "https:")
        headers.append(
          "set-cookie",
          `${cookieName}=; Path=/api/v1/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`,
        );
      return reviewJson({ data: { signedOut: true } }, 200, headers);
    }
    if (path === "/api/v1/reviewer/register")
      throw reviewFailure("Creează contul prin verificarea adresei de e-mail.", 410);
    throw reviewFailure("Pagina nu există.", 404);
  } catch (error) {
    if (path === facebookCallback) {
      console.error("customer.facebook_callback_failed", safeErrorMetadata(error));
      const state = new URL(request.url).searchParams.get("state");
      return facebookRedirect(
        request,
        state?.startsWith("l")
          ? "/cont?facebook=eroare#securitatea-contului"
          : "/auth?facebook=eroare",
      );
    }
    if (
      path === "/api/v1/reviewer/oauth/google/callback" ||
      path === "/api/v1/reviewer/oauth/apple/callback"
    ) {
      console.error("customer.oauth_callback_failed", {
        ...safeErrorMetadata(error),
      });
      return customerRedirect(request, "eroare");
    }
    const status =
      error && typeof error === "object" && "statusCode" in error ? Number(error.statusCode) : 500;
    if (
      status === 500 &&
      (path === "/api/v1/reviewer/password" || path === "/api/v1/reviewer/login")
    )
      console.error("customer.password_request_failed", {
        operation: path.endsWith("/login") ? "login" : "save",
        ...safeErrorMetadata(error),
        category:
          error instanceof Error &&
          /D1_ERROR|SQLITE|no such column|no such table/.test(error.message)
            ? "database"
            : error instanceof Error && /pbkdf2|iteration/i.test(error.message)
              ? "password_derivation"
              : "other",
      });
    return reviewJson(
      {
        error: {
          message:
            status === 500
              ? path === "/api/v1/reviewer/password"
                ? "Parola nu a putut fi salvată momentan. Încearcă din nou."
                : "Nu am putut accesa contul. Reîncearcă."
              : (error as Error).message,
        },
      },
      status,
    );
  }
}
