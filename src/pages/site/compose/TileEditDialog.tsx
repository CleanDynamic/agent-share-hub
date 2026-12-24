/* CA-18 P2: every tile's window, opened on a tile that is there.

   The Add dialogs are the windows: this opens one in edit mode, filled in from the tile's own view (`tileEdits`), its title the
   tile's own line under the eyebrow "Edit", its primary button Save. It also draws what only the tile's own window has (what it
   uses, what it makes, how it runs: `editKit`), and holds back every write in a `WriteBuffer` until Save, through the handlers
   Details used (`bufferedHandlers`). Cancel and Escape drop the buffer: nothing is written.

   A prompt opens in `FullPromptWindow`; a session is `SessionDialog`; this takes every other kind that has a window. */

import { createContext, lazy, Suspense, useCallback, useContext, useId, useMemo, useRef, useState, type ReactNode } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { VERSION_COPY, agentVersionsOf, previousOf } from "@/lib/build/agentVersions";
import { subagentPatch } from "@/lib/build/stepModels";
import { teammateSessions } from "@/lib/build/teammates";
import { asksHowRun } from "@/lib/build/modelRun";
import { effectiveSettings } from "@/lib/build/effectiveSettings";
import { stepLabel, stepTitle, type SessionGroup, type Step } from "@/lib/build/graph";
import { routeOf } from "@/lib/build/route";
import { windowNeighboursOf, windowOrder, windowPlaceLineOf } from "@/lib/build/windowPlace";

import { AddAgentDialog } from "./AddAgentDialog";
import { AddTeamDialog } from "./AddTeamDialog";
import { AddCheckDialog } from "./AddCheckDialog";
import { AddCodeDialog } from "./AddCodeDialog";
import { CodeInsideDialog } from "./CodeInsideDialog";
import { ManualCodeBlock } from "./ManualCodeBlock";
import { CODE_INSIDE_COPY } from "@/lib/build/codeInside";
import { AddDatasetDialog } from "./AddDatasetDialog";
import type { DatasetPatch } from "./datasetDraft";
import { AddRetrievalDialog } from "./AddRetrievalDialog";
import { AddDecisionDialog } from "./AddDecisionDialog";
import { AddManualStepDialog } from "./AddManualStepDialog";
import { AddRepoDialog } from "./AddRepoDialog";
import { SubagentFields } from "./AddSubagentDialog";
import { AddResultDialog } from "./AddResultDialog";
import { AddSystemPromptDialog } from "./AddSystemPromptDialog";
import { AddToolDialog } from "./AddToolDialog";
import { ChangesEachRoundField, MemoryTidyField } from "./AgentNotesFields";
import { deploymentTilesOf, runChannelsOf } from "@/lib/build/deployment";
import { CheckRunsField } from "./SessionExtrasFields";
import type { DetailsHandlers, DetailsView } from "./DetailsPanel";
import { WriteBuffer } from "./editBuffer";
import { bufferedHandlers } from "./editHandlers";
import { useBuildHistoryContext } from "./useBuildHistory";
import { EditEdges, type EdgeInputs } from "./editEdges";
import { TriedSection } from "@/components/build/TriedSection";
import { commandsOf } from "@/lib/build/triedWith";
import { EDGES_COPY } from "@/lib/build/stepEdges";
import { GoesBlock, InsideBlock, MakesBlock, PicturesBlock, RuntimeBlocks, SummaryRow, TitleRow, ToolsUsedBlock, TrainedBlock, UsesBlock } from "./editKit";
import { ModelRunFields } from "./ModelRunFields";
import { PickMenu } from "./PickMenu";
import { Block, FileLine, PANEL_LIST, Row, type WindowNav } from "./modalRecipes";
import { SessionDialog } from "./SessionDialog";
import { TeamWorkFields } from "./TeamWorkFields";
import {
  payloadOf,
  agentCurrent,
  checkCurrent,
  codeCurrent,
  codeInsideCurrent,
  saveCodeInside,
  datasetDraftOf,
  editEyebrow,
  editName,
  editTitle,
  manualCurrent,
  repoCurrent,
  resultCurrent,
  retrievalCurrent,
  saveAgent,
  saveCheck,
  saveTeam,
  setupBefore,
  teamCurrent,
  saveCode,
  saveDatasetPatch,
  saveManual,
  saveRepo,
  saveResult,
  saveRetrieval,
  saveSystemPrompt,
  saveTool,
  systemPromptCurrent,
  toolCurrent,
} from "./tileEdits";
import { ModelRoute } from "./ModelPicker";
import { RanAsFields } from "./RanAsFields";
import { RouteField } from "./RouteField";
import { ToolsUsedField } from "./ToolsUsedField";
import { useFlushWhenSessionInQuestion } from "./useFlushWhenSessionInQuestion";

type V<K extends DetailsView["kind"]> = Extract<DetailsView, { kind: K }>;

export interface TileEditDialogProps {
  /** The tile to change. Null, or a prompt or a session (they have their own windows): nothing is drawn. */
  view: DetailsView | null;
  handlers: DetailsHandlers;
  inBuild?: readonly string[];
  onClose: () => void;
  /** WD-01: the build's steps and sessions, for the place line and the neighbours. Absent: the header has neither. */
  steps?: readonly Step[];
  groups?: readonly SessionGroup[];
  /** WD-04: file and tool names by node id, so Inputs and Outputs read the pieces as the tile's tabs do. */
  names?: Readonly<Record<string, string>>;
  /** TR-04: what each step made, numbered, by step id. */
  outputs?: EdgeInputs["outputs"];
  /** WD-01: previous or next: open that tile's window. Absent: no arrows. */
  onNavigate?: (id: string) => void;
  /** Open an agent's or a team's window at one question: its output (AG-07), or how a team worked together (AG-08). */
  openAt?: "output" | "together" | null;
}

/** WD-01: what the header needs from the page: its steps and sessions, and how to open a neighbour. */
const EditPlace = createContext<Pick<TileEditDialogProps, "steps" | "groups" | "names" | "onNavigate">>({});

/** WD-01: an edit window's header: the tile's name as its title, "1.1 · Dataset · Step 1" above it, the place line under it,
    and the tiles either side in List order. */
function useEditHead(view: DetailsView): { id?: string; title: string; eyebrow: string; place?: string; nav?: WindowNav | null } {
  const { steps, groups, onNavigate } = useContext(EditPlace);
  const id = "id" in view ? view.id : null;
  const step = steps && id ? windowOrder(steps).find((candidate) => candidate.id === id) : undefined;
  // WD-13: code a step made is its output, not a step: its place line is the step that made it.
  const owner = !step && view.kind === "code" && view.inside?.ownerId && steps ? windowOrder(steps).find((candidate) => candidate.id === view.inside?.ownerId) : undefined;
  const place = (step ?? owner) && groups ? windowPlaceLineOf((step ?? owner) as Step, groups) || undefined : undefined;
  const near = steps && id && step && onNavigate ? windowNeighboursOf(steps, id) : null;
  const side = (to: Step | null) => (to ? { label: [to.number, stepTitle(to)].filter(Boolean).join(" · "), go: () => onNavigate?.(to.id) } : null);
  return { id: id ?? undefined, title: editName(view), eyebrow: editEyebrow(view), place, nav: near ? { previous: side(near.previous), next: side(near.next) } : null };
}

/** RT-05, RT-07: a step's route, the model that answered and who served it, for the windows of an agent and of code; the prompt window draws its own. */
function RouteEdit({ id, phone, onExtras }: { id: string; phone: boolean; onExtras: DetailsHandlers["onExtras"] }) {
  const { steps, groups, names } = useContext(EditPlace);
  const step = steps ? windowOrder(steps).find((candidate) => candidate.id === id) : undefined;
  if (!steps || !step || !onExtras) return null;
  const build = { steps, groups: groups ?? [], names };
  const settings = effectiveSettings(build, id);
  return (
    <>
      <RanAsFields step={step} build={build} model={step.model ?? settings?.model ?? null} tool={step.harness ?? settings?.tool ?? null} route={routeOf(step, build)} date={settings?.session?.startedAt ?? null} phone={phone} onChange={(patch) => onExtras(id, patch)} />
      <RouteField step={step} build={build} phone={phone} onChange={(route) => onExtras(id, { route })} />
      <ToolsUsedField step={step} build={build} phone={phone} onChange={(uses) => onExtras(id, { tools_used: uses })} />
    </>
  );
}

/** RT-06: what a subagent returned and its own messages, in its edit window. */
function SubagentEdit({ id, phone, onExtras }: { id: string; phone: boolean; onExtras: DetailsHandlers["onExtras"] }) {
  const { steps, groups } = useContext(EditPlace);
  const step = steps ? windowOrder(steps).find((candidate) => candidate.id === id) : undefined;
  if (!step?.subagent || !onExtras) return null;
  return <SubagentFields facts={step.subagent} sessions={teammateSessions(groups ?? [])} phone={phone} onChange={(facts) => onExtras(id, subagentPatch(facts))} />;
}

/** AG-01: the step a change to this agent happened in, asked beside the change, and the versions kept, each of which can be taken out. */
function VersionEdit({ view, phone, changedIn, onChangedIn, onExtras }: { view: V<"agent" | "team">; phone: boolean; changedIn: string | null; onChangedIn: (id: string) => void; onExtras: DetailsHandlers["onExtras"] }) {
  const uid = useId();
  const { steps } = useContext(EditPlace);
  const [kept, setKept] = useState(() => agentVersionsOf(payloadOf(view)).previous);
  const choices = steps ? windowOrder(steps).filter((step) => step.number && step.id !== view.id) : [];
  return (
    <>
      {choices.length > 0 ? (
        <Row id={`${uid}-changed`} label={VERSION_COPY.changedField} hint={VERSION_COPY.changedHint} group phone={phone}>
          <PickMenu<string> id={`${uid}-changed`} label={VERSION_COPY.changedField} options={choices.map((step) => ({ value: step.id, label: `${stepLabel(step.number)} · ${stepTitle(step)}` }))} value={changedIn} onChange={onChangedIn} placeholder={VERSION_COPY.noStep} phone={phone} field />
        </Row>
      ) : null}
      {onExtras && kept.length > 0 ? (
        <Row id={`${uid}-versions`} label={VERSION_COPY.heading} group top phone={phone}>
          <div data-testid="edit-versions" style={PANEL_LIST}>
            {kept.map((entry) => (
              <FileLine
                key={entry.version}
                name={VERSION_COPY.short(entry.version)}
                removeLabel={VERSION_COPY.removeLabel(entry.version)}
                phone={phone}
                onRemove={() => {
                  const next = kept.filter((row) => row.version !== entry.version);
                  setKept(next);
                  onExtras(view.id, { previous: previousOf(next) });
                }}
              />
            ))}
          </div>
        </Row>
      ) : null}
    </>
  );
}

/** The kinds this window takes. */
export const EDITABLE_KINDS: readonly DetailsView["kind"][] = ["manual", "code", "check", "decision", "tool", "agent", "team", "result", "system_prompt", "dataset", "retrieval", "repo", "session"];

export function opensEditDialog(view: DetailsView | null): boolean {
  return Boolean(view) && EDITABLE_KINDS.includes((view as DetailsView).kind);
}

interface Session {
  /** The handlers, queued until Save. */
  h: DetailsHandlers;
  /** Run the queued writes. */
  flush: () => void;
  /** AG-01: whether a write is waiting. */
  waiting: () => boolean;
  /** Close, dropping what is queued. */
  discard: (open: boolean) => void;
}


/** SV-27 P5: the agent's deployment fields, their own chunk (the composer's stays within its budget). */
const AgentRuntimeSection = lazy(() => import("./AgentRuntimeFields").then((m) => ({ default: m.AgentRuntimeSection })));

function useEditing(handlers: DetailsHandlers, onClose: () => void, view?: DetailsView | null): Session {
  const [buffer] = useState(() => new WriteBuffer());
  // The buffered handlers read the page's handlers as they are when each call is made, so the buffer outlives a re-render.
  const h = useMemo(() => bufferedHandlers(handlers, buffer), [handlers, buffer]);
  const history = useBuildHistoryContext();
  /* G22: the session went into question with edits queued here: they are written now, into the held line, so none is lost.
     The window stays open; Save writes whatever is queued after. */
  useFlushWhenSessionInQuestion(() => {
    if (buffer.size > 0) buffer.flush();
  });
  return {
    h,
    // CA-20 P5: Save is one step of the build's history, however many writes it makes.
    flush: () => {
      if (!history || buffer.size === 0) {
        buffer.flush();
        return;
      }
      // Taken out now, before the window closes and drops what is queued; written inside the step.
      const writes = buffer.drain();
      void history.track(view ? `Saved ${editTitle(view)}` : "Saved changes", async () => {
        for (const run of writes) run();
      });
    },
    waiting: () => buffer.size > 0,
    discard: (open) => {
      if (open) return;
      buffer.clear();
      onClose();
    },
  };
}

/** What a tile that takes inputs shows after its own fields: what it uses, what it makes, where its work goes, how it runs. */
function inputs(view: Extract<DetailsView, { uses: readonly unknown[] }>, h: DetailsHandlers, phone: boolean, makes: boolean): ReactNode {
  return (
    <>
      <UsesBlock id={view.id} rows={view.uses} options={view.options} phone={phone} handlers={h} />
      {makes ? <MakesBlock id={view.id} rows={"makes" in view ? view.makes : []} phone={phone} handlers={h} /> : <GoesBlock id={view.id} rows={view.goesInto} />}
    </>
  );
}

function ToolEdit({ view, handlers, inBuild, onClose }: TileEditDialogProps & { view: V<"tool"> }) {
  const head = useEditHead(view);
  const phone = useIsPhone();
  const { h, flush, discard } = useEditing(handlers, onClose, view);
  // SW-07 P1: where an MCP server ran is asked on the connection's own screen; what only this window has is under More detail.
  return (
    <AddToolDialog
      open
      onOpenChange={discard}
      inBuild={inBuild}
      seed={toolCurrent(view)}
      edit={{
        ...head,
        onSave: (input) => {
          saveTool(view, input, h);
          flush();
        },
        after: () => (
          <>
            <ToolsUsedBlock toolsUsed={view.toolsUsed ?? []} />
            <GoesBlock rows={view.usedBy} label={EDGES_COPY.outputs} />
            <RuntimeBlocks view={view} phone={phone} handlers={h} />
          </>
        ),
      }}
    />
  );
}

function ManualEdit({ view, handlers, inBuild, onClose }: TileEditDialogProps & { view: V<"manual"> }) {
  const head = useEditHead(view);
  const phone = useIsPhone();
  const { h, flush, discard } = useEditing(handlers, onClose, view);
  return (
    <AddManualStepDialog
      open
      onOpenChange={discard}
      after={null}
      available
      inBuild={inBuild}
      seed={manualCurrent(view)}
      approval={view.gate ? { steps: view.steps ?? [], afterId: view.id, gate: view.gate, self: view.id } : undefined}
      edit={{
        ...head,
        before: () => <TitleRow id={view.id} title={view.title} defaultTitle={view.defaultTitle} phone={phone} handlers={h} />,
        onSave: (input) => {
          saveManual(view, input, h);
          flush();
        },
        after: () => (
          <>
            <ManualCodeBlock view={view} phone={phone} handlers={h} />
            {inputs(view, h, phone, true)}
            <RuntimeBlocks view={view} phone={phone} handlers={h} />
          </>
        ),
      }}
    />
  );
}

/** WD-13: code sent with a prompt, made by one, or written by hand. A code prompt keeps the Add code window. */
function CodeInsideEdit({ view, handlers, onClose }: TileEditDialogProps & { view: V<"code"> }) {
  const head = useEditHead(view);
  const { onNavigate } = useContext(EditPlace);
  const { h, flush, discard } = useEditing(handlers, onClose, view);
  const inside = view.inside as NonNullable<typeof view.inside>;
  return (
    <CodeInsideDialog
      open
      onOpenChange={discard}
      inside={inside}
      seed={codeInsideCurrent(view)}
      earlierChoices={view.earlierChoices}
      onOpen={onNavigate}
      edit={{
        ...head,
        eyebrow: [inside.number ? (inside.placeWords ? inside.number : stepLabel(inside.number)) : null, CODE_INSIDE_COPY.kind, inside.placeWords].filter(Boolean).join(" · "),
        // Made code sits beside its step, not in the List's order: no neighbours.
        nav: inside.role === "made" ? null : head.nav,
        onSave: (input) => {
          saveCodeInside(view, input, h);
          flush();
        },
        after: () => <RuntimeBlocks view={view} phone={false} handlers={h} />,
      }}
    />
  );
}

function CodeEdit(props: TileEditDialogProps & { view: V<"code"> }) {
  return props.view.inside && props.view.inside.role !== "prompt" ? <CodeInsideEdit {...props} /> : <CodePromptEdit {...props} />;
}

function CodePromptEdit({ view, handlers, inBuild, onClose }: TileEditDialogProps & { view: V<"code"> }) {
  const head = useEditHead(view);
  const phone = useIsPhone();
  const { h, flush, discard } = useEditing(handlers, onClose, view);
  // A rule or a skill opened from a session's setup is a code tile too; its own fields are not written here.
  return (
    <AddCodeDialog
      open
      onOpenChange={discard}
      inBuild={inBuild}
      current={codeCurrent(view)}
      edit={{
        ...head,
        before: () => <TitleRow id={view.id} title={view.title} defaultTitle={view.defaultTitle} phone={phone} handlers={h} />,
        onSave: (input) => {
          saveCode(view, input, h);
          flush();
        },
        after: () => (
          <>
            <RouteEdit id={view.id} phone={phone} onExtras={h.onExtras} />
            {inputs(view, h, phone, true)}
            <RuntimeBlocks view={view} phone={phone} handlers={h} />
          </>
        ),
      }}
    />
  );
}

/** TR-08: the commands this Check was tried with, linked, noted and taken off; written with the rest on Save. */
function TriedEdit({ view, handlers }: { view: V<"check">; handlers: DetailsHandlers }) {
  const { steps, groups } = useContext(EditPlace);
  const { outputs } = useContext(EditEdges);
  const [tried, setTried] = useState(view.check.tried ?? null);
  const commands = useMemo(() => (steps ? commandsOf(steps, outputs, groups) : []), [steps, outputs, groups]);
  if (!steps || !handlers.onTried) return null;
  const change = (ids: string[]) => {
    setTried({ ids, proposed: false, removed: 0 });
    handlers.onTried?.(view.id, ids);
  };
  return <TriedSection tried={tried} commands={commands} maker onChange={change} onNote={handlers.onCommandNote} />;
}

function CheckEdit({ view, handlers, onClose }: TileEditDialogProps & { view: V<"check"> }) {
  const head = useEditHead(view);
  const phone = useIsPhone();
  const { h, flush, discard } = useEditing(handlers, onClose, view);
  const [runs, setRuns] = useState(view.check.runs ?? []);
  return (
    <AddCheckDialog
      open
      onOpenChange={discard}
      seed={checkCurrent(view)}
      evalChoices={view.evalChoices}
      testsChoices={view.testsChoices}
      edit={{
        ...head,
        before: () => <TitleRow id={view.id} title={view.title} defaultTitle={view.defaultTitle} phone={phone} handlers={h} />,
        slots: { runs: h.onCheckRuns ? <CheckRunsField id={view.id} runs={runs} phone={phone} onChange={(next) => { setRuns(next); h.onCheckRuns?.(view.id, next); }} /> : undefined },
        onSave: (input) => {
          saveCheck(view, input, h);
          flush();
        },
        after: () => (
          <>
            <TriedEdit view={view} handlers={h} />
            <UsesBlock id={view.id} rows={view.uses} options={view.options} phone={phone} handlers={h} />
            <GoesBlock id={view.id} rows={view.goesInto} />
          </>
        ),
      }}
    />
  );
}

function DecisionEdit({ view, handlers, inBuild, onClose }: TileEditDialogProps & { view: V<"decision"> }) {
  const head = useEditHead(view);
  const phone = useIsPhone();
  const { h, flush, discard } = useEditing(handlers, onClose, view);
  return (
    <AddDecisionDialog
      open
      onOpenChange={discard}
      inBuild={inBuild}
      codeTiles={view.codeTiles}
      stepChoices={view.stepChoices}
      current={view.draft}
      edit={{
        ...head,
        // The dialog reads its form into a `DecisionInput` (its own refusals are said inside it); Save writes it through `onDecision`.
        onSave: (input) => {
          h.onDecision?.(view.id, input);
          flush();
        },
        after: () => <RuntimeBlocks view={view} phone={phone} handlers={h} />,
      }}
    />
  );
}

/** SW-08 P1: a team's window is the Team progression; its agents are its first question, what only this window has is under More detail. */
function TeamEdit({ view, handlers, inBuild, onClose, openAt }: TileEditDialogProps & { view: V<"agent" | "team"> }) {
  const head = useEditHead(view);
  const phone = useIsPhone();
  const { h, flush, discard } = useEditing(handlers, onClose, view);
  return (
    <AddTeamDialog
      open
      start={openAt === "output" ? "finish" : openAt === "together" ? "together" : undefined}
      onOpenChange={discard}
      nextNumber={Number.parseInt(view.number, 10) || 1}
      inBuild={inBuild}
      current={teamCurrent(view)}
      agents={view.insideRows}
      canAddAgents={Boolean(handlers.onAddTeamAgents)}
      edit={{
        ...head,
        onSave: (input) => {
          saveTeam(view, input, h);
          flush();
        },
        after: () => (
          <>
            <Block noRule>
              <Suspense fallback={null}>
                <AgentRuntimeSection id={view.id} tree={view.deploymentTree ?? []} kind="team" phone={phone} harness={null} builtInCode={false} tools={[]} inTeam={false} onExtras={h.onExtras} onOpenTile={h.onSelect} onAddDeployment={h.onAddDeployment} />
              </Suspense>
              <TeamWorkFields id={view.id} tree={view.deploymentTree ?? []} phone={phone} onExtras={h.onExtras} exampleOnly />
            </Block>
            {inputs(view, h, phone, false)}
            <RuntimeBlocks view={view} phone={phone} handlers={h} />
          </>
        ),
      }}
    />
  );
}

function AgentEdit({ view, handlers, inBuild, onClose, openAt }: TileEditDialogProps & { view: V<"agent" | "team"> }) {
  const head = useEditHead(view);
  const phone = useIsPhone();
  const { h, flush, discard, waiting } = useEditing(handlers, onClose, view);
  const current = agentCurrent(view);
  // AG-01: a change to the setup makes a new version, once the save's own writes are in; a subagent is one run and has none.
  const versioned = view.kind === "agent" && view.version !== undefined;
  const [changedIn, setChangedIn] = useState<string | null>(null);
  // SW-07 P2: the Agent progression. When it starts and finishes, how many at once and its approvals are questions of their own;
  // what only this window has is under More detail on the review.
  const channels = view.deploymentTree ? runChannelsOf(deploymentTilesOf(view.deploymentTree)).map((channel) => ({ id: channel.id, name: channel.name })) : [];
  return (
    <AddAgentDialog
      open
      start={openAt === "output" ? "produced" : undefined}
      onOpenChange={discard}
      nextNumber={Number.parseInt(view.number, 10) || 1}
      inBuild={inBuild}
      current={current}
      inherited={{ session: view.sessionApproval ?? null, team: view.kind === "agent" ? (view.teamBehaviour ?? null) : null, channels }}
      edit={{
        ...head,
        slots: {
          changes: view.kind === "agent" && h.onAgentNotes ? <ChangesEachRoundField id={view.id} value={view.changesEachRound ?? ""} phone={phone} onCommit={(said) => h.onAgentNotes?.(view.id, { changesEachRound: said })} /> : undefined,
          memory: view.kind === "agent" && h.onAgentNotes ? <MemoryTidyField id={view.id} value={view.memoryTidy ?? ""} phone={phone} onCommit={(said) => h.onAgentNotes?.(view.id, { memoryTidy: said })} /> : undefined,
        },
        onSave: (input) => {
          saveAgent(view, input, h);
          if (versioned && waiting()) h.onAgentVersion?.(view.id, setupBefore(view, input), changedIn);
          flush();
        },
        after: (input) => (
          <>
            {view.kind === "agent" && h.onModelRun && asksHowRun(input.harness, input.model) ? <ModelRunFields id={view.id} run={view.modelRun ?? null} hosts={view.runHosts} phone={phone} onChange={(run) => h.onModelRun?.(view.id, run)} /> : null}
            {view.kind === "agent" ? <RouteEdit id={view.id} phone={phone} onExtras={h.onExtras} /> : null}
            {view.kind === "agent" ? <SubagentEdit id={view.id} phone={phone} onExtras={h.onExtras} /> : null}
            {/* SV-28: SV-27's and SV-28's fields take the window's inset, as a Block from modalRecipes. */}
            <Block>
              {/* SV-27 P5: framework, compatible models, model routing, sandbox, role, tool permissions, the Deployment line. Approvals are question 6. */}
              <Suspense fallback={null}>
              <AgentRuntimeSection
                id={view.id}
                tree={view.deploymentTree ?? []}
                kind={view.kind}
                phone={phone}
                harness={input.harness ?? null}
                builtInCode={!input.harness && input.builtInCode === true}
                tools={input.tools ?? []}
                inTeam={Boolean(view.parent)}
                onExtras={h.onExtras}
                onOpenTile={h.onSelect}
                onAddDeployment={h.onAddDeployment}
              />
              </Suspense>
              {/* SV-28 P5: a team's shared workspace and example run. */}
              {view.kind === "team" ? <TeamWorkFields id={view.id} tree={view.deploymentTree ?? []} phone={phone} onExtras={h.onExtras} /> : null}
            </Block>
            {versioned && h.onAgentVersion ? <VersionEdit view={view} phone={phone} changedIn={changedIn} onChangedIn={setChangedIn} onExtras={h.onExtras} /> : null}
            <InsideBlock label={view.inside} rows={view.insideRows} phone={phone} handlers={h} />
            {inputs(view, h, phone, false)}
            <RuntimeBlocks view={view} phone={phone} handlers={h} />
          </>
        ),
      }}
    />
  );
}

function ResultEdit({ view, handlers, inBuild, onClose }: TileEditDialogProps & { view: V<"result"> }) {
  const head = useEditHead(view);
  const phone = useIsPhone();
  const { h, flush, discard } = useEditing(handlers, onClose, view);
  return (
    <AddResultDialog
      open
      onOpenChange={discard}
      inBuild={inBuild}
      current={resultCurrent(view)}
      edit={{
        ...head,
        before: () => <SummaryRow id={view.id} value={view.summary} phone={phone} handlers={h} />,
        onSave: (input) => {
          saveResult(view, input, h);
          flush();
        },
        after: (input) => (
          <>
            {input.kind === "pictures" || view.pictures.length > 0 ? <PicturesBlock id={view.id} pictures={view.pictures} phone={phone} handlers={h} /> : null}
            {input.kind === "model" ? <TrainedBlock id={view.id} trainedOn={view.trained?.trainedOn ?? null} phone={phone} handlers={h} /> : null}
          </>
        ),
      }}
    />
  );
}

function SystemPromptEdit({ view, handlers, onClose }: TileEditDialogProps & { view: V<"system_prompt"> }) {
  const head = useEditHead(view);
  const phone = useIsPhone();
  const { h, flush, discard } = useEditing(handlers, onClose, view);
  return (
    <AddSystemPromptDialog
      open
      onOpenChange={discard}
      prompts={view.prompts}
      session={view.session}
      current={systemPromptCurrent(view)}
      edit={{
        ...head,
        onSave: (input) => {
          saveSystemPrompt(view, input, h);
          flush();
        },
        after: () => inputs(view, h, phone, false),
      }}
    />
  );
}

function RetrievalEdit({ view, handlers, onClose }: TileEditDialogProps & { view: V<"retrieval"> }) {
  const head = useEditHead(view);
  const phone = useIsPhone();
  const { h, flush, discard } = useEditing(handlers, onClose, view);
  return (
    <AddRetrievalDialog
      open
      onOpenChange={discard}
      current={retrievalCurrent(view)}
      edit={{
        ...head,
        onSave: (input) => {
          saveRetrieval(view, input, h);
          flush();
        },
        after: () => inputs(view, h, phone, false),
      }}
    />
  );
}

/** WD-07: the dataset window saves as you type, so it writes through the page's own handlers, one step of the build's history for each
    pause, and nothing waits for a Save: Escape loses nothing. What only the tile's window has (its inputs and outputs) writes the same way. */
function DatasetEdit({ view, handlers, onClose }: TileEditDialogProps & { view: V<"dataset"> }) {
  const head = useEditHead(view);
  const phone = useIsPhone();
  const history = useBuildHistoryContext();
  const live = useRef({ view, handlers, history });
  live.current = { view, handlers, history };
  const write = useCallback((patch: DatasetPatch) => {
    const { view: now, handlers: page, history: track } = live.current;
    const buffer = new WriteBuffer();
    saveDatasetPatch(now, patch, bufferedHandlers(page, buffer));
    const writes = buffer.drain();
    if (writes.length === 0) return;
    if (!track) {
      for (const run of writes) run();
      return;
    }
    void track.track(`Saved ${editTitle(now)}`, async () => {
      for (const run of writes) run();
    });
  }, []);
  return (
    <AddDatasetDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      current={datasetDraftOf(view)}
      edit={{ ...head, onChange: write, after: () => inputs(view, handlers, phone, false) }}
    />
  );
}

function RepoEdit({ view, handlers, inBuild, onClose }: TileEditDialogProps & { view: V<"repo"> }) {
  const head = useEditHead(view);
  const phone = useIsPhone();
  const { h, flush, discard } = useEditing(handlers, onClose, view);
  const current = repoCurrent(view);
  if (!current) return null;
  return (
    <AddRepoDialog
      open
      onOpenChange={discard}
      inBuild={inBuild}
      current={current}
      edit={{
        ...head,
        onSave: (input) => {
          saveRepo(view, input, h);
          flush();
        },
        after: () => inputs(view, h, phone, false),
      }}
    />
  );
}

/** The window for the selected tile, in edit mode. */
export function TileEditDialog(props: TileEditDialogProps) {
  const { view, steps, groups, names, outputs, onNavigate } = props;
  const place = useMemo(() => ({ steps, groups, names, onNavigate }), [steps, groups, names, onNavigate]);
  const edges = useMemo(() => ({ steps, names, outputs, groups }), [steps, names, outputs, groups]);
  const id = view && "id" in view ? view.id : null;
  /** RT-07: the step's route, for the model fields inside the forms. */
  const route = useMemo(() => {
    const step = steps && id ? windowOrder(steps).find((candidate) => candidate.id === id) : undefined;
    return step && steps ? routeOf(step, { steps, groups: groups ?? [], names }) : undefined;
  }, [steps, groups, names, id]);
  if (!view) return null;
  return (
    <EditPlace.Provider value={place}>
      <EditEdges.Provider value={edges}>
        <ModelRoute.Provider value={route}>
          <TileEditWindow {...props} view={view} />
        </ModelRoute.Provider>
      </EditEdges.Provider>
    </EditPlace.Provider>
  );
}

function TileEditWindow(props: TileEditDialogProps & { view: DetailsView }) {
  const { view } = props;
  // `key` gives each tile (and each opening) its own buffer and its own starting values.
  const key = `${view.kind}:${"id" in view ? view.id : view.key}`;
  switch (view.kind) {
    case "session":
      return <SessionDialog key={key} view={view} handlers={props.handlers} inBuild={props.inBuild} onClose={props.onClose} />;
    case "tool":
      return <ToolEdit key={key} {...props} view={view} />;
    case "manual":
      return <ManualEdit key={key} {...props} view={view} />;
    case "code":
      return <CodeEdit key={key} {...props} view={view} />;
    case "check":
      return <CheckEdit key={key} {...props} view={view} />;
    case "decision":
      return <DecisionEdit key={key} {...props} view={view} />;
    case "agent":
      return <AgentEdit key={key} {...props} view={view} />;
    case "team":
      return <TeamEdit key={key} {...props} view={view} />;
    case "result":
      return <ResultEdit key={key} {...props} view={view} />;
    case "system_prompt":
      return <SystemPromptEdit key={key} {...props} view={view} />;
    case "dataset":
      return <DatasetEdit key={key} {...props} view={view} />;
    case "retrieval":
      return <RetrievalEdit key={key} {...props} view={view} />;
    case "repo":
      return <RepoEdit key={key} {...props} view={view} />;
    default:
      return null;
  }
}
