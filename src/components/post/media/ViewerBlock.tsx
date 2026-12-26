// ViewerBlock: the one block at the foot of every full screen viewer's item, below 768 (VW-01). The reference is
// design/reference/viewers/ ("The phone block").
//
// From the top down, 12 apart: the context line, the title, the meta line, two lines of the item's words, the pills. The comment box
// is pinned to the foot under them; as it grows with what is typed it rises over them, on the viewer's scrim. The comments
// themselves open in a sheet. A `decision` stands in place of the pills where a viewer asks for one (a suggestion's Use this).

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

import { useKeyboardInset } from "@/components/phone/useKeyboardInset";
import { MobileIcon } from "@/components/brand/MobileIcon";
import { useOffersOwnWork } from "@/components/social/useOwnWorkInBox";
import { TOUCH_MIN } from "@/lib/theme/density";
import { STANDARD } from "@/lib/theme/motion";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";

import { PICTURE_INK, PICTURE_SHADE, VIEWER_SCRIM } from "./shade";
import { CommentBox, type CommentBoxProps } from "./viewerControls";
import { VIEWER_COPY } from "./viewerCopy";
import { countOf, nameOf, type ViewerAction, type ViewerItemDescription } from "./viewerItem";
import { ms, noMotion } from "./viewerMotion";
import { ContextLine, TitleRow } from "./ViewerPanel";
import { BLOCK, COMMENT_BOX, VIEWER_PHONE, VIEWER_TIMING } from "./viewerRecipe";

const P = BLOCK.pills;
const F = COMMENT_BOX.foot;
/** The comment box at rest, with its room above and below: what the block leaves free at the foot. RP-08: and the line of Attach work under it. */
const FOOT = F.above + COMMENT_BOX.post.height + 2 * COMMENT_BOX.paddingY + F.below;

/** The label mono on the scrim, which is dark in both themes. */
const quiet = (size: number, line: number): CSSProperties => ({ margin: 0, fontFamily: DM_MONO, fontSize: size, lineHeight: `${line}px`, color: PICTURE_INK, opacity: 0.64 });

/** The item's words: two lines with an ellipsis, and a press opens the rest upwards (at most half the screen, scrolling inside). */
function Words({ current, onOver, children }: { current: boolean; /** How much taller than its two lines it is. */ onOver: (by: number) => void; children: ReactNode }) {
  const inner = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [natural, setNatural] = useState(0);
  const [clamped, setClamped] = useState(false);
  const [scrolls, setScrolls] = useState(false);
  const closedHeight = BLOCK.textLines * BLOCK.textLine;
  const limit = typeof window === "undefined" ? 400 : Math.round(window.innerHeight * VIEWER_PHONE.captionOpenMax);

  // Moving on closes it.
  if (open && !current) setOpen(false);

  // Measured once with nothing cut, then cut to its lines.
  useLayoutEffect(() => {
    if (inner.current) setNatural(inner.current.scrollHeight);
    setClamped(true);
  }, []);

  // Opening lifts the cut at once; closing cuts again when the height has settled.
  useEffect(() => {
    if (open) {
      setClamped(false);
      const wait = window.setTimeout(() => setScrolls(natural > limit), ms(VIEWER_TIMING.caption));
      return () => window.clearTimeout(wait);
    }
    setScrolls(false);
    const wait = window.setTimeout(() => setClamped(true), ms(VIEWER_TIMING.caption));
    return () => window.clearTimeout(wait);
  }, [open, natural, limit]);

  const fits = natural > 0 && natural <= closedHeight;
  const height = natural === 0 ? undefined : Math.min(natural, open ? limit : closedHeight);
  const over = open && height ? Math.max(0, height - closedHeight) : 0;
  useLayoutEffect(() => onOver(over), [over, onOver]);
  const toggle = () => {
    if (!fits) setOpen((was) => !was);
  };
  return (
    <div
      role="button"
      tabIndex={current ? 0 : -1}
      aria-expanded={open}
      aria-label={open ? VIEWER_COPY.closeCaption : VIEWER_COPY.openCaption}
      data-viewer-caption=""
      data-viewer-scroll={scrolls ? "" : undefined}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("a, [role='link'], button")) return;
        toggle();
      }}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        toggle();
      }}
      style={{ height, flexShrink: 0, overflowY: scrolls ? "auto" : "hidden", transition: noMotion() ? "none" : `height ${VIEWER_TIMING.caption}ms ${STANDARD}`, cursor: fits ? "default" : "pointer", touchAction: scrolls ? "pan-y" : undefined, outline: "none", fontFamily: FIGTREE, fontSize: BLOCK.textSize, lineHeight: `${BLOCK.textLine}px`, color: PICTURE_INK }}
    >
      <div ref={inner} data-viewer-clamped={clamped ? "" : undefined} style={clamped ? { display: "-webkit-box", WebkitLineClamp: BLOCK.textLines, WebkitBoxOrient: "vertical", overflow: "hidden" } : undefined}>
        {children}
      </div>
    </div>
  );
}

/** What can be done, in equal columns: the block's, and the foot of a session read whole (RP-07). */
export function Pills({ pills }: { pills: readonly ViewerAction[] }) {
  return (
    <div role="group" aria-label={VIEWER_COPY.actions} data-viewer-actions="" style={{ display: "grid", gridTemplateColumns: `repeat(${pills.length}, minmax(0, 1fr))`, gap: P.gap }}>
      {pills.map((pill) => {
        const count = countOf(pill);
        return (
          <button
            key={pill.key}
            type="button"
            aria-label={nameOf(pill)}
            title={nameOf(pill)}
            aria-pressed={pill.pressed}
            data-testid={pill.key}
            data-hit=""
            onClick={(event) => pill.onPress(event.currentTarget)}
            style={{ appearance: "none", border: 0, margin: 0, padding: 0, minWidth: 0, height: P.height, borderRadius: r.full, background: t.control, color: pill.pressed ? t.action : t.text, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, cursor: "pointer", fontFamily: FIGTREE, fontSize: P.countSize, fontWeight: P.countWeight }}
          >
            <MobileIcon name={pill.icon} size={P.icon} />
            {count !== null ? <span style={{ fontVariantNumeric: "tabular-nums" }}>{count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** The comment box at the foot, over the block once it is more than one line. It rides above the on-screen keyboard. */
function Foot({ current, ...box }: CommentBoxProps & { current: boolean }) {
  const [grown, setGrown] = useState(false);
  const keyboard = useKeyboardInset();
  const over = grown || (keyboard > 0 && current);
  return (
    <div data-viewer-foot="" style={{ position: "absolute", left: 0, right: 0, bottom: current ? keyboard : 0, boxSizing: "border-box", padding: `${F.above}px ${F.side}px ${F.below}px`, background: over ? VIEWER_SCRIM : "transparent", zIndex: 2 }}>
      <CommentBox {...box} onGrown={setGrown} />
    </div>
  );
}

export interface ViewerBlockProps {
  item: ViewerItemDescription;
  pills: readonly ViewerAction[];
  /** In place of the pills. */
  decision?: ReactNode;
  /** The comment box: where it posts, and what it says. Absent where there is nothing to comment on. */
  box?: CommentBoxProps | null;
  /** The item on screen; its neighbours are drawn too. */
  current: boolean;
  /** Drawn over the foot of what it is under (the Map, which fills the screen), on the shade, instead of below it. */
  over?: boolean;
}

/** Stands at the foot of a `position: relative` column. Its words, opened, take it up over the item, which keeps its place. */
export function ViewerBlock({ item, pills, decision, box, current, over = false }: ViewerBlockProps) {
  const { context, title, menu, meta, story } = item;
  const [grown, setGrown] = useState(0);
  const attaches = useOffersOwnWork();
  const place: CSSProperties = over ? { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: BLOCK.gap } : { position: "relative", marginTop: BLOCK.itemAbove - (grown > 0 ? grown + BLOCK.gap : 0), paddingTop: grown > 0 ? BLOCK.gap : 0, transition: noMotion() ? "none" : `margin-top ${VIEWER_TIMING.caption}ms ${STANDARD}, padding-top ${VIEWER_TIMING.caption}ms ${STANDARD}` };
  return (
    <>
      <div data-viewer-block="" data-viewer-rest="" style={{ ...place, zIndex: 1, flexShrink: 0, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: BLOCK.gap, paddingLeft: BLOCK.side, paddingRight: BLOCK.side, paddingBottom: BLOCK.gap + (box ? FOOT + (attaches ? TOUCH_MIN : 0) : 0), background: over || grown > 0 ? PICTURE_SHADE : "transparent", color: PICTURE_INK }}>
        {context ? <ContextLine context={context} style={quiet(BLOCK.contextSize, BLOCK.contextLine)} /> : null}
        {title ? (
          <TitleRow menu={menu} line={BLOCK.titleLine}>
            <h2 title={title} style={{ margin: 0, minWidth: 0, fontFamily: FIGTREE, fontSize: BLOCK.titleSize, lineHeight: `${BLOCK.titleLine}px`, fontWeight: BLOCK.titleWeight, color: PICTURE_INK, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: BLOCK.titleLines, overflow: "hidden", overflowWrap: "anywhere" }}>
              {title}
            </h2>
          </TitleRow>
        ) : null}
        {meta ? <p data-viewer-meta="" style={quiet(BLOCK.metaSize, BLOCK.metaLine)}>{meta}</p> : null}
        {story?.text ? <Words current={current} onOver={setGrown}>{story.text}</Words> : null}
        {decision ?? (pills.length > 0 ? <Pills pills={pills} /> : null)}
      </div>
      {box ? <Foot {...box} current={current} /> : null}
    </>
  );
}
