import { journalArticles } from "@/features/journal/content";
import { JOURNAL_ARCHIVE_STORY_SLUG } from "@/features/journal/paths";
import { findEditorialArticle } from "@/data/editorial-articles";
import { authenticateAdminRequest } from "@/lib/admin-auth";
import { safeErrorMetadata } from "@/server/security/logging";
import { z } from "zod";
import {
  currentReviewer,
  requestIP,
  reviewFailure,
  reviewJson,
  reviewRate,
  sameOrigin,
} from "../review-accounts";
import { boundedJson } from "./bounded-json";

const articleTitles = new Map(
  journalArticles.map((article) => [article.id, article.copy.ro.title]),
);
const archiveStory = findEditorialArticle(JOURNAL_ARCHIVE_STORY_SLUG);
if (archiveStory) articleTitles.set(archiveStory.slug, archiveStory.title);
const commentInput = z
  .object({ id: z.string().uuid(), body: z.string().trim().min(1).max(1000) })
  .strict();
const commentStatus = z.enum(["pending", "published", "hidden"]);
const moderationInput = z.object({ status: z.enum(["published", "hidden"]) }).strict();

type CommentRow = { id: string; author: string; body: string; createdAt: string };
type ModerationRow = CommentRow & { articleId: string; title: string | null; status: string };

function displayAuthor(name: string) {
  return name.includes("@") ? "" : name;
}

async function publicComments(request: Request, env: Env, articleId: string, url: URL) {
  if (
    !articleTitles.has(articleId) &&
    !(await env.DB.prepare(
      "SELECT id FROM journal_editorial_articles WHERE id=?1 AND status='published'",
    )
      .bind(articleId)
      .first())
  )
    throw reviewFailure("Articolul nu a fost găsit.", 404);

  if (request.method === "GET") {
    const offset = z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .parse(url.searchParams.get("offset") ?? 0);
    const pageSize = 6;
    const { results } = await env.DB.prepare(
      `SELECT c.id, a.display_name AS author, c.body, c.created_at AS createdAt
       FROM journal_comments c JOIN review_accounts a ON a.id=c.review_account_id AND a.status='active'
       WHERE c.article_id=?1 AND c.status='published' ORDER BY c.created_at DESC,c.id DESC LIMIT ?2 OFFSET ?3`,
    )
      .bind(articleId, pageSize + 1, offset)
      .all<CommentRow>();
    return reviewJson({
      data: {
        comments: results
          .slice(0, pageSize)
          .map((comment) => ({ ...comment, author: displayAuthor(comment.author) })),
        more: results.length > pageSize && offset + pageSize <= 10000,
      },
    });
  }
  if (request.method !== "POST") throw reviewFailure("Metodă nepermisă.", 405);
  sameOrigin(request);
  const account = await currentReviewer(request, env);
  if (!account) throw reviewFailure("Conectează-te pentru a lăsa un comentariu.", 401);
  const input = commentInput.parse(await boundedJson(request, 5_000));
  await reviewRate(env, [`journal-comment:${account.id}`], 5);
  await reviewRate(env, [`journal-comment-ip:${requestIP(request)}`], 30);
  const inserted = await env.DB.prepare(
    `INSERT INTO journal_comments(id,article_id,review_account_id,body) VALUES(?1,?2,?3,?4)
     ON CONFLICT(id) DO NOTHING RETURNING id`,
  )
    .bind(input.id, articleId, account.id, input.body)
    .first<{ id: string }>();
  if (!inserted) {
    const retry = await env.DB.prepare(
      "SELECT id FROM journal_comments WHERE id=?1 AND article_id=?2 AND review_account_id=?3 AND body=?4",
    )
      .bind(input.id, articleId, account.id, input.body)
      .first();
    if (!retry) throw reviewFailure("Comentariul nu a putut fi trimis. Încearcă din nou.", 409);
  }
  return reviewJson({ data: { accepted: true } }, inserted ? 201 : 200);
}

async function moderateComments(request: Request, env: Env, url: URL, commentId?: string) {
  const admin = await authenticateAdminRequest(request, env, "marketing.write");
  if (request.method === "GET" && !commentId) {
    const status = commentStatus.parse(url.searchParams.get("status") ?? "pending");
    const { results } = await env.DB.prepare(
      `SELECT c.id,c.article_id AS articleId,c.status,c.body,c.created_at AS createdAt,
              a.display_name AS author,json_extract(j.article_json,'$.copy.ro.title') AS title
       FROM journal_comments c JOIN review_accounts a ON a.id=c.review_account_id AND a.status='active'
       LEFT JOIN journal_editorial_articles j ON j.id=c.article_id
       WHERE c.status=?1 ORDER BY c.created_at DESC,c.id DESC LIMIT 50`,
    )
      .bind(status)
      .all<ModerationRow>();
    return reviewJson({
      data: results.map((item) => ({
        ...item,
        title: item.title ?? articleTitles.get(item.articleId) ?? item.articleId,
      })),
    });
  }
  if (request.method !== "PATCH" || !commentId) throw reviewFailure("Metodă nepermisă.", 405);
  const { status } = moderationInput.parse(await boundedJson(request, 1_000));
  const updated = await env.DB.prepare(
    `UPDATE journal_comments SET status=?2, moderated_by=?3,
       moderated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE id=?1 RETURNING id`,
  )
    .bind(commentId, status, admin.id)
    .first();
  if (!updated) throw reviewFailure("Comentariul nu a fost găsit.", 404);
  return reviewJson({ data: { saved: true } });
}

export async function handleJournalComments(request: Request, env: Env) {
  const url = new URL(request.url);
  const publicRoute = /^\/api\/v1\/journal\/([a-z0-9-]{1,100})\/comments$/.exec(url.pathname);
  const adminRoute = /^\/api\/v1\/admin\/journal\/comments(?:\/([a-f0-9-]{36}))?$/.exec(
    url.pathname,
  );
  try {
    if (publicRoute) return await publicComments(request, env, publicRoute[1], url);
    if (adminRoute) return await moderateComments(request, env, url, adminRoute[1]);
    return null;
  } catch (error) {
    const status =
      error instanceof z.ZodError
        ? 400
        : Number((error as { statusCode?: number })?.statusCode ?? 500);
    if (status >= 500) console.error("journal.comments_failed", safeErrorMetadata(error));
    const message =
      error instanceof z.ZodError
        ? "Verifică textul comentariului. Limita este de 1.000 de caractere."
        : status < 500 && error instanceof Error
          ? error.message
          : "Comentariile nu sunt disponibile momentan.";
    return reviewJson({ error: { message } }, status);
  }
}
