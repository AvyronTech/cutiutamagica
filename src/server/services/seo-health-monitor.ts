import { publishedJournal } from "./journal-editorial";
import type { JournalArticle } from "@/features/journal/types";
import { sitemapEntries, isGuideSitemapPath, sitemapComponentPaths } from "@/lib/seo-sitemap";
import {
  SEO_ORIGIN,
  SEO_MAX_BODY,
  SEO_MAX_TARGETS,
  SEO_SCAN_BATCH,
  inspectSeoResponse,
  type SeoExpectation,
  type SeoIssue,
  type SeoKind,
  type SeoProbeResult,
  type SeoObservation,
} from "@/lib/seo-health";
import type { CatalogProduct } from "../db/catalog.repository";
import { catalogRevision, listSeoCatalog } from "../seo-document-revisions";
import { productPath } from "@/lib/product-url";
import { languagePair } from "@/lib/store-languages";
import { merchantProducts } from "@/lib/google-merchant-feed";
import { publishedGtin, visibleProductPrice, publicProductOffer } from "@/lib/commerce-seo";
import { readSetting } from "./growth-settings";
import { trafficSettingsSchema } from "@/lib/growth-contracts";

const DAY = 86_400;
const LEASE = 30 * 60;
const seconds = () => Math.floor(Date.now() / 1000);
const date = (timestamp: number) => new Date(timestamp * 1000).toISOString();
const query = (path: string) => new URL(path, SEO_ORIGIN);

export type SeoHealthTarget = { path: string; kind: SeoKind; expected: SeoExpectation };
import type { SeoCheckMessage } from "../queue/seo-check-message";

/** Only URLs generated from the existing sitemap/catalog or fixed operational probes. */
export function buildSeoTargets(
  products: CatalogProduct[],
  revision = 0,
  extra: JournalArticle[] = [],
): SeoHealthTarget[] {
  const entries = sitemapEntries(products, extra);
  const byPath = new Map<string, CatalogProduct>();
  for (const p of products) {
    const path = productPath(p.slug);
    byPath.set(path, p);
    const en = languagePair(path)?.en;
    if (en) byPath.set(en, p);
  }
  const targets = new Map<string, SeoHealthTarget>();
  const add = (path: string, kind: SeoKind, expected: SeoExpectation = {}) => {
    const url = query(path);
    if (
      url.origin !== SEO_ORIGIN ||
      url.username ||
      url.password ||
      url.hash ||
      !path.startsWith("/") ||
      path.startsWith("//") ||
      path.length > 512
    )
      return;
    targets.set(url.pathname + url.search, { path: url.pathname + url.search, kind, expected });
  };
  for (const entry of entries) {
    const product = byPath.get(entry.path);
    add(
      entry.path,
      "page",
      product
        ? {
            revision: product.updatedAt,
            product: {
              availability: product.availability,
              price: visibleProductPrice(product),
              currency: product.currency,
              sku: product.sku,
              gtin: publishedGtin(product.gtin),
            },
          }
        : { revision: entry.lastmod },
    );
  }
  const all = entries.map((e) => SEO_ORIGIN + e.path);
  add("/sitemap-index.xml", "document", {
    urls: sitemapComponentPaths.map((path) => SEO_ORIGIN + path),
  });
  add("/sitemap.txt", "document", { urls: all, revision: String(revision) });
  add("/sitemap-products.xml", "document", {
    urls: [...byPath.keys()].map((path) => SEO_ORIGIN + path),
    revision: String(revision),
  });
  const guidePaths = entries.filter((e) => isGuideSitemapPath(e.path)).map((e) => e.path);
  add("/sitemap-guides.xml", "document", { urls: guidePaths.map((path) => SEO_ORIGIN + path) });
  add("/sitemap-core.xml", "document", {
    urls: entries
      .filter((e) => !byPath.has(e.path) && !guidePaths.includes(e.path))
      .map((e) => SEO_ORIGIN + e.path),
  });
  add("/robots.txt", "document");
  add("/llms.txt", "document", { revision: String(revision) });
  // Expect the same active website offers, including temporarily unavailable ones.
  add("/google-products.xml", "document", {
    merchant: merchantProducts(products).map((p) => {
      const offer = publicProductOffer(p)!;
      return {
        url: offer.url,
        sku: offer.id,
        price: offer.price,
        currency: offer.currency,
        availability: offer.inStock ? "in_stock" : "out_of_stock",
      };
    }),
  });
  for (const path of ["/cos", "/comanda", "/cont", "/en/account", "/auth", "/en/cart"])
    add(path, "private");
  for (const path of ["/produse?q=seo-test", "/personalizeaza?model=kitten"])
    add(path, "private", { publicExcluded: true });
  add("/api/v1/admin/reviews", "private", { privateApi: true });
  for (const path of ["/en/gift-ideas", "/en/magic-rewards", "/retragere"])
    add(path, "redirect", {
      redirect: {
        "/en/gift-ideas": "/cadouri",
        "/en/magic-rewards": "/magic-rewards",
        "/retragere": "/retur",
      }[path],
    });
  const imageUrls = [
    ...new Set([
      ...products.map((p) => p.imageUrl).filter((value): value is string => Boolean(value)),
      ...entries.flatMap((e) => e.images ?? []),
    ]),
  ];
  for (const image of imageUrls) {
    try {
      const url = query(image);
      if (
        url.origin === SEO_ORIGIN &&
        /^\/(?:media\/|produse\/|partajare\/|scenes\/|assets\/|atelier\/|jurnal\/|arhiva\/)/.test(
          url.pathname,
        )
      )
        add(url.pathname + url.search, "image");
    } catch {
      /* invalid catalog image is reported by the existing audit */
    }
  }
  return [...targets.values()].slice(0, SEO_MAX_TARGETS);
}

async function syncTargets(db: D1Database, now: number, force = false) {
  const [revision, control] = await Promise.all([
    catalogRevision(db),
    db
      .prepare("SELECT catalog_revision,synced_at FROM seo_health_control WHERE id=1")
      .first<{ catalog_revision: number; synced_at: number }>(),
  ]);
  if (!force && control?.catalog_revision === revision && now - control.synced_at < DAY) return;
  const targets = buildSeoTargets(await listSeoCatalog(db), revision, await publishedJournal(db));
  const payload = JSON.stringify(
    targets.map((t) => ({ ...t, expected: JSON.stringify(t.expected) })),
  );
  await db.batch([
    db
      .prepare(
        `INSERT INTO seo_health_targets(path,kind,expected_json,next_check_at)
      SELECT json_extract(value,'$.path'),json_extract(value,'$.kind'),json_extract(value,'$.expected'),?2 FROM json_each(?1) WHERE true
      ON CONFLICT(path) DO UPDATE SET kind=excluded.kind,expected_json=excluded.expected_json,
        next_check_at=CASE WHEN seo_health_targets.expected_json<>excluded.expected_json OR seo_health_targets.kind<>excluded.kind THEN excluded.next_check_at ELSE seo_health_targets.next_check_at END`,
      )
      .bind(payload, now),
    // Removed catalog pages are no longer scan targets. Their 30-day observation history is retained.
    db
      .prepare(
        "DELETE FROM seo_health_targets WHERE path NOT IN (SELECT json_extract(value,'$.path') FROM json_each(?1))",
      )
      .bind(payload),
    db
      .prepare("UPDATE seo_health_control SET catalog_revision=?1,synced_at=?2 WHERE id=1")
      .bind(revision, now),
    db.prepare("DELETE FROM seo_health_history WHERE checked_at<?1").bind(now - 30 * DAY),
    db
      .prepare("DELETE FROM seo_health_issues WHERE resolved_at IS NOT NULL AND resolved_at<?1")
      .bind(now - 30 * DAY),
  ]);
}

async function queueDue(env: Pick<Env, "DB" | "COMMERCE_EVENTS">, now: number, onlyPath?: string) {
  const token = crypto.randomUUID();
  const rows = await env.DB.prepare(
    `UPDATE seo_health_targets SET lease_token=?1,lease_until=?2
    WHERE path IN (SELECT path FROM seo_health_targets WHERE next_check_at<=?3 AND (lease_until IS NULL OR lease_until<=?3) AND (?4 IS NULL OR path=?4)
      ORDER BY next_check_at, path LIMIT ?5) RETURNING path`,
  )
    .bind(token, now + LEASE, now, onlyPath ?? null, onlyPath ? 1 : SEO_SCAN_BATCH)
    .all<{ path: string }>();
  if (!rows.results.length) return 0;
  try {
    await env.COMMERCE_EVENTS.sendBatch(
      rows.results.map(({ path }) => ({
        body: { version: 8, type: "seo.check", path, token } satisfies SeoCheckMessage,
        contentType: "json" as const,
      })),
    );
  } catch (error) {
    await env.DB.prepare(
      "UPDATE seo_health_targets SET lease_token=NULL,lease_until=NULL WHERE lease_token=?1",
    )
      .bind(token)
      .run();
    throw error;
  }
  return rows.results.length;
}

export async function scheduleSeoHealth(env: Env, now = seconds()) {
  await syncTargets(env.DB, now);
  return queueDue(env, now);
}

/** Explicit administrative request; all requests share a bounded scheduler and cooldown. */
export async function requestSeoHealthScan(env: Env, path?: string, now = seconds()) {
  const claimed = await env.DB.prepare(
    "UPDATE seo_health_control SET requested_at=?1 WHERE id=1 AND requested_at<=?2 RETURNING id",
  )
    .bind(now, now - 60)
    .first();
  if (!claimed) return { queued: 0, limited: true };
  await syncTargets(env.DB, now);
  if (path) {
    const target = await env.DB.prepare(
      "SELECT path,last_checked_at FROM seo_health_targets WHERE path=?1",
    )
      .bind(path)
      .first<{ path: string; last_checked_at: number | null }>();
    if (!target)
      throw Object.assign(new Error("URL-ul nu aparține registrului public de verificare."), {
        statusCode: 400,
      });
    if (target.last_checked_at !== null && target.last_checked_at > now - 60)
      return { queued: 0, limited: true };
    await env.DB.prepare(
      "UPDATE seo_health_targets SET next_check_at=?2 WHERE path=?1 AND (lease_until IS NULL OR lease_until<=?2)",
    )
      .bind(path, now)
      .run();
  } else {
    // Mark eligible routes due, but enqueue only a small batch. Subsequent hourly jobs continue it.
    await env.DB.prepare(
      "UPDATE seo_health_targets SET next_check_at=MIN(next_check_at,?1) WHERE last_checked_at IS NULL OR last_checked_at<=?2",
    )
      .bind(now, now - 3600)
      .run();
  }
  return { queued: await queueDue(env, now, path), limited: false };
}

function probeOrigin(env: Pick<Env, "APP_ENV" | "PUBLIC_SITE_URL">) {
  if (env.APP_ENV === "production") return SEO_ORIGIN;
  const url = new URL(env.PUBLIC_SITE_URL);
  if (url.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(url.hostname))
    throw new Error("Local SEO probe origin is not loopback");
  return url.origin;
}
async function boundedResponseBody(response: Response) {
  if (!response.body) return "";
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let size = 0,
    text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > SEO_MAX_BODY) throw new Error("Limita de analiză HTML a fost depășită.");
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export async function probeSeoTarget(
  env: Pick<Env, "APP_ENV" | "PUBLIC_SITE_URL">,
  target: SeoHealthTarget,
  fetcher: typeof fetch = fetch,
): Promise<SeoProbeResult> {
  // Even a corrupted stored value cannot change the probe's authority or cause redirects to be followed.
  const url = query(target.path);
  if (
    url.origin !== SEO_ORIGIN ||
    !target.path.startsWith("/") ||
    target.path.startsWith("//") ||
    url.username ||
    url.password ||
    url.hash
  )
    throw new Error("Invalid SEO probe target");
  const origin = probeOrigin(env),
    endpoint = new URL(url.pathname + url.search, origin);
  const started = Date.now();
  let response: Response;
  try {
    response = await fetcher(endpoint, {
      method: target.kind === "image" ? "HEAD" : "GET",
      redirect: "manual",
      headers: {
        "User-Agent": "CutiutaMagica-SEO-Health/1.0",
        Accept: target.kind === "page" ? "text/html" : "*/*",
      },
      signal: AbortSignal.timeout(6000),
    });
    let body = "";
    if (
      target.kind !== "private" &&
      target.kind !== "image" &&
      target.kind !== "redirect" &&
      response.status === 200
    )
      body = await boundedResponseBody(response);
    else await response.body?.cancel().catch(() => undefined);
    const inspected = inspectSeoResponse(
      target.path,
      target.kind,
      target.expected,
      response.status,
      response.headers,
      body,
      Date.now() - started,
    );
    // Verify a fixed alias's destination once, without following unknown or external hosts.
    if (target.kind === "redirect" && !inspected.issues.length && target.expected.redirect) {
      const next = new URL(target.expected.redirect, origin);
      if (next.origin === origin) {
        const check = await fetcher(next, {
          method: "HEAD",
          redirect: "manual",
          signal: AbortSignal.timeout(6000),
        });
        if (check.status >= 300 && check.status < 400) {
          const location = check.headers.get("location");
          const loop = location && new URL(location, next).pathname === url.pathname;
          inspected.issues.push({
            code: loop ? "redirect-loop" : "redirect-chain",
            severity: "high",
            description: loop ? "Buclă de redirecționare" : "Lanț de redirecționare",
            cause: "Destinația aliasului redirecționează din nou.",
            impact: "Întârziere și semnale canonice neclare.",
            recommendation: "Direcționează aliasul direct către URL-ul final.",
          });
        } else if (check.status !== 200)
          inspected.issues.push({
            code: "redirect-destination",
            severity: "high",
            description: "Destinație indisponibilă",
            cause: `HTTP ${check.status} la destinație.`,
            impact: "Legătură veche defectă.",
            recommendation: "Verifică disponibilitatea produsului sau rutei.",
          });
      }
    }
    return inspected;
  } catch (error) {
    const result = inspectSeoResponse(
      target.path,
      target.kind,
      target.expected,
      0,
      new Headers(),
      "",
      Date.now() - started,
    );
    result.issues = [
      {
        code: "probe-failed",
        severity: "high",
        description: "Verificarea tehnică nu a putut fi finalizată",
        cause:
          error instanceof Error && error.message.includes("Limita de analiză")
            ? "Documentul depășește limita de analiză."
            : "Cererea nu a furnizat un răspuns în limita de timp.",
        impact: "Starea URL-ului rămâne neconfirmată.",
        recommendation: "Reverifică după stabilizarea conexiunii sau a Workerului.",
      },
    ];
    return result;
  }
}

export async function processSeoCheck(
  env: Env,
  message: SeoCheckMessage,
  now = seconds(),
  fetcher: typeof fetch = fetch,
) {
  const runToken = crypto.randomUUID();
  const row = await env.DB.prepare(
    `UPDATE seo_health_targets SET lease_token=?3,lease_until=?4 WHERE path=?1 AND lease_token=?2 AND lease_until>=?5
    RETURNING path,kind,expected_json`,
  )
    .bind(message.path, message.token, runToken, now + DAY, now)
    .first<{ path: string; kind: SeoKind; expected_json: string }>();
  if (!row) return;
  const result = await probeSeoTarget(
    env,
    { path: row.path, kind: row.kind, expected: JSON.parse(row.expected_json) },
    fetcher,
  );
  const { observation, issues } = result;
  const verified =
    observation.status === 200 ||
    (row.kind === "redirect" && [301, 308].includes(observation.status)) ||
    (row.kind === "private" && observation.status > 0);
  // A concurrent catalog edit invalidates this examination. Keep the new expected values due.
  const current = await env.DB.prepare(
    "SELECT expected_json FROM seo_health_targets WHERE path=?1 AND lease_token=?2",
  )
    .bind(row.path, runToken)
    .first<{ expected_json: string }>();
  if (current?.expected_json !== row.expected_json) {
    await env.DB.prepare(
      "UPDATE seo_health_targets SET lease_token=NULL,lease_until=NULL,next_check_at=?3 WHERE path=?1 AND lease_token=?2",
    )
      .bind(row.path, runToken, now)
      .run();
    return;
  }
  const issuePayload = JSON.stringify(issues),
    stamp = seconds();
  const guard =
    "EXISTS(SELECT 1 FROM seo_health_targets WHERE path=?1 AND lease_token=?4 AND expected_json=?5)";
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO seo_health_issues(path,code,severity,description,cause,impact,recommendation,first_detected_at,last_checked_at,resolved_at)
      SELECT ?1,json_extract(value,'$.code'),json_extract(value,'$.severity'),json_extract(value,'$.description'),json_extract(value,'$.cause'),json_extract(value,'$.impact'),json_extract(value,'$.recommendation'),?3,?3,NULL FROM json_each(?2) WHERE ${guard}
      ON CONFLICT(path,code) DO UPDATE SET severity=excluded.severity,description=excluded.description,cause=excluded.cause,impact=excluded.impact,recommendation=excluded.recommendation,last_checked_at=excluded.last_checked_at,resolved_at=NULL`,
    ).bind(row.path, issuePayload, stamp, runToken, row.expected_json),
    env.DB.prepare(
      `UPDATE seo_health_issues SET resolved_at=?3,last_checked_at=?3 WHERE path=?1 AND resolved_at IS NULL AND (code IN ('probe-failed','http-status') OR ?6=1) AND code NOT IN (SELECT json_extract(value,'$.code') FROM json_each(?2)) AND ${guard}`,
    ).bind(row.path, issuePayload, stamp, runToken, row.expected_json, Number(verified)),
    env.DB.prepare(
      `INSERT OR REPLACE INTO seo_health_history(path,checked_at,status,issue_count)
        SELECT ?1,?2,?3,?4 WHERE EXISTS(SELECT 1 FROM seo_health_targets WHERE path=?1 AND lease_token=?5 AND expected_json=?6)`,
    ).bind(row.path, stamp, observation.status, issues.length, runToken, row.expected_json),
    env.DB.prepare(
      `UPDATE seo_health_targets SET last_checked_at=?3,last_status=?4,observed_json=?5,next_check_at=?6,lease_token=NULL,lease_until=NULL WHERE path=?1 AND lease_token=?2 AND expected_json=?7`,
    ).bind(
      row.path,
      runToken,
      stamp,
      observation.status,
      JSON.stringify(observation),
      stamp + DAY,
      row.expected_json,
    ),
  ]);
}

export async function readSeoHealth(db: D1Database, now = seconds()) {
  const settings = await readSetting(db, "traffic", trafficSettingsSchema);
  const results = await db.batch<Record<string, string | number | null>>([
    db
      .prepare(
        "SELECT path,kind,last_checked_at,last_status,observed_json,next_check_at,lease_until FROM seo_health_targets ORDER BY path LIMIT ?1",
      )
      .bind(SEO_MAX_TARGETS),
    db.prepare(
      "SELECT * FROM seo_health_issues ORDER BY resolved_at IS NOT NULL,CASE severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,last_checked_at DESC LIMIT 300",
    ),
    db
      .prepare(
        "SELECT COUNT(*) AS checks,COUNT(DISTINCT path) AS urls FROM seo_health_history WHERE checked_at>=?1",
      )
      .bind(now - 30 * DAY),
    db
      .prepare(
        `SELECT metric,SUM(value) AS total,MAX(imported_at) AS imported_at,MIN(day) AS from_day,MAX(day) AS to_day FROM traffic_daily_metrics WHERE source='gsc' AND property_id=?1 AND day>=?2 GROUP BY metric`,
      )
      .bind(settings.gscProperty ?? "", date(now - 30 * DAY).slice(0, 10)),
  ]);
  const pages = results[0].results.map((row) => ({
    path: String(row.path),
    kind: String(row.kind) as SeoKind,
    last_checked_at: row.last_checked_at == null ? null : Number(row.last_checked_at),
    last_status: row.last_status == null ? null : Number(row.last_status),
    next_check_at: Number(row.next_check_at),
    lease_until: row.lease_until == null ? null : Number(row.lease_until),
    observation: row.observed_json
      ? (JSON.parse(String(row.observed_json)) as SeoObservation)
      : null,
  }));
  const issues = results[1].results as unknown as Array<
    SeoIssue & {
      path: string;
      first_detected_at: number;
      last_checked_at: number;
      resolved_at: number | null;
    }
  >;
  // Cross-page checks use observations, never inferred indexing data. Show only a complete inventory.
  const publicPages = pages.filter((p) => p.kind === "page");
  const allChecked =
    publicPages.length > 0 && publicPages.every((p) => p.last_status === 200 && p.observation);
  const crossIssues: Array<{ path: string; issue: SeoIssue }> = [];
  if (allChecked) {
    const linked = new Set(publicPages.flatMap((p) => p.observation?.links ?? []));
    const byPath = new Map(pages.map((page) => [page.path, page]));
    const titleCounts = new Map<string, number>(),
      descriptionCounts = new Map<string, number>();
    for (const { observation } of publicPages) {
      if (observation?.title)
        titleCounts.set(observation.title, (titleCounts.get(observation.title) ?? 0) + 1);
      if (observation?.description)
        descriptionCounts.set(
          observation.description,
          (descriptionCounts.get(observation.description) ?? 0) + 1,
        );
    }
    for (const page of publicPages) {
      if (page.path !== "/" && !linked.has(page.path))
        crossIssues.push({
          path: String(page.path),
          issue: {
            code: "orphan",
            severity: "medium",
            description: "Pagină fără legături HTML interne observate",
            cause: "Nicio pagină verificată din sitemap nu trimite aici.",
            impact: "Descoperirea organică poate fi redusă.",
            recommendation: "Adaugă o legătură relevantă în navigație sau conținut.",
          },
        });
      for (const field of ["title", "description"] as const) {
        const value = page.observation?.[field];
        if (value && ((field === "title" ? titleCounts : descriptionCounts).get(value) ?? 0) > 1)
          crossIssues.push({
            path: String(page.path),
            issue: {
              code: `duplicate-${field}`,
              severity: "medium",
              description: field === "title" ? "Titlu duplicat" : "Descriere duplicată",
              cause: "Aceeași valoare există într-un alt URL canonic verificat.",
              impact: "Diferențiere redusă în căutare.",
              recommendation: "Verifică metadatele și semnalele canonice.",
            },
          });
      }
      for (const link of page.observation?.links ?? []) {
        const target = byPath.get(link);
        if (
          target &&
          typeof target.last_status === "number" &&
          target.last_status >= 400 &&
          target.kind === "page"
        )
          crossIssues.push({
            path: String(page.path),
            issue: {
              code: `broken-link:${link}`,
              severity: "high",
              description: "Legătură internă defectă",
              cause: `Ținta ${link} a răspuns HTTP ${target.last_status}.`,
              impact: "Navigare și crawl întrerupte.",
              recommendation: "Corectează legătura către pagina canonică.",
            },
          });
      }
    }
  }
  return {
    pages: pages.map(({ observation, ...page }) => ({
      ...page,
      observation: observation ? { ...observation, links: undefined } : null,
    })),
    issues,
    crossIssues: crossIssues.slice(0, 300),
    history: {
      checks: Number(results[2].results[0]?.checks ?? 0),
      urls: Number(results[2].results[0]?.urls ?? 0),
    },
    gsc: {
      property: settings.gscProperty,
      metrics: results[3].results.map((row) => ({
        metric: String(row.metric),
        total: Number(row.total),
        imported_at: String(row.imported_at),
        from_day: String(row.from_day),
        to_day: String(row.to_day),
      })),
    },
    generatedAt: date(now),
  };
}
