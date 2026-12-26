// ViewerPanel: the one panel of every full screen viewer, from 768 (VW-01). The reference is design/reference/viewers/ ("The panel").
//
// FOUR ZONES, 24 apart, in this order: what it is (the context line, the title, the meta line); its story (its words, its rows, its
// list), only when there is one; what you can do (icons only, between two rules); the conversation (the count, the comment box, the
// comments). It scrolls as one column in the frame's panel.
//
// THE SMOOTH CHANGE. Moving between items, the old lines of the first two zones fade out over the first half of the move and the new
// ones in over the second, so they never overlap, while their height eases from the old to the new and what is under them rides
// along. Under reduced motion everything changes at once.

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { MobileIcon } from "@/components/brand/MobileIcon";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { STANDARD } from "@/lib/theme/motion";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";
import { NumberBadge } from "@/pages/site/compose/tileRecipes";

import { VIEWER_COPY } from "./viewerCopy";
import { countOf, nameOf, type ViewerAction, type ViewerContext, type ViewerItemDescription, type ViewerListItem, type ViewerRow } from "./viewerItem";
import { noMotion } from "./viewerMotion";
import { PANEL, VIEWER_TIMING } from "./viewerRecipe";

const I = PANEL.identity;
const A = PANEL.actions;
const L = PANEL.list;

/** The rules inside the panel and at its left: visible on the card surface in both themes. */
export const PANEL_RULE = `${A.rule}px solid ${t.treeLine}`;

const mono = (size: number, line: number): CSSProperties => ({ margin: 0, fontFamily: DM_MONO, fontSize: size, lineHeight: `${line}px`, color: t.label });

/** RP-08: a part of the context line that is somewhere to go. With a modifier key it is the browser's own link. */
function PlaceLink({ words, href, onGo }: NonNullable<ViewerContext["link"]>) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <a
      href={href}
      data-viewer-place=""
      data-hit=""
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onGo(event.currentTarget);
      }}
      {...handlers}
      style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3, borderRadius: r.chip, outline: "none", ...ring(state.focusVisible) }}
    >
      {words}
    </a>
  );
}

/** The place's words, with the part of them that is a link drawn as one. */
function placeOf({ words, link }: ViewerContext): ReactNode {
  const at = link ? words.indexOf(link.words) : -1;
  if (!link || at < 0) return words;
  return (
    <>
      {words.slice(0, at)}
      <PlaceLink {...link} />
      {words.slice(at + link.words.length)}
    </>
  );
}

/** The context line, in the panel and in the phone's block: one line, cut with an ellipsis. */
export function ContextLine({ context, style }: { context: ViewerContext; style: CSSProperties }) {
  const face = (
    <>
      {/* The words say the number too. */}
      {context.badge ? (
        <span aria-hidden="true" style={{ display: "contents" }}>
          <NumberBadge>{context.badge}</NumberBadge>
        </span>
      ) : null}
      {/* A link in it keeps its touch area and its ring, which `hidden` would cut. */}
      <span style={{ minWidth: 0, overflow: context.link ? "clip" : "hidden", overflowClipMargin: context.link ? 14 : undefined, textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{placeOf(context)}</span>
    </>
  );
  const line: CSSProperties = { ...style, display: "flex", alignItems: "center", gap: I.badgeGap, minWidth: 0 };
  const { to } = context;
  if (!to)
    return (
      <p data-viewer-context="" title={context.words} style={line}>
        {face}
      </p>
    );
  return (
    <a
      href={to.href}
      data-viewer-context=""
      data-hit=""
      title={context.words}
      onClick={(event) => {
        event.preventDefault();
        to.onGo(event.currentTarget);
      }}
      style={{ ...line, textDecoration: "none" }}
    >
      {face}
    </a>
  );
}

/** The title, and its menu at the end of its first line. The menu's button is taller than the line, and takes no more room than it. */
export function TitleRow({ menu, line, children }: { menu?: ReactNode; line: number; children: ReactNode }) {
  if (!menu) return children;
  return (
    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: I.gap, minWidth: 0 }}>
      {children}
      <span data-viewer-menu="" style={{ flex: "none", height: line, display: "inline-flex", alignItems: "center" }}>
        {menu}
      </span>
    </div>
  );
}

function Rows({ rows }: { rows: readonly ViewerRow[] }) {
  const R = PANEL.rows;
  return (
    <dl data-viewer-rows="" style={{ display: "grid", gridTemplateColumns: `${R.label}px minmax(0, 1fr)`, columnGap: R.columnGap, rowGap: R.rowGap, margin: 0 }}>
      {rows.map((row) => (
        <div key={row.label} style={{ display: "contents" }}>
          <dt style={mono(R.labelSize, R.labelLine)}>{row.label}</dt>
          <dd style={{ margin: 0, minWidth: 0, minHeight: R.labelLine, display: "flex", flexWrap: "wrap", alignItems: "center", gap: R.pieceGap, fontFamily: FIGTREE, fontSize: R.valueSize, lineHeight: `${R.valueLine}px`, color: t.text }}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function List({ list }: { list: readonly ViewerListItem[] }) {
  return (
    <ul data-viewer-list="" style={{ listStyle: "none", margin: `0 -${L.paddingX}px`, padding: 0, display: "flex", flexDirection: "column", gap: L.gap }}>
      {list.map((item) => {
        const line: CSSProperties = { boxSizing: "border-box", width: "100%", display: "flex", alignItems: "center", gap: L.pieceGap, padding: `${L.paddingY}px ${L.paddingX}px`, borderRadius: L.radius, background: item.current ? t.control : "transparent", fontFamily: FIGTREE, fontSize: L.size, lineHeight: `${L.line}px`, color: item.current ? t.text : t.text2, textAlign: "left" };
        const face = (
          <>
            {item.badge ? <NumberBadge>{item.badge}</NumberBadge> : null}
            <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{item.words}</span>
          </>
        );
        return (
          <li key={item.key} aria-current={item.current || undefined}>
            {item.onPress ? (
              <button type="button" onClick={item.onPress} style={{ ...line, appearance: "none", border: 0, margin: 0, cursor: "pointer" }}>
                {face}
              </button>
            ) : (
              <div style={line}>{face}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Zones 1 and 2 of one item. */
function Lines({ item }: { item: ViewerItemDescription }) {
  const { context, title, menu, meta, story } = item;
  const rows = story?.rows ?? [];
  const list = story?.list ?? [];
  return (
    <>
      {context || title || meta ? (
        <div data-viewer-zone="identity" style={{ display: "flex", flexDirection: "column", gap: I.gap, minWidth: 0 }}>
          {context ? <ContextLine context={context} style={mono(I.contextSize, I.contextLine)} /> : null}
          {title || menu ? (
            <TitleRow menu={menu} line={I.titleLine}>
              <h2 style={{ margin: 0, minWidth: 0, fontFamily: FIGTREE, fontSize: I.titleSize, lineHeight: `${I.titleLine}px`, fontWeight: I.titleWeight, color: t.text, overflowWrap: "anywhere" }}>{title}</h2>
            </TitleRow>
          ) : null}
          {meta ? <p data-viewer-meta="" style={mono(I.metaSize, I.metaLine)}>{meta}</p> : null}
        </div>
      ) : null}
      {story?.text || rows.length > 0 || list.length > 0 ? (
        <div data-viewer-zone="story" style={{ display: "flex", flexDirection: "column", gap: PANEL.story.gap, minWidth: 0 }}>
          {story?.text ? (
            <div data-viewer-caption="" style={{ minWidth: 0, fontFamily: FIGTREE, fontSize: PANEL.story.textSize, lineHeight: `${PANEL.story.textLine}px`, color: t.text }}>
              {story.text}
            </div>
          ) : null}
          {rows.length > 0 ? <Rows rows={rows} /> : null}
          {list.length > 0 ? <List list={list} /> : null}
        </div>
      ) : null}
    </>
  );
}

/**
 * The item's lines, changing smoothly. While a move is under way both items' lines sit in one grid cell: the old fade out over the
 * first half, the new in over the second, and the block's height eases from the one to the other over the whole move.
 */
function PanelLines({ index, count, render }: { index: number; count: number; render: (at: number) => ReactNode }) {
  const [was, setWas] = useState<number | null>(null);
  const [shown, setShown] = useState(index);
  const block = useRef<HTMLDivElement | null>(null);
  const lines = useRef(new Map<number, HTMLDivElement>());
  const timer = useRef<number | undefined>(undefined);

  // A move: keep the old lines for the length of it (none under reduced motion).
  if (shown !== index) {
    setShown(index);
    setWas(noMotion() ? null : shown);
  }

  useLayoutEffect(() => {
    if (was === null) return;
    const box = block.current;
    const old = lines.current.get(was);
    const now = lines.current.get(index);
    if (!box || !old || !now) return;
    const time = VIEWER_TIMING.panel;
    const from = old.offsetHeight;
    const to = now.offsetHeight;
    box.animate?.([{ height: `${from}px` }, { height: `${to}px` }], { duration: time, easing: STANDARD });
    old.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: time / 2, easing: STANDARD, fill: "forwards" });
    now.animate?.([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: time, easing: STANDARD, fill: "both" });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setWas(null), time);
  }, [was, index]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const item = (at: number, old = false) => (
    <div
      key={at}
      ref={(el) => {
        if (el) lines.current.set(at, el);
        else lines.current.delete(at);
      }}
      data-viewer-lines={at}
      aria-hidden={old || undefined}
      inert={old}
      style={{ gridArea: "1 / 1", alignSelf: "start", display: "flex", flexDirection: "column", gap: PANEL.zoneGap, minWidth: 0 }}
    >
      {render(at)}
    </div>
  );
  return (
    <div ref={block} data-viewer-panel-lines="" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", overflow: was === null ? "visible" : "hidden" }}>
      {was !== null && was !== index && was < count ? item(was, true) : null}
      {item(index)}
    </div>
  );
}

/** Zone 3: equal columns across the panel between two rules, icons only. */
function Actions({ actions }: { actions: readonly ViewerAction[] }) {
  return (
    <div
      role="group"
      aria-label={VIEWER_COPY.actions}
      data-viewer-zone="actions"
      data-viewer-actions=""
      style={{ display: "grid", gridTemplateColumns: `repeat(${actions.length}, minmax(0, 1fr))`, marginLeft: -PANEL.side, marginRight: -PANEL.side, padding: `${A.inset}px ${PANEL.side}px`, borderTop: PANEL_RULE, borderBottom: PANEL_RULE }}
    >
      {actions.map((action) => {
        const count = countOf(action);
        return (
          <button
            key={action.key}
            type="button"
            aria-label={nameOf(action)}
            title={nameOf(action)}
            aria-pressed={action.pressed}
            data-testid={action.key}
            onClick={(event) => action.onPress(event.currentTarget)}
            style={{ appearance: "none", border: 0, margin: 0, padding: 0, minWidth: 0, minHeight: A.target, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: PANEL.rows.pieceGap, background: "transparent", color: action.pressed ? t.action : t.label, cursor: "pointer" }}
          >
            <MobileIcon name={action.icon} size={A.icon} />
            {count !== null ? <span style={{ fontFamily: DM_MONO, fontSize: A.countSize, lineHeight: "20px", fontVariantNumeric: "tabular-nums" }}>{count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

export interface ViewerPanelProps {
  index: number;
  count: number;
  /** What an item says. Asked for the item on screen, and for the one being left while the panel changes. */
  describe: (at: number) => ViewerItemDescription;
  actions: readonly ViewerAction[];
  /** `Comments`, in the viewer: the count, the comment box, the comments. Absent where the item has no conversation. */
  conversation?: ReactNode;
}

export function ViewerPanel({ index, count, describe, actions, conversation }: ViewerPanelProps) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: PANEL.zoneGap, minWidth: 0 }}>
      <PanelLines index={index} count={count} render={(at) => <Lines item={describe(at)} />} />
      {actions.length > 0 ? <Actions actions={actions} /> : null}
      {conversation ? (
        <div data-viewer-zone="conversation" data-viewer-comments="">
          {conversation}
        </div>
      ) : null}
    </div>
  );
}
