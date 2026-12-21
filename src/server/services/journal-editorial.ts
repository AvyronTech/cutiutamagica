import { journalArticles } from "@/features/journal/content";
import type { JournalArticle, JournalBlock } from "@/features/journal/types";
import { journalCtaProblem } from "@/features/journal/cta";
import type { JournalDraft } from "@/features/journal/editorial-contracts";
import { imageDimensions } from "@/lib/workshop-image";
import { listPublicCatalog } from "../db/catalog.repository";

export type EditorialRow = {
  id: string;
  article_json: string;
  status: "draft" | "published";
  revision: number;
  updated_at: string;
  published_at: string | null;
};
export async function publishedJournal(db: D1Database): Promise<JournalArticle[]> {
  const rows = await db
    .prepare(
      "SELECT article_json FROM journal_editorial_articles WHERE status='published' ORDER BY published_at DESC",
    )
    .all<{ article_json: string }>();
  return rows.results.map((row) => JSON.parse(row.article_json) as JournalArticle);
}
export async function loadJournal(db: D1Database): Promise<JournalArticle[]> {
  return [...journalArticles, ...(await publishedJournal(db))];
}
export async function listJournalDrafts(db: D1Database) {
  return (
    await db
      .prepare(
        "SELECT id,article_json,status,revision,updated_at,published_at FROM journal_editorial_articles ORDER BY updated_at DESC LIMIT 100",
      )
      .all<EditorialRow>()
  ).results.map(({ article_json, ...row }) => ({
    ...row,
    article: JSON.parse(article_json) as JournalArticle,
  }));
}
const mediaPattern = /^\/jurnal\/media\/([a-f0-9-]{36})\.jpg$/;
export function journalBody(body: string): JournalBlock[] {
  return body
    .trim()
    .split(/\n\s*\n/)
    .flatMap((paragraph, index) => {
      const lines = paragraph.trim().split("\n");
      const heading = lines[0].startsWith("## ") ? lines.shift()!.slice(3).trim() : null;
      const blocks: JournalBlock[] = heading
        ? [{ type: "h2", id: `section-${index + 1}`, text: heading }]
        : [];
      if (lines.length) blocks.push({ type: "p", text: lines.join("\n").trim() });
      return blocks;
    });
}
async function saveImage(env: Env, articleId: string, file: File, isShare: boolean) {
  if (file.type !== "image/jpeg" || file.size < 100 || file.size > 10_000_000)
    throw new Error("Încarcă o fotografie JPEG de maximum 10 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const dimensions = imageDimensions(bytes, "image/jpeg");
  if (isShare ? dimensions.width !== 1200 || dimensions.height !== 630 : dimensions.width < 1200)
    throw new Error(
      isShare
        ? "Imaginea pentru distribuire trebuie să aibă 1200 × 630 px."
        : "Coperta trebuie să aibă lățime de cel puțin 1200 px.",
    );
  const id = crypto.randomUUID();
  const key = `journal/${articleId}/${id}.jpg`;
  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: "image/jpeg" } });
  return { id, key, src: `/jurnal/media/${id}.jpg`, ...dimensions };
}
export async function saveJournalArticle(
  env: Env,
  draft: JournalDraft,
  actor: string,
  cover?: File,
  share?: File,
) {
  const db = env.DB;
  const previous = draft.id
    ? await db
        .prepare("SELECT * FROM journal_editorial_articles WHERE id=?")
        .bind(draft.id)
        .first<EditorialRow>()
    : null;
  if (draft.id && (!previous || previous.revision !== draft.revision))
    throw new Error("Articolul a fost modificat. Reîncarcă versiunea curentă.");
  const original = previous ? (JSON.parse(previous.article_json) as JournalArticle) : null;
  // Public URL stability and retention of original publication date.
  for (const lang of ["ro", "en"] as const) {
    if (journalArticles.some((a) => a.copy[lang].slug === draft.copy[lang].slug))
      throw new Error("Adresa articolului există deja.");
    if (previous?.status === "published" && original?.copy[lang].slug !== draft.copy[lang].slug)
      throw new Error("Adresa unui articol publicat nu poate fi schimbată aici.");
  }
  if (draft.publish) {
    const products = draft.cta.kind === "product" ? await listPublicCatalog(db) : [];
    const problem = journalCtaProblem(draft.cta, products);
    if (problem) throw new Error(problem);
  }
  if (previous?.status === "published" && !draft.publish)
    throw new Error("Pentru un articol publicat, salvează actualizarea ca publicată.");
  if (!original && (!cover || !share))
    throw new Error("Adaugă coperta și imaginea pentru partajare.");
  const articleId = previous?.id ?? crypto.randomUUID();
  const now = new Date().toISOString();
  const uploaded: Awaited<ReturnType<typeof saveImage>>[] = [];
  try {
    const hero = cover ? await saveImage(env, articleId, cover, false) : original!.hero;
    if (cover) uploaded.push(hero as Awaited<ReturnType<typeof saveImage>>);
    const shareMedia = share ? await saveImage(env, articleId, share, true) : null;
    if (shareMedia) uploaded.push(shareMedia);
    const shareImage = shareMedia?.src ?? original!.shareImage;
    const article: JournalArticle = {
      id: articleId,
      theme: draft.theme,
      tone: draft.tone,
      published: previous?.published_at?.slice(0, 10) ?? now.slice(0, 10),
      modified: now.slice(0, 10),
      order: 0,
      hero: { src: hero.src, width: hero.width, height: hero.height },
      shareImage,
      toc: true,
      sources: draft.sources,
      cta: draft.cta,
      productId: draft.cta.kind === "product" ? draft.cta.productId : undefined,
      related: [],
      copy: {
        ro: { ...draft.copy.ro, body: journalBody(draft.copy.ro.body) },
        en: { ...draft.copy.en, body: journalBody(draft.copy.en.body) },
      },
    };
    const mediaIds = [article.hero.src, article.shareImage]
      .map((path) => mediaPattern.exec(path)?.[1])
      .filter((v): v is string => Boolean(v));
    const publish = draft.publish ? "published" : "draft";
    const publication = draft.publish ? (previous?.published_at ?? now) : null;
    const update = previous
      ? db
          .prepare(
            `UPDATE journal_editorial_articles SET slug_ro=?,slug_en=?,article_json=?,status=?,revision=revision+1,updated_by=?,updated_at=?,published_at=? WHERE id=? AND revision=?`,
          )
          .bind(
            article.copy.ro.slug,
            article.copy.en.slug,
            JSON.stringify(article),
            publish,
            actor,
            now,
            publication,
            articleId,
            previous.revision,
          )
      : db
          .prepare(
            `INSERT INTO journal_editorial_articles(id,slug_ro,slug_en,article_json,status,created_by,updated_by,created_at,updated_at,published_at) VALUES(?,?,?,?,?,?,?,?,?,?)`,
          )
          .bind(
            articleId,
            article.copy.ro.slug,
            article.copy.en.slug,
            JSON.stringify(article),
            publish,
            actor,
            actor,
            now,
            now,
            publication,
          );
    const articleJson = JSON.stringify(article);
    // All relational writes commit together. Media writes are conditional on this exact revision.
    const matches =
      "EXISTS(SELECT 1 FROM journal_editorial_articles WHERE id=? AND article_json=? AND updated_at=?)";
    const results = await db.batch([
      update,
      ...uploaded.map((media) =>
        db
          .prepare(
            `INSERT INTO journal_editorial_media(id,article_id,r2_key,width,height,published_at,created_at) SELECT ?,?,?,?,?,?,? WHERE ${matches}`,
          )
          .bind(
            media.id,
            articleId,
            media.key,
            media.width,
            media.height,
            publication,
            now,
            articleId,
            articleJson,
            now,
          ),
      ),
      ...(draft.publish
        ? mediaIds.map((id) =>
            db
              .prepare(
                `UPDATE journal_editorial_media SET published_at=COALESCE(published_at,?) WHERE id=? AND article_id=? AND ${matches}`,
              )
              .bind(now, id, articleId, articleId, articleJson, now),
          )
        : []),
      db
        .prepare(
          `INSERT INTO business_activity(id,actor_id,action,entity_id,created_at) SELECT ?,?,?,?,? WHERE ${matches}`,
        )
        .bind(
          crypto.randomUUID(),
          actor,
          draft.publish ? "journal.article_published" : "journal.draft_saved",
          articleId,
          now,
          articleId,
          articleJson,
          now,
        ),
    ]);
    if (!results[0].meta.changes) throw new Error("Versiunea articolului nu mai este actuală.");
    return { id: articleId, article, status: publish };
  } catch (error) {
    // Do not remove any asset referenced by a concurrently committed article.
    const committed = await db
      .prepare("SELECT article_json FROM journal_editorial_articles WHERE id=?")
      .bind(articleId)
      .first<{ article_json: string }>();
    for (const media of uploaded)
      if (!committed?.article_json.includes(media.id))
        await env.MEDIA.delete(media.key).catch(() => {});
    throw error;
  }
}
export async function serveJournalImage(
  env: Env,
  path: string,
  method: string,
): Promise<Response | null> {
  const match = mediaPattern.exec(path);
  if (!match) return null;
  if (!["GET", "HEAD"].includes(method)) return new Response(null, { status: 405 });
  const media = await env.DB.prepare(
    "SELECT r2_key FROM journal_editorial_media WHERE id=? AND published_at IS NOT NULL",
  )
    .bind(match[1])
    .first<{ r2_key: string }>();
  const object = media ? await env.MEDIA.get(media.r2_key) : null;
  if (!object) return new Response(null, { status: 404 });
  return new Response(method === "HEAD" ? null : object.body, {
    headers: {
      "content-type": "image/jpeg",
      "content-length": String(object.size),
      "cache-control": "public,max-age=31536000,immutable",
      "x-content-type-options": "nosniff",
    },
  });
}

/** Notify participating search engines only after an authorized publication commits. */
export async function notifyJournalPublication(env: Env, article: JournalArticle) {
  if (env.APP_ENV !== "production") return;
  const { digestHex, fetchWithTimeout } = await import("../integrations/provider-runtime");
  const key = await digestHex("SHA-256", JSON.stringify(article));
  const db = env.DB;
  const claimed = await db
    .prepare(
      `INSERT OR IGNORE INTO provider_operations(id,provider,operation_type,entity_type,entity_id,idempotency_key,environment,status,request_hash) VALUES(?,'indexnow','journal.publish','journal_article',?,?,'production','processing',?)`,
    )
    .bind(crypto.randomUUID(), article.id, `journal:${key}`, key)
    .run();
  if (!claimed.meta.changes) return;
  let status = 0;
  try {
    const proof = await env.ASSETS.fetch(
      new Request("https://cutiutamagica.eu/indexnow-ownership.txt"),
    );
    const ownership = (await proof.text()).trim();
    if (!proof.ok || !/^[a-zA-Z0-9-]{8,128}$/.test(ownership))
      throw new Error("IndexNow ownership missing");
    const urlList = [
      "/jurnal",
      "/en/journal",
      `/jurnal/${article.copy.ro.slug}`,
      `/en/journal/${article.copy.en.slug}`,
    ].map((path) => "https://cutiutamagica.eu" + path);
    const response = await fetchWithTimeout(
      "https://api.indexnow.org/indexnow",
      {
        method: "POST",
        redirect: "error",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          host: "cutiutamagica.eu",
          key: ownership,
          keyLocation: "https://cutiutamagica.eu/indexnow-ownership.txt",
          urlList,
        }),
      },
      12_000,
    );
    status = response.status;
    await response.body?.cancel();
  } catch {
    /* provider receipt below records the actual result */
  }
  await db
    .prepare(
      "UPDATE provider_operations SET status=?,response_code=?,completed_at=?,updated_at=? WHERE provider='indexnow' AND idempotency_key=?",
    )
    .bind(
      [200, 202].includes(status) ? "succeeded" : "failed",
      status || null,
      new Date().toISOString(),
      new Date().toISOString(),
      `journal:${key}`,
    )
    .run();
}
