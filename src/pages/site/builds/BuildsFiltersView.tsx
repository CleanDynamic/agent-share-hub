/* SV-11, CL-08: the Builds filters, pure: typed props, no fetching, no router hooks. One body, drawn in the Filters window on a
   computer and in its sheet on a phone: "Find a filter", the groups as choices with how many filters are on, then the chosen
   group. "About the build" is six filters and the rest behind "More · n", each name opening its list in place.

   Each kind of section is its own component, defined at module level. A section that is not live on the page is not
   given to the view (SV-11 Part 3), so the dev page draws every one and the live page the ones that work.

   REAL CONTROLS. A checklist is checkboxes with their labels; a number filter is a two-handle slider, each handle
   keyboard operable (arrows, Page Up and Down, Home and End) with `aria-valuetext`; the histogram is hidden from
   screen readers and the group carries the words. Focus rings stay. */

import * as SliderPrimitive from "@radix-ui/react-slider";
import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { Checkbox } from "@/components/brand/Checkbox";
import { Glyph } from "@/components/brand/Glyph";
import { ModelMark } from "@/components/brand/ModelMark";
import { PHONE_MARGIN } from "@/components/shell/chromeSize";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { SELECTED, WELL, controlPaint } from "@/lib/theme/refinedControl";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, textStep } from "@/lib/theme/type";
import { FLUSH, WindowSection } from "@/pages/site/compose/ClassificationRows";
import { COUNT, FieldInput, HINT, LABEL, MODAL_PAD, ModalInset, RecipeButton, TextLink, WindowFooter, useModalInset } from "@/pages/site/compose/modalRecipes";
import { PickMenu } from "@/pages/site/compose/PickMenu";

import { BuildsFiltersDialog } from "./BuildsFiltersDialog";
import { PhoneFiltersSheet } from "./BuildsFiltersPhone";
import { BuildsControl, BuildsTextButton, text } from "./BuildsFrame";
import { FILTER_COPY, findFilters, matching, type Counts, type FoundRow } from "./filterLists";
import { DeleteSetDialog, SetNameDialog } from "./SetDialogs";

/* ── props ── */

/** The window's groups, in the order they are listed. A filter's `group` is one of them. */
export const FILTER_GROUPS = ["About the build", "Rebuilds and likes", "Structure"] as const;
export type FilterGroup = (typeof FILTER_GROUPS)[number];

export interface WordOption {
  key: string;
  label: string;
  /** Absent: the filter has no count to show (Shape, Requests for help). */
  count?: number;
  checked: boolean;
  /** LG-03: a tool's id; its logo, if it has one, sits before the label. */
  stack?: string;
  /** The heading it is listed under, in a filter of two lists (Inputs, Outputs). */
  under?: string;
}

export interface WordSection {
  kind: "word";
  id: string;
  name: string;
  group: FilterGroup;
  /** What is drawn at rest. */
  options: readonly WordOption[];
  /** Listed behind "More · n", or there under "For ML builds". Absent: always drawn. */
  place?: "more" | "ml";
  /** The whole list, behind "Show all n" or "Search n". */
  all?: { by: "show" | "search"; options: readonly WordOption[] };
  /** Tools: any or all of the chosen, and what they were used for. */
  tools?: { all: boolean; role: string | null; roles: readonly { value: string; label: string }[] };
}

export interface RangeSection {
  kind: "range";
  id: string;
  name: string;
  group: FilterGroup;
  /** "3 or more", "5 to 30". */
  valueText: string;
  /** Bars from 0 to 1, left to right, and whether each is inside the chosen range. */
  histogram: readonly { height: number; inRange: boolean }[];
  min: number;
  max: number;
  value: readonly [number, number];
  /** The words for a value, for `aria-valuetext`: "3 or more". */
  describe: (value: number, end: "min" | "max") => string;
  endLabels: readonly [string, string];
  /** The board's Steps: the histogram alone, 28 high, with no slider under it. */
  bare?: boolean;
  /** BF-09 (A10): how many builds the histogram counts; under five it is not drawn. */
  counted: number;
}

export type FilterSection = WordSection | RangeSection;

export interface SavedSetRow {
  id: string;
  name: string;
  /** The board's number at the right. Absent: a word (`note`) or nothing. */
  count?: number;
  /** "Public" for a set others can open. */
  note?: string;
  href: string;
  isPublic?: boolean;
  /** The set the address names. */
  current?: boolean;
}

/** The open set's group line: who follows it, and Join or Leave for a set that is not the reader's own. */
export interface OpenSetView {
  id: string;
  name: string;
  mine: boolean;
  isPublic: boolean;
  members: number;
  member: boolean;
  onJoin?: () => void;
  onLeave?: () => void;
}

export interface SavedSetsProps {
  rows: readonly SavedSetRow[];
  /** BF-09 (F1): there is something to save: a filter or a changed layout, applied. */
  canSave: boolean;
  /** Why Save current is off, under the heading. */
  saveHint?: string;
  /** Rejects when it could not save. */
  onSaveCurrent: (name: string, isPublic: boolean) => void | Promise<void>;
  open?: OpenSetView;
  /** Absent: the rows have no menu. */
  onRename?: (id: string, name: string) => void | Promise<void>;
  onTogglePublic?: (id: string, isPublic: boolean) => void;
  onDelete?: (id: string) => void | Promise<void>;
}

export interface BuildsFiltersViewProps {
  activeCount: number;
  /** How many builds are posted, for the window's first line. Absent: the line has no number. */
  total?: number;
  /** The builds with each value, and the keys that are on: what "Find a filter" reads. Null: not counted yet. */
  counts: Counts | null;
  chosen: readonly string[];
  /** Absent: the section is not drawn. */
  savedSets?: SavedSetsProps;
  /** Every filter, each in its group, in the order drawn. */
  sections: readonly FilterSection[];
  onToggleOption: (sectionId: string, key: string) => void;
  /** Every key set, or all of them taken off when they are all on: a value found by a search, or the pair a search names. */
  onToggleKeys: (keys: readonly string[]) => void;
  /** Tools: "Any selected" or "All selected". */
  onToolsAll: (all: boolean) => void;
  /** Tools: "Used for", one role or any. */
  onRole: (role: string | null) => void;
  /** BF-08 (A2): the choices are a draft; Apply commits them once. `dirty`: the draft differs from what is applied. */
  dirty: boolean;
  /** How many builds the draft (or, while nothing changed, the page) matches; null while the count is on its way. */
  matchCount: number | null;
  onApply: () => void;
  /** Cancel, Close and Escape: the draft is dropped. */
  onCancel: () => void;
  /** Clear all in the dialog: the draft's filters, not the page's. */
  onClear: () => void;
  /** The dialog opened: the draft starts from what is applied. */
  onOpen: () => void;
  onRange?: (sectionId: string, value: readonly [number, number]) => void;
  /** BF-11 (B1): a filter that holds a value adds its column. A layout setting, not part of the draft: it applies at once. Absent: not drawn. */
  addColumns?: boolean;
  onAddColumns?: (on: boolean) => void;
  /** BF-14 (B6): Builds must match, drawn with two or more countable filters in the draft; part of the draft. */
  match?: MatchControl;
}

export interface MatchControl {
  /** All m, then m-1 down to 1. */
  choices: readonly number[];
  /** The chosen least, or undefined for All. */
  value?: number;
  onChange: (value: number | undefined) => void;
  /** While a match applies to more builds than are loaded. */
  disabled?: boolean;
  line?: string;
  onLoadAll?: () => void;
}

/* ── pieces ── */

/** `--hairline` is the window's own shade in Dusk, so a row's rule takes the control's edge, which shows in both themes. */
const RULE = `1px solid ${t.controlBorder}`;
const small = (color: string): CSSProperties => text(12, 400, color);
/** The data face, for a count. */
const DATA: CSSProperties = { ...COUNT, color: t.label };

export const PANEL_COPY = {
  title: "Filters",
  eyebrow: (total?: number) => (total === undefined ? "Builds" : `Builds · ${total}`),
  on: (n: number) => `${n} on`,
  clear: "Clear all",
  apply: "Apply",
  find: "Find a filter",
  nothing: "No filter has that name.",
  noValues: "No builds have a value yet.",
  saved: "Saved",
  showAll: (n: number) => `Show all ${n}`,
  showFewer: "Show fewer",
  search: (n: number) => `Search ${n}`,
  closeSearch: "Close search",
  anySelected: "Any selected",
  allSelected: "All selected",
  more: (n: number) => `More · ${n}`,
  ml: "For ML builds",
  column: "Add a column for each filter",
  match: (n: number) => `${n} ${n === 1 ? "build matches" : "builds match"}`,
} as const;

/** One choice from a few: 32 tall (44 on a phone); on, the control's chosen edge. The count is in the data face. */
function Pick({ label, count, on, current, onPress }: { label: string; count?: number; on: boolean; /** A group to look at, not a filter. */ current?: boolean; onPress: () => void }) {
  const phone = useIsPhone();
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      {...(current ? { "aria-current": on ? ("true" as const) : undefined } : { "aria-pressed": on })}
      onClick={onPress}
      {...handlers}
      style={{ ...controlPaint(state), boxSizing: "border-box", display: "inline-flex", alignItems: "center", gap: space[2], minHeight: phone ? size.touch : size.control, padding: `0 ${space[3]}px`, borderRadius: r.control, border: "1px solid transparent", ...text(textStep.meta, 500, on ? t.text : t.text2), whiteSpace: "nowrap", cursor: "pointer", ...(on ? { background: t.controlOn, ...SELECTED } : null), ...ring(state.focusVisible) }}
    >
      {label}
      {count ? <span style={DATA}>{count}</span> : null}
    </button>
  );
}

const PICKS: CSSProperties = { display: "flex", flexWrap: "wrap", gap: space[1], minWidth: 0 };

/* ── saved filter sets ── */

function SetMenu({ row, onRename, onTogglePublic, onDelete }: { row: SavedSetRow; onRename: () => void; onTogglePublic?: (isPublic: boolean) => void; onDelete: () => void }) {
  const phone = useIsPhone();
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`More for ${row.name}`}
          {...handlers}
          style={{ width: phone ? 44 : 28, height: phone ? 44 : 28, margin: phone ? -8 : 0, display: "grid", placeItems: "center", background: "none", border: 0, padding: 0, color: state.hovered ? t.text : t.label, cursor: "pointer", ...ring(state.focusVisible) }}
        >
          <Glyph name="more" size={14} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={4}>
        <DropdownMenuItem onSelect={onRename}>Rename</DropdownMenuItem>
        {onTogglePublic ? <DropdownMenuItem onSelect={() => onTogglePublic(!row.isPublic)}>{row.isPublic ? "Make private" : "Make public"}</DropdownMenuItem> : null}
        <DropdownMenuItem onSelect={onDelete}>Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SavedSetLink({ row, menu }: { row: SavedSetRow; menu?: ReactNode }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  const value = row.count !== undefined ? row.count : row.note;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <Link
        to={row.href}
        aria-current={row.current ? "true" : undefined}
        {...handlers}
        style={{ flex: 1, minWidth: 0, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, minHeight: 36, textDecoration: "none", borderRadius: r.chip, ...text(12, row.current ? 500 : 400, state.hovered || row.current ? t.text : t.text2), ...ring(state.focusVisible) }}
      >
        <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{row.name}</span>
        {value !== undefined ? <span style={small(t.label)}>{value}</span> : null}
      </Link>
      {menu}
    </div>
  );
}

/** What the open set says about itself under the list: who follows it, and Follow for a reader who did not make it. */
function OpenSetLine({ open }: { open: OpenSetView }) {
  const followers = `${open.members} ${open.members === 1 ? "follower" : "followers"}`;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 6, minHeight: 28 }}>
      <span style={small(t.label)}>{open.isPublic ? `${open.mine ? "Your filter set" : "Filter set"} · ${followers}` : "Private to you"}</span>
      {!open.mine && open.isPublic ? (
        open.member ? (
          <BuildsTextButton onClick={open.onLeave} aria-pressed aria-label={`Follow ${open.name}`}>Following</BuildsTextButton>
        ) : (
          <BuildsTextButton onClick={open.onJoin} color={t.text2} aria-pressed={false} aria-label={`Follow ${open.name}`}>Follow</BuildsTextButton>
        )
      ) : null}
    </div>
  );
}

function SavedSets({ rows, canSave, saveHint, onSaveCurrent, open, onRename, onTogglePublic, onDelete }: SavedSetsProps) {
  const [naming, setNaming] = useState<"save" | SavedSetRow | null>(null);
  const hintId = useId();
  const pad = useModalInset();
  const [deleting, setDeleting] = useState<SavedSetRow | null>(null);
  const sets = open && !rows.some((row) => row.id === open.id) ? [{ id: open.id, name: open.name, href: "", note: undefined, current: true } as SavedSetRow] : [];
  return (
    <section aria-label="Saved filter sets" style={{ padding: `${space[8]}px ${pad}px 0` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <h3 style={{ ...text(textStep.section, 500, t.text), lineHeight: "24px", margin: 0 }}>Saved filter sets</h3>
        <BuildsTextButton disabled={!canSave} aria-describedby={saveHint ? hintId : undefined} onClick={() => setNaming("save")}>
          Save current
        </BuildsTextButton>
      </div>
      {saveHint ? (
        <p id={hintId} style={{ ...text(12, 400, t.label), margin: "2px 0 0" }}>
          {saveHint}
        </p>
      ) : null}
      <div style={{ marginTop: 6 }}>
        {rows.map((row) => (
          <SavedSetLink
            key={row.id}
            row={row}
            menu={onRename || onDelete ? <SetMenu row={row} onRename={() => setNaming(row)} onTogglePublic={onTogglePublic ? (isPublic) => onTogglePublic(row.id, isPublic) : undefined} onDelete={() => setDeleting(row)} /> : undefined}
          />
        ))}
      </div>
      {sets.length > 0 && open && !open.mine ? <p style={{ ...small(t.text2), margin: "6px 0 0" }}>Open: {open.name}</p> : null}
      {open ? <OpenSetLine open={open} /> : null}
      <SetNameDialog
        open={naming !== null}
        onOpenChange={(next) => (next ? undefined : setNaming(null))}
        title={naming === "save" || naming === null ? "Save these filters" : "Rename filter set"}
        description={naming === "save" || naming === null ? "Keep the filters you have chosen under a name. It is saved to your Library too." : "The filters in it stay as they are."}
        submitLabel={naming === "save" || naming === null ? "Save" : "Rename"}
        initialName={naming !== null && naming !== "save" ? naming.name : ""}
        askPublic={naming === "save" || naming === null}
        onSubmit={async (name, isPublic) => {
          if (naming !== null && naming !== "save") await onRename?.(naming.id, name);
          else await onSaveCurrent(name, isPublic);
        }}
      />
      <DeleteSetDialog
        name={deleting?.name ?? null}
        onCancel={() => setDeleting(null)}
        onDelete={async () => {
          if (deleting) await onDelete?.(deleting.id);
          setDeleting(null);
        }}
      />
    </section>
  );
}

/* ── a word filter ── */

/** One choice: a 16 box, the words at 15 and the count in the data face at 13, under a rule. */
function ChoiceRow({ label, count, checked, stack, onToggle }: { label: string; count?: number; checked: boolean; stack?: string; onToggle: () => void }) {
  const phone = useIsPhone();
  const { state, handlers } = useInteractive<HTMLInputElement>();
  return (
    <label style={{ display: "flex", alignItems: "center", gap: space[3], boxSizing: "border-box", minHeight: phone ? size.touch : 39, padding: `${space[2]}px 0`, borderTop: RULE, cursor: "pointer", minWidth: 0, ...text(textStep.body, 400, checked || state.hovered ? t.text : t.text2), lineHeight: "22px" }}>
      <Checkbox checked={checked} onChange={onToggle} {...handlers} style={ring(state.focusVisible)} />
      <span style={{ flex: "1 1 auto", minWidth: 0, display: "inline-flex", alignItems: "center", gap: space[2], overflowWrap: "anywhere" }}>
        {stack ? <ModelMark stack={stack} size={16} /> : null}
        <span style={{ minWidth: 0 }}>{label}</span>
      </span>
      {count === undefined ? null : <span style={DATA}>{count}</span>}
    </label>
  );
}

/** A filter's choices, under the headings of its lists when it has two. */
function ChoiceRows({ name, options, onToggle }: { name: string; options: readonly WordOption[]; onToggle: (key: string) => void }) {
  if (options.length === 0) return <p style={{ ...HINT, lineHeight: "20px", margin: 0 }}>{PANEL_COPY.noValues}</p>;
  return (
    <div role="group" aria-label={`${name} values`} style={{ minWidth: 0 }}>
      {options.map((option, at) => (
        <div key={option.key} style={{ minWidth: 0 }}>
          {option.under && option.under !== options[at - 1]?.under ? <p style={{ ...LABEL, margin: 0, padding: `${at > 0 ? space[4] : 0}px 0 ${space[2]}px` }}>{option.under}</p> : null}
          <ChoiceRow label={option.label} count={option.count} checked={option.checked} stack={option.stack} onToggle={() => onToggle(option.key)} />
        </div>
      ))}
    </div>
  );
}

/** "· 1" beside a filter's name, while it holds a value. */
const heldOf = (options: readonly WordOption[]): string | undefined => {
  const on = options.filter((option) => option.checked).length;
  return on > 0 ? String(on) : undefined;
};

/** The rows of the open search: what matches, or with nothing typed the values that builds have. */
const SEARCH_ROWS = 40;

interface FilterActions {
  onToggle: (key: string) => void;
  onToolsAll: (all: boolean) => void;
  onRole: (role: string | null) => void;
}

function WordFilter({ section, onToggle, onToolsAll, onRole }: { section: WordSection } & FilterActions) {
  const phone = useIsPhone();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { all, tools, name } = section;
  const searching = open && all?.by === "search";
  const found = !searching ? [] : (search.trim() ? matching(all.options, search) : all.options.filter((option) => option.checked || (option.count ?? 0) > 0)).slice(0, SEARCH_ROWS);
  const options = searching ? found : open && all ? all.options : section.options;
  const words = !all ? null : all.by === "show" ? (open ? PANEL_COPY.showFewer : PANEL_COPY.showAll(all.options.length)) : open ? PANEL_COPY.closeSearch : PANEL_COPY.search(all.options.length);
  return (
    <WindowSection
      title={name}
      fact={heldOf(section.options)}
      testId={`filter-${section.id}`}
      action={
        words ? (
          <TextLink
            phone={phone}
            aria-label={`${words}: ${name}`}
            onClick={() => {
              setOpen(!open);
              setSearch("");
            }}
          >
            {words}
          </TextLink>
        ) : undefined
      }
    >
      {tools ? (
        <div role="group" aria-label={`${name}, how they match`} style={PICKS}>
          <Pick label={PANEL_COPY.anySelected} on={!tools.all} onPress={() => onToolsAll(false)} />
          <Pick label={PANEL_COPY.allSelected} on={tools.all} onPress={() => onToolsAll(true)} />
        </div>
      ) : null}
      {searching ? <FieldInput phone={phone} type="search" aria-label={`Search ${name}`} autoFocus autoComplete="off" value={search} onChange={(event) => setSearch(event.target.value)} /> : null}
      {searching && search.trim() && found.length === 0 ? <p style={{ ...HINT, lineHeight: "20px", margin: 0 }}>{PANEL_COPY.nothing}</p> : <ChoiceRows name={name} options={options} onToggle={onToggle} />}
      {tools ? (
        <div style={{ display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
          <label htmlFor={`${uid}-role`} style={{ ...LABEL, lineHeight: "20px" }}>
            {FILTER_COPY.usedFor}
          </label>
          <PickMenu id={`${uid}-role`} field label={FILTER_COPY.usedFor} options={[{ value: "", label: FILTER_COPY.anyRole }, ...tools.roles]} value={tools.role ?? ""} onChange={(role) => onRole(role || null)} phone={phone} />
        </div>
      ) : null}
    </WindowSection>
  );
}

/* ── a number filter ── */

function Histogram({ bars, height }: { bars: RangeSection["histogram"]; height: number }) {
  return (
    <div aria-hidden="true" style={{ display: "flex", alignItems: "flex-end", gap: 2, height, marginTop: 14 }}>
      {bars.map((bar, index) => (
        <span key={index} style={{ flex: 1, height: `${Math.round(bar.height * 100)}%`, borderRadius: 1, background: bar.inRange ? t.text : t.label }} />
      ))}
    </div>
  );
}

function RangeFilter({ section, onChange }: { section: RangeSection; onChange?: (value: readonly [number, number]) => void }) {
  /* BF-08: while a handle is held the slider shows where it is; the filter changes once, when it is let go. */
  const [live, setLive] = useState<readonly [number, number] | null>(null);
  const [low, high] = live ?? section.value;
  // BF-05 (G3): the thumb is a 24 by 24 transparent hit area holding the 12px dot. The shared focus outline is drawn inside the
  // round thumb (`data-ring-inset`, 4px in), so it circles the dot and not the hit area; the dot keeps its own halo.
  const thumb: CSSProperties = { display: "grid", placeItems: "center", width: 24, height: 24, borderRadius: 12, background: "transparent", outline: "none" };
  const dot: CSSProperties = { display: "block", width: 12, height: 12, borderRadius: 6, background: t.text };
  const focus = (event: { currentTarget: HTMLElement }, on: boolean) => {
    const mark = event.currentTarget.firstElementChild as HTMLElement | null;
    if (mark) mark.style.boxShadow = on ? `0 0 0 2px ${t.frame}, 0 0 0 4px ${t.text}` : "none";
  };
  return (
    <WindowSection title={section.name} testId={`filter-${section.id}`} action={<span style={{ ...HINT, padding: `0 ${space[1]}px` }}>{section.valueText}</span>}>
      <div role="group" aria-label={`${section.name}, ${section.valueText}`}>
        {/* BF-09 (A10): with fewer than five builds counted the bars say nothing; the slider and the fields stay. */}
        {section.counted >= 5 ? <Histogram bars={section.histogram} height={section.bare ? 28 : 32} /> : null}
        {section.bare ? null : (
        <>
        <SliderPrimitive.Root
          min={section.min}
          max={section.max}
          step={1}
          minStepsBetweenThumbs={0}
          value={[low, high]}
          onValueChange={(value) => setLive([value[0], value[1]])}
          onValueCommit={(value) => {
            onChange?.([value[0], value[1]]);
            setLive(null);
          }}
          style={{ position: "relative", display: "flex", alignItems: "center", height: 14, margin: "4px -6px 0", touchAction: "none", userSelect: "none" }}
        >
          <SliderPrimitive.Track style={{ position: "relative", flexGrow: 1, height: 2, margin: "0 6px", borderRadius: 1, background: t.label }}>
            <SliderPrimitive.Range style={{ position: "absolute", height: "100%", borderRadius: 1, background: t.text }} />
          </SliderPrimitive.Track>
          <SliderPrimitive.Thumb data-ring-inset aria-label={`${section.name} from`} aria-valuetext={section.describe(low, "min")} style={thumb} onFocus={(e) => focus(e, true)} onBlur={(e) => focus(e, false)}>
            <span aria-hidden="true" style={dot} />
          </SliderPrimitive.Thumb>
          <SliderPrimitive.Thumb data-ring-inset aria-label={`${section.name} to`} aria-valuetext={section.describe(high, "max")} style={thumb} onFocus={(e) => focus(e, true)} onBlur={(e) => focus(e, false)}>
            <span aria-hidden="true" style={dot} />
          </SliderPrimitive.Thumb>
        </SliderPrimitive.Root>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 8 }}>
          <RangeField
            label="At least"
            value={low === section.min ? "" : String(low)}
            placeholder={section.endLabels[0]}
            min={section.min}
            max={section.max}
            onCommit={(typed) => onChange?.([typed === null ? section.min : Math.min(clampTo(typed, section.min, section.max), high), high])}
          />
          <RangeField
            label="At most"
            value={high === section.max ? "" : String(high)}
            placeholder={section.endLabels[1]}
            min={section.min}
            max={section.max}
            onCommit={(typed) => onChange?.([low, typed === null ? section.max : Math.max(clampTo(typed, section.min, section.max), low)])}
          />
        </div>
        </>
        )}
      </div>
    </WindowSection>
  );
}

const clampTo = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** BF-09 (A10): one end of a range, typed. It holds its own text while focused and commits on Enter and on leaving: a whole
    number (held to the filter's bounds and the other end by the caller), or nothing, which is no limit on that end. */
function RangeField({ label, value, placeholder, min, max, onCommit }: { label: string; value: string; placeholder: string; min: number; max: number; onCommit: (typed: number | null) => void }) {
  const phone = useIsPhone();
  const [typing, setTyping] = useState<string | null>(null);
  const { state, handlers } = useInteractive<HTMLInputElement>({ onBlur: () => commit() });
  const commit = () => {
    if (typing === null) return;
    const parsed = Number.parseInt(typing.trim(), 10);
    setTyping(null);
    onCommit(typing.trim() === "" || Number.isNaN(parsed) ? null : parsed);
  };
  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: 8, ...text(12, 400, t.label) }}>
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={typing ?? value}
        placeholder={placeholder}
        onFocus={() => setTyping(value)}
        onChange={(event) => setTyping(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          }
        }}
        {...handlers}
        style={{
          ...WELL,
          boxSizing: "border-box",
          width: 72,
          height: phone ? 44 : 32,
          padding: "0 8px",
          borderRadius: r.control,
          fontFamily: FIGTREE,
          fontSize: phone ? 15 : 13,
          color: t.text,
          ...ring(state.focusVisible),
        }}
      />
    </label>
  );
}

/* ── the panel ── */

/** A filter holds a value: a value ticked, or a range off its ends. */
export function holdsValue(section: FilterSection): boolean {
  if (section.kind === "word") return section.options.some((option) => option.checked) || Boolean(section.tools?.role);
  return section.value[0] !== section.min || section.value[1] !== section.max;
}

/** A name in the More row: it opens its list in place. */
function MoreName({ section, open, onPress }: { section: WordSection; open: boolean; onPress: () => void }) {
  const phone = useIsPhone();
  const held = heldOf(section.options);
  return (
    <TextLink phone={phone} aria-expanded={open} onClick={onPress}>
      {held ? `${section.name} · ${held}` : section.name}
    </TextLink>
  );
}

const MORE_ROW: CSSProperties = { ...FLUSH, columnGap: space[2], rowGap: 0 };

/** "More · n": the names in one wrapping row, "For ML builds" under them, and the open one's list. */
function MoreLists({ sections, actions }: { sections: readonly WordSection[]; actions: (section: WordSection) => FilterActions }) {
  const pad = useModalInset();
  const [open, setOpen] = useState<string | null>(null);
  if (sections.length === 0) return null;
  const chosen = sections.find((section) => section.id === open);
  const ml = sections.filter((section) => section.place === "ml");
  const names = (of: readonly WordSection[]) => of.map((section) => <MoreName key={section.id} section={section} open={open === section.id} onPress={() => setOpen(open === section.id ? null : section.id)} />);
  const lead: CSSProperties = { ...LABEL, padding: `0 ${space[1]}px` };
  return (
    <>
      <div data-testid="filters-more" style={{ margin: `${space[8]}px ${pad}px 0`, borderTop: RULE, paddingTop: space[3], display: "flex", flexDirection: "column", gap: space[1] }}>
        <div role="group" aria-label="More filters" style={MORE_ROW}>
          <span style={lead}>{PANEL_COPY.more(sections.length)}</span>
          {names(sections.filter((section) => section.place !== "ml"))}
        </div>
        {ml.length > 0 ? (
          <div role="group" aria-label={PANEL_COPY.ml} style={MORE_ROW}>
            <span style={lead}>{PANEL_COPY.ml}</span>
            {names(ml)}
          </div>
        ) : null}
      </div>
      {chosen ? <WordFilter key={chosen.id} section={chosen} {...actions(chosen)} /> : null}
    </>
  );
}

/** What a search found: the filters of that name, then the values, each under its filter's name. */
function FoundFilters({ search, props, draw }: { search: string; props: BuildsFiltersViewProps; draw: (section: FilterSection) => ReactNode }) {
  const pad = useModalInset();
  const { sections, blocks } = findFilters(search, props.sections, props.counts, props.chosen);
  if (sections.length === 0 && blocks.length === 0) return <p role="status" style={{ ...HINT, lineHeight: "20px", margin: 0, padding: `${space[8]}px ${pad}px 0` }}>{PANEL_COPY.nothing}</p>;
  const press = (row: FoundRow) => (row.sectionId ? props.onToggleOption(row.sectionId, row.keys[0]) : props.onToggleKeys(row.keys));
  return (
    <>
      {sections.map(draw)}
      {blocks.map((block) => (
        <WindowSection key={block.name} title={block.name} testId="found-block">
          <div role="group" aria-label={`${block.name} values`}>
            {block.rows.map((row) => (
              <ChoiceRow key={`${row.sectionId ?? ""}${row.keys.join(" ")}`} label={row.label} count={row.count} checked={row.checked} stack={row.stack} onToggle={() => press(row)} />
            ))}
          </div>
        </WindowSection>
      ))}
    </>
  );
}

/** The body of the window and of the phone's sheet, which pads itself `PHONE_MARGIN` and keeps its saved sets on a sheet of their own. */
export function BuildsFiltersView(props: BuildsFiltersViewProps) {
  const { sections, onToggleOption, onRange, onToolsAll, onRole, match, addColumns, onAddColumns } = props;
  const phone = useIsPhone();
  const pad = phone ? PHONE_MARGIN : MODAL_PAD;
  const [search, setSearch] = useState("");
  const savedSets = phone ? undefined : props.savedSets;
  const groups = FILTER_GROUPS.filter((group) => sections.some((section) => section.group === group));
  const [chosen, setChosen] = useState<FilterGroup | "Saved" | null>(null);
  const group = chosen === "Saved" && savedSets ? "Saved" : chosen !== null && chosen !== "Saved" && groups.includes(chosen) ? chosen : (groups[0] ?? null);
  const finding = search.trim() !== "";
  const actions = (section: WordSection): FilterActions => ({ onToggle: (key) => onToggleOption(section.id, key), onToolsAll, onRole });
  const draw = (section: FilterSection): ReactNode =>
    section.kind === "word" ? <WordFilter key={section.id} section={section} {...actions(section)} /> : <RangeFilter key={section.id} section={section} onChange={onRange ? (value) => onRange(section.id, value) : undefined} />;
  const shown = sections.filter((section) => section.group === group);
  const behindMore = (section: FilterSection): section is WordSection => section.kind === "word" && section.place !== undefined;
  return (
    <ModalInset.Provider value={pad}>
      <div data-testid="builds-filters" style={{ minWidth: 0, paddingBottom: space[6] }}>
        <div style={{ display: "flex", flexDirection: "column", gap: space[3], padding: `${phone ? space[1] : space[6]}px ${pad}px 0` }}>
          <FindField value={search} onChange={setSearch} />
          <div role="group" aria-label="Filter groups" style={PICKS}>
            {groups.map((name) => (
              <Pick key={name} label={name} count={sections.filter((section) => section.group === name && holdsValue(section)).length} current on={!finding && name === group} onPress={() => { setSearch(""); setChosen(name); }} />
            ))}
            {savedSets ? <Pick label={PANEL_COPY.saved} count={savedSets.rows.length} current on={!finding && group === "Saved"} onPress={() => { setSearch(""); setChosen("Saved"); }} /> : null}
          </div>
        </div>
        {finding ? (
          <FoundFilters search={search} props={props} draw={draw} />
        ) : group === "Saved" && savedSets ? (
          <SavedSets {...savedSets} />
        ) : (
          <>
            {shown.filter((section) => !behindMore(section)).map(draw)}
            <MoreLists sections={shown.filter(behindMore)} actions={actions} />
          </>
        )}
        {match || (addColumns !== undefined && onAddColumns) ? (
          <div style={{ display: "flex", flexDirection: "column", gap: space[3], padding: `${space[8]}px ${pad}px 0` }}>
            {match ? <MatchSelect match={match} /> : null}
            {addColumns !== undefined && onAddColumns ? <ChoiceRow label={PANEL_COPY.column} checked={addColumns} onToggle={() => onAddColumns(!addColumns)} /> : null}
          </div>
        ) : null}
      </div>
    </ModalInset.Provider>
  );
}

/** The Filters window, or on a phone its sheet (`BuildsFiltersPhone`), with the same draft. What is typed and opened goes when it closes. */
export function BuildsFilters({ open, onOpenChange, ...props }: BuildsFiltersViewProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const phone = useIsPhone();
  /* Close and Escape drop the draft; Apply commits it. */
  const close = (next: boolean) => {
    if (next) return onOpenChange(true);
    props.onCancel();
    onOpenChange(false);
  };
  const apply = () => {
    props.onApply();
    onOpenChange(false);
  };
  if (phone) {
    return (
      <PhoneFiltersSheet props={props} open={open} onClose={() => close(false)} onDone={apply}>
        <BuildsFiltersView {...props} />
      </PhoneFiltersSheet>
    );
  }
  return (
    <BuildsFiltersDialog
      open={open}
      onOpenChange={close}
      onOpen={props.onOpen}
      eyebrow={PANEL_COPY.eyebrow(props.total)}
      place={
        <span style={{ display: "inline-flex", alignItems: "center", gap: space[2] }}>
          {PANEL_COPY.on(props.activeCount)}
          <TextLink onClick={props.onClear}>{PANEL_COPY.clear}</TextLink>
        </span>
      }
      footer={
        <WindowFooter status={props.matchCount === null ? "" : PANEL_COPY.match(props.matchCount)} phone={false}>
          <RecipeButton variant="primary" small disabled={!props.dirty} onClick={apply}>
            {PANEL_COPY.apply}
          </RecipeButton>
        </WindowFooter>
      }
    >
      <BuildsFiltersView {...props} />
    </BuildsFiltersDialog>
  );
}

/** BF-14 (B6): Builds must match, chosen from a menu of one choice (the Components table has no native select): All m, then at
    least m-1 down to 1. */
function MatchSelect({ match }: { match: MatchControl }) {
  const m = match.choices[0];
  const word = (least: number | undefined) => (least === undefined ? `All ${m} filters` : `At least ${least} of ${m}`);
  return (
    <span style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: "4px 8px", ...text(12, 400, t.text2) }}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild disabled={match.disabled}>
          <BuildsControl aria-label={`Builds must match: ${word(match.value)}`} disabled={match.disabled} style={match.disabled ? { cursor: "default" } : undefined}>
            <span style={{ color: t.label }}>Builds must match</span> {word(match.value)}
          </BuildsControl>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" sideOffset={6}>
          <DropdownMenuRadioGroup value={String(match.value ?? "")} onValueChange={(value) => match.onChange(value === "" ? undefined : Number(value))}>
            <DropdownMenuRadioItem value="">{word(undefined)}</DropdownMenuRadioItem>
            {match.choices.slice(1).map((least) => (
              <DropdownMenuRadioItem key={least} value={String(least)}>
                {word(least)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {match.line ? <span>{match.line}</span> : null}
      {match.onLoadAll ? <BuildsControl onClick={match.onLoadAll}>Load all</BuildsControl> : null}
    </span>
  );
}

/** Find a filter, with its glass inside the field. */
function FindField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const phone = useIsPhone();
  return (
    <div data-find-filter="" style={{ position: "relative", display: "flex", minWidth: 0 }}>
      <span aria-hidden="true" style={{ position: "absolute", left: space[3], top: 0, bottom: 0, display: "inline-flex", alignItems: "center", color: t.label, pointerEvents: "none" }}>
        <Glyph name="search" size={size.icon} />
      </span>
      <FieldInput phone={phone} inset={space[3] + size.icon + space[2]} type="search" aria-label={PANEL_COPY.find} placeholder={PANEL_COPY.find} autoComplete="off" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
