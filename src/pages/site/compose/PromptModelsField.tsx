/* RT-06 Part 1: a prompt's models, in its edit window.

   With one model this is only "Add a model", under the Model row the window already has. With more than one it is the list: each
   model, then what it did. The first is the prompt's own (its Model row is not drawn then); where the prompt reads its session, the
   session's line above is that first row. A subagent's model is in the list too, read from the subagent and not changed here. */

import { useState } from "react";

import type { AgentModel, Step } from "@/lib/build/graph";
import { MAIN_ROLE, STEP_MODELS_MAX, STEP_ROLES, SUBAGENT_ROLE, stepRoleLabel, subagentsIn } from "@/lib/build/stepModels";
import { modelLabel } from "@/lib/models/registry";
import type { ModelLink } from "@/lib/tools/routeModels";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import { ModelPicker } from "./ModelPicker";
import { Block, BlockHead, IconSquare, PICKER_ROW, Tag, TextLink } from "./modalRecipes";
import { PickMenu } from "./PickMenu";
import { text } from "./refinedStyles";
import { MarkedName } from "./tileRecipes";

export const PROMPT_MODELS_COPY = {
  label: "Models",
  /** Under a session's line, which already says the first. */
  others: "Other models",
  add: "Add a model",
  model: (n: number) => `model ${n}`,
  role: (n: number) => `Role of model ${n}`,
  remove: (n: number) => `Remove model ${n}`,
} as const;

interface Row {
  model: string | null;
  role: string;
}

/** The step's models that are written on it, without its own model and without the ones read from its subagents. */
function storedOthers(step: Step): AgentModel[] {
  const theirs = new Set(subagentsIn(step).map((inner) => inner.model?.toLowerCase()));
  return (step.models ?? []).filter((row) => row.role !== MAIN_ROLE && !(row.role === SUBAGENT_ROLE && theirs.has(row.model.toLowerCase())));
}

/** Whether the window's Model row is this list's first row. */
export const listsModels = (step: Step): boolean => (step.models ?? []).some((row) => row.role !== MAIN_ROLE);

export interface PromptModelsFieldProps {
  step: Step;
  /** The harness the pickers offer models for. */
  tool: string | null;
  /** RT-07: the step's route, which the pickers follow. */
  route?: readonly ModelLink[];
  phone: boolean;
  /** The prompt's own model, drawn as the first row; undefined where the session's line above says it. */
  main?: { model: string | null; onChange: (model: string | null) => void };
  /** The other models to store; null takes them off. */
  onChange: (models: AgentModel[] | null) => void;
}

export function PromptModelsField({ step, tool, route, phone, main, onChange }: PromptModelsFieldProps) {
  const [rows, setRows] = useState<Row[]>(() => storedOthers(step));
  const theirs = [...new Map(subagentsIn(step).flatMap((inner) => (inner.model ? [[inner.model.toLowerCase(), inner.model] as const] : []))).values()];

  const write = (next: Row[]) => {
    setRows(next);
    const named = next.flatMap((row) => (row.model ? [{ model: row.model, role: row.role }] : []));
    onChange(named.length > 0 ? named : null);
  };
  const setRow = (at: number, patch: Partial<Row>) => write(rows.map((row, other) => (other === at ? { ...row, ...patch } : row)));
  const several = rows.length > 0 || theirs.length > 0;
  const label = main ? PROMPT_MODELS_COPY.label : PROMPT_MODELS_COPY.others;
  const options = STEP_ROLES.map((role) => ({ value: role, label: stepRoleLabel(role) }));
  const add =
    rows.length < STEP_MODELS_MAX - 1 ? (
      <TextLink phone={phone} onClick={() => setRows([...rows, { model: null, role: STEP_ROLES.find((role) => !rows.some((row) => row.role === role)) ?? "other" }])}>
        {PROMPT_MODELS_COPY.add}
      </TextLink>
    ) : null;

  if (!several) return <Block testId="prompt-models">{add}</Block>;
  return (
    <Block label={label} testId="prompt-models">
      <BlockHead label={label} />
      {main ? (
        <div data-testid="prompt-model-row" style={PICKER_ROW}>
          <ModelPicker field tool={tool} route={route} roles={step.models} value={main.model} onChange={main.onChange} phone={phone} anyWithoutTool />
          <Tag>{stepRoleLabel(MAIN_ROLE)}</Tag>
        </div>
      ) : null}
      {rows.map((row, at) => (
        <div key={at} data-testid="prompt-model-row" style={PICKER_ROW}>
          <ModelPicker field tool={tool} route={route} roles={step.models} value={row.model} onChange={(model) => setRow(at, { model })} phone={phone} allowNone={false} anyWithoutTool name={PROMPT_MODELS_COPY.model(at + 2)} />
          <PickMenu label={PROMPT_MODELS_COPY.role(at + 2)} options={options.some((option) => option.value === row.role) ? options : [...options, { value: row.role, label: stepRoleLabel(row.role) }]} value={row.role} onChange={(role) => setRow(at, { role })} phone={phone} />
          <IconSquare glyph="x" label={PROMPT_MODELS_COPY.remove(at + 2)} phone={phone} onClick={() => write(rows.filter((_, other) => other !== at))} />
        </div>
      ))}
      {theirs.map((model) => (
        <div key={model} data-testid="prompt-model-row" data-from="subagent" style={{ ...PICKER_ROW, ...text(textStep.meta, 400, t.text) }}>
          <MarkedName name={modelLabel(model) || model}>{modelLabel(model) || model}</MarkedName>
          <Tag>{stepRoleLabel(SUBAGENT_ROLE)}</Tag>
        </div>
      ))}
      {add}
    </Block>
  );
}

export default PromptModelsField;
