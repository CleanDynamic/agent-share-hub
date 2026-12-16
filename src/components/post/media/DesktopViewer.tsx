// DesktopViewer: the picture viewer from 768 (PV-04). The reference is design/reference/picture-viewer/ (desktop film, pictures
// `desktop-*.jpg`, README Desktop section). X's media viewer on desktop is the model.
//
// THE STAGE is the screen less the 400 panel on the right, on the scrim. Each picture is centred in it and fitted to the stage less
// 88 at the sides and 64 at the top and the bottom, with its ALT badge 8 in from its top left. The round Close sits at 16, 16; the
// round previous and next at the middle of each side of the stage, each hidden at its end; "2 / 5" on the picture shade at the
// stage's top centre. Left and Right move (not while typing, and not inside the Map, which keeps its own keys). Moving, the picture
// slides out to the left and the next comes in from the right.
//
// THE PANEL is the page's card surface with a 1 px left rule in the page's divider colour, padding 24, scrolling as one column:
// the builder's byline, the item's caption (the post's own paragraphs, 17 on 24, in full), its "From step n" line, the action bar
// (Rebuild, Like, Save and Share spread evenly between two rules: no Comment, because the comments are right under it), and the
// build's comments section, its heading lined up with the caption.
//
// THE SMOOTH CHANGE. Moving between items, the old lines fade out over the first half of the move and the new ones in over the
// second, so they never overlap, while the block's height eases from the old to the new and the bar and the comments ride along.
// Under reduced motion everything changes at once.
//
// THE MAP (PV-05) is the last item: the build page's own Map card (`MomentMap`: Start, Expand all, the legend line and the Map) on
// the card surface, 48 in from the stage's sides, 72 from its top and 32 from its bottom, scrolling inside. A click picks a tile,
// which the Map rings; a double click opens the step's window above the viewer, and Escape closes that first. While focus is in
// the Map, the arrow keys are the Map's.
//
// OPEN AND CLOSE. The picture grows from its place on the page; Close or Escape fades the viewer, and focus goes back to the
// picture pressed (MediaViewer's `onCloseAutoFocus`).

import * as Dialog from "@radix-ui/react-dialog";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Glyph, type GlyphName } from "@/components/brand/Glyph";
import { MobileIcon } from "@/components/brand/MobileIcon";
import type { MobileIconName } from "@/components/brand/mobileIcons";
import { stillFor } from "@/components/gallery/cardMedia";
import type { GalleryMedia } from "@/lib/build";
import { PostBody, StepLine } from "@/components/post/PostBody";
import { postType } from "@/components/post/postType";
import type { PostBlock } from "@/lib/build/thread";
import type { ViewerBuildItem, ViewerPictureItem } from "@/lib/post/viewerItems";
import { prefersReducedMotion, STANDARD } from "@/lib/theme/motion";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";

import { AltSheet } from "./AltSheet";
import { badgeStyle, tileKind, tileLabel } from "./GridTile";
import type { ViewerBuildValue } from "./MediaViewer";
import { PICTURE_INK, PICTURE_SHADE, VIEWER_SCRIM } from "./shade";
import { useViewerActions, type ViewerActions } from "./useViewerActions";
import { VIEWER_ALT_INSET, VIEWER_CLOSE_INSET, VIEWER_DESKTOP, VIEWER_ROUND, VIEWER_ROUND_ICON, VIEWER_TIMING } from "./viewerRecipe";
import type { BuildViewerRequest } from "./viewerRequest";

export const DESKTOP_VIEWER_COPY = {
  title: "Pictures",
  close: "Close",
  previous: "Previous picture",
  next: "Next picture",
  panel: "The post",
  actions: "Actions",
  rebuild: "Rebuild",
  like: "Like",
  unlike: "Unlike",
  save: "Save",
  unsave: "Unsave",
  share: "Share",
  mapLabel: "The build's Map",
} as const;

const D = VIEWER_DESKTOP;
const noMotion = () => prefersReducedMotion();
const ms = (n: number) => (noMotion() ? 0 : n);
/** How far a picture travels as it slides out or in: a third of the stage, as the reference film moves it. */
const SLIDE_SHARE = 0.35;

/** Whether a key press belongs to something else: a field being typed in, or the Map with its own arrow keys. */
export function keyIsElsewhere(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el?.closest) return false;
  return Boolean(el.closest("textarea, input, select, [contenteditable='true'], [data-viewer-map]"));
}

/* ── The round buttons ───────────────────────────────────────────────────────────────────────────────────────────── */

const roundStyle: CSSProperties = {
  position: "absolute",
  width: VIEWER_ROUND,
  height: VIEWER_ROUND,
  padding: 0,
  boxSizing: "border-box",
  borderRadius: 999,
  border: 0,
  background: PICTURE_SHADE,
  color: PICTURE_INK,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  zIndex: 2,
};

function Round({ label, glyph, onPress, style }: { label: string; glyph: GlyphName; onPress: () => void; style: CSSProperties }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onPress} style={{ ...roundStyle, ...style }}>
      <Glyph name={glyph} size={VIEWER_ROUND_ICON} color="currentColor" />
    </button>
  );
}

/* ── The stage ───────────────────────────────────────────────────────────────────────────────────────────────────── */

/** One picture or video, the whole original, contained (never the crop), fitted to the stage less the recipe's room. */
function Picture({ item, request, index, count, onAlt }: { item: ViewerPictureItem; request: BuildViewerRequest; index: number; count: number; onAlt: (from: HTMLElement, alt: string) => void }) {
  const kind = tileKind(item.media);
  const label = tileLabel(item.attrs.alt, kind, index, count);
  const still = useMemo(() => (item.media && (kind !== "video" || item.media.poster_path) ? stillFor(request.srcByPath, item.media) : null), [item, kind, request.srcByPath]);
  const video = kind === "video" && item.media ? (request.srcByPath.get(item.media.path) ?? null) : null;
  /* The stage less the recipe's room: the screen less the panel and the sides, and less the top and the bottom. */
  const fit: CSSProperties = { maxWidth: `calc(100vw - ${D.panelWidth + 2 * D.stageSide}px)`, maxHeight: `calc(100dvh - ${2 * D.stageEnd}px)`, objectFit: "contain", display: "block" };
  const alt = item.attrs.alt;
  return (
    <div data-viewer-picture="" style={{ position: "relative", display: "flex", maxWidth: "100%", maxHeight: "100%" }}>
      {video ? (
        <video src={video} poster={still ?? undefined} controls playsInline aria-label={label} data-viewer-media="" style={fit} />
      ) : still ? (
        <img src={still} alt={label} draggable={false} data-viewer-media="" style={fit} />
      ) : (
        <span role="img" aria-label={label} data-viewer-media="" />
      )}
      {alt.trim() ? (
        <button
          type="button"
          aria-label="Image description"
          data-badge="alt"
          onClick={(event) => onAlt(event.currentTarget, alt)}
          style={{ ...badgeStyle, position: "absolute", left: VIEWER_ALT_INSET, top: VIEWER_ALT_INSET, cursor: "pointer", zIndex: 2 }}
        >
          ALT
        </button>
      ) : null}
    </div>
  );
}

/** Where a picture sits in the stage: centred, the recipe's room at the sides and at the top and the bottom. */
const PICTURE_ROOM: CSSProperties = { position: "absolute", inset: `${D.stageEnd}px ${D.stageSide}px`, display: "flex", alignItems: "center", justifyContent: "center" };

/** PV-05: the Map item is the build page's Map card, on the card surface with the card radius, scrolling inside. */
const MAP_CARD: CSSProperties = { position: "absolute", top: D.mapTop, bottom: D.mapBottom, left: D.mapSide, right: D.mapSide, boxSizing: "border-box", padding: D.mapPadding, background: t.surface, borderRadius: r.card, overflow: "auto", overscrollBehavior: "contain" };

/* ── The panel ───────────────────────────────────────────────────────────────────────────────────────────────────── */

/** The post's words in the panel's caption type: 17 on 24, in the page's text colour. */
const CAPTION_SCALE = (() => {
  const base = postType(false);
  const caption: CSSProperties = { fontSize: D.captionSize, lineHeight: `${D.captionLine}px`, color: t.text };
  return { ...base, body: { ...base.body, ...caption }, small: { ...base.small, ...caption } };
})();

const EMPTY_MEDIA: ReadonlyMap<string, GalleryMedia> = new Map();
const EMPTY_SRC = new Map<string, string>();

/** What an item says in the panel: its caption's blocks and its step. The Map's caption is the build's head line. */
function linesOf(item: ViewerBuildItem): { caption: PostBlock[]; step: string | null } {
  if (item.kind === "map") return { caption: item.head ? [{ type: "paragraph", content: [{ type: "text", text: item.head }] }] : [], step: null };
  return { caption: item.caption, step: item.step };
}

/** One item's lines: the byline, the caption and the step line. */
function Lines({ item, byline, lineRef, index }: { item: ViewerBuildItem; byline: ReactNode; lineRef: (el: HTMLDivElement | null) => void; index: number }) {
  const { caption, step } = linesOf(item);
  return (
    <div ref={lineRef} data-viewer-lines={index} style={{ gridArea: "1 / 1", alignSelf: "start", display: "flex", flexDirection: "column", minWidth: 0 }}>
      {byline}
      {caption.length > 0 ? (
        <div data-viewer-caption="" style={{ marginTop: byline ? D.captionBelow : 0, minWidth: 0 }}>
          <PostBody post={{ content: caption }} mediaById={EMPTY_MEDIA} srcByPath={EMPTY_SRC} phone={false} scale={CAPTION_SCALE} />
        </div>
      ) : null}
      {step ? (
        <div data-viewer-step="" style={{ marginTop: D.stepBelow, display: "flex" }}>
          <StepLine step={step} phone={false} />
        </div>
      ) : null}
    </div>
  );
}

function BarButton({ label, icon, count, noun, pressed, onPress, testId }: { label: string; icon: MobileIconName; count?: number | null; noun?: readonly [string, string]; pressed?: boolean; onPress: () => void; testId: string }) {
  const shown = typeof count === "number" && count > 0 ? count : null;
  const name = shown !== null && noun ? `${label}, ${shown} ${shown === 1 ? noun[0] : noun[1]}` : label;
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={pressed}
      data-testid={testId}
      onClick={onPress}
      style={{ appearance: "none", border: 0, margin: 0, padding: "0 8px", minWidth: D.barTarget, minHeight: D.barTarget, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, background: "transparent", color: pressed ? t.action : t.label, cursor: "pointer" }}
    >
      <MobileIcon name={icon} size={D.barIcon} />
      {shown !== null ? <span style={{ fontFamily: DM_MONO, fontSize: D.barCount, lineHeight: "20px", fontVariantNumeric: "tabular-nums" }}>{shown}</span> : null}
    </button>
  );
}

/** The action bar: Rebuild, Like, Save and Share spread evenly across the panel between two rules. No Comment: the comments follow. */
function ActionBar({ actions }: { actions: ViewerActions }) {
  return (
    <div
      role="group"
      aria-label={DESKTOP_VIEWER_COPY.actions}
      data-viewer-actions=""
      style={{ display: "flex", alignItems: "center", justifyContent: "space-around", marginTop: D.barBelow, marginLeft: -D.panelPadding, marginRight: -D.panelPadding, padding: `${D.barInset}px ${D.panelPadding}px`, borderTop: `${D.rule}px solid ${t.hairline}`, borderBottom: `${D.rule}px solid ${t.hairline}` }}
    >
      <BarButton label={DESKTOP_VIEWER_COPY.rebuild} icon="rebuild" count={actions.rebuildCount} noun={["rebuild", "rebuilds"]} onPress={actions.onRebuild} testId="viewer-rebuild" />
      <BarButton label={actions.liked ? DESKTOP_VIEWER_COPY.unlike : DESKTOP_VIEWER_COPY.like} icon={actions.liked ? "heartf" : "heart"} count={actions.likes} noun={["like", "likes"]} pressed={actions.liked} onPress={actions.onLike} testId="viewer-like" />
      <BarButton label={actions.saved ? DESKTOP_VIEWER_COPY.unsave : DESKTOP_VIEWER_COPY.save} icon={actions.saved ? "savef" : "save"} pressed={actions.saved} onPress={actions.onSave} testId="viewer-save" />
      <BarButton label={DESKTOP_VIEWER_COPY.share} icon="share" onPress={actions.onShare} testId="viewer-share" />
    </div>
  );
}

/**
 * The item's lines, changing smoothly. While a move is under way both items' lines sit in one grid cell: the old fade out over the
 * first half, the new in over the second, and the block's height eases from the one to the other over the whole move.
 */
function PanelLines({ items, index, byline }: { items: readonly ViewerBuildItem[]; index: number; byline: ReactNode }) {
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

  const keep = (at: number) => (el: HTMLDivElement | null) => {
    if (el) lines.current.set(at, el);
    else lines.current.delete(at);
  };
  return (
    <div ref={block} data-viewer-panel-lines="" style={{ display: "grid", overflow: was === null ? "visible" : "hidden" }}>
      {was !== null && items[was] ? <Lines key={was} item={items[was]} byline={byline} lineRef={keep(was)} index={was} /> : null}
      <Lines key={index} item={items[index]} byline={byline} lineRef={keep(index)} index={index} />
    </div>
  );
}

/* ── The viewer ──────────────────────────────────────────────────────────────────────────────────────────────────── */

export function DesktopViewer({ request, build, onClose, renderMap, registerClose }: { request: BuildViewerRequest; build: ViewerBuildValue | null; onClose: () => void; renderMap?: () => ReactNode; registerClose?: (close: (() => void) | null) => void }) {
  const items = request.items;
  const count = items.length;
  const [index, setIndex] = useState(() => Math.max(0, Math.min(count - 1, request.index)));
  const [leaving, setLeaving] = useState<{ at: number; dir: 1 | -1 } | null>(null);
  const [altFrom, setAltFrom] = useState<{ el: HTMLElement; alt: string } | null>(null);
  const [closing, setClosing] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  const stage = useRef<HTMLDivElement | null>(null);
  const panel = useRef<HTMLElement | null>(null);
  const slides = useRef(new Map<number, HTMLDivElement>());
  const leaveTimer = useRef<number | undefined>(undefined);
  const actions = useViewerActions(request, build);

  const go = useCallback(
    (by: -1 | 1) => {
      const next = Math.max(0, Math.min(count - 1, index + by));
      if (next === index) return;
      if (!noMotion()) {
        setLeaving({ at: index, dir: by });
        window.clearTimeout(leaveTimer.current);
        leaveTimer.current = window.setTimeout(() => setLeaving(null), VIEWER_TIMING.slide);
      }
      setIndex(next);
    },
    [count, index],
  );
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  /* The slide: the old picture out to the left, the next in from the right (the other way going back). */
  useLayoutEffect(() => {
    if (!leaving) return;
    const width = stage.current?.clientWidth ?? 0;
    const travel = width * SLIDE_SHARE * leaving.dir;
    const timing = { duration: VIEWER_TIMING.slide, easing: STANDARD, fill: "forwards" as const };
    slides.current.get(leaving.at)?.animate?.([{ transform: "none", opacity: 1 }, { transform: `translateX(${-travel}px)`, opacity: 0 }], timing);
    slides.current.get(index)?.animate?.([{ transform: `translateX(${travel}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], timing);
  }, [leaving, index]);

  /* Opening: the scrim and the panel fade in, and the picture grows from its place on the page to its place here. */
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (opened.current) return;
    opened.current = true;
    if (noMotion()) return;
    const timing = { duration: VIEWER_TIMING.open, easing: STANDARD };
    root.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], timing);
    panel.current?.animate?.([{ transform: "translateX(40px)", opacity: 0 }, { transform: "none", opacity: 1 }], timing);
    const media = slides.current.get(index)?.querySelector<HTMLElement>("[data-viewer-media]");
    const from = request.returnTo?.getBoundingClientRect();
    const to = media?.getBoundingClientRect();
    if (!media || !from || !to || to.width === 0 || from.width === 0) return;
    const scale = from.width / to.width;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    media.animate?.([{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: "none" }], timing);
    // Once, as the viewer opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Closing: the viewer fades, then closes; focus goes back to the picture pressed. */
  const fadeClose = useCallback(() => {
    if (closing) return;
    setClosing(true);
    if (noMotion()) return onClose();
    root.current?.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: VIEWER_TIMING.open, easing: STANDARD, fill: "forwards" });
    window.setTimeout(onClose, ms(VIEWER_TIMING.open));
  }, [closing, onClose]);
  useEffect(() => {
    registerClose?.(fadeClose);
    return () => registerClose?.(null);
  }, [registerClose, fadeClose]);

  const keep = (at: number) => (el: HTMLDivElement | null) => {
    if (el) slides.current.set(at, el);
    else slides.current.delete(at);
  };
  const drawn = leaving && leaving.at !== index ? [leaving.at, index] : [index];
  const current = items[index];
  const stageRight = D.panelWidth;

  return (
    <div
      ref={root}
      data-viewer-layout-desktop=""
      onKeyDown={(event) => {
        if (keyIsElsewhere(event.target)) return;
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          go(-1);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          go(1);
        }
      }}
      style={{ position: "absolute", inset: 0, background: VIEWER_SCRIM, pointerEvents: closing ? "none" : undefined }}
    >
      <Dialog.Title style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", margin: 0 }}>{DESKTOP_VIEWER_COPY.title}</Dialog.Title>
      <div ref={stage} data-viewer-stage="" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: stageRight, overflow: "hidden" }}>
        <div data-viewer-current={index} data-viewer-item={current?.kind === "map" ? "map" : "picture"} style={{ position: "absolute", inset: 0 }}>
          {drawn.map((at) => {
            const item = items[at];
            const live = at === index;
            return (
              <div
                key={at}
                ref={keep(at)}
                data-viewer-slide={at}
                aria-hidden={live ? undefined : true}
                inert={!live}
                style={{ position: "absolute", inset: 0, pointerEvents: live ? undefined : "none" }}
              >
                {item.kind === "map" ? (
                  <section aria-label={DESKTOP_VIEWER_COPY.mapLabel} data-viewer-map="" style={MAP_CARD}>
                    {renderMap?.()}
                  </section>
                ) : (
                  <div style={PICTURE_ROOM}>
                    <Picture item={item} request={request} index={at} count={count} onAlt={(el, alt) => setAltFrom({ el, alt })} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {count > 1 ? (
          <span
            data-viewer-count=""
            style={{ position: "absolute", top: D.counterTop, left: "50%", transform: "translateX(-50%)", padding: "6px 12px", borderRadius: 999, background: PICTURE_SHADE, color: PICTURE_INK, fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", fontVariantNumeric: "tabular-nums", zIndex: 2 }}
          >
            {`${index + 1} / ${count}`}
          </span>
        ) : null}
        {index > 0 ? <Round label={DESKTOP_VIEWER_COPY.previous} glyph="chevl" onPress={() => go(-1)} style={{ left: VIEWER_CLOSE_INSET, top: "50%", marginTop: -VIEWER_ROUND / 2 }} /> : null}
        {index < count - 1 ? <Round label={DESKTOP_VIEWER_COPY.next} glyph="chev" onPress={() => go(1)} style={{ right: VIEWER_CLOSE_INSET, top: "50%", marginTop: -VIEWER_ROUND / 2 }} /> : null}
      </div>
      <button type="button" aria-label={DESKTOP_VIEWER_COPY.close} title={DESKTOP_VIEWER_COPY.close} onClick={fadeClose} style={{ ...roundStyle, top: VIEWER_CLOSE_INSET, left: VIEWER_CLOSE_INSET, zIndex: 3 }}>
        <Glyph name="x" size={VIEWER_ROUND_ICON} color="currentColor" />
      </button>
      <aside
        ref={panel}
        aria-label={DESKTOP_VIEWER_COPY.panel}
        data-viewer-panel=""
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, width: D.panelWidth, boxSizing: "border-box", padding: D.panelPadding, background: t.surface, borderLeft: `${D.rule}px solid ${t.hairline}`, overflowY: "auto", overscrollBehavior: "contain" }}
      >
        <PanelLines items={items} index={index} byline={build?.byline ?? null} />
        {actions ? <ActionBar actions={actions} /> : null}
        {build?.renderComments ? (
          <div data-viewer-comments="" style={{ marginTop: D.commentsBelow }}>
            {build.renderComments()}
          </div>
        ) : null}
      </aside>
      <AltSheet alt={altFrom?.alt ?? null} returnTo={altFrom?.el ?? null} onClose={() => setAltFrom(null)} />
    </div>
  );
}

export default DesktopViewer;
