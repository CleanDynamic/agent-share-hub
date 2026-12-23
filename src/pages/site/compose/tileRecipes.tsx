/* CA-15b P3: the tile pieces, at the sizes of the boards "Tiles: prompts, results and parts" and "Tiles: agents, decisions
   and sources". Every paint is a token. The List's tiles and the readers' tiles take their look from here. */

import type { CSSProperties, ButtonHTMLAttributes, ReactNode, Ref } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { ModelMark } from "@/components/brand/ModelMark";
import type { ToolConnection } from "@/lib/build/graph";
import { connectionMarkOf } from "@/lib/build/route";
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

/** BP-03 (BP README Decision 3): a session on the build page is one row, a step tall: the tile's ground, padded as a phone
    tile on the left, at least 80 tall (76 on a phone), its harness mark 44 (40) and centred, then three lines. */
export const SESSION_ROW_MARK = { desktop: 44, phone: 40 } as const;
export const sessionRowStyle = (phone: boolean): CSSProperties => ({
  ...tileStyle(false, true),
  /* The chevron's 44 hit area reaches to within 6 (8) of the edge, as the artefact draws it; the lines then keep their room. */
  padding: phone ? `${space[3]}px 6px ${space[3]}px 14px` : `${space[3]}px ${space[2]}px ${space[3]}px ${space[4]}px`,
  flexDirection: "row",
  alignItems: "center",
  gap: phone ? space[3] : space[4],
  minHeight: phone ? 76 : 80,
  cursor: "pointer",
});
/** Its three lines: the name, the title, then one line of facts; the last two cut with an ellipsis. */
export const SESSION_ROW_LINES: CSSProperties = { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2, flex: "1 1 auto", minWidth: 0 };
export const SESSION_ROW_TITLE: CSSProperties = { ...type(textStep.body, 400, t.text, 20), ...ellipsis, maxWidth: "100%" };
export const SESSION_ROW_FACTS: CSSProperties = { ...type(textStep.meta, 400, t.text2, 17), fontVariantNumeric: "tabular-nums", ...ellipsis, maxWidth: "100%" };

export const TILE_HEAD: CSSProperties = { display: "flex", alignItems: "flex-start", gap: space[2], minWidth: 0 };
export const TILE_TEXT: CSSProperties = { display: "flex", flexDirection: "column", flexGrow: 1, minWidth: 0 };
/** The kind: 13, Text 3. */
export const TILE_EYEBROW: CSSProperties = { ...type(textStep.meta, 400, t.label, 17), ...ellipsis };
/** The title: 15/600. */
export const TILE_TITLE: CSSProperties = { ...type(textStep.body, 600, t.text, 20), margin: 0, ...ellipsis };

/** BP-04 (BP README Decision 4): Show all at a step's foot on the build page, inside the tile's own padding: 28 tall and lined up with
    the key text's words on desktop, full width and 36 tall on a phone. The tile's foot grows by its height and the gap above it. */
export const SHOW_ALL = { desktop: 28, phone: 36 } as const;
export const showAllStyle = (phone: boolean): CSSProperties => ({
  alignSelf: phone ? "stretch" : "flex-start",
  /* As the artefact draws it: the label starts at the key text's edge, the button's own padding hanging to its left. */
  marginLeft: phone ? 0 : TILE_INDENT - space[3],
  marginTop: space[1],
  height: phone ? SHOW_ALL.phone : SHOW_ALL.desktop,
  minHeight: phone ? SHOW_ALL.phone : SHOW_ALL.desktop,
  padding: `0 ${space[3]}px`,
  fontSize: textStep.meta,
});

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
  // The menu this opens (Radix `Trigger asChild`) hands its own pointer and focus handlers in `rest`; they run first, as in `TextButton`,
  // so the press that opens the menu is not replaced by the press that paints the button.
  const { state, handlers } = useInteractive<HTMLButtonElement>({
    onMouseEnter: rest.onMouseEnter,
    onMouseLeave: rest.onMouseLeave,
    onFocus: rest.onFocus,
    onBlur: rest.onBlur,
    onPointerDown: rest.onPointerDown,
    onPointerUp: rest.onPointerUp,
    onPointerCancel: rest.onPointerCancel,
  });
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

/** CS-07 (the recipe CS-01 Part 1 specifies; CS-01 itself has not run on this branch's main): the notepad layer, the surface a step's
    key text sits on. `t.notepad` with the `t.notepadEdge` ring, radius `r.card`, padded 10 12 (8 10 on a phone), its left edge in line
    with the number badge. Nowhere else draws its own. */
export const KEY_TEXT_LAYER = (phone = false, flush = false): CSSProperties => ({
  background: t.notepad,
  boxShadow: `inset 0 0 0 1px ${t.notepadEdge}`,
  borderRadius: r.card,
  padding: phone ? "8px 10px" : "10px 12px",
  /* BP-03 Part 3: on a phone the build page's key text starts at the tile's own padding (`flush`); the composer keeps the indent. */
  marginLeft: phone && flush ? 0 : TILE_INDENT,
  boxSizing: "border-box",
  minWidth: 0,
});

/** The key text's layer around whatever draws the text. */
export function KeyText({ children, phone = false, flush = false, testId = "key-text" }: { children: ReactNode; phone?: boolean; flush?: boolean; testId?: string }) {
  return (
    <div data-testid={testId} style={KEY_TEXT_LAYER(phone, flush)}>
      {children}
    </div>
  );
}

/** Synth 09: a tile's text, 15 Text 2. */
export const PROMPT_TEXT: CSSProperties = { ...type(textStep.body, 400, t.text2, 22), margin: 0, ...PREVIEW };
export const BODY_LINE: CSSProperties = { ...type(textStep.body, 400, t.text, 22), margin: 0, overflowWrap: "anywhere" };
export const QUIET_LINE: CSSProperties = { ...type(textStep.meta, 400, t.text2, 17), margin: 0, overflowWrap: "anywhere" };

/** The response line: a 2px rule at its left, padded 12, 13/20 `--text2`, one line; "Response" in `--label`, 6 before. */
export const RESPONSE_LINE: CSSProperties = { ...type(textStep.body, 400, t.text2, 22), margin: 0, borderLeft: `2px solid ${t.hairlineModule}`, paddingLeft: space[3], ...ellipsis };
/** "Response" and a space before the words: the space and 2.5 more make the board's 6. */
export const RESPONSE_WORD: CSSProperties = { color: t.label };

/**
 * RT-03: the route's measures (`design/reference/routes/README.md`), in one group. The connection mark: "MCP" in the data face
 * 11/15, a 1px border in the line colour, padding 0 4, at the control's corner (6: the scale has no 4). A custom entry's rows: a 120 label column. A pasted
 * config's found servers: their names in a 132 column.
 */
export const ROUTE = {
  labelColumn: 120,
  foundName: 132,
  mark: { size: 11, line: 15, padX: 4 },
  /** RT-07: the model picker's list. */
  modelList: 320,
  /** RT-08: a tile's route line: 13/18, 16 logos, 6 apart, 6 under the title. The session head's tools and a subagent's model: 14 logos. */
  line: { height: 18, logo: size.icon, gap: 6, above: 6, small: 14 },
  /** AG-06: the tool names' column in the opened calls. */
  call: 56,
} as const;

/** RT-03, RT-08: how a tool was connected, after its name, never in place of its logo: "MCP", "API", "CLI", "Plugin". Nothing for the other ways. */
export function ConnectionMark({ connection }: { connection: ToolConnection | null | undefined }) {
  const words = connectionMarkOf(connection ?? undefined);
  if (!words) return null;
  return (
    <span data-testid="connection-mark" style={{ display: "inline-flex", alignItems: "center", flexShrink: 0, boxSizing: "border-box", padding: `0 ${ROUTE.mark.padX}px`, border: `1px solid ${t.controlBorder}`, borderRadius: r.control, fontFamily: DM_MONO, fontSize: ROUTE.mark.size, lineHeight: `${ROUTE.mark.line}px`, color: t.text2, whiteSpace: "nowrap" }}>
      {words}
    </span>
  );
}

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

/** A name with its app's mark before it, 8 apart: a tool's or a repository's title. RT-03: `after` follows the name (a custom tool's connection mark). */
export function MarkedName({ name, children, after }: { name: string; children: ReactNode; after?: ReactNode }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: space[2], minWidth: 0 }}>
      <AppMark name={name} />
      <span style={ellipsis}>{children}</span>
      {after}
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

/* ── SW-03 P1: what each tile variant shows of a step that is a group ──
   README Decision 11 and CONNECTIVITY.md 4b ("A tile carries no more than its counts"). Where the whole group is drawn (the List
   on both pages, the phone tiles) nothing repeats it as a count; the compact variants draw the instruction only and count the rest
   in the footer's own style. Opening the step shows them. Every place reads this rule; none decides its own. */

export type GroupVariant = "list" | "map" | "strip" | "phone";

export const GROUP_VARIANT_RULE: Readonly<Record<GroupVariant, "group" | "instruction">> = {
  list: "group",
  map: "instruction",
  strip: "instruction",
  phone: "group",
};

/** Whether a variant draws the tiles of a group. A phone tile in a feed card is drawn as the strip. */
export const drawsGroup = (variant: GroupVariant, inFeed = false): boolean => (variant === "phone" && inFeed ? GROUP_VARIANT_RULE.strip : GROUP_VARIANT_RULE[variant]) === "group";

export const GROUP_COUNT_COPY = {
  /** LC-02: what a strip or map tile counts of the items attached to its prompt. */
  sent: (n: number) => `${n} attached`,
  outputs: (n: number) => `${n} ${n === 1 ? "output" : "outputs"}`,
} as const;

/**
 * "3 attached · 2 outputs": each only when more than none; null at zero, so nothing is drawn. LC-02: where the outputs are drawn
 * beside the tile (`outputsShown`, as on the map visualiser) they are not counted; where they are not, the count stays.
 */
export function groupCounts({ sent, outputs, outputsShown = false }: { sent: number; outputs: number; outputsShown?: boolean }): string | null {
  const parts = [sent > 0 ? GROUP_COUNT_COPY.sent(sent) : null, outputs > 0 && !outputsShown ? GROUP_COUNT_COPY.outputs(outputs) : null].filter((part): part is string => part !== null);
  return parts.length ? parts.join(" · ") : null;
}
