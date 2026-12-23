/* AG-06 Part 3: a connection's four parts as separate rows, under "More detail" on "How was it connected?". Each opens on what the
   choice above filled. */

import { useId } from "react";

import { CUSTOM_NAME_MAX } from "@/lib/build/customEntry";
import { CALLED_AS, CALLED_AS_LABEL, PARTS_COPY, RAN_AT, RAN_AT_LABEL, SIGNED_IN_LABEL, SIGNED_IN_WITH, THROUGHS, THROUGH_LABEL, type ConnectionParts } from "@/lib/build/connectionParts";

import { FieldInput, Row } from "./modalRecipes";
import { PickMenu } from "./PickMenu";

const NOT_SAID = "not_said";
const OTHER = "other_entry";
const NOT_SAID_LABEL = "Not said";

interface Part {
  key: keyof ConnectionParts;
  options: readonly { value: string; label: string }[];
}

const labelled = <V extends string>(values: readonly V[], labels: Record<V, string>) => values.map((value) => ({ value, label: labels[value] }));

const PARTS: readonly Part[] = [
  // Copying by hand is a Manual step, so it is offered only where it was already said.
  { key: "called_as", options: labelled(CALLED_AS, CALLED_AS_LABEL) },
  { key: "through", options: [...labelled(THROUGHS, THROUGH_LABEL), { value: OTHER, label: PARTS_COPY.other }] },
  { key: "ran_at", options: labelled(RAN_AT, RAN_AT_LABEL) },
  { key: "signed_in_with", options: labelled(SIGNED_IN_WITH, SIGNED_IN_LABEL) },
];

export function ConnectionPartsFields({ parts, onChange, phone }: { parts: ConnectionParts; onChange: (next: ConnectionParts) => void; phone: boolean }) {
  const uid = useId();
  const custom = parts.through && typeof parts.through !== "string" ? parts.through : null;
  const set = (key: keyof ConnectionParts, value: string) => {
    const { [key]: _was, ...rest } = parts;
    if (value === NOT_SAID) onChange(rest);
    else onChange({ ...rest, [key]: value === OTHER ? { custom: true, kind: "tool", name: "" } : value } as ConnectionParts);
  };
  return (
    <div data-testid="connection-parts">
      {PARTS.map(({ key, options }) => (
        <Row key={key} id={`${uid}-${key}`} label={PARTS_COPY[key]} group phone={phone}>
          <PickMenu<string>
            label={PARTS_COPY[key]}
            options={[{ value: NOT_SAID, label: NOT_SAID_LABEL }, ...options.filter((option) => key !== "called_as" || option.value !== "manual" || parts.called_as === "manual")]}
            value={key === "through" && custom ? OTHER : ((parts[key] as string | undefined) ?? NOT_SAID)}
            placeholder={NOT_SAID_LABEL}
            phone={phone}
            onChange={(value) => set(key, value)}
          />
          {key === "through" && custom ? (
            <FieldInput aria-label={PARTS_COPY.otherName} phone={phone} value={custom.name} maxLength={CUSTOM_NAME_MAX} onChange={(event) => onChange({ ...parts, through: { ...custom, name: event.target.value } })} />
          ) : null}
        </Row>
      ))}
    </div>
  );
}

export default ConnectionPartsFields;
