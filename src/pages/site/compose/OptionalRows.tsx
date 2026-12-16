/* CA-28 P4: the Optional section drawn as closed rows, as CA-15 drew it before the windows opened their fields on demand.

   The windows of Add and Edit no longer use it: they use `OptionalSection`, one toggle that opens every field. Two places still read
   as rows, and use this: the Classification window, whose rows say what they hold when closed ("Task: Customer support, 2 suggestions"),
   and a reader's prompt window, which only reads. Nothing in the rows changed.

   A heading row, "Optional" (13/500) and on the right the count of its fields in mono ("6 fields"); then one row per field, each
   closed when the window opens. A closed row shows the field's name (13), under it one grey line (12.5, `--label`) saying what goes
   there, and a chevron. Pressing the row (Enter and Space work, it is a real button) opens it and shows the field under it; the
   chevron then points up. A row left to itself can be open beside others; a section that passes `open` and `onOpenChange` decides
   (F28: the Classification keeps one open at a time). A row that already holds a value says that value in the grey line, open or
   closed (F21), so nothing filled is hidden. A row opens on its own when `forceOpen` turns true. Opened from the keyboard, focus
   moves into the row's field. The only motion is the chevron's turn.

   F20 to F23: every row is label, value, suggestion count, chevron, with the same paddings. A row with no value reads its
   description ("Not set") and, beside it, its first suggestion as a dashed chip, "Suggested: <label>"; Accept (and, once accepted,
   Undo) is a text button laid over a fixed space between the count and the chevron, so nothing shifts. */

import { Children, Fragment, isValidElement, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { DROP, DROP_FALL } from "@/lib/build/buildMotion";
import { useInteractive } from "@/lib/theme/interactive";
import { BASE, move } from "@/lib/theme/motion";

import { dropIn, motionOn } from "./buildMotion";
import { ELLIPSIS, FieldInput, Hint, ModalInset, OPTIONAL, useModalInset } from "./modalRecipes";
import { OPTIONAL_COPY, type OptionalFieldProps } from "./OptionalSection";
import { HideButton, HiddenRow, HideScope, HideSection, NoRowHide, useHideControl, useHideScope, useJoinScope } from "./HideOptional";
import type { OptionalSectionSpec } from "@/lib/build/optionalSections";
import { size, space } from "@/lib/theme/space";
import { r } from "@/lib/theme/radius";

export interface OptionalRowProps {
  /** The field's name: "Failure notes". */
  name: string;
  /** One grey line saying what goes here. Shown while the row holds nothing. */
  description?: string;
  /** What the row holds, as one line; null or empty when it holds nothing. */
  summary?: string | null;
  /** Opens the row, and again each time it turns true. */
  forceOpen?: boolean;
  /** Reader views: the row is read, not edited. */
  readOnly?: boolean;
  phone?: boolean;
  /** CA-16b: a count at the right, in mono, before the chevron ("2 suggestions"). Absent: none. */
  count?: string;
  /** CA-15b: a count 6 after the title ("Multi-agent only"). */
  titleCount?: string;
  /** CA-16b: a filled row's line is drawn in `--text` rather than `--label`. Absent: as it was. */
  filledText?: boolean;
  /**
   * UX-03 P5: the first suggestion, offered on the closed row while it holds nothing: its words in the line, and an Accept text
   * button where the count is. Accepting does what choosing it inside the open row does. `name` is the button's accessible name.
   */
  accept?: { text: string; name: string; onAccept: () => void };
  /** F22: after Accept, Undo stands where Accept stood until the row opens or the window closes; it restores what the row held. */
  undo?: { name: string; onUndo: () => void };
  /** F28: the section holds which row is open; given, the row's own state is not used. `forceOpen` still opens it. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** SW-10: words after the line in `t.label`, "Worked out from the file", while the value is one the window worked out. */
  mark?: string | null;
  /** SW-10: the field falls in when the row opens, with `OptionalSection`'s drop; nothing moves under reduced motion. */
  drop?: boolean;
  children: ReactNode;
}

/** One closed-by-default row. */
export function OptionalRow({ name, description, summary, forceOpen = false, phone = false, count, titleCount, filledText = false, accept, undo, open: openProp, onOpenChange, mark, drop = false, children }: OptionalRowProps) {
  const [ownOpen, setOwnOpen] = useState(false);
  const controlled = openProp !== undefined;
  const open = controlled ? openProp || forceOpen : ownOpen;
  const setOpen = (next: boolean) => {
    if (controlled) onOpenChange?.(next);
    else setOwnOpen(next);
  };
  const uid = useId();
  const region = useRef<HTMLDivElement>(null);
  /** Set when the row was opened from the keyboard, so focus follows into its field once it is drawn. */
  const byKey = useRef(false);
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const filled = Boolean(summary && summary.trim());

  useEffect(() => {
    if (forceOpen) setOwnOpen(true);
  }, [forceOpen]);

  useEffect(() => {
    if (open && drop && motionOn() && region.current) dropIn([region.current], { delay: 0, ms: DROP, from: DROP_FALL });
    if (!open || !byKey.current) return;
    byKey.current = false;
    region.current?.querySelector<HTMLElement>("input, textarea, select, button, [tabindex]:not([tabindex='-1'])")?.focus();
  }, [open]);

  const inset = useModalInset();
  /* WD-10: Hide is laid over the row's right side, left of the chevron, as Accept is (a button cannot sit inside the row's own button). */
  const hideControl = useHideControl();
  const offer = accept && !filled && !open ? accept : null;
  /* F22: Undo is a closed-row affordance, as Accept is. */
  const undoable = undo && !open ? undo : null;
  const action = offer ? { name: offer.name, label: "Accept", onClick: offer.onAccept, testId: "optional-accept" } : undoable ? { name: undoable.name, label: "Undo", onClick: undoable.onUndo, testId: "optional-undo" } : null;
  /* F21: the line says the value whether the row is open or closed. */
  const line = filledText && filled ? summary : description;
  const value = !filledText && filled ? summary : null;

  return (
    <div data-testid="optional-field" data-open={open || undefined} data-filled={filled || undefined} style={{ ...OPTIONAL.row, position: "relative" }}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${uid}-region`}
        id={`${uid}-head`}
        // A keyboard press arrives as a click with no pointer: detail is 0.
        onClick={(event) => {
          if (!open && event.detail === 0) byKey.current = true;
          setOpen(!open);
        }}
        {...handlers}
        data-ring-inset=""
        style={{ ...OPTIONAL.summary(inset, state.hovered && inset > 0, phone), ...OPTIONAL.focus(state.focusVisible) }}
      >
        <span style={{ display: "flex", flexDirection: "column", flexGrow: 1, minWidth: 0 }}>
          <span style={OPTIONAL.titleLine}>
            <span data-testid="optional-title" style={OPTIONAL.title}>
              {name}
            </span>
            {titleCount ? (
              <span data-testid="optional-title-count" style={OPTIONAL.count}>
                {titleCount}
              </span>
            ) : null}
          </span>
          <span style={OPTIONAL.lineRow}>
            {/* Beside a chip the short line ("Not set") keeps its words; the chip is the one that is cut. */}
            <span data-testid="optional-line" style={{ ...OPTIONAL.hint, ...ELLIPSIS, ...(offer ? { flexShrink: 0 } : null), ...(filledText && filled ? OPTIONAL.filledLine : null) }}>
              {line}
            </span>
            {mark ? (
              <span data-testid="worked-out" style={{ ...OPTIONAL.hint, ...ELLIPSIS, flexShrink: 0 }}>
                {mark}
              </span>
            ) : null}
            {offer ? (
              <span data-testid="optional-suggested-chip" style={OPTIONAL.suggestedChip}>
                {`Suggested: ${offer.text}`}
              </span>
            ) : null}
          </span>
        </span>
        {count ? (
          <span data-testid="optional-row-count" style={OPTIONAL.value}>
            {count}
          </span>
        ) : value ? (
          <span data-testid="optional-value" style={OPTIONAL.value}>
            {value}
          </span>
        ) : null}
        {action ? <span aria-hidden="true" style={{ width: ACTION_ROOM, flexShrink: 0 }} /> : null}
        <span aria-hidden="true" style={{ ...OPTIONAL.chevron(open), ...(drop ? { transition: move(BASE) } : null) }}>
          <Glyph name="chevd" size={size.icon} />
        </span>
      </button>
      {action ? <AcceptButton action={action} right={inset + CHEVRON_ROOM} phone={phone} /> : null}
      {hideControl ? <span style={{ position: "absolute", right: inset + CHEVRON_ROOM, top: space[2], zIndex: 1 }}>{hideControl}</span> : null}
      {open ? (
        /* SW-10: a list window's row is no landmark of its own (its button controls it); a field inside keeps its own label. */
        <div ref={region} id={`${uid}-region`} role={drop ? undefined : "region"} aria-labelledby={drop ? undefined : `${uid}-head`} style={OPTIONAL.body(inset)}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

/** UX-03 P5: the chevron and the gap before it, at the row's right; Accept sits left of them. */
const CHEVRON_ROOM = 14 + 16;
/** F23: the fixed space between the count and the chevron that Accept or Undo is laid over, so the chevron never moves. */
const ACTION_ROOM = 64 - 16;

/**
 * UX-03 P5: Accept (F22: or Undo), a text button laid over the row's right side (a button cannot sit inside the row's own button).
 * Underlined at once on hover, a fine pointer only; on a phone its hit area reaches 44.
 */
function AcceptButton({ action, right, phone }: { action: { name: string; label: string; onClick: () => void; testId: string }; right: number; phone: boolean }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      aria-label={action.name}
      data-testid={action.testId}
      onClick={action.onClick}
      {...handlers}
      style={{
        position: "absolute",
        right,
        top: "50%",
        transform: "translateY(-50%)",
        minHeight: phone ? size.touch : size.controlSmall,
        padding: `0 ${space[1]}px`,
        border: 0,
        borderRadius: r.control,
        background: "transparent",
        cursor: "pointer",
        ...OPTIONAL.title,
        fontWeight: 500,
        textDecoration: state.hovered ? "underline" : "none",
        textUnderlineOffset: 3,
        ...OPTIONAL.focus(state.focusVisible),
      }}
    >
      {action.label}
    </button>
  );
}

export interface OptionalRowsProps {
  /** `OptionalField`s; a `null` or `false` child is not a field and is not counted. */
  children: ReactNode;
  /** CA-16b: said at the right of the heading in place of the field count ("Suggestions come from your build"). */
  hint?: string;
  /** CA-16b: the body's side padding to run the rules across ("bleed" 20 in a window padded 20): the section reaches the window's edges and pads its own rows back in. */
  bleed?: number;
}

/** The section: its heading and count, then its rows split by hairlines. Draws nothing when it has no field. */
export function OptionalRows({ children, hint, bleed = 0 }: OptionalRowsProps) {
  const context = useModalInset();
  const rows = Children.toArray(children).filter(isValidElement);
  if (rows.length === 0) return null;
  const inset = bleed || context;
  return (
    <ModalInset.Provider value={inset}>
      <section aria-label={OPTIONAL_COPY.heading} data-testid="optional-section" style={OPTIONAL.sectionAt(bleed)}>
        <div style={OPTIONAL.header(inset)}>
          <h3 style={OPTIONAL.heading}>{OPTIONAL_COPY.heading}</h3>
          <span data-testid="optional-count" style={OPTIONAL.count}>
            {hint ?? OPTIONAL_COPY.fields(rows.length)}
          </span>
        </div>
        {rows}
      </section>
    </ModalInset.Provider>
  );
}

/** SW-10: the search box's words, and what it says when no row matches. */
export const DETAIL_ROWS_COPY = {
  search: "Add a detail",
  none: (typed: string) => `No detail called ${typed}`,
} as const;

/** SW-10: over this many optional details, a search box filters the rows by label. */
export const DETAIL_SEARCH_FROM = 6;

export interface DetailRowsProps {
  /** `OptionalField`s, as `OptionalSection` takes them; a `null` or `false` child is not a field and is not counted. */
  children: ReactNode;
  /** As `OptionalSection`'s: the body's side padding to run the rules across. */
  bleed?: number;
  /** WD-05: the heading, named for what the rows hold ("More details: model settings, variables"); absent: "6 optional details · 2 filled". */
  heading?: string;
  /** WD-10: what the hidden rows are kept under for the visit: the tile's id. */
  scopeKey?: string | null;
  /**
   * WD-10: the whole list is one section of the window's own scope ("More details" in the prompt window): it has one Hide, filled
   * when any row holds a value, and its rows have none of their own.
   */
  as?: { id: string; name: string };
}

/**
 * SW-10: a list window's optional details, each one closed row: its label, its value cut to one line (`summary`) or nothing, and a
 * chevron. Rows holding a value when the window opens come first, then the rest in the order given; the order then holds while the
 * window is open, so a row being filled in never moves. One row is open at a time. Over `DETAIL_SEARCH_FROM` rows, "Add a detail"
 * filters them by label as the builder types; Escape clears it. A field an error points into (`forceOpen`) opens, and the search is
 * cleared so it shows. The heading counts them: "6 optional details · 2 filled".
 */
export function DetailRows({ children, bleed = 0, heading, scopeKey, as }: DetailRowsProps) {
  const context = useModalInset();
  const phone = useIsPhone();
  const uid = useId();
  const items = elementsOf(children);
  const fields = items.filter(isField);
  const filledIn = (field: ReactElement<OptionalFieldProps>) => Boolean(field.props.summary && field.props.summary.trim());
  /** The rows that held a value when the window opened, by name. */
  const [first] = useState(() => new Set(fields.filter(filledIn).map((field) => field.props.name)));
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const forced = fields.find((field) => field.props.forceOpen)?.props.name ?? null;

  useEffect(() => {
    if (!forced) return;
    setQuery("");
    setOpen(forced);
  }, [forced]);

  /* WD-10: each row is a section the builder can hide while it is empty. Inside a window that has a scope of its own the rows join
     it (one button, one Hidden row); alone, the rows draw them. */
  const specs: OptionalSectionSpec[] = items.map((item, index) => (isField(item) ? { id: item.props.name, name: item.props.name } : { id: `content-${index}`, name: `content-${index}`, needed: true }));
  const held: Record<string, boolean> = Object.fromEntries(fields.map((field) => [field.props.name, filledIn(field)]));
  const joined = useJoinScope(as ? [{ id: as.id, name: as.name }] : specs, as ? { [as.id]: fields.some(filledIn) } : held) && !as;
  if (items.length === 0) return null;
  const inset = bleed || context;
  const filled = fields.filter(filledIn).length;
  const ordered = [...fields.filter((field) => first.has(field.props.name)), ...fields.filter((field) => !first.has(field.props.name))];
  const searching = fields.length > DETAIL_SEARCH_FROM;
  const typed = query.trim().toLowerCase();
  const shown = typed ? ordered.filter((field) => field.props.name.toLowerCase().includes(typed)) : ordered;
  const headId = `${uid}-head`;

  /* What is not a field is content the window always has: it is a section that is needed, in its place among the rows. */
  const contentOf = items.map((item, index) => (isField(item) ? null : as ? <Fragment key={item.key ?? `content-${index}`}>{item}</Fragment> : (
    <HideSection key={item.key ?? `content-${index}`} id={`content-${index}`} inline>
      {item}
    </HideSection>
  )));
  const rowsOf = [...contentOf.filter(Boolean), ...shown.map((field) => {
    const { name, description, summary, titleCount, worked, children: body } = field.props;
    const row = (
        <OptionalRow
          name={name}
          summary={summary}
          filledText
          titleCount={titleCount}
          mark={worked}
          phone={phone}
          drop
          open={open === name}
          onOpenChange={(next) => setOpen(next ? name : null)}
        >
          {description ? <Hint testId="optional-hint">{description}</Hint> : null}
          {body}
        </OptionalRow>
    );
    return as ? <Fragment key={field.key ?? name}>{row}</Fragment> : (
      <HideSection key={field.key ?? name} id={name} inline>
        {row}
      </HideSection>
    );
  })];
  // Inside a window's own scope the rows are that window's sections: they flow in its list, and it draws the button and the row.
  if (joined) return <ModalInset.Provider value={inset}>{rowsOf}</ModalInset.Provider>;

  if (as) {
    return (
      <HideSection id={as.id} headTop={space[2]}>
        <ModalInset.Provider value={inset}>
          <section aria-labelledby={headId} data-testid="detail-rows" style={OPTIONAL.sectionAt(bleed)}>
            <DetailHead id={headId} inset={inset} total={fields.length} filled={filled} heading={heading} forced={null} names={fields.map((field) => field.props.name)} />
            {searching ? (
              <div style={{ padding: `0 ${inset}px ${space[2]}px` }}>
                <FieldInput phone={phone} type="search" data-testid="detail-search" data-escape-clears="" aria-label={DETAIL_ROWS_COPY.search} placeholder={DETAIL_ROWS_COPY.search} autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} />
              </div>
            ) : null}
            <NoRowHide>{rowsOf}</NoRowHide>
          </section>
        </ModalInset.Provider>
      </HideSection>
    );
  }

  return (
    <HideScope sections={specs} values={held} scopeKey={scopeKey}>
      <ModalInset.Provider value={inset}>
        <section aria-labelledby={headId} data-testid="detail-rows" style={OPTIONAL.sectionAt(bleed)}>
          <DetailHead id={headId} inset={inset} total={fields.length} filled={filled} heading={heading} forced={forced} names={fields.map((field) => field.props.name)} />
          {searching ? (
            <div style={{ padding: `0 ${inset}px ${space[2]}px` }}>
              <FieldInput
                phone={phone}
                type="search"
                data-testid="detail-search"
                data-escape-clears=""
                aria-label={DETAIL_ROWS_COPY.search}
                placeholder={DETAIL_ROWS_COPY.search}
                autoComplete="off"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Escape" || !query) return;
                  event.preventDefault();
                  event.stopPropagation();
                  setQuery("");
                }}
              />
            </div>
          ) : null}
          {rowsOf}
          {typed && shown.length === 0 ? (
            <p role="status" style={{ ...OPTIONAL.hint, margin: 0, padding: `${space[2]}px ${inset}px` }}>
              {DETAIL_ROWS_COPY.none(query.trim())}
            </p>
          ) : null}
          <HideButton />
          <HiddenRow />
        </section>
      </ModalInset.Provider>
    </HideScope>
  );
}

/** What a window passed, looking inside fragments (a window may group its rows in one), in order. */
function elementsOf(children: ReactNode): ReactElement[] {
  return Children.toArray(children).flatMap((child): ReactElement[] => {
    if (!isValidElement(child)) return [];
    if (child.type === Fragment) return elementsOf((child.props as { children?: ReactNode }).children);
    return [child];
  });
}
/** An `OptionalField`: it names itself. Anything else a window passes is content that is always there (a title, a list of inputs). */
const isField = (element: ReactElement): element is ReactElement<OptionalFieldProps> => typeof (element.props as { name?: unknown }).name === "string";

/** The heading over the rows: how many are showing and how many of those are filled. Gone when every row is hidden. */
function DetailHead({ id, inset, total, filled, heading, forced, names }: { id: string; inset: number; total: number; filled: number; heading?: string; forced: string | null; names: readonly string[] }) {
  const scope = useHideScope();
  const hiddenIds = scope?.hidden.map((section) => section.id).filter((hiddenId) => names.includes(hiddenId)) ?? [];
  const bringBack = scope?.bringBack;
  const forcedHidden = forced !== null && hiddenIds.includes(forced);
  // A row an error points into is shown, hidden or not.
  useEffect(() => {
    if (forced && forcedHidden) bringBack?.(forced);
  }, [forced, forcedHidden, bringBack]);
  const showing = total - hiddenIds.length;
  if (showing <= 0) return null;
  return (
    <div style={OPTIONAL.header(inset)}>
      <h3 id={id} data-testid="optional-count" style={OPTIONAL.heading}>
        {heading ?? OPTIONAL_COPY.detailsFilled(showing, filled)}
      </h3>
    </div>
  );
}

export default OptionalRows;
