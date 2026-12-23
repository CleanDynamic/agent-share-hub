/* CA-02 P4, RT-07: the model picker, which follows the step's route.

   It reads `modelsOnRoute` (the route's links, or the one tool a caller passes) and draws one of four things:

   - pick-tool: the button, disabled, reading `model`, named "Select a tool first".
   - options: a popover drawn as `ToolPicker`'s: a field, "Search models", that takes focus, then the rows as a listbox. One group
     per link that offers models ("Claude Code runs", "Through Higgsfield"), or the labs where the harness is not one the registry
     knows ("Built on" lists every model by kind: "Image models"). Each row is the model's mark at 16, its name, and at the right what it did on this step ("main", "subagents") or, for a
     retired model, which is muted and last in its group, "Retired 24 Sep 2026".
   - hidden: no picker; the tool's note in quiet text ("Manus picks its own model").
   - none: nothing.

   Pure but for its own open state. The button keeps the accessible name the composer's model menu always had:
   "model", or "model {name}" once one is chosen ("model 2 Sonnet 5.5" for an agent's second row).

   CA-03 P2: the button shows the chosen model alone ("Fable 5.1"), or a quiet "Select a model" when there is none;
   the field label above it says what it is. Typed here has no field label, so it passes its own word ("model").

   RT-03: the last row, after a rule, is "Another model", whatever the tool allows: a build records what happened. It opens "Which
   model?" (`AnotherModelDialog`): a name alone saves as a typed model always did; with its kind, what it was built on, what it ran
   in or a link, a caller that passes `onEntry` keeps the whole custom entry. The button reads a custom entry by its name (`labelOf`). */

import * as Popover from "@radix-ui/react-popover";
import { createContext, useContext, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

import { isCustomEntry, labelOf, type CustomEntry } from "@/lib/build/customEntry";

import { Glyph } from "@/components/brand/Glyph";
import { MenuButton } from "@/components/brand/MenuButton";
import { ModelMark } from "@/components/brand/ModelMark";
import { VISUALLY_HIDDEN } from "@/components/brand/VisuallyHidden";
import type { AgentModel } from "@/lib/build/graph";
import { isSuggestedModel, modelLabel, type ModelVersion } from "@/lib/models/registry";
import { SELECTED, hoverFill } from "@/lib/theme/refinedControl";
import { linksFor, modelsByKind, modelsOnRoute, type ModelLink, type OfferedGroup, type RouteModels } from "@/lib/tools/routeModels";
import { t } from "@/lib/theme/tokens";

import { FLOATING_Z } from "./ToolPicker";
import { menuSurface, text, wellField } from "./refinedStyles";
import { PickerFieldButton } from "./modalRecipes";
import { AnotherModelDialog } from "./AnotherModelDialog";
import { PhonePickList } from "@/components/phone/PhonePickList";
import { size, space } from "@/lib/theme/space";

import { r } from "@/lib/theme/radius";
import { textStep } from "@/lib/theme/type";

import { ROUTE } from "./tileRecipes";

/** The longest model name a maker can type. */
export const MODEL_TYPED_MAX = 40;

/** How long the "Model cleared" line stays. */
export const MODEL_CLEARED_MS = 6000;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The registry's date in words: "24 Sep 2026", or "Sep 2026" where the source gives no day. (`placeDate` reads the build's graph, which a picker does not.) */
function dayWords(date: string | undefined): string {
  const [year, month, day] = typeof date === "string" ? date.split("-").map(Number) : [];
  return [day, MONTHS[month - 1], year].filter(Boolean).join(" ");
}

export const MODEL_PICKER_COPY = {
  model: "model",
  /** F41: the composer's control reads "Model" until a model is chosen; then the model's name. */
  label: "Model",
  /** CA-03: the button while no model is chosen. */
  choose: "Select a model",
  pickToolFirst: "Select a tool first",
  /** F6: shown beside the disabled button, so the reason is not only in its accessible name. */
  pickToolReason: "Select a tool first, then pick its model",
  noModel: "No model",
  /** RT-03: the typed row, which opens "Which model?". */
  other: "Another model",
  search: "Search models",
  noMatch: "No models match.",
  /** RT-07: a group's heading: the harness's own models, or the ones reached through a tool on the route. */
  heads: { runs: (harness: string) => `${harness} runs`, through: (tool: string) => `Through ${tool}`, lab: (lab: string) => lab, modality: (kind: string) => `${kind[0].toUpperCase()}${kind.slice(1)} models` } satisfies Record<OfferedGroup["kind"], (name: string) => string>,
  /** RT-07: what a model did on this step, at the right of its row. */
  role: (role: string) => (role === "subagent" ? "subagents" : role.toLowerCase()),
  retired: (date: string | undefined) => ["Retired", dayWords(date)].filter(Boolean).join(" "),
  /** The tool changed and does not offer the model that was chosen. */
  cleared: (tool: string, model: string) => `${model} not on ${tool}. Cleared.`,
} as const;

/** RT-07: the route of the step a window edits, for the model fields inside its forms (an agent's, code's). */
export const ModelRoute = createContext<readonly ModelLink[] | undefined>(undefined);

export interface ModelPickerProps {
  /** The tool the model is picked for: an id, a typed name, or null. On a step with a route, its harness as the window holds it. */
  tool: string | null;
  /** RT-07: the step's route (`routeOf`). Absent: `ModelRoute`'s, where a tool is given. */
  route?: readonly ModelLink[];
  /** RT-07: the step's models and what each did there, for the words at the right of the rows. */
  roles?: readonly AgentModel[];
  /** The model as saved: a name, a tier, as typed, or (RT-03) a custom entry, shown by its name. */
  value: string | CustomEntry | null;
  onChange: (value: string | null) => void;
  phone: boolean;
  /** Offer "No model" first. On by default; an agent's model is required. */
  allowNone?: boolean;
  /** Words before "model" in the accessible name, as "Model 2" for an agent's second row. Absent: "model". */
  name?: string;
  /** Opens the menu now: the Details note's "Change the model" (CA-02 P8). */
  openSignal?: number;
  /** With no tool, offer every current text model and a typed one instead of asking for a tool (Details, where the tool cannot be picked). */
  anyWithoutTool?: boolean;
  /** RT-11: offer every kind of model, by kind, and those the tool it ran in runs first ("Built on"). */
  everyKind?: { ranIn: string | null };
  /** CA-03: what the button shows while no model is chosen, where no field label names it. Default "Select a model". */
  placeholder?: string;
  /** CA-03: the button fills its column, its chevron at the end, so a list of rows lines up. */
  block?: boolean;
  /** CA-15b: drawn as the modals' picker field: full width, the well, the model or the placeholder, a chevron at the right. */
  field?: boolean;
  /** RT-03: a model the registry doesn't list, with more than its name: kept whole. Absent: "Another model" asks for a name only. */
  onEntry?: (entry: CustomEntry) => void;
}

/** RT-03: the phone list's value for "Another model". */
const ANOTHER = "\u0000another";

const quiet: CSSProperties = text(textStep.meta, 400, t.text2);

/** One thing to choose. */
interface ModelRow {
  key: string;
  /** What is saved; "" for "No model", `ANOTHER` for the typed row. */
  value: string;
  label: string;
  version: ModelVersion | null;
  /** At the right: its role, or the day it was retired. */
  note?: string;
  retired?: boolean;
}

interface RowGroup {
  key: string;
  head?: string;
  rows: ModelRow[];
}

export function ModelPicker({ tool, route: given, roles, value: stored, onChange, phone, allowNone = true, name, openSignal, anyWithoutTool = false, everyKind, placeholder = MODEL_PICKER_COPY.choose, block = false, field = false, onEntry }: ModelPickerProps) {
  const around = useContext(ModelRoute);
  const menu: RouteModels = everyKind ? { state: "options", groups: modelsByKind(everyKind.ranIn) } : modelsOnRoute(linksFor(tool, given ?? (tool ? around : undefined)), anyWithoutTool);
  /* RT-03: a custom entry shows by its name, and "Another model" opens on it. */
  const value = labelOf(stored);
  const entryNow = isCustomEntry(stored) ? stored : null;
  const [open, setOpen] = useState(false);
  const [another, setAnother] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const search = useRef<HTMLInputElement>(null);
  const uid = useId();
  const seen = useRef(openSignal);
  const opens = menu.state === "options";

  /** What a model did on this step: every role it has, once each. */
  const roleOf = (name: string): string | undefined =>
    [...new Set((roles ?? []).filter((row) => modelLabel(row.model).toLowerCase() === name.toLowerCase()).map((row) => MODEL_PICKER_COPY.role(row.role)))].join(", ") || undefined;
  const offered: RowGroup[] =
    menu.state === "options"
      ? menu.groups.map((group) => ({
          key: `${group.kind}:${group.name}`,
          head: MODEL_PICKER_COPY.heads[group.kind](group.name),
          rows: group.models.map(({ value: saved, version }) => {
            const retired = version !== null && !isSuggestedModel(version);
            return { key: `${group.kind}:${group.name}:${saved}`, value: saved, label: saved, version, retired, note: [roleOf(saved), retired ? MODEL_PICKER_COPY.retired(version.retired) : undefined].filter(Boolean).join(" · ") || undefined };
          }),
        }))
      : [];

  /* "Change the model" opens the menu once each time it is asked. */
  useEffect(() => {
    if (openSignal === undefined || openSignal === seen.current) return;
    seen.current = openSignal;
    if (opens) setOpen(true);
  }, [openSignal, opens]);

  const word = name ?? MODEL_PICKER_COPY.model;
  /* S14: the shared MenuButton draws 28 high, padded 0 8 0 12; in the editor a select is 32, 0 space[3], gap space[2]. */
  const buttonStyle: CSSProperties = { maxWidth: "100%", height: phone ? size.touch : size.control, padding: `0 ${space[3]}px`, gap: space[2], ...(block ? { width: "100%", justifyContent: "space-between" } : null) };

  if (menu.state === "none") return null;
  if (menu.state === "hidden") return <span style={quiet}>{menu.note}</span>;
  if (menu.state === "pick-tool") {
    const why = <span data-testid="model-reason" style={quiet}>{MODEL_PICKER_COPY.pickToolReason}</span>;
    const off = field ? (
      <PickerFieldButton value={null} placeholder={placeholder} phone={phone} disabled aria-label={MODEL_PICKER_COPY.pickToolFirst} style={{ cursor: "default", filter: t.dimFilter }} />
    ) : (
      <MenuButton label={placeholder} value="" disabled aria-label={MODEL_PICKER_COPY.pickToolFirst} style={{ ...buttonStyle, cursor: "default", filter: t.dimFilter }} />
    );
    return (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0, ...(block || field ? { display: "flex", flexWrap: "wrap" } : null) }}>
        {off}
        {why}
      </span>
    );
  }

  const anotherWindow = another ? <AnotherModelDialog max={MODEL_TYPED_MAX} start={entryNow?.name} startEntry={onEntry ? (entryNow ?? undefined) : undefined} onName={(typed) => onChange(typed)} onEntry={onEntry} onClose={() => setAnother(false)} /> : null;
  const pick = (picked: string) => (picked === ANOTHER ? setAnother(true) : onChange(picked || null));

  /* Prompt 24: on a phone a 44 tall field with a chevron pushes the models as a searchable list inside the sheet. */
  if (phone) {
    return (
      <>
        <PickerFieldButton aria-label={value ? `${word} ${value}` : word} aria-haspopup="dialog" value={value} placeholder={placeholder} phone open={open} onClick={() => setOpen(true)} style={field || block ? undefined : { width: "auto", maxWidth: "100%" }} />
        <PhonePickList
          open={open}
          onClose={() => setOpen(false)}
          title={MODEL_PICKER_COPY.label}
          value={value ?? (allowNone ? "" : null)}
          groups={[
            ...(allowNone ? [{ items: [{ value: "", label: MODEL_PICKER_COPY.noModel }] }] : []),
            ...offered.map((group) => ({ head: group.head, items: group.rows.map((row) => ({ value: row.value, label: row.label, line: row.note, quiet: row.retired })) })),
            { items: [{ value: ANOTHER, label: MODEL_PICKER_COPY.other }] },
          ]}
          onPick={pick}
        />
        {anotherWindow}
      </>
    );
  }

  const groupsFor = (words: string): RowGroup[] => {
    const wanted = words.trim().toLowerCase();
    const found = offered.map((group) => ({ ...group, rows: group.rows.filter((row) => !wanted || [row.label, ...(row.version?.aliases ?? [])].some((name) => name.toLowerCase().includes(wanted))) })).filter((group) => group.rows.length > 0);
    return [
      ...(allowNone && !wanted ? [{ key: "none", rows: [{ key: "none", value: "", label: MODEL_PICKER_COPY.noModel, version: null }] }] : []),
      ...found,
      { key: "another", rows: [{ key: "another", value: ANOTHER, label: MODEL_PICKER_COPY.other, version: null }] },
    ];
  };
  const groups = groupsFor(query);
  const rows = groups.flatMap((group) => group.rows);
  const current = Math.min(active, rows.length - 1);
  /** The chosen row: a model two links offer is chosen in the first. */
  const chosen = rows.find((row) => row.value === (value ?? "") && (value !== null || allowNone));

  const openChange = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    setQuery("");
    setActive(Math.max(0, groupsFor("").flatMap((group) => group.rows).findIndex((row) => row.value === (value ?? ""))));
  };
  const show = (at: number) => {
    const element = document.getElementById(`${uid}-row-${at}`);
    if (typeof element?.scrollIntoView === "function") element.scrollIntoView({ block: "nearest" });
  };
  const move = (to: number) => {
    const next = (to + rows.length) % rows.length;
    setActive(next);
    show(next);
  };
  const choose = (row: ModelRow | undefined) => {
    if (!row) return;
    setOpen(false);
    pick(row.value);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const to = { ArrowDown: current + 1, ArrowUp: current - 1, Home: 0, End: rows.length - 1 }[event.key];
    if (to !== undefined) {
      event.preventDefault();
      move(to);
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      choose(rows[current]);
    }
  };

  const rowStyle = (row: ModelRow): CSSProperties => ({
    display: "flex",
    alignItems: "center",
    gap: space[2],
    boxSizing: "border-box",
    minHeight: size.control,
    padding: `0 ${space[2]}px`,
    borderRadius: r.control,
    border: "1px solid transparent",
    cursor: "pointer",
    overflowWrap: "anywhere",
    ...text(textStep.body, 400, row.retired ? t.label : t.text),
    ...(rows.indexOf(row) === current ? { background: hoverFill() } : null),
    ...(row === chosen ? SELECTED : null),
  });

  /** The groups in the scroller, then the last row, which stays in sight under them. */
  const drawn = (part: "list" | "end") =>
    (part === "list" ? groups.slice(0, -1) : groups.slice(-1)).map((group) => (
      <div key={group.key} role="group" aria-label={group.head} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {group.head ? (
          <div role="presentation" data-testid="model-group" style={{ ...text(textStep.meta, 500, t.label), lineHeight: "16px", padding: `${space[2]}px ${space[2]}px ${space[1]}px` }}>
            {group.head}
          </div>
        ) : null}
        {group.key === "another" ? <div role="separator" style={{ borderTop: `1px solid ${t.hairline}`, margin: `${space[1]}px 0` }} /> : null}
        {group.rows.map((row) => {
          const at = rows.indexOf(row);
          return (
            <div
              key={row.key}
              id={`${uid}-row-${at}`}
              role="option"
              aria-selected={row === chosen}
              aria-labelledby={`${uid}-name-${at}`}
              aria-describedby={row.note ? `${uid}-note-${at}` : undefined}
              data-retired={row.retired || undefined}
              onMouseMove={() => setActive(at)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(row)}
              style={rowStyle(row)}
            >
              <span aria-hidden="true" style={{ width: size.icon, display: "inline-flex", justifyContent: "center", flexShrink: 0, ...(row.version ? null : { color: t.text2 }) }}>
                {row.version ? <ModelMark model={row.version.id} size={size.icon} /> : row.value === ANOTHER ? <Glyph name="plus" size={size.icon} /> : null}
              </span>
              <span id={`${uid}-name-${at}`} style={{ flex: "1 1 auto", minWidth: 0 }}>{row.label}</span>
              {row.note ? (
                <span id={`${uid}-note-${at}`} data-testid="model-note" style={{ ...text(textStep.meta, 400, t.label), flexShrink: 0 }}>{row.note}</span>
              ) : null}
            </div>
          );
        })}
      </div>
    ));

  return (
    <>
      <Popover.Root open={open} onOpenChange={openChange}>
        <Popover.Trigger asChild>
          {field ? (
            <PickerFieldButton aria-label={value ? `${word} ${value}` : word} aria-haspopup="listbox" value={value} placeholder={placeholder} phone={phone} open={open} />
          ) : (
            <MenuButton aria-label={value ? `${word} ${value}` : word} aria-haspopup="listbox" label={value ? "" : placeholder} value={value ?? ""} open={open} style={buttonStyle} />
          )}
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            collisionPadding={16}
            data-testid="model-list"
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              search.current?.focus();
              show(current);
            }}
            style={{ ...menuSurface(ROUTE.modelList), maxHeight: "var(--radix-popover-content-available-height)", zIndex: FLOATING_Z, display: "flex", flexDirection: "column", gap: space[1] }}
          >
            <input
              ref={search}
              type="text"
              role="combobox"
              aria-label={MODEL_PICKER_COPY.search}
              aria-expanded="true"
              aria-controls={`${uid}-list`}
              aria-activedescendant={`${uid}-row-${current}`}
              aria-autocomplete="list"
              autoComplete="off"
              placeholder={MODEL_PICKER_COPY.search}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              style={{ ...wellField, width: "100%", boxSizing: "border-box", flexShrink: 0, height: size.control, padding: `0 ${space[3]}px`, fontSize: textStep.meta }}
            />
            <div id={`${uid}-list`} role="listbox" aria-label={MODEL_PICKER_COPY.label} style={{ minHeight: 0, display: "flex", flexDirection: "column" }}>
              <div role="presentation" style={{ maxHeight: 320, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: 2 }}>{drawn("list")}</div>
              {drawn("end")}
            </div>
            {query.trim() && rows.length === 1 ? <span role="status" style={VISUALLY_HIDDEN}>{MODEL_PICKER_COPY.noMatch}</span> : null}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {anotherWindow}
    </>
  );
}

export default ModelPicker;
