/* TF-02 — one tool picker, with logos.

   A trigger showing the chosen tool's logo at 16 and its name, or "Select a tool". It opens a Radix popover: a field,
   "Find a tool", that takes focus, then the rows (`pickerRows`) as a listbox. The focus stays in the field and the
   active row is named by `aria-activedescendant`: Up and Down move, Enter picks, Esc closes and gives focus back to the
   trigger. A listed tool is handed back as its `id`, a typed name as typed and trimmed, "No tool" as null.

   Pure but for its own open state: the build's tools come in as `inBuild`.

   RT-02: `jobs` are the jobs the picker is for (`PICKER_JOBS`). They order the rows and never hide one: every current
   tool can be picked, and a retired one when its name is typed. Each tool row says its jobs under its name, the picker's
   own job first (`JOB_COPY.line`), in 13 muted text.

   RT-03: the maker's own custom entries, under the build's own ("Yours", `useOwnEntries`, read when the picker opens; none while
   the table isn't there). Picked, one is handed to `onEntry` whole, else by its name. A picker's own rows (`extras`) come last,
   after a rule: Add a tool's "Add another MCP server" and "Paste an MCP config". */

import { LAYER } from "./layers";
import * as Popover from "@radix-ui/react-popover";
import { Fragment, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { ModelMark } from "@/components/brand/ModelMark";
import type { CustomEntry, CustomKind } from "@/lib/build/customEntry";
import { useOwnEntries } from "@/lib/build/customEntries";
import { VISUALLY_HIDDEN } from "@/components/brand/VisuallyHidden";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { CONTROL, CONTROL_HOVER, SELECTED, hoverFill } from "@/lib/theme/refinedControl";
import { t } from "@/lib/theme/tokens";
import type { JobNumber } from "@/lib/tools/jobs";
import { JOB_COPY } from "@/lib/tools/jobCopy";
import { toolFor } from "@/lib/tools/registry";

import { menuSurface, text, wellField } from "./refinedStyles";
import { AppMark } from "./tileRecipes";
import { PickerChevron, pickerFieldStyle, smallButtonStyle } from "./modalRecipes";
import { pickerRows, TYPED_TOOL_MAX, type PickerRow } from "./toolPickerModel";
import { PhonePickList } from "@/components/phone/PhonePickList";
import { size, space } from "@/lib/theme/space";
import { r } from "@/lib/theme/radius";

import { DM_MONO, textStep } from "@/lib/theme/type";

/** RT-03: one of a picker's own rows, after the rule. */
export interface PickerExtra {
  id: string;
  label: string;
  /** What sits in the logo's place: a glyph's name, or a short mark in the data face ("{ }"). */
  mark: "plus" | { text: string };
  onChoose: () => void;
}

export interface ToolPickerProps {
  /** A tool id, a typed name, or null. */
  value: string | null;
  onChange: (value: string | null) => void;
  /** The tools the build already uses. */
  inBuild: readonly string[];
  allowNone?: boolean;
  /** The trigger's accessible name. */
  label: string;
  phone: boolean;
  /** RT-02: the jobs the picker is for, which order it (`PICKER_JOBS`). */
  jobs: readonly JobNumber[];
  /** CA-02 P5: what the "No tool" row says, and the trigger while nothing is picked ("My own code (API)"). */
  noneLabel?: string;
  /** CA-12: what the trigger says while nothing is picked and there is no "none" row to name; "Select a tool" by default. */
  placeholder?: string;
  /** SV-27: an agent's Harness: the "Built in code (no harness)" row's words, whether it is the choice, and what choosing it does. */
  code?: { label: string; chosen: boolean; onChoose: () => void };
  /** SV-27: what the trigger says when the none row is the choice, when that differs from the row's words ("Not said"). */
  noneShown?: string;
  /** CA-12 P11: nothing has been chosen yet, even though "none" is a choice: the trigger shows the placeholder, not the none row's words. */
  unpicked?: boolean;
  /** CA-13 rule 5: offer the Runtime models and services subcategory first (Decision dialog, helpers, "Runs in", answer shapes). */
  runtime?: boolean;
  /** CA-14 P2: a text button in `--text2` (a session's "No app chosen"), not the boxed control. */
  quiet?: boolean;
  /** CA-15b: drawn as the modals' picker field: full width, the well, the value at the left and a chevron at the right. */
  field?: boolean;
  /** CA-15b: drawn as the modals' small button (Alternatives' "Select applications"), the placeholder its words. */
  small?: boolean;
  /** RT-03: the picker's own rows, last, after a rule. */
  extras?: readonly PickerExtra[];
  /** RT-03: the kinds of the maker's own custom entries to offer under "Yours". Absent: harnesses, tools and servers. */
  ownKinds?: readonly CustomKind[];
  /** RT-03: one of the maker's own entries, picked: handed back whole. Absent: by its name, through `onChange`. */
  onEntry?: (entry: CustomEntry) => void;
}

const TOOL_KINDS: readonly CustomKind[] = ["harness", "tool", "server"];

const isPickable = (row: PickerRow): boolean => row.kind !== "heading";

/** Over the Add dialogs, whose content sits at 51 over a scrim at 50. */
/** Synth 09: the ladder's floating layer, over every window a picker opens in. */
export const FLOATING_Z = LAYER.floating;

/** The words a row reads as. */
function rowName(row: PickerRow, noneLabel = "No tool", codeLabel = ""): string {
  switch (row.kind) {
    case "none":
      return noneLabel;
    case "code":
      return codeLabel;
    case "tool":
      return row.tool.name;
    case "showAll":
      return `Show all ${row.count} tools`;
    case "showMore":
      return `Show ${row.count} more`;
    case "use":
      return `Add "${row.name}"`;
    case "heading":
      return row.label;
    case "own":
      return row.entry.name;
    case "extra":
      return row.label;
  }
}

export function ToolPicker({ value, onChange, inBuild, allowNone = false, label, phone, jobs, noneLabel, placeholder = "Select a tool", unpicked = false, runtime = false, quiet = false, field: asField = false, small = false, code, noneShown, extras, ownKinds = TOOL_KINDS, onEntry }: ToolPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [active, setActive] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const uid = useId();
  const trigger = useInteractive<HTMLButtonElement>();

  const chosen = toolFor(value);
  const typedValue = value && !chosen ? value.trim() : null;
  const shown = chosen ? chosen.name : typedValue || (code?.chosen ? code.label : allowNone && noneLabel && !unpicked ? (noneShown ?? noneLabel) : placeholder);
  const codeRow = Boolean(code);
  const own = useOwnEntries(ownKinds, open);
  const extraRows = extras?.map(({ id, label: words }) => ({ id, label: words }));

  const rows = pickerRows({ query, inBuild, expanded, allowNone, jobs, runtime, codeRow, own, extras: extraRows });
  const firstExtra = rows.findIndex((row) => row.kind === "extra");
  const pickable = rows.filter(isPickable);
  const current = Math.min(active, Math.max(pickable.length - 1, 0));
  const rowId = (row: PickerRow) => `${uid}-row-${pickable.indexOf(row)}`;

  const isChosen = (row: PickerRow): boolean => {
    if (row.kind === "none") return !value && !code?.chosen;
    if (row.kind === "code") return !value && code?.chosen === true;
    if (row.kind === "tool") return chosen?.id === row.tool.id;
    if (row.kind === "use") return typedValue !== null && typedValue.toLowerCase() === row.name.toLowerCase();
    if (row.kind === "own") return typedValue !== null && typedValue.toLowerCase() === row.entry.name.toLowerCase();
    return false;
  };

  const openChange = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    setQuery("");
    setExpanded(false);
    const first = pickerRows({ query: "", inBuild, expanded: false, allowNone, jobs, runtime, codeRow, own, extras: extraRows }).filter(isPickable);
    setActive(Math.max(0, first.findIndex(isChosen)));
  };

  const pick = (row: PickerRow | undefined) => {
    if (!row) return;
    if (row.kind === "showAll" || row.kind === "showMore") {
      setExpanded(true);
      return;
    }
    if (row.kind === "none") onChange(null);
    else if (row.kind === "code") code?.onChoose();
    else if (row.kind === "tool") onChange(row.tool.id);
    else if (row.kind === "use") onChange(row.name.trim().slice(0, TYPED_TOOL_MAX));
    else if (row.kind === "own") {
      if (onEntry) onEntry(row.entry);
      else onChange(row.entry.name);
    } else if (row.kind === "extra") extras?.find((extra) => extra.id === row.id)?.onChoose();
    else return;
    setOpen(false);
  };

  const move = (to: number) => {
    const next = (to + pickable.length) % Math.max(pickable.length, 1);
    setActive(next);
    const element = document.getElementById(`${uid}-row-${next}`);
    if (typeof element?.scrollIntoView === "function") element.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      move(current + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      move(current - 1);
    } else if (event.key === "Home" || event.key === "End") {
      // G18: the listbox pattern's first and last option (Left and Right still move the caret in the field).
      event.preventDefault();
      move(event.key === "Home" ? 0 : pickable.length - 1);
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      pick(pickable[current]);
    }
  };

  const quietStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    boxSizing: "border-box",
    maxWidth: "100%",
    minWidth: 0,
    height: phone ? 36 : 28,
    padding: "0 6px",
    margin: "0 -6px",
    background: "transparent",
    border: 0,
    borderRadius: 6,
    cursor: "pointer",
    textDecoration: "underline",
    textUnderlineOffset: 3,
    ...text(textStep.section, 500, t.text2),
    ...ring(trigger.state.focusVisible),
  };
  const fieldStyle: CSSProperties = { ...pickerFieldStyle(phone, trigger.state, !value), ...ring(trigger.state.focusVisible) };
  const smallStyle: CSSProperties = { ...smallButtonStyle(phone, trigger.state), ...ring(trigger.state.focusVisible) };
  const triggerStyle: CSSProperties = quiet ? quietStyle : asField ? fieldStyle : small ? smallStyle : {
    ...CONTROL,
    ...(trigger.state.hovered ? CONTROL_HOVER : null),
    display: "inline-flex",
    alignItems: "center",
    gap: space[2],
    boxSizing: "border-box",
    maxWidth: "100%",
    minWidth: 0,
    height: phone ? size.touch : size.control,
    padding: `0 ${space[3]}px`,
    borderRadius: r.control,
    cursor: "pointer",
    textAlign: "left",
    ...text(textStep.body, 400, value ? t.text : t.text2),
    ...ring(trigger.state.focusVisible),
  };

  const rowStyle = (row: PickerRow): CSSProperties => ({
    display: "flex",
    alignItems: "center",
    gap: 8,
    boxSizing: "border-box",
    minHeight: phone ? 44 : 36,
    padding: "0 10px",
    borderRadius: 6,
    border: "1px solid transparent",
    cursor: "pointer",
    overflowWrap: "anywhere",
    ...text(textStep.body, 400, row.kind === "showAll" || row.kind === "showMore" ? t.text2 : t.text),
    ...(pickable.indexOf(row) === current ? { background: hoverFill() } : null),
    ...(isChosen(row) ? SELECTED : null),
  });

  /* Prompt 24: on a phone the field pushes a full-screen searchable list inside the sheet; names as plain text, no marks. */
  if (phone) {
    const valueOf = (row: PickerRow, at: number): string => (row.kind === "tool" ? `tool:${row.tool.id}` : row.kind === "use" ? `use:${row.name}` : row.kind === "own" ? `own:${row.entry.name}` : row.kind === "extra" ? `extra:${row.id}` : `${row.kind}:${at}`);
    const groups: { head?: string; items: { value: string; label: string; line?: string; disabled?: boolean }[] }[] = [{ items: [] }];
    rows.forEach((row, at) => {
      if (row.kind === "heading" || at === firstExtra) groups.push({ head: row.kind === "heading" ? row.label : undefined, items: [] });
      if (row.kind === "heading") return;
      groups[groups.length - 1].items.push({ value: valueOf(row, at), label: rowName(row, noneLabel, code?.label), line: row.kind === "tool" ? JOB_COPY.line(row.tool, jobs) || undefined : undefined });
    });
    const chosenRow = rows.find((row) => isPickable(row) && isChosen(row));
    return (
      <>
        <button type="button" aria-label={typeof shown === "string" && shown ? `${shown}, ${label}` : label} aria-haspopup="dialog" {...trigger.handlers} onClick={() => openChange(true)} style={triggerStyle}>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{shown}</span>
          {asField ? <PickerChevron /> : null}
        </button>
        <PhonePickList
          open={open}
          onClose={() => setOpen(false)}
          title={label}
          findLabel="Find a tool"
          none="No tools match."
          query={query}
          onQuery={(next) => {
            setQuery(next);
            setExpanded(false);
          }}
          value={chosenRow ? valueOf(chosenRow, rows.indexOf(chosenRow)) : null}
          groups={groups.filter((group) => group.items.length > 0)}
          stay={(picked) => picked === "showAll" || picked === "showMore"}
          onPick={(picked) => pick(rows.find((row, at) => valueOf(row, at) === picked))}
        />
      </>
    );
  }

  return (
    <Popover.Root open={open} onOpenChange={openChange}>
      <Popover.Trigger asChild>
        <button type="button" aria-label={typeof shown === "string" && shown ? `${shown}, ${label}` : label} aria-haspopup="listbox" aria-describedby={`${uid}-value`} {...trigger.handlers} style={triggerStyle}>
          {value ? <ModelMark tool={chosen ? chosen.id : value} size={size.icon} /> : null}
          <span id={`${uid}-value`} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
            {shown}
          </span>
          {asField ? <PickerChevron /> : null}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          collisionPadding={16}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            field.current?.focus();
          }}
          /* Above a dialog's content (51): the picker opens inside the Add dialogs. */
          style={{ ...menuSurface(280), zIndex: FLOATING_Z, display: "flex", flexDirection: "column", gap: 4 }}
        >
          <input
            ref={field}
            type="text"
            role="combobox"
            aria-label="Find a tool"
            aria-expanded="true"
            aria-controls={`${uid}-list`}
            aria-activedescendant={pickable.length ? `${uid}-row-${current}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            placeholder="Find a tool"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setExpanded(false);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            style={{ ...wellField, width: "100%", boxSizing: "border-box", height: phone ? size.touch : size.control, padding: `0 ${space[3]}px`, fontSize: phone ? 16 : 13 }}
          />
          <div id={`${uid}-list`} role="listbox" aria-label={label} style={{ maxHeight: 320, overflowY: "auto", display: "flex", flexDirection: "column", gap: 2 }}>
            {rows.map((row, index) =>
              row.kind === "heading" ? (
                <div key={`h-${row.label}`} role="presentation" style={{ ...text(textStep.meta, 400, t.label), padding: index === 0 ? "4px 10px" : "8px 10px 4px" }}>
                  {row.label}
                </div>
              ) : (
                <Fragment key={`${row.kind}-${row.kind === "tool" ? row.tool.id : row.kind === "use" ? row.name : row.kind === "own" ? row.entry.name : row.kind === "extra" ? row.id : index}`}>
                {index === firstExtra && index > 0 ? <div role="separator" data-testid="picker-rule" style={{ borderTop: `1px solid ${t.hairline}`, margin: "4px 0" }} /> : null}
                <div
                  id={rowId(row)}
                  role="option"
                  aria-selected={isChosen(row)}
                  /* RT-02: the tool's name names the row; its jobs describe it. */
                  aria-labelledby={row.kind === "tool" && JOB_COPY.line(row.tool, jobs) ? `${rowId(row)}-name` : undefined}
                  aria-describedby={row.kind === "tool" && JOB_COPY.line(row.tool, jobs) ? `${rowId(row)}-jobs` : undefined}
                  onMouseMove={() => setActive(pickable.indexOf(row))}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(row)}
                  style={rowStyle(row)}
                >
                  {row.kind === "tool" ? <ModelMark tool={row.tool.id} size={size.icon} /> : null}
                  {row.kind === "own" ? <AppMark name={row.entry.name} small /> : null}
                  {row.kind === "extra" ? <ExtraMark mark={extras?.find((extra) => extra.id === row.id)?.mark ?? "plus"} /> : null}
                  {row.kind === "tool" && JOB_COPY.line(row.tool, jobs) ? (
                    <span style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0, padding: "4px 0" }}>
                      <span id={`${rowId(row)}-name`}>{rowName(row, noneLabel, code?.label)}</span>
                      <span id={`${rowId(row)}-jobs`} data-testid="picker-row-jobs" style={text(textStep.meta, 400, t.label)}>{JOB_COPY.line(row.tool, jobs)}</span>
                    </span>
                  ) : (
                    <span style={{ minWidth: 0 }}>{rowName(row, noneLabel, code?.label)}</span>
                  )}
                </div>
                </Fragment>
              ),
            )}
            {pickable.length === 0 ? <span style={VISUALLY_HIDDEN}>No tools match.</span> : null}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** RT-03: what sits in a picker's own row in the logo's place: the plus glyph, or a short mark in the data face. */
function ExtraMark({ mark }: { mark: PickerExtra["mark"] }) {
  return (
    <span aria-hidden="true" style={{ width: size.icon, display: "inline-flex", justifyContent: "center", flexShrink: 0, color: t.text2, fontFamily: DM_MONO, fontSize: textStep.meta }}>
      {mark === "plus" ? <Glyph name="plus" size={size.icon} /> : mark.text}
    </span>
  );
}

export default ToolPicker;
