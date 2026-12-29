import { createFileRoute } from "@tanstack/react-router";
import FinanceWorkspace from "@/admin/pages/FinanceWorkspace";
import { readFinanceWorkspace, financeTitle } from "@/lib/finance-workspace";

export const Route = createFileRoute("/_authenticated/admin/financiar")({
  validateSearch: readFinanceWorkspace,
  component: Page,
  head: () => ({ meta: [{ title: "Admin · " + financeTitle + " | Cutiuța Magică" }] }),
});
function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <FinanceWorkspace
      path="/admin/financiar"
      search={search}
      onChange={(next) => {
        void navigate({ search: next, resetScroll: false });
      }}
    />
  );
}
