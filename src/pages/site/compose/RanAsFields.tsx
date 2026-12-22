/* RT-07 Part 4: beside a step's model, the model that answered ("Ran as") and who served it ("Served by"), when they differ from
   what was asked for. Two text links until one is said; then a picker with a way to clear it.

   A model the registry marks as redirected fills Ran as by itself and says where that came from. Nothing is stored for it. Cleared,
   the step stores the model it asked for as the one that ran, so the registry's answer does not come back. */

import { useState } from "react";

import type { Step } from "@/lib/build/graph";
import { ranAsShown, servedByName, today } from "@/lib/build/ranAs";
import type { RouteBuild } from "@/lib/build/route";
import { toolRefOf, type RouteRef } from "@/lib/build/routeShape";
import { modelLabel } from "@/lib/models/registry";
import type { ModelLink } from "@/lib/tools/routeModels";

import { ModelPicker } from "./ModelPicker";
import { Block, BlockHead, Hint, IconSquare, Inline, PICKER_ROW, TextLink } from "./modalRecipes";
import { ToolPicker } from "./ToolPicker";
import { PICKER_JOBS } from "./toolPickerModel";

export const RAN_AS_COPY = {
  ranAs: "Ran as",
  servedBy: "Served by",
  addRanAs: "Ran as another model",
  addServedBy: "Served by another company",
  selectCompany: "Select a tool",
  clear: (label: string) => `Clear ${label.toLowerCase()}`,
  /** The value the registry worked out. */
  fromRegistry: (asked: string, ran: string) => `Worked out from the registry: requests for ${asked} go to ${ran}.`,
} as const;

export interface RanAsFieldsProps {
  step: Step;
  build: RouteBuild;
  /** The model asked for, as the step reads it; null: nothing to say. */
  model: string | null;
  tool: string | null;
  route: readonly ModelLink[];
  /** The day of the step's session; null: not said, so read as today. */
  date: string | null;
  phone: boolean;
  onChange: (patch: { ran_as: string | null } | { served_by: RouteRef | null }) => void;
}

export function RanAsFields({ step, build, model, tool, route, date, phone, onChange }: RanAsFieldsProps) {
  const [asking, setAsking] = useState<{ ranAs?: true; servedBy?: true }>({});
  /** What is said now: an edit window writes when it is saved, so the step does not say it yet. */
  const [said, setSaid] = useState({ ranAs: step.ranAs, servedBy: step.servedBy });
  if (!model) return null;
  const ran = ranAsShown(model, said.ranAs, date ?? today());
  const served = servedByName(said.servedBy, build);
  const redirected = ranAsShown(model, undefined, date ?? today()) !== null;
  const showRan = ran !== null || asking.ranAs;
  const showServed = served !== null || asking.servedBy;
  const setRan = (next: string | null) => {
    setSaid({ ...said, ranAs: next ?? undefined });
    onChange({ ran_as: next });
  };
  const setServed = (ref: RouteRef | null) => {
    setSaid({ ...said, servedBy: ref ?? undefined });
    onChange({ served_by: ref });
  };
  return (
    <Block testId="ran-as">
      {showRan ? (
        <>
          <BlockHead label={RAN_AS_COPY.ranAs} />
          <div data-testid="ran-as-row" style={PICKER_ROW}>
            <ModelPicker field tool={tool} route={route} value={ran?.model ?? null} onChange={setRan} phone={phone} allowNone={false} anyWithoutTool name={RAN_AS_COPY.ranAs} />
            <IconSquare
              glyph="x"
              label={RAN_AS_COPY.clear(RAN_AS_COPY.ranAs)}
              phone={phone}
              onClick={() => {
                setAsking({ ...asking, ranAs: undefined });
                setRan(redirected ? model : null);
              }}
            />
          </div>
          {ran?.from === "registry" ? <Hint testId="ran-as-registry">{RAN_AS_COPY.fromRegistry(modelLabel(model), ran.model)}</Hint> : null}
        </>
      ) : null}
      {showServed ? (
        <>
          <BlockHead label={RAN_AS_COPY.servedBy} />
          <div data-testid="served-by-row" style={PICKER_ROW}>
            <ToolPicker field label={RAN_AS_COPY.servedBy} placeholder={RAN_AS_COPY.selectCompany} value={served} onChange={(name) => setServed(toolRefOf(name))} onEntry={setServed} inBuild={[]} phone={phone} jobs={PICKER_JOBS.routeHost} />
            <IconSquare
              glyph="x"
              label={RAN_AS_COPY.clear(RAN_AS_COPY.servedBy)}
              phone={phone}
              onClick={() => {
                setAsking({ ...asking, servedBy: undefined });
                setServed(null);
              }}
            />
          </div>
        </>
      ) : null}
      {showRan && showServed ? null : (
        <Inline gap={16}>
          {showRan ? null : <TextLink phone={phone} onClick={() => setAsking({ ...asking, ranAs: true })}>{RAN_AS_COPY.addRanAs}</TextLink>}
          {showServed ? null : <TextLink phone={phone} onClick={() => setAsking({ ...asking, servedBy: true })}>{RAN_AS_COPY.addServedBy}</TextLink>}
        </Inline>
      )}
    </Block>
  );
}

export default RanAsFields;
