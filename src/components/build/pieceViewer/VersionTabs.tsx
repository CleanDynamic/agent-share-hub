// VersionTabs: one step's two versions in tabs, for the suggestion viewer (VW-02) and the rebuild viewer (VW-06), on the phone and in a
// stage too narrow for two side by side. Each viewer draws its own card.
//
// A version is as tall as its words, up to the room there is, and scrolls inside past that. Between the two tabs the height eases from
// the one to the other while they slide.

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { noMotion } from "@/components/post/media/viewerMotion";
import { SUGGESTION, VIEWER_PHONE, VIEWER_SWIPE, VIEWER_TIMING } from "@/components/post/media/viewerRecipe";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { STANDARD } from "@/lib/theme/motion";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

const S = SUGGESTION;

function Tab({ words, chosen, id, panel, onChoose, onKeyDown }: { words: string; chosen: boolean; id: string; panel: string; onChoose: () => void; onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      role="tab"
      id={id}
      aria-selected={chosen}
      aria-controls={panel}
      tabIndex={chosen ? 0 : -1}
      data-hit=""
      onClick={onChoose}
      onKeyDown={onKeyDown}
      {...handlers}
      style={{ appearance: "none", border: 0, margin: 0, padding: 0, flex: "1 1 0", minWidth: 0, height: S.tabs.height, borderRadius: r.full, position: "relative", background: "transparent", color: chosen ? t.text : t.label, fontFamily: FIGTREE, fontSize: S.tabs.size, fontWeight: S.tabs.weight, cursor: "pointer", ...ring(state.focusVisible) }}
    >
      {words}
    </button>
  );
}

export interface VersionTabsProps<N extends string> {
  /** The two, in order: the second is the one it opens on. */
  names: readonly [N, N];
  words: Record<N, string>;
  /** The tabs' name: "Two versions of the step". */
  label: string;
  phone: boolean;
  /** The item is the one on screen. */
  live: boolean;
  card: (name: N, how: { live: boolean; maxHeight?: number }) => ReactNode;
  /** Under the versions. */
  children?: ReactNode;
}

/** The two versions in tabs. A sideways drag follows the finger and settles on the nearer one; up and down stay the viewer's. */
export function VersionTabs<N extends string>({ names, words, label, phone, live, card, children }: VersionTabsProps<N>) {
  const base = useId();
  const [chosen, setChosen] = useState<N>(names[1]);
  const [drag, setDrag] = useState<number | null>(null);
  const press = useRef<{ x: number; y: number; sideways: boolean | null } | null>(null);
  const room = useRef<HTMLDivElement | null>(null);
  const panels = useRef<Partial<Record<N, HTMLDivElement | null>>>({});
  const [limit, setLimit] = useState(0);
  const [height, setHeight] = useState(0);
  const at = names.indexOf(chosen);

  // The room there is, and how tall the chosen version is in it: read again whenever either changes size.
  useLayoutEffect(() => {
    const read = () => {
      setLimit(room.current?.clientHeight ?? 0);
      setHeight(panels.current[chosen]?.offsetHeight ?? 0);
    };
    read();
    if (typeof ResizeObserver === "undefined") return;
    const seen = new ResizeObserver(read);
    for (const el of [room.current, ...Object.values<HTMLDivElement | null>(panels.current)]) if (el) seen.observe(el);
    return () => seen.disconnect();
  }, [chosen]);

  const onPointerDown = (event: ReactPointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    press.current = { x: event.clientX, y: event.clientY, sideways: null };
  };
  const onPointerMove = (event: ReactPointerEvent) => {
    const from = press.current;
    if (!from) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (from.sideways === null) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < VIEWER_PHONE.dragStart) return;
      from.sideways = Math.abs(dx) > Math.abs(dy);
    }
    if (!from.sideways) return;
    const past = (at === 0 && dx > 0) || (at === names.length - 1 && dx < 0);
    setDrag(past ? Math.sign(dx) * Math.min(VIEWER_PHONE.endGive, Math.abs(dx) * 0.4) : dx);
  };
  const settle = (dx: number) => {
    const from = press.current;
    press.current = null;
    setDrag(null);
    if (!from?.sideways || Math.abs(dx) < VIEWER_SWIPE) return;
    setChosen(names[Math.max(0, Math.min(names.length - 1, at + (dx < 0 ? 1 : -1)))]);
  };
  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = event.key === "ArrowRight" || event.key === "End" ? 1 : event.key === "ArrowLeft" || event.key === "Home" ? 0 : null;
    if (next === null) return;
    // The tabs' own keys: Left and Right on the desktop move the viewer everywhere else.
    event.preventDefault();
    event.stopPropagation();
    setChosen(names[next]);
    event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus({ preventScroll: true });
  };
  const eased = (property: string) => (drag !== null || noMotion() ? "none" : `${property} ${VIEWER_TIMING.slide}ms ${STANDARD}`);
  const T = S.tabs;
  return (
    <div
      data-versions-stage=""
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => settle(press.current ? event.clientX - press.current.x : 0)}
      onPointerCancel={() => settle(0)}
      style={{ flex: "1 1 0", width: "100%", height: phone ? undefined : "100%", minHeight: 0, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: S.phone.gap }}
    >
      <div role="tablist" aria-label={label} data-viewer-rest="" style={{ position: "relative", flexShrink: 0, display: "flex", padding: T.inset, borderRadius: r.full, background: t.surface }}>
        <span aria-hidden="true" style={{ position: "absolute", top: T.inset, left: T.inset, width: `calc(50% - ${T.inset}px)`, height: T.height, borderRadius: r.full, background: t.control, boxShadow: `inset 0 0 0 1px ${t.hairline}`, transform: `translateX(${at * 100}%)`, transition: eased("transform") }} />
        {names.map((name) => (
          <Tab key={name} words={words[name]} chosen={name === chosen} id={`${base}-${name}-tab`} panel={`${base}-${name}`} onChoose={() => setChosen(name)} onKeyDown={onTabKey} />
        ))}
      </div>
      <div ref={room} style={{ flex: "1 1 0", minHeight: 0 }}>
        <div style={{ overflow: "hidden", borderRadius: S.radius, height: height > 0 ? height : undefined, transition: eased("height") }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: S.phone.gap, transform: `translateX(calc(${-at * 100}% - ${at * S.phone.gap}px + ${drag ?? 0}px))`, transition: eased("transform") }}>
            {names.map((name) => (
              <div
                key={name}
                ref={(el) => {
                  panels.current[name] = el;
                }}
                role="tabpanel"
                id={`${base}-${name}`}
                aria-labelledby={`${base}-${name}-tab`}
                data-version={name}
                inert={name !== chosen}
                style={{ flex: "0 0 100%", minWidth: 0, display: "flex" }}
              >
                {card(name, { live: live && name === chosen, maxHeight: limit > 0 ? limit : undefined })}
              </div>
            ))}
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
