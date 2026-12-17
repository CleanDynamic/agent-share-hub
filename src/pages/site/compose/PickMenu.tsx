/* CA-03 P2 — picking one from a short list (a model's role, a code language): the Components table's one drawing.

   `MenuButton` opens a Radix menu on `menuSurface`, its items `menuItem` with a `check` glyph by the chosen one. The
   trigger shows the chosen value alone ("plans", "Python"), or a quiet placeholder when there is none; the field
   label above says what it is, and the accessible name (`label`) carries the rest. Never a native select. */

import * as Menu from "@radix-ui/react-dropdown-menu";
import { useState, type CSSProperties } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { MenuButton } from "@/components/brand/MenuButton";

import { FLOATING_Z } from "./ToolPicker";
import { menuItem, menuSurface } from "./refinedStyles";
import { MenuContent } from "./ComposeMenu";
import { PickerFieldButton } from "./modalRecipes";
import { PhonePickList } from "@/components/phone/PhonePickList";
import { size } from "@/lib/theme/space";

export interface PickOption<V extends string> {
  value: V;
  /** What the menu and the trigger show; the value when absent. */
  label?: string;
}

export interface PickMenuProps<V extends string> {
  /** The trigger's accessible name: "Role of model 2", "Language". */
  label: string;
  options: readonly PickOption<V>[];
  value: V | null;
  onChange: (value: V) => void;
  phone: boolean;
  /** Shown in the trigger while nothing is chosen. */
  placeholder?: string;
  id?: string;
  style?: CSSProperties;
  /** CA-15b: drawn as the modals' picker field (full width, the well, a chevron at the right). */
  field?: boolean;
}

export function PickMenu<V extends string>({ label, options, value, onChange, phone, placeholder = "", id, style, field = false }: PickMenuProps<V>) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((option) => option.value === value);
  const shown = chosen ? (chosen.label ?? chosen.value) : "";
  /* Prompt 24: on a phone the field is a 44 tall box with a chevron that pushes a searchable list inside the sheet. */
  if (phone) {
    return (
      <>
        <PickerFieldButton id={id} aria-label={label} aria-haspopup="dialog" value={shown || null} placeholder={placeholder} phone open={open} style={style} onClick={() => setOpen(true)} />
        <PhonePickList open={open} onClose={() => setOpen(false)} title={label} value={value} groups={[{ items: options.map((option) => ({ value: option.value, label: option.label ?? option.value })) }]} onPick={(next) => onChange(next as V)} />
      </>
    );
  }
  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <Menu.Trigger asChild>
        {field ? (
          <PickerFieldButton id={id} aria-label={label} value={shown || null} placeholder={placeholder} phone={phone} open={open} style={style} />
        ) : (
          <MenuButton
            id={id}
            aria-label={label}
            label={shown ? "" : placeholder}
            value={shown}
            open={open}
            style={{ maxWidth: "100%", height: phone ? size.touch : size.control, ...style }}
          />
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <MenuContent
          align="start"
          sideOffset={4}
         
          style={{ ...menuSurface(), zIndex: FLOATING_Z, maxHeight: "min(360px, var(--radix-dropdown-menu-content-available-height))", overflowY: "auto" }}
        >
          <Menu.RadioGroup value={value ?? ""} onValueChange={(next) => onChange(next as V)}>
            {options.map((option) => (
              <Menu.RadioItem key={option.value} value={option.value} style={{ ...menuItem(true, phone), gap: 6 }}>
                <span style={{ width: 14, display: "inline-flex" }}>
                  <Menu.ItemIndicator>
                    <Glyph name="check" size={size.icon} />
                  </Menu.ItemIndicator>
                </span>
                {option.label ?? option.value}
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
  );
}

export default PickMenu;
