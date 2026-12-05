import { storeText } from "@/i18n/storefront";
import type { ReactNode } from "react";
import { Link, useCanGoBack, useHydrated, useRouter } from "@tanstack/react-router";

export function PreviousPageLink({
  fallbackTo,
  fallbackLabel,
  ariaLabel,
  className,
  children,
}: {
  fallbackTo: string;
  fallbackLabel?: string;
  ariaLabel?: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const hasPreviousEntry = useCanGoBack();
  const hydrated = useHydrated();
  const canGoBack = hydrated && hasPreviousEntry;
  const content = (
    <>
      {storeText(children)}
      {storeText(fallbackLabel && (canGoBack ? "Înapoi" : fallbackLabel))}
    </>
  );

  if (canGoBack)
    return (
      <button
        type="button"
        onClick={() => router.history.back()}
        aria-label={storeText(ariaLabel)}
        className={className}
      >
        {storeText(content)}
      </button>
    );

  return (
    <Link to={fallbackTo} aria-label={storeText(ariaLabel)} className={className}>
      {storeText(content)}
    </Link>
  );
}
