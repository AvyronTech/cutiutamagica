import { storeText } from "@/i18n/storefront";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function StorefrontHomeLink({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      to="/"
      search={{}}
      hash=""
      resetScroll
      aria-label={storeText("Cutiuța Magică — Acasă")}
      className={className}
      onClick={(event) => {
        // A click from farther down the homepage also returns to its hero.
        if (
          !event.defaultPrevented &&
          event.button === 0 &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey &&
          event.currentTarget.pathname === window.location.pathname
        ) {
          window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        }
      }}
    >
      {children}
    </Link>
  );
}
