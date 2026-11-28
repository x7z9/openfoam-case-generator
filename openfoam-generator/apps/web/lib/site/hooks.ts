"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * `localStorage`-backed state that is safe to server-render.
 *
 * The server (and the first client render) always sees `init`; the stored value is
 * merged in after mount. Reading storage during render would desynchronise the
 * hydration markup from the server HTML, which React reports as a mismatch and which
 * a crafted storage value could turn into a visible flash of foreign content.
 */
export function useLocalState<T>(key: string, init: T): [T, (v: T | ((p: T) => T)) => void] {
  const [val, setVal] = useState<T>(init);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
          if (typeof init === "object" && init !== null && !Array.isArray(init)) {
            setVal({ ...(init as object), ...parsed } as T);
          } else {
            setVal(parsed as T);
          }
        } else if (parsed !== null) {
          setVal(parsed as T);
        }
      }
    } catch {
      /* malformed or blocked storage: keep the initial value */
    }
    // Serialised so a new object literal passed inline does not re-run the merge.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, JSON.stringify(init)]);

  const set = useCallback(
    (v: T | ((p: T) => T)) => {
      setVal((prev) => {
        const next = typeof v === "function" ? (v as (p: T) => T)(prev) : v;
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          /* quota or privacy mode: state still updates in memory */
        }
        return next;
      });
    },
    [key],
  );

  return [val, set];
}

/** Save a string or blob to the user's downloads folder. */
export function download(name: string, content: string | Blob, type = "text/plain") {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "case";
