/* WD-10: hiding what a builder won't fill in.

   A window wraps its sections in `HideScope` (the list, once, with `needed` on the ones it can't save without, and what each holds).
   Each section is a `HideSection`: empty and optional, its head has Hide on the right. One `HideButton`, "Hide n optional", sits
   directly under the last needed or filled section. Under the body, `HiddenRow` lists what is hidden by name, with Show all.
   Sections are ordered with CSS `order`, so a window's markup keeps its own order and nothing is re-parented: the section that
   holds a value moves above the button when focus leaves it, never while the builder types (README Decisions 12 to 17).

   Motion (Decision 16): hiding fades the content over the first half of `REVEAL`, then closes the height; bringing back is the same
   in reverse; a section moving above the button slides over `HIDE_MOVE` while what it passes slides down. "Hide n optional" hides
   one section after another, `HIDE_ALL_STAGGER` apart; Show all brings them back `SHOW_ALL_STAGGER` apart. Under reduced motion
   nothing moves. The window's top stays where it is (windows are pinned at it) and the caret is never touched.

   Readers never see any of it: `enabled` is false for them and every part draws only its children. */

import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { LiveRegion, useAnnouncer } from "@/components/brand/LiveRegion";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { HIDE_ALL_STAGGER, HIDE_MOVE, SHOW_ALL_STAGGER } from "@/lib/build/buildMotion";
import { HIDE_COPY, type OptionalSectionSpec } from "@/lib/build/optionalSections";
import { useInteractive } from "@/lib/theme/interactive";
import { BASE, REVEAL, STANDARD } from "@/lib/theme/motion";
import { ring } from "@/lib/theme/controls";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import { motionOn } from "./listMotion";
import { RecipeButton, TextLink, useModalInset } from "./modalRecipes";
import { useOptionalSections, type OptionalSections } from "./useOptionalSections";

const meta = (weight: 400 | 500, color: string): CSSProperties => ({ fontSize: textStep.meta, fontWeight: weight, lineHeight: "16px", color });

const FOCUSABLE = "input, textarea, select, button, [contenteditable='true'], [tabindex]:not([tabindex='-1'])";

interface Scope extends OptionalSections {
  /** Hide pressed on one section: focus goes on. */
  press: (id: string) => void;
  pressAll: () => void;
  pressBack: (id: string) => void;
  pressShowAll: () => void;
  delayOf: (id: string) => number;
  /** A row list inside the window's own list adds its sections here (`useJoinScope`). */
  join: (owner: string, sections: readonly OptionalSectionSpec[], values: Readonly<Record<string, boolean>>) => void;
  leave: (owner: string) => void;
  register: (id: string, element: HTMLElement | null) => void;
  names: Map<string, string>;
}

const ScopeContext = createContext<Scope | null>(null);
/** The section a descendant is in: `OptionalField` draws Hide in its own head. */
const SectionContext = createContext<{ id: string; control: ReactNode } | null>(null);

/** Inside a section that is hidden as one (the prompt's More details), the rows in it have no Hide of their own. */
export function NoRowHide({ children }: { children: ReactNode }) {
  return <SectionContext.Provider value={null}>{children}</SectionContext.Provider>;
}

export const useHideScope = (): Scope | null => useContext(ScopeContext);
/** Hide, drawn by the section's head itself (`OptionalField`), or null when not hideable or not in a scope. */
export const useHideControl = (): ReactNode => useContext(SectionContext)?.control ?? null;

export interface HideScopeProps {
  sections: readonly OptionalSectionSpec[];
  /** For each section id, whether it holds something now. */
  values: Readonly<Record<string, boolean>>;
  /** What the hidden ones are kept under for the visit: a tile's id. */
  scopeKey?: string | null;
  /** False: the reader's (or a window with nothing optional): no Hide, no button, no row. */
  enabled?: boolean;
  /** Told which sections are hidden, each time that changes (a progression skips its hidden questions). */
  onHidden?: (ids: ReadonlySet<string>) => void;
  children: ReactNode;
}

export function HideScope({ sections: own, values: ownValues, scopeKey, enabled = true, onHidden, children }: HideScopeProps) {
  const [joined, setJoined] = useState<ReadonlyMap<string, { sections: readonly OptionalSectionSpec[]; values: Readonly<Record<string, boolean>> }>>(new Map());
  const join = useCallback((owner: string, added: readonly OptionalSectionSpec[], held: Readonly<Record<string, boolean>>) => {
    setJoined((was) => {
      const before = was.get(owner);
      if (before && JSON.stringify(before.sections) === JSON.stringify(added) && JSON.stringify(before.values) === JSON.stringify(held)) return was;
      return new Map(was).set(owner, { sections: added, values: held });
    });
  }, []);
  const leave = useCallback((owner: string) => {
    setJoined((was) => {
      if (!was.has(owner)) return was;
      const next = new Map(was);
      next.delete(owner);
      return next;
    });
  }, []);
  const sections = useMemo(() => [...own, ...[...joined.values()].flatMap((entry) => entry.sections)], [own, joined]);
  const values = useMemo(() => Object.assign({}, ownValues, ...[...joined.values()].map((entry) => entry.values)) as Record<string, boolean>, [ownValues, joined]);
  const state = useOptionalSections(sections, values, scopeKey);
  const hiddenKey = state.hidden.map((section) => section.id).join("|");
  const told = useRef(onHidden);
  told.current = onHidden;
  useEffect(() => {
    told.current?.(new Set(hiddenKey ? hiddenKey.split("|") : []));
  }, [hiddenKey]);
  const [said, say] = useAnnouncer();
  const elements = useRef(new Map<string, HTMLElement>());
  const delays = useRef(new Map<string, number>());
  const after = useRef<(() => void) | null>(null);
  const tops = useRef(new Map<string, number>());
  const lastAbove = useRef("");
  const lastHidden = useRef("");
  const names = useMemo(() => new Map(sections.map((section) => [section.id, section.name])), [sections]);
  const latest = useRef(state);
  latest.current = state;

  const register = useCallback((id: string, element: HTMLElement | null) => {
    if (element) elements.current.set(id, element);
    else elements.current.delete(id);
  }, []);
  const delayOf = useCallback((id: string) => {
    const ms = delays.current.get(id) ?? 0;
    delays.current.delete(id);
    return ms;
  }, []);
  const firstControl = (id: string): HTMLElement | null => elements.current.get(id)?.querySelector<HTMLElement>(FOCUSABLE) ?? null;
  const nameOf = (id: string) => names.get(id) ?? id;

  const press = useCallback(
    (id: string) => {
      const was = latest.current;
      const shown = [...was.above, ...was.below];
      const next = shown[shown.findIndex((section) => section.id === id) + 1];
      if (!was.hide(id)) return;
      const left = was.count - 1;
      say(HIDE_COPY.hidSaid(nameOf(id), left));
      after.current = () => {
        const target = (next && !next.hidden && firstControl(next.id)) || document.querySelector<HTMLElement>("[data-hide-button]") || document.querySelector<HTMLElement>("[data-hidden-name]");
        target?.focus({ preventScroll: true });
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [say],
  );
  const pressAll = useCallback(() => {
    const ids = latest.current.hideAll();
    ids.forEach((id, index) => delays.current.set(id, index * HIDE_ALL_STAGGER));
    if (ids.length > 0) say(HIDE_COPY.allHidSaid(ids.length));
    after.current = () => document.querySelector<HTMLElement>("[data-hidden-name]")?.focus({ preventScroll: true });
  }, [say]);
  const pressBack = useCallback(
    (id: string) => {
      latest.current.bringBack(id);
      say(HIDE_COPY.backSaid(nameOf(id)));
      after.current = () => firstControl(id)?.focus({ preventScroll: true });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [say],
  );
  const pressShowAll = useCallback(() => {
    const ids = latest.current.showAll();
    // Bottom to top.
    [...ids].reverse().forEach((id, index) => delays.current.set(id, index * SHOW_ALL_STAGGER));
    if (ids.length > 0) say(HIDE_COPY.allBackSaid(ids.length));
    after.current = () => firstControl(ids[0])?.focus({ preventScroll: true });
  }, [say]);

  // A section that gets a value while focus is not in it (an import, a file read) is settled at once: only typing waits for blur.
  const heldFilled = useRef(state.all.filter((section) => section.filled).map((section) => section.id).join("|"));
  useLayoutEffect(() => {
    const now = state.all.filter((section) => section.filled).map((section) => section.id);
    if (now.join("|") === heldFilled.current) return;
    heldFilled.current = now.join("|");
    for (const section of state.all) {
      const element = elements.current.get(section.id);
      if (!element?.contains(document.activeElement)) state.settle(section.id);
    }
  });

  // After each render: focus where the press said, then slide what moved.
  useLayoutEffect(() => {
    const todo = after.current;
    after.current = null;
    todo?.();
    const aboveNow = state.above.map((section) => section.id).join("|");
    const hiddenNow = state.hidden.map((section) => section.id).join("|");
    if (motionOn() && hiddenNow === lastHidden.current && aboveNow !== lastAbove.current) {
      for (const [id, element] of elements.current) {
        const before = tops.current.get(id);
        if (before === undefined) continue;
        const delta = before - element.getBoundingClientRect().top;
        if (Math.abs(delta) < 1) continue;
        element.style.position = "relative";
        element.style.zIndex = "2";
        const run = element.animate([{ transform: `translateY(${delta}px)` }, { transform: "translateY(0)" }], { duration: HIDE_MOVE, easing: STANDARD });
        const done = () => {
          element.style.zIndex = "";
        };
        run.onfinish = done;
        run.oncancel = done;
      }
    }
    lastAbove.current = aboveNow;
    lastHidden.current = hiddenNow;
    for (const [id, element] of elements.current) tops.current.set(id, element.getBoundingClientRect().top);
  });

  const scope: Scope = { ...state, press, pressAll, pressBack, pressShowAll, delayOf, join, leave, register, names };
  if (!enabled) return <>{children}</>;
  return (
    <ScopeContext.Provider value={scope}>
      <LiveRegion message={said} />
      {children}
    </ScopeContext.Provider>
  );
}

/* ── one box that opens and closes: height and opacity ── */

interface CollapseProps {
  open: boolean;
  order: number;
  delay?: number;
  style?: CSSProperties;
  elementRef?: (element: HTMLElement | null) => void;
  testId?: string;
  onBlurOut?: () => void;
  children: ReactNode;
  [data: `data-${string}`]: string | undefined;
}

function Collapse({ open, order, delay = 0, style, elementRef, testId, onBlurOut, children, ...data }: CollapseProps) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const was = useRef(open);
  const run = useRef<Animation | null>(null);
  /** The closing has finished (or there is no motion): the box leaves the layout. It is drawn all the while it closes. */
  const [gone, setGone] = useState(!open);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (first.current) {
      first.current = false;
      return;
    }
    if (was.current === open) return;
    was.current = open;
    run.current?.cancel();
    const settle = () => {
      element.style.overflow = "";
    };
    if (open) {
      setGone(false);
      if (!motionOn()) return;
      const height = element.getBoundingClientRect().height;
      element.style.overflow = "hidden";
      const next = element.animate([{ height: "0px", opacity: 0 }, { height: `${height}px`, opacity: 0, offset: 0.5 }, { height: `${height}px`, opacity: 1 }], { duration: REVEAL, delay, easing: STANDARD, fill: "backwards" });
      run.current = next;
      next.onfinish = settle;
      next.oncancel = settle;
    } else {
      if (!motionOn()) {
        setGone(true);
        return;
      }
      const height = element.getBoundingClientRect().height;
      element.style.overflow = "hidden";
      const next = element.animate([{ height: `${height}px`, opacity: 1 }, { height: `${height}px`, opacity: 0, offset: 0.5 }, { height: "0px", opacity: 0 }], { duration: REVEAL, delay, easing: STANDARD, fill: "forwards" });
      run.current = next;
      next.onfinish = () => {
        setGone(true);
        settle();
        next.cancel();
      };
      next.oncancel = settle;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <div
      ref={(element) => {
        ref.current = element;
        elementRef?.(element);
      }}
      data-testid={testId}
      {...data}
      onBlur={
        onBlurOut
          ? (event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onBlurOut();
            }
          : undefined
      }
      style={{ order, minWidth: 0, ...style, ...(!open && gone ? { display: "none" } : null) }}
    >
      {children}
    </div>
  );
}

/* ── Hide ── */

const HIDE_LINK = (hovered: boolean, shown: boolean): CSSProperties => ({
  appearance: "none",
  background: "none",
  border: 0,
  margin: 0,
  padding: `0 ${space[1]}px`,
  minHeight: 24,
  font: "inherit",
  ...meta(400, hovered ? t.text : t.label),
  cursor: "pointer",
  opacity: shown ? 1 : 0,
  visibility: shown ? "visible" : "hidden",
  transition: `opacity ${BASE}ms ${STANDARD}, visibility 0s linear ${shown ? 0 : BASE}ms`,
});

/** Hide, at meta size in `t.label`: a real button while its section is empty; it fades out when the section fills. */
export function HideLink({ id, name }: { id: string; name: string }) {
  const scope = useHideScope();
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const phone = useIsPhone();
  if (!scope) return null;
  const shown = scope.all.find((section) => section.id === id)?.hideable ?? false;
  return (
    <button
      type="button"
      data-testid="hide-section"
      aria-label={HIDE_COPY.hideOne(name)}
      tabIndex={shown ? 0 : -1}
      aria-hidden={shown ? undefined : true}
      disabled={!shown}
      onClick={() => scope.press(id)}
      {...handlers}
      style={{ ...HIDE_LINK(state.hovered, shown), ...(phone ? { minHeight: 36 } : null), ...ring(state.focusVisible) }}
    >
      {HIDE_COPY.hide}
    </button>
  );
}

export interface HideSectionProps {
  id: string;
  children: ReactNode;
  /** The section draws Hide in its own head (`OptionalField` does): otherwise it sits at the section's top right. */
  inline?: boolean;
  /** Where the overlaid Hide sits from the section's top. */
  headTop?: number;
}

/** One section of a window. Needed ones never show Hide. Outside a scope it draws its children. */
export function HideSection({ id, children, inline = false, headTop = space[4] }: HideSectionProps) {
  const scope = useHideScope();
  const inset = useModalInset();
  const order = useRef(0);
  if (!scope) return <>{children}</>;
  const section = scope.all.find((candidate) => candidate.id === id);
  // A section the scope does not know yet (one that is joining) is drawn as it will be, in the same wrapper, so nothing remounts.
  if (!section) order.current = scope.all.length + 1;
  else if (!section.hidden) order.current = scope.position(id);
  const control = !section || section.needed ? null : <HideLink id={id} name={section.name} />;
  return (
    <SectionContext.Provider value={{ id, control }}>
      <Collapse
        open={!section?.hidden}
        order={order.current}
        delay={scope.delayOf(id)}
        elementRef={(element) => scope.register(id, element)}
        onBlurOut={() => scope.settle(id)}
        testId="hide-section-box"
        data-section={id}
        data-above={section?.above ? "true" : undefined}
        style={{ position: "relative", display: "flex", flexDirection: "column" }}
      >
        {children}
        {control && !inline ? <span style={{ position: "absolute", top: headTop, right: Math.max(inset - space[1], 0), zIndex: 1 }}>{control}</span> : null}
      </Collapse>
    </SectionContext.Provider>
  );
}

/* ── the button, and the row at the foot ── */

/** "Hide n optional": as wide as its words, centred, under the last needed or filled section; closes up at 0. */
export function HideButton({ inset: given }: { inset?: number } = {}) {
  const scope = useHideScope();
  const context = useModalInset();
  const inset = given ?? context;
  const phone = useIsPhone();
  if (!scope) return null;
  return (
    <Collapse open={scope.count > 0} order={scope.buttonPosition} testId="hide-button-box" style={{ display: "flex", justifyContent: "center", padding: `${space[2]}px ${inset}px` }}>
      <RecipeButton small phone={phone} data-testid="hide-optional" data-hide-button="" onClick={scope.pressAll}>
        {HIDE_COPY.hideAll(scope.count)}
      </RecipeButton>
    </Collapse>
  );
}

/** "Hidden · n", one button per hidden name in window order, then Show all. Nothing while nothing is hidden. */
export function HiddenRow({ inset: given }: { inset?: number } = {}) {
  const scope = useHideScope();
  const context = useModalInset();
  const inset = given ?? context;
  const phone = useIsPhone();
  const hidden = scope?.hidden ?? [];
  // While the row closes its names stay, so the words don't vanish before the height does.
  const last = useRef(hidden);
  if (hidden.length > 0) last.current = hidden;
  if (!scope) return null;
  const shown = hidden.length > 0 ? hidden : last.current;
  return (
    <Collapse open={hidden.length > 0} order={1_000_000} testId="hidden-row" style={{ padding: `${space[3]}px ${inset}px ${space[2]}px` }}>
      <div style={{ display: "flex", flexDirection: "column", gap: space[2], borderTop: `1px solid ${t.hairline}`, paddingTop: space[3] }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: space[3] }}>
          <span data-testid="hidden-head" style={meta(500, t.text2)}>
            {HIDE_COPY.hiddenHead(hidden.length)}
          </span>
          <TextLink phone={phone} onClick={scope.pressShowAll}>
            {HIDE_COPY.showAll}
          </TextLink>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: space[2] }}>
          {shown.map((section) => (
            <RecipeButton key={section.id} small phone={phone} data-hidden-name="" data-testid="hidden-name" aria-label={HIDE_COPY.bringBack(section.name)} onClick={() => scope.pressBack(section.id)}>
              {section.name}
            </RecipeButton>
          ))}
        </div>
      </div>
    </Collapse>
  );
}

export { useOptionalSections };

/**
 * A row list inside a window that has its own scope joins it: its rows become sections of the window's list, so the window has one
 * button and one Hidden row. Returns whether it joined (false: no scope round it, so it draws its own).
 */
export function useJoinScope(sections: readonly OptionalSectionSpec[], values: Readonly<Record<string, boolean>>): boolean {
  const scope = useHideScope();
  const owner = useId();
  const join = scope?.join;
  const leave = scope?.leave;
  const key = JSON.stringify([sections, values]);
  const held = useRef({ sections, values });
  held.current = { sections, values };
  useLayoutEffect(() => {
    join?.(owner, held.current.sections, held.current.values);
  }, [join, owner, key]);
  useLayoutEffect(() => () => leave?.(owner), [leave, owner]);
  return Boolean(scope);
}
