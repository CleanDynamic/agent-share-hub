/* SW-01 P2, P4, P6: what a prompt reads from its session, in the prompt window (maker mode).

   One line in place of Model settings: "From Session 2", then "Claude Code · Sonnet 5.5 · High", then Change. Change opens the
   model and effort for this prompt only; the prompt's override is stored as today (`payload.settings`). A prompt that holds its
   own model or effort reads "Changed for this step", its value, and "Use the session's". One that reads an earlier step's
   change reads "From Step 2". In a chat harness's session a prompt after the first also says "Continues the chat after Step 2".

   On a phone the line is one line, cut with an ellipsis, under the prompt box; Change is a text button with a 44 touch area.

   PURE but for the open state: the settings in (`effectiveSettings`), writes out through the window's handlers. */

import { useState, type CSSProperties } from "react";

import type { EffectiveSettings } from "@/lib/build/effectiveSettings";
import { EFFORTS, EFFORT_LABEL, type Effort, type PromptSettings } from "@/lib/build/tileExtras";
import type { AgentModel } from "@/lib/build/graph";
import type { ModelLink } from "@/lib/tools/routeModels";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";
import { space } from "@/lib/theme/space";
import { ModelPicker } from "@/pages/site/compose/ModelPicker";
import { Block, BlockHead, ELLIPSIS, HINT, SegmentedField, TextLink } from "@/pages/site/compose/modalRecipes";
import { text } from "@/pages/site/compose/refinedStyles";

export const SESSION_LINE_COPY = {
  from: (n: number) => `From Session ${n}`,
  /** The step whose change this prompt carries on with. */
  fromStep: (step: string) => `From ${step}`,
  changed: "Changed for this step",
  change: "Change",
  useSession: "Use the session's",
  model: "Model",
  effort: "Reasoning effort",
  /** SW-01 P4: a chat harness's next message continues the same chat. */
  continues: (step: string) => `Continues the chat after ${step}`,
  notNamed: "No model named",
} as const;

/** "Claude Code · Sonnet 5.5 · High", the parts that are known. */
export function settingsValue(settings: Pick<EffectiveSettings, "tool" | "model" | "effort">): string {
  return [settings.tool, settings.model, settings.effort ? EFFORT_LABEL[settings.effort] : null].filter(Boolean).join(" · ");
}

/** The line's label: changed here, carried from an earlier step, or the session's. */
export function settingsLabel(settings: EffectiveSettings): string {
  if (settings.modelFrom === "step" || settings.effortFrom === "step") return SESSION_LINE_COPY.changed;
  const carried = settings.carriedFrom.model ?? settings.carriedFrom.effort;
  if (carried) return SESSION_LINE_COPY.fromStep(carried);
  return settings.session ? SESSION_LINE_COPY.from(settings.session.number) : SESSION_LINE_COPY.changed;
}

const LINE: CSSProperties = { display: "flex", alignItems: "center", gap: space[2], minWidth: 0 };

export interface SessionSettingsLineProps {
  settings: EffectiveSettings;
  /** The prompt's stored settings, so a change keeps its custom instructions. */
  stored: PromptSettings | null;
  /** The prompt's older `payload.model`, taken off by "Use the session's" when it is the override. */
  storedModel: string | null;
  /** SW-01 P4: the step this prompt continues the chat after, in a chat harness's session. */
  continuesAfter?: string | null;
  /** RT-07: the step's route and its models, for the model picker. */
  route?: readonly ModelLink[];
  roles?: readonly AgentModel[];
  phone: boolean;
  /** WD-05: the body's Facts heading, drawn over the line, which is the Model fact. */
  facts?: string;
  onSettings: (next: PromptSettings) => void;
  onModel?: (model: string | null) => void;
}

export function SessionSettingsLine({ settings, stored, storedModel, continuesAfter, route, roles, phone, facts, onSettings, onModel }: SessionSettingsLineProps) {
  const [open, setOpen] = useState(false);
  const own: PromptSettings = stored ?? { model: "", effort: "default", instructions: "" };
  const changedHere = settings.modelFrom === "step" || settings.effortFrom === "step";
  const value = settingsValue(settings) || SESSION_LINE_COPY.notNamed;
  const useSession = () => {
    onSettings({ ...own, model: "", effort: "default" });
    if (storedModel && settings.modelFrom === "step") onModel?.(null);
    setOpen(false);
  };
  return (
    <Block testId="session-settings-line">
      {facts ? <BlockHead label={facts} heading /> : null}
      <div style={LINE}>
        <span data-testid="session-settings-label" style={{ ...HINT, color: t.label, flexShrink: 0, whiteSpace: "nowrap" }}>
          {settingsLabel(settings)}
        </span>
        <span data-testid="session-settings-value" title={value} style={{ ...text(textStep.meta, 400, t.text), ...ELLIPSIS, flex: "1 1 auto" }}>
          {value}
        </span>
        <TextLink phone={phone} aria-label={`${SESSION_LINE_COPY.change}: ${value}`} onClick={() => setOpen((now) => !now)}>
          {SESSION_LINE_COPY.change}
        </TextLink>
        {changedHere ? (
          <TextLink phone={phone} onClick={useSession}>
            {SESSION_LINE_COPY.useSession}
          </TextLink>
        ) : null}
      </div>
      {continuesAfter ? (
        <span data-testid="chat-continues" style={{ ...HINT, ...ELLIPSIS }}>
          {SESSION_LINE_COPY.continues(continuesAfter)}
        </span>
      ) : null}
      {open ? (
        <div data-testid="session-settings-change" style={{ display: "flex", flexDirection: "column", gap: space[3], minWidth: 0 }}>
          <ModelPicker tool={settings.tool} route={route} roles={roles} value={settings.model} onChange={(model) => onSettings({ ...own, model: model ?? "" })} onEntry={(entry) => onSettings({ ...own, model: entry.name, modelEntry: entry })} phone={phone} field anyWithoutTool />
          <SegmentedField<Effort>
            label={SESSION_LINE_COPY.effort}
            phone={phone}
            scroll
            items={EFFORTS.map((effort) => ({ value: effort, label: EFFORT_LABEL[effort] }))}
            value={own.effort !== "default" ? own.effort : (settings.effort ?? "default")}
            onChange={(effort) => onSettings({ ...own, effort })}
          />
        </div>
      ) : null}
    </Block>
  );
}
