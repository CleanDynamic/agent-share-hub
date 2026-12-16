/* WD-10: the one hook behind every window's Hide. `useOptionalSections(sections, values)` says, for each section, whether it is
   filled, hidden and above the button, in what order, and the count "Hide n optional" reads. The rules are in
   `src/lib/build/optionalSections.ts`; nothing else decides any of them. */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { arrange, hiddenFor, keepHidden, type Arrangement, type OptionalSectionSpec } from "@/lib/build/optionalSections";

export interface OptionalSections extends Arrangement {
  /** Hides one empty optional section. Returns whether it did. */
  hide: (id: string) => boolean;
  /** Hides every empty optional section showing; returns their ids, top to bottom. */
  hideAll: () => string[];
  bringBack: (id: string) => void;
  /** Brings back every hidden section; returns their ids, in the window's order. */
  showAll: () => string[];
  /** Focus has left the section (or the window reopened): a filled one moves above the button, an emptied one back below. */
  settle: (id: string) => void;
  /** Where a section sits among those showing: above ones, then the button's place, then below ones. */
  position: (id: string) => number;
  /** The place the button holds in that order. */
  buttonPosition: number;
}

/**
 * `values`: for each section id, whether it holds something now (a value, an answer, or one read from a file, the session or a step).
 * `scopeKey`: what to keep the hidden ones under for the visit (a tile's id); without it they last as long as the window.
 */
export function useOptionalSections(sections: readonly OptionalSectionSpec[], values: Readonly<Record<string, boolean>>, scopeKey?: string | null): OptionalSections {
  const filled = useMemo(() => new Set(sections.filter((section) => values[section.id]).map((section) => section.id)), [sections, values]);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => hiddenFor(scopeKey));
  // Settled: what held a value when the window opened, and what held one when focus last left it.
  const [settled, setSettled] = useState<ReadonlySet<string>>(() => new Set(filled));
  const latest = useRef({ filled, sections });
  latest.current = { filled, sections };
  // A section that joins later (a row list inside the window's own list) is settled as it first shows: only typing waits for blur.
  const seen = useRef(new Set(sections.map((section) => section.id)));
  useLayoutEffect(() => {
    const fresh = sections.filter((section) => !seen.current.has(section.id));
    if (fresh.length === 0) return;
    for (const section of fresh) seen.current.add(section.id);
    const held = fresh.filter((section) => filled.has(section.id)).map((section) => section.id);
    if (held.length > 0) setSettled((was) => new Set([...was, ...held]));
  }, [sections, filled]);

  const put = useCallback(
    (next: ReadonlySet<string>) => {
      setHidden(next);
      keepHidden(scopeKey, next);
    },
    [scopeKey],
  );
  // A tile of the same window kind has its own hidden set: open on it afresh.
  const keyRef = useRef(scopeKey);
  useEffect(() => {
    if (keyRef.current === scopeKey) return;
    keyRef.current = scopeKey;
    setHidden(hiddenFor(scopeKey));
    setSettled(new Set(latest.current.filled));
  }, [scopeKey]);

  const arrangement = useMemo(() => arrange(sections, filled, hidden, settled), [sections, filled, hidden, settled]);

  // A hidden section that now holds a value (an import filled it) comes back, and stays hidden no longer.
  useEffect(() => {
    const back = [...hidden].filter((id) => filled.has(id));
    if (back.length === 0) return;
    const next = new Set(hidden);
    for (const id of back) next.delete(id);
    put(next);
  }, [filled, hidden, put]);

  const hide = useCallback(
    (id: string): boolean => {
      const section = latest.current.sections.find((candidate) => candidate.id === id);
      if (!section || section.needed || latest.current.filled.has(id)) return false;
      put(new Set([...hidden, id]));
      return true;
    },
    [hidden, put],
  );
  const hideAll = useCallback((): string[] => {
    const ids = latest.current.sections.filter((section) => !section.needed && !latest.current.filled.has(section.id) && !hidden.has(section.id)).map((section) => section.id);
    if (ids.length > 0) put(new Set([...hidden, ...ids]));
    return ids;
  }, [hidden, put]);
  const bringBack = useCallback(
    (id: string) => {
      if (!hidden.has(id)) return;
      const next = new Set(hidden);
      next.delete(id);
      put(next);
    },
    [hidden, put],
  );
  const showAll = useCallback((): string[] => {
    const ids = latest.current.sections.filter((section) => hidden.has(section.id)).map((section) => section.id);
    if (ids.length > 0) put(new Set());
    return ids;
  }, [hidden, put]);
  const settle = useCallback((id: string) => {
    setSettled((was) => {
      const now = latest.current.filled.has(id);
      if (was.has(id) === now) return was;
      const next = new Set(was);
      if (now) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const shown = useMemo(() => [...arrangement.above, ...arrangement.below], [arrangement]);
  const position = useCallback(
    (id: string): number => {
      const above = arrangement.above.findIndex((section) => section.id === id);
      if (above >= 0) return above;
      const below = arrangement.below.findIndex((section) => section.id === id);
      return below >= 0 ? arrangement.above.length + 1 + below : shown.length + 1;
    },
    [arrangement, shown],
  );

  return { ...arrangement, hide, hideAll, bringBack, showAll, settle, position, buttonPosition: arrangement.above.length };
}
