// SuggestionVersions: the step in its two versions, Current and Suggested, each marked against the step as it was when it was
// suggested (VW-02). Side by side on the desktop, each under its name; in tabs with a sideways swipe on the phone and in a stage too
// narrow for two, opening on Suggested. The words' box is the step viewer's: the notepad fill and edge.
//
// A version is as tall as its words, up to the room there is, and scrolls inside past that. Between the two tabs the height eases from
// the one to the other while they slide.

import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { MarkedText, kindWord } from "@/components/build/pieceParts";
import { PICTURE_INK } from "@/components/post/media/shade";
import { noMotion } from "@/components/post/media/viewerMotion";
import { STEP, SUGGESTION, VIEWER_PHONE, VIEWER_SWIPE, VIEWER_TIMING } from "@/components/post/media/viewerRecipe";
import { GroupChangeMarks } from "@/components/social/GroupEditor";
import type { StepVersion, SuggestionItem } from "@/lib/build/suggestionViewer";
import { USE_THIS_COPY } from "@/lib/build/useThis";
import { WORK_COPY } from "@/lib/social/work";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { STANDARD } from "@/lib/theme/motion";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";
import { NumberBadge, QUIET_LINE } from "@/pages/site/compose/tileRecipes";

import { useOverflow } from "../stepViewer/StepCard";
import { SUGGESTION_VIEWER_COPY } from "./suggestionViewerCopy";

const S = SUGGESTION;
const F = STEP.frame;

export type VersionName = "current" | "suggested";
const NAMES: readonly VersionName[] = ["current", "suggested"];
const WORD: Record<VersionName, string> = { current: USE_THIS_COPY.current, suggested: USE_THIS_COPY.column.suggestion };

/** Where the step is: "6", "Step 6". */
export interface VersionPlace {
  badge: string | null;
  name: string;
}

/** One version's card. `head`: the step's own line, where no name stands over the card. */
function VersionCard({ item, name, phone, head, live, maxHeight }: { item: SuggestionItem; name: VersionName; phone: boolean; head?: VersionPlace; live: boolean; maxHeight?: number | string }) {
  const size = phone ? S.phone : S.desktop;
  const version: StepVersion | null = item[name];
  const { el, over, end, read } = useOverflow();
  const fade = over && !end ? `linear-gradient(to bottom, black calc(100% - ${STEP.cardFade}px), transparent)` : undefined;
  const words: CSSProperties = { fontFamily: FIGTREE, fontSize: size.textSize, lineHeight: `${size.textLine}px` };
  return (
    <div
      {...(name === "suggested" ? { "data-viewer-media": "" } : null)}
      data-version-card=""
      style={{ display: "flex", flexDirection: "column", gap: S.phone.gap, boxSizing: "border-box", width: "100%", minHeight: 0, maxHeight, flex: "1 1 auto", padding: size.padding, borderRadius: S.radius, background: t.surface, color: t.text, overflow: "hidden" }}
    >
      {head ? (
        <div data-viewer-rest="" style={{ display: "flex", alignItems: "center", gap: S.desktop.nameGap, flexShrink: 0, minWidth: 0, fontFamily: FIGTREE, fontSize: S.name.size, lineHeight: `${S.name.line}px`, color: t.label }}>
          {head.badge ? <NumberBadge>{head.badge}</NumberBadge> : null}
          <span>{version ? `${head.name} · ${kindWord(version.type)}` : head.name}</span>
        </div>
      ) : null}
      <div
        ref={el}
        data-viewer-rest=""
        data-viewer-scroll="edge"
        {...(live ? { "data-viewer-item-scroll": "" } : null)}
        tabIndex={over && live ? 0 : undefined}
        role={over && live ? "group" : undefined}
        aria-label={over && live ? WORD[name] : undefined}
        onScroll={read}
        style={{ flex: "0 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", display: "flex", flexDirection: "column", gap: S.phone.gap, touchAction: over ? "pan-y" : "none", outlineOffset: 2, maskImage: fade, WebkitMaskImage: fade }}
      >
        {version && version.words.length > 0 ? (
          <div data-version-words="" style={{ flexShrink: 0, boxSizing: "border-box", padding: `${S.boxPaddingY}px ${S.boxPaddingX}px`, borderRadius: F.radius, background: t.notepad, boxShadow: `inset 0 0 0 ${F.rule}px ${t.notepadEdge}` }}>
            <MarkedText words={version.words} style={words} />
          </div>
        ) : null}
        {!version ? <p style={{ ...QUIET_LINE, flexShrink: 0 }}>{WORK_COPY.gone}</p> : null}
        {version?.facts && version.facts.length > 0 ? (
          <div data-version-facts="" style={{ flexShrink: 0 }}>
            <MarkedText words={version.facts} style={{ ...words, color: t.text2 }} />
          </div>
        ) : null}
        {name === "suggested" && item.tiles.length > 0 ? <GroupChangeMarks changes={item.tiles} snapshot={item.snapshot} /> : null}
      </div>
    </div>
  );
}

/** The desktop's two columns, with what the builder can do under them. */
export function VersionsBeside({ item, live, names = PICTURE_INK, children }: { item: SuggestionItem; live: boolean; /** RE-16: the names' ink where the stage isn't the viewer's dark one. */ names?: string; children?: ReactNode }) {
  const D = S.desktop;
  return (
    <div data-suggestion-stage="" style={{ width: "100%", maxWidth: 2 * D.columnMax + D.columnGap, maxHeight: "100%", minHeight: 0, display: "flex", flexDirection: "column", gap: D.groupGap }}>
      <div role="group" aria-label={SUGGESTION_VIEWER_COPY.versions} style={{ flex: "0 1 auto", minHeight: 0, display: "flex", gap: D.columnGap }}>
        {NAMES.map((name) => (
          <section key={name} data-version={name} aria-label={WORD[name]} style={{ flex: "1 1 0", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", gap: D.nameGap }}>
            <h3 data-viewer-rest="" style={{ margin: 0, flexShrink: 0, fontFamily: DM_MONO, fontWeight: 400, fontSize: S.name.size, lineHeight: `${S.name.line}px`, color: names, opacity: names === PICTURE_INK ? 0.64 : 1 }}>{WORD[name]}</h3>
            <VersionCard item={item} name={name} phone={false} live={live} />
          </section>
        ))}
      </div>
      {children}
    </div>
  );
}

function Tab({ name, chosen, id, panel, onChoose, onKeyDown }: { name: VersionName; chosen: boolean; id: string; panel: string; onChoose: () => void; onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void }) {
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
      {WORD[name]}
    </button>
  );
}

/** The two versions in tabs. A sideways drag follows the finger and settles on the nearer one; up and down stay the viewer's. */
export function VersionsInTabs({ item, place, phone, live, children }: { item: SuggestionItem; place: VersionPlace; phone: boolean; live: boolean; children?: ReactNode }) {
  const base = useId();
  const [chosen, setChosen] = useState<VersionName>("suggested");
  const [drag, setDrag] = useState<number | null>(null);
  const press = useRef<{ x: number; y: number; sideways: boolean | null } | null>(null);
  const room = useRef<HTMLDivElement | null>(null);
  const panels = useRef<Record<VersionName, HTMLDivElement | null>>({ current: null, suggested: null });
  const [limit, setLimit] = useState(0);
  const [height, setHeight] = useState(0);
  const at = NAMES.indexOf(chosen);

  // The room there is, and how tall the chosen version is in it: read again whenever either changes size.
  useLayoutEffect(() => {
    const read = () => {
      setLimit(room.current?.clientHeight ?? 0);
      setHeight(panels.current[chosen]?.offsetHeight ?? 0);
    };
    read();
    if (typeof ResizeObserver === "undefined") return;
    const seen = new ResizeObserver(read);
    for (const el of [room.current, panels.current.current, panels.current.suggested]) if (el) seen.observe(el);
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
    const past = (at === 0 && dx > 0) || (at === NAMES.length - 1 && dx < 0);
    setDrag(past ? Math.sign(dx) * Math.min(VIEWER_PHONE.endGive, Math.abs(dx) * 0.4) : dx);
  };
  const settle = (dx: number) => {
    const from = press.current;
    press.current = null;
    setDrag(null);
    if (!from?.sideways || Math.abs(dx) < VIEWER_SWIPE) return;
    setChosen(NAMES[Math.max(0, Math.min(NAMES.length - 1, at + (dx < 0 ? 1 : -1)))]);
  };
  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = event.key === "ArrowRight" || event.key === "End" ? 1 : event.key === "ArrowLeft" || event.key === "Home" ? 0 : null;
    if (next === null) return;
    // The tabs' own keys: Left and Right on the desktop move the viewer everywhere else.
    event.preventDefault();
    event.stopPropagation();
    setChosen(NAMES[next]);
    event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus({ preventScroll: true });
  };
  const eased = (property: string) => (drag !== null || noMotion() ? "none" : `${property} ${VIEWER_TIMING.slide}ms ${STANDARD}`);
  const T = S.tabs;
  return (
    <div
      data-suggestion-stage=""
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => settle(press.current ? event.clientX - press.current.x : 0)}
      onPointerCancel={() => settle(0)}
      style={{ flex: "1 1 0", width: "100%", height: phone ? undefined : "100%", minHeight: 0, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: S.phone.gap }}
    >
      <div role="tablist" aria-label={SUGGESTION_VIEWER_COPY.versions} data-viewer-rest="" style={{ position: "relative", flexShrink: 0, display: "flex", padding: T.inset, borderRadius: r.full, background: t.surface }}>
        <span aria-hidden="true" style={{ position: "absolute", top: T.inset, left: T.inset, width: `calc(50% - ${T.inset}px)`, height: T.height, borderRadius: r.full, background: t.control, boxShadow: `inset 0 0 0 1px ${t.hairline}`, transform: `translateX(${at * 100}%)`, transition: eased("transform") }} />
        {NAMES.map((name) => (
          <Tab key={name} name={name} chosen={name === chosen} id={`${base}-${name}-tab`} panel={`${base}-${name}`} onChoose={() => setChosen(name)} onKeyDown={onTabKey} />
        ))}
      </div>
      <div ref={room} style={{ flex: "1 1 0", minHeight: 0 }}>
        <div style={{ overflow: "hidden", borderRadius: S.radius, height: height > 0 ? height : undefined, transition: eased("height") }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: S.phone.gap, transform: `translateX(calc(${-at * 100}% - ${at * S.phone.gap}px + ${drag ?? 0}px))`, transition: eased("transform") }}>
            {NAMES.map((name) => (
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
                <VersionCard item={item} name={name} phone={phone} head={place} live={live && name === chosen} maxHeight={limit > 0 ? limit : undefined} />
              </div>
            ))}
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
