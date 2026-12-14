// MS-05: the map canvas's measures and paint. Like the other recipe modules (`mapRecipes.ts`, `tileRecipes.tsx`) this is
// the one place these numbers live.
//
// THE CANVAS IS PAINT, NOT THEME. Its background is the maker's choice and stays the same in either theme, so the ink on it
// can't follow the app's theme: grey paint in the light theme would get dark text. `canvasScope` re-declares every token on
// the canvas element from the theme that suits the paint (dusk on the dark presets, noon on paper), so everything inside,
// tiles included, keeps spending `t.<token>` and reads right on the paint. The background presets are the one table here
// that holds hex values (README Decision 10); the fill tints are paint too, mixed over the background.

import type { CSSProperties } from "react";

import { INDENT_STEP, MAP_GRID } from "@/lib/build/mapGeometry";
import { MAP_FILLS, type MapFill, type MapStyle } from "@/lib/build/mapLayout";
import { contrast, luminance, over, parse } from "@/lib/theme/luminance";
import { resolveToken, type ThemeKey } from "@/lib/theme/resolve";
import { TOKEN_NAMES, t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";

/* ── the background ── */

/** README Decision 10: the canvas's background presets, stored by key. */
export const CANVAS_BACKGROUNDS = { grey: "#3A3D3B", dusk: "#141416", slate: "#2B3138", paper: "#EDEDE8" } as const;
export type CanvasBackground = keyof typeof CANVAS_BACKGROUNDS;
const HEX = /^#[0-9a-f]{6}$/i;

/** A stored background (a preset's key or `#RRGGBB`) as a colour. Anything else is grey. */
export function backgroundOf(background: string): string {
  if (background in CANVAS_BACKGROUNDS) return CANVAS_BACKGROUNDS[background as CanvasBackground];
  return HEX.test(background) ? background.toUpperCase() : CANVAS_BACKGROUNDS.grey;
}

/** The ink for a background: the theme whose tokens read on it, and which token draws each thing. */
export interface CanvasInk {
  /** Dusk's light ink on dark paint, noon's dark ink on light paint. */
  theme: ThemeKey;
  /**
   * Box titles, explanations and frame names. The theme's quieter `text2` reaches only about 4:1 on the grey and slate
   * presets, so the canvas's own words all take `text` and step down by size and weight instead.
   */
  text: string;
  /** Build lines and arrowheads. */
  line: string;
  /** Session frames. */
  frame: string;
  /** Part frames: quieter than a session's. */
  /** The dot grid's dots. */
  dots: string;
}

/** The ink on a background: light on the dark presets (and any dark colour), dark on paper (and any light colour). */
export function inkFor(background: string): CanvasInk {
  const theme: ThemeKey = luminance(backgroundOf(background)) > 0.35 ? "noon" : "dusk";
  return { theme, text: t.text, line: t.text2, frame: t.label, dots: t.dotGrid };
}

const scopes = new Map<ThemeKey, CSSProperties>();
/** Every token re-declared from the ink's theme, for the canvas element: its children's `var(--x)` then read the paint's ink. */
export function canvasScope(background: string): CSSProperties {
  const { theme } = inkFor(background);
  if (!scopes.has(theme)) scopes.set(theme, Object.fromEntries(TOKEN_NAMES.map((name) => [`--${name}`, resolveToken(theme, name)])) as CSSProperties);
  return { ...(scopes.get(theme) as CSSProperties), background: backgroundOf(background), colorScheme: theme === "dusk" ? "dark" : "light" };
}

/**
 * CS-16: a tile is the build page's tile, so it reads the page's own theme whatever the canvas is painted: every token re-declared
 * from `theme` (the resolved page theme), undoing the canvas's scope for that tile alone. In Noon a tile is a Noon tile on any paint.
 */
export function themeScope(theme: ThemeKey): CSSProperties {
  if (!scopes.has(theme)) scopes.set(theme, Object.fromEntries(TOKEN_NAMES.map((name) => [`--${name}`, resolveToken(theme, name)])) as CSSProperties);
  return { ...(scopes.get(theme) as CSSProperties), colorScheme: theme === "dusk" ? "dark" : "light" };
}

/* ── fills ── */

/** Each fill as a tint: a hue at an alpha, mixed over the background. Light paint takes a deeper alpha of the same hue. */
const TINTS: Record<Exclude<MapFill, "none">, { hue: [number, number, number]; onDark: number; onLight: number }> = {
  grey: { hue: [255, 255, 255], onDark: 0.06, onLight: 0.5 },
  green: { hue: [110, 200, 150], onDark: 0.12, onLight: 0.22 },
  amber: { hue: [230, 180, 90], onDark: 0.12, onLight: 0.22 },
  blue: { hue: [110, 160, 230], onDark: 0.12, onLight: 0.2 },
  violet: { hue: [170, 140, 230], onDark: 0.12, onLight: 0.2 },
};
/** A box with no fill chosen is drawn grey, a step off the canvas, as `01-finished-map.png` draws its boxes. */
export const DEFAULT_FILL: MapFill = "grey";

/** A fill's colour on a background, opaque: "none" is the background itself. */
export function fillFor(fill: MapFill, background: string): string {
  const ground = backgroundOf(background);
  if (fill === "none") return ground;
  const tint = TINTS[fill];
  const alpha = inkFor(background).theme === "dusk" ? tint.onDark : tint.onLight;
  return over(`rgba(${tint.hue.join(",")},${alpha})`, ground);
}

/**
 * MV-03 (README decision 4): the six file colours, each a pair, the Dusk ink first and the Noon ink second. A file a later step
 * takes in keeps one across the build: its tab on the step that made it and on each step that takes it in, on the Map and the
 * List. The one place a component's colour is not a token: a test holds each ink to 3:1 on the tile and the tab's ground.
 */
export const FILE_COLOURS = [
  ["#5DCAA5", "#0F6E56"],
  ["#F0997B", "#993C1D"],
  ["#AFA9EC", "#534AB7"],
  ["#EF9F27", "#854F0B"],
  ["#85B7EB", "#185FA5"],
  ["#ED93B1", "#993556"],
] as const satisfies readonly (readonly [string, string])[];

/** A file's ink: its index in the order files are first taken in, for the theme of the surface it sits on. */
export function fileInk(index: number, theme: ThemeKey): string {
  const pair = FILE_COLOURS[((index % FILE_COLOURS.length) + FILE_COLOURS.length) % FILE_COLOURS.length];
  return theme === "dusk" ? pair[0] : pair[1];
}

/** A token's value in a theme, on a ground: composited over it first when it is translucent. */
function tokenOn(theme: ThemeKey, token: string, ground: string): string {
  const value = resolveToken(theme, token);
  return parse(value)[3] === 1 ? value : over(value, ground);
}
const tokenOf = (reference: string) => /^var\(--([a-z0-9-]+)\)$/.exec(reference)?.[1] ?? "text";

/**
 * MS-12, README Decision 10: whether every fill reads on a background: the canvas's own words (box titles 3:1, explanations
 * and the ink's text 4.5:1) on each tinted box, and the List's card text (4.5:1) on its card over each box. The hex field
 * accepts a colour only when this holds, and the contrast test runs it on every preset.
 */
export function canvasReadable(background: string): boolean {
  const ink = inkFor(background);
  return MAP_FILLS.every((fill) => {
    const box = fillFor(fill, background);
    const card = tokenOn(ink.theme, "module", box);
    return (
      contrast(tokenOn(ink.theme, tokenOf(ink.text), box), box) >= 4.5 &&
      contrast(tokenOn(ink.theme, tokenOf(BOX_EXPLANATION.color as string), box), box) >= 4.5 &&
      contrast(tokenOn(ink.theme, tokenOf(BOX_TITLE.color as string), box), box) >= 3 &&
      contrast(tokenOn(ink.theme, "text", card), card) >= 4.5
    );
  });
}

/** MS-12: a fill's or background's swatch in a menu: a 16 px square of the paint, edged so a dark one shows on a dark menu. */
export const SWATCH = { size: 16, radius: 4, ring: 2 } as const;
export const swatchStyle = (paint: string, chosen: boolean): CSSProperties => ({
  display: "inline-block",
  flexShrink: 0,
  width: SWATCH.size,
  height: SWATCH.size,
  borderRadius: SWATCH.radius,
  background: paint,
  border: `1px solid ${t.hairline}`,
  boxSizing: "border-box",
  ...(chosen ? { boxShadow: `0 0 0 ${SWATCH.ring}px ${t.evidence}` } : null),
});
/** The Background popover: 248 wide, its swatches in a row of four with their names under them. */
export const BACKGROUND_MENU = { width: 248, swatch: 40, gap: 8, padding: 12 } as const;

/* ── boxes ── */

/** README Decision 7: padding from `MAP_GRID`. The head is the title then the explanation, 4 apart. */
export const BOX = { radius: 12, padding: MAP_GRID.padding, headGap: 4, headBelow: 12 } as const;
/** A box's title: the type scale's body at 500 (the prompt's 14 isn't one of the five sizes). */
export const BOX_TITLE: CSSProperties = { fontFamily: FIGTREE, fontSize: textStep.body, fontWeight: 500, lineHeight: "20px", color: t.text, margin: 0, overflowWrap: "anywhere" };
/** The session's harness beside a box's title, quieter. */
export const BOX_TITLE_SIDE: CSSProperties = { fontFamily: FIGTREE, fontSize: textStep.meta, fontWeight: 400, color: t.text, marginLeft: 8 };
/** A box's explanation: meta at 400 (the prompt's 12.5 isn't one of the five sizes). */
export const BOX_EXPLANATION: CSSProperties = { fontFamily: FIGTREE, fontSize: textStep.meta, fontWeight: 400, lineHeight: "18px", color: t.text, margin: 0, overflowWrap: "anywhere" };
/** MS-13: a phone's words for a tile, under it, in the canvas's text ink ("Uses Prompt 4"). */
export const TILE_WORDS: CSSProperties = { ...BOX_EXPLANATION, listStyle: "none", padding: 0, margin: "6px 0 0" };
/** The session tab before a box's title: "S1". */
export const BOX_TAB: CSSProperties = { fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "16px", color: t.text, border: `1px solid ${t.label}`, borderRadius: 4, padding: "0 5px", marginRight: 8 };

const BORDER_STYLE: Record<NonNullable<MapStyle["border"]>, string> = { line: "solid", dashed: "dashed", none: "none" };
/** A box's own surface: its fill on the background, its border, its corners. */
export function boxStyle(style: MapStyle | undefined, background: string): CSSProperties {
  const border = style?.border ?? "line";
  return {
    boxSizing: "border-box",
    background: fillFor(style?.fill ?? DEFAULT_FILL, background),
    borderWidth: border === "none" ? 0 : 1,
    borderStyle: BORDER_STYLE[border],
    borderColor: t.label,
    borderRadius: style?.corners ?? BOX.radius,
  };
}

/**
 * MS-12: a collapsed box or frame is one line: `height` tall, its padding across only. The line holds the title, the tile
 * number range and the count (mono, as the boards draw "4–6 · 3 tiles"), and a reader's disclosure at its right.
 */
export const COLLAPSED = { height: 40, gap: 12, disclosure: 24 } as const;
export const COLLAPSED_FACTS: CSSProperties = { fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "18px", color: t.text, whiteSpace: "nowrap", flexShrink: 0 };
/** A reader's disclosure on a collapsed box's line, or on a box a reader opened: at its top right, never in the layout. */
export const DISCLOSURE: CSSProperties = { position: "absolute", top: 8, right: 8, zIndex: 1, pointerEvents: "auto" };

/** MS-10: the line under an empty explanation that only the maker sees ("Add an explanation"). Never drawn for readers. */
// MS-12: in `t.text` like every word on the canvas (`text2` reaches only 3.85:1 on a grey box, BG-P30); its words say it is a prompt.
export const BOX_PLACEHOLDER: CSSProperties = { ...BOX_EXPLANATION, cursor: "text" };
/** MS-10: the thin bracket from the tile above to an indented tile: 1 px of the canvas ink, half an indent step left of the tile. */
export const INDENT_BRACKET = { width: 1, inset: INDENT_STEP / 2 } as const;
/** MS-10: where a tile dragged inside its box lands: a 2 px line in the gap before it. */
export const REORDER_LINE: CSSProperties = { position: "absolute", pointerEvents: "none", background: t.evidence, borderRadius: 1 };
export const REORDER = { line: 2 } as const;
/** MS-10: a Show checkbox's 14 px square on the floating bar. */
export const SHOW_BOX = { size: 14, radius: 3 } as const;

/** A tile the build no longer has, for the maker: a muted slot. */
export const REMOVED_SLOT: CSSProperties = { boxSizing: "border-box", border: `1px dashed ${t.label}`, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FIGTREE, fontSize: textStep.meta, color: t.text };
/** The removed slot's height when nothing measures it. */
export const REMOVED_HEIGHT = 56;

/* ── frames ── */

/**
 * A frame's line and its name tab on the top edge (MS-07b): a part's 1.5px, a session's 1px, both solid, as
 * `01-finished-map.png` draws them. Dashes mean a `tests` line or an outline, never a frame.
 */
export const FRAME = { part: 1.5, session: 1, radius: 14, tabInset: 12 } as const;
/** MS-09: the line under a frame's tab, its explanation: one line, cut with an ellipsis. */
export const FRAME_EXPLANATION: CSSProperties = { position: "absolute", top: 10, fontFamily: FIGTREE, fontSize: textStep.meta, fontWeight: 400, lineHeight: "18px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
export const FRAME_TAB: CSSProperties = { position: "absolute", top: 0, transform: "translateY(-50%)", fontFamily: FIGTREE, fontSize: textStep.meta, fontWeight: 500, lineHeight: "18px", padding: "0 6px", borderRadius: 4, whiteSpace: "nowrap" };

/* ── lines ── */

/** Build lines 1.3 wide with 7px arrowheads; two-way arrows 1.6 wide in `t.evidence`. */
export const LINES = { width: 1.3, arrow: 7, dash: "4 3", twoWay: 1.6, twoWayColour: t.evidence } as const;

/**
 * MS-11: a line in the editor. `hit`: the invisible stroke over a line that takes a click. `selected`: a selected line (or
 * the one L points at) drawn this wide in `t.evidence`. `grab`: how thick the handle over a selected line's middle segment
 * is. `reach`: how far outside a gutter a drop still lands on it.
 */
export const LINE_EDIT = { hit: 9, selected: 2.4, grab: 12, reach: 8 } as const;
/** A gutter a line's middle segment can move to: a dashed `t.evidence` outline; the one under the pointer, tinted. */
export const GUTTER_CHOICE: CSSProperties = { position: "absolute", pointerEvents: "none", boxSizing: "border-box", border: `1px dashed ${t.evidence}`, borderRadius: 4 };
export const GUTTER_CHOICE_ON: CSSProperties = { background: `color-mix(in srgb, ${t.evidence} 30%, transparent)`, border: `1px solid ${t.evidence}` };
/** The hidden-links counter under a reader's map ("2 links hidden"), in the page's own paint. */
export const HIDDEN_COUNTER: CSSProperties = { margin: "8px 0 0", fontFamily: FIGTREE, fontSize: textStep.meta, fontWeight: 400, lineHeight: "18px", color: t.text2 };
/** While a two-way arrow is drawn: an end it may join, outlined; an end it may not, dimmed (as a blocked move place). */
export const TWO_WAY_END: CSSProperties = { position: "absolute", boxSizing: "border-box", border: `2px solid ${t.evidence}`, borderRadius: 12 };
export const TWO_WAY_END_REFUSED: CSSProperties = { position: "absolute", background: `color-mix(in srgb, ${t.lit} 18%, transparent)`, borderRadius: 12 };

/* ── the canvas ── */

/** The dot grid, as the app draws it. */
export const dotGrid = (dots: string): CSSProperties => ({ backgroundImage: `radial-gradient(${dots} 1px, transparent 1px)`, backgroundSize: "16px 16px" });

/* ── MS-06: the editor ── */

/** README Decision 10: selection in `t.evidence`, 2px. A selected box gets 8px handles where its edges can move (MS-07). */
export const SELECTION = { ring: 2, handle: 8, tileRadius: 12 } as const;
export const SELECTION_RING = `0 0 0 ${SELECTION.ring}px ${t.evidence}`;

/** The Map view's columns: "On the map" 252 wide, 16, then the canvas column. Under 1024 the first folds into a sheet. */
export const EDITOR = { sources: 252, gap: 16, foldBelow: 1024, toolbarGap: 12 } as const;
/** MS-13: the canvas scrolls inside the Map view: the window's height less the page's own chrome and the toolbar above, never under 360. */
export const EDITOR_SCROLL_HEIGHT = "max(360px, calc(100dvh - 260px))";
export const EDITOR_COLUMNS: CSSProperties = { display: "flex", alignItems: "flex-start", gap: EDITOR.gap, minWidth: 0 };
export const EDITOR_SOURCES: CSSProperties = { flex: `0 0 ${EDITOR.sources}px`, width: EDITOR.sources, minWidth: 0, display: "flex", flexDirection: "column", gap: 12, position: "sticky", top: 0, alignSelf: "flex-start", maxHeight: "max(360px, calc(100dvh - 160px))", overflowY: "auto" };
export const EDITOR_CANVAS_COLUMN: CSSProperties = { flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", gap: EDITOR.toolbarGap };
/** The canvas's scrolling well: wide maps scroll across inside the column. */
export const EDITOR_SCROLL: CSSProperties = { position: "relative", overflow: "auto", minWidth: 0, maxWidth: "100%", maxHeight: EDITOR_SCROLL_HEIGHT, overscrollBehavior: "contain" };

/** The toolbar above the canvas: groups of buttons, a rule between groups. */
export const TOOLBAR: CSSProperties = { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", minWidth: 0 };
export const TOOLBAR_GROUP: CSSProperties = { display: "flex", alignItems: "center", gap: 4 };

/** Zoom: 50 to 150%, in steps of 10. */
export const ZOOM = { min: 0.5, max: 1.5, step: 0.1 } as const;

/** The floating bar: 36 tall, 8 clear of the selection, above its top-right corner (below when there's no room). */
export const FLOATING_BAR = { height: 36, clear: 8, padding: "0 6px", gap: 4 } as const;
export const FLOATING_BAR_STYLE: CSSProperties = {
  position: "absolute",
  zIndex: 2,
  height: FLOATING_BAR.height,
  boxSizing: "border-box",
  display: "flex",
  alignItems: "center",
  gap: FLOATING_BAR.gap,
  padding: FLOATING_BAR.padding,
  background: t.window,
  border: `1px solid ${t.windowBorder}`,
  borderRadius: 10,
  whiteSpace: "nowrap",
};
/** The selection's name at the left of the floating bar. */
export const FLOATING_NAME: CSSProperties = { fontFamily: FIGTREE, fontSize: textStep.meta, fontWeight: 500, color: t.text, padding: "0 6px" };
/** A rule between the floating bar's groups. */
export const FLOATING_RULE: CSSProperties = { width: 1, alignSelf: "stretch", margin: "8px 2px", background: t.hairline };
/** A refusal: one line in `t.lit`. */
export const REFUSAL: CSSProperties = { fontFamily: FIGTREE, fontSize: textStep.meta, lineHeight: "18px", color: t.lit, margin: 0, whiteSpace: "nowrap" };

/* ── MS-07: the shaping tools ── */

/** A shared edge's hover and drag: a 2px `t.evidence` line along the middle of its gutter. */
export const EDGE = { line: 2 } as const;
export const EDGE_LINE = t.evidence;
/** Split's cut: a dashed `t.evidence` line; the snapping guide is a 1px solid one. */
export const CUT: CSSProperties = { position: "absolute", pointerEvents: "none", borderColor: t.evidence, borderStyle: "dashed", borderWidth: 0 };
export const GUIDE: CSSProperties = { position: "absolute", pointerEvents: "none", background: t.evidence };
/** The readout beside a dragged edge: both widths in px, mono. */
export const READOUT: CSSProperties = { position: "absolute", zIndex: 2, pointerEvents: "none", fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "18px", color: t.evidence, background: t.window, border: `1px solid ${t.windowBorder}`, borderRadius: 6, padding: "1px 6px", whiteSpace: "nowrap" };
/** A new empty half's line for the maker ("Drop tiles from Session 2 here"): dashed `t.evidence` round its words. */
export const EMPTY_HINT: CSSProperties = { boxSizing: "border-box", border: `1px dashed ${t.evidence}`, borderRadius: 8, padding: "8px 10px", fontFamily: FIGTREE, fontSize: textStep.meta, lineHeight: "18px", color: t.evidence, margin: 0 };

/* ── MS-08: moving boxes and tiles ── */

/**
 * `start`: px a press moves before it lifts. `bar`: an allowed edge's bar. `reach`: px from the pointer within which edge bars
 * show and an edge can be the target. `zone`: px inside a box's edge that mean that edge (at most a quarter of the box).
 * `rest`: ms the pointer rests on a blocked place before its reason shows.
 */
export const MOVE = { start: 4, bar: 4, reach: 120, zone: 32, rest: 600 } as const;
/** An allowed edge: a 4 px `t.evidence` bar along it. */
export const MOVE_BAR: CSSProperties = { position: "absolute", pointerEvents: "none", background: t.evidence, borderRadius: 2 };
/** A box an allowed swap or move lands on: a dashed `t.evidence` outline. */
export const MOVE_OUTLINE: CSSProperties = { position: "absolute", pointerEvents: "none", boxSizing: "border-box", border: `2px dashed ${t.evidence}`, borderRadius: BOX.radius };
/** A blocked place under the pointer, dimmed: an edge as a dashed `t.lit` line, a box under a tint of it. */
export const moveBlockedEdge = (across: boolean): CSSProperties => ({
  position: "absolute",
  pointerEvents: "none",
  boxSizing: "border-box",
  borderStyle: "dashed",
  borderColor: t.lit,
  borderWidth: 0,
  ...(across ? { borderTopWidth: MOVE.bar } : { borderLeftWidth: MOVE.bar }),
});
export const MOVE_BLOCKED_BOX: CSSProperties = { position: "absolute", pointerEvents: "none", background: `color-mix(in srgb, ${t.lit} 18%, transparent)`, borderRadius: BOX.radius };
