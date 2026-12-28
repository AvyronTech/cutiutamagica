import { visibleInventoryProducts } from "./inventory-workspace";
import { productIdFromPublicSlug } from "@/lib/product-url";
import {
  shippingDiagnostics,
  shippingMethodDiagnostic,
} from "@/server/services/shipping-diagnostics";
import { registerSamedayAwb, samedayAwbInput } from "@/server/services/sameday-eawb-fulfillment";
import { safeErrorMetadata } from "@/server/security/logging";
import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { assertPermission, requireAdminAuth } from "@/lib/admin-auth";
import { getBusinessHubData } from "@/server/db/business-hub.repository";
import { getSectionActivity, markSectionSeen } from "@/server/services/admin-section-activity";
import {
  getAdminCommerceOperations,
  listAdminReturns,
} from "@/server/db/commerce-operations.repository";
import { issueInvoiceForOrder } from "@/server/services/commerce-operations.service";
import type { CommerceEnv } from "@/server/integrations/provider-runtime";
import { credentialStatuses, credential } from "@/server/services/growth-settings";
import { ADMIN_ORDER_STATUSES } from "@/lib/admin-contracts";
import { issuePostDeliveryReferral } from "@/server/services/referrals";
import {
  hasEmailTransport,
  sendReferralInvitation,
  sendReferralReward,
} from "@/server/integrations/resend";
import { awardMagicStarsForDeliveredOrder } from "@/server/services/magic-rewards";
import { issueSmartShipAwb, reconcileSmartShipAwb } from "@/server/services/smartship-fulfillment";
import {
  diagnoseSmartShipQuote,
  getSmartShipAccountOverview,
} from "@/server/integrations/smartship";
import {
  getAdminShippingInsightsData,
  refreshCarrierTracking,
} from "@/server/services/shipping-insights";
import {
  getAdminDashboardData,
  getAdminIntegrationsData,
  getAdminSettingsData,
  getAdminStatisticsData,
  dismissAdminNotification,
  findAdminOrder,
  listAdminNotifications,
  listAdminOrders,
  searchAdminOrders,
  orderChannelCounts,
  listOrderFilterProducts,
  listAdminProducts,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
  saveAdminSettingsData,
  saveAdminBusinessSettingsData,
  createAdminOrder,
  createAdminProduct,
  updateOrderStatus,
  updateProductStatus,
} from "@/server/db/admin.repository";

export const getMyRole = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    return { ...context.admin, userId: context.admin.id, isAdmin: true };
  });

export const getAdminOrders = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "orders.read");
    return { orders: await listAdminOrders(env.DB) };
  });

export const getOrderSections = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "orders.read");
    const [channels, products] = await Promise.all([
      orderChannelCounts(env.DB),
      listOrderFilterProducts(env.DB),
    ]);
    return { channels, products };
  });

export const getOrderPage = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(
    z.object({
      section: z.string().min(1).max(80),
      search: z.string().trim().max(160),
      status: z.enum([...ADMIN_ORDER_STATUSES, "Toate"]),
      productId: z.string().min(1).max(128).optional(),
      personalized: z.boolean().optional(),
      attention: z.boolean().optional(),
      cursor: z.object({ placedAt: z.string().max(60), id: z.string().min(1).max(200) }).optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "orders.read");
    return searchAdminOrders(env.DB, data);
  });

export const getAdminProducts = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "catalog.read");
    return { products: await listAdminProducts(env.DB, env.PUBLIC_SITE_URL) };
  });

export const getAdminInventoryProducts = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "inventory.read");
    const [products, locations] = await Promise.all([
      listAdminProducts(env.DB, env.PUBLIC_SITE_URL),
      env.DB.prepare(
        `SELECT v.product_id AS productId, l.id, l.name, l.stock_group AS stockGroup,
        SUM(CASE WHEN v.inventory_policy='deny'
          THEN MAX(0,COALESCE(i.on_hand_quantity-i.reserved_quantity-i.safety_stock_quantity,0)) END) AS available
        FROM product_variants v CROSS JOIN stock_locations l
        LEFT JOIN inventory_levels i ON i.variant_id=v.id AND i.location_id=l.id
        WHERE l.active=1 AND v.status='active'
        GROUP BY v.product_id,l.id ORDER BY l.stock_group,l.name,l.id`,
      ).all<{
        productId: string;
        id: string;
        name: string;
        stockGroup: "warehouse" | "store";
        available: number | null;
      }>(),
    ]);
    const visible = visibleInventoryProducts(products);
    const ids = new Set(visible.map((item) => item.id));
    return {
      products: visible,
      locations: locations.results.filter((location) => ids.has(location.productId)),
    };
  });

export const getAdminDashboard = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "dashboard.read");
    return getAdminDashboardData(env.DB);
  });

export const getAdminShippingInsights = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "orders.read");
    return getAdminShippingInsightsData(env.DB);
  });

export const getAdminSmartShipAccountOverview = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "integrations.read");
    assertPermission(context.admin, "reports.read");
    return getSmartShipAccountOverview(env as CommerceEnv);
  });

export const diagnoseAdminSmartShipQuote = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    const request = getRequest();
    if (request.headers.get("origin") !== new URL(request.url).origin)
      throw new Error("Cerere de administrare nepermisă.");
    assertPermission(context.admin, "integrations.read");
    assertPermission(context.admin, "reports.read");
    const policy = await env.DB.prepare(
      "SELECT sender_name,sender_address,sender_email,sender_phone,sender_city_id,sender_sector,default_weight_g,default_length_cm,default_width_cm,default_height_cm FROM shipping_policy_configs WHERE code='RO_STANDARD'",
    ).first<Record<string, string | number | null>>();
    if (
      !policy?.sender_name ||
      !policy.sender_address ||
      !policy.sender_email ||
      !policy.sender_phone ||
      !policy.sender_city_id ||
      !policy.default_weight_g ||
      !policy.default_length_cm ||
      !policy.default_width_cm ||
      !policy.default_height_cm
    )
      throw new Error("Completează mai întâi expeditorul și dimensiunile coletului.");
    const diagnostics = await diagnoseSmartShipQuote(
      env as CommerceEnv,
      {
        name: String(policy.sender_name),
        address: String(policy.sender_address),
        email: String(policy.sender_email),
        phone: String(policy.sender_phone),
        cityId: Number(policy.sender_city_id),
        sector: Number(policy.sender_sector || 0),
        country: "RO",
      },
      {
        weightKg: Number(policy.default_weight_g) / 1000,
        lengthCm: Number(policy.default_length_cm),
        widthCm: Number(policy.default_width_cm),
        heightCm: Number(policy.default_height_cm),
      },
    );
    await env.DB.prepare(
      `INSERT INTO audit_log(id,actor_admin_user_id,actor_label,action,entity_type,entity_id,after_json,metadata_json)
       VALUES(?1,?2,?3,'shipping.smartship_quote.diagnose','shipping_policy','RO_STANDARD',?4,'{}')`,
    )
      .bind(
        crypto.randomUUID(),
        context.admin.id,
        context.admin.email,
        JSON.stringify({
          checkedAt: diagnostics.checkedAt,
          probes: diagnostics.probes.map(
            ({ variant, httpStatus, providerStatus, courierCount }) => ({
              variant,
              httpStatus,
              providerStatus,
              courierCount,
            }),
          ),
        }),
      )
      .run();
    return diagnostics;
  });

export const refreshAdminSmartShipTracking = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(
    z.object({
      shipmentId: z.union([
        z.string().uuid(),
        z.string().regex(/^sameday-eawb-[A-Z0-9][A-Z0-9-]{4,39}$/),
      ]),
    }),
  )
  .handler(async ({ context, data }) => {
    const request = getRequest();
    if (request.headers.get("origin") !== new URL(request.url).origin)
      throw new Error("Cerere de administrare nepermisă.");
    assertPermission(context.admin, "orders.write");
    return refreshCarrierTracking(env as CommerceEnv, data.shipmentId, context.admin.id);
  });

const createOrderInput = z.object({
  channelCode: z.enum(["website", "emag", "olx", "okazii", "google_merchant"]),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(8).max(30),
  customerEmail: z.union([z.literal(""), z.string().trim().email().max(254)]).optional(),
  productId: z.string().trim().min(1).max(128),
  quantity: z.number().int().min(1).max(20),
  shippingBani: z.number().int().min(0).max(100_000),
  externalOrderId: z.string().trim().max(120).optional(),
  internalNote: z.string().trim().max(1_000).optional(),
});

export const createAdminOrderEntry = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(createOrderInput)
  .handler(async ({ context, data }) => {
    const request = getRequest();
    if (request.headers.get("origin") !== new URL(request.url).origin) {
      throw new Error("Cerere de administrare nepermisă.");
    }
    assertPermission(context.admin, "orders.write");
    return {
      order: await createAdminOrder(env.DB, {
        ...data,
        actorId: context.admin.id,
        requestId: request.headers.get("x-request-id") ?? crypto.randomUUID(),
      }),
    };
  });

const createProductInput = z.object({
  name: z.string().trim().min(3).max(180),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slugul poate conține litere mici, cifre și cratime.")
    .refine(
      (slug) => productIdFromPublicSlug(slug) === slug,
      "Slugul este rezervat unei cutiuțe existente.",
    ),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .min(3)
    .max(80)
    .regex(/^[A-Z0-9_-]+$/, "SKU-ul poate conține litere, cifre, cratimă și underscore.")
    .optional(),
  category: z.string().trim().min(2).max(100),
  priceBani: z.number().int().min(1).max(10_000_000),
});

export const createAdminProductDraft = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(createProductInput)
  .handler(async ({ context, data }) => {
    const request = getRequest();
    if (request.headers.get("origin") !== new URL(request.url).origin) {
      throw new Error("Cerere de administrare nepermisă.");
    }
    assertPermission(context.admin, "catalog.write");
    const result = await createAdminProduct(env.DB, {
      ...data,
      actorId: context.admin.id,
      requestId: request.headers.get("x-request-id") ?? crypto.randomUUID(),
    });
    await env.CACHE.delete("catalog:public:v1");
    return result;
  });

export const getAdminNotifications = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "dashboard.read");
    return { notifications: await listAdminNotifications(env.DB) };
  });

export const getAdminSectionActivity = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }): Promise<Record<string, number>> =>
    context.admin.mustChangePassword
      ? {}
      : getSectionActivity(env.DB, context.admin.id, context.admin.permissions),
  );

export const acknowledgeAdminSection = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(z.object({ path: z.string().max(80) }))
  .handler(async ({ context, data }) => {
    const request = getRequest();
    if (request.headers.get("origin") !== new URL(request.url).origin)
      throw new Error("Cerere de administrare nepermisă.");
    if (context.admin.mustChangePassword) return false;
    return markSectionSeen(env.DB, context.admin.id, context.admin.permissions, data.path);
  });

export const getAdminStatistics = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "reports.read");
    return getAdminStatisticsData(env.DB);
  });

export const getAdminIntegrations = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "integrations.read");
    const [data, smartship] = await Promise.all([
      getAdminIntegrationsData(env.DB),
      shippingDiagnostics(env.DB, Boolean((env as CommerceEnv).SMARTSHIP_API_KEY)),
    ]);
    return {
      ...data,
      smartship,
      shippingMethods: data.shippingMethods.map((method) =>
        shippingMethodDiagnostic(method, smartship),
      ),
      accounts: data.accounts.map((account) =>
        account.provider === "smartship" &&
        account.environment === "production" &&
        !["disabled", "revoked", "degraded"].includes(account.status)
          ? { ...account, status: smartship.status }
          : account,
      ),
    };
  });

export const saveAvyronCrmAccount = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(
    z.object({
      accountId: z.string().trim().min(2).max(120),
      accountLabel: z.string().trim().min(2).max(120).default("CRM intern · AVYRON"),
      apiBaseUrl: z
        .string()
        .trim()
        .url()
        .max(500)
        .refine((value) => {
          const url = new URL(value);
          return (
            url.protocol === "https:" &&
            !url.username &&
            !url.password &&
            !url.port &&
            !["localhost", "127.0.0.1", "::1"].includes(url.hostname)
          );
        }, "Endpointul CRM trebuie să fie un URL HTTPS public, fără credențiale sau port explicit."),
    }),
  )
  .handler(async ({ context, data }) => {
    const request = getRequest();
    if (request.headers.get("origin") !== new URL(request.url).origin)
      throw new Error("Cerere de administrare nepermisă.");
    assertPermission(context.admin, "integrations.write");
    const now = new Date().toISOString();
    const apiBaseUrl = data.apiBaseUrl.replace(/\/$/, "");
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE integration_accounts
         SET external_account_id=?1,account_label=?2,
             config_json=json_set(config_json,'$.account_id',?1,'$.api_base_url',?3,
               '$.activation','admin_approval_required'),
             status='setup_required',last_error_code=NULL,last_error_message=NULL,updated_at=?4
         WHERE id='integration_avyron_crm_production'`,
      ).bind(data.accountId, data.accountLabel, apiBaseUrl, now),
      env.DB.prepare(
        `UPDATE provider_configurations
         SET settings_json=json_set(settings_json,'$.account_id',?1,'$.api_base_url',?2,
               '$.activation','admin_approval_required'),
             status='setup_required',last_error_code=NULL,last_error_message=NULL,updated_at=?3
         WHERE provider='avyron_crm' AND environment='production'`,
      ).bind(data.accountId, apiBaseUrl, now),
      env.DB.prepare(
        `INSERT INTO audit_log(
           id,actor_admin_user_id,actor_label,action,entity_type,entity_id,
           after_json,metadata_json
         ) VALUES(?1,?2,?3,'integration.avyron_crm_account.update','integration_account',
           'integration_avyron_crm_production',?4,'{}')`,
      ).bind(
        crypto.randomUUID(),
        context.admin.id,
        context.admin.email,
        JSON.stringify({
          accountId: data.accountId,
          accountLabel: data.accountLabel,
          apiBaseUrl,
          status: "setup_required",
        }),
      ),
    ]);
    return { ok: true };
  });

export const getAdminSettings = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "team.write");
    return getAdminSettingsData(env.DB);
  });

export const getAdminBusinessHub = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "dashboard.read");
    return getBusinessHubData(env.DB);
  });

export const getAdminReturns = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(({ context }) => {
    assertPermission(context.admin, "orders.read");
    assertPermission(context.admin, "operations.read");
    return listAdminReturns(env.DB);
  });

export const getCommerceOperations = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "operations.read");
    const data = await getAdminCommerceOperations(env.DB);
    const runtime = env as CommerceEnv;
    const configured = await credentialStatuses(runtime);
    return {
      ...data,
      trafficReadiness: data.trafficReadiness,
      providers: data.providers.map((provider) => ({
        ...provider,
        secretConfigured: configured.some((c) => c.provider === provider.provider && c.configured),
      })),
      financialAccounts: data.financialAccounts.map((account) => ({
        ...account,
        secretConfigured: configured.some(
          (c) =>
            c.provider ===
              (account.provider === "revolut_business" ? "revolut" : account.provider) &&
            c.configured,
        ),
      })),
    };
  });

const invoiceOrderInput = z.object({ orderId: z.string().regex(/^[\w-]{1,100}$/) });

export const getAdminOrder = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(invoiceOrderInput)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "orders.read");
    return findAdminOrder(env.DB, data.orderId);
  });

export const issueInvoice = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(invoiceOrderInput)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "orders.write");
    assertPermission(context.admin, "operations.read");
    return issueInvoiceForOrder(env as CommerceEnv, data.orderId, {
      id: context.admin.id,
      email: context.admin.email,
    });
  });

const legalEntityInput = z.object({
  registrationNumber: z.string().trim().max(80),
  registeredAddress: z.string().trim().max(500),
  publicEmail: z.union([z.literal(""), z.string().trim().email().max(254)]),
  publicPhone: z.string().trim().max(40),
  bankName: z.string().trim().max(120),
  ibanMasked: z.string().trim().max(50),
  markVerified: z.boolean(),
});

export const saveLegalEntity = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(legalEntityInput)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "team.write");
    if (
      data.markVerified &&
      (!data.registrationNumber || !data.registeredAddress || !data.publicEmail)
    ) {
      throw new Error(
        "Pentru verificare sunt obligatorii numărul de înregistrare, adresa și e-mailul.",
      );
    }
    const status = data.markVerified ? "verified" : "incomplete";
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE legal_entities SET registration_number = ?1, registered_address = ?2,
           public_email = ?3, public_phone = ?4, bank_name = ?5, iban_masked = ?6,
           status = ?7, verified_at = CASE WHEN ?7 = 'verified' THEN strftime('%Y-%m-%dT%H:%M:%fZ', 'now') END,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = 'legal_entity_main'`,
      ).bind(
        data.registrationNumber || null,
        data.registeredAddress || null,
        data.publicEmail || null,
        data.publicPhone || null,
        data.bankName || null,
        data.ibanMasked || null,
        status,
      ),
      env.DB.prepare(
        `INSERT INTO audit_log (
          id, actor_admin_user_id, actor_label, action, entity_type, entity_id,
          after_json, metadata_json
        ) VALUES (?1, ?2, ?3, 'legal_entity.update', 'legal_entity', 'legal_entity_main', ?4, '{}')`,
      ).bind(
        crypto.randomUUID(),
        context.admin.id,
        context.admin.email,
        JSON.stringify({ ...data, status, ibanMasked: data.ibanMasked ? "configured" : "missing" }),
      ),
    ]);
    return { ok: true, status };
  });

const invoiceSeriesInput = z.object({
  seriesId: z.string().min(1).max(128),
  prefix: z
    .string()
    .trim()
    .regex(/^[A-Z0-9_-]{1,20}$/),
  status: z.enum(["draft", "active", "closed"]),
});

export const saveInvoiceSeries = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(invoiceSeriesInput)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "orders.write");
    await env.DB.prepare(
      `UPDATE invoice_series SET prefix = ?1, status = ?2,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?3`,
    )
      .bind(data.prefix, data.status, data.seriesId)
      .run();
    return { ok: true };
  });

const nullableMoney = z.union([z.number().min(0).max(100_000), z.null()]);
const shippingPolicyInput = z.object({
  standardPrice: nullableMoney,
  lockerPrice: nullableMoney,
  freeOver: nullableMoney,
  defaultWeightG: z.number().int().min(100).max(10_000),
  defaultLengthCm: z.number().int().min(1).max(500),
  defaultWidthCm: z.number().int().min(1).max(500),
  defaultHeightCm: z.number().int().min(1).max(500),
  allowedCountries: z.string().max(800).default("RO"),
  internationalReady: z.boolean(),
  easyboxEnabled: z.boolean(),
  useLiveQuotes: z.boolean(),
  markVerified: z.boolean(),
  senderName: z.string().trim().max(120),
  senderAddress: z.string().trim().max(300),
  senderEmail: z.union([z.literal(""), z.string().trim().email().max(254)]),
  senderPhone: z.string().trim().max(20),
  senderCityId: z.union([z.number().int().positive(), z.null()]),
  senderSector: z.number().int().min(0).max(6),
});

function parseCountryList(input: string): string[] {
  const countries = (input ?? "")
    .split(/[;,\n\r]+/)
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);
  if (countries.some((value) => !/^[A-Z]{2}$/.test(value)))
    throw new Error("Folosește coduri de țară ISO din două litere.");
  const uniqueCountries = Array.from(new Set(countries));
  return uniqueCountries.length ? uniqueCountries : ["RO"];
}

export const saveShippingPolicy = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(shippingPolicyInput)
  .handler(async ({ context, data }) => {
    const request = getRequest();
    if (request.headers.get("origin") !== new URL(request.url).origin)
      throw new Error("Origine nepermisă.");
    assertPermission(context.admin, "integrations.write");
    const allowedCountries = parseCountryList(data.allowedCountries);
    const smartshipCredential = await credential(env as CommerceEnv, "smartship");
    if (data.useLiveQuotes && !smartshipCredential)
      throw new Error("Configurează cheia SmartShip înainte de activarea cotațiilor.");
    if (!allowedCountries.includes("RO")) {
      throw new Error("RO este obligatoriu pentru transportul de bază.");
    }
    if (data.internationalReady && allowedCountries.length <= 1) {
      throw new Error("Pentru livrare internațională setează cel puțin două țări în listă.");
    }
    if (!data.internationalReady) {
      allowedCountries.length = 1;
      allowedCountries[0] = "RO";
    }
    if (data.markVerified && !data.useLiveQuotes && data.standardPrice == null) {
      throw new Error("Completează costul standard sau activează cotațiile SmartShip.");
    }
    if (data.easyboxEnabled && (data.lockerPrice == null || !smartshipCredential)) {
      throw new Error(
        "Configurează tariful magazinului pentru Easybox și cheia pentru lista de lockere.",
      );
    }
    if (
      data.markVerified &&
      data.useLiveQuotes &&
      (!data.senderName ||
        !data.senderAddress ||
        !data.senderEmail ||
        !/^0\d{9}$/.test(data.senderPhone.replace(/[\s().-]/g, "")) ||
        !data.senderCityId)
    ) {
      throw new Error(
        "Pentru SmartShip verificat sunt obligatorii numele, adresa, e-mailul, telefonul românesc și ID-ul localității expeditorului.",
      );
    }
    const operationalStatus =
      data.markVerified && smartshipCredential ? "active" : "setup_required";
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE shipping_policy_configs SET default_weight_g = ?1, default_length_cm = ?2, default_width_cm = ?3,
       default_height_cm = ?4, allowed_countries_json = ?5,
       standard_price_bani = ?6, locker_price_bani = ?7,
       free_over_bani = ?8, easybox_enabled = ?9, use_live_quotes = ?10,
       validation_status = ?11, updated_by = ?12, sender_name = ?13,
       sender_address = ?14, sender_email = ?15, sender_phone = ?16,
       sender_city_id = ?17, sender_sector = ?18, sender_country_code = 'RO',
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE code = 'RO_STANDARD'`,
      ).bind(
        data.defaultWeightG,
        data.defaultLengthCm,
        data.defaultWidthCm,
        data.defaultHeightCm,
        JSON.stringify(allowedCountries),
        data.standardPrice == null ? null : Math.round(data.standardPrice * 100),
        data.lockerPrice == null ? null : Math.round(data.lockerPrice * 100),
        data.freeOver == null ? null : Math.round(data.freeOver * 100),
        data.easyboxEnabled ? 1 : 0,
        data.useLiveQuotes ? 1 : 0,
        data.markVerified ? "verified" : "requires_approval",
        context.admin.id,
        data.senderName || null,
        data.senderAddress || null,
        data.senderEmail || null,
        data.senderPhone || null,
        data.senderCityId,
        data.senderSector,
      ),
      env.DB.prepare(
        `UPDATE shipping_methods SET status = ?1,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE provider = 'smartship'`,
      ).bind(operationalStatus),
      env.DB.prepare(
        `UPDATE delivery_provider_accounts SET status = ?1,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE provider = 'smartship'`,
      ).bind(operationalStatus),
    ]);
    await env.CACHE.delete("commerce:public-config:v1");
    return { ok: true };
  });

const returnStatusInput = z.object({
  returnId: z.string().uuid(),
  status: z.enum([
    "submitted",
    "eligibility_review",
    "approved",
    "rejected",
    "in_transit",
    "received",
    "inspecting",
    "refund_pending",
    "refunded",
    "closed",
    "cancelled",
  ]),
});

export const updateReturnStatus = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(returnStatusInput)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "orders.write");
    const current = await env.DB.prepare("SELECT status FROM return_requests WHERE id = ?1")
      .bind(data.returnId)
      .first<{ status: string }>();
    if (!current) throw new Error("Cererea de retur nu există.");
    const nowIso = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE return_requests SET status = ?1,
         approved_at = CASE WHEN ?1 = 'approved' THEN ?2 ELSE approved_at END,
         received_at = CASE WHEN ?1 = 'received' THEN ?2 ELSE received_at END,
         closed_at = CASE WHEN ?1 IN ('closed', 'cancelled', 'rejected') THEN ?2 ELSE closed_at END,
         updated_at = ?2 WHERE id = ?3`,
      ).bind(data.status, nowIso, data.returnId),
      env.DB.prepare(
        `INSERT INTO return_events (
          id, return_request_id, event_type, from_status, to_status, actor_type,
          actor_id, message, metadata_json, created_at
        ) VALUES (?1, ?2, 'return.status_changed', ?3, ?4, 'admin', ?5, ?6, '{}', ?7)`,
      ).bind(
        crypto.randomUUID(),
        data.returnId,
        current.status,
        data.status,
        context.admin.id,
        `Status schimbat în ${data.status}.`,
        nowIso,
      ),
    ]);
    return { ok: true };
  });

const trimmedString = (max: number) => z.string().trim().max(max);
const adminSettingsInput = z.object({
  business: z.object({
    name: trimmedString(120),
    description: trimmedString(1_000),
    email: z.union([z.literal(""), z.string().trim().email().max(254)]),
    phone: trimmedString(40),
    website: z.union([z.literal(""), z.string().trim().url().max(500)]),
    address: trimmedString(500),
    taxId: trimmedString(40),
    registrationNumber: trimmedString(80),
  }),
  social: z.object({
    instagram: trimmedString(200),
    facebook: trimmedString(200),
    tiktok: trimmedString(200),
    pinterest: trimmedString(200),
    youtube: trimmedString(500),
  }),
  notifications: z.object({
    newOrder: z.boolean(),
    paymentFailed: z.boolean(),
    orderShipped: z.boolean(),
    orderDelivered: z.boolean(),
    returnRequest: z.boolean(),
    integrationFailure: z.boolean(),
    dailyReport: z.boolean(),
  }),
  fulfillment: z.object({
    defaultShippingMethod: trimmedString(100),
    defaultDeliveryType: trimmedString(100),
  }),
});

export const saveAdminSettings = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(adminSettingsInput)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "team.write");
    const requestId = getRequest().headers.get("x-request-id") ?? crypto.randomUUID();
    return saveAdminSettingsData(env.DB, data, context.admin.id, requestId);
  });

export const saveAdminBusinessSettings = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(adminSettingsInput.shape.business)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "team.write");
    const requestId = getRequest().headers.get("x-request-id") ?? crypto.randomUUID();
    return saveAdminBusinessSettingsData(env.DB, data, context.admin.id, requestId);
  });

const notificationIdInput = z.object({ notificationId: z.string().min(1).max(128) });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(notificationIdInput)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "dashboard.read");
    await markAdminNotificationRead(env.DB, data.notificationId);
    return { ok: true };
  });

export const markAllNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "dashboard.read");
    await markAllAdminNotificationsRead(env.DB);
    return { ok: true };
  });

export const dismissNotification = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(notificationIdInput)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "dashboard.read");
    await dismissAdminNotification(env.DB, data.notificationId);
    return { ok: true };
  });

const updateOrderStatusInput = z.object({
  orderId: z.string().min(1).max(128),
  status: z.enum(ADMIN_ORDER_STATUSES),
  expectedVersion: z.number().int().positive(),
  confirmedCodAmountBani: z.number().int().positive().optional(),
});

export const updateAdminOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(updateOrderStatusInput)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "orders.write");
    if (data.confirmedCodAmountBani !== undefined)
      assertPermission(context.admin, "operations.read");
    const request = getRequest();
    const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
    const order = await updateOrderStatus(env.DB, {
      ...data,
      actorId: context.admin.id,
      requestId,
    });
    if (data.status === "Procesare" && order.version !== data.expectedVersion) {
      const { enqueueWorkshopPrints } = await import("@/server/services/workshop-print-tasks");
      await enqueueWorkshopPrints(env).catch(() => {});
    }
    if (data.status === "Expediată" && order.version !== data.expectedVersion) {
      const { enqueueOrderEmails } = await import("@/server/queue/order-email");
      await enqueueOrderEmails(env, data.orderId);
    }
    if (data.status === "Livrată") {
      if (data.confirmedCodAmountBani !== undefined) {
        const { confirmCodCollection } = await import("@/server/services/cod-confirmation");
        await confirmCodCollection(
          env as CommerceEnv,
          data.orderId,
          data.confirmedCodAmountBani,
          context.admin.id,
        );
      }
      const { enqueueAutomaticInvoices } = await import("@/server/services/order-invoice-workflow");
      await enqueueAutomaticInvoices(env as CommerceEnv, data.orderId).catch((error) =>
        console.error("invoice.admin_delivery_enqueue_failed", safeErrorMetadata(error)),
      );
      const referral = await issuePostDeliveryReferral(env.DB, data.orderId);
      await awardMagicStarsForDeliveredOrder(env.DB, data.orderId);
      if (await hasEmailTransport(env as CommerceEnv)) {
        if (referral.invitation) {
          await sendReferralInvitation(env as CommerceEnv, {
            orderId: data.orderId,
            ...referral.invitation,
          }).catch((error) =>
            console.error("referral.invitation_email_failed", {
              orderId: data.orderId,
              error: safeErrorMetadata(error),
            }),
          );
        }
        if (referral.advocateReward) {
          await sendReferralReward(env as CommerceEnv, {
            orderId: data.orderId,
            ...referral.advocateReward,
          }).catch((error) =>
            console.error("referral.reward_email_failed", {
              orderId: data.orderId,
              error: safeErrorMetadata(error),
            }),
          );
        }
      }
    }
    return {
      order:
        data.confirmedCodAmountBani !== undefined
          ? ((await findAdminOrder(env.DB, data.orderId)) ?? order)
          : order,
    };
  });

async function prepareDispatchNotice(orderId: string) {
  const { runDispatchNotices } = await import("@/server/services/dispatch-notices");
  await runDispatchNotices(env as CommerceEnv, orderId).catch((error) =>
    console.error("notice.awb", safeErrorMetadata(error)),
  );
}

const smartShipOrderInput = z.object({ orderId: z.string().uuid() });

export const registerAdminSamedayAwb = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(samedayAwbInput)
  .handler(async ({ context, data }) => {
    const request = getRequest();
    if (request.headers.get("origin") !== new URL(request.url).origin)
      throw new Error("Cerere de administrare nepermisă.");
    assertPermission(context.admin, "orders.write");
    const result = await registerSamedayAwb(env.DB, data, context.admin.id);
    await prepareDispatchNotice(data.orderId);
    return result;
  });

export const issueAdminSmartShipAwb = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(smartShipOrderInput)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "orders.write");
    const result = await issueSmartShipAwb(env as CommerceEnv, data.orderId, context.admin.id);
    await prepareDispatchNotice(data.orderId);
    return result;
  });

export const reconcileAdminSmartShipAwb = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(smartShipOrderInput)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "orders.write");
    const result = await reconcileSmartShipAwb(env as CommerceEnv, data.orderId, context.admin.id);
    await prepareDispatchNotice(data.orderId);
    return result;
  });

export const retryAdminSmartShipAwb = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(smartShipOrderInput)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "orders.write");
    const result = await issueSmartShipAwb(
      env as CommerceEnv,
      data.orderId,
      context.admin.id,
      true,
    );
    await prepareDispatchNotice(data.orderId);
    return result;
  });

const updateProductStatusInput = z.object({
  productId: z.string().min(1).max(128),
  status: z.enum(["activ", "inactiv"]),
  expectedVersion: z.number().int().positive(),
});

export const updateAdminProductStatus = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(updateProductStatusInput)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "catalog.write");
    const request = getRequest();
    const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
    const product = await updateProductStatus(env.DB, env.PUBLIC_SITE_URL, {
      ...data,
      actorId: context.admin.id,
      requestId,
    });
    await env.CACHE.delete("catalog:public:v1");
    return { product };
  });
