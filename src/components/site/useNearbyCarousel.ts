import { useEffect, useState } from "react";

/** Leave the server-rendered slides in place and measure them only near the viewport. */
export function useNearbyCarousel(attach: (node: HTMLDivElement | null) => void) {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      attach(node);
      return () => attach(null);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        attach(node);
        observer.disconnect();
      },
      { rootMargin: "640px 0px" },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      attach(null);
    };
  }, [attach, node]);
  return setNode;
}
