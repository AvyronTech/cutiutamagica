import { authenticateAdminRequest } from "@/lib/admin-auth";
import { journalDraftSchema } from "@/features/journal/editorial-contracts";
import { boundedFormData } from "./bounded-json";
import { notifyJournalPublication, saveJournalArticle } from "../services/journal-editorial";
export async function handleJournalEditorial(request: Request, env: Env, ctx: ExecutionContext) {
  if (request.method !== "POST")
    return Response.json({ error: "Metodă indisponibilă." }, { status: 405 });
  try {
    const admin = await authenticateAdminRequest(request, env, "marketing.write");
    const data = await boundedFormData(request, 12_000_000);
    const draft = journalDraftSchema.parse(JSON.parse(String(data.get("article"))));
    const cover = data.get("cover");
    const share = data.get("share");
    const result = await saveJournalArticle(
      env,
      draft,
      admin.id,
      cover instanceof File && cover.size ? cover : undefined,
      share instanceof File && share.size ? share : undefined,
    );
    if (result.status === "published")
      ctx.waitUntil(notifyJournalPublication(env, result.article).catch(() => {}));
    return Response.json({ data: result }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    const statusCode = (error as { statusCode?: number })?.statusCode ?? 400;
    return Response.json(
      {
        error:
          statusCode === 401 || statusCode === 403
            ? "Acces administrativ necesar."
            : "Articolul nu a putut fi salvat. Verifică imaginile, datele și versiunea.",
      },
      { status: statusCode, headers: { "cache-control": "no-store" } },
    );
  }
}
