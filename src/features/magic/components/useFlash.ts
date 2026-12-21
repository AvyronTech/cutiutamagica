import { useCallback, useEffect, useRef, useState } from "react";

/** Short-lived confirmation ("Copied") tied to one control. */
export function useFlash(duration = 1800): [string | null, (key: string) => void] {
  const [active, setActive] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flash = useCallback(
    (key: string) => {
      clearTimeout(timer.current);
      setActive(key);
      timer.current = setTimeout(() => setActive(null), duration);
    },
    [duration],
  );
  useEffect(() => () => clearTimeout(timer.current), []);
  return [active, flash];
}
