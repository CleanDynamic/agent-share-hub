/* CA-02 P4 — the model menu, which follows the tool.

   It reads `modelMenu(tool)` and draws one of five things:

   - pick-tool: the menu button, disabled, reading `model`, named "Select a tool first".
   - options: a Radix menu. Each group is a menu label (the lab's name, 11.5/500, `--label`) over its models; when the
     tool takes a typed model, a last item "Other model…" turns the menu into a 40-character field with Save and
     Cancel. A typed model is saved as typed.
   - tiers: the tool's tiers as items; the tier's name is what is saved ("v0 Max").
   - hidden: no menu; the tool's note in quiet text ("Manus picks its own model").
   - none: nothing.

   Pure but for its own open state. The button keeps the accessible name the composer's model menu always had:
   "model", or "model {name}" once one is chosen ("model 2 Sonnet 5.5" for an agent's second row).

   CA-03 P2: the button shows the chosen model alone ("Fable 5.1"), or a quiet "Select a model" when there is none;
   the field label above it says what it is. Typed here has no field label, so it passes its own word ("model").

   RT-03: the typed row is "Another model". It opens "Which model?" (`AnotherModelDialog`): a name alone saves as a typed model
   always did; with its kind, what it was built on, what it ran in or a link, a caller that passes `onEntry` keeps the whole
   custom entry. The button reads a custom entry by its name (`labelOf`). */

import * as Menu from "@radix-ui/react-dropdown-menu";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { isCustomEntry, labelOf, type CustomEntry } from "@/lib/build/customEntry";

import { Glyph } from "@/components/brand/Glyph";
import { MenuButton } from "@/components/brand/MenuButton";
import { harnessTool, modelMenu } from "@/lib/tools/modelRules";
import { t } from "@/lib/theme/tokens";

import { FLOATING_Z } from "./ToolPicker";
import { menuItem, menuSurface, text } from "./refinedStyles";
import { menuSeparatorStyle } from "@/lib/theme/controls";
import { MenuContent } from "./ComposeMenu";
import { PickerFieldButton } from "./modalRecipes";
import { AnotherModelDialog } from "./AnotherModelDialog";
import { PhonePickList } from "@/components/phone/PhonePickList";
import { size, space } from "@/lib/theme/space";

import { textStep } from "@/lib/theme/type";
/** The longest model name a maker can type. */
export const MODEL_TYPED_MAX = 40;

/** How long the "Model cleared" line stays. */
export const MODEL_CLEARED_MS = 6000;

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
  otherField: "Another model",
  save: "Save",
  cancel: "Cancel",
  /** The tool changed and does not offer the model that was chosen. */
  cleared: (tool: string, model: string) => `${model} not on ${tool}. Cleared.`,
} as const;

export interface ModelPickerProps {
  /** The tool the model is picked for: an id, a typed name, or null. */
  tool: string | null;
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

const labelStyle: CSSProperties = { ...text(textStep.meta, 500, t.label), padding: "8px 12px 4px" };

const quiet: CSSProperties = text(textStep.meta, 400, t.text2);

export function ModelPicker({ tool, value: stored, onChange, phone, allowNone = true, name, openSignal, anyWithoutTool = false, placeholder = MODEL_PICKER_COPY.choose, block = false, field = false, onEntry }: ModelPickerProps) {
  const menu = modelMenu(anyWithoutTool ? harnessTool(tool) : tool);
  /* RT-03: a custom entry shows by its name, and "Another model" opens on it. */
  const value = labelOf(stored);
  const entryNow = isCustomEntry(stored) ? stored : null;
  const [open, setOpen] = useState(false);
  const [another, setAnother] = useState(false);
  const seen = useRef(openSignal);
  const opens = menu.state === "options" || menu.state === "tiers";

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

  const openChange = (next: boolean) => setOpen(next);

  const anotherWindow = another ? <AnotherModelDialog max={MODEL_TYPED_MAX} start={entryNow?.name} startEntry={onEntry ? (entryNow ?? undefined) : undefined} onName={(typed) => onChange(typed)} onEntry={onEntry} onClose={() => setAnother(false)} /> : null;
  const offersAnother = menu.state === "options" && menu.other;

  /* Prompt 24: on a phone a 44 tall field with a chevron pushes the models as a searchable list inside the sheet. */
  if (phone) {
    const groups =
      menu.state === "tiers"
        ? [{ items: menu.tiers.map((tier) => ({ value: tier, label: tier })) }]
        : menu.groups.map((group) => ({ head: group.lab, items: group.models.map((version) => ({ value: version.name, label: version.name })) }));
    return (
      <>
        <PickerFieldButton aria-label={value ? `${word} ${value}` : word} aria-haspopup="dialog" value={value} placeholder={placeholder} phone open={open} onClick={() => setOpen(true)} style={field || block ? undefined : { width: "auto", maxWidth: "100%" }} />
        <PhonePickList
          open={open}
          onClose={() => setOpen(false)}
          title={MODEL_PICKER_COPY.label}
          value={value ?? (allowNone ? "" : null)}
          groups={[...(allowNone ? [{ items: [{ value: "", label: MODEL_PICKER_COPY.noModel }] }] : []), ...groups, ...(offersAnother ? [{ items: [{ value: ANOTHER, label: MODEL_PICKER_COPY.other }] }] : [])]}
          onPick={(next) => (next === ANOTHER ? setAnother(true) : onChange(next || null))}
        />
        {anotherWindow}
      </>
    );
  }

  const item = (key: string, saved: string, label: string = saved) => (
    <Menu.RadioItem key={key} value={saved} style={{ ...menuItem(true, phone), gap: 6 }}>
      <span style={{ width: 14, display: "inline-flex" }}>
        <Menu.ItemIndicator>
          <Glyph name="check" size={size.icon} />
        </Menu.ItemIndicator>
      </span>
      {label}
    </Menu.RadioItem>
  );

  return (
    <>
    <Menu.Root open={open} onOpenChange={openChange}>
      <Menu.Trigger asChild>
        {field ? (
          <PickerFieldButton aria-label={value ? `${word} ${value}` : word} value={value} placeholder={placeholder} phone={phone} open={open} />
        ) : (
          <MenuButton aria-label={value ? `${word} ${value}` : word} label={value ? "" : placeholder} value={value ?? ""} open={open} style={buttonStyle} />
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <MenuContent
          align="start"
          sideOffset={4}
         
          style={{ ...menuSurface(), zIndex: FLOATING_Z, maxHeight: "min(360px, var(--radix-dropdown-menu-content-available-height))", overflowY: "auto" }}
        >
            <>
              <Menu.RadioGroup value={value ?? ""} onValueChange={(next) => onChange(next || null)}>
                {allowNone ? item("none", "", MODEL_PICKER_COPY.noModel) : null}
                {menu.state === "tiers"
                  ? menu.tiers.map((tier) => item(tier, tier))
                  : menu.groups.map((group) => (
                      <Menu.Group key={group.lab}>
                        <Menu.Label style={labelStyle}>{group.lab}</Menu.Label>
                        {group.models.map((version) => item(version.id, version.name))}
                      </Menu.Group>
                    ))}
              </Menu.RadioGroup>
              {offersAnother ? (
                <>
                  <Menu.Separator style={{ ...menuSeparatorStyle, height: 1, margin: "4px 0" }} />
                  <Menu.Item onSelect={() => setAnother(true)} style={{ ...menuItem(true, phone), gap: 6 }}>
                    <span style={{ width: 14, display: "inline-flex" }}>
                      <Glyph name="plus" size={size.icon} />
                    </span>
                    {MODEL_PICKER_COPY.other}
                  </Menu.Item>
                </>
              ) : null}
            </>
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
    {anotherWindow}
    </>
  );
}

export default ModelPicker;
