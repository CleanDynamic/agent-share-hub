/* WD-10: which sections of a builder window show, which are hidden, and in what order. PURE.

   A window declares its sections once, in order, with `needed` on the ones it can't save without (README Decision 12). Every
   rule below reads that list and nothing else:

   - filled: the section holds a value, or an answer (Unknown, Not applicable, Not shared), or a value read from a file, taken
     from the session or carried from a step. A filled section can't be hidden.
   - hidden: the builder pressed Hide on an empty optional section. A section that fills while hidden is brought back.
   - order (Decision 14): above the button, needed sections and filled ones; below it, the empty optional ones; each in the
     window's own order. A section that gets a value moves above the button only once it is settled: when focus leaves it or the
     window is reopened, never while the builder is typing.
   - count (Decision 13): the optional sections that are empty and showing. */

export interface OptionalSectionSpec {
  /** Stable key of the section in its window: "response". */
  id: string;
  /** What the Hidden row and the live region call it: "Response". */
  name: string;
  /** The window can't be saved without it. It has no Hide and never moves. */
  needed?: boolean;
}

export interface ArrangedSection extends OptionalSectionSpec {
  needed: boolean;
  filled: boolean;
  hidden: boolean;
  /** Hide is offered: optional, empty and showing. */
  hideable: boolean;
  /** Above the button (needed, or filled and settled). */
  above: boolean;
}

export interface Arrangement {
  /** Every section in the window's own order, with its state. */
  all: ArrangedSection[];
  /** Showing, above the button, in order. */
  above: ArrangedSection[];
  /** Showing, below the button, in order. */
  below: ArrangedSection[];
  /** Hidden, in the window's order. */
  hidden: ArrangedSection[];
  /** The number "Hide n optional" says. */
  count: number;
}

/**
 * Works out the state of every section.
 * `filled`: the ids that hold something now. `hidden`: the ids the builder hid. `settled`: the ids that held something when the
 * window opened or when focus last left them.
 */
export function arrange(sections: readonly OptionalSectionSpec[], filled: ReadonlySet<string>, hidden: ReadonlySet<string>, settled: ReadonlySet<string>): Arrangement {
  const all = sections.map((section): ArrangedSection => {
    const needed = Boolean(section.needed);
    const isFilled = filled.has(section.id);
    const isHidden = !needed && !isFilled && hidden.has(section.id);
    return {
      ...section,
      needed,
      filled: isFilled,
      hidden: isHidden,
      hideable: !needed && !isFilled && !isHidden,
      above: needed || (isFilled && settled.has(section.id)),
    };
  });
  const showing = all.filter((section) => !section.hidden);
  return {
    all,
    above: showing.filter((section) => section.above),
    below: showing.filter((section) => !section.above),
    hidden: all.filter((section) => section.hidden),
    count: all.filter((section) => section.hideable).length,
  };
}

export const HIDE_COPY = {
  hide: "Hide",
  hideOne: (name: string) => `Hide ${name}`,
  hideAll: (n: number) => `Hide ${n} optional`,
  hiddenHead: (n: number) => `Hidden · ${n}`,
  bringBack: (name: string) => `Bring back ${name}`,
  showAll: "Show all",
  /** The live region. */
  hidSaid: (name: string, left: number) => `${name} hidden · ${left} optional left to hide`,
  backSaid: (name: string) => `${name} back`,
  allBackSaid: (n: number) => (n === 1 ? "1 section back" : `${n} sections back`),
  allHidSaid: (n: number) => (n === 1 ? "1 optional section hidden" : `${n} optional sections hidden`),
} as const;

/* What is hidden lasts for the visit (Decision 17): kept per tile while the app is open, forgotten on reload. */
const kept = new Map<string, ReadonlySet<string>>();
export const hiddenFor = (key: string | null | undefined): ReadonlySet<string> => (key ? (kept.get(key) ?? new Set()) : new Set());
export function keepHidden(key: string | null | undefined, ids: ReadonlySet<string>): void {
  if (!key) return;
  if (ids.size === 0) kept.delete(key);
  else kept.set(key, ids);
}
/** For tests. */
export const forgetHidden = (): void => kept.clear();
