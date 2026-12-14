import CartRecoveryCenter from "@/admin/pages/CartRecoveryCenter";
import { createFileRoute } from "@tanstack/react-router";
import EmailHub from "@/admin/pages/EmailHub";
import GrowthSettings from "@/admin/pages/GrowthSettings";
export const Route = createFileRoute("/_authenticated/admin/email")({
  component: EmailPage,
  head: () => ({ meta: [{ title: "Admin · E-mail | Cutiuța Magică" }] }),
});

function EmailPage() {
  return (
    <div className="space-y-10">
      <CartRecoveryCenter />
      <EmailHub />
      <section className="border-t border-slate-700 pt-8">
        <GrowthSettings section="owner_reports" embedded showCredentials={false} />
      </section>
    </div>
  );
}
