import { useContext, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { canOpenAdminPath } from "@/lib/admin-access-policy";
import { AdminAccessContext } from "./access-context";
export function AdminLink({
  to,
  children,
  orderId,
  className,
}: {
  to: string;
  children: ReactNode;
  orderId?: string;
  className?: string;
}) {
  const permissions = useContext(AdminAccessContext);
  if (!canOpenAdminPath(to, permissions)) return null;
  return (
    <Link
      to={to}
      {...(orderId && to === "/admin/orders" ? { search: { orderId } } : {})}
      className={className}
    >
      {children}
    </Link>
  );
}
