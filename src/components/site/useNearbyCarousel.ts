import { useCallback, useRef } from "react";

/** Leave the server-rendered slides in place and measure them only near the viewport. */
export function useNearbyCarousel(attach: (node: HTMLDivElement | null) => void) {
  const cleanup = useRef<() => void>(undefined);
  return useCallback(
    (node: HTMLDivElement | null) => {
      cleanup.current?.();
      cleanup.current = undefined;
      if (!node) return;
      if (typeof IntersectionObserver === "undefined") {
        attach(node);
        cleanup.current = () => attach(null);
        return;
      }

      let attached = false;
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          attached = true;
          attach(node);
          observer.disconnect();
        },
        { rootMargin: "480px 0px" },
      );
      observer.observe(node);
      cleanup.current = () => {
        observer.disconnect();
        if (attached) attach(null);
      };
    },
    [attach],
  );
}
