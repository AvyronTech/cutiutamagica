import { safeErrorMetadata } from "@/server/security/logging";
import { adminLandingPath } from "@/lib/admin-access-policy";
import { assertAdminEdgeIdentity } from "@/server/security/access";
import { SecurityError } from "@/server/security/policy";
import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import {
  deleteCookie,
  getRequest,
  setCookie,
  setResponseHeader,
} from "@tanstack/react-start/server";
import { z } from "zod";
import { authenticateAdminRequest, requireAdminAuth } from "@/lib/admin-auth";
import {
  AdminAuthError,
  ADMIN_SESSION_COOKIE,
  ADMIN_HOST_SESSION_COOKIE,
  ADMIN_SESSION_SECONDS,
  changeAdminPassword,
  loginAdminWithPassword,
  revokeAdminSession,
  readAdminSessionToken,
} from "@/lib/admin-password-auth-service";

const loginInput = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

const changePasswordInput = z
  .object({
    password: z.string().min(12).max(128),
    confirmation: z.string().min(12).max(128),
  })
  .refine((value) => value.password === value.confirmation, {
    message: "Parolele nu coincid.",
    path: ["confirmation"],
  });

function requireSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    throw Object.assign(new Error("Originea cererii nu este permisă."), { statusCode: 403 });
  }
}

function adminCookieName() {
  return env.APP_ENV === "production" ? ADMIN_HOST_SESSION_COOKIE : ADMIN_SESSION_COOKIE;
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: env.APP_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge: ADMIN_SESSION_SECONDS,
  };
}

export const loginAdminAccount = createServerFn({ method: "POST" })
  .validator(loginInput)
  .handler(async ({ data }) => {
    const request = getRequest();
    requireSameOrigin(request);
    await assertAdminEdgeIdentity(request, env, data.email);
    let result: Awaited<ReturnType<typeof loginAdminWithPassword>>;
    try {
      result = await loginAdminWithPassword(env.DB, request, data.email, data.password);
    } catch (error) {
      if (error instanceof AdminAuthError) throw error;
      if (error instanceof SecurityError)
        throw new AdminAuthError(
          "Prea multe încercări. Revino în câteva minute.",
          error.statusCode,
        );
      console.error("admin.login_failed", safeErrorMetadata(error));
      throw new AdminAuthError("Autentificarea nu a reușit. Încearcă din nou.", 500);
    }
    setCookie(adminCookieName(), result.token, cookieOptions());
    if (env.APP_ENV === "production")
      deleteCookie(ADMIN_SESSION_COOKIE, { path: "/", secure: true, sameSite: "strict" });
    return {
      ok: true,
      email: result.admin.email,
      homePath: adminLandingPath(result.admin.permissions),
      mustChangePassword: result.admin.mustChangePassword,
    };
  });

export const changeAdminAccountPassword = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(changePasswordInput)
  .handler(async ({ context, data }) => {
    const request = getRequest();
    requireSameOrigin(request);
    const result = await changeAdminPassword(env.DB, request, context.admin, data.password);
    setCookie(adminCookieName(), result.token, cookieOptions());
    if (env.APP_ENV === "production")
      deleteCookie(ADMIN_SESSION_COOKIE, { path: "/", secure: true, sameSite: "strict" });
    return { ok: true };
  });

export const logoutAdminAccount = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    const request = getRequest();
    requireSameOrigin(request);
    await revokeAdminSession(env.DB, request, context.admin);
    deleteCookie(ADMIN_SESSION_COOKIE, {
      path: "/",
      secure: env.APP_ENV === "production",
      sameSite: "strict",
    });
    deleteCookie(adminCookieName(), {
      path: "/",
      sameSite: "strict",
      secure: env.APP_ENV === "production",
    });
    return { ok: true };
  });

/** Minimal public-menu identity; permissions, email and session identifiers stay server-side. */
export const getStoreMenuAdmin = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("cache-control", "private, no-store");
  const request = getRequest();
  if (!readAdminSessionToken(request)) return null;
  try {
    const admin = await authenticateAdminRequest(request, env);
    return { displayName: admin.displayName, homePath: adminLandingPath(admin.permissions) };
  } catch (error) {
    if (
      (error instanceof AdminAuthError || error instanceof SecurityError) &&
      [401, 403].includes(error.statusCode)
    )
      return null;
    throw error;
  }
});
