/* CA-15b P1: one set of modal recipes. Every tile modal is built from these pieces and sets no colour, size or radius of
   its own (`lookRules.test.ts` holds the modal files to that).

   The pieces, as the boards draw them (Dusk; every paint is a token, so Noon follows):

   - Frame: `--window`, 1px `--window-border`, radius 12, `--window-shadow`, overflow hidden. 560 wide, or 640 for the
     prompt window, code and decision. At most the window's height less 80: the header and footer stay, the middle scrolls.
   - Header: padding 20 20 18; the title 15/500 on 20; the subtitle 13/18 `--text2`, 4 below; icon buttons at the top right,
     6 apart.
   - Icon button: 28 square, radius 7, the control recipe, a 14 glyph in `--text2`; hover `--control-on` and `--text`.
   - Row: a 148 label column and the control, gap 16, centred, padding 12 20, a 1px `--hairline-module` rule above.
     "Top-aligned" puts the label 7 down; "no rule" drops the rule (straight after a group heading).
   - Label 13/18 `--text2`; strong label `--text` 500; hint 12/16 `--label`, 2 under its label; count in the data face,
     11.5 `--label`.
   - Block: padding 14 20 16, a rule above. Its head: the strong label at the left, then the count and small buttons at the
     right, 12 apart, at least 28 tall, 10 above the content.
   - Field: 32 tall, padding 0 10, the well, radius 8, 13 `--text`, placeholder `--label`. Focus: the border and a 1px ring
     in `--focus-ring`. A text area is a field padded 9 10 on 20, as tall as its rows.
   - Picker field: a field drawn as a button, the value (or the placeholder in `--label`) at the left and a 14 chevron at
     the right. Never a white button with centred words.
   - Segmented: the track (`--seg-track`, `--seg-border`, radius 8, padding 2, gap 2); items share the width, 28 tall,
     12.5 `--text2`, one line; the chosen one is `--control-on` with a `--seg-on-border` edge. Items that do not fit wrap
     onto a second line of the same height.
   - Option grid: three columns, gap 6; each option 32 tall, left-aligned, one line with an ellipsis, 1px
     `--window-border`, radius 8, 12.5 `--text2`. Hover `--tile`. Chosen: the selected recipe and `--text`.
   - Button: 32 tall, padding 0 12, radius 8, the control recipe, 13/500. Small: 28, padding 0 10, 12.5. Primary: the
     `PRIMARY` recipe. A disabled primary is the control with its words in `--text-disabled`.
   - Text link: 12.5 `--text2`, underlined 3 below in `--label` at half strength; hover `--text`.
   - Tag: 22 tall, padding 0 7, the control recipe, radius 5, the data face 11 `--text2`.
   - Optional section and rows: drawn by `OptionalSection.tsx` from the styles here.
   - Footer: padding 14 20, a rule above, `--window-foot`; a note at 12.5 `--label`, buttons at the right, 8 apart.
   - Group heading: padding 16 20 4, a rule above, 14/500/20 `--text`.
   - Panel: `--surface`, 1px `--hairline-module`, radius 10; its question field rows (96 label column, gap 12, padding 10 0,
     a `--hairline` rule above), option rows (16, 120, the rest, 28; gap 8) and fact rows (space-between, padding 9 14,
     13px, the key `--text2`, the value in the data face 12.5 `--text`).
   - Drop zone: 148 tall, the well, a 1px dashed `--seg-on-border` edge, radius 10; the words 13 `--text2`, then a small
     button, 10 apart.
   - Code well: the code editor field's own well and gutter (CA-11).

   Phones (under 768), which the boards do not draw: the same pieces in the existing `BottomSheet`. A row's label sits above
   its control, 6 apart; the option grid has two columns; fields and buttons are 44 tall at 16px; the footer stays at the
   bottom of the sheet. */

import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ChangeEvent,
  type CSSProperties,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  type TextareaHTMLAttributes,
} from "react";

import { Glyph, type GlyphName } from "@/components/brand/Glyph";
import { Notepad } from "@/components/brand/Notepad";
import { MobileIcon } from "@/components/brand/MobileIcon";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { BigButton } from "@/components/phone/BigButton";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { CONTROL, PRIMARY, SELECTED, WELL, controlPaint, hoverFill } from "@/lib/theme/refinedControl";
import { t, tokenAlpha } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE, textStep } from "@/lib/theme/type";
import { size, space } from "@/lib/theme/space";
import { r } from "@/lib/theme/radius";
import { ROUTE, TEXT_LINK_BOX } from "./tileRecipes";
import { AREA_LINE, AREA_MIN_HEIGHT, GROWS, useGrowingArea } from "./growingArea";
export { GrowArea, useGrowingArea } from "./growingArea";
export { useOptionalSections } from "./useOptionalSections";
import { PHONE_SHEET_RADIUS } from "@/components/shell/chromeSize";
import { SHEET_TOP_GAP } from "@/components/phone/BottomSheet";

/* ── sizes ── */

/** Synth 06: every window is 440 wide; a confirmation 420 and the shortcuts 460. */
export const MODAL_WIDTH = { standard: 440, wide: 440, confirm: 420, shortcuts: 460 } as const;

/* ── where a window stands (Synth 09) ──
   Every editor window on a computer stands in one place: its top edge pinned 48 from the top of the window (so opening an
   optional row grows it downward and nothing above moves), centred across, 440 wide at most `100vw - 32`, and at most the
   window's height less 48 above and below; its body scrolls inside. Below 768 every one is a bottom sheet instead.

   One ladder of layers, so a window opened over another, a menu opened inside one, and the notepad over any of them always
   land in the right order (each scrim is its window's layer less one). */
export const WINDOW_TOP = 48;
export { LAYER } from "./layers";
import { LAYER } from "./layers";

/** A window's placement and frame on a computer, at its layer. */
export const windowPlacement = (width: number, layer: number = LAYER.window): CSSProperties => ({
  position: "fixed",
  top: WINDOW_TOP,
  left: "50%",
  transform: "translateX(-50%)",
  zIndex: layer,
  ...frameStyle(width),
  maxHeight: `calc(100dvh - ${2 * WINDOW_TOP}px)`,
});

/** The scrim under a window at `layer`. */
export const scrimAt = (layer: number = LAYER.window): CSSProperties => ({ position: "fixed", inset: 0, background: t.scrim, zIndex: layer - 1 });

/** The side padding every row, block and optional row carries inside a modal. WD-01 (Decision 3): 24, `space[6]`. */
export const MODAL_PAD = space[6];

/**
 * How far a row pads itself in from the window's edges. A modal's form provides 20 (its rows run edge to edge and pad
 * themselves); anywhere else (Details, a sheet) it is 0 and the rows sit in their container's own padding.
 */
export const ModalInset = createContext(0);

/** UX-02 P11: the labels of the required fields the window's footer names as not complete ("Required: Name, Text"). */
export const MissingFields = createContext<ReadonlySet<string>>(new Set());
/** The labels in a footer's missing line, one by one. */
export const missingSet = (missing: string | null | undefined): ReadonlySet<string> => new Set((missing ?? "").split(", ").map((label) => label.trim()).filter(Boolean));

export const FIELD_REQUIRED_COPY = "Required";

/** UX-02 P11: under a field the footer names as required, the same words, at once: the modal's own error line, no motion. Not an
 *  alert: the footer's status line already says it. */
function FieldRequired({ label }: { label: string }) {
  return useContext(MissingFields).has(label) ? <FieldRequiredLine /> : null;
}

/** The line itself, for a window that keeps its own footer (the Card's "Required: a title"). */
export function FieldRequiredLine() {
  return (
    <span data-testid="field-required" style={type(textStep.meta, 400, t.text, 17)}>
      {FIELD_REQUIRED_COPY}
    </span>
  );
}
export const useModalInset = (): number => useContext(ModalInset);

/* ── type ── */

const type = (px: number, weight: 400 | 500, color: string, line?: number): CSSProperties => ({
  fontFamily: FIGTREE,
  fontSize: px,
  fontWeight: weight,
  lineHeight: line ? `${line}px` : "normal",
  color,
});

/** WD-01 (Decision 1): a window's title, `textStep.title` (20) at 500, wrapping, never cut. */
export const TITLE: CSSProperties = { ...type(textStep.title, 500, t.text, 28), margin: 0, overflowWrap: "anywhere" };
/* WD-02 (Decision 1): the six roles. Title 20/500, section head 17/500, body 15/400, field label and fact key 13/500 `--text2`,
   meta 13/400 `--label`, data 13 mono `--text`. Nothing at 600. */
export const SUBTITLE: CSSProperties = { ...type(textStep.meta, 400, t.label, 16), margin: `${space[1]}px 0 0` };
/** The field label and the fact key: 13/500 `--text2`. */
export const LABEL: CSSProperties = type(textStep.meta, 500, t.text2, 16);
export const STRONG_LABEL: CSSProperties = { ...LABEL, lineHeight: "20px" };
export const HINT: CSSProperties = type(textStep.meta, 400, t.label, 16);
export const COUNT: CSSProperties = { fontFamily: DM_MONO, fontSize: textStep.meta, fontWeight: 400, lineHeight: "17px", color: t.text, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
export const GROUP_TITLE: CSSProperties = { ...type(textStep.section, 500, t.text, 24), margin: 0 };
/** WD-01 (Decision 1): a section's head inside a step window, `textStep.section` (17) at 500. */
export const SECTION_TITLE: CSSProperties = { ...type(textStep.section, 500, t.text, 24), margin: 0 };
export const NOTE: CSSProperties = type(textStep.meta, 400, t.label, 17);
/** Plain words inside a modal's body (a file's name, a line the modal says). */
export const BODY_TEXT: CSSProperties = type(textStep.body, 400, t.text, 19);
export const DATA_FACE: CSSProperties = { fontFamily: DM_MONO };
export const ELLIPSIS: CSSProperties = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 };

/* Synth 06: no lines between rows. */
const rule = (_edge?: string): CSSProperties => ({});

/* ── the frame ── */

export const frameStyle = (width: number): CSSProperties => ({
  width,
  maxWidth: "calc(100vw - 32px)",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
  padding: 0,
  borderRadius: r.window,
  background: t.window,
  border: 0,
  boxShadow: t.windowShadow,
  color: t.text,
  fontFamily: FIGTREE,
});

export const HEADER: CSSProperties = { display: "flex", alignItems: "flex-start", gap: space[3], padding: `${space[6]}px ${space[6]}px 0`, flexShrink: 0 };
export const HEADER_TEXT: CSSProperties = { display: "flex", flexDirection: "column", flexGrow: 1, minWidth: 0 };
export const HEADER_ICONS: CSSProperties = { display: "flex", alignItems: "center", gap: space[2], flexShrink: 0 };

/** The middle: every row and block pads itself (a block 16 above and below, so two sections are 32 apart), so the body pads only
    the rest of WD-01's 24 at its top and foot; it scrolls on a computer. */
export const bodyStyle = (phone: boolean): CSSProperties =>
  phone ? { display: "flex", flexDirection: "column", minWidth: 0, padding: "4px 0 12px" } : { display: "flex", flexDirection: "column", flex: "1 1 auto", minHeight: 0, overflowY: "auto", minWidth: 0, padding: `${space[2]}px 0` };

export const footerStyle = (phone: boolean): CSSProperties => ({
  display: "flex",
  alignItems: "center",
  gap: space[2],
  flexShrink: 0,
  ...rule(),
  background: t.windowFoot,
  ...(phone
    ? /* Prompt 24: pinned to the sheet's foot on Surface, run out to its edges (the sheet's content sits 16 in), over the inset. */
      { position: "sticky", bottom: 0, margin: `${space[3]}px -16px 0`, padding: `${space[3]}px 16px calc(${space[3]}px + env(safe-area-inset-bottom))`, background: t.surface, flexWrap: "wrap", zIndex: 1 }
    : { padding: space[6] }),
});

/** The footer's note, at the left: it takes the room the buttons leave. */
export const FOOT_NOTE: CSSProperties = { ...NOTE, flexGrow: 1, minWidth: 0, overflowWrap: "anywhere" };

/* ── SW-06: the progression window ── */

/** The progression's head: the window's header on a computer; on a phone the step sheet's (`FullPromptWindow`), which pads itself. */
export const progressionHeader = (phone: boolean): CSSProperties => (phone ? { ...HEADER, padding: "4px 0 16px" } : HEADER);

/** The progression's eyebrow, "Session 2 · Question 3 of 7": the subtitle recipe, set above the title. */
export const EYEBROW_LINE: CSSProperties = { ...SUBTITLE, margin: `0 0 ${space[1]}px` };

/** A progress bar's track: the import bar's (`ImportingPieces.tsx`), 4 tall, radius 2, on `--hairline`. */
export const PROGRESS_TRACK: CSSProperties = { flex: "1 1 auto", minWidth: 0, height: 4, borderRadius: 2, background: t.hairline, overflow: "hidden" };
/** Its fill, `--text2`, to `share` (0 to 1) of the track. */
export const progressFill = (share: number): CSSProperties => ({ width: `${Math.min(1, Math.max(0, share)) * 100}%`, height: "100%", background: t.text2 });
/** The bar's row under the progression's head: the header's side padding on a computer, the sheet's own on a phone. */
export const progressRow = (phone: boolean): CSSProperties => ({ display: "flex", flexShrink: 0, padding: phone ? `0 0 ${space[3]}px` : `${space[3]}px ${MODAL_PAD}px 0` });
/**
 * SW-09: the one line right above a progression's buttons (Describe it's privacy line): on a computer its own row over the
 * footer, in the body's side padding; on a phone the sticky footer's first row, the whole width, so a keyboard never hides it.
 */
export const describeNoteRow = (phone: boolean): CSSProperties =>
  phone ? { display: "flex", flex: "1 0 100%", minWidth: 0, padding: `0 0 ${space[2]}px` } : { display: "flex", flexShrink: 0, padding: `${space[2]}px ${MODAL_PAD}px` };
/**
 * A body that keeps the height of the tallest screen it has shown, so the footer does not jump: on a computer that height is its
 * basis, and it still gives way to a window cut short by the screen (it scrolls); on a phone the sheet scrolls, so it is a floor.
 */
export const keptHeight = (phone: boolean, tallest: number): CSSProperties =>
  phone ? { ...bodyStyle(true), flex: "1 0 auto", minHeight: tallest } : { ...bodyStyle(false), flex: tallest > 0 ? `0 1 ${tallest}px` : "1 1 auto" };
/** The answer on a review row, and what it came from after it in `--label`. */
export const REVIEW_ANSWER: CSSProperties = { ...type(textStep.body, 400, t.text, 19), flex: "1 1 auto", minWidth: 0, overflowWrap: "anywhere" };
export const REVIEW_NOTE: CSSProperties = type(textStep.meta, 400, t.label, 19);
/** A review row's content: the answer, then Edit at the right. */
export const REVIEW_LINE: CSSProperties = { display: "flex", alignItems: "baseline", gap: space[3], minWidth: 0 };
/**
 * Prompt 24's step sheet on a phone (`FullPromptWindow`, and SW-06's progression): a full sheet 59 below the top, on Card, radius
 * 16 at the top, its foot at the keyboard's top (`bottom`).
 */
export const stepSheetStyle = (bottom: number, layer: number): CSSProperties => ({
  position: "fixed",
  zIndex: layer,
  left: 0,
  right: 0,
  bottom,
  top: SHEET_TOP_GAP,
  boxSizing: "border-box",
  overflowY: "auto",
  // SW-07 P5: a field focused with the keyboard open scrolls clear of the sticky footer (Back, Skip, Next), not under it.
  scrollPaddingBottom: space[16] + space[4],
  padding: "16px 16px 0",
  borderRadius: `${PHONE_SHEET_RADIUS}px ${PHONE_SHEET_RADIUS}px 0 0`,
  background: t.module,
  color: t.text,
  fontFamily: FIGTREE,
});
/** The window's one column: the head, the body, and the footer (pushed to the sheet's foot on a phone; under a body that scrolls on a computer). */
export const windowColumn = (phone: boolean): CSSProperties => (phone ? { display: "flex", flexDirection: "column", minHeight: "100%" } : { display: "flex", flexDirection: "column", minHeight: 0, flex: "1 1 auto" });
/** A footer at the foot of a sheet's column, over the bottom inset. */
export const footAtSheetEnd = (phone: boolean): CSSProperties => ({ ...footerStyle(phone), ...(phone ? { paddingBottom: "calc(12px + env(safe-area-inset-bottom))", marginTop: "auto" } : null) });
/** The footer's two sides: Back at the left, Skip and Next at the right. */
export const FOOT_SIDE: CSSProperties = { display: "flex", alignItems: "center", gap: space[2], flexWrap: "wrap" };
export const FOOT_SPLIT: CSSProperties = { display: "flex", alignItems: "center", gap: space[2], flex: "1 1 auto", minWidth: 0, justifyContent: "space-between", flexWrap: "wrap" };

/* ── icon button ── */

export interface IconSquareProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  glyph: GlyphName;
  label: string;
  phone?: boolean;
  /** WD-01 (audit A-05): a header arrow with nowhere to go. Its glyph is dimmed and its fill kept; it stays in the tab order and
      says why (its `label`), and a click does nothing. */
  dimmed?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/** WD-01: `size.control` (32) square, the control recipe, a 16 glyph in `--text2` (44 on a phone). */
export function IconSquare({ glyph, label, phone = false, dimmed = false, style, onClick, ...rest }: IconSquareProps) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({}, { disabled: rest.disabled || dimmed });
  const side = phone ? size.touch : size.control;
  return (
    <button
      type="button"
      aria-label={label}
      data-hit=""
      aria-disabled={dimmed || undefined}
      data-dimmed={dimmed ? "" : undefined}
      onClick={dimmed ? undefined : onClick}
      {...rest}
      {...handlers}
      style={{
        ...controlPaint(dimmed ? {} : state),
        width: side,
        height: side,
        padding: 0,
        flexShrink: 0,
        boxSizing: "border-box",
        borderRadius: r.control,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        color: dimmed ? t.textDisabled : state.hovered ? t.text : t.text2,
        cursor: rest.disabled || dimmed ? "default" : "pointer",
        ...(rest.disabled ? { filter: t.dimFilter } : null),
        ...ring(state.focusVisible),
        ...style,
      }}
    >
      <Glyph name={glyph} size={size.icon} />
    </button>
  );
}

/* ── WD-01: the one header and footer of every step window (README Decisions 4 and 5) ── */

export const WINDOW_COPY = {
  close: "Close",
  previous: "Previous step",
  next: "Next step",
  /** The previous square at the first step, the next at the last: dimmed, and said. */
  noEarlier: "No earlier step",
  noLater: "No later step",
} as const;

/** Where previous or next goes: what it is called ("Step 2 · Draft the router") and how to get there. Null: nowhere. */
export interface WindowNeighbour {
  label: string;
  go: () => void;
}

/** A window's neighbours. Absent on a window that has none (an adding window); either side null at the first or last step. */
export interface WindowNav {
  previous: WindowNeighbour | null;
  next: WindowNeighbour | null;
}

/** Line 1 and line 3: 13, `--label`. */
export const WINDOW_EYEBROW: CSSProperties = { ...type(textStep.meta, 400, t.label, 20), margin: 0, flex: "1 1 auto", minWidth: 0, overflowWrap: "anywhere" };
export const WINDOW_PLACE: CSSProperties = { ...type(textStep.meta, 400, t.label, 20), margin: 0, overflowWrap: "anywhere" };

/** The header's padding: 24 at the top and sides (the body pads its own top); a phone's sheet pads itself. */
export const windowHeaderStyle = (phone: boolean): CSSProperties => ({
  display: "flex",
  flexDirection: "column",
  gap: space[1],
  flexShrink: 0,
  minWidth: 0,
  padding: phone ? `${space[1]}px 0 ${space[4]}px` : `${space[6]}px ${space[6]}px 0`,
});

export interface WindowHeaderProps {
  /** LP-12: over line 1, the way back to the group the piece is one of ("Step 8 › Cart review"). */
  crumb?: ReactNode;
  /** Line 1: the place line cut to number and kind ("1.1 · Dataset · Step 1", "Add a dataset · Step 2"). */
  eyebrow: ReactNode;
  eyebrowTestId?: string;
  /** Line 2: the title. The caller draws it (a `Dialog.Title` at `TITLE`, or an editable title field at the same size). */
  title: ReactNode;
  /** Line 3: the rest of the place line ("Session 1 · Claude Code · 2 Nov 2026 · Step 1 of 9"). Empty: not drawn. */
  place?: ReactNode;
  placeTestId?: string;
  /** Previous and next. Absent: not drawn (an adding window, a window with no neighbours). */
  nav?: WindowNav | null;
  /** The close square, drawn by the caller where it must be a `Dialog.Close`; else `onClose` draws one. */
  close?: ReactNode;
  onClose?: () => void;
  closeLabel?: string;
  /** Under line 3: a progression's bar, a credit line. */
  children?: ReactNode;
  phone: boolean;
  testId?: string;
}

/** The arrows: both drawn whenever the window has neighbours; the one with none is dimmed and says so. */
export function WindowNavSquares({ nav, phone }: { nav: WindowNav; phone: boolean }) {
  return (
    <>
      <IconSquare
        glyph="larr"
        phone={phone}
        data-testid="window-previous"
        dimmed={!nav.previous}
        label={nav.previous ? `${WINDOW_COPY.previous}: ${nav.previous.label}` : WINDOW_COPY.noEarlier}
        onClick={() => nav.previous?.go()}
      />
      <IconSquare
        glyph="rarr"
        phone={phone}
        data-testid="window-next"
        dimmed={!nav.next}
        label={nav.next ? `${WINDOW_COPY.next}: ${nav.next.label}` : WINDOW_COPY.noLater}
        onClick={() => nav.next?.go()}
      />
    </>
  );
}

/**
 * WD-01: the header every step window draws (Decision 5). Line 1 the eyebrow at 13 `--label`, with previous, next and close as
 * 32 squares at its right; line 2 the title at 20/500, wrapping; line 3 the rest of the place line at 13 `--label`. No subtitle.
 */
export function WindowHeader({ crumb, eyebrow, eyebrowTestId = "window-eyebrow", title, place, placeTestId = "window-place", nav, close, onClose, closeLabel = WINDOW_COPY.close, children, phone, testId = "modal-header" }: WindowHeaderProps) {
  const icons = nav || close || onClose;
  return (
    <div data-testid={testId} data-ui="window-header" style={windowHeaderStyle(phone)}>
      {crumb}
      <div style={{ display: "flex", alignItems: "center", gap: space[3], minHeight: icons ? size.control : undefined, minWidth: 0 }}>
        <p data-testid={eyebrowTestId} style={WINDOW_EYEBROW}>
          {eyebrow}
        </p>
        {icons ? (
          <div style={HEADER_ICONS}>
            {nav ? <WindowNavSquares nav={nav} phone={phone} /> : null}
            {close ?? (onClose ? <IconSquare glyph="x" label={closeLabel} phone={phone} onClick={onClose} /> : null)}
          </div>
        ) : null}
      </div>
      {title}
      {place ? (
        <p data-testid={placeTestId} style={WINDOW_PLACE}>
          {place}
        </p>
      ) : null}
      {children}
    </div>
  );
}

/**
 * WD-01: the footer every step window draws (Decision 4). Left: the save status, or a reader's comment count, at 13 `--label`.
 * Right: one action. A progression keeps its Back, Skip and Next there; a phone keeps its Back and Next.
 */
export function WindowFooter({ status, statusTestId = "modal-status", children, phone, style }: { status?: ReactNode; statusTestId?: string; children?: ReactNode; phone: boolean; style?: CSSProperties }) {
  return (
    <div data-testid="modal-footer" data-ui="window-footer" style={{ ...footAtSheetEnd(phone), ...style }}>
      <span data-testid={statusTestId} role="status" style={FOOT_NOTE}>
        {status}
      </span>
      {children}
    </div>
  );
}

/* ── RT-03: a server a pasted config names ── */

/** One server found in a pasted config: its mark, its name, and what it is in 13 `--text2` ("Local (stdio) · uvx blender-mcp · listed"). */
export function FoundRow({ mark, name, line, testId = "found-server" }: { mark: ReactNode; name: string; line: string; testId?: string }) {
  return (
    <div data-testid={testId} style={{ display: "grid", gridTemplateColumns: `${size.icon}px ${ROUTE.foundName}px minmax(0, 1fr)`, alignItems: "center", columnGap: space[3], minHeight: 36, borderTop: `1px solid ${t.hairline}`, minWidth: 0 }}>
      {mark}
      <span style={{ ...type(textStep.body, 400, t.text, 20), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
      <span style={{ ...type(textStep.meta, 400, t.text2, 16), overflowWrap: "anywhere" }}>{line}</span>
    </div>
  );
}

/* ── rows and blocks ── */

export interface RowProps {
  label: string;
  /** The control's id, so the label points at it. With `group`, the id the group is named by. */
  id: string;
  group?: boolean;
  /** One grey line under the label ("Credited on the build page"). */
  hint?: string;
  /** The label sits 7 down, for a control taller than one line. */
  top?: boolean;
  /** No rule above: straight after a group heading. */
  noRule?: boolean;
  phone: boolean;
  testId?: string;
  /** RT-03: the label column's width, when the screen's rows use another (a custom entry's rows: `ROUTE.labelColumn`). */
  column?: number;
  children: ReactNode;
}

/** A short field: its label in a 148 column, its control beside it; stacked on a phone. */
export function Row({ label, id, group = false, hint, top = false, noRule = false, phone, testId = "field-row", column = 148, children }: RowProps) {
  const inset = useModalInset();
  const labelBlock = (
    <span style={{ display: "flex", flexDirection: "column", gap: 2, paddingTop: top && !phone ? 7 : 0, minWidth: 0 }}>
      {group ? (
        <span id={id} style={LABEL}>
          {label}
        </span>
      ) : (
        <label htmlFor={id} style={LABEL}>
          {label}
        </label>
      )}
      {hint ? <span style={HINT}>{hint}</span> : null}
    </span>
  );
  return (
    <div
      role={group ? "group" : undefined}
      aria-labelledby={group ? id : undefined}
      data-testid={testId}
      style={{
        display: "grid",
        gridTemplateColumns: phone ? "minmax(0, 1fr)" : `${column}px minmax(0, 1fr)`,
        columnGap: space[4],
        rowGap: space[2],
        alignItems: top || phone ? "start" : "center",
        padding: `${space[1]}px ${inset}px`,
        minHeight: 48,
        boxSizing: "border-box",
        minWidth: 0,
        ...(noRule ? null : rule()),
      }}
    >
      {labelBlock}
      <div style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
        {children}
        <FieldRequired label={label} />
      </div>
    </div>
  );
}

export interface BlockProps {
  /** Names the block for a screen reader when it is a group. */
  label?: string;
  noRule?: boolean;
  testId?: string;
  children: ReactNode;
}

/** A full-width block: padding 14 20 16, a rule above. */
export function Block({ label, noRule = false, testId, children }: BlockProps) {
  const inset = useModalInset();
  // UX-02 P11: a block's field is named by its label, or by the BlockHead it starts with.
  const head = Children.toArray(children).find((child): child is ReactElement<BlockHeadProps> => isValidElement(child) && child.type === BlockHead);
  const named = label ?? head?.props.label;
  return (
    <div
      role={label ? "group" : undefined}
      aria-label={label}
      data-testid={testId}
      style={{ display: "flex", flexDirection: "column", gap: space[3], padding: `${space[4]}px ${inset}px`, minWidth: 0, ...(noRule ? null : rule()) }}
    >
      {children}
      {named ? <FieldRequired label={named} /> : null}
    </div>
  );
}

export interface BlockHeadProps {
  /** The strong label at the left. */
  label: string;
  /** The control it names: the label is a `<label>` for it. */
  htmlFor?: string;
  /** An id for the label, so a group can be named by it. */
  id?: string;
  /** Draw the label as a group title (14/500), as the decision's "Questions". */
  heading?: boolean;
  /** At the right, in the data face. */
  count?: ReactNode;
  countTestId?: string;
  /** Small buttons at the right, after the count. */
  children?: ReactNode;
}

export function BlockHead({ label, htmlFor, id, heading = false, count, countTestId, children }: BlockHeadProps) {
  /* WD-02: a block's head is a section head (17/500) or a field label (13/500), on a phone too. */
  const style = heading ? SECTION_TITLE : STRONG_LABEL;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: space[3], minHeight: 28, minWidth: 0 }}>
      {htmlFor ? (
        <label id={id} htmlFor={htmlFor} style={{ ...style, flexGrow: 1, minWidth: 0 }}>
          {label}
        </label>
      ) : heading ? (
        <h3 id={id} data-section-head="" style={{ ...style, flexGrow: 1, minWidth: 0 }}>
          {label}
        </h3>
      ) : (
        <span id={id} style={{ ...style, flexGrow: 1, minWidth: 0 }}>
          {label}
        </span>
      )}
      {count !== undefined && count !== null && count !== "" ? (
        <span data-testid={countTestId} style={COUNT}>
          {count}
        </span>
      ) : null}
      {children}
    </div>
  );
}

/** A hint line under a control or a block's content. */
export function Hint({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <span data-testid={testId} style={HINT}>
      {children}
    </span>
  );
}

/** SW-10: the window's main input. It takes focus when the window opens (`firstFocus`); it draws nothing of its own. */
export function MainInput({ children }: { children: ReactNode }) {
  return (
    <div data-main-input="" style={{ display: "contents" }}>
      {children}
    </div>
  );
}

/** SW-10: "Read from the file" after a value the window filled in, in `t.label`, until the builder saves or changes it. */
export function WorkedOut({ children }: { children: ReactNode }) {
  return (
    <span data-testid="worked-out" style={HINT}>
      {children}
    </span>
  );
}

/** A count on its own line, in the data face (the board's "No variables yet"). */
export function Count({ children, testId, style }: { children: ReactNode; testId?: string; style?: CSSProperties }) {
  return (
    <span data-testid={testId} style={{ ...COUNT, ...style }}>
      {children}
    </span>
  );
}

/** A group heading: padding 16 20 4, a rule above, 14/500. */
export function GroupHeading({ children, id }: { children: ReactNode; id?: string }) {
  const inset = useModalInset();
  return (
    <div style={{ padding: `${space[4]}px ${inset}px ${space[1]}px`, ...rule() }}>
      <h3 id={id} data-section-head="" style={SECTION_TITLE}>
        {children}
      </h3>
    </div>
  );
}

/* ── fields ── */

export const fieldStyle = (phone: boolean, extra: CSSProperties = {}): CSSProperties => ({
  ...WELL,
  boxSizing: "border-box",
  width: "100%",
  height: phone ? size.touch : size.control,
  padding: `0 ${space[3]}px`,
  borderRadius: r.control,
  ...type(phone ? 16 : 15, 400, t.text),
  ...extra,
});

export const areaStyle = (phone: boolean, rows: number, extra: CSSProperties = {}): CSSProperties => ({
  ...WELL,
  boxSizing: "border-box",
  width: "100%",
  /* WD-03: at least four lines, then as tall as its text; no handle, no inner scroll. */
  minHeight: Math.max(AREA_MIN_HEIGHT, rows * 20 + 2 * space[2] + 2),
  padding: "8px 12px",
  borderRadius: r.control,
  ...GROWS,
  ...type(phone ? 16 : 15, 400, t.text, 20),
  ...extra,
});

/** Focus: the border and a 1px ring in `--focus-ring`, drawn while the field has focus. */
export const FIELD_FOCUS: CSSProperties = { boxShadow: `inset 0 0 0 1px ${t.focusRing}`, outline: `1px solid ${t.focusRing}`, outlineOffset: 0 };

function useFocused<E extends HTMLElement>(onFocus?: (event: React.FocusEvent<E>) => void, onBlur?: (event: React.FocusEvent<E>) => void) {
  const [focused, setFocused] = useState(false);
  return {
    focused,
    onFocus: (event: React.FocusEvent<E>) => {
      setFocused(true);
      onFocus?.(event);
    },
    onBlur: (event: React.FocusEvent<E>) => {
      setFocused(false);
      onBlur?.(event);
    },
  };
}

export interface FieldInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "style" | "width"> {
  phone: boolean;
  /** The data face (Geist Mono): keys, versions, paths, addresses. */
  mono?: boolean;
  /** A fixed width in px; absent, it fills its column. */
  width?: number;
  /** WD-01: a window's title as a field: its words at the title's 20/500, the field as tall as they need. */
  headline?: boolean;
  /** CL-08: how far in the words start, past a glyph drawn over the field. */
  inset?: number;
  ref?: Ref<HTMLInputElement>;
}

/**
 * F31: a placeholder is an example, never a value: it is drawn in `--label`, a step dimmer than the `--text` the maker types, in
 * both themes. `::placeholder` cannot be set inline, so the one generated utility that spends the token does it (as ui/input.tsx).
 */
export const PLACEHOLDER_CLASS = "placeholder:text-[color:var(--label)]";

/** A field: 32 tall, the well, radius 8 (44 and 16px on a phone). */
export function FieldInput({ phone, mono = false, width, headline = false, inset, onFocus, onBlur, type: kind = "text", ...rest }: FieldInputProps) {
  const focus = useFocused<HTMLInputElement>(onFocus, onBlur);
  return (
    <input
      type={kind}
      className={PLACEHOLDER_CLASS}
      {...rest}
      data-focused={focus.focused || undefined}
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
      style={fieldStyle(phone, { ...(mono ? { ...DATA_FACE, fontVariantNumeric: "tabular-nums" } : null), ...(width ? { width, maxWidth: "100%" } : null), ...(inset ? { paddingLeft: inset } : null), ...(headline ? { fontSize: textStep.title, fontWeight: 500, lineHeight: "28px", height: size.control + space[2] } : null), ...(focus.focused ? FIELD_FOCUS : { outline: "none" }) })}
    />
  );
}

export interface FieldAreaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "style"> {
  /** AG-03: never taller than `rows`: a whole file is pasted in it, and what was read from it is under it. It scrolls inside; the notepad shows it whole. */
  capped?: boolean;
  phone: boolean;
  rows: number;
  mono?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
  /** The box's optional title; with `onTitleChange` the caller owns it, without them it is kept here. */
  title?: string;
  onTitleChange?: (title: string) => void;
  /** Prompt 24: on a phone a tap on the box opens the notepad at once (a system prompt's Text, What's missing). */
  tapOpens?: boolean;
  /** WD-05: false draws no "Title · optional" row above the box (the prompt window's response); a title already kept is still carried. Default true. */
  titled?: boolean;
  /** CN-04: drawn under the box, inside the element that holds it: the reference list. */
  under?: ReactNode;
}

/** The text a native control now holds, written back so a controlled field's own `onChange` runs. */
function writeBack(box: HTMLTextAreaElement, text: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  set?.call(box, text);
  box.dispatchEvent(new Event("input", { bubbles: true }));
}

/* ── Synth 09: titled text boxes ──
   A window's boxes start from the titles the tile has (`seed`, by box name) and, when its form is submitted, hand every
   box's title to `commit` (blank ones too, so a cleared title comes off). `expand` names a box to open in the notepad as the
   window opens: a tile's titled row does that, and Done then saves the window. Provided round a window by whoever opens it
   (the editor page for an Add, the tile's own edit window); without it a title lives only while the window is open. */

export interface BoxTitleSink {
  seed?: Readonly<Record<string, string>>;
  commit?: (titles: Record<string, string>) => void;
  expand?: string | null;
  /** A window that saves as it goes (the prompt window): a box's title, written when its title field is left or the notepad is Done. */
  onTitle?: (name: string, title: string) => void;
}
export const BoxTitleSinkContext = createContext<BoxTitleSink>({});

/** What a form gives its boxes: where each one writes its title, and how Done in an expanded box saves the window. */
export interface BoxTitleCollector {
  set: (name: string, title: string) => void;
  submit: () => void;
}
export const BoxTitleCollectorContext = createContext<BoxTitleCollector | null>(null);

/** The words a box is called, for the notepad's head: its own name, or its label's. */
function nameOf(box: HTMLTextAreaElement | null): string {
  if (!box) return "Text";
  const named = box.getAttribute("aria-label");
  if (named) return named;
  const label = box.id ? document.querySelector(`label[for="${CSS.escape(box.id)}"]`) : null;
  return label?.textContent?.trim() || "Text";
}

/** Prompt 24: on a phone a box's optional title is a 36 tall field above it. */
export const PHONE_TITLE_FIELD = 36;

/**
 * A text area, as Synth 06 draws every text box in a modal: empty (no placeholder words), with an optional title above it
 * ("Title · optional", a 32 tall field) and an Expand button in its top right corner that opens the text in the notepad.
 * The title is shared with the notepad: editing one edits the other. An untitled box shows nowhere else.
 */
/* `placeholder` is accepted so callers compile and is not drawn: a box in a modal is empty. */
export function FieldArea({ phone, rows, mono = false, titled = true, onFocus, onBlur, title, onTitleChange, ref, placeholder: _placeholder, tapOpens = false, under, capped = false, ...rest }: FieldAreaProps) {
  const focus = useFocused<HTMLTextAreaElement>(onFocus, onBlur);
  const box = useRef<HTMLTextAreaElement | null>(null);
  useGrowingArea(box, typeof rest.value === "string" ? rest.value : undefined);
  const expand = useRef<HTMLButtonElement>(null);
  const sink = useContext(BoxTitleSinkContext);
  const collector = useContext(BoxTitleCollectorContext);
  const [kept, setKept] = useState(title ?? (rest["aria-label"] ? (sink.seed?.[rest["aria-label"]] ?? "") : ""));
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  /** Opened from the tile's titled row: Done saves the window too. */
  const [fromTile, setFromTile] = useState(false);
  const shownTitle = onTitleChange ? (title ?? "") : kept;
  const setTitle = (next: string) => {
    if (onTitleChange) onTitleChange(next);
    else setKept(next);
    collector?.set(nameOf(box.current), next);
  };
  const name = rest["aria-label"] ?? "";
  /* A box named by its <label> (not aria-label) learns its name once drawn: its seeded title, and the box the tile asked for. */
  useEffect(() => {
    const named = nameOf(box.current);
    const seeded = sink.seed?.[named];
    if (!onTitleChange && !kept && seeded) {
      setKept(seeded);
      collector?.set(named, seeded);
    } else if (shownTitle) collector?.set(named, shownTitle);
    if (sink.expand && sink.expand === named) {
      setText(box.current?.value ?? "");
      setFromTile(true);
      setOpen(true);
    }
    // Once, as the window opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const titleId = useId();
  return (
    <div data-testid="field-area" style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
      {titled ? (
        <div style={{ display: "grid", gridTemplateColumns: phone ? "minmax(0, 1fr)" : "96px minmax(0, 1fr)", columnGap: space[3], rowGap: space[1], alignItems: "center" }}>
          <label htmlFor={titleId} style={{ ...HINT, whiteSpace: "nowrap" }}>
            Title · optional
          </label>
          <input
            id={titleId}
            type="text"
            aria-label={name ? `${name} title` : undefined}
            value={shownTitle}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={() => {
              if (!collector) sink.onTitle?.(nameOf(box.current), shownTitle);
            }}
            style={{ ...fieldStyle(phone, { height: phone ? PHONE_TITLE_FIELD : 32, fontSize: phone ? 16 : 13 }), outline: "none" }}
          />
        </div>
      ) : null}
      <div style={{ position: "relative", minWidth: 0 }}>
        <textarea
          rows={rows}
          {...rest}
          ref={(node) => {
            box.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) (ref as { current: HTMLTextAreaElement | null }).current = node;
          }}
          data-focused={focus.focused || undefined}
          onFocus={focus.onFocus}
          onBlur={focus.onBlur}
          {...(phone && tapOpens
            ? {
                readOnly: true,
                "data-tap-opens": "",
                onClick: () => {
                  setText(box.current?.value ?? "");
                  setOpen(true);
                },
              }
            : null)}
          style={areaStyle(phone, rows, { paddingRight: 40, ...(mono ? { ...DATA_FACE, fontSize: phone ? 16 : 13 } : null), ...(capped ? { maxHeight: rows * AREA_LINE + 2 * 8 + 2, overflowY: "auto" } : null), ...(focus.focused ? FIELD_FOCUS : { outline: "none" }) })}
        />
        <button
          ref={expand}
          type="button"
          aria-label="Open in the notepad"
          data-testid="field-expand"
          data-hit=""
          onClick={() => {
            setText(box.current?.value ?? "");
            setOpen(true);
          }}
          style={{ position: "absolute", top: 4, right: 4, width: phone ? size.touch : size.controlSmall, height: phone ? size.touch : size.controlSmall, padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", border: 0, borderRadius: r.control, background: "transparent", color: t.label, cursor: "pointer" }}
        >
          <Glyph name="expand" size={size.icon} />
        </button>
        {under}
      </div>
      <Notepad
        open={open}
        onClose={() => setOpen(false)}
        field={nameOf(box.current)}
        value={text}
        title={shownTitle}
        onTitleChange={setTitle}
        onDone={(next) => {
          if (box.current) writeBack(box.current, next);
          /* From the tile's row: the window saves once the field has taken the text. */
          if (fromTile && collector) window.setTimeout(() => collector.submit(), 0);
          /* A window that saves as it goes saves a box when it is left: leave it once the text is in, and write its title. */
          if (!collector) {
            const node = box.current;
            /* `focusout` is what React's onBlur listens to; the notepad's focus trap is still up, so the box is not focused itself. */
            window.setTimeout(() => node?.dispatchEvent(new FocusEvent("focusout", { bubbles: true })), 0);
            sink.onTitle?.(nameOf(node), shownTitle);
          }
        }}
        returnFocusTo={expand}
      />
    </div>
  );
}

/** A picker field: a field drawn as a button, the value or the placeholder at the left, a chevron at the right. */
export const pickerFieldStyle = (phone: boolean, state: { hovered?: boolean }, empty: boolean): CSSProperties => ({
  ...WELL,
  ...(state.hovered ? { borderColor: t.controlBorder } : null),
  boxSizing: "border-box",
  display: "flex",
  alignItems: "center",
  gap: space[2],
  width: "100%",
  minWidth: 0,
  height: phone ? size.touch : size.control,
  padding: `0 ${space[3]}px`,
  borderRadius: r.control,
  textAlign: "left",
  cursor: "pointer",
  ...type(phone ? 16 : 13, 400, empty ? t.label : t.text),
});

/** The picker field's chevron: 14, `--label`, at the right. */
export function PickerChevron() {
  return (
    <span aria-hidden="true" style={{ display: "inline-flex", flexShrink: 0, marginLeft: "auto", color: t.label }}>
      <Glyph name="chevd" size={size.icon} />
    </span>
  );
}

export interface PickerFieldButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value" | "children"> {
  value: string | null;
  placeholder: string;
  phone: boolean;
  open?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/** The picker field as a button that opens a menu: the value or the placeholder, then the chevron. */
export function PickerFieldButton({ value, placeholder, phone, open, style, ...rest }: PickerFieldButtonProps) {
  const { state, handlers } = useInteractive<HTMLButtonElement>(rest, { disabled: rest.disabled }); // its own handlers run too: a menu opens on the press
  return (
    <button type="button" aria-haspopup="menu" aria-expanded={open} {...rest} {...handlers} style={{ ...pickerFieldStyle(phone, state, !value), ...ring(state.focusVisible), ...style }}>
      <span style={ELLIPSIS}>{value || placeholder}</span>
      <PickerChevron />
    </button>
  );
}

/** A picker field with something beside it (a model and its "Primary" tag): the field takes the room, 8 apart. */
export const PICKER_ROW: CSSProperties = { display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto auto", alignItems: "center", gap: space[2], minWidth: 0 };

/* ── segmented ── */

export interface SegmentedFieldItem<V extends string> {
  value: V;
  label: string;
  disabled?: boolean;
}

export interface SegmentedFieldProps<V extends string> {
  label: string;
  items: readonly SegmentedFieldItem<V>[];
  /** Null: none chosen. */
  value: V | null;
  onChange: (value: V) => void;
  phone: boolean;
  /** A second press on the chosen item hands it back again, so the caller can take the choice off. */
  testId?: string;
  /** Prompt 24: on a phone, one row that scrolls sideways instead of wrapping. */
  scroll?: boolean;
}

/** One choice from a few, as pills (Synth 09): a radio group, the arrows move the choice; the pills wrap when they must. */
export function SegmentedField<V extends string>({ label, items, value, onChange, phone, testId = "segmented", scroll = false }: SegmentedFieldProps<V>) {
  const group = useRef<HTMLDivElement>(null);
  const stop = items.some((item) => item.value === value) ? value : items.find((item) => !item.disabled)?.value;
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const from = Math.max(0, items.findIndex((item) => item.value === value));
    let to = (from + step + items.length) % items.length;
    for (let tries = 0; items[to].disabled && tries < items.length; tries++) to = (to + step + items.length) % items.length;
    onChange(items[to].value);
    group.current?.querySelectorAll<HTMLElement>('[role="radio"]')[to]?.focus();
  };
  return (
    <div
      ref={group}
      role="radiogroup"
      aria-label={label}
      data-ui="segmented"
      data-testid={testId}
      onKeyDown={onKeyDown}
      /* Synth 09: pills, 6 apart, wrapping; no track. */
      style={{ display: "flex", flexWrap: "wrap", gap: phone ? space[2] : 6, rowGap: phone ? space[2] : 6, boxSizing: "border-box", width: "100%", minWidth: 0, ...(phone ? { padding: `${(size.touch - PHONE_CHIP) / 2}px 0` } : null), ...(phone && scroll ? { flexWrap: "nowrap", overflowX: "auto", scrollbarWidth: "none", margin: `0 -${PHONE_SIDE}px`, padding: `${(size.touch - PHONE_CHIP) / 2}px ${PHONE_SIDE}px`, width: `calc(100% + ${PHONE_SIDE * 2}px)` } : null) }}
    >
      {items.map((item) => (
        <Segment key={item.value} item={item} current={item.value === value} tabStop={item.value === stop} phone={phone} onPick={() => onChange(item.value)} />
      ))}
    </div>
  );
}

/** Prompt 24: a choice on a phone is a chip 36 tall (radius 18, Raised; chosen Inverse) in a 44 tall hit area. */
export const PHONE_CHIP = 36;
/** The phone's side margin, which a sideways row of chips runs into. */
const PHONE_SIDE = 16;
/** Prompt 24: twelve or more choices on a phone are a two-column grid of 44 tall tiles, radius 10. */
export const PHONE_TILE_RADIUS = "var(--r-control)";

function Segment<V extends string>({ item, current, tabStop, phone, onPick }: { item: SegmentedFieldItem<V>; current: boolean; tabStop: boolean; phone: boolean; onPick: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({}, { disabled: item.disabled });
  if (phone) {
    return (
      <button
        type="button"
        role="radio"
        aria-checked={current}
        tabIndex={tabStop ? 0 : -1}
        disabled={item.disabled || undefined}
        onClick={item.disabled ? undefined : onPick}
        data-ui="phone-chip"
        {...handlers}
        style={{
          flex: "0 0 auto",
          boxSizing: "border-box",
          height: size.touch,
          padding: `${(size.touch - PHONE_CHIP) / 2}px 0`,
          margin: `-${(size.touch - PHONE_CHIP) / 2}px 0`,
          border: 0,
          background: "transparent",
          borderRadius: r.control,
          cursor: item.disabled ? "default" : "pointer",
          ...ring(state.focusVisible),
        }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            boxSizing: "border-box",
            height: PHONE_CHIP,
            padding: "0 14px",
            borderRadius: r.control,
            whiteSpace: "nowrap",
            ...type(textStep.meta, 500, current ? t.onAction : t.text),
            background: current ? t.action : t.control,
            opacity: item.disabled ? 0.5 : 1,
          }}
        >
          {item.label}
        </span>
      </button>
    );
  }
  return (
    <button
      type="button"
      role="radio"
      aria-checked={current}
      tabIndex={tabStop ? 0 : -1}
      disabled={item.disabled || undefined}
      onClick={item.disabled ? undefined : onPick}
      {...handlers}
      style={{
        flex: "0 0 auto",
        boxSizing: "border-box",
        height: phone ? size.touch : size.control,
        padding: `0 ${space[3]}px`,
        borderRadius: r.control,
        border: 0,
        background: state.hovered ? hoverFill(t.control) : t.control,
        whiteSpace: "nowrap",
        ...type(textStep.meta, 500, t.text),
        cursor: item.disabled ? "default" : "pointer",
        ...(current ? { background: t.action, color: t.onAction } : null),
        ...(item.disabled ? { filter: t.dimFilter } : null),
        ...ring(state.focusVisible),
      }}
    >
      {item.label}
    </button>
  );
}

/* ── choice cards (Synth 09) ── */

export interface ChoiceCardItem<V extends string> {
  value: V;
  label: string;
  /** One line under the label (13, Text 3): why it cannot be chosen, for one that is disabled. */
  line?: string;
  disabled?: boolean;
}

/**
 * One choice from two or three, as cards side by side: a radio group, the arrows move the choice. A card is padded 12 14,
 * radius 12, the label 15/500; the chosen one is on Raised with the Mint ring; a disabled one is at .55 with its line.
 */
export function ChoiceCards<V extends string>({ label, items, value, onChange, phone }: { label: string; items: readonly ChoiceCardItem<V>[]; value: V | null; onChange: (value: V) => void; phone: boolean }) {
  const group = useRef<HTMLDivElement>(null);
  const stop = items.some((item) => item.value === value) ? value : items.find((item) => !item.disabled)?.value;
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const from = Math.max(0, items.findIndex((item) => item.value === value));
    let to = (from + step + items.length) % items.length;
    for (let tries = 0; items[to].disabled && tries < items.length; tries++) to = (to + step + items.length) % items.length;
    onChange(items[to].value);
    group.current?.querySelectorAll<HTMLElement>('[role="radio"]')[to]?.focus();
  };
  return (
    <div ref={group} role="radiogroup" aria-label={label} data-testid="choice-cards" onKeyDown={onKeyDown} style={{ display: "grid", gridTemplateColumns: phone ? "minmax(0, 1fr)" : `repeat(${items.length}, minmax(0, 1fr))`, gap: space[2], minWidth: 0, padding: 4, margin: -4 }}>
      {items.map((item) => (
        <ChoiceCard key={item.value} item={item} current={item.value === value} tabStop={item.value === stop} phone={phone} onPick={() => onChange(item.value)} />
      ))}
    </div>
  );
}

function ChoiceCard<V extends string>({ item, current, tabStop, phone, onPick }: { item: ChoiceCardItem<V>; current: boolean; tabStop: boolean; phone: boolean; onPick: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({}, { disabled: item.disabled });
  return (
    <button
      type="button"
      role="radio"
      aria-checked={current}
      disabled={item.disabled || undefined}
      tabIndex={tabStop ? 0 : -1}
      onClick={item.disabled ? undefined : onPick}
      data-testid="choice-card"
      {...handlers}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 2,
        minHeight: phone ? size.touch : 56,
        boxSizing: "border-box",
        padding: "12px 14px",
        border: 0,
        borderRadius: r.control,
        textAlign: "left",
        background: current ? t.control : state.hovered && !item.disabled ? hoverFill(t.module) : t.module,
        boxShadow: current ? `0 0 0 2px ${t.window}, 0 0 0 4px ${t.brandAccent}` : `inset 0 0 0 1px ${t.fieldEdge}`,
        /* Prompt 24: a phone's choice cards are full width, stacked; one not available is at 50%. */
        opacity: item.disabled ? (phone ? 0.5 : 0.55) : 1,
        cursor: item.disabled ? "default" : "pointer",
        ...ring(state.focusVisible),
      }}
    >
      <span style={type(textStep.body, 500, t.text, 20)}>{item.label}</span>
      {item.line ? <span style={type(textStep.meta, 400, t.label, 17)}>{item.line}</span> : null}
    </button>
  );
}

/* ── option grid ── */

export interface OptionGridItem<V extends string> {
  value: V;
  label: string;
  disabled?: boolean;
  /** RT-04: a logo before the label. */
  mark?: ReactNode;
}

export interface OptionGridProps<V extends string> {
  /** The group's accessible name. */
  label: string;
  items: readonly OptionGridItem<V>[];
  /** The chosen options: one, or several with `multiple`. */
  chosen: readonly V[];
  /** The option pressed: the caller decides what that does to the choice. */
  onPick: (value: V) => void;
  phone: boolean;
  multiple?: boolean;
  columns?: number;
  /** A row around it already names the group: draw no group of its own. */
  bare?: boolean;
  /** AG-08: a long name takes a second line, each option 48 tall, in place of an ellipsis. */
  wraps?: boolean;
}

/** Three equal columns of left-aligned, one-line options (two on a phone). */
export function OptionGrid<V extends string>({ label, items, chosen, onPick, phone, multiple = false, columns = 3, bare = false, wraps = false }: OptionGridProps<V>) {
  const cols = phone ? Math.min(columns, 2) : columns;
  return (
    <div
      role={bare ? undefined : "group"}
      aria-label={bare ? undefined : label}
      data-testid="choice-grid"
      data-multiple={multiple || undefined}
      style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: space[2], minWidth: 0 }}
    >
      {items.map((item) => (
        <OptionButton key={item.value} label={item.label} mark={item.mark} chosen={chosen.includes(item.value)} disabled={item.disabled} phone={phone} wraps={wraps} onPick={() => onPick(item.value)} />
      ))}
    </div>
  );
}

function OptionButton({ label, mark, chosen, disabled, phone, wraps, onPick }: { wraps: boolean; label: string; mark?: ReactNode; chosen: boolean; disabled?: boolean; phone: boolean; onPick: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({}, { disabled });
  return (
    <button
      type="button"
      aria-pressed={chosen}
      title={label}
      disabled={disabled}
      onClick={onPick}
      {...handlers}
      style={{
        boxSizing: "border-box",
        display: "block",
        width: "100%",
        minWidth: 0,
        height: phone ? size.touch : size.control,
        padding: `0 ${space[3]}px`,
        textAlign: "left",
        borderRadius: r.control,
        background: "transparent",
        border: `1px solid ${t.windowBorder}`,
        ...type(textStep.meta, 400, t.text2),
        ...ELLIPSIS,
        ...(wraps ? { height: "auto", minHeight: space[12], padding: `${space[1]}px ${space[3]}px`, whiteSpace: "normal" } : null),
        cursor: disabled ? "default" : "pointer",
        ...(state.hovered && !chosen ? { background: hoverFill(), color: t.text } : null),
        ...(chosen ? { ...SELECTED, color: t.text } : null),
        /* Prompt 24: a phone's tile: Raised, radius 10, no edge; chosen Inverse. */
        ...(phone ? { borderRadius: PHONE_TILE_RADIUS, border: 0, background: chosen ? t.action : t.control, color: chosen ? t.onAction : t.text, fontWeight: 500 } : null),
        ...(disabled ? { filter: t.dimFilter } : null),
        ...ring(state.focusVisible),
        ...(mark ? { display: "flex", alignItems: "center", gap: space[2] } : null),
      }}
    >
      {mark ? (
        <>
          {mark}
          <span style={{ minWidth: 0, ...ELLIPSIS }}>{label}</span>
        </>
      ) : (
        label
      )}
    </button>
  );
}

/* ── buttons ── */

export interface RecipeButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "secondary" | "primary" | "ghost";
  small?: boolean;
  phone?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/** 32 tall, radius 8, the control recipe (small: 28); primary is `PRIMARY`; a disabled primary is the control, faint. */
export function RecipeButton({ variant = "secondary", small = false, phone = false, disabled, type: kind = "button", style, children, ...rest }: RecipeButtonProps) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({}, { disabled });
  const primary = variant === "primary";
  const paint: CSSProperties = primary
    ? disabled
      ? { ...PRIMARY, opacity: 0.5, boxShadow: "none" }
      : { ...PRIMARY, ...(state.hovered ? { filter: "brightness(1.08)" } : null) }
    : variant === "ghost"
      ? { background: state.hovered ? t.module : "transparent", border: "1px solid transparent", color: t.text2 }
      : { ...controlPaint(state), color: t.text, ...(disabled ? { filter: t.dimFilter } : null) };
  return (
    <button
      type={kind}
      disabled={disabled}
      data-variant={variant}
      aria-disabled={disabled || undefined}
      {...rest}
      {...handlers}
      style={{
        boxSizing: "border-box",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        gap: space[2],
        height: phone ? size.touch : size.control,
        padding: `0 ${space[3]}px`,
        borderRadius: r.control,
        whiteSpace: "nowrap",
        ...type(textStep.meta, 500, t.text),
        ...paint,
        cursor: disabled ? "default" : "pointer",
        ...ring(state.focusVisible),
        ...style,
      }}
    >
      {children}
    </button>
  );
}

/** The small button's paint, for a trigger another component draws (a picker opened by "Select applications"). */
export const smallButtonStyle = (phone: boolean, state: { hovered?: boolean; pressed?: boolean }): CSSProperties => ({
  ...controlPaint(state),
  boxSizing: "border-box",
  display: "inline-flex",
  alignItems: "center",
  alignSelf: "flex-start",
  gap: space[2],
  maxWidth: "100%",
  height: phone ? size.touch : size.control,
  padding: `0 ${space[3]}px`,
  borderRadius: r.control,
  whiteSpace: "nowrap",
  cursor: "pointer",
  ...type(textStep.meta, 500, t.text),
});

/** S6: the shared IconButton (components/brand) stops at 30 square; in the build editor an icon button is 32 square, 44 on a phone. */
export const iconButtonSide = (phone = false): CSSProperties => ({ width: phone ? size.touch : size.control, height: phone ? size.touch : size.control });
/** S1 to S4: the shared Button (components/brand) pads 0 16 above 28; in the build editor every button is 32 high and padded 0 space[3]. */
export const BUTTON_PAD: CSSProperties = { padding: `0 ${space[3]}px` };
/** S1 to S4: a button the editor drew at 28 is 32 now and keeps its 12.5 label (the shared Button sets 13 above 28). */
export const BUTTON_PAD_SMALL_TEXT: CSSProperties = { ...BUTTON_PAD, fontSize: textStep.meta };

/** A text link: 12.5 `--text2`, underlined 3 below in `--label` at half strength. */
export function TextLink({ children, onClick, phone = false, disabled, ...aria }: { children: ReactNode; onClick: () => void; phone?: boolean; disabled?: boolean; "aria-label"?: string; "aria-expanded"?: boolean }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({}, { disabled });
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      {...aria}
      {...handlers}
      style={{
        appearance: "none",
        background: "none",
        border: 0,
        ...TEXT_LINK_BOX,
        minHeight: phone ? size.touch : size.controlSmall,
        alignSelf: "flex-start",
        ...type(textStep.meta, 400, state.hovered ? t.text : t.text2),
        textDecoration: "underline",
        textUnderlineOffset: 3,
        textDecorationColor: tokenAlpha("label", 0.5),
        cursor: disabled ? "default" : "pointer",
        ...(disabled ? { filter: t.dimFilter } : null),
        ...ring(state.focusVisible),
      }}
    >
      {children}
    </button>
  );
}

/** A tag: 22 tall, the control recipe, radius 5, the data face 11 `--text2`. */
export function Tag({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <span
      data-testid={testId}
      style={{ ...CONTROL, boxSizing: "border-box", display: "inline-flex", alignItems: "center", flexShrink: 0, height: size.tag, padding: `0 ${space[2]}px`, borderRadius: r.chip, fontFamily: DM_MONO, fontSize: textStep.meta, lineHeight: "normal", color: t.text2, whiteSpace: "nowrap" }}
    >
      {children}
    </span>
  );
}

/** A chosen name with its remove button: the tag recipe in `--text`, the remove glyph after it. */
export function RemovableTag({ children, removeLabel, onRemove, phone }: { children: ReactNode; removeLabel: string; onRemove: () => void; phone: boolean }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <span role="listitem" style={{ ...CONTROL, boxSizing: "border-box", display: "inline-flex", alignItems: "center", height: phone ? size.touch : size.controlSmall, padding: `0 0 0 ${space[2]}px`, borderRadius: r.chip, ...type(textStep.meta, 400, t.text), whiteSpace: "nowrap", maxWidth: "100%" }}>
      <span style={ELLIPSIS}>{children}</span>
      <button
        type="button"
        aria-label={removeLabel}
        onClick={onRemove}
        {...handlers}
        style={{ appearance: "none", background: "none", border: 0, padding: 0, width: phone ? size.touch : size.controlSmall, height: phone ? size.touch : size.controlSmall, display: "inline-flex", alignItems: "center", justifyContent: "center", color: state.hovered ? t.text : t.label, cursor: "pointer", borderRadius: r.chip, ...ring(state.focusVisible) }}
      >
        <Glyph name="x" size={size.iconSmall} />
      </button>
    </span>
  );
}

/** A list of chosen names, wrapping, 6 apart. */
export function TagList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="list" aria-label={label} style={{ display: "flex", flexWrap: "wrap", gap: space[2] }}>
      {children}
    </div>
  );
}

/** One line of plain words beside a file it names: its name and a Remove text link. */
export function FileLine({ name, removeLabel, onRemove, phone }: { name: string; removeLabel: string; onRemove: () => void; phone: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: space[3], minWidth: 0 }}>
      <span style={{ ...BODY_TEXT, ...ELLIPSIS, flexShrink: 1 }}>{name}</span>
      <TextLink onClick={onRemove} phone={phone} aria-label={removeLabel}>
        Remove
      </TextLink>
    </div>
  );
}

/** A line the modal says about what it refused, in plain words. */
export function Alert({ children }: { children: ReactNode }) {
  return (
    <span role="alert" style={type(textStep.meta, 400, t.text, 17)}>
      {children}
    </span>
  );
}

/** A line the modal says back after an action (what an import read): 12 `--label`, or `--text` when it is a problem. */
export function StatusLine({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return (
    <span role="status" style={{ ...HINT, ...(strong ? { color: t.text } : null) }}>
      {children}
    </span>
  );
}

/* ── the optional section (drawn by OptionalSection.tsx) ── */

export const OPTIONAL = {
  section: { display: "flex", flexDirection: "column", minWidth: 0, paddingBottom: space[1], ...rule() } as CSSProperties,
  /** CA-16b's `bleed`: the section reaches the window's edges from a body padded `bleed`. */
  sectionAt: (bleed: number): CSSProperties => ({ display: "flex", flexDirection: "column", minWidth: 0, paddingBottom: space[1], ...rule(), ...(bleed ? { margin: `0 -${bleed}px` } : null) }),
  header: (inset: number): CSSProperties => ({ display: "flex", alignItems: "center", justifyContent: "flex-start", gap: space[2], padding: `${space[2]}px ${inset}px` }),
  heading: { ...type(textStep.meta, 500, t.text2, 16), margin: 0 } as CSSProperties,
  count: COUNT,
  /** F81: each row's head button sits space[1] inside its rules, so two heads are 8 apart. */
  row: { ...rule(t.hairline), minWidth: 0, padding: `${space[1]}px 0` } as CSSProperties,
  summary: (inset: number, hovered: boolean, phone: boolean): CSSProperties => ({
    appearance: "none",
    border: 0,
    margin: 0,
    font: "inherit",
    color: "inherit",
    cursor: "pointer",
    textAlign: "left",
    width: "100%",
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: space[2],
    /* Synth 16: the touch floor on a phone. */
    minHeight: phone ? size.touch : 40,
    padding: `${space[2]}px ${inset}px`,
    background: hovered ? hoverFill() : "transparent",
  }),
  /** Focus: a 2px outline inset by 2, so the row's own edges never cut it. */
  focus: (visible: boolean): CSSProperties => (visible ? { outline: `2px solid ${t.focusRing}`, outlineOffset: -2 } : { outline: "none" }),
  title: type(textStep.body, 400, t.text, 19),
  titleLine: { display: "flex", alignItems: "baseline", gap: space[2], minWidth: 0 } as CSSProperties,
  hint: type(textStep.meta, 400, t.label, 16),
  /** CA-16b's card: a filled row's line in `--text`. */
  filledLine: { color: t.text } as CSSProperties,
  /** F20: the line and, beside it, the suggested chip. */
  lineRow: { display: "flex", alignItems: "center", gap: space[2], minWidth: 0 } as CSSProperties,
  /** F20: a suggestion on a closed row: the dashed edge a suggestion chip has, never the look of a value. */
  suggestedChip: { ...type(textStep.meta, 400, t.text2, 16), display: "inline-block", boxSizing: "border-box", height: size.controlSmall, lineHeight: `${size.controlSmall - 2}px`, padding: `0 ${space[2]}px`, borderRadius: r.chip, borderWidth: 1, borderStyle: "dashed", borderColor: t.segOnBorder, background: "transparent", ...ELLIPSIS } as CSSProperties,
  value: { ...COUNT, maxWidth: "45%", overflow: "hidden", textOverflow: "ellipsis" } as CSSProperties,
  chevron: (open: boolean): CSSProperties => ({ display: "inline-flex", flexShrink: 0, color: t.label, transform: open ? "rotate(180deg)" : "none" }),
  body: (inset: number): CSSProperties => ({ display: "flex", flexDirection: "column", gap: space[2], padding: `0 ${inset}px ${space[4]}px`, minWidth: 0 }),
  /** CA-28: the toggle row's right side: the count, then the chevron. */
  tail: { display: "inline-flex", alignItems: "center", gap: space[2] } as CSSProperties,
  /** CA-28: a field shown directly in the section: its label and hint, then its input, as the required fields are. */
  fieldHead: { display: "flex", flexDirection: "column", gap: 2, minWidth: 0 } as CSSProperties,
  fieldLabelLine: { display: "flex", alignItems: "baseline", gap: space[2], minWidth: 0 } as CSSProperties,
  fieldBody: { display: "flex", flexDirection: "column", minWidth: 0, gap: space[2] } as CSSProperties,
  /** CA-28: the region the fields are drawn in. */
  region: { display: "flex", flexDirection: "column", minWidth: 0 } as CSSProperties,
  /** CA-28: the toggle's own fill, width and box; it takes the summary's, the header's and the focus ring. */
  toggle: (inset: number, hovered: boolean, phone: boolean, focusVisible: boolean): CSSProperties => ({ ...OPTIONAL.summary(inset, hovered, phone), ...OPTIONAL.header(inset), width: "100%", boxSizing: "border-box", ...OPTIONAL.focus(focusVisible) }),
} as const;

/* ── panels ── */

export const PANEL: CSSProperties = { background: t.surface, border: `1px solid ${t.hairlineModule}`, borderRadius: r.panel, minWidth: 0 };

/** A panel: `--surface`, a hairline edge, radius 10. */
export function Panel({ children, label, testId, padding = 0 }: { children: ReactNode; label?: string; testId?: string; padding?: number | string }) {
  return (
    <div role={label ? "group" : undefined} aria-label={label} data-testid={testId} style={{ ...PANEL, padding, display: "flex", flexDirection: "column" }}>
      {children}
    </div>
  );
}

/** A field that takes the room left in a line. */
export const GROW: CSSProperties = { flex: "1 1 0", minWidth: 0 };

/** A panel's head: the grip, its title at 13/500, and a button at the right. */
export const PANEL_HEAD: CSSProperties = { display: "grid", gridTemplateColumns: "16px minmax(0, 1fr) auto", alignItems: "center", gap: space[2], minHeight: 28, paddingBottom: space[2] };
export const PANEL_TITLE: CSSProperties = { ...type(textStep.section, 500, t.text, 24) };
/** A list inside a panel or a row: a column, 8 apart. */
export const PANEL_LIST: CSSProperties = { display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 };

/** A question field row inside a panel: a 96 label column, gap 12, padding 10 0, a hairline above. */
export function QuestionRow({ label, id, group = false, top = false, first = false, phone, children }: { label: string; id: string; group?: boolean; top?: boolean; first?: boolean; phone: boolean; children?: ReactNode }) {
  return (
    <div
      role={group ? "group" : undefined}
      aria-labelledby={group ? id : undefined}
      style={{ display: "grid", gridTemplateColumns: phone ? "minmax(0, 1fr)" : "96px minmax(0, 1fr)", columnGap: space[3], rowGap: space[2], alignItems: top || phone ? "start" : "center", padding: `${space[3]}px 0`, minWidth: 0, ...(first ? null : rule(t.hairline)) }}
    >
      {group ? (
        <span id={id} style={{ ...LABEL, paddingTop: top && !phone ? 7 : 0 }}>
          {label}
        </span>
      ) : (
        <label htmlFor={id} style={{ ...LABEL, paddingTop: top && !phone ? 7 : 0 }}>
          {label}
        </label>
      )}
      {children !== undefined ? <div style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>{children}</div> : <span />}
    </div>
  );
}

/** An option row: a 16 grip, a 120 key, the description, a 28 remove; gap 8. */
export const optionRowStyle = (phone: boolean): CSSProperties => ({ display: "grid", gridTemplateColumns: phone ? "44px minmax(0, 1fr) minmax(0, 1fr) 44px" : "16px 120px minmax(0, 1fr) 28px", gap: space[2], alignItems: "center", minWidth: 0 });

/** CA-28: an option row once its description has moved into Optional: a 16 grip, the key across the rest, a 28 remove; gap 8. */
/** CA-28: one option's description in the Option descriptions field: its key at the left (120), the description across the rest. */
export const optionDescribeRowStyle = (phone: boolean): CSSProperties => ({ display: "grid", gridTemplateColumns: phone ? "minmax(0, 1fr)" : "120px minmax(0, 1fr)", gap: space[2], alignItems: "center", minWidth: 0 });

export const optionKeyRowStyle = (phone: boolean): CSSProperties => ({ display: "grid", gridTemplateColumns: phone ? "44px minmax(0, 1fr) 44px" : "16px minmax(0, 1fr) 28px", gap: space[2], alignItems: "center", minWidth: 0 });

/** The grip that drags an option, 16 wide. */
export const GRIP: CSSProperties = { appearance: "none", background: "none", border: 0, padding: 0, height: size.controlSmall, borderRadius: r.control, display: "inline-flex", alignItems: "center", justifyContent: "center", color: t.label, cursor: "grab" };

/** The list fact rows sit in. */
export function FactList({ children }: { children: ReactNode }) {
  return <dl style={{ margin: 0, display: "flex", flexDirection: "column", minWidth: 0 }}>{children}</dl>;
}

/** WD-02 (Part 3): a fact is a row of key and value. One key width per window (`FACT_KEY`, 128), the key a field label, the value at body size, a hairline between rows. */
export const FACT_KEY = 128;
export function FactRow({ label, children, first = false, testId, keyWidth = FACT_KEY, mono = false, rowTestId, question }: { label: string; children: ReactNode; first?: boolean; testId?: string; keyWidth?: number; mono?: boolean; rowTestId?: string; /** AG-04: the question a review's row is of. */ question?: string }) {
  return (
    <div data-testid={rowTestId} data-question={question} style={{ display: "grid", gridTemplateColumns: `${keyWidth}px minmax(0, 1fr)`, alignItems: "baseline", columnGap: space[3], padding: `${space[2]}px 0`, minWidth: 0, ...(first ? null : { borderTop: `1px solid ${t.hairline}` }) }}>
      <dt style={{ ...LABEL, margin: 0 }}>{label}</dt>
      <dd data-testid={testId} style={{ margin: 0, ...(mono ? { ...type(textStep.meta, 400, t.text, 20), fontFamily: DM_MONO } : type(textStep.body, 400, t.text, 20)), overflowWrap: "anywhere", minWidth: 0 }}>
        {children}
      </dd>
    </div>
  );
}

/* ── the drop zone ── */

export interface DropZoneProps {
  words: string;
  button: string;
  accept?: string;
  multiple?: boolean;
  onFiles: (files: FileList | null) => void;
  phone: boolean;
  testId?: string;
  inputLabel: string;
}

/** 148 tall, the well, a dashed edge; the words and a small button that opens the file chooser. Files dropped on it count too. */
/** Prompt 24: a phone cannot drop, so the drop zone is two big buttons side by side. */
export const PHONE_DROP_COPY = { camera: "Camera", select: "Select files" } as const;

export function DropZone({ words, button, accept, multiple = false, onFiles, phone, testId, inputLabel }: DropZoneProps) {
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  if (phone) {
    const pick = (event: ChangeEvent<HTMLInputElement>) => {
      onFiles(event.target.files);
      event.target.value = "";
    };
    return (
      <div data-testid="drop-zone-phone" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: space[2] }}>
        <BigButton full onClick={() => camera.current?.click()}>
          <MobileIcon name="camera" size={20} />
          <span style={{ marginLeft: 8 }}>{PHONE_DROP_COPY.camera}</span>
        </BigButton>
        <BigButton full onClick={() => input.current?.click()}>
          <MobileIcon name="image" size={20} />
          <span style={{ marginLeft: 8 }}>{PHONE_DROP_COPY.select}</span>
        </BigButton>
        <input ref={camera} type="file" hidden accept={accept ?? "image/*,video/*"} capture="environment" aria-label={`${inputLabel}: ${PHONE_DROP_COPY.camera}`} onChange={pick} />
        <input ref={input} data-testid={testId} type="file" hidden accept={accept} multiple={multiple} aria-label={inputLabel} onChange={pick} />
      </div>
    );
  }
  return (
    <div
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        onFiles(event.dataTransfer.files);
      }}
      style={{ ...WELL, border: `1px dashed ${t.segOnBorder}`, borderRadius: r.panel, boxSizing: "border-box", height: 148, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: space[3], padding: space[3] }}
    >
      <span style={type(textStep.body, 400, t.text2, 19)}>{words}</span>
      <RecipeButton small phone={phone} onClick={() => input.current?.click()}>
        {button}
      </RecipeButton>
      <input
        ref={input}
        data-testid={testId}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        aria-label={inputLabel}
        onChange={(event) => {
          onFiles(event.target.files);
          event.target.value = "";
        }}
      />
    </div>
  );
}

/** Prompt 24: a picture on a phone: "Camera" and the native choice side by side, as big buttons. */
export function PhonePictureButtons({ choose, label, onFiles, testId }: { choose: string; label: string; onFiles: (files: FileList | null) => void; testId?: string }) {
  const camera = useRef<HTMLInputElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const take = (event: ChangeEvent<HTMLInputElement>) => {
    onFiles(event.target.files);
    event.target.value = "";
  };
  return (
    <div data-testid="phone-picture" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: space[2] }}>
      <BigButton full onClick={() => camera.current?.click()}>
        <MobileIcon name="camera" size={20} />
        <span style={{ marginLeft: 8 }}>{PHONE_DROP_COPY.camera}</span>
      </BigButton>
      <BigButton full onClick={() => pick.current?.click()}>
        <MobileIcon name="image" size={20} />
        <span style={{ marginLeft: 8 }}>{choose}</span>
      </BigButton>
      <input ref={camera} type="file" hidden accept="image/*" capture="environment" aria-label={`${label}: ${PHONE_DROP_COPY.camera}`} onChange={take} />
      <input ref={pick} data-testid={testId} type="file" hidden accept="image/*" aria-label={label} onChange={take} />
    </div>
  );
}

/** A small button that opens a hidden file chooser ("Upload a file", "Upload files"). */
export function FileButton({ children, accept, multiple = false, onFiles, phone, testId, inputLabel, disabled }: { children: ReactNode; accept?: string; multiple?: boolean; onFiles: (files: FileList | null) => void; phone: boolean; testId?: string; inputLabel: string; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <RecipeButton small phone={phone} disabled={disabled} onClick={() => input.current?.click()}>
        {children}
      </RecipeButton>
      <input
        ref={input}
        data-testid={testId}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        aria-label={inputLabel}
        disabled={disabled}
        onChange={(event) => {
          onFiles(event.target.files);
          event.target.value = "";
        }}
      />
    </>
  );
}

/** A panel's content: a column, 12 apart. */
export function PanelBody({ children }: { children: ReactNode }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: space[3], minWidth: 0 }}>{children}</div>;
}

/** Two things at either end of one line. */
export function Spread({ children }: { children: ReactNode }) {
  return <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: space[3], flexWrap: "wrap", minWidth: 0 }}>{children}</div>;
}

/** Plain label words beside a control ("passed out of"): 13 `--text2`. */
export function LabelText({ children }: { children: ReactNode }) {
  return <span style={LABEL}>{children}</span>;
}

/** A line of small controls side by side, wrapping, 8 apart. */
export function Inline({ children, gap = 8, align = "center" }: { children: ReactNode; gap?: number; align?: CSSProperties["alignItems"] }) {
  return <div style={{ display: "flex", alignItems: align, gap, flexWrap: "wrap", minWidth: 0 }}>{children}</div>;
}

/** The pass-rate bar: 6 tall, radius 3, the track in the strong hairline, the filled part in the evidence colour. */
export function RateBar({ rate }: { rate: number }) {
  return (
    <div aria-hidden="true" data-testid="check-bar" style={{ height: 6, borderRadius: 3, background: t.barBase, overflow: "hidden" }}>
      <div data-testid="check-bar-fill" style={{ height: "100%", width: `${Math.round(rate * 100)}%`, background: t.evidence }} />
    </div>
  );
}

/** A fixed width for a narrow field, so a modal passes a number rather than a style. */
export const NARROW = { count: 56, date: 128, value: 160, version: 200 } as const;
