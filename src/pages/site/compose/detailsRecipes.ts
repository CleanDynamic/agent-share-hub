/* CA-18 P3: the Details column's measures, as the boards "Details: read only" and "Details: on a 1920 window" draw them.

   Details is a column on the surface (not a boxed module), split by spacing and thin lines. Every number here is the board's, in
   pixels at 100%; every paint is a token, so Noon follows. These are recipes like `modalRecipes`: the measures that are not
   steps of the spacing scale (10, 22, 27, 38) live here and nowhere else, and `lookRules.test.ts` reads this file as a recipe file. */

import { space } from "@/lib/theme/space";
import type { CSSProperties } from "react";

import { CONTROL } from "@/lib/theme/refinedControl";
import { t } from "@/lib/theme/tokens";
import { TITLE_LINE } from "@/lib/theme/truncate";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";

const type = (size: number, weight: 400 | 500, color: string, line: number): CSSProperties => ({ fontFamily: FIGTREE, fontSize: size, fontWeight: weight, lineHeight: `${line}px`, color });

/** F70: what sits above every section, the first too: space[6], a 1px rule, space[6]. */
export const SECTION_GAP = { above: space[6], rule: 1, below: space[6] } as const;
/** The space a section takes above itself. */
export const SECTION_SEPARATION = SECTION_GAP.above + SECTION_GAP.rule + SECTION_GAP.below;
/** F70: the head block (the heading, or its meta line) to the value: space[3]. */
export const HEAD_TO_VALUE = space[3];
/** 4 below the head of the whole column. */
export const HEAD_BELOW = 4;
/** The line naming what is empty sits 22 below the last section. */
export const FOOT_ABOVE = 22;

export const COLUMN: CSSProperties = { display: "flex", flexDirection: "column", minWidth: 0 };

/* ── the head ── */

export const HEAD_ROW: CSSProperties = { display: "flex", alignItems: "flex-start", gap: 10, minWidth: 0 };
export const HEAD_MARK: CSSProperties = { flexShrink: 0 };
export const HEAD_TEXT: CSSProperties = { display: "flex", flexDirection: "column", flexGrow: 1, minWidth: 0 };
export const HEAD_TITLE: CSSProperties = { ...type(textStep.section, 500, t.text, 23), margin: 0, ...TITLE_LINE };
export const HEAD_LINE: CSSProperties = { ...type(textStep.meta, 400, t.text2, 17), margin: 0, display: "flex", alignItems: "center", gap: 8, overflowWrap: "anywhere" };
/** Edit: secondary, 28 tall, padding 0 10 (the `Button` draws the rest: 12.5/500, radius 6). */
export const EDIT_BUTTON: CSSProperties = { padding: `0 ${space[3]}px`, flexShrink: 0 };

/* ── a section ── */

export const SECTION_HEAD: CSSProperties = { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, minWidth: 0 };
export const SECTION_LABEL: CSSProperties = { ...type(textStep.body, 500, t.text, 20), margin: 0 };
/** F70: the meta line, space[1] under its heading. */
export const SECTION_COUNT: CSSProperties = { ...type(textStep.meta, 400, t.text2, 17), margin: `${space[1]}px 0 0` };

/** F70: every section: space[6], a 1px `--hairline`, space[6]. */
export const SECTION_BREAK: CSSProperties = { marginTop: SECTION_GAP.above, paddingTop: SECTION_GAP.below, borderTop: `1px solid ${t.hairline}` };

export const VALUE: CSSProperties = { marginTop: HEAD_TO_VALUE, minWidth: 0 };

/* ── values ── */

export const PROSE: CSSProperties = { ...type(textStep.body, 400, t.text, 23), margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" };
export const PROSE_MUTED: CSSProperties = { ...PROSE, color: t.text2 };
export const PROSE_CODE: CSSProperties = { ...PROSE, fontFamily: FIGTREE, fontSize: textStep.meta, lineHeight: "19px" };

/** A label and its value: 38 tall, 13px, a 1px `--hairline` rule above; the label at the left, the value at the right, 14 apart at least. */
export const ROW: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, minHeight: 38, boxSizing: "border-box", borderTop: `1px solid ${t.hairline}`, fontFamily: FIGTREE, fontSize: textStep.body, minWidth: 0 };
export const ROW_LABEL: CSSProperties = { ...type(textStep.body, 400, t.text2, 19), flexShrink: 0 };
export const ROW_VALUE: CSSProperties = { ...type(textStep.body, 400, t.text, 19), textAlign: "right", overflowWrap: "anywhere", minWidth: 0 };

/** AG-07: a row whose value has its source under it: both start at the top, space[2] above and below. */
export const SOURCED_ROW: CSSProperties = { ...ROW, alignItems: "flex-start", padding: `${space[2]}px 0` };
export const SOURCED_VALUE: CSSProperties = { display: "flex", flexDirection: "column", alignItems: "flex-end", minWidth: 0 };
export const SOURCE_LINE: CSSProperties = { ...type(textStep.meta, 400, t.label, 17), textAlign: "right", overflowWrap: "anywhere" };
/** A plain line of Access, and what sits under a block's rows (space[3] above). */
export const PLAIN_LINES: CSSProperties = { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: space[1], minWidth: 0 };
export const PLAIN_LINE: CSSProperties = { ...type(textStep.body, 400, t.text, 22), margin: 0, overflowWrap: "anywhere" };
export const BLOCK_PART: CSSProperties = { marginTop: space[3], minWidth: 0 };
export const SMALL_HEAD: CSSProperties = { ...type(textStep.meta, 500, t.label, 17), margin: 0 };

/** A list or links row: 27 tall, 13px, gap 10. */
export const LIST_ROW: CSSProperties = { display: "flex", alignItems: "center", gap: 10, minHeight: 27, minWidth: 0, fontFamily: FIGTREE, fontSize: textStep.body };
/** The tile's number: the data face 10.5/14 on the control, radius 3, padding 2 6, at least 30 wide, centred. */
export const BADGE: CSSProperties = { ...CONTROL, boxSizing: "border-box", minWidth: 30, padding: "2px 6px", borderRadius: 3, fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "16px", color: t.text, textAlign: "center", fontVariantNumeric: "tabular-nums", flexShrink: 0 };
export const LIST_NAME: CSSProperties = { ...type(textStep.body, 500, t.text, 19), overflowWrap: "anywhere", minWidth: 0 };
export const LIST_KIND: CSSProperties = { ...type(textStep.body, 400, t.text2, 19), whiteSpace: "nowrap" };
export const LIST_VALUE: CSSProperties = { ...type(textStep.meta, 400, t.text2, 17), marginLeft: "auto", whiteSpace: "nowrap", paddingLeft: 10 };
export const LIST_DETAIL: CSSProperties = { ...type(textStep.meta, 400, t.text2, 17), overflowWrap: "anywhere" };
export const LINK_ROW: CSSProperties = { appearance: "none", background: "none", border: 0, padding: 0, margin: 0, width: "100%", textAlign: "left", cursor: "pointer", color: "inherit" };
export const CHIPS: CSSProperties = { display: "flex", flexWrap: "wrap", gap: 6, minWidth: 0 };

/** The tool's mark in place of the badge: 20. */
export const TOOL_MARK_SIZE = 20;

/* ── the foot ── */

export const NOT_SET: CSSProperties = { ...type(textStep.meta, 400, t.label, 17), margin: 0, marginTop: FOOT_ABOVE };
export const EMPTY: CSSProperties = { ...type(textStep.body, 400, t.text2, 19), margin: 0 };

/* CA-18 P4: the composer's frame. The composer sits 34 in from the surface; the build head's post is 18 below its status line and 18 above its hairline. */
/** F75: the composer's content inset, as `COMPOSER_INSET` (32). */
export const COMPOSER_PAD = space[8];
export const HEAD_GAP = 18;

/* CA-18 P5: the overlay panel of a smaller window, and the foot that says a click edits. */
/** Synth 09: Details over the build (761 to 1100) is 340 wide, as it is beside the build. */
export const OVERLAY_WIDTH = 340;
/** Where a window stops being a tablet's: the panel says "Tap to edit" up to here (and on any touch screen). Synth 09: the
    panel is drawn up to 1100, so a tablet is up to 1023 and 1024 to 1100 with a mouse says "Click to edit". */
export const TABLET_MAX = 1023;
/** CA-27 P4: the panel's padding. */
export const OVERLAY_PANEL_PAD = 14;
export const OVERLAY_EDGE = 8;
export const OVERLAY_PAD = 20;
export const OVERLAY_FOOT_PAD = "14px 20px";
export const OVERLAY_FOOT_COPY = { click: "Click to edit", tap: "Tap to edit" } as const;

/* ── colour and references (CA-18b P3; board "Details: colour and references") ── */

/** The one inner panel: `--tile`, radius 8, padding 14 16. */
export const REFS_PANEL: CSSProperties = { background: t.inset, borderRadius: 8, padding: "14px 16px", minWidth: 0, boxSizing: "border-box", display: "flex", flexDirection: "column" };
/** Notes sit 12 under the top row, the notes text 4 under its label. */
export const REFS_NOTES_ABOVE = 12;
export const REFS_LABEL_TO_TEXT = 4;
/** Components, Linked text and Also used by sit 14 under what is above. */
export const REFS_BLOCK_ABOVE = 14;
/** A member row: 36 tall, its badge, name and kind 10 apart. */
export const REFS_ROW_HEIGHT = 36;
export const REFS_ROW_GAP = 10;
/** Read all, 10 under the notes. */
export const REFS_READ_ALL_ABOVE = 10;

/* ── picking (BP-06, BP README Decision 11) ── */

/** A What you need row picked or lit: `--brand-accent` at 14% as its ground, an inset hairline of it at 60%, radius 12. */
export const PICK_ROW_RADIUS = 12;
/** The room inside a lit row, so the light never touches its tile. The row is drawn out by as much, so nothing moves. */
export const PICK_ROW_PAD = 6;
export const PICK_ROW_LIT: CSSProperties = {
  background: `color-mix(in srgb, ${t.brandAccent} 14%, transparent)`,
  boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${t.brandAccent} 60%, transparent)`,
};
/** A lit step's tile, in the List and on the Map: a 2px `--brand-accent` ring outside it. */
export const PICK_TILE_RING = `0 0 0 2px ${t.brandAccent}`;
/** A session holding a lit step: an inset 2px ring on its head, so a folded session shows it. */
export const PICK_SESSION_RING = `inset 0 0 0 2px ${t.brandAccent}`;
