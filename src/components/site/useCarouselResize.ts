import { useCallback, useEffect, useRef } from "react";
import type { EmblaCarouselType } from "embla-carousel";

/** Font/image/CSS changes may arrive in the same ResizeObserver delivery.
 * Read widths together and rebuild once in the next frame, outside that delivery. */
export function useCarouselResize() {
  const sizes = useRef(new WeakMap<Element, number>());
  const frame = useRef(0);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, []);
  return useCallback((api: EmblaCarouselType, entries: ResizeObserverEntry[]) => {
    let changed = false;
    for (const entry of entries) {
      const { target } = entry;
      // Reading live geometry here activates content-visibility subtrees while
      // WebKit is delivering observations, causing another delivery in that cycle.
      const width = entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect.width;
      const before = sizes.current.get(target);
      if (before == null || Math.abs(width - before) >= 0.5) {
        sizes.current.set(target, width);
        changed = true;
      }
    }
    if (changed && !frame.current && alive.current) {
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        if (!alive.current || !api.rootNode().isConnected) return;
        api.reInit();
        api.emit("resize");
      });
    }
    return false;
  }, []);
}
