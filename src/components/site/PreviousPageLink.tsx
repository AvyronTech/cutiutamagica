import { storeText } from "@/i18n/storefront";
import { Link, useCanGoBack, useHydrated, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export function PreviousPageLink({
  fallbackTo,
  fallbackLabel,
  className,
  iconOnly = false,
}: {
  fallbackTo: string;
  fallbackLabel: string;
  className?: string;
  iconOnly?: boolean;
}) {
  const router = useRouter();
  const hasPreviousEntry = useCanGoBack();
  const hydrated = useHydrated();
  // A full document navigation (such as a language change) starts a new router history.
  const canGoBack =
    hydrated &&
    (hasPreviousEntry ||
      (window.history.length > 1 && document.referrer.startsWith(`${window.location.origin}/`)));
  const label = storeText(canGoBack ? "Înapoi" : fallbackLabel);
  const props = {
    className: ["page-back-link", iconOnly && "page-back-link--icon", className]
      .filter(Boolean)
      .join(" "),
    "aria-label": iconOnly ? label : undefined,
    title: iconOnly ? label : undefined,
    "data-page-back": "",
  };
  const content = (
    <>
      <span className="page-back-icon" aria-hidden>
        <ArrowLeft size={15} />
      </span>
      {!iconOnly && <span>{label}</span>}
    </>
  );

  return canGoBack ? (
    <button type="button" onClick={() => router.history.back()} {...props}>
      {content}
    </button>
  ) : (
    <Link to={fallbackTo} {...props}>
      {content}
    </Link>
  );
}
