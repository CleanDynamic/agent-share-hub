/* MC-09: the four switches as one list, drawn the same on Connect, on the consent screen and on Drafts, Manage.

   One row: the switch's name (15/600), the line that says what it means when there is one (13, label), and the
   toggle at the right, on the control fill at the card radius. MC-07 drew the row inside ManagePanel; it lives here so
   the three screens share it.

   Two modes. `set`: each toggle is a real switch (role="switch"), disabled while the choice cannot be stored.
   `show`: the toggles are information only (Connect, where there is no tool yet to set them on): the knob is drawn
   and a screen reader hears the switch's state as text. */

import { type CSSProperties } from "react";

import { VisuallyHidden } from "@/components/brand/VisuallyHidden";
import { SWITCHES, type Permissions, type Scope } from "@/lib/build/hub";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";

const row: CSSProperties = { listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 52, padding: "8px 16px", boxSizing: "border-box", borderRadius: r.card, background: t.control };

function Knob({ on }: { on: boolean }) {
  return <span aria-hidden="true" style={{ position: "absolute", top: 3, left: on ? 23 : 3, width: 16, height: 16, borderRadius: r.full, background: on ? t.onAction : t.text2 }} />;
}

const track = (on: boolean): CSSProperties => ({ position: "relative", flexShrink: 0, width: 44, height: 24, padding: 0, boxSizing: "border-box", borderRadius: r.full, border: `1px solid ${on ? t.action : t.line}`, background: on ? t.action : t.recess });

function Words({ label, line }: { label: string; line?: string }) {
  return (
    <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
      <span style={{ fontSize: 15, fontWeight: 600, lineHeight: "20px", color: t.text }}>{label}</span>
      {line ? <span style={{ fontSize: 13, lineHeight: "18px", color: t.label }}>{line}</span> : null}
    </span>
  );
}

/** One switch the builder can turn. */
export function SwitchRow({ label, line, on, disabled, onChange }: { label: string; line?: string; on: boolean; disabled: boolean; onChange: (on: boolean) => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <li style={row}>
      <Words label={label} line={line} />
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!on)}
        {...handlers}
        style={{ ...track(on), cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.7 : 1, ...ring(state.focusVisible) }}
      >
        <Knob on={on} />
      </button>
    </li>
  );
}

/** One switch shown as it stands, not turnable here. */
function ShownRow({ label, line, on }: { label: string; line?: string; on: boolean }) {
  return (
    <li style={row} data-testid="permission-shown">
      <Words label={label} line={line} />
      <span style={track(on)}>
        <Knob on={on} />
      </span>
      <VisuallyHidden>{on ? "On" : "Off"}</VisuallyHidden>
    </li>
  );
}

export function PermissionSwitches({
  permissions,
  lines,
  mode,
  disabled = false,
  onChange,
  label,
}: {
  permissions: Permissions;
  /** What each switch means, drawn under its name. */
  lines?: Partial<Record<Scope, string>>;
  mode: "set" | "show";
  disabled?: boolean;
  onChange?: (key: Scope, on: boolean) => void;
  /** The list's accessible name. */
  label?: string;
}) {
  return (
    <ul aria-label={label} data-testid="permission-switches" style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4, alignSelf: "stretch" }}>
      {SWITCHES.map((s) =>
        mode === "set" ? (
          <SwitchRow key={s.key} label={s.label} line={lines?.[s.key]} on={permissions[s.key]} disabled={disabled} onChange={(on) => onChange?.(s.key, on)} />
        ) : (
          <ShownRow key={s.key} label={s.label} line={lines?.[s.key]} on={permissions[s.key]} />
        ),
      )}
    </ul>
  );
}
