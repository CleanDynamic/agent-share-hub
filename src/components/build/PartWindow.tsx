/* CA-06 P3 — the window a link opens for any part that is not a prompt, and the session window.

   WD-01: the same shell as every step window (`windowPlacement` at `MODAL_WIDTH.standard`, `WindowHeader`, `WindowFooter`): the
   eyebrow "1.1 · Dataset · Step 1" with previous, next and close; the title at 20/500; the place line; a body that
   scrolls, its sections 32 apart; and a footer with the comment count at the left and one unfilled action at the right,
   Suggest an edit (Edit for the builder). Comment is the conversation's own button, in the body. Code is in a mono well with Copy code; an agent has its instructions,
   models and tools; a team its agents as rows that each go to that agent; a check its three answers and runs; a file
   Download; a manual step its text. A session has its tool, model, date, its setup line and its tiles as rows that
   each go to that tile.

   Opened from a link, the footer also reads "Opened from the post · Back to the post".

   PURE. The page says which part is open (`open`, a link's `to`) and what going to another part does. */

import { sessionModelsOf } from "@/lib/build/sessionFacts";
import { SaidAboveProvider, repeats, useSaidAbove } from "@/lib/build/saidAbove";
import { saidByStep } from "@/lib/build/saidSources";
import { SETUP_WINDOW_COPY, type SetupItemView } from "@/lib/build/setupWindow";
import * as Dialog from "@radix-ui/react-dialog";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Button } from "@/components/brand/Button";
import { CodeLines } from "@/components/code/CodeLines";
import { LiveRegion, useAnnouncer } from "@/components/brand/LiveRegion";
import { REF_COPY } from "@/components/post/RefLinks";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { PLACEMENT_COPY, testsLabelOfSteps, type BuiltPiece } from "@/lib/build/placement";
import type { ReaderResult } from "@/lib/build/readerSteps";
import { resultTypeLine } from "@/lib/build/tileLines";
import { STEP_ANSWERS_COPY } from "@/lib/build/stepAnswers";
import { COMMAND_COPY } from "@/lib/build/commandFacts";
import { CheckActions, CheckReader, checkWordsOf } from "@/components/build/CheckWindow";
import { CommandActions, CommandReader } from "@/components/build/CommandWindow";
import { TextActions, TextReader } from "@/components/build/TextWindow";
import { Goes, PieceRecord } from "@/components/build/windowParts";
import { WorkflowActions, WorkflowReader, workflowFileLine } from "@/components/build/WorkflowWindow";
import { groupKey, groupKind, KIND_NAME, metLine, stepLabel, stepRunsLabel, stepTitle, type SessionGroup, type Step } from "@/lib/build/graph";
import { DatasetReader } from "@/components/build/DatasetReader";
import { CodeReader } from "@/components/build/CodeReader";
import { ResultTileBody, FileTileBody, ManualTileBody, RepoTileBody, RetrievalTileBody, SystemPromptTileBody, ToolTileBody, triggerLine } from "@/components/build/tileBodies";
import { partFieldsOf, type PartField } from "./partFields";
import { AgentPanelBlock, PanelLink } from "./AgentPanelBlock";
import { AgentCopies } from "./AgentCopies";
import { AGENT_PANEL_COPY, agentPanelOf, blocksOf, panelFromStep, type AgentPanel } from "@/lib/build/agentPanel";
import type { NodeTree } from "@/lib/build/types";
import { CommentsHeaded, CreditLine, EditAction, STEP_WINDOW_COPY, StepConversation, WindowCommentCount, useStepWindowKit } from "./stepWindowKit";
import { Certainty } from "@/components/build/Certainty";
import { TraceLink } from "@/components/build/RuntimeChips";
import { ToolMark } from "@/pages/site/compose/refinedPieces";
import { shapeFragment, SHAPE_HOW_LABEL } from "@/lib/build/answerShape";
import { RecordedIn, useBuildLinks, useDefined } from "@/components/build/DefinedLinks";
import { cameTogetherOf, JOIN_COPY } from "@/lib/build/joins";
import { definedInTiles, definesOf } from "@/lib/build/agentCode";
import { certaintySource } from "@/lib/build/certainty";
import { HELPERS_LABEL, beforeAfterLine, helperChip, helperSavingsLine, markTool, providerLabel, type Helper } from "@/lib/build/helpers";
import { LinkLines } from "@/components/build/LinkLines";
import { TileCostLines } from "@/components/build/CostLines";
import { tileCostLines } from "@/lib/build/costView";
import { answerLine, answerWord, runsWhenLabel, decisionHeadline, questionLine, questionTypeLabel, sourceNote, sureOf } from "@/lib/build/decision";
import { callsOf, calledFromTiles, COPY_REQUEST_NOTE, decisionCopy } from "@/lib/build/decisionCopy";
import { refKindOf } from "@/lib/build/postRefs";
import { STEP_GROUP_COPY } from "@/lib/build/stepGroups";
import { edgeTarget, stepEdgesOf, type EdgeContext } from "@/lib/build/stepEdges";
import { InputsSection, OutputsSection } from "./EdgeSections";
import { GroupCopyWindow } from "./GroupCopyWindow";
import { GroupTasksWindow } from "./GroupTasksWindow";
import { GroupCrumb, type WindowPlace } from "./groupTrail";
import { GroupWindow } from "./GroupWindow";
import { partBody } from "./windowParts";
import { parseLinkTo } from "@/lib/build/linkGroups";
import { parseRefTo, refTo } from "@/lib/build/thread";
import { toolName } from "@/lib/tools/registry";
import { modelLabel } from "@/lib/models/registry";
import { sessionReaderSections, type SessionReaderSection } from "@/lib/build/sessionReader";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";
import { TextButton } from "@/pages/site/compose/composeControls";
import { text, tnum } from "@/pages/site/compose/refinedStyles";
import { size, space } from "@/lib/theme/space";
import { r } from "@/lib/theme/radius";
import { BUTTON_PAD_SMALL_TEXT, IconSquare, LAYER, MODAL_WIDTH, RecipeButton, SECTION_TITLE, TITLE, WINDOW_COPY, WindowFooter, WindowHeader, scrimAt, stepSheetStyle, windowColumn, windowPlacement, type WindowNav } from "@/pages/site/compose/modalRecipes";
import { sessionWindowPlace, sessionWindowTitle, windowEyebrowOf, windowNeighboursOf, windowPlaceLineOf, windowPlaceSaidOf } from "@/lib/build/windowPlace";
import { DONE, COPY_TEXT_FAILED, COPY_CODE_FAILED } from "@/lib/copy/copy";

export const PART_WINDOW_COPY = {
  /** TR-11: the two at a phone sheet's foot. */
  back: "Back",
  next: "Next",
  copyCode: "Copy code",
  copied: DONE.copied,
  download: "Download",
  done: "Done",
  instructions: "System instructions",
  models: "Models",
  tools: "Available tools",
  /** AG-07: what an agent's window keeps behind its last link, as the link names it. */
  inputs: "Inputs",
  outputs: "Outputs",
  costs: "Costs",
  agents: "Its agents",
  tested: "Test description",
  passing: "Pass criteria",
  onFail: "Failure notes",
  /** SW-08: as the Check progression asks it. */
  runs: "Met and total",
  starts: "Trigger",
  tiles: "Its steps",
  setup: (n: number) => `Setup · ${n} ${n === 1 ? "item" : "items"}`,
  nothing: "Nothing written yet.",
  calledFrom: "Calling code",
  reads: "Input",
  questions: "Questions",
  copyRequest: "Copy as a request",
  copyTheCode: "Copy the code",
  /** WD-00 follow-up: the result window's comment button. */
  commentResult: "Comment on this result",
} as const;

export interface PartWindowProps {
  /** AG-07: the build's tiles, for an agent's sources, states and access. Absent: an agent says what its step says. */
  tree?: readonly NodeTree[];
  steps: readonly Step[];
  groups: readonly SessionGroup[];
  /** File and tool names by node id. */
  names?: Readonly<Record<string, string>>;
  /** WD-04: the files each step made, by step id: Outputs says "Made here" or where they are used. */
  outputs?: EdgeContext["outputs"];
  /** The part that is open, as a link's `to`; null keeps the window closed. */
  open: string | null;
  /** Opened from a link in the post: the footer offers Back to the post. */
  fromPost?: boolean;
  onBackToPost?: () => void;
  /** SW-03a P6: a tile's window opened from its address: the footer offers "Back to Step 2", which opens the step's window. */
  backTo?: { label: string; onBack: () => void } | null;
  onClose: () => void;
  /** A row in a team's or a session's window: go to that part. */
  onGo: (to: string) => void;
  /** LP-12: where a group's window was left, for the way back to it. */
  place?: WindowPlace | null;
  /** A file's Download. Absent: no button. */
  onDownload?: (id: string) => void;
  /** TR-06 Part 4: the composer's Edit on a text a step came back with. Absent: the window only reads. */
  onEditPiece?: (id: string) => void;
  /** TR-08: the composer links commands to a Check, from either window: the Check's id and its whole list. Absent: the window only reads. */
  onTried?: (checkId: string, ids: string[]) => void;
  /** How many items a session's setup holds, by its key. */
  setupCounts?: Readonly<Record<string, number>>;
  /** Called as the window closes, instead of putting focus back where it was. */
  onCloseAutoFocus?: (event: Event) => void;
  /** CA-13 P8: whose eyes it is for: a reader sees money only when the maker shows costs. The maker's composer says "maker". */
  audience?: "maker" | "reader";
  /**
   * SW-05a Part 4: each session's setup items. A setup item has no window of its own anywhere on the site, so its name opens this
   * read-only window, built from its payload: its sections, and "Session 2 setup" in its place line. Back returns to the session.
   */
  setupItems?: readonly SetupItemView[];
  /** SW-05a Part 4: the builder's Edit on a setup item: the session's whole Setup. Absent for a reader: no Edit. */
  onEditSetup?: (sessionKey: string) => void;
  /**
   * WD-00 follow-up (Miles, 14 December 2026): what each session built (`builtBySession`). A built piece is no step, so it is
   * found here: it opens the window a step of its kind opens, its place line saying where it was built.
   */
  built?: readonly BuiltPiece[];
  /** WD-00 follow-up: the build's results (`readerResults`). A result opens its own window: what it holds and what made it. */
  results?: readonly ReaderResult[];
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function shortDay(iso: string | null): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return "";
  const at = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return Number.isNaN(at.getTime()) ? "" : `${at.getDate()} ${MONTHS[at.getMonth()]}`;
}

/** Every part of the build, inside agents, teams and steps too, but never an agent's instructions. */
export function allParts(steps: readonly Step[]): Step[] {
  return steps.flatMap((step) => [step, ...allParts([...step.children.filter((child) => !child.id.endsWith(":instructions")), ...(step.sentWith ?? [])])]);
}

const WELL: CSSProperties = { background: t.well, border: `1px solid ${t.wellBorder}`, boxShadow: t.wellShadow, borderRadius: 6, boxSizing: "border-box" };

const factTag: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  height: size.tag,
  padding: `0 ${space[2]}px`,
  boxSizing: "border-box",
  borderRadius: r.chip,
  background: t.tagFill,
  ...text(textStep.meta, 500, t.onTag),
  lineHeight: 1,
  whiteSpace: "nowrap",
};

export function Facts({ facts, children }: { facts: readonly string[]; children?: ReactNode }) {
  if (facts.length === 0 && !children) return null;
  return (
    <div data-testid="part-facts" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {facts.map((fact) => (
        <span key={fact} style={factTag}>
          {fact}
        </span>
      ))}
      {children}
    </div>
  );
}

export function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <h3 data-section-head="" style={SECTION_TITLE}>{label}</h3>
      {children}
    </section>
  );
}

/** CS-04 P3: the fields the builder filled in, a label in `t.label` and its value in `t.text`, each its own section. */
export function FieldRows({ step, names }: { step: Step; names: Readonly<Record<string, string>> }) {
  const rows = partFieldsOf(step, names);
  if (rows.length === 0) return null;
  return (
    <>
      {rows.map((row) => (
        <FieldRow key={row.key} row={row} />
      ))}
    </>
  );
}

function FieldRow({ row }: { row: PartField }) {
  return (
        <section data-testid="part-field" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <h3 style={{ ...text(textStep.meta, 500, t.text2), margin: 0 }}>{row.label}</h3>
          <p style={{ ...text(textStep.body, 400, t.text), margin: 0, lineHeight: "23px", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{row.value}</p>
        </section>
  );
}

function TextWell({ children, label }: { children: string; label: string }) {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={label}
      data-testid="part-text"
      style={{
        ...WELL,
        padding: 16,
        outline: "none",
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
        ...text(textStep.body, 400, t.text),
        lineHeight: "23px",
      }}
    >
      {children || PART_WINDOW_COPY.nothing}
    </div>
  );
}

/** A row that goes to a part: its number in the data face, its title, its kind. 48 high. */
function GoRow({ number, title, kind, onGo }: { number: string; title: string; kind: string; onGo: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      data-testid="part-row"
      onClick={onGo}
      {...handlers}
      style={{
        minHeight: 48,
        padding: "0 12px",
        display: "flex",
        alignItems: "center",
        gap: 12,
        border: "none",
        borderBottom: `1px solid ${t.hairlineModule}`,
        background: state.pressed ? t.well : state.hovered ? t.tile : "transparent",
        textAlign: "left",
        cursor: "pointer",
        borderRadius: 0,
        ...ring(state.focusVisible),
      }}
    >
      <span style={{ fontFamily: DM_MONO, fontSize: textStep.meta, color: t.label, ...tnum, minWidth: 24 }}>{number}</span>
      <span style={{ ...text(textStep.body, 500, t.text), flexGrow: 1, minWidth: 0, overflowWrap: "anywhere" }}>{title}</span>
      <span style={text(textStep.meta, 400, t.label)}>{kind}</span>
    </button>
  );
}

async function copyText(words: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(words);
    return true;
  } catch {
    return false;
  }
}

/** SW-08 P3: a check's place line, "Tests Step 2", read through `pieceLabel`'s rules so it follows the renumbering. */
function testsLine(step: Step, steps: readonly Step[], groups: readonly SessionGroup[]): string | null {
  const label = step.kind === "check" && step.check?.tests ? testsLabelOfSteps(step.check.tests, steps, groups) : null;
  return label ? [STEP_ANSWERS_COPY.testsLine(label), step.usedVersion ? `Agent ${step.usedVersion}` : null].filter(Boolean).join(" · ") : null;
}

/** What the window draws for a tile: its eyebrow, its title, and the body that fits its kind. */
export function TileBody({ step, props, say, onAddCommand }: { step: Step; props: PartWindowProps; say: (words: string) => void; /** TR-08: the builder on the build page links a command in the composer. */ onAddCommand?: () => void }) {
  /* LC-05 (R1): the place line under the title already names the harness, so a prompt's facts do not say it again. */
  const said = useSaidAbove();
  const names = props.names ?? {};
  const kind = refKindOf(step);
  /* LP-02: straight after what a piece defines a loop or a group with, what the definition needs and what uses it. */
  const defined = useDefined(step, { steps: props.steps, outputs: props.outputs, onGo: props.onGo, variables: !step.workflow });
  switch (step.kind) {
    case "code":
      if (step.codeView) return <CodeReader step={step} defined={defined} groups={props.groups} say={say} onGo={(id) => props.onGo(refTo({ kind: "node", id }))} />;
      return (
        <>
          <Facts facts={[step.filename, step.language, step.entrypoint ? "start reading here" : null].filter((fact): fact is string => Boolean(fact))} />
          <LinkLines lines={[...callsOf(step.id, props.steps), ...definesOf(step.id, props.steps)]} onOpen={(id) => props.onGo(refTo({ kind: "node", id }))} />
          <CodeLines text={step.text} testId="part-text" label="Code" empty={PART_WINDOW_COPY.nothing} />
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <Button style={BUTTON_PAD_SMALL_TEXT} variant="secondary" size={32} fontSize={textStep.meta} onClick={() => void copyText(step.text).then((done) => say(done ? PART_WINDOW_COPY.copied : COPY_CODE_FAILED))}>
              {PART_WINDOW_COPY.copyCode}
            </Button>
          </div>
          {defined}
          <PieceRecord step={step} groups={props.groups} />
        </>
      );
    case "check":
      return (
        <CheckReader
          key={step.id}
          step={step}
          steps={props.steps}
          groups={props.groups}
          outputs={props.outputs}
          maker={props.audience === "maker"}
          onOpen={(id) => props.onGo(refTo({ kind: "node", id }))}
          onTried={props.onTried && ((ids) => props.onTried?.(step.id, ids))}
          onElsewhere={onAddCommand}
        />
      );
    case "decision":
      return <DecisionBody step={step} props={props} say={say} />;
    case "tool":
      // CA-12 P7: the app, how it was connected, what it did.
      return <ToolTileBody step={step} />;
    case "file":
      // TR-07: a file that is a workflow: its nodes, its graph, and what a reader does to use it.
      if (step.workflow) return <WorkflowReader key={step.id} defined={defined} step={step} facts={step.workflow} steps={props.steps} parts={allParts(props.steps)} groups={props.groups} names={names} outputs={props.outputs} maker={props.audience === "maker"} onOpen={(id) => props.onGo(refTo({ kind: "node", id }))} />;
      return (
        <>
          {/* CA-12 P8: its type, name and size, and a preview; a file sent with a step reads as before. */}
          {step.fileFacts && !step.inside ? <FileTileBody step={step} /> : <Facts facts={[step.filename, step.rows ? `${step.rows} cases` : null].filter((fact): fact is string => Boolean(fact))} />}
          {step.text && step.inside ? <TextWell label="About the file">{step.text}</TextWell> : null}
          {props.onDownload ? (
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <Button style={BUTTON_PAD_SMALL_TEXT} variant="secondary" size={32} fontSize={textStep.meta} onClick={() => props.onDownload?.(step.id)}>
                {PART_WINDOW_COPY.download}
              </Button>
            </div>
          ) : null}
          {defined}
          <PieceRecord step={step} groups={props.groups} />
        </>
      );
    case "command":
      return step.command ? <CommandReader step={step} facts={step.command} parts={allParts(props.steps)} groups={props.groups} outputs={props.outputs} steps={props.steps} maker={props.audience === "maker"} onTried={props.onTried} onOpen={(id) => props.onGo(refTo({ kind: "node", id }))} /> : null;
    case "text":
      // TR-06: text that came back, or a plan: its words, its items, its states and its revisions.
      return step.written ? <TextReader step={step} facts={step.written} steps={props.steps} parts={allParts(props.steps)} groups={props.groups} names={names} outputs={props.outputs} maker={props.audience === "maker"} onOpen={(id) => props.onGo(refTo({ kind: "node", id }))} /> : <TextWell label={kind}>{step.text}</TextWell>;
    case "manual":
      // TR-05: one that ran a command reads as a command; its window says it was run by hand.
      if (step.command) return <CommandReader step={step} facts={step.command} parts={allParts(props.steps)} groups={props.groups} outputs={props.outputs} steps={props.steps} maker={props.audience === "maker"} onTried={props.onTried} onOpen={(id) => props.onGo(refTo({ kind: "node", id }))} />;
      // CA-12 P10: where it was done, then its steps, then its picture.
      return <ManualTileBody step={step} />;
    case "system_prompt":
      return <SystemPromptTileBody step={step} full />;
    case "dataset":
      return <DatasetReader step={step} />;
    case "repo":
      return <RepoTileBody step={step} />;
    case "retrieval":
      return <RetrievalTileBody step={step} />;
    default:
      // A prompt sent with another step: its own words.
      return (
        <>
          <Facts facts={[step.tool && !repeats(said, { kind: "sentFrom", harness: toolName(step.tool) ?? step.tool }) ? step.tool : null, step.model ? modelLabel(step.model) || step.model : null].filter((fact): fact is string => Boolean(fact))} />
          <TextWell label={`${kind} text`}>{step.text}</TextWell>
          {defined}
        </>
      );
  }
}

/* ── an agent or a team (AG-07) ── */

/** What `partFieldsOf` adds that the four blocks already say. */
const SAID_IN_BLOCKS = new Set(["starts", "scheduleEnds", "finishes", "atOnce", "limits", "output", "pattern", "instructions", "workspace"]);

/**
 * AG-07 Part 4: the panel's four blocks, as a reader reads them: no Answer link, and nothing that is "Not recorded". Everything else
 * the window says of it (`more`, then its own fields) stands behind one link at the end that names it. Copy stays in sight.
 * `lead`: the step viewer's card says the instructions and when it starts itself, first, so Work leaves them out.
 */
export function AgentBody({ step, props, say, more, lead }: { step: Step; props: PartWindowProps; say: (words: string) => void; more: readonly { name: string; node: ReactNode }[]; lead?: (work: AgentPanel["work"]) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const names = props.names ?? {};
  const reader = props.audience !== "maker";
  const parts = allParts(props.steps);
  const whole = agentPanelOf(panelFromStep(step, { steps: props.steps, groups: props.groups, names, tree: props.tree }), { reader, numberOf: (id) => parts.find((part) => part.id === id)?.number });
  const panel = lead ? { ...whole, work: { ...whole.work, instructions: "", rows: whole.work.rows.filter((row) => row.key !== "instructions" && row.key !== "starts") } } : whole;
  const rest = [
    ...more,
    ...(step.traceUrl ? [{ name: "Trace link", node: <TraceLink url={step.traceUrl} /> }] : []),
    ...agentRuntimeParts(step, props, say),
    ...partFieldsOf(step, names).filter((row) => !SAID_IN_BLOCKS.has(row.key)).map((row) => ({ name: row.label, node: <FieldRow row={row} /> })),
  ];
  return (
    <>
      {lead?.(whole.work)}
      {blocksOf(panel, reader).map((block) => (
        <section key={block} data-testid="agent-block" data-section={block} aria-label={AGENT_PANEL_COPY.blocks[block]} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h3 data-section-head="" style={SECTION_TITLE}>{AGENT_PANEL_COPY.blocks[block]}</h3>
          <div>
            <AgentPanelBlock panel={panel} block={block} onSelect={(id) => props.onGo(refTo({ kind: "node", id }))} />
          </div>
        </section>
      ))}
      <AgentCopies step={step} parts={parts} tree={props.tree} say={say} />
      {rest.length > 0 ? (
        <div data-testid="agent-more">
          <PanelLink expanded={open} onClick={() => setOpen((now) => !now)}>
            {open ? AGENT_PANEL_COPY.less : AGENT_PANEL_COPY.more(rest.map((part) => part.name))}
          </PanelLink>
        </div>
      ) : null}
      {open ? rest.map((part) => <Fragment key={part.name}>{part.node}</Fragment>) : null}
    </>
  );
}

/* ── an agent's runtime side (CA-13 P5 to P7) ── */

/** Defined in, each supporting model call in full and the answer shape, each with its name. */
function agentRuntimeParts(step: Step, props: PartWindowProps, say: (words: string) => void): { name: string; node: ReactNode }[] {
  const parts = allParts(props.steps);
  const tiles = definedInTiles(step, parts);
  const helpers = step.helpers ?? [];
  const done = (words: string) => void copyText(words).then((ok) => say(ok ? PART_WINDOW_COPY.copied : COPY_TEXT_FAILED));
  const shape = step.outputShape;
  const fragment = shape ? shapeFragment(shape) : null;
  return [
    ...(tiles.length > 0
      ? [
          {
            name: "Defined in",
            node: (
              <Section label="Defined in">
                <div style={{ display: "flex", flexDirection: "column", borderTop: `1px solid ${t.hairlineModule}` }}>
                  {tiles.map((tile) => (
                    <GoRow key={tile.id} number={parts.find((part) => part.id === tile.id)?.number ?? ""} title={`Defined in ${tile.name}`} kind="Code" onGo={() => props.onGo(refTo({ kind: "node", id: tile.id }))} />
                  ))}
                </div>
              </Section>
            ),
          },
        ]
      : []),
    ...(helpers.length > 0
      ? [
          {
            name: HELPERS_LABEL,
            node: (
              <Section label={HELPERS_LABEL}>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {helpers.map((helper, index) => (
                    <HelperBody key={`${helper.job}-${index}`} helper={helper} decisionName={(id) => decisionNameIn(parts, id)} />
                  ))}
                  {helperSavingsLine(helpers) ? <span style={text(textStep.meta, 400, t.text2)}>{helperSavingsLine(helpers)}</span> : null}
                </div>
              </Section>
            ),
          },
        ]
      : []),
    ...(shape
      ? [
          {
            name: "Answer shape",
            node: (
              <Section label="Answer shape">
                <Facts facts={[SHAPE_HOW_LABEL[shape.how], shape.where ?? null].filter((fact): fact is string => Boolean(fact))} />
                {shape.schema ? <CodeLines text={shape.schema} testId="shape-schema" label="Schema" /> : null}
                {shape.sample ? <CodeLines text={shape.sample} testId="shape-sample" label="Sample" /> : null}
                {fragment?.text ? (
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <Button style={BUTTON_PAD_SMALL_TEXT} variant="secondary" size={32} fontSize={textStep.meta} onClick={() => done(fragment.text)}>
                      Copy the setting
                    </Button>
                  </div>
                ) : null}
              </Section>
            ),
          },
        ]
      : []),
  ];
}

const decisionNameIn = (parts: readonly Step[], id: string): string | undefined => {
  const found = parts.find((part) => part.id === id);
  return found ? stepTitle(found) : undefined;
};

/** One helper in full: its job and provider, its settings, and what it did (with Certainty where it scored something). */
function HelperBody({ helper, decisionName }: { helper: Helper; decisionName: (id: string) => string | undefined }) {
  const did = helper.did;
  const settings = [
    helper.model ? `Model ${helper.model}` : null,
    helper.trigger?.at !== undefined ? `When the history reaches ${Math.round(helper.trigger.at * 100)}%` : null,
    helper.trigger?.keep !== undefined ? `Keeps the newest ${Math.round(helper.trigger.keep * 100)}%` : null,
    helper.tools?.length ? `Results of ${helper.tools.join(", ")}` : null,
    helper.fields?.length ? `Pulls out ${helper.fields.join(", ")}` : null,
    helper.labels?.length ? `Labels ${helper.labels.join(", ")}` : null,
    helper.stopAt !== undefined ? `Stops the agent at ${Math.round(helper.stopAt * 100) / 100}` : null,
  ].filter((fact): fact is string => Boolean(fact));
  const ba = beforeAfterLine(did);
  return (
    <div data-testid="helper-body" style={{ ...WELL, padding: 12, display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ ...text(textStep.body, 500, t.text), display: "flex", alignItems: "center", gap: 8 }}>
        <ToolMark tool={markTool(helper.provider, helper.job)} size={size.icon} />
        {helperChip(helper, decisionName)}
        <span style={text(textStep.meta, 400, t.label)}>{providerLabel(helper.provider)}</span>
      </span>
      {settings.map((line) => (
        <span key={line} style={text(textStep.meta, 400, t.text2)}>{line}</span>
      ))}
      {ba ? <span data-testid="helper-before-after" style={{ ...text(textStep.body, 400, t.text), fontVariantNumeric: "tabular-nums" }}>{ba}</span> : null}
      {did?.times !== undefined && helper.job === "summarize" ? <span style={text(textStep.body, 400, t.text)}>{did.times} {did.times === 1 ? "time" : "times"}</span> : null}
      {did?.values ? <span style={text(textStep.body, 400, t.text)}>{Object.entries(did.values).map(([k, v]) => `${k} = ${v}`).join(", ")}</span> : null}
      {did?.stopped ? <Certainty answer={did.stopped.label} share={did.stopped.score} source={did.source} /> : did ? <span style={text(textStep.meta, 400, t.label)}>{certaintySource(did.source)}</span> : null}
    </div>
  );
}

/* ── a decision (CA-13 P2) ── */

/** Called from, what it reads, each question in full, the answer with its bars, where the figures came from, and Copy. */
/** `answered`: the step viewer's card has said the questions and their answers, so only the rest is drawn. */
export function DecisionBody({ step, props, say, answered: saidAnswers = false }: { step: Step; props: PartWindowProps; say: (words: string) => void; answered?: boolean }) {
  const facts = step.decision;
  const parts = allParts(props.steps);
  if (!facts) return <p style={{ ...text(textStep.body, 400, t.label), margin: 0 }}>{PART_WINDOW_COPY.nothing}</p>;
  const copy = decisionCopy(step, parts);
  const tiles = calledFromTiles(step, parts);
  const read = facts.stateFrom ? parts.find((part) => part.id === facts.stateFrom) : undefined;
  const answered = facts.answer ?? null;
  const done = (words: string) => void copyText(words).then((ok) => say(ok ? PART_WINDOW_COPY.copied : COPY_TEXT_FAILED));
  return (
    <>
      <Facts facts={[decisionHeadline(facts), facts.via === "adapter" ? "Through an adapter" : null].filter((fact): fact is string => Boolean(fact))} />
      {tiles.length ? (
        <Section label={PART_WINDOW_COPY.calledFrom}>
          <div style={{ display: "flex", flexDirection: "column", borderTop: `1px solid ${t.hairlineModule}` }}>
            {tiles.map((tile) => {
              const code = parts.find((part) => part.id === tile.id);
              return <GoRow key={tile.id} number={code?.number ?? ""} title={tile.name} kind="Code" onGo={() => props.onGo(refTo({ kind: "node", id: tile.id }))} />;
            })}
          </div>
        </Section>
      ) : null}
      {read || facts.stateSample ? (
        <Section label={PART_WINDOW_COPY.reads}>
          {read ? <GoRow number={read.number} title={stepTitle(read)} kind={refKindOf(read)} onGo={() => props.onGo(refTo({ kind: "node", id: read.id }))} /> : null}
          {facts.stateSample ? <CodeLines text={facts.stateSample} testId="decision-state" label="The state" /> : null}
        </Section>
      ) : null}
      {saidAnswers ? null : <Section label={PART_WINDOW_COPY.questions}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {facts.questions.map((q) => {
            const a = answered?.[q.id] ?? facts.expected?.[q.id];
            const sure = a ? sureOf(q, a) : undefined;
            return (
              <div key={q.id} data-testid="decision-question" style={{ ...WELL, padding: 12, display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={text(textStep.body, 500, t.text)}>
                  {q.id} <span style={text(textStep.meta, 400, t.label)}>{questionTypeLabel(q.type)}</span>
                </span>
                {q.instructions ? <span style={{ ...text(textStep.body, 400, t.text2), overflowWrap: "anywhere" }}>{q.instructions}</span> : null}
                <span style={text(textStep.meta, 400, t.label)}>{questionLine(q).slice(q.id.length + 2)}</span>
                {a ? (
                  sure !== undefined ? (
                    <Certainty answer={answerWord(q, a)} share={sure} probabilities={a.probabilities} source={answered?.[q.id] ? facts.source : "original"} />
                  ) : (
                    <span style={text(textStep.body, 400, t.text)}>{answerLine(q, a).slice(q.id.length + 3)}</span>
                  )
                ) : null}
              </div>
            );
          })}
        </div>
      </Section>}
      {!saidAnswers && answered && sourceNote(facts.source) && !facts.questions.some((q) => answered[q.id] && sureOf(q, answered[q.id]) !== undefined) ? <span style={text(textStep.meta, 400, t.label)}>{sourceNote(facts.source)}</span> : null}
      {copy ? (
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" }}>
          {copy.code ? (
            <Button style={BUTTON_PAD_SMALL_TEXT} variant="primary" size={32} fontSize={textStep.meta} onClick={() => done(copy.code!.text)}>
              {PART_WINDOW_COPY.copyTheCode}
            </Button>
          ) : null}
          <Button style={BUTTON_PAD_SMALL_TEXT} variant="secondary" size={32} fontSize={textStep.meta} onClick={() => done(copy.request.text)}>
            {PART_WINDOW_COPY.copyRequest}
          </Button>
        </div>
      ) : null}
      {copy && !copy.code ? <span style={text(textStep.meta, 400, t.label)}>{COPY_REQUEST_NOTE}.</span> : null}
    </>
  );
}

/** SW-06 P4: the sections that come after the session's setup line, as the progression asks them after setup. */
const LATE: ReadonlySet<SessionReaderSection["key"]> = new Set(["goal", "cost", "length"]);

function SessionSection({ section }: { section: SessionReaderSection }) {
  return (
    <Section label={section.label}>
      <p data-testid={`session-${section.key}`} style={{ ...text(textStep.body, 400, t.text), margin: 0, ...(section.key === "own-copy" ? { fontFamily: DM_MONO, overflowWrap: "anywhere" } : null) }}>
        {section.value}
      </p>
      {/* SW-06a P2: the harness's note on the approvals, under the value as under the chosen option. */}
      {section.note ? (
        <p data-testid={`session-${section.key}-note`} style={{ ...text(textStep.meta, 400, t.text2), margin: 0 }}>
          {section.note}
        </p>
      ) : null}
    </Section>
  );
}

/** LP-03: "Came together in Step 14", a link; or that nothing was recorded, for a session that ran beside others. */
function CameTogetherSection({ group, props }: { group: SessionGroup; props: PartWindowProps }) {
  const links = useBuildLinks();
  const together = cameTogetherOf(group, { steps: props.steps, names: props.names ?? {}, outputs: props.outputs, groups: props.groups }, links);
  if (!together) return null;
  if ("said" in together) {
    return (
      <Section label={JOIN_COPY.where}>
        <p data-testid="session-came-together" style={{ ...text(textStep.body, 400, t.text), margin: 0 }}>{together.said === "not_applicable" ? JOIN_COPY.notApplicable : JOIN_COPY.notRecorded}</p>
      </Section>
    );
  }
  return (
    <Section label={JOIN_COPY.cameTogetherIn}>
      {together.steps.map((step) => (
        <Goes key={step.id} testId="session-came-together" label={`${JOIN_COPY.cameTogetherIn} ${stepLabel(step.number)}: ${stepTitle(step)}`} onOpen={() => props.onGo(refTo({ kind: "node", id: step.id }))}>
          {stepLabel(step.number)} · {stepTitle(step)}
        </Goes>
      ))}
    </Section>
  );
}

function SessionBody({ group, props }: { group: SessionGroup; props: PartWindowProps }) {
  const key = groupKey(group);
  const tiles = props.steps.filter((step) => group.stepNumbers.includes(step.number));
  const setup = props.setupCounts?.[key];
  /* LC-06 (R1): the title and place line say the harness and the date, and the footer counts the comments, so the facts say the model alone. */
  const facts = [sessionModelsOf(group)].filter((fact): fact is string => Boolean(fact));
  const sections = sessionReaderSections({ tool: group.tool, extras: group.extras, goal: group.goal, run: group.run });
  return (
    <>
      <Facts facts={facts} />
      {/* SW-01 P1, SW-06 P4: every filled fact as a section of label and value, in the Session progression's order: effort, where it
          worked, approvals, then setup, then what it worked until, and time, tokens and cost. A fact not recorded is left out. */}
      {sections.filter((section) => !LATE.has(section.key) && section.key !== "note").map((section) => <SessionSection key={section.key} section={section} />)}
      {setup ? <p style={{ ...text(textStep.meta, 400, t.text2), margin: 0 }}>{PART_WINDOW_COPY.setup(setup)}</p> : null}
      {sections.filter((section) => LATE.has(section.key)).map((section) => <SessionSection key={section.key} section={section} />)}
      {group.extras?.traceUrl ? <TraceLink url={group.extras.traceUrl} /> : null}
      <CameTogetherSection group={group} props={props} />
      <Section label={PART_WINDOW_COPY.tiles}>
        <div style={{ display: "flex", flexDirection: "column", borderTop: `1px solid ${t.hairlineModule}` }}>
          {tiles.map((step) => (
            <GoRow key={step.id} number={step.number} title={stepTitle(step)} kind={refKindOf(step)} onGo={() => props.onGo(refTo({ kind: "node", id: step.id }))} />
          ))}
        </div>
      </Section>
      {/* SW-11a: the builder's own note on the session is the window's last section. */}
      {sections.filter((section) => section.key === "note").map((section) => <SessionSection key={section.key} section={section} />)}
    </>
  );
}

/** The number of the step a tile inside it is part of: "2" for "2.3". */
const parentNumber = (number: string): string => number.slice(0, number.lastIndexOf("."));

/** SW-02 P4: in a tile's window, the row "Step 2", which opens the instruction's window. */
export function PartOfSection({ step, steps, onGo }: { step: Step; steps: readonly Step[]; onGo?: (to: string) => void }) {
  if (!step.inside || !step.number.includes(".")) return null;
  const parent = allParts(steps).find((candidate) => candidate.id === step.inside?.id);
  if (!parent) return null;
  return (
    <Section label={STEP_GROUP_COPY.partOf(parentNumber(step.number))}>
      <div data-testid="part-of-row" style={{ display: "flex", flexDirection: "column", borderTop: `1px solid ${t.hairlineModule}` }}>
        <GoRow number={parent.number} title={stepTitle(parent)} kind={refKindOf(parent)} onGo={() => onGo?.(refTo({ kind: "node", id: parent.id }))} />
      </div>
    </Section>
  );
}

/** "Opened from the post · Back to the post", at the left of a window's footer. */
export function FromPostNote({ onBack, phone }: { onBack: () => void; phone: boolean }) {
  return (
    <span data-testid="from-post" style={{ ...text(textStep.meta, 400, t.label), display: "inline-flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
      {REF_COPY.fromPost}
      {" · "}
      <TextButton target={phone} underline style={text(textStep.meta, 500, t.text2)} onClick={onBack}>
        {REF_COPY.backToPost}
      </TextButton>
    </span>
  );
}

/** SW-05a Part 4: a setup item's sections, each a label over its value, as CS-04 reads every filled field. */
function SetupItemBody({ item }: { item: SetupItemView }) {
  return (
    <dl data-testid="setup-window-sections" style={{ display: "flex", flexDirection: "column", gap: 12, margin: 0 }}>
      {item.sections.map((section) => (
        <div key={section.label} style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
          <dt style={{ ...text(textStep.meta, 400, t.label) }}>{section.label}</dt>
          <dd style={{ ...text(textStep.body, 400, t.text), margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{section.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** WD-00 follow-up: where a built piece was built: "Made in Session 2 setup", or "Made in this session" when its session has no number. */
function builtPlace(piece: BuiltPiece, groups: readonly SessionGroup[]): string {
  const number = piece.session ? groups.find((group) => groupKey(group) === piece.session)?.number : undefined;
  return number ? PLACEMENT_COPY.builtInSetup(number) : PLACEMENT_COPY.builtHeading;
}

/**
 * WD-00 follow-up: a result's window: what it holds, drawn as its tile draws it (the link or file, the pictures, the text), its
 * caption, and the step that made it as a row that opens that step.
 */
function ResultBody({ result, steps, onGo }: { result: ReaderResult; steps: readonly Step[]; onGo: (to: string) => void }) {
  const maker = result.from ? allParts(steps).find((candidate) => candidate.number === result.from) : undefined;
  return (
    <>
      <ResultTileBody facts={result.facts} />
      {result.facts.caption ? <p data-testid="result-caption" style={{ ...text(textStep.body, 400, t.text), margin: 0, overflowWrap: "anywhere" }}>{result.facts.caption}</p> : null}
      {result.trained ? <p style={{ ...text(textStep.body, 400, t.text), margin: 0 }}>{result.trained.line}</p> : null}
      {maker ? (
        <Section label={PLACEMENT_COPY.madeBy(maker.number)}>
          <div data-testid="result-made-by" style={{ display: "flex", flexDirection: "column", borderTop: `1px solid ${t.hairlineModule}` }}>
            <GoRow number={maker.number} title={stepTitle(maker)} kind={refKindOf(maker)} onGo={() => onGo(refTo({ kind: "node", id: maker.id }))} />
          </div>
        </Section>
      ) : null}
    </>
  );
}

/** SW-03a P6: "Back to Step 2", at the left of a tile's window's footer, where Back to the post would be. */
export function BackToNote({ label, onBack, phone }: { label: string; onBack: () => void; phone: boolean }) {
  return (
    <span data-testid="back-to-step" style={{ ...text(textStep.meta, 400, t.label), display: "inline-flex", alignItems: "center" }}>
      <TextButton target={phone} underline style={text(textStep.meta, 500, t.text2)} onClick={onBack}>
        {label}
      </TextButton>
    </span>
  );
}

function PartWindowBody(props: PartWindowProps) {
  const phone = useIsPhone();
  const [said, say] = useAnnouncer();
  const target = parseRefTo(props.open);
  const numbered = target?.kind === "node" ? allParts(props.steps).find((candidate) => candidate.id === target.id) : undefined;
  const built = !numbered && target?.kind === "node" ? props.built?.find((piece) => piece.step.id === target.id) : undefined;
  const step = numbered ?? built?.step;
  const group = target?.kind === "session" ? props.groups.find((candidate) => groupKey(candidate) === target.id) : undefined;
  const result = !step && target?.kind === "node" ? props.results?.find((candidate) => candidate.id === target.id) : undefined;
  const setupItem = !step && !result && target?.kind === "node" ? props.setupItems?.find((candidate) => candidate.id === target.id) : undefined;
  const shown = Boolean(step || group || result || setupItem);
  const heading = useRef<HTMLHeadingElement>(null);
  /** CS-04 P3: the build page's kit; a reader's window has Comment, Suggest an edit or Edit, Rebuild from here. The composer has none. */
  const kit = useStepWindowKit();
  const readerKit = props.audience === "maker" ? null : kit;
  /** An action that goes elsewhere (the comment box, the composer) leaves focus to where it went. */
  const leaving = useRef(false);
  const leave = () => {
    leaving.current = true;
    props.onClose();
  };

  useEffect(() => {
    if (shown) heading.current?.focus();
  }, [shown, props.open]);

  /* WD-01 (Decision 5): line 1 the number and kind, line 3 the rest of the place line. */
  /* TR-03: a piece a step brought back is read as a step is: "5.4 · Command · Step 5" over its name, its session under it. */
  const inside = Boolean(built?.step.madeIn);
  const eyebrow = built
    ? inside || built.step.makerUnknown || (built.step.kind === "code" && built.step.number)
      ? windowEyebrowOf(built.step)
      : refKindOf(built.step)
    : step
      ? [windowEyebrowOf(step), testsLine(step, props.steps, props.groups)].filter(Boolean).join(" · ")
      : group
        ? `Session ${group.number}`
        : result
          ? resultTypeLine(result.facts)
          : (setupItem?.place ?? "");
  const place = built?.step.makerUnknown
    ? windowPlaceLineOf(built.step, props.groups)
    : built && !inside
    ? // WD-00 follow-up: "Made in Session 2 setup · Made by Step 2".
      [builtPlace(built, props.groups), built.madeBy ? PLACEMENT_COPY.madeBy(built.madeBy.number) : null].filter(Boolean).join(" · ")
    : step
      ? windowPlaceLineOf(step, props.groups)
      : group
        ? sessionWindowPlace(group)
        : "";
  const title = step ? stepTitle(step) : group ? sessionWindowTitle(group) : result ? result.title : (setupItem?.name ?? "");
  /** WD-01: previous and next in List order for a step, in the build's order for a session; a built piece, a result and a setup item have none. */
  const nav: WindowNav | null = numbered || (inside && built)
    ? (() => {
        const near = windowNeighboursOf(props.steps, (numbered ?? built?.step)?.id as string, props.outputs);
        const side = (to: Step | null) => (to ? { label: [to.number, stepTitle(to)].filter(Boolean).join(" · "), go: () => props.onGo(refTo({ kind: "node", id: to.id })) } : null);
        return { previous: side(near.previous), next: side(near.next) };
      })()
    : group
      ? (() => {
          const at = props.groups.indexOf(group);
          const side = (to: SessionGroup | undefined) => (to ? { label: `Session ${to.number}`, go: () => props.onGo(`session:${groupKey(to)}`) } : null);
          return { previous: side(props.groups[at - 1]), next: side(props.groups[at + 1]) };
        })()
      : null;
  const edges = step ? stepEdgesOf(step, { steps: props.steps, names: props.names ?? {}, outputs: props.outputs, groups: props.groups }, props.outputs?.[step.id] ?? []) : null;
  const openPiece = (id: string) => props.onGo(refTo(edgeTarget(id, props.groups)));
  /** What stands around a step's own content, each with its name: an agent's window keeps them behind its last link. */
  const cost = step ? tileCostLines(step, props.audience ?? "reader", props.groups) : null;
  const around: { name: string; node: ReactNode }[] = !step
    ? []
    : [
        // TR-05 to TR-07: a command's, a text's and a workflow's own windows say what they had, by number.
        ...(edges && edges.inputs.length > 0 && !step.command && !step.written && !step.workflow ? [{ name: PART_WINDOW_COPY.inputs, node: <InputsSection stepId={step.id} rows={edges.inputs} phone={phone} onOpen={openPiece} chips /> }] : []),
        ...(step.runsWhen ? [{ name: "Only when", node: <Facts facts={[runsWhenLabel(step.runsWhen, props.steps.find((candidate) => candidate.id === step.runsWhen?.decision)?.decision?.questions.find((q) => q.id === step.runsWhen?.question))]} /> }] : []),
        ...(cost && (cost.build || cost.run || cost.daily) ? [{ name: PART_WINDOW_COPY.costs, node: <TileCostLines step={step} audience={props.audience ?? "reader"} groups={props.groups} /> }] : []),
        ...(edges && edges.outputs.length > 0 ? [{ name: PART_WINDOW_COPY.outputs, node: <OutputsSection stepId={step.id} rows={edges.outputs} phone={phone} onOpen={openPiece} /> }] : []),
      ];
  const sessionIds = group ? props.steps.filter((entry) => group.stepNumbers.includes(entry.number)).map((entry) => entry.id) : [];
  /** The builder's own pieces are edited in the composer; on the build page Edit goes there. */
  const editPiece = props.onEditPiece ?? (readerKit?.builder ? readerKit.onEdit : undefined);
  const copyAndSay = (words: string, done: string) => void copyText(words).then((ok) => say(ok ? done : COMMAND_COPY.copyFailed));
  /** WD-01 (Decision 4): the footer's one action. */
  const done = (
    <RecipeButton phone={phone} data-testid="window-done" onClick={props.onClose}>
      {PART_WINDOW_COPY.done}
    </RecipeButton>
  );
  const action = step?.command ? (
    /* TR-05: a command is copied. TR-10: in the composer, one inside a step is also edited. */
    <>
      {props.onEditPiece && step.kind === "command" ? (
        <RecipeButton phone={phone} data-testid="window-edit" onClick={() => { leave(); props.onEditPiece?.(step.id); }}>
          {STEP_WINDOW_COPY.edit}
        </RecipeButton>
      ) : null}
      <CommandActions facts={step.command} phone={phone} copy={copyAndSay} />
    </>
  ) : step && (step.written || (step.kind === "file" && (step.madeIn || step.makerUnknown) && (step.workflow || props.onEditPiece))) ? (
    <>
      {editPiece ? (
        <RecipeButton phone={phone} data-testid="window-edit" onClick={() => { leave(); editPiece(step.id); }}>
          {STEP_WINDOW_COPY.edit}
        </RecipeButton>
      ) : null}
      {step.written ? <TextActions facts={step.written} copy={copyAndSay} /> : step.workflow ? <WorkflowActions facts={step.workflow} onDownload={props.onDownload && (() => props.onDownload?.(step.id))} /> : null}
    </>
  ) : readerKit && (step || result) ? (
    <>
      <EditAction kit={readerKit} id={(step ?? result)?.id as string} phone={phone} onLeave={leave} />
      {step?.kind === "check" ? <CheckActions step={step} phone={phone} copy={copyAndSay} /> : null}
    </>
  ) : step?.kind === "check" && checkWordsOf(step.check) ? (
    <CheckActions step={step} phone={phone} copy={copyAndSay} />
  ) : readerKit && group && readerKit.onRebuild ? (
    <RecipeButton phone={phone} data-testid="window-rebuild" onClick={() => { leave(); readerKit.onRebuild?.(groupKey(group)); }}>
      {STEP_WINDOW_COPY.rebuild}
    </RecipeButton>
  ) : setupItem && (props.onEditSetup || (readerKit?.builder && readerKit.onEdit)) ? (
    /* SW-05a Part 4: Edit opens the session's whole Setup (the composer), or the composer at it (the build page), for the builder only. */
    <RecipeButton
      phone={phone}
      data-testid="setup-window-edit"
      onClick={() => {
        leave();
        if (props.onEditSetup) props.onEditSetup(setupItem.session);
        else readerKit?.onEdit?.(setupItem.id);
      }}
    >
      {SETUP_WINDOW_COPY.edit}
    </RecipeButton>
  ) : (
    done
  );

  return (
    <Dialog.Root open={shown} onOpenChange={(open) => !open && props.onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay data-motion="scrim" style={scrimAt(LAYER.promptWindow)} />
        <Dialog.Content
          data-testid="part-window"
          data-part={props.open ?? undefined}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => {
            if (leaving.current) {
              leaving.current = false;
              event.preventDefault();
              return;
            }
            props.onCloseAutoFocus?.(event);
          }}
          data-motion={phone ? "sheet" : undefined}
          style={phone ? stepSheetStyle(0, LAYER.promptWindow) : windowPlacement(MODAL_WIDTH.standard, LAYER.promptWindow)}
        >
          <LiveRegion message={said} />
          <div style={windowColumn(phone)}>
            <WindowHeader
              phone={phone}
              crumb={<GroupCrumb id={step?.id ?? (group && groupKey(group))} title={typeof title === "string" ? title : ""} onGo={props.onGo} />}
              eyebrow={eyebrow}
              eyebrowTestId="part-eyebrow"
              title={
                <Dialog.Title ref={heading} tabIndex={-1} style={{ ...TITLE, outline: "none", ...(step?.command && stepTitle(step) === step.command.line ? { fontFamily: DM_MONO, fontWeight: 400 } : null) }}>
                  {title}
                </Dialog.Title>
              }
              place={place}
              placeTestId="part-place"
              nav={phone ? null : nav}
              close={
                <Dialog.Close asChild>
                  <IconSquare glyph="x" label="Close" phone={phone} />
                </Dialog.Close>
              }
            >
              {step && readerKit ? <CreditLine credit={step.credit} /> : null}
              <RecordedIn id={step?.id ?? (group && groupKey(group))} onGo={props.onGo} />
            </WindowHeader>
            <div data-testid="part-body" style={partBody(phone)}>
              {step && (step.kind === "agent" || step.kind === "team") ? (
                <AgentBody key={step.id} step={step} props={props} say={say} more={around} />
              ) : (
                <>
                  {/* WD-04: Inputs first, as the tile's top tabs read; Outputs after the content, as its bottom tabs read. */}
                  {around.filter((part) => part.name !== PART_WINDOW_COPY.outputs).map((part) => <Fragment key={part.name}>{part.node}</Fragment>)}
                  {step ? <TileBody step={step} props={props} say={say} onAddCommand={step.kind === "check" && readerKit?.builder && readerKit.onEdit ? () => { leave(); readerKit.onEdit?.(step.id); } : undefined} /> : null}
                  {step ? <FieldRows step={step} names={props.names ?? {}} /> : null}
                  {around.find((part) => part.name === PART_WINDOW_COPY.outputs)?.node}
                </>
              )}
              {step ? <PartOfSection step={step} steps={props.steps} onGo={props.onGo} /> : null}
              {group ? <SessionBody group={group} props={props} /> : null}
              {result ? <ResultBody result={result} steps={props.steps} onGo={props.onGo} /> : null}
              {setupItem ? <SetupItemBody item={setupItem} /> : null}
              {/* WD-01: Comment moves from the footer to the conversation, as in the prompt's window. */}
              {readerKit && (step || result) ? (
                <div>
                  <StepConversation
                    kit={readerKit}
                    nodeIds={[(step ?? result)?.id as string]}
                    place={title}
                    credit={step?.credit}
                    phone={phone}
                    button={{ label: result ? PART_WINDOW_COPY.commentResult : step ? STEP_WINDOW_COPY.comment : STEP_WINDOW_COPY.commentStep, aria: step ? STEP_WINDOW_COPY.commentOn(step.number.includes(".") ? step.number : `Step ${step.number}`) : undefined, onClick: () => { leave(); readerKit.onComment({ kind: "step", id: (step ?? result)?.id as string }); } }}
                  />
                </div>
              ) : null}
              {readerKit && group ? (
                <div>
                  <RecipeButton phone={phone} data-testid="window-comment" onClick={() => { leave(); readerKit.onComment({ kind: "session", key: groupKey(group), firstStep: props.steps.find((entry) => group.stepNumbers.includes(entry.number))?.id ?? null }); }}>
                    {STEP_WINDOW_COPY.commentSession}
                  </RecipeButton>
                </div>
              ) : null}
            </div>
            <WindowFooter
              phone={phone}
              statusTestId="part-status"
              status={
                <>
                  {props.backTo ? <BackToNote label={props.backTo.label} onBack={props.backTo.onBack} phone={phone} /> : props.fromPost && props.onBackToPost ? <FromPostNote onBack={props.onBackToPost} phone={phone} /> : null}
                  {setupItem && setupItem.sessionNumber ? (
                    <RecipeButton variant="ghost" phone={phone} data-testid="setup-window-back" onClick={() => props.onGo(`session:${setupItem.session}`)}>
                      {SETUP_WINDOW_COPY.back(setupItem.sessionNumber)}
                    </RecipeButton>
                  ) : null}
                  {/* TR-07: the file a workflow's window downloads. */}
                  {step?.workflow ? <span data-testid="workflow-file" style={{ ...text(textStep.meta, 400, t.label), overflowWrap: "anywhere" }}>{workflowFileLine(step.workflow)}</span> : null}
                  {/* LC-05 (R1): the conversation heading in the body counts a step's or a result's comments, so the footer does not. */}
                  {readerKit && result ? (
                    <CommentsHeaded kit={readerKit} ids={[result.id]} on>
                      <WindowCommentCount kit={readerKit} ids={[result.id]} testId="result-comment-count" />
                    </CommentsHeaded>
                  ) : null}
                  {readerKit && step ? (
                    <CommentsHeaded kit={readerKit} ids={[step.id]} on>
                      <WindowCommentCount kit={readerKit} ids={[step.id]} />
                    </CommentsHeaded>
                  ) : null}
                  {readerKit && group ? <WindowCommentCount kit={readerKit} ids={sessionIds} sessionKey={groupKey(group)} /> : null}
                </>
              }
            >
              {/* TR-11: on a phone Back and Next move through the steps and the pieces inside them, as in the prompt's window. A window
                  with actions of its own has them on the line above. */}
              {nav && phone ? (
                <>
                  {nav.next && action === done ? null : action}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: space[2], ...(action === done ? null : { flexBasis: "100%" }) }}>
                    <RecipeButton variant="ghost" phone data-testid="part-back" aria-label={nav.previous ? `${WINDOW_COPY.previous}: ${nav.previous.label}` : WINDOW_COPY.noEarlier} disabled={!nav.previous} onClick={() => nav.previous?.go()}>
                      {PART_WINDOW_COPY.back}
                    </RecipeButton>
                    {nav.next ? (
                      <RecipeButton phone data-testid="part-next" aria-label={`${WINDOW_COPY.next}: ${nav.next.label}`} onClick={() => nav.next?.go()}>
                        {PART_WINDOW_COPY.next}
                      </RecipeButton>
                    ) : null}
                  </div>
                </>
              ) : (
                action
              )}
            </WindowFooter>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default PartWindow;

/** LC-00: the window says its step's number and title in its header; what a line inside repeats of them is left out. */
export function PartWindow(props: PartWindowProps) {
  const phone = useIsPhone();
  // LP-05: a group is no piece: its window is opened by its link (`link:<id>`).
  const group = parseLinkTo(props.open);
  const target = parseRefTo(props.open);
  const step = target?.kind === "node" ? (allParts(props.steps).find((candidate) => candidate.id === target.id) ?? props.built?.find((piece) => piece.step.id === target.id)?.step) : undefined;
  if (group) {
    const back = props.backTo ? <BackToNote label={props.backTo.label} onBack={props.backTo.onBack} phone={phone} /> : props.fromPost && props.onBackToPost ? <FromPostNote onBack={props.onBackToPost} phone={phone} /> : null;
    if (group.copy) return <GroupCopyWindow id={group.id} onClose={props.onClose} onCloseAutoFocus={props.onCloseAutoFocus} />;
    if (group.tasks) return <GroupTasksWindow id={group.id} place={props.place} onClose={props.onClose} onGo={props.onGo} onCloseAutoFocus={props.onCloseAutoFocus} />;
    return <GroupWindow id={group.id} place={props.place} onClose={props.onClose} onGo={props.onGo} status={back} onCloseAutoFocus={props.onCloseAutoFocus} audience={props.audience} />;
  }
  return (
    <SaidAboveProvider said={step ? { ...saidByStep(step), ...windowPlaceSaidOf(step, props.groups) } : {}}>
      <PartWindowBody {...props} />
    </SaidAboveProvider>
  );
}
