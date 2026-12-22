/* TR-04 Part 1b: "Add an input". Every session of the build, newest last, with a search box: each earlier step and each piece it made
   by name and number, a file's versions on rows of their own, a session's branch, then the build's files and tools. On a phone it
   is the sheet's own searchable list (`PhonePickList`). What a step may take is `inputOptions`' rule; this only lists it. */

import * as Popover from "@radix-ui/react-popover";
import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { PhonePickList } from "@/components/phone/PhonePickList";
import { r } from "@/lib/theme/radius";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";

import { INPUT_PICKER_COPY, inputGroups, type InputOption } from "./detailsModel";
import { PickerFieldButton } from "./modalRecipes";
import { menuSurface, text, wellField } from "./refinedStyles";
import { FLOATING_Z } from "./ToolPicker";

export interface InputPickerProps {
  /** The trigger's name: "Add an input". */
  label: string;
  options: readonly InputOption[];
  onPick: (key: string) => void;
  phone: boolean;
  /** "File from computer", first in the list, where a file can be attached. */
  attach?: { label: string; onPick: () => void };
}

const ATTACH = "__attach__";
const WIDTH = 340;
/** The control sits beside the "Inputs · 2" heading, so it is as wide as its words and leaves the heading its line. */
const FIELD_WIDTH = 180;

export function InputPicker({ label, options, onPick, phone, attach }: InputPickerProps) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const groups = useMemo(() => {
    const found = inputGroups(options, query);
    return attach && !query.trim() ? [{ key: "attach", head: "", items: [{ value: ATTACH, name: attach.label, line: "", number: null }] }, ...found] : found;
  }, [options, query, attach]);
  const flat = groups.flatMap((group) => group.items);
  const at = Math.min(active, Math.max(flat.length - 1, 0));

  const show = (next: boolean) => {
    setOpen(next);
    setQuery("");
    setActive(0);
  };
  const pick = (value: string) => {
    show(false);
    if (value === ATTACH) attach?.onPick();
    else onPick(value);
  };
  const move = (to: number) => {
    setActive(to);
    window.requestAnimationFrame(() => document.getElementById(`${uid}-${to}`)?.scrollIntoView?.({ block: "nearest" }));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (flat.length > 0) move((at + (event.key === "ArrowDown" ? 1 : -1) + flat.length) % flat.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (flat[at]) pick(flat[at].value);
    }
  };

  if (phone) {
    return (
      <>
        <PickerFieldButton aria-label={label} aria-haspopup="dialog" value={null} placeholder={label} phone open={open} onClick={() => show(true)} />
        <PhonePickList open={open} onClose={() => show(false)} title={label} value={null} findLabel={INPUT_PICKER_COPY.find} none={INPUT_PICKER_COPY.none} query={query} onQuery={setQuery} groups={groups.map((group) => ({ head: group.head || undefined, items: group.items.map((item) => ({ value: item.value, label: item.name, line: [item.number, item.line].filter(Boolean).join(" · ") || undefined })) }))} onPick={pick} />
      </>
    );
  }
  let row = -1;
  return (
    <Popover.Root open={open} onOpenChange={show}>
      <Popover.Trigger asChild>
        <PickerFieldButton aria-label={label} aria-haspopup="listbox" value={null} placeholder={label} phone={false} open={open} style={{ width: FIELD_WIDTH, flexShrink: 0 }} />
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
          style={{ ...menuSurface(WIDTH), maxHeight: "var(--radix-popover-content-available-height)", zIndex: FLOATING_Z, display: "flex", flexDirection: "column", gap: space[1] }}
        >
          <input
            ref={field}
            type="text"
            role="combobox"
            aria-label={INPUT_PICKER_COPY.find}
            aria-expanded="true"
            aria-controls={`${uid}-list`}
            aria-activedescendant={flat.length > 0 ? `${uid}-${at}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            placeholder={INPUT_PICKER_COPY.find}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            style={{ ...wellField, width: "100%", boxSizing: "border-box", flexShrink: 0, height: size.control, padding: `0 ${space[3]}px`, fontSize: textStep.meta }}
          />
          <div id={`${uid}-list`} role="listbox" aria-label={label} style={{ maxHeight: 320, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: 2 }}>
            {groups.map((group) => (
              <div key={group.key} role="group" aria-label={group.head || label} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {group.head ? <span aria-hidden="true" style={{ ...text(textStep.meta, 500, t.label), padding: `${space[2]}px ${space[2]}px 2px` }}>{group.head}</span> : null}
                {group.items.map((item) => {
                  const index = ++row;
                  return (
                    <div
                      key={item.value}
                      id={`${uid}-${index}`}
                      role="option"
                      aria-selected={index === at}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => pick(item.value)}
                      style={{ display: "flex", alignItems: "baseline", gap: space[2], padding: `6px ${space[2]}px`, borderRadius: r.control, cursor: "pointer", background: index === at ? t.control : "transparent" }}
                    >
                      <span style={{ display: "flex", flexDirection: "column", flexGrow: 1, minWidth: 0 }}>
                        <span style={{ ...text(textStep.meta, 400, t.text), overflowWrap: "anywhere" }}>{item.name}</span>
                        {item.line ? <span style={text(textStep.meta, 400, t.label)}>{item.line}</span> : null}
                      </span>
                      {item.number ? <span style={{ fontFamily: DM_MONO, fontSize: textStep.meta, color: t.label, flexShrink: 0 }}>{item.number}</span> : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {flat.length === 0 ? <span role="status" style={{ ...text(textStep.meta, 400, t.label), padding: space[2] }}>{INPUT_PICKER_COPY.none}</span> : null}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export default InputPicker;
