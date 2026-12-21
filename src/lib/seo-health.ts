import { isValidGtin } from "./gtin";

export const SEO_ORIGIN = "https://cutiutamagica.eu";
export const SEO_MAX_TARGETS = 160;
export const SEO_SCAN_BATCH = 8;
export const SEO_MAX_BODY = 768 * 1024;
export type SeoSeverity = "critical" | "high" | "medium" | "low";
export type SeoKind = "page" | "document" | "image" | "private" | "redirect";
export type SeoExpectation = {
  revision?: string;
  product?: {
    availability: "available" | "out_of_stock" | "coming_soon";
    price?: number;
    currency?: string;
    sku: string;
    gtin?: string;
  };
  urls?: string[];
  merchant?: {
    url: string;
    sku: string;
    price: number;
    currency?: string;
    availability?: "in_stock" | "out_of_stock";
  }[];
  redirect?: string;
  privateApi?: boolean;
  publicExcluded?: boolean;
};
export type SeoIssue = {
  code: string;
  severity: SeoSeverity;
  description: string;
  cause: string;
  impact: string;
  recommendation: string;
};
export type SeoObservation = {
  status: number;
  title?: string;
  description?: string;
  h1?: string;
  canonical?: string;
  links?: string[];
  image?: string;
  contentBytes?: number;
  durationMs?: number;
  cacheControl?: string;
  source?: string;
};
export type SeoProbeResult = { observation: SeoObservation; issues: SeoIssue[] };

const entity = (value: string) =>
  value.replace(
    /&(?:amp|quot|apos|lt|gt|#39|#x27|nbsp);/gi,
    (s) =>
      ({
        "&amp;": "&",
        "&quot;": '"',
        "&apos;": "'",
        "&lt;": "<",
        "&gt;": ">",
        "&#39;": "'",
        "&#x27;": "'",
        "&nbsp;": " ",
      })[s.toLowerCase()] ?? s,
  );
const clean = (value: string) =>
  entity(value.replace(/<[^>]*>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
function attr(tag: string, key: string): string {
  const match = tag.match(
    new RegExp(`(?:^|\\s)${key}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"),
  );
  return entity(match?.[1] ?? match?.[2] ?? match?.[3] ?? "");
}
const tags = (body: string, name: string) =>
  [...body.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map((m) => m[0]);
function meta(body: string, field: string, key: string) {
  return tags(body, "meta")
    .filter((t) => attr(t, field).toLowerCase() === key)
    .map((t) => attr(t, "content"));
}
function pathAtOrigin(value: string) {
  try {
    const url = new URL(value, SEO_ORIGIN);
    return url.origin === SEO_ORIGIN && !url.username && !url.password ? url.pathname : null;
  } catch {
    return null;
  }
}
function nodeType(node: Record<string, unknown>, type: string) {
  return node["@type"] === type || (Array.isArray(node["@type"]) && node["@type"].includes(type));
}
function readStructuredData(body: string) {
  const nodes: Record<string, unknown>[] = [];
  let invalid = false;
  for (const [, attributes, content] of body.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (attr(attributes, "type") !== "application/ld+json") continue;
    try {
      const data: unknown = JSON.parse(content);
      for (const value of Array.isArray(data) ? data : [data]) {
        if (!value || typeof value !== "object") {
          invalid = true;
          continue;
        }
        const node = value as Record<string, unknown>;
        nodes.push(node);
        if (Array.isArray(node["@graph"]))
          nodes.push(
            ...node["@graph"].filter(
              (x): x is Record<string, unknown> => !!x && typeof x === "object",
            ),
          );
      }
    } catch {
      invalid = true;
    }
  }
  return { nodes, invalid };
}
export function inspectSeoResponse(
  path: string,
  kind: SeoKind,
  expected: SeoExpectation,
  status: number,
  headers: Headers,
  body = "",
  durationMs = 0,
): SeoProbeResult {
  const issues: SeoIssue[] = [];
  const add = (
    code: string,
    severity: SeoSeverity,
    description: string,
    cause: string,
    impact: string,
    recommendation: string,
  ) => issues.push({ code, severity, description, cause, impact, recommendation });
  const observation: SeoObservation = {
    status,
    durationMs,
    cacheControl: headers.get("cache-control") ?? undefined,
    contentBytes: new TextEncoder().encode(body).length,
  };
  const robots = headers.get("x-robots-tag") ?? "";
  if (kind === "private") {
    if (
      expected.privateApi
        ? ![401, 403].includes(status)
        : !/noindex/i.test(robots) && status === 200
    )
      add(
        "private-indexing",
        "critical",
        "Acces sau directivă de indexare incorectă",
        "Răspunsul privat nu are protecția așteptată.",
        "Expunere sau indexare accidentală.",
        "Verifică autentificarea, rolurile și X-Robots-Tag.",
      );
    if (
      status === 200 &&
      !expected.publicExcluded &&
      !/private|no-store/i.test(observation.cacheControl ?? "")
    )
      add(
        "private-cache",
        "critical",
        "Cache nesigur",
        "Lipsește directiva de cache privat.",
        "Partajarea datelor private.",
        "Forțează private, no-store pe această rută.",
      );
    return { observation, issues };
  }
  if (kind === "redirect") {
    const destination = pathAtOrigin(headers.get("location") ?? "");
    if (![301, 308].includes(status) || destination !== expected.redirect)
      add(
        "redirect-target",
        "high",
        "Redirecționare incorectă",
        `HTTP ${status}; destinația nu corespunde rutei canonice.`,
        "Semnale canonice fragmentate.",
        "Redirecționează permanent direct către URL-ul stabil.",
      );
    return { observation, issues };
  }
  if (status !== 200) {
    add(
      "http-status",
      status >= 500 || status === 0 ? "critical" : "high",
      `Răspuns HTTP ${status || "indisponibil"}`,
      "URL-ul public verificat nu a răspuns cu 200.",
      "Pagina sau resursa poate deveni inaccesibilă.",
      "Verifică ruta și logurile Workerului; reverifică după remediere.",
    );
    return { observation, issues };
  }
  if (kind === "image") {
    if (!headers.get("content-type")?.startsWith("image/"))
      add(
        "image-type",
        "medium",
        "Imagine indisponibilă",
        "Răspunsul nu este o imagine.",
        "Previzualizare și feed afectate.",
        "Verifică resursa media publicată.",
      );
    return { observation, issues };
  }
  if (kind === "document") {
    if (expected.urls) {
      const actual = path.endsWith(".txt")
        ? body.trim().split(/\s+/).filter(Boolean)
        : [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => entity(m[1]));
      if (
        new Set(actual).size !== actual.length ||
        actual.length !== expected.urls.length ||
        actual.some((u) => !expected.urls!.includes(u))
      )
        add(
          "sitemap-mismatch",
          "critical",
          "Inventar sitemap inconsistent",
          "Adrese lipsă, duplicate sau suplimentare față de catalogul public.",
          "Descoperirea ori indexarea paginilor greșite.",
          "Verifică generatorul și actualizarea catalogului.",
        );
    } else if (expected.merchant) {
      const rows = [...body.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
      const read = (row: string, key: string) =>
        entity(row.match(new RegExp(`<g:${key}>([^<]*)<\\/g:${key}>`))?.[1] ?? "");
      const ids = new Set<string>();
      const mismatch = rows.some((row) => {
        const url = read(row, "link"),
          id = read(row, "id");
        const p = expected.merchant!.find((x) => x.url === url);
        const price = read(row, "sale_price") || read(row, "price");
        const duplicate = ids.has(id);
        ids.add(id);
        return (
          !p ||
          duplicate ||
          id !== p.sku ||
          price !== `${p.price.toFixed(2)} ${p.currency ?? "RON"}` ||
          read(row, "availability") !== (p.availability ?? "in_stock")
        );
      });
      if (mismatch || rows.length !== expected.merchant.length)
        add(
          "feed-mismatch",
          "high",
          "Feed comercial inconsistent",
          "Preț, disponibilitate, identificator sau număr de articole diferit de catalog.",
          "Produse respinse în Merchant Center.",
          "Verifică prețul și disponibilitatea în catalogul autoritativ.",
        );
    } else if (path === "/robots.txt") {
      const defaultBlock =
        body.split(/(?=User-agent:)/i).find((block) => /^User-agent:\s*\*/i.test(block)) ?? "";
      if (
        ![
          "/sitemap.xml",
          "/sitemap-core.xml",
          "/sitemap-products.xml",
          "/sitemap-guides.xml",
          "/sitemap.txt",
        ].every((path) => body.includes(`Sitemap: ${SEO_ORIGIN}${path}`)) ||
        /^Disallow:\s*\/\s*$/im.test(defaultBlock)
      )
        add(
          "robots-invalid",
          "critical",
          "Robots.txt problematic",
          "Sitemapul lipsește ori accesul general este blocat.",
          "Crawl limitat.",
          "Verifică directivele robots.txt.",
        );
    } else if (path === "/llms.txt" && !body.includes("/sitemap.txt"))
      add(
        "llms-links",
        "medium",
        "Documentul llms.txt este incomplet",
        "Lista canonică lipsește.",
        "Descoperire AI incompletă.",
        "Regenerează documentul din catalog.",
      );
    return { observation, issues };
  }
  const canonical = tags(body, "link")
    .filter((t) => attr(t, "rel").toLowerCase() === "canonical")
    .map((t) => attr(t, "href"));
  const titles = [...body.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map((m) => clean(m[1]));
  const descriptions = meta(body, "name", "description");
  const h1s = [...body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => clean(m[1]));
  const main = body.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? "";
  const links = [
    ...new Set(
      tags(body, "a")
        .map((t) => attr(t, "href"))
        .filter((h) => h && !h.startsWith("#"))
        .map(pathAtOrigin)
        .filter((p): p is string => p !== null),
    ),
  ].slice(0, 200);
  Object.assign(observation, {
    title: titles[0]?.slice(0, 300),
    description: descriptions[0]?.slice(0, 500),
    h1: h1s[0]?.slice(0, 300),
    canonical: canonical[0]?.slice(0, 500),
    links,
    image: meta(body, "property", "og:image")[0]?.slice(0, 500),
  });
  if (
    !headers.get("content-type")?.includes("text/html") ||
    !main ||
    clean(main.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")).length < 50
  )
    add(
      "initial-content",
      "critical",
      "Conținut HTML inițial insuficient",
      "Lipsește conținutul principal randat în HTML.",
      "Motoarele pot rata informațiile esențiale.",
      "Verifică SSR și loaderul rutei.",
    );
  if (canonical.length !== 1 || canonical[0] !== SEO_ORIGIN + path)
    add(
      "canonical",
      "high",
      "Canonical lipsă sau contradictoriu",
      "URL-ul canonic nu corespunde rutei.",
      "Semnale de indexare fragmentate.",
      "Unifică head, sitemap și legăturile interne.",
    );
  if (/noindex/i.test(robots + meta(body, "name", "robots").join(" ")))
    add(
      "noindex",
      "critical",
      "Pagină publică exclusă",
      "Meta robots sau antetul X-Robots-Tag indică noindex.",
      "URL-ul poate fi eliminat din index.",
      "Confirmă clasificarea publică a paginii.",
    );
  if (titles.length !== 1 || !titles[0])
    add(
      "title",
      "medium",
      "Titlu absent sau multiplu",
      "Elementul title este lipsă sau duplicat.",
      "Semnal descriptiv neclar.",
      "Verifică seoHead.",
    );
  if (descriptions.length !== 1 || !descriptions[0])
    add(
      "description",
      "medium",
      "Descriere absentă sau multiplă",
      "Meta description lipsește sau este duplicată.",
      "Fragment de căutare mai puțin relevant.",
      "Verifică descrierea paginii.",
    );
  if (h1s.length !== 1 || !h1s[0])
    add(
      "h1",
      "medium",
      "H1 absent sau multiplu",
      "Lipsește titlul principal unic.",
      "Structură semantică neclară.",
      "Verifică titlul principal din HTML.",
    );
  if (/^(pagina nu a fost găsită|page not found|404|eroare 404)$/i.test(h1s[0] ?? ""))
    add(
      "soft-404",
      "critical",
      "Posibil soft 404",
      "Titlul semnalează lipsa paginii, dar răspunsul este 200.",
      "Indexare greșită.",
      "Returnează statusul corect din ruta existentă.",
    );
  if (
    !observation.image ||
    !meta(body, "property", "og:title")[0] ||
    meta(body, "property", "og:url")[0] !== SEO_ORIGIN + path
  )
    add(
      "open-graph",
      "medium",
      "Open Graph incomplet",
      "Titlul, imaginea ori URL-ul de partajare nu corespunde.",
      "Previzualizare comercială incorectă.",
      "Verifică metadatele paginii.",
    );
  if (!links.length)
    add(
      "links",
      "high",
      "Lipsesc legăturile HTML interne",
      "Nu au fost găsite ancore native către magazin.",
      "Descoperire și navigare limitate.",
      "Verifică navigarea SSR.",
    );
  const { nodes, invalid } = readStructuredData(body);
  if (invalid)
    add(
      "json-ld",
      "high",
      "JSON-LD invalid",
      "Un bloc de date structurate nu poate fi interpretat.",
      "Eligibilitate redusă pentru rezultate îmbogățite.",
      "Verifică serializarea securizată JSON-LD.",
    );
  if (expected.product) {
    const p = expected.product;
    const product = nodes.find((n) => nodeType(n, "Product"));
    const preview =
      p.price === undefined
        ? nodes.find((n) => nodeType(n, "WebPage") && n["@id"] === SEO_ORIGIN + path)
        : undefined;
    const identity = product ?? preview;
    const offer = product?.offers as Record<string, unknown> | undefined;
    const available = p.availability === "available";
    if (
      !identity ||
      (preview ? identity.identifier : identity.sku) !== p.sku ||
      identity.url !== SEO_ORIGIN + path ||
      !(identity.name && identity.description && identity.image) ||
      (!preview &&
        (identity.gtin !== undefined || p.gtin !== undefined) &&
        (typeof identity.gtin !== "string" ||
          !isValidGtin(identity.gtin) ||
          identity.gtin !== p.gtin)) ||
      (p.price === undefined && product !== undefined)
    )
      add(
        "product-schema",
        "high",
        "Date Product incomplete sau inconsistente",
        "Identitatea ori informațiile produsului diferă de catalog.",
        "Eligibilitate Product Snippets redusă.",
        "Verifică datele și identificatorii autoritativi.",
      );
    if (
      p.price !== undefined
        ? !offer ||
          Number(offer.price) !== p.price ||
          offer.priceCurrency !== (p.currency ?? "RON") ||
          offer.availability !==
            (available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock") ||
          !body.includes(
            available ? 'class="product-detail-price"' : "product-detail-price--unavailable",
          )
        : offer !== undefined
    )
      add(
        "offer",
        "high",
        "Ofertă comercială inconsistentă",
        "Prețul, moneda ori disponibilitatea datelor structurate diferă de starea catalogului sau de prețul vizibil.",
        "Neconcordanță comercială în căutare.",
        "Sincronizează oferta cu informațiile afișate și starea stocului.",
      );
  }
  return { observation, issues };
}
