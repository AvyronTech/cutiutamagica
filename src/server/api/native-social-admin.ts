import { authenticateAdminRequest } from "@/lib/admin-auth";
import { nativeSocialDraftSchema } from "@/lib/native-social-contracts";
import { createNativeSocialDraft, readNativeCalendar } from "../services/native-social";
import { boundedJson } from "./bounded-json";
const headers = { "cache-control": "no-store" };
export async function handleNativeSocialAdmin(request: Request, env: Env) {
  try {
    if (request.method === "GET") {
      await authenticateAdminRequest(request, env, "marketing.read");
      return Response.json({ data: await readNativeCalendar(env.DB) }, { headers });
    }
    if (request.method === "POST") {
      const actor = await authenticateAdminRequest(request, env, "marketing.write");
      const input = nativeSocialDraftSchema.parse(await boundedJson(request, 24_000));
      return Response.json(
        { data: await createNativeSocialDraft(env, input, actor.id) },
        { headers, status: 201 },
      );
    }
    return Response.json({ error: "METHOD_NOT_ALLOWED" }, { headers, status: 405 });
  } catch (error) {
    const status = (error as { statusCode?: number })?.statusCode ?? 400;
    return Response.json(
      {
        error:
          status === 401 || status === 403
            ? "ADMIN_ACCESS_REQUIRED"
            : "INVALID_OR_UNVERIFIED_DRAFT",
      },
      { headers, status },
    );
  }
}
