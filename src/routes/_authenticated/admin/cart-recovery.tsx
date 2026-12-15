import { createFileRoute } from "@tanstack/react-router";
import CartRecoveryCenter from "@/admin/pages/CartRecoveryCenter";

export const Route = createFileRoute("/_authenticated/admin/cart-recovery")({
  component: CartRecoveryCenter,
  head: () => ({ meta: [{ title: "Admin · Magic Recovery Cart | Cutiuța Magică" }] }),
});
