import { lazy, useContext } from "react";
import { ChartNoAxesCombined, CreditCard, ReceiptText, Wallet } from "lucide-react";
import { AdminAccessContext } from "@/admin/access-context";
import { useAdminPreferences } from "@/admin/admin-preferences";
import { Workspace } from "@/admin/Workspace";
import {
  financeAccess,
  financeTitle,
  type readFinanceWorkspace,
  type FinanceTab,
} from "@/lib/finance-workspace";
import type { AnalyticsDays } from "@/lib/analytics-report";

const Overview = lazy(() => import("./Financiar"));
const Collections = lazy(() => import("./BillingActivity"));
const Courier = lazy(() => import("./CourierActivity"));
const Invoices = lazy(() => import("./Billing"));
const Failures = lazy(() => import("./DeliveryFailurePanel"));
const Payments = lazy(() =>
  import("./CheckoutConnections").then((m) => ({ default: m.CheckoutConnections })),
);
const Settings = lazy(() => import("./GrowthSettings"));

type Search = ReturnType<typeof readFinanceWorkspace>;
export default function FinanceWorkspace({
  path,
  search,
  onChange,
}: {
  path: string;
  search: Search;
  onChange: (search: Search) => void;
}) {
  const { tabs, active } = financeAccess(useContext(AdminAccessContext), path, search.tab);
  const preferences = useAdminPreferences();
  if (!active) return <p role="alert">Nu ai acces la această secțiune.</p>;
  const report = {
    days: search.days ?? preferences.days,
    currency: search.currency,
    onChange: (next: { days: AnalyticsDays; currency: string }) => onChange({ ...search, ...next }),
  };
  const sections = {
    overview: {
      label: "Sinteză",
      description: "Comenzi, marjă și transport",
      icon: ChartNoAxesCombined,
      content: <Overview {...report} />,
    },
    collections: {
      label: "Încasări",
      description: "Canale, decontări și ramburs",
      icon: Wallet,
      content: (
        <div className="space-y-4">
          <Collections {...report} />
          <Courier billing />
          {!tabs.includes("overview") && <Failures />}
        </div>
      ),
    },
    invoices: {
      label: "Facturi și SPV",
      description: "Oblio, emitere și arhivă",
      icon: ReceiptText,
      content: <Invoices />,
    },
    payments: {
      label: "Configurare plăți",
      description: "Procesatori și conexiuni",
      icon: CreditCard,
      content: (
        <div className="space-y-4">
          <Payments />
          <section className="rounded-2xl border border-white/10 bg-white/[.04] p-5 md:p-6">
            <Settings section="finance" embedded showCredentials={false} />
          </section>
        </div>
      ),
    },
  };
  return (
    <Workspace
      title={financeTitle}
      compactTabs
      active={active}
      description={
        tabs.includes("overview")
          ? "Urmărește rezultatul operațional al magazinului. Pentru raportarea fiscală, folosește documentele contabile."
          : "Verifică încasările pe canal și urmărește facturile de la emitere până la transmiterea în SPV."
      }
      onSelect={(tab) => onChange({ ...search, tab: tab as FinanceTab })}
      tabs={tabs.map((id) => ({ id, ...sections[id] }))}
    />
  );
}
