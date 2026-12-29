import { createFileRoute } from "@tanstack/react-router";
import FinanceWorkspace from "@/admin/pages/FinanceWorkspace";
import { readFinanceWorkspace, financeTitle } from "@/lib/finance-workspace";

export const Route = createFileRoute("/_authenticated/admin/billing")({
  validateSearch: readFinanceWorkspace,
  component: Page,
  head: () => ({ meta: [{ title: "Admin · " + financeTitle + " | Cutiuța Magică" }] }),
});
function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <FinanceWorkspace
      path="/admin/billing"
      search={search}
      onChange={(next) => {
        void navigate({ search: next, resetScroll: false });
      }}
    />
  );
}
