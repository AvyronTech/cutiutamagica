const origin = process.env.SEO_AUDIT_ORIGIN || "https://cutiutamagica.eu";
const previewOrigin = process.env.SEO_AUDIT_PREVIEW;
if (previewOrigin && !["127.0.0.1", "localhost"].includes(new URL(previewOrigin).hostname))
  throw new Error("Preview audit requires loopback");
const site = new URL(origin);
const problems = [];
const optionalReviewNotices = [];
const sitemapPaths = ["/sitemap-core.xml", "/sitemap-products.xml", "/sitemap-guides.xml"];

// Keep the audit from sending the whole catalog to the Free Worker at once.
async function mapLimited(values, run) {
  const results = new Array(values.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(3, values.length) }, async () => {
      while (next < values.length) {
        const index = next++;
        results[index] = await run(values[index]);
      }
    }),
  );
  return results;
}

function structuredData(html, url) {
  const nodes = [];
  for (const [, attributes, content] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (attribute(attributes, "type") !== "application/ld+json") continue;
    try {
      const parsed = JSON.parse(content);
      for (const node of Array.isArray(parsed) ? parsed : [parsed]) {
        nodes.push(node);
        if (Array.isArray(node?.["@graph"])) nodes.push(...node["@graph"]);
      }
    } catch {
      problems.push(`${url}: JSON-LD invalid.`);
    }
  }
  return nodes;
}

async function request(url, options = {}, binary = false) {
  const canonicalRequest = new URL(url, site);
  const target =
    previewOrigin && canonicalRequest.origin === site.origin
      ? new URL(canonicalRequest.pathname + canonicalRequest.search, previewOrigin)
      : canonicalRequest;
  const response = await fetch(target, {
    redirect: "follow",
    signal: AbortSignal.timeout(20_000),
    headers: { "User-Agent": "CutiutaMagica-SEO-Audit/1.0" },
    ...options,
  });
  const body =
    options.method === "HEAD"
      ? ""
      : binary && response.status < 500
        ? Buffer.from(await response.arrayBuffer())
        : await response.text();
  if (response.status >= 500) {
    const cloudflareCode = body.match(/error code:\s*(\d{4,5})/i)?.[1];
    const ray = response.headers.get("cf-ray");
    const details = [cloudflareCode && `cod Cloudflare ${cloudflareCode}`, ray && `Ray ${ray}`]
      .filter(Boolean)
      .join(", ");
    throw new Error(
      `Audit incomplet pentru ${url}: HTTP ${response.status}${details ? ` (${details})` : ""}.`,
    );
  }
  return { response, body };
}

function locs(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) =>
    match[1].replaceAll("&amp;", "&"),
  );
}

function attribute(tag, name) {
  return tag.match(new RegExp(`\\b${name}=["']([^"']*)["']`, "i"))?.[1] || "";
}

function meta(html, field, name) {
  return [...html.matchAll(/<meta\b[^>]*>/gi)]
    .map(([tag]) => tag)
    .find((tag) => attribute(tag, field).toLowerCase() === name.toLowerCase());
}

function link(html, rel) {
  return [...html.matchAll(/<link\b[^>]*>/gi)]
    .map(([tag]) => tag)
    .find((tag) => attribute(tag, "rel").toLowerCase() === rel);
}

// Read the actual dimensions returned to sharing platforms from the JPEG SOF marker.
function jpegDimensions(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 4 || bytes.readUInt16BE(0) !== 0xffd8) return null;
  let offset = 2;
  while (offset + 3 < bytes.length && bytes[offset] === 0xff) {
    while (offset < bytes.length && bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xd9 || marker === 0xda || offset + 2 > bytes.length) break;
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) break;
    if (
      [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(
        marker,
      ) &&
      length >= 7
    ) {
      return { width: bytes.readUInt16BE(offset + 5), height: bytes.readUInt16BE(offset + 3) };
    }
    offset += length;
  }
  return null;
}

async function main() {
  const resources = new Map();
  for (const path of [
    "/robots.txt",
    "/sitemap-index.xml",
    "/sitemap.xml",
    ...sitemapPaths,
    "/sitemap.txt",
    "/llms.txt",
    "/google-products.xml",
  ]) {
    const { response, body } = await request(new URL(path, site));
    resources.set(path, body);
    if (response.status !== 200) problems.push(`${path}: HTTP ${response.status}`);
  }

  const primary = resources.get("/sitemap-index.xml");
  if (primary.trim() !== resources.get("/sitemap.xml").trim())
    problems.push("Indexul activ și cel de compatibilitate diferă.");
  if (!primary.includes("<sitemapindex ") || !primary.trimEnd().endsWith("</sitemapindex>"))
    problems.push("Sitemapul principal nu este un index XML.");
  const primaryUrls = locs(primary);
  const xmlUrls = sitemapPaths.flatMap((path) => locs(resources.get(path)));
  const textUrls = resources.get("/sitemap.txt").trim().split(/\s+/).filter(Boolean);
  const uniqueUrls = [...new Set(xmlUrls)];
  if (uniqueUrls.length !== xmlUrls.length)
    problems.push("Sitemapurile XML conțin URL-uri duplicate.");
  if (
    new Set(textUrls).size !== textUrls.length ||
    uniqueUrls.length !== textUrls.length ||
    uniqueUrls.some((url) => !textUrls.includes(url))
  ) {
    problems.push("Lista text diferă de sitemapurile XML.");
  }

  if (
    primaryUrls.length !== sitemapPaths.length ||
    new Set(primaryUrls).size !== primaryUrls.length ||
    sitemapPaths.some((path) => !primaryUrls.includes(new URL(path, site).href))
  )
    problems.push("Indexul principal nu declară exact sitemapurile componente.");
  const llmsLinks = [
    ...resources.get("/llms.txt").matchAll(/^\s*- \[.*?\]\((https?:\/\/[^)]+)\)/gm),
  ].map(([, url]) => url);
  const llmsSet = new Set(llmsLinks);
  if (llmsSet.size !== llmsLinks.length) problems.push("llms.txt conține adrese duplicate.");
  for (const url of uniqueUrls) {
    if (!llmsSet.has(url)) problems.push(`llms.txt nu include ${url}.`);
  }
  const legacyReturn = await request(new URL("/retragere", site), { redirect: "manual" });
  if (
    legacyReturn.response.status !== 301 ||
    new URL(legacyReturn.response.headers.get("location") || "/", site).pathname +
      new URL(legacyReturn.response.headers.get("location") || "/", site).hash !==
      "/retur#formular-retur"
  )
    problems.push("/retragere: destinație incorectă.");
  const robots = resources.get("/robots.txt");
  for (const path of ["/sitemap-index.xml", ...sitemapPaths]) {
    if (!robots.includes(`Sitemap: ${new URL(path, site).href}`)) {
      problems.push(`robots.txt nu declară ${path}.`);
    }
  }

  const iconPaths = [
    "/favicon.ico",
    "/favicon.svg",
    "/favicon-16.png",
    "/favicon-32.png",
    "/apple-touch-icon.png",
    "/icon-192.png",
    "/icon-512.png",
    "/icon-512-maskable.png",
  ];
  await mapLimited(iconPaths, async (path) => {
    const { response } = await request(new URL(path, site), { method: "HEAD" });
    if (response.status !== 200 || !response.headers.get("content-type")?.startsWith("image/"))
      problems.push(`${path}: icon indisponibil sau tip invalid.`);
  });
  const manifest = await request(new URL("/manifest.webmanifest", site));
  if (
    ![401, 403].includes(manifest.response.status) ||
    !manifest.response.headers.get("cache-control")?.includes("no-store")
  )
    problems.push("Manifestul administrativ trebuie protejat, fără cache public.");
  const titles = new Map();
  const descriptions = new Map();
  const previews = new Map();
  const productUrls = uniqueUrls.filter((url) =>
    new URL(url).pathname.startsWith("/produs-cutiuta-muzicala-"),
  );
  const pages = await mapLimited(uniqueUrls, async (url) => {
    const { response, body } = await request(url);
    const pathname = new URL(url).pathname;
    // Empty alt is valid for decorative/redundant imagery; an omitted attribute is not.
    const imageTags = [...body.matchAll(/<img\b[^>]*>/gi)];
    if (imageTags.some(([tag]) => !/\salt\s*=/i.test(tag)))
      problems.push(`${url}: cel puțin o imagine nu are atribut alt.`);
    const [, footerTag = "", footer = ""] =
      body.match(/(<footer\b[^>]*class="[^"]*magic-footer[^"]*"[^>]*>)([\s\S]*?)<\/footer>/i) ?? [];
    const englishFooter = pathname === "/en" || pathname.startsWith("/en/");
    const isJournal =
      /^\/(?:jurnal|en\/journal)(?:\/|$)/.test(pathname) ||
      pathname === "/articole/o-melodie-pentru-o-pauza-fara-ecrane";
    if (!footer || attribute(footerTag, "data-footer-context"))
      problems.push(`${url}: pagina publică trebuie să folosească subsolul complet.`);
    if (
      isJournal &&
      (!footer.includes("magic-footer-language") || footer.includes("magic-footer-currency"))
    )
      problems.push(`${url}: subsolul Jurnalului trebuie să ofere selectorul de limbă.`);
    const required = englishFooter
      ? ["/en/music-boxes", "/en/delivery", "/en/returns"]
      : ["/produse", "/livrare", "/retur"];
    if (isJournal)
      required.push(
        ...(englishFooter
          ? ["/en/melodies", "/en/collection-archive"]
          : ["/melodii", "/arhiva-colectiilor"]),
      );
    if (
      !/>Magic Digital Experiences<\/a>\s*<button\b[^>]*magic-footer-cookie-settings/.test(footer)
    )
      problems.push(`${url}: setările cookie trebuie să urmeze după Magic Digital Experiences.`);
    for (const path of required)
      if (!footer.includes('href="' + path + '"'))
        problems.push(url + ": lipsește din subsol " + path);
    const canonical = attribute(link(body, "canonical") || "", "href");
    const title = body.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() || "";
    const description = attribute(meta(body, "name", "description") || "", "content");
    const robotsMeta = attribute(meta(body, "name", "robots") || "", "content");
    const image = attribute(meta(body, "property", "og:image") || "", "content");
    const english = /^\/en(?:\/|$)/.test(pathname);
    const productPath = pathname.replace(/^\/en\/music-box\//, "/produs-cutiuta-muzicala-");
    const product = productUrls.includes(new URL(productPath, site).href);
    const nodes = structuredData(body, url);
    const productData = nodes.find((node) => node?.["@type"] === "Product");
    if (response.status !== 200 || new URL(response.url).pathname !== new URL(url).pathname)
      problems.push(`${url}: HTTP ${response.status}, final ${response.url}`);
    if (canonical !== url) problems.push(`${url}: canonical diferit sau absent.`);
    if (!title || !description || !/<h1\b/i.test(body))
      problems.push(`${url}: title, description sau H1 absent.`);
    if ((body.match(/<h1\b/gi) || []).length !== 1)
      problems.push(`${url}: pagina trebuie să aibă un singur H1.`);
    if (!response.headers.get("content-type")?.includes("text/html"))
      problems.push(`${url}: tipul răspunsului nu este HTML.`);
    const expectedLanguage = english ? "en" : "ro";
    if (
      attribute(body.match(/<html\b[^>]*>/i)?.[0] || "", "lang")
        .toLowerCase()
        .split("-")[0] !== expectedLanguage
    )
      problems.push(`${url}: limba declarată trebuie să fie ${expectedLanguage}.`);
    if (
      !robotsMeta.includes("index") ||
      robotsMeta.includes("noindex") ||
      (!previewOrigin && response.headers.get("x-robots-tag")?.includes("noindex"))
    ) {
      problems.push(`${url}: noindex sau robots meta absent.`);
    }
    if (!image) problems.push(`${url}: imagine socială absentă.`);
    for (const [field, name] of [
      ["property", "og:title"],
      ["property", "og:description"],
      ["property", "og:url"],
      ["property", "og:type"],
      ["property", "og:image:alt"],
      ["property", "og:image"],
      ["property", "og:image:secure_url"],
      ["property", "og:image:type"],
      ["property", "og:image:width"],
      ["property", "og:image:height"],
      ["name", "twitter:card"],
      ["name", "twitter:title"],
      ["name", "twitter:description"],
      ["name", "twitter:image"],
      ["name", "twitter:image:alt"],
    ]) {
      const tags = [...body.matchAll(/<meta\b[^>]*>/gi)]
        .map(([tag]) => tag)
        .filter((tag) => attribute(tag, field).toLowerCase() === name);
      if (tags.length !== 1 || !attribute(tags[0] || "", "content"))
        problems.push(`${url}: ${name} absent sau duplicat.`);
    }
    if (attribute(meta(body, "property", "og:url") || "", "content") !== canonical)
      problems.push(`${url}: og:url diferit de canonical.`);
    if (
      attribute(meta(body, "name", "twitter:image") || "", "content") !== image ||
      attribute(meta(body, "property", "og:image:secure_url") || "", "content") !== image
    )
      problems.push(`${url}: adresele imaginilor de distribuire diferă.`);
    if (attribute(meta(body, "property", "og:description") || "", "content") !== description)
      problems.push(`${url}: descrierea Open Graph diferă de meta description.`);
    for (const [img] of body.matchAll(/<img\b[^>]*>/gi)) {
      if (!/\s+alt\s*=/i.test(img)) problems.push(`${url}: imagine fără atribut alt.`);
    }
    if (pathname.startsWith("/articole/") || /^\/(?:jurnal|en\/journal)\/.+/.test(pathname)) {
      const article = nodes.find((node) => ["Article", "BlogPosting"].includes(node?.["@type"]));
      const imageWidth = Number(
        attribute(meta(body, "property", "og:image:width") || "", "content"),
      );
      if (
        article?.mainEntityOfPage?.["@id"] !== url ||
        !article.headline ||
        !article.author?.name ||
        !article.publisher?.name ||
        !article.datePublished ||
        !Array.isArray(article.image) ||
        !article.image.includes(image) ||
        !robotsMeta.includes("max-image-preview:large") ||
        imageWidth < 1200
      )
        problems.push(
          `${url}: metadatele editoriale sau imaginea mare pentru Discover sunt incomplete.`,
        );
    }
    const inStockPrice = /class="product-detail-price"/.test(body);
    const priceVisible = inStockPrice || body.includes("product-detail-price--unavailable");
    const previewData = nodes.find(
      (node) => node?.["@type"] === "WebPage" && node["@id"] === url && node.identifier,
    );
    if (product && !productData && !(previewData && !priceVisible))
      problems.push(`${url}: date structurate pentru produs sau avanpremieră absente.`);
    if (productData && !productData.offers && !productData.aggregateRating && !productData.review)
      problems.push(
        `${url}: Product fără ofertă sau evaluări; avanpremiera trebuie descrisă informativ.`,
      );
    if (
      product &&
      priceVisible &&
      (!productData?.offers ||
        productData.offers.availability !==
          (inStockPrice ? "https://schema.org/InStock" : "https://schema.org/OutOfStock") ||
        !(Number(productData.offers.price) > 0) ||
        productData.offers.priceCurrency !== "RON")
    )
      problems.push(`${url}: oferta produsului disponibil este incompletă.`);
    if (
      productData?.offers &&
      (productData.offers.url !== url ||
        (!priceVisible &&
          (productData.offers.price !== undefined ||
            productData.offers.availability !== "https://schema.org/OutOfStock")))
    )
      problems.push(`${url}: oferta diferă de prețul sau disponibilitatea afișate.`);
    if (productData?.offers) {
      const policy = nodes.find(
        (node) =>
          (node?.["@type"] === "OnlineStore" ||
            (Array.isArray(node?.["@type"]) && node["@type"].includes("OnlineStore"))) &&
          node.hasMerchantReturnPolicy,
      )?.hasMerchantReturnPolicy;
      if (!policy || productData.offers.hasMerchantReturnPolicy?.["@id"] !== policy["@id"])
        problems.push(`${url}: referința politicii de retur nu corespunde entității globale.`);
      if (
        english &&
        /cutiuț[ăe]|lemnul|melodia|pentru|păstrat/i.test(productData.description || "")
      )
        problems.push(`${url}: descrierea Product EN conține fragmente netraduse.`);
      if (!productData.description?.trim() || !productData.sku)
        problems.push(`${url}: descriere sau SKU Product absent.`);
      if (Array.isArray(productData.review) && productData.review.length === 0)
        problems.push(`${url}: review este un tablou gol; câmpul opțional trebuie omis.`);
      const productPage = productData.mainEntityOfPage;
      if (
        productPage?.["@type"] !== "WebPage" ||
        productPage["@id"] !== url ||
        productPage.inLanguage !== (english ? "en-GB" : "ro-RO")
      )
        problems.push(`${url}: pagina principală a produsului sau limba ei nu corespunde adresei.`);
      if ("inLanguage" in productData)
        problems.push(`${url}: inLanguage trebuie declarat pe WebPage, în afara Product.`);
      if (!productData.aggregateRating)
        optionalReviewNotices.push({
          url,
          reason:
            "Fără evaluare agregată publicată; nu se inventează recenzii pentru eliminarea avertismentului opțional.",
        });
      else if (!(
        Number(productData.aggregateRating.ratingValue) >= 1 &&
        Number(productData.aggregateRating.ratingValue) <= 5 &&
        Number(productData.aggregateRating.reviewCount) > 0
      ))
        problems.push(`${url}: evaluare agregată invalidă.`);
    }
    if (title) titles.set(title, (titles.get(title) || 0) + 1);
    if (description) descriptions.set(description, (descriptions.get(description) || 0) + 1);
    const alternateTags = [...body.matchAll(/<link\b[^>]*>/gi)]
      .map(([tag]) => tag)
      .filter((tag) => attribute(tag, "rel") === "alternate" && attribute(tag, "hreflang"));
    const alternates = Object.fromEntries(
      alternateTags.map((tag) => [attribute(tag, "hreflang"), attribute(tag, "href")]),
    );
    if (alternateTags.length !== Object.keys(alternates).length)
      problems.push(`${url}: hreflang duplicat.`);
    const previewOwner = alternates.ro || url;
    if (image && previews.has(image) && previews.get(image) !== previewOwner)
      problems.push(`Imagine de distribuire comună: ${url} și ${previews.get(image)}`);
    if (image) previews.set(image, previewOwner);
    const h1 = body
      .match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
      ?.replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return {
      url,
      canonical,
      status: response.status,
      title,
      description,
      h1,
      language: expectedLanguage,
      body,
      productData,
      socialImage: image,
      socialImageWidth: Number(
        attribute(meta(body, "property", "og:image:width") || "", "content"),
      ),
      socialImageHeight: Number(
        attribute(meta(body, "property", "og:image:height") || "", "content"),
      ),
      socialImageType: attribute(meta(body, "property", "og:image:type") || "", "content"),
      alternates,
      schema: [...new Set(nodes.map((node) => node?.["@type"]).filter(Boolean))],
    };
  });
  if ([...titles.values()].some((count) => count > 1)) problems.push("Titluri SEO duplicate.");
  if ([...descriptions.values()].some((count) => count > 1))
    problems.push("Descrieri SEO duplicate.");

  const pagesByUrl = new Map(pages.map((page) => [page.url, page]));
  const contextualLinks = [
    [
      "/produs-cutiuta-muzicala-pisicuta-si-luna",
      "/jurnal/pisicuta-si-luna-ilustratia-de-pe-capac",
    ],
    ["/en/music-box/pisicuta-si-luna", "/en/journal/kitten-and-moon-the-picture-under-the-lid"],
    [
      "/produs-cutiuta-muzicala-you-are-sunshine",
      "/jurnal/you-are-my-sunshine-un-dar-pentru-omul-tau",
    ],
    ["/en/music-box/you-are-sunshine", "/en/journal/you-are-my-sunshine-a-gift-for-your-person"],
    ["/personalizeaza", "/jurnal/ce-poti-alege-in-atelierul-de-personalizare"],
    [
      "/en/personalised-music-box",
      "/en/journal/what-you-can-choose-in-the-personalisation-workshop",
    ],
    ["/livrare", "/jurnal/cum-alegi-un-easybox-si-unde-vezi-termenul"],
    ["/en/delivery", "/en/journal/how-to-choose-an-easybox-and-where-to-see-the-delivery-estimate"],
    ["/despre-cutiuta", "/jurnal/cat-de-mica-e-de-fapt-o-cutiuta-muzicala"],
    ["/en/how-a-music-box-works", "/en/journal/how-small-is-a-music-box-really"],
    ["/livrare", "/cadouri-din-strainatate"],
    ["/en/delivery", "/en/send-a-gift-to-romania"],
    ["/ghid-cadouri-personalizate", "/produs-cutiuta-muzicala-falling-in-love"],
    ["/en/gift-guides", "/en/music-box/falling-in-love"],
  ];
  for (const [source, target] of contextualLinks) {
    // A withdrawn product must not trigger an instruction to re-add a storefront link.
    if (!uniqueUrls.includes(new URL(target, site).href)) continue;
    const page = pagesByUrl.get(new URL(source, site).href);
    const links = [...(page?.body || "").matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)].map(
      ([, href]) => new URL(href, site).pathname,
    );
    if (!links.includes(target))
      problems.push(`${source}: lipsește legătura contextuală SSR către ${target}.`);
  }
  const deliveryPage = pagesByUrl.get(`${origin}/livrare`);
  const deliveryServices = deliveryPage
    ? structuredData(deliveryPage.body, deliveryPage.url).flatMap(
        (node) => node?.hasShippingService || [],
      )
    : [];
  for (const { url, productData } of pages) {
    if (!productData?.offers || !deliveryServices.length) continue;
    const details = productData.offers.shippingDetails;
    const entries = Array.isArray(details) ? details : details ? [details] : [];
    if (!entries.length)
      problems.push(`${url}: oferta nu trimite la politica de transport configurată.`);
    for (const entry of entries) {
      const id = entry.hasShippingService?.["@id"];
      if (id && !deliveryServices.some((service) => service["@id"] === id))
        problems.push(`${url}: serviciu de transport nerezolvat: ${id}.`);
    }
  }
  for (const { url, language, alternates } of pages) {
    if (!Object.keys(alternates).length && language === "ro") continue;
    const { ro, en, "x-default": fallback } = alternates;
    const roPage = pagesByUrl.get(ro);
    const enPage = pagesByUrl.get(en);
    if (
      Object.keys(alternates).length !== 3 ||
      !roPage ||
      !enPage ||
      roPage.language !== "ro" ||
      enPage.language !== "en" ||
      fallback !== ro ||
      alternates[language] !== url ||
      [roPage, enPage].some((page) =>
        Object.entries(alternates).some(([lang, href]) => page.alternates[lang] !== href),
      )
    )
      problems.push(`${url}: hreflang incomplet, fără reciprocare sau cu adresă necanonică.`);
  }

  const images = [
    ...new Set([
      ...pages.map((p) => p.socialImage).filter(Boolean),
      ...sitemapPaths.flatMap((path) =>
        [...resources.get(path).matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map((match) =>
          match[1].replaceAll("&amp;", "&"),
        ),
      ),
    ]),
  ];
  await mapLimited(images, async (url) => {
    const socialPages = pages.filter((page) => page.socialImage === url);
    const { response, body } = await request(
      url,
      socialPages.length ? {} : { method: "HEAD" },
      socialPages.length > 0,
    );
    if (response.status !== 200 || !response.headers.get("content-type")?.startsWith("image/")) {
      problems.push(`${url}: imagine indisponibilă sau tip invalid (${response.status}).`);
    }
    if (socialPages.length) {
      const dimensions = jpegDimensions(body);
      for (const page of socialPages) {
        if (
          !dimensions ||
          dimensions.width < 1200 ||
          dimensions.height < 630 ||
          dimensions.width !== page.socialImageWidth ||
          dimensions.height !== page.socialImageHeight ||
          page.socialImageType !== "image/jpeg" ||
          !response.headers.get("content-type")?.startsWith("image/jpeg")
        )
          problems.push(
            `${page.url}: fișierul de distribuire nu corespunde formatului și dimensiunilor declarate.`,
          );
      }
    }
  });

  const feed = resources.get("/google-products.xml");
  const feedLinks = [...feed.matchAll(/<g:link>([^<]+)<\/g:link>/g)].map((match) => match[1]);
  if (!feedLinks.length || feedLinks.some((url) => !productUrls.includes(url))) {
    problems.push("Feedul Merchant este gol sau conține produse în afara sitemapului.");
  }
  if (new Set(feedLinks).size !== feedLinks.length)
    problems.push("Feedul Merchant conține URL-uri duplicate.");
  for (const page of pages.filter(
    (p) =>
      p.productData?.offers &&
      Number(p.productData.offers.price) > 0 &&
      !new URL(p.url).pathname.startsWith("/en/"),
  )) {
    if (!feedLinks.includes(page.url))
      problems.push(`${page.url}: produs disponibil absent din feedul Merchant.`);
  }
  for (const [, item] of feed.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const url = item.match(/<g:link>([^<]+)<\/g:link>/)?.[1];
    const offer = pages.find((page) => page.url === url)?.productData?.offers;
    const price = item.match(/<g:price>([\d.]+) ([A-Z]{3})<\/g:price>/);
    const salePrice = item.match(/<g:sale_price>([\d.]+) ([A-Z]{3})<\/g:sale_price>/);
    const effective = salePrice || price;
    if (
      !offer ||
      !effective ||
      Number(effective[1]) !== Number(offer.price) ||
      effective[2] !== offer.priceCurrency ||
      item.match(/<g:availability>([^<]+)<\/g:availability>/)?.[1] !==
        (offer.availability === "https://schema.org/InStock" ? "in_stock" : "out_of_stock") ||
      !["https://schema.org/InStock", "https://schema.org/OutOfStock"].includes(offer.availability)
    )
      problems.push(`${url}: prețul Merchant diferă de oferta paginii.`);
  }
  if (!resources.get("/llms.txt").includes("/sitemap.txt")) {
    problems.push("llms.txt nu indică lista canonică text.");
  }

  const linked = new Set();
  for (const page of pages) {
    for (const match of page.body.matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)) {
      try {
        const url = new URL(match[1], page.url);
        if (url.origin === site.origin) linked.add(url.origin + url.pathname);
      } catch {
        /* Ignore malformed external links here. */
      }
    }
  }
  const orphanPages = uniqueUrls.filter((url) => url !== site.origin + "/" && !linked.has(url));
  if (orphanPages.length)
    problems.push(`Pagini din sitemap fără legături interne: ${orphanPages.join(", ")}`);

  const additionalLinks = [...linked].filter((url) => !uniqueUrls.includes(url));
  await mapLimited(additionalLinks, async (url) => {
    const { response } = await request(url);
    if (response.status !== 200) problems.push(`${url}: legătură internă HTTP ${response.status}.`);
  });
  const excludedPaths = [
    "/cont",
    "/cont?mod=creare",
    "/produse?q=%7Bsearch_term_string%7D",
    "/comanda",
    "/personalizeaza?model=kitten",
    "/cos",
    "/en/cart",
    "/auth",
    "/termeni-de-utilizare",
    "/politica-de-confidentialitate",
  ];
  await mapLimited(excludedPaths, async (path) => {
    const { response, body } = await request(new URL(path, site));
    const robots = `${response.headers.get("x-robots-tag") || ""},${attribute(meta(body, "name", "robots") || "", "content")}`;
    if (
      response.status !== 200 ||
      !robots.includes("noindex") ||
      uniqueUrls.includes(new URL(path, site).href)
    )
      problems.push(
        `${path}: pagina exclusă nu are răspunsul/noindex așteptat sau apare în sitemap.`,
      );
  });
  const missingPaths = [
    "/jurnal/inexistent-20261221",
    "/en/journal/inexistent-20261221",
    "/audit-pagina-inexistenta-20261107",
    "/produs-cutiuta-muzicala-inexistent-20261107",
    "/cadouri/inexistent-20261107",
    "/articole/inexistent-20261217",
    // The superseded chapter 04 product pages have no equivalent commercial offer.
    "/produs-cutiuta-muzicala-one-ring",
    "/en/music-box/one-ring",
    "/produs-cutiuta-muzicala-piratii-din-caraibe",
    "/en/music-box/piratii-din-caraibe",
    "/produse/archive/lotr-rings.webp",
    "/produse/archive/pirates.webp",
    "/partajare/produs-cutiuta-muzicala-one-ring.jpg",
    "/partajare/produs-cutiuta-muzicala-piratii-din-caraibe.jpg",
    "/media/media_lotr_rings_hero",
    "/media/media_pirates_hero",
    // Historical malformed route templates reported by Search Console.
    "/produs-cutiuta-muzicala-",
    "/produs-cutiuta-muzicala-%7B$slug%7D",
    "/cadouri/$ocazie",
    "/&",
    "/$",
    "/%24",
  ];
  await mapLimited(missingPaths, async (path) => {
    const { response } = await request(new URL(path, site));
    if (response.status !== 404) problems.push(`${path}: HTTP ${response.status} în loc de 404.`);
  });

  for (const path of ["/en/music-box", "/en/music-box/?utm_source=seo-check"]) {
    const source = new URL(path, site);
    const target = new URL("/en/music-boxes" + source.search, site);
    const { response } = await request(source, { redirect: "manual" });
    if (
      response.status !== 301 ||
      new URL(response.headers.get("location") || "/", site).pathname +
        new URL(response.headers.get("location") || "/", site).search !==
        target.pathname + target.search
    )
      problems.push(`${path}: redirecționare permanentă către catalogul EN absentă.`);
    if (uniqueUrls.includes(source.href)) problems.push(`${path}: alias inclus în sitemap.`);
  }
  const englishGuide = pagesByUrl.get(new URL("/en/gift-guides", site).href);
  if (englishGuide) {
    for (const [, attributes, content] of englishGuide.body.matchAll(
      /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    )) {
      if (
        !attribute(attributes, "src") &&
        content.includes("cutiuta:language-visited") &&
        (content.includes('"/en/music-box/"') || content.includes('"/produs-cutiuta-muzicala-"'))
      )
        problems.push("/en/gift-guides: scriptul de limbă conține URL-uri de produs incomplete.");
    }
  }
  for (const path of ["/", "/en"]) {
    const url = new URL(path, site).href;
    const homepage = pagesByUrl.get(url);
    if (!homepage) continue;
    const nodes = structuredData(homepage.body, url);
    const webPage = nodes.find((node) => node?.["@type"] === "WebPage");
    const featured = nodes.find((node) => node?.["@type"] === "ItemList");
    if (
      webPage?.["@id"] !== url + "#webpage" ||
      webPage.url !== url ||
      webPage.inLanguage !== (path === "/en" ? "en-GB" : "ro-RO") ||
      featured?.["@id"] !== url + "#featured-products" ||
      webPage.mainEntity?.["@id"] !== featured["@id"]
    )
      problems.push(`${path}: identitatea și limba paginii principale sunt inconsistente.`);
  }

  console.log(
    JSON.stringify(
      {
        origin: site.origin,
        ...(previewOrigin ? { previewOrigin, indexHeader: "local noindex expected" } : {}),
        sitemapUrls: uniqueUrls.length,
        products: productUrls.length,
        merchantProducts: feedLinks.length,
        images: images.length,
        icons: iconPaths.length,
        socialMetadataPages: pages.length,
        orphanPages: orphanPages.length,
        additionalInternalLinks: additionalLinks.length,
        excludedPages: excludedPaths.length,
        missingPages: missingPaths.length,
        optionalReviewNotices,
        ...(process.env.SEO_AUDIT_INVENTORY === "1"
          ? {
              pages: pages.map(({ body, productData, ...record }) => record),
            }
          : {}),
        problems,
      },
      null,
      2,
    ),
  );
  if (problems.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
