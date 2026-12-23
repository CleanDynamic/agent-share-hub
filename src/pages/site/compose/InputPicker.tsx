/* TR-04: picking an input by hand. The one picker of a step's window and the composer: a search box, "Find a piece or branch", over every
   piece the step may take in, grouped by session, newest last (`inputRowGroups`). A piece with more than one version asks which, on the
   newest made before this step, so Enter again takes it. The focus stays in the field and the active row is named by
   `aria-activedescendant`, as in `ToolPicker`; a phone pushes the searchable list every picker there pushes. */

import * as Popover from "@radix-ui/react-popover";
import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

import { MenuButton } from "@/components/brand/MenuButton";
import { PhonePickList } from "@/components/phone/PhonePickList";
import { hoverFill } from "@/lib/theme/refinedControl";
import { r } from "@/lib/theme/radius";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";

import type { InputOption, InputVersion } from "./detailsModel";
import { INPUT_PICKER_COPY, inputRowGroups, versionRows, type InputRow } from "./inputPickerModel";
import { PickerFieldButton } from "./modalRecipes";
import { menuSurface, text, wellField } from "./refinedStyles";
import { FLOATING_Z } from "./ToolPicker";

export interface InputPickerProps {
  /** The trigger's words: "Add an input". */
  label: string;
  options: readonly InputOption[];
  phone: boolean;
  onPick: (option: InputOption, version?: InputVersion) => void;
  /** What the search box says it finds. Absent: "Find a piece or branch". */
  find?: string;
  /** "File from computer", first, where a file can be added. */
  file?: { label: string; onChoose: () => void };
}

const FILE = "__file__";
const BACK = "__back__";
type Choice = { key: string; name: string; line: string; number: string | null; row?: InputRow };

export function InputPicker({ label, options, phone, onPick, file, find = INPUT_PICKER_COPY.find }: InputPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState<InputOption | null>(null);
  const [active, setActive] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const uid = useId();

  const search = (next: string) => {
    setQuery(next);
    setActive(0);
  };
  const show = (option: InputOption | null) => {
    setAsking(option);
    search("");
  };
  const openChange = (next: boolean) => {
    setOpen(next);
    show(null);
  };

  const plain = (key: string, name: string): Choice => ({ key, name, line: "", number: null });
  const listed = (rows: readonly InputRow[]): Choice[] => rows.map((row) => ({ key: row.key, name: row.name, line: row.line, number: row.number, row }));
  const groups: { head?: string; choices: Choice[] }[] = asking
    ? [{ head: INPUT_PICKER_COPY.which(asking.name ?? asking.label), choices: listed(versionRows(asking)) }, { choices: [plain(BACK, INPUT_PICKER_COPY.back)] }]
    : [...(file && !query.trim() ? [{ choices: [plain(FILE, file.label)] }] : []), ...inputRowGroups(options, query).map((group) => ({ head: group.head, choices: listed(group.rows) }))];
  const choices = groups.flatMap((group) => group.choices);
  const current = Math.min(active, Math.max(choices.length - 1, 0));

  /** A row that opens another list rather than taking an input. */
  const stays = (choice: Choice | undefined): boolean => choice?.key === BACK || Boolean(!asking && choice?.row?.option.versions);
  const pick = (choice: Choice | undefined) => {
    if (!choice) return;
    if (choice.key === BACK) return show(null);
    if (!asking && choice.row?.option.versions) return show(choice.row.option);
    if (choice.key === FILE) file?.onChoose();
    else if (choice.row) onPick(choice.row.option, choice.row.version);
    openChange(false);
  };
  const move = (to: number) => {
    const next = (to + choices.length) % Math.max(choices.length, 1);
    setActive(next);
    document.getElementById(`${uid}-row-${next}`)?.scrollIntoView?.({ block: "nearest" });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const to = event.key === "ArrowDown" ? current + 1 : event.key === "ArrowUp" ? current - 1 : event.key === "Home" ? 0 : event.key === "End" ? choices.length - 1 : null;
    if (to !== null) {
      event.preventDefault();
      move(to);
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      pick(choices[current]);
    }
  };

  if (phone) {
    return (
      <>
        <PickerFieldButton aria-label={label} aria-haspopup="dialog" value={null} placeholder={label} phone open={open} onClick={() => openChange(true)} />
        <PhonePickList
          open={open}
          onClose={() => openChange(false)}
          title={label}
          findLabel={find}
          none={INPUT_PICKER_COPY.none}
          query={query}
          onQuery={search}
          value={null}
          groups={groups.map((group) => ({ head: group.head, items: group.choices.map((choice) => ({ value: choice.key, label: choice.name, line: [choice.number, choice.line].filter(Boolean).join(" · ") || undefined })) }))}
          stay={(key) => stays(choices.find((choice) => choice.key === key))}
          onPick={(key) => pick(choices.find((choice) => choice.key === key))}
        />
      </>
    );
  }

  const rowStyle = (at: number): CSSProperties => ({ display: "flex", alignItems: "center", gap: space[2], boxSizing: "border-box", minHeight: 36, padding: "4px 10px", borderRadius: r.control, cursor: "pointer", ...text(textStep.body, 400, t.text), ...(at === current ? { background: hoverFill() } : null) });
  return (
    <Popover.Root open={open} onOpenChange={openChange}>
      <Popover.Trigger asChild>
        <MenuButton aria-label={label} aria-haspopup="listbox" label={label} value="" open={open} style={{ maxWidth: "100%", height: size.control }} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={4}
          collisionPadding={16}
          data-testid="input-picker"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            field.current?.focus();
          }}
          style={{ ...menuSurface(320), zIndex: FLOATING_Z, display: "flex", flexDirection: "column", gap: 4 }}
        >
          <input
            ref={field}
            type="text"
            role="combobox"
            aria-label={find}
            aria-expanded="true"
            aria-controls={`${uid}-list`}
            aria-activedescendant={choices.length > 0 ? `${uid}-row-${current}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            placeholder={find}
            value={query}
            onChange={(event) => {
              setAsking(null);
              search(event.target.value);
            }}
            onKeyDown={onKeyDown}
            style={{ ...wellField, width: "100%", boxSizing: "border-box", height: size.control, padding: `0 ${space[3]}px`, fontSize: textStep.meta }}
          />
          <div id={`${uid}-list`} role="listbox" aria-label={label} style={{ maxHeight: 320, overflowY: "auto", display: "flex", flexDirection: "column", gap: 2 }}>
            {groups.map((group, at) => (
              <div key={group.head ?? `g${at}`} role="group" aria-label={group.head} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {group.head ? (
                  <div role="presentation" style={{ ...text(textStep.meta, 400, t.label), padding: at === 0 ? "4px 10px" : "8px 10px 4px", overflowWrap: "anywhere" }}>
                    {group.head}
                  </div>
                ) : null}
                {group.choices.map((choice) => {
                  const index = choices.indexOf(choice);
                  return (
                    <div key={choice.key} id={`${uid}-row-${index}`} role="option" aria-selected={index === current} data-input-key={choice.key} onMouseMove={() => setActive(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => pick(choice)} style={rowStyle(index)}>
                      <span style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0, flexGrow: 1 }}>
                        <span style={{ overflowWrap: "anywhere" }}>{choice.name}</span>
                        {choice.line ? <span style={text(textStep.meta, 400, t.label)}>{choice.line}</span> : null}
                      </span>
                      {choice.number ? <span style={{ fontFamily: DM_MONO, fontSize: textStep.meta, color: t.label, flexShrink: 0 }}>{choice.number}</span> : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {choices.length === 0 ? (
            <p role="status" style={{ ...text(textStep.meta, 400, t.label), margin: 0, padding: "4px 10px 8px" }}>
              {INPUT_PICKER_COPY.none}
            </p>
          ) : null}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export default InputPicker;
