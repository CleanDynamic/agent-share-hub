/* CA-15b P3: the tile pieces, at the sizes of the boards "Tiles: prompts, results and parts" and "Tiles: agents, decisions
   and sources". Every paint is a token. The List's tiles and the readers' tiles take their look from here. */

import type { CSSProperties, ButtonHTMLAttributes, ReactNode, Ref } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { ModelMark } from "@/components/brand/ModelMark";
import { markFor } from "@/lib/models/marks";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { CONTROL, SELECT_RING, controlPaint, hoverFill } from "@/lib/theme/refinedControl";
import { t, tokenAlpha } from "@/lib/theme/tokens";
import { PREVIEW, TITLE_LINE } from "@/lib/theme/truncate";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";

import { useCrossfade } from "./buildMotion";
import { size, space } from "@/lib/theme/space";
import { r } from "@/lib/theme/radius";

const type = (px: number, weight: 400 | 500 | 600, color: string, line?: number): CSSProperties => ({ fontFamily: FIGTREE, fontSize: px, fontWeight: weight, lineHeight: line ? `${line}px` : "normal", color });
const ellipsis = TITLE_LINE;

/** S28, F72: how far a tile's body and foot sit in, past the 16 drag handle and its gap: the body text lines up with the number badge. */
export const TILE_INDENT = space[6];

/* ── sessions ── */

/** "Session 1" 13/500. */
export const SESSION_NAME: CSSProperties = type(textStep.body, 500, t.text, 19);
/** The session's facts after its name, 8 apart: 12.5 `--label`. */
export const SESSION_META: CSSProperties = type(textStep.meta, 400, t.label, 17);
/** The run: the Length line and the session's tiles, space[3] apart (S30), at the column's edge (S29: no inset, no rule). */
export const RUN: CSSProperties = { display: "flex", flexDirection: "column", gap: space[3], minWidth: 0, marginTop: 0 };

/* ── the tile ── */

/** Synth 09: a tile is a Card (`--module`), radius 12, padded 12 14, a column 8 apart; its edge is clear until a maker's
    colour takes it. Chosen: the Mint ring outside a 2px gap (`SELECT_RING`). */
export const tileStyle = (selected = false, phone = false): CSSProperties => ({
  background: t.module,
  border: `1px solid ${t.moduleBorder}`,
  borderRadius: r.panel,
  /* Prompt 23: on a phone, padded 10 12 12 14 with 4 between its parts. */
  padding: phone ? `10px ${space[3]}px ${space[3]}px 14px` : `${space[3]}px 14px`,
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  gap: phone ? space[1] : space[2],
  minWidth: 0,
  ...(selected ? { boxShadow: SELECT_RING } : null),
});

export const TILE_HEAD: CSSProperties = { display: "flex", alignItems: "flex-start", gap: space[2], minWidth: 0 };
export const TILE_TEXT: CSSProperties = { display: "flex", flexDirection: "column", flexGrow: 1, minWidth: 0 };
/** The kind: 13, Text 3. */
export const TILE_EYEBROW: CSSProperties = { ...type(textStep.meta, 400, t.label, 17), ...ellipsis };
/** The title: 15/600. */
export const TILE_TITLE: CSSProperties = { ...type(textStep.body, 600, t.text, 20), margin: 0, ...ellipsis };

/* ── Synth 09: titled text boxes on a tile ── */

/** The rows under a tile's title, 4 apart. */
export const BOX_ROWS: CSSProperties = { listStyle: "none", margin: `${space[1]}px 0 0`, padding: 0, display: "flex", flexDirection: "column", gap: space[1], minWidth: 0 };

/** One titled text box: a row on Raised, radius 8, padded 6 10, the title 13/500 and the Expand glyph at the right. Pressing it opens the box in the notepad. */
export function BoxRow({ title, field, phone = false, onOpen }: { title: string; field: string; phone?: boolean; onOpen?: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      data-testid="tile-box-row"
      data-field={field}
      aria-label={`${title}, ${field}: open in the notepad`}
      disabled={!onOpen}
      onClick={(event) => {
        event.stopPropagation();
        onOpen?.();
      }}
      {...handlers}
      style={{
        display: "flex",
        alignItems: "center",
        gap: space[2],
        width: "100%",
        minWidth: 0,
        minHeight: phone ? size.touch : undefined,
        boxSizing: "border-box",
        padding: "6px 10px",
        border: 0,
        borderRadius: r.card,
        background: state.hovered ? hoverFill(t.control) : t.control,
        textAlign: "left",
        cursor: onOpen ? "pointer" : "default",
        ...type(textStep.meta, 500, t.text, 17),
        ...ring(state.focusVisible),
      }}
    >
      <span style={{ ...ellipsis, flexGrow: 1 }}>{title}</span>
      <span aria-hidden="true" style={{ display: "inline-flex", flexShrink: 0, color: t.text2 }}>
        <Glyph name="expand" size={size.icon} />
      </span>
    </button>
  );
}

/* ── CS-01: the notepad layer ── */

/**
 * CS-01 (CONNECTIVITY 4b): the surface under a step's key text (a prompt's words, a system prompt's words, an agent's
 * instructions, a manual step's lines, a check's criteria): `--notepad` with its edge ring, radius 8, padded 10 12, its left
 * edge in line with the number badge. The tile's top tonal layer, the colour the notepad window opens in.
 */
export const KEY_TEXT_LAYER: CSSProperties = {
  background: t.notepad,
  boxShadow: `inset 0 0 0 1px ${t.notepadEdge}`,
  borderRadius: r.card,
  padding: `10px ${space[3]}px`,
  marginLeft: TILE_INDENT,
  boxSizing: "border-box",
  minWidth: 0,
};
/** On a phone: padded 8 10, from the tile's own edge (a phone tile's lines start there). */
export const KEY_TEXT_LAYER_PHONE: CSSProperties = { ...KEY_TEXT_LAYER, padding: `${space[2]}px 10px`, marginLeft: 0 };

/** A strip's key text: every line of it unwrapped, and only the first shown (a text line is 22 or 23 high). */
const ONE_LINE: CSSProperties = { maxHeight: 23, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", minWidth: 0 };

/** The key text on its notepad layer. The text element inside keeps its own type and drops its own `paddingLeft`. `indent` overrides the left margin (an inner tile's text starts at its own edge). */
export function KeyText({ children, phone = false, indent, oneLine = false, testId = "key-text" }: { children: ReactNode; phone?: boolean; indent?: number; /** A strip tile: the layer holds one 22px line of the text and no more. */ oneLine?: boolean; testId?: string }) {
  const layer = phone ? KEY_TEXT_LAYER_PHONE : KEY_TEXT_LAYER;
  return (
    <div data-testid={testId} data-one-line={oneLine ? "" : undefined} style={indent === undefined ? layer : { ...layer, marginLeft: indent }}>
      {oneLine ? <div style={ONE_LINE}>{children}</div> : children}
    </div>
  );
}

/** The number box: 24 tall, the control recipe, the data face 13 `--text2`; filled Mint while its tile is chosen. */
export function NumberBadge({ children, selected = false }: { children: ReactNode; selected?: boolean }) {
  /* CA-22: when the number changes (a tile above went, or came) the old one fades out over the new. */
  const badge = useCrossfade<HTMLSpanElement>(typeof children === "string" || typeof children === "number" ? children : "");
  return (
    <span
      ref={badge}
      aria-hidden="true"
      data-testid="number-badge"
      style={{ ...CONTROL, boxSizing: "border-box", flexShrink: 0, minWidth: size.controlSmall, height: size.controlSmall, padding: `0 ${space[1]}px`, borderRadius: r.chip, display: "inline-flex", alignItems: "center", justifyContent: "center", fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "normal", color: t.text2, fontVariantNumeric: "tabular-nums", ...(selected ? { background: t.brandAccent, borderColor: t.brandAccent, boxShadow: "none", color: t.onBrandAccent } : null) }}
    >
      {children}
    </span>
  );
}

export interface TileOptionsProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  label: string;
  phone?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/** The options button: 26 square, transparent, radius 6, the `more` glyph in `--label`; hover the control and `--text`. */
export function TileOptions({ label, phone = false, style, ...rest }: TileOptionsProps) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const side = phone ? size.touch : size.controlSmall;
  return (
    <button
      type="button"
      aria-label={label}
      data-hit=""
      {...rest}
      {...handlers}
      style={{
        boxSizing: "border-box",
        flexShrink: 0,
        width: side,
        height: side,
        padding: 0,
        borderRadius: r.control,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        ...(state.hovered ? { ...controlPaint(state), color: t.text } : { background: "transparent", border: "1px solid transparent", color: t.label }),
        ...ring(state.focusVisible),
        ...style,
      }}
    >
      <Glyph name="more" size={size.icon} />
    </button>
  );
}

/** The body and the foot sit under the title. */
export const TILE_BODY: CSSProperties = { display: "flex", flexDirection: "column", gap: space[2], paddingLeft: TILE_INDENT, minWidth: 0 };
export const TILE_FOOT: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", columnGap: space[3], minHeight: size.controlSmall, minWidth: 0 };
export const FOOT_FACTS: CSSProperties = { fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "19px", color: t.label, fontVariantNumeric: "tabular-nums", flexGrow: 1, ...ellipsis };
/** S5: a text link button, 24 high, padded 0 space[1], gap space[1]. On a phone a TextButton's `target` gives it 44 instead (`textLinkBox(true)` is empty). */
export const TEXT_LINK_BOX: CSSProperties = { display: "inline-flex", alignItems: "center", gap: space[1], minHeight: size.controlSmall, padding: `0 ${space[1]}px`, boxSizing: "border-box", borderRadius: r.control };
export const textLinkBox = (phone: boolean): CSSProperties => (phone ? {} : TEXT_LINK_BOX);
export const FOOT_LINK: CSSProperties = { ...type(textStep.meta, 500, t.text2), textDecoration: "underline", textUnderlineOffset: 3, textDecorationColor: tokenAlpha("label", 0.5) };

/* ── what a tile holds ── */

/** Synth 09: a tile's text, 15 Text 2. */
export const PROMPT_TEXT: CSSProperties = { ...type(textStep.body, 400, t.text2, 22), margin: 0, ...PREVIEW };
export const BODY_LINE: CSSProperties = { ...type(textStep.body, 400, t.text, 22), margin: 0, overflowWrap: "anywhere" };
export const QUIET_LINE: CSSProperties = { ...type(textStep.meta, 400, t.text2, 17), margin: 0, overflowWrap: "anywhere" };

/** The response line: a 2px rule at its left, padded 12, 13/20 `--text2`, one line; "Response" in `--label`, 6 before. */
export const RESPONSE_LINE: CSSProperties = { ...type(textStep.body, 400, t.text2, 22), margin: 0, borderLeft: `2px solid ${t.hairlineModule}`, paddingLeft: space[3], ...ellipsis };
/** "Response" and a space before the words: the space and 2.5 more make the board's 6. */
export const RESPONSE_WORD: CSSProperties = { color: t.label };

/** The app's mark: 20 square (16 small), radius 5, the control recipe, the app's logo or its initials. */
export function AppMark({ name, small = false }: { name: string; small?: boolean }) {
  const side = small ? 16 : 20;
  return (
    <span
      aria-hidden="true"
      data-testid="app-mark"
      style={{ ...CONTROL, boxShadow: "none", boxSizing: "border-box", flexShrink: 0, width: side, height: side, borderRadius: r.chip, display: "inline-flex", alignItems: "center", justifyContent: "center", overflow: "hidden", fontFamily: DM_MONO, fontSize: textStep.meta, fontWeight: 500, color: t.text2 }}
    >
      {markFor({ tool: name }) ? <ModelMark tool={name} size={14} /> : name.trim().slice(0, 2).toUpperCase()}
    </span>
  );
}

/** A name with its app's mark before it, 8 apart: a tool's or a repository's title. */
export function MarkedName({ name, children }: { name: string; children: ReactNode }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: space[2], minWidth: 0 }}>
      <AppMark name={name} />
      <span style={ellipsis}>{children}</span>
    </span>
  );
}

/** A picture's frame: 56 square, radius 6, `--tile`, 1px `--window-border`. */
export const PICTURE: CSSProperties = { width: 56, height: 56, flexShrink: 0, boxSizing: "border-box", borderRadius: r.control, background: t.well, border: `1px solid ${t.windowBorder}`, overflow: "hidden", display: "inline-flex", alignItems: "center", justifyContent: "center", color: t.label };
export const PICTURES: CSSProperties = { display: "flex", flexWrap: "wrap", gap: space[2], alignItems: "center" };
export const MORE_COUNT: CSSProperties = { ...type(textStep.meta, 400, t.text2), fontVariantNumeric: "tabular-nums" };

/** A link card: a row, gap 10, padding 8 10, radius 8, a hairline edge, `--surface`. */
export const LINK_CARD: CSSProperties = { display: "flex", alignItems: "center", gap: space[2], padding: `${space[2]}px ${space[3]}px`, borderRadius: r.card, border: `1px solid ${t.hairlineModule}`, background: t.surface, textDecoration: "none", boxSizing: "border-box", minWidth: 0 };
export const LINK_ADDRESS: CSSProperties = { fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "18px", color: t.text, ...ellipsis };

/** A found line: space-between, padding 8 10, radius 8, `--surface`, a hairline edge; its words 12.5 `--text2`. */
export const FOUND_LINE: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: space[3], padding: `${space[2]}px ${space[3]}px`, borderRadius: r.card, background: t.surface, border: `1px solid ${t.hairlineModule}`, minWidth: 0, ...type(textStep.meta, 400, t.text2, 17) };

/** The small code well: a 28 gutter, the data face 12/18, padded 8 0. */
export function SmallCodeWell({ text, lines = 3, testId = "code-lines", label }: { text: string; lines?: number; testId?: string; label?: string }) {
  const shown = text.replace(/(\r?\n)+$/, "").split(/\r?\n/).slice(0, lines);
  return (
    <div
      role="region"
      aria-label={label}
      data-testid="code-well-small"
      style={{ display: "grid", gridTemplateColumns: "28px minmax(0, 1fr)", background: t.well, border: `1px solid ${t.wellBorder}`, borderRadius: r.card, boxShadow: t.wellShadow, padding: `${space[2]}px 0`, fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "18px", minWidth: 0, overflow: "hidden" }}
    >
      <span aria-hidden="true" data-testid="code-gutter-numbers" style={{ whiteSpace: "pre", textAlign: "right", paddingRight: space[2], color: t.label, borderRight: `1px solid ${t.hairline}`, fontVariantNumeric: "tabular-nums" }}>
        {shown.map((_, at) => at + 1).join("\n")}
      </span>
      <pre data-testid={testId} style={{ margin: 0, paddingLeft: space[2], color: t.text, overflowX: "auto", fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "18px" }}>
        {shown.join("\n")}
      </pre>
    </div>
  );
}

/** Steps: a numbered list padded 18, 13.5/21. */
export const STEPS: CSSProperties = { margin: 0, paddingLeft: space[4], display: "flex", flexDirection: "column", ...type(textStep.body, 400, t.text, 22) };

/** A list: `--surface`, a hairline edge, radius 8; rows padded 7 10, space-between, a hairline between them. */
export const LIST_BOX: CSSProperties = { listStyle: "none", margin: 0, padding: 0, background: t.surface, border: `1px solid ${t.hairlineModule}`, borderRadius: r.card, minWidth: 0 };
export const listRow = (first: boolean): CSSProperties => ({ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: space[3], padding: `${space[2]}px ${space[3]}px`, minWidth: 0, ...(first ? null : { borderTop: `1px solid ${t.hairline}` }) });

/** A variable in a line of text: the data face 12, padded 0 4, radius 4, the control recipe, `--text`. */
export const VARIABLE: CSSProperties = { ...CONTROL, boxShadow: "none", fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "18px", padding: `0 ${space[1]}px`, borderRadius: r.chip, display: "inline-block", color: t.text, whiteSpace: "nowrap" };

/** A data-face line in a tile's body (a decision's answer, a dataset's columns). */
export const DATA_LINE: CSSProperties = { fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "18px", color: t.text, fontVariantNumeric: "tabular-nums", ...ellipsis };
