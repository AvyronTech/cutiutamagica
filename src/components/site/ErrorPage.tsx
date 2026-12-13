import { isEnglishStore } from "@/i18n/storefront";
import { errorPageContent, errorPageMarkup, errorPageStyles } from "@/lib/error-page";

/** Shared with the dependency-free Worker/offline fallback. No exception details are rendered. */
export function ErrorPage({ status }: { status: number }) {
  const options = { status, english: isEnglishStore() };
  const copy = errorPageContent(options);
  return (
    <>
      <title>{copy.title} · Cutiuța Magică</title>
      <meta name="robots" content="noindex, nofollow" />
      <style>{errorPageStyles}</style>
      <div dangerouslySetInnerHTML={{ __html: errorPageMarkup(options) }} />
    </>
  );
}
