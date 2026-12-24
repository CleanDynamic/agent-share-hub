/* CS-04 P1 — a reader's prompt window, every detail shown.

   What a builder adds through the composer's prompt window (Model settings, What the app added, Variables) is read here as
   sections of the window's own recipe: the heading, then rows of a label (`t.label`) and its value (`t.text`). An unfilled
   field draws nothing, so an empty section is not drawn. The pure part, `readerSectionsOf`, says what is held; the
   components draw it. A titled box (the Response, or the instructions) has an Expand button that opens the read-only
   `Notepad`. */

import { useRef, useState, type ReactNode } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { toolName } from "@/lib/tools/registry";
import { ModelTag } from "@/components/brand/ModelTag";
import { Notepad } from "@/components/brand/Notepad";
import { EFFORT_LABEL, SENT_FROM_LABEL, variablesFor, type Effort, type PromptContext } from "@/lib/build/tileExtras";
import type { Step } from "@/lib/build/graph";
import { modelLabel } from "@/lib/models/registry";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { size, space } from "@/lib/theme/space";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { NOTHING_SAID, repeats, useSaidAbove, type SaidAbove } from "@/lib/build/saidAbove";
import { Block, BlockHead } from "@/pages/site/compose/modalRecipes";

export const READER_SECTION_COPY = {
  modelSettings: "Model settings",
  model: "Model",
  effort: "Effort",
  instructions: "Instructions",
  /** The composer's name for the instructions box; a title kept under it is read for the box. */
  instructionsField: "Custom instructions or project knowledge that applied",
  applied: "What was added",
  appliedBy: (harness: string) => `What ${harness} added`,
  sentFrom: "Sent from",
  couldSee: "Could see",
  earlier: "Earlier messages",
  connectors: "Connectors",
  variables: "Variables",
  noDescription: "No description",
  expand: "Open in the notepad",
} as const;

export interface ReaderRow {
  key: string;
  label: string;
  /** A plain value; `model` draws the model's tag instead. */
  value: string;
  model?: { tool: string | null; model: string };
  /** A box the row's value is kept in: its Expand opens the notepad on it. */
  box?: { field: string; title: string };
}

export interface ReaderSection {
  key: "settings" | "applied" | "variables";
  heading: string;
  rows: ReaderRow[];
}

/** The title a box was given, by the field's name (the composer's name for it, or the older "Model settings"). */
export function boxTitleOf(step: Pick<Step, "boxTitles">, ...fields: string[]): string {
  return step.boxTitles?.find((box) => fields.includes(box.field))?.title ?? "";
}

/** LC-05 (R1): "Sent from · A harness · Claude Code" says nothing new when the window's place line and the section's heading
    already name that harness. Another harness, an app, or a harness with no name keeps its row (R2). */
export function sentFromRepeats(context: PromptContext, said: SaidAbove): boolean {
  const name = context.fromName?.trim();
  if (context.from !== "harness" || !name) return false;
  return repeats(said, { kind: "sentFrom", harness: toolName(name) ?? name });
}

function appliedRows(context: PromptContext, said: SaidAbove): ReaderRow[] {
  const rows: ReaderRow[] = [];
  if (context.from && !sentFromRepeats(context, said)) {
    const name = context.fromName?.trim();
    rows.push({ key: "from", label: READER_SECTION_COPY.sentFrom, value: [SENT_FROM_LABEL[context.from], name].filter(Boolean).join(" · ") });
  }
  const could = [context.webSearch ? "Web search" : null, context.memory ? "Memory" : null, context.projectFiles ? "Project files" : null].filter((part): part is string => Boolean(part));
  if (could.length > 0) rows.push({ key: "see", label: READER_SECTION_COPY.couldSee, value: could.join(", ") });
  if (context.earlier) rows.push({ key: "earlier", label: READER_SECTION_COPY.earlier, value: String(context.earlier) });
  if (context.connectors?.length) rows.push({ key: "connectors", label: READER_SECTION_COPY.connectors, value: context.connectors.join(", ") });
  return rows;
}

/** "What Claude Code added", from the session's harness; "What was added" when there is none (LC-01). */
export function appliedHeading(harness: string | null | undefined): string {
  const name = toolName(harness) ?? (harness || null);
  return name ? READER_SECTION_COPY.appliedBy(name) : READER_SECTION_COPY.applied;
}

/** The sections a prompt's window reads, in order, each only when it holds something. */
export function readerSectionsOf(step: Step, tool: string | null, model: string | null, effort?: Effort | null, said: SaidAbove = NOTHING_SAID): ReaderSection[] {
  const sections: ReaderSection[] = [];
  const settings = step.settings;
  const settingsRows: ReaderRow[] = [];
  if (model) settingsRows.push({ key: "model", label: READER_SECTION_COPY.model, value: modelLabel(model), model: { tool, model } });
  // SW-01 P3: the effort the step ran on (`effectiveSettings`), when the window passes it; else the step's own.
  const ranOn = effort === undefined ? (settings && settings.effort !== "default" ? settings.effort : null) : effort;
  if (ranOn) settingsRows.push({ key: "effort", label: READER_SECTION_COPY.effort, value: EFFORT_LABEL[ranOn] });
  if (settings?.instructions) {
    const field = boxTitleOf(step, READER_SECTION_COPY.instructionsField, READER_SECTION_COPY.modelSettings) ? READER_SECTION_COPY.instructionsField : "";
    settingsRows.push({ key: "instructions", label: READER_SECTION_COPY.instructions, value: settings.instructions, ...(field ? { box: { field, title: boxTitleOf(step, READER_SECTION_COPY.instructionsField, READER_SECTION_COPY.modelSettings) } } : null) });
  }
  if (settingsRows.length > 0) sections.push({ key: "settings", heading: READER_SECTION_COPY.modelSettings, rows: settingsRows });

  const applied = step.context ? appliedRows(step.context, said) : [];
  if (applied.length > 0) sections.push({ key: "applied", heading: appliedHeading(tool), rows: applied });

  const variables = variablesFor(step.text, step.variables ?? []);
  if (variables.length > 0) {
    sections.push({ key: "variables", heading: READER_SECTION_COPY.variables, rows: variables.map((variable) => ({ key: variable.name, label: `{${variable.name}}`, value: variable.description || READER_SECTION_COPY.noDescription })) });
  }
  return sections;
}

/** The small button in a titled box's corner: opens its text in the notepad. */
export function ExpandButton({ onClick, buttonRef, phone }: { onClick: () => void; buttonRef?: React.Ref<HTMLButtonElement>; phone: boolean }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={READER_SECTION_COPY.expand}
      aria-haspopup="dialog"
      data-testid="field-expand"
      data-hit=""
      onClick={onClick}
      {...handlers}
      style={{ width: phone ? size.touch : size.controlSmall, height: phone ? size.touch : size.controlSmall, padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0, border: 0, borderRadius: r.control, background: "transparent", color: t.label, cursor: "pointer", ...ring(state.focusVisible) }}
    >
      <Glyph name="expand" size={size.icon} />
    </button>
  );
}

/** One row: the label in `t.label`, the value in `t.text`. */
function Row({ row, children }: { row: ReaderRow; children?: ReactNode }) {
  return (
    <div data-testid="reader-row" style={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: space[3], rowGap: space[1], minWidth: 0, fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px" }}>
      <span style={{ color: t.label }}>{row.label}</span>
      {row.model ? (
        <ModelTag tool={row.model.tool} model={row.model.model}>
          {row.value}
        </ModelTag>
      ) : (
        <span style={{ color: t.text, overflowWrap: "anywhere", whiteSpace: "pre-wrap", minWidth: 0 }}>{row.value}</span>
      )}
      {children}
    </div>
  );
}

/** The Model settings, What Claude Code added and Variables sections of a reader's prompt window. */
export function PromptReaderSections({ step, tool, model, effort, phone, context, variablesSaid = false }: { step: Step; /** LP-02: a prompt that defines a loop has listed its variables straight after its words. */ variablesSaid?: boolean; tool: string | null; model: string | null; /** SW-01 P3: the effort it ran on, from `effectiveSettings`. */ effort?: Effort | null; phone: boolean; /** The phone notepad's lead: "Prompt · Build the homepage". */ context?: string }) {
  const said = useSaidAbove();
  const sections = readerSectionsOf(step, tool, model, effort, said).filter((section) => !(variablesSaid && section.key === "variables"));
  const [open, setOpen] = useState<ReaderRow | null>(null);
  const expands = useRef<Record<string, HTMLButtonElement | null>>({});
  if (sections.length === 0) return null;
  return (
    <>
      {sections.map((section) => (
        <Block key={section.key} testId={`reader-section-${section.key}`}>
          <BlockHead label={section.heading} heading />
          {section.rows.map((row) => (
            <Row key={row.key} row={row}>
              {row.box ? <ExpandButton phone={phone} buttonRef={(node) => { expands.current[row.key] = node; }} onClick={() => setOpen(row)} /> : null}
            </Row>
          ))}
        </Block>
      ))}
      <Notepad open={open !== null} onClose={() => setOpen(null)} field={open?.box?.field ?? ""} value={open?.value ?? ""} title={open?.box?.title} context={context} returnFocusTo={{ get current() { return open ? (expands.current[open.key] ?? null) : null; } }} />
    </>
  );
}
