import { createFileRoute } from "@tanstack/react-router";
import CorporateGifts from "@/admin/pages/CorporateGifts";
export const Route = createFileRoute("/_authenticated/admin/corporate")({
  validateSearch: (search: Record<string, unknown>): { requestId?: string } => ({
    requestId:
      typeof search.requestId === "string" && /^[a-f0-9-]{36}$/.test(search.requestId)
        ? search.requestId
        : undefined,
  }),
  component: () => {
    const { requestId } = Route.useSearch();
    return <CorporateGifts requestId={requestId} />;
  },
  head: () => ({ meta: [{ title: "Admin · Cadouri Corporate" }] }),
});
