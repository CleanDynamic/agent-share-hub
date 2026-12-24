/* CA-18 P2, SW-06 P2: a session's own window, the Session progression.

   A session is not a tile, but it is changed the same way: opened by Edit in its Details, by a double click on its head, and by
   "Edit session…" in its menu. Since SW-06 it asks one question per screen (`ProgressionWindow`), in this order: Which harness?,
   Which model?, Where did it work?, What could it do without asking?, What was set up first?, What was it for?, and Time,
   tokens and cost; then the review. Everything else it holds (the date, the trace link, messages and compactions, output links,
   human review, method, started with, own copy, ran alongside, and the prompts shared) is under More detail on the review.
   Labels, options and stored keys are the ones the window had. A session that already holds answers, or came from an import,
   opens on the review.

   Every save goes through the handler Details used for it (`onSessionTool`, `onSessionMeta`, `onSessionGoal`, `onSessionExtras`,
   `onSessionTogether`, `onNotShared`, `onToggleSessionPrompt`), held back until Save (`WriteBuffer`); Cancel and Escape write
   nothing, and Skip puts its screen back as it opened. "Add to setup" opens the file picker at once, as it always did: it adds
   files, it is not a draft.

   SW-09: a session being added (it holds nothing yet), with Describe it on, first offers a description that fills these
   answers; the description is kept as the session's note (`note` in its extras).

   Built from `modalRecipes` (lookRules holds this file to it); the fields that are not the recipes' own (the cost fields, the
   command it started with, the menu of sessions it ran beside) are the ones Details had, drawn as they always were. */

import { HARNESS_COPY, NO_HARNESS } from "@/lib/build/harnessWords";
import { LoadingRegion } from "@/components/brand/Skeleton";
import { LoadingBlocks } from "./LoadingBlocks";
import { SESSION_PROMPT_ROWS } from "./loadingBlocks";
import { useMemo, useState } from "react";

import { Checkbox } from "@/components/brand/Checkbox";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { GOAL_CONDITION_MAX, GOAL_TURNS_MAX, GOAL_TURNS_MIN, TARGET_METRIC_MAX, TARGET_UNIT_MAX, type GoalTarget, type SessionGoal } from "@/lib/build/making";
import { isIsoDay } from "@/lib/build/graph";
import { environmentLine, isolationOf, proposedAccess } from "@/lib/build/sessionAccess";
import { PLUGIN_CONTAINS, PLUGIN_CONTAINS_LABEL, PLUGIN_INSTALL_MAX, PLUGIN_NAME_MAX, PLUGIN_SOURCE_MAX, SETUP_KIND_LABEL, pluginRefusal, type PluginContains, type SetupPlugin } from "@/lib/build/setup";
import { FACTS_COPY, modelWithId, type SessionExtras } from "@/lib/build/sessionFacts";
import { APPROVAL_MODES, APPROVALS_COPY, type ApprovalMode } from "@/lib/build/agentFields";
import { approvalLabel, approvalNote } from "@/lib/build/harnessMap";
import { modelLabel, normaliseModel } from "@/lib/models/registry";
import { describedModel, foundOption, foundText, preparedDescription, type DescribeCall, type Found } from "@/lib/build/describeIt";
import { ENVIRONMENTS, ISOLATIONS } from "@/lib/build/sessionAccess";
import { SESSION_EFFORTS } from "@/lib/build/tileExtras";
import { toolFor } from "@/lib/tools/registry";

import { ChoiceRows } from "./ChoiceRows";
import type { DetailsHandlers, SessionView } from "./DetailsPanel";
import { WriteBuffer } from "./editBuffer";
import { bufferedHandlers } from "./editHandlers";
import { useBuildHistoryContext } from "./useBuildHistory";
import { BODY_TEXT, Block, BlockHead, FieldArea, FieldInput, Hint, Inline, LabelText, NARROW, PANEL_LIST, RecipeButton, Row, SegmentedField, TextLink } from "./modalRecipes";
import { OptionalField, OptionalSection, summaryOf } from "./OptionalSection";
import { ProgressionWindow, type ProgressionScreen } from "./ProgressionWindow";
import { PROGRESSION_COPY } from "./progressionModel";
import {
  AccessControl,
  CompactionsControl,
  CostControl,
  EXTRAS_COPY,
  EnvironmentControl,
  EffortControl,
  ModelIdControl,
  MessagesControl,
  OutputsControl,
  ReviewControl,
  MethodControl,
  IsolationControl,
  OwnCopyControl,
  StartedWithControl,
  TimeControl,
  TogetherControl,
  TokensControl,
  TraceControl,
  accessHeld,
  compactionsHeld,
  costHeld,
  effortHeld,
  messagesHeld,
  methodHeld,
  outputsHeld,
  reviewHeld,
  timeHeld,
  togetherHeld,
} from "./SessionExtrasFields";
import { ModelPicker } from "./ModelPicker";
import { ToolPicker } from "./ToolPicker";
import { PICKER_JOBS } from "./toolPickerModel";
import { useFlushWhenSessionInQuestion } from "./useFlushWhenSessionInQuestion";
import { PageState } from "@/components/pagestate/PageState";
import { readOf } from "@/components/pagestate/pageStateModel";

/** What PageState logs for a session's prompts: the read's own error is reported by the query cache. */
const PROMPTS_FAILED = { name: "PromptsError", message: "a session's prompts did not load" };

export const SESSION_DIALOG_COPY = {
  /** Synth 09: the session by its number alone; its harness is a field inside. */
  title: (n: number, _tool?: string) => `Session ${n}`,
  /** SV-27 P1: the session's harness (`sessions_meta[key].tool`, key unchanged). */
  app: HARNESS_COPY.label,
  noApp: NO_HARNESS,
  model: "Model",
  notNamed: "Not named",
  /** SW-01 P1: the session's approvals, the agent's modes with the harness's own name for each. */
  approvals: APPROVALS_COPY.label,
  approvalsNotSaid: APPROVALS_COPY.notSaid,
  date: "Date",
  dateHint: "2026-10-12",
  badDate: "Format: 2026-10-12",
  notDated: "Not dated",
  goal: "Worked until",
  condition: "The condition",
  conditionHint: "the tests pass and the page loads",
  atMost: "At most",
  turns: "turns",
  reached: "Outcome",
  tookTurns: "Reached in",
  removeGoal: "Remove goal",
  /** SV-30 P2. */
  target: "Measurable target",
  metric: "Metric",
  unit: "Unit",
  baseline: "Baseline",
  targetValue: "Target",
  achieved: "Result",
  makersFigure: "Builder's figure",
  fromRun: "Measured",
  badTarget: "Metric, baseline and target are needed, and the numbers are numbers.",
  badTurns: `Turns: whole number, ${GOAL_TURNS_MIN} to ${GOAL_TURNS_MAX}`,
  setup: "Setup",
  addToSetup: "Add to setup",
  notShared: "Not shared",
  keepToMyself: "Keep private",
  prompts: "Prompts shared",
  promptsIn: (inBuild: number, total: number | null) => (total === null ? `${inBuild}` : `${inBuild} of ${total}`),
  /** SW-06 P2: the Session progression's questions, in their order. */
  questions: {
    harness: "Which harness?",
    model: "Which model?",
    where: "Where did it work?",
    approvals: "What could it do without asking?",
    setup: "What was set up first?",
    goal: "What was it for?",
    goalHelp: "The goal, and how it ended.",
    cost: "Time, tokens and cost",
  },
  /** The fold on the review that holds everything else, and the access grid's on the approvals screen. */
  moreDetail: "More detail",
  /** SW-06a P3: the approvals screen's fold for a build that holds no access yet. */
  addAccess: "Add access details",
  access: "Access",
  setupAnswer: (names: readonly string[]) => names.join(", "),
  minutes: (minutes: string) => `${minutes} minutes`,
} as const;

const REACHED = [
  { value: "reached", label: "Reached" },
  { value: "limit", label: "Stopped at the limit" },
  { value: "me", label: "Stopped by the builder" },
] as const;

/** A whole number of turns, 1 to 500, undefined for blank, null for anything else. */
const turnsOf = (value: string): number | undefined | null => {
  const said = value.trim();
  if (!said) return undefined;
  const n = Number(said);
  return Number.isInteger(n) && n >= GOAL_TURNS_MIN && n <= GOAL_TURNS_MAX ? n : null;
};

/** A number as typed, undefined for blank, null for anything that is not one. */
const numberField = (value: string): number | undefined | null => {
  const said = value.trim().replace(/,/g, "");
  if (!said) return undefined;
  const n = Number(said);
  return Number.isFinite(n) ? n : null;
};

/** SV-30 P2: the goal's metric, where it started, the value to reach and what it reached. Saved when the first three are whole. */
function TargetFields({ phone, goal, onChange }: { phone: boolean; goal: SessionGoal; onChange: (target: GoalTarget | undefined) => void }) {
  const [draft, setDraft] = useState({ metric: goal.target?.metric ?? "", unit: goal.target?.unit ?? "", baseline: goal.target ? String(goal.target.baseline) : "", target: goal.target ? String(goal.target.target) : "", achieved: goal.target?.achieved !== undefined ? String(goal.target.achieved) : "" });
  const [wrong, setWrong] = useState(false);
  const commit = (next: typeof draft) => {
    setDraft(next);
    if (!next.metric.trim() && !next.baseline.trim() && !next.target.trim() && !next.achieved.trim()) {
      setWrong(false);
      if (goal.target) onChange(undefined);
      return;
    }
    const baseline = numberField(next.baseline);
    const target = numberField(next.target);
    const achieved = numberField(next.achieved);
    const whole = next.metric.trim() && baseline !== undefined && baseline !== null && target !== undefined && target !== null && achieved !== null;
    setWrong(!whole);
    if (!whole) return;
    onChange({ metric: next.metric.trim(), ...(next.unit.trim() ? { unit: next.unit.trim() } : null), baseline, target, ...(achieved !== undefined ? { achieved } : null), source: goal.target?.source ?? "maker" });
  };
  const field = (key: keyof typeof draft, label: string, max: number, width: number, mono?: boolean) => (
    <Inline>
      <LabelText>{label}</LabelText>
      <FieldInput phone={phone} mono={mono} width={width} aria-label={`${SESSION_DIALOG_COPY.target}: ${label}`} maxLength={max} value={draft[key]} onChange={(event) => setDraft((now) => ({ ...now, [key]: event.target.value }))} onBlur={() => commit(draft)} />
    </Inline>
  );
  return (
    <div role="group" aria-label={SESSION_DIALOG_COPY.target} data-testid="goal-target" style={PANEL_LIST}>
      <LabelText>{SESSION_DIALOG_COPY.target}</LabelText>
      {field("metric", SESSION_DIALOG_COPY.metric, TARGET_METRIC_MAX, 160)}
      {field("unit", SESSION_DIALOG_COPY.unit, TARGET_UNIT_MAX, NARROW.count, true)}
      {field("baseline", SESSION_DIALOG_COPY.baseline, 12, NARROW.count, true)}
      {field("target", SESSION_DIALOG_COPY.targetValue, 12, NARROW.count, true)}
      {field("achieved", SESSION_DIALOG_COPY.achieved, 12, NARROW.count, true)}
      {goal.target ? <Hint>{goal.target.source === "run" ? SESSION_DIALOG_COPY.fromRun : SESSION_DIALOG_COPY.makersFigure}</Hint> : null}
      {wrong ? <Hint>{SESSION_DIALOG_COPY.badTarget}</Hint> : null}
    </div>
  );
}

/** SV-30 P5: a plugin by its install line. Its name, where it comes from, what it bundles, and the line exactly as the maker has it. */
function PluginForm({ phone, onAdd }: { phone: boolean; onAdd: (plugin: { name: string } & SetupPlugin) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [source, setSource] = useState("");
  const [install, setInstall] = useState("");
  const [contains, setContains] = useState<PluginContains[]>([]);
  const why = pluginRefusal({ name, source, install, contains });
  if (!open)
    return (
      <Inline>
        <RecipeButton small phone={phone} onClick={() => setOpen(true)}>
          Add a plugin
        </RecipeButton>
      </Inline>
    );
  return (
    <div role="group" aria-label="Add a plugin" data-testid="plugin-form" style={PANEL_LIST}>
      <Inline>
        <LabelText>Name</LabelText>
        <FieldInput phone={phone} width={200} aria-label="Plugin name" maxLength={PLUGIN_NAME_MAX} value={name} onChange={(event) => setName(event.target.value)} />
      </Inline>
      <Inline>
        <LabelText>Source</LabelText>
        <FieldInput phone={phone} width={260} aria-label="Plugin source" maxLength={PLUGIN_SOURCE_MAX} placeholder="A marketplace name or a repository address" value={source} onChange={(event) => setSource(event.target.value)} />
      </Inline>
      <div role="group" aria-label="Plugin contains" style={PANEL_LIST}>
        {PLUGIN_CONTAINS.map((part) => (
          <label key={part} style={BODY_TEXT}>
            <Inline>
              <Checkbox checked={contains.includes(part)} onChange={(event) => setContains((now) => (event.target.checked ? [...now, part] : now.filter((other) => other !== part)))} />
              {PLUGIN_CONTAINS_LABEL[part]}
            </Inline>
          </label>
        ))}
      </div>
      <Inline>
        <LabelText>Install line</LabelText>
        <FieldInput phone={phone} mono width={300} aria-label="Plugin install line" maxLength={PLUGIN_INSTALL_MAX} placeholder="e.g. /plugin install review-kit@acme" value={install} onChange={(event) => setInstall(event.target.value)} />
      </Inline>
      <Inline>
        <RecipeButton
          small
          phone={phone}
          disabled={why !== null}
          onClick={() => {
            onAdd({ name: name.trim(), source: source.trim(), contains, install });
            setOpen(false);
            setName("");
            setSource("");
            setInstall("");
            setContains([]);
          }}
        >
          Add plugin
        </RecipeButton>
        <RecipeButton small phone={phone} onClick={() => setOpen(false)}>
          Cancel
        </RecipeButton>
      </Inline>
    </div>
  );
}

export interface SessionDialogProps {
  view: SessionView | null;
  handlers: DetailsHandlers;
  inBuild?: readonly string[];
  onClose: () => void;
  /** A dev page's screen to open on: a question's id ("where") or "review". */
  start?: string | null;
  /** SW-09: the call Describe it makes; a dev page passes a fake. Default: `describe-step`. */
  describeCall?: DescribeCall;
}

/** SW-06 P2: what a screen holds when it opens, put back by Skip. */
interface Held {
  buffer: ReturnType<WriteBuffer["copy"]>;
  tool: string | null;
  extras: SessionExtras;
  goal: SessionGoal | null;
  date: string;
  wrongDate: boolean;
  wrongTurns: boolean;
  notShared: ReadonlySet<string>;
  shared: Record<number, boolean>;
  model: string | null;
  modelPicked: boolean;
}

/** A harness as the review says it: its name in the tools list, or as it was typed. */
const harnessName = (tool: string | null): string | null => (tool ? (toolFor(tool)?.name ?? tool) : null);

function Form({ view, handlers, inBuild, start, onClose, describeCall }: Omit<SessionDialogProps, "view"> & { view: SessionView }) {
  const phone = useIsPhone();
  const [buffer] = useState(() => new WriteBuffer());
  const h = useMemo(() => bufferedHandlers(handlers, buffer), [handlers, buffer]);
  const key = view.key;

  /** The harness as chosen here: a session made here, or one whose client names none; else the one it came with. */
  const [tool, setTool] = useState<string | null>(view.editable ? view.editable.tool : view.pickTool ? view.pickTool.value : view.tool);
  const [extras, setExtras] = useState<SessionExtras>(view.extras ?? {});
  const [goal, setGoal] = useState<SessionGoal | null>(view.goal ?? null);
  const [date, setDate] = useState(view.editable?.date ?? view.date);
  const [wrongDate, setWrongDate] = useState(false);
  const [wrongTurns, setWrongTurns] = useState(false);
  const [notShared, setNotShared] = useState<ReadonlySet<string>>(new Set((view.setup ?? []).filter((row) => row.notShared).map((row) => row.id)));
  const [shared, setShared] = useState<Record<number, boolean>>(Object.fromEntries(view.checklist.map((row) => [row.ordinal, row.stepId !== null])));
  /** SW-06a P1: the session's model as chosen here, and whether the builder has picked one over what it came with. */
  const [chosenModel, setChosenModel] = useState<string | null>(view.model ? modelLabel(view.model) : null);
  const [modelPicked, setModelPicked] = useState(Boolean(view.ownModel));
  const editableMeta = Boolean(view.editable && h.onSessionMeta);
  /** It came from an import: what the import gave says so on the review. */
  const imported = !view.editable;
  /** SW-09: the builder's description, kept as the session's note on Save. */
  const [description, setDescription] = useState("");

  const saveExtras = (next: SessionExtras) => {
    setExtras(next);
    h.onSessionExtras?.(key, next);
  };
  const saveGoal = (change: Partial<SessionGoal>) => {
    const next = { condition: goal?.condition ?? "", ...goal, ...change };
    setGoal(next);
    if (next.condition.trim()) h.onSessionGoal?.(key, next);
  };
  const turns = (field: "atMost" | "turns") => (value: string) => {
    const n = turnsOf(value);
    setWrongTurns(n === null);
    if (n !== null) saveGoal({ [field]: n });
  };

  const close = () => {
    buffer.clear();
    onClose();
  };
  const history = useBuildHistoryContext();
  /* G22: the session went into question with edits queued here: they are written now, into the held line, so none is lost.
     The window stays open; Save writes whatever is queued after. */
  useFlushWhenSessionInQuestion(() => {
    if (buffer.size > 0) buffer.flush();
  });
  const submit = () => {
    // SW-09: the description is the session's note, written with the rest of Save.
    const note = preparedDescription(description).text;
    if (note && h.onSessionExtras) h.onSessionExtras(key, { ...extras, note });
    // CA-20 P5: Save is one step of the build's history, however many writes it makes.
    if (history && buffer.size > 0) {
      const writes = buffer.drain();
      void history.track(`Saved Session ${view.number}`, async () => {
        for (const run of writes) run();
      });
    } else buffer.flush();
    onClose();
  };

  const snapshot = (): Held => ({ buffer: buffer.copy(), tool, extras, goal, date, wrongDate, wrongTurns, notShared, shared, model: chosenModel, modelPicked });
  const restore = (held: Held) => {
    buffer.restore(held.buffer);
    setTool(held.tool);
    setExtras(held.extras);
    setGoal(held.goal);
    setDate(held.date);
    setWrongDate(held.wrongDate);
    setWrongTurns(held.wrongTurns);
    setNotShared(held.notShared);
    setShared(held.shared);
    setChosenModel(held.model);
    setModelPicked(held.modelPicked);
  };

  const setup = view.setup ?? [];
  const model = modelWithId(chosenModel, extras.model_id);
  const note = extras.approval_mode ? approvalNote(extras.approval_mode, tool) : null;

  const questions: ProgressionScreen<SessionExtras>[] = [
    {
      id: "harness",
      title: SESSION_DIALOG_COPY.questions.harness,
      required: true,
      answer: harnessName(tool),
      answered: tool !== null && tool !== "",
      source: imported && !view.pickTool ? PROGRESSION_COPY.fromImport : null,
      render: () => (
        <Row id={`${key}-app`} label={SESSION_DIALOG_COPY.app} group phone={phone} noRule>
          {view.editable && h.onSessionMeta ? (
            <ToolPicker
              label={SESSION_DIALOG_COPY.app}
              value={tool}
              inBuild={inBuild ?? []}
              allowNone
              noneLabel={SESSION_DIALOG_COPY.noApp}
              phone={phone}
              jobs={PICKER_JOBS.session}
              field
              onChange={(next) => {
                setTool(next);
                h.onSessionMeta?.(key, { tool: next });
              }}
            />
          ) : view.pickTool && h.onSessionTool ? (
            <ToolPicker
              label={SESSION_DIALOG_COPY.app}
              value={tool}
              inBuild={inBuild ?? []}
              allowNone
              phone={phone}
              jobs={PICKER_JOBS.session}
              field
              onChange={(next) => {
                setTool(next);
                h.onSessionTool?.(key, next);
              }}
            />
          ) : (
            <span style={BODY_TEXT}>{view.tool}</span>
          )}
        </Row>
      ),
    },
    {
      id: "model",
      title: SESSION_DIALOG_COPY.questions.model,
      answer: summaryOf(model, effortHeld(extras)),
      // SW-06a P1: an imported model says so until the builder picks another.
      source: imported && chosenModel && !modelPicked ? PROGRESSION_COPY.fromImport : null,
      render: () => (
        <>
          <Row id={`${key}-model`} label={SESSION_DIALOG_COPY.model} group phone={phone} noRule>
            {h.onSessionMeta ? (
              <ModelPicker
                tool={tool}
                value={chosenModel}
                anyWithoutTool
                field
                /* An import's model can be changed, not taken away: with none picked it is the import's again. */
                allowNone={!imported}
                phone={phone}
                onChange={(next) => {
                  setChosenModel(next);
                  setModelPicked(true);
                  h.onSessionMeta?.(key, { model: next });
                }}
              />
            ) : (
              <span style={BODY_TEXT}>{chosenModel ?? SESSION_DIALOG_COPY.notNamed}</span>
            )}
          </Row>
          {h.onSessionExtras ? (
            <Block label={EXTRAS_COPY.modelId}>
              <ModelIdControl id={key} extras={extras} phone={phone} onChange={saveExtras} />
            </Block>
          ) : null}
          {h.onSessionExtras ? (
            <Block label={EXTRAS_COPY.effort}>
              <BlockHead label={EXTRAS_COPY.effort} />
              <EffortControl id={key} extras={extras} phone={phone} onChange={saveExtras} />
            </Block>
          ) : null}
        </>
      ),
    },
    {
      id: "where",
      title: SESSION_DIALOG_COPY.questions.where,
      answer: environmentLine(extras),
      render: () => (
        <Block label={SESSION_DIALOG_COPY.questions.where} noRule>
          <EnvironmentControl id={key} extras={extras} phone={phone} progressive onChange={saveExtras} />
        </Block>
      ),
    },
    {
      id: "approvals",
      title: SESSION_DIALOG_COPY.questions.approvals,
      answer: extras.approval_mode ? approvalLabel(extras.approval_mode, tool) : null,
      render: () => (
        <>
          <Block label={SESSION_DIALOG_COPY.approvals} noRule>
            <ChoiceRows<ApprovalMode | "not-said">
              label={SESSION_DIALOG_COPY.approvals}
              name={`${key}-approvals`}
              phone={phone}
              value={extras.approval_mode ?? "not-said"}
              rows={[
                ...APPROVAL_MODES.map((mode) => ({ value: mode, label: approvalLabel(mode, tool), ...(mode === extras.approval_mode && note ? { line: note } : null) })),
                { value: "not-said" as const, label: SESSION_DIALOG_COPY.approvalsNotSaid },
              ]}
              onChange={(mode) => saveExtras({ ...extras, approval_mode: mode === "not-said" ? undefined : mode })}
            />
          </Block>
          {/* SW-06a P3: every build can say what it could reach, folded. A build with none yet reads "Add access details". */}
          <OptionalSection heading={view.extras?.access?.length ? SESSION_DIALOG_COPY.moreDetail : SESSION_DIALOG_COPY.addAccess} folded scopeKey={`session-access-${key}`}>
            <OptionalField name={SESSION_DIALOG_COPY.access} summary={accessHeld(extras)} phone={phone}>
              <AccessControl id={key} extras={extras} proposed={proposedAccess(setup.filter((row) => row.kind === SETUP_KIND_LABEL.server).map((row) => row.name))} phone={phone} onChange={saveExtras} />
            </OptionalField>
          </OptionalSection>
        </>
      ),
    },
    {
      id: "setup",
      title: SESSION_DIALOG_COPY.questions.setup,
      answer: setup.length > 0 ? SESSION_DIALOG_COPY.setupAnswer(setup.map((row) => row.name)) : null,
      source: imported && setup.length > 0 ? PROGRESSION_COPY.fromImport : null,
      render: () => (
        <Block label={SESSION_DIALOG_COPY.setup} testId="session-setup" noRule>
          <BlockHead label={SESSION_DIALOG_COPY.setup} count={setup.length || undefined} />
          <div style={PANEL_LIST}>
            {setup.map((row) => (
              <Inline key={row.id}>
                <LabelText>{row.kind}</LabelText>
                <span style={BODY_TEXT}>{row.name}</span>
                {notShared.has(row.id) ? (
                  <Hint>{SESSION_DIALOG_COPY.notShared}</Hint>
                ) : h.onNotShared ? (
                  <TextLink
                    phone={phone}
                    aria-label={`${SESSION_DIALOG_COPY.keepToMyself}: ${row.name}`}
                    onClick={() => {
                      setNotShared((now) => new Set([...now, row.id]));
                      h.onNotShared?.(row.id);
                    }}
                  >
                    {SESSION_DIALOG_COPY.keepToMyself}
                  </TextLink>
                ) : null}
              </Inline>
            ))}
          </div>
          {handlers.onAddToSetup ? (
            <Inline>
              <RecipeButton small phone={phone} onClick={() => handlers.onAddToSetup?.(key)}>
                {SESSION_DIALOG_COPY.addToSetup}
              </RecipeButton>
            </Inline>
          ) : null}
          {handlers.onAddPlugin ? <PluginForm phone={phone} onAdd={(plugin) => handlers.onAddPlugin?.(key, plugin)} /> : null}
        </Block>
      ),
    },
    {
      id: "goal",
      title: SESSION_DIALOG_COPY.questions.goal,
      help: SESSION_DIALOG_COPY.questions.goalHelp,
      answer: goal?.condition.trim() ? summaryOf(goal.condition, goal.reached ? REACHED.find((row) => row.value === goal.reached)?.label : null) : null,
      render: () => (
        <Block label={SESSION_DIALOG_COPY.goal} testId="session-goal" noRule>
          <BlockHead label={SESSION_DIALOG_COPY.goal} htmlFor={`${key}-goal`} count={`${(goal?.condition ?? "").length} / ${GOAL_CONDITION_MAX}`}>
            {goal ? (
              <TextLink
                phone={phone}
                onClick={() => {
                  setGoal(null);
                  h.onSessionGoal?.(key, null);
                }}
              >
                {SESSION_DIALOG_COPY.removeGoal}
              </TextLink>
            ) : null}
          </BlockHead>
          <FieldArea phone={phone} id={`${key}-goal`} rows={2} maxLength={GOAL_CONDITION_MAX} aria-label={SESSION_DIALOG_COPY.condition} value={goal?.condition ?? ""} placeholder={SESSION_DIALOG_COPY.conditionHint} onChange={(event) => setGoal((now) => ({ ...now, condition: event.target.value }))} onBlur={(event) => event.target.value.trim() !== (view.goal?.condition ?? "") && saveGoal({ condition: event.target.value.trim() })} />
          <Inline>
            <LabelText>{SESSION_DIALOG_COPY.atMost}</LabelText>
            <FieldInput phone={phone} mono width={NARROW.count} aria-label={SESSION_DIALOG_COPY.atMost} maxLength={3} defaultValue={goal?.atMost ? String(goal.atMost) : ""} onBlur={(event) => turns("atMost")(event.target.value)} />
            <LabelText>{SESSION_DIALOG_COPY.turns}</LabelText>
          </Inline>
          {goal ? (
            <>
              <SegmentedField<"reached" | "limit" | "me"> label={SESSION_DIALOG_COPY.reached} phone={phone} value={goal.reached ?? null} items={REACHED.map((row) => ({ ...row }))} onChange={(reached) => saveGoal({ reached, ...(reached === "reached" ? null : { turns: undefined }) })} />
              {goal.reached === "reached" ? (
                <Inline>
                  <LabelText>{SESSION_DIALOG_COPY.tookTurns}</LabelText>
                  <FieldInput phone={phone} mono width={NARROW.count} aria-label={SESSION_DIALOG_COPY.tookTurns} maxLength={3} defaultValue={goal.turns ? String(goal.turns) : ""} onBlur={(event) => turns("turns")(event.target.value)} />
                  <LabelText>{SESSION_DIALOG_COPY.turns}</LabelText>
                </Inline>
              ) : null}
            </>
          ) : null}
          {goal ? <TargetFields phone={phone} goal={goal} onChange={(target) => saveGoal({ target })} /> : null}
          {wrongTurns ? <Hint>{SESSION_DIALOG_COPY.badTurns}</Hint> : null}
        </Block>
      ),
    },
    {
      id: "cost",
      title: SESSION_DIALOG_COPY.questions.cost,
      answer: summaryOf(timeHeld(extras) ? SESSION_DIALOG_COPY.minutes(timeHeld(extras) as string) : null, extras.tokens !== undefined ? FACTS_COPY.tokens(extras.tokens) : null, costHeld(extras)),
      render: () => (
        <>
          <Block label={EXTRAS_COPY.time} noRule>
            <BlockHead label={EXTRAS_COPY.time} />
            <TimeControl id={key} extras={extras} phone={phone} onChange={saveExtras} />
          </Block>
          <Block label={EXTRAS_COPY.tokens}>
            <BlockHead label={EXTRAS_COPY.tokens} />
            <TokensControl id={key} extras={extras} phone={phone} onChange={saveExtras} />
          </Block>
          <Block label={EXTRAS_COPY.cost}>
            <BlockHead label={EXTRAS_COPY.cost} />
            <CostControl id={key} extras={extras} phone={phone} onChange={saveExtras} />
          </Block>
        </>
      ),
    },
  ].filter((question) => {
    // A question with nothing to change and nothing to say is not asked.
    if (question.id === "harness" || question.id === "model") return true;
    if (question.id === "setup") return setup.length > 0 || Boolean(handlers.onAddToSetup) || Boolean(handlers.onAddPlugin);
    if (question.id === "goal") return Boolean(h.onSessionGoal);
    return Boolean(h.onSessionExtras);
  });

  /** It already holds answers, or came from an import: it opens on the review. */
  const held = imported || Boolean(view.editable?.tool) || Object.keys(view.extras ?? {}).length > 0 || Boolean(view.goal) || setup.length > 0;

  /** SW-09: found answers into the controls, written on Save as the builder's own; the questions they answered. */
  const applyFound = (found: Found): string[] => {
    const ids: string[] = [];
    const harnessSaid = foundText(found, "harness");
    const harness = harnessSaid && editableMeta ? (toolFor(harnessSaid)?.id ?? harnessSaid) : tool;
    if (harnessSaid && editableMeta) {
      setTool(harness);
      h.onSessionMeta?.(key, { tool: harness });
      ids.push("harness");
    }
    const said = describedModel(harness, foundText(found, "model"));
    const model = said ? (normaliseModel(said)?.name ?? said) : null;
    if (model && h.onSessionMeta) {
      setChosenModel(model);
      setModelPicked(true);
      h.onSessionMeta(key, { model });
    }
    const effort = foundOption(found, "effort", SESSION_EFFORTS);
    const environment = foundOption(found, "environment", ENVIRONMENTS);
    const isolation = foundOption(found, "isolation", ISOLATIONS);
    const approval = foundOption(found, "approval_mode", APPROVAL_MODES);
    if (h.onSessionExtras && (effort || environment || isolation || approval)) {
      saveExtras({ ...extras, ...(effort ? { effort } : null), ...(environment ? { environment } : null), ...(isolation ? { isolation } : null), ...(approval ? { approval_mode: approval } : null) });
      if (environment || isolation) ids.push("where");
      if (approval) ids.push("approvals");
    }
    if ((model && h.onSessionMeta) || (effort && h.onSessionExtras)) ids.push("model");
    const goalSaid = foundText(found, "goal");
    if (goalSaid && h.onSessionGoal) {
      saveGoal({ condition: goalSaid.slice(0, GOAL_CONDITION_MAX) });
      ids.push("goal");
    }
    return ids;
  };

  /* Everything else the window holds, folded under More detail on the review, saved with the same keys. */
  const more = (
    <>
      <OptionalField name={SESSION_DIALOG_COPY.date} summary={date || null} phone={phone}>
        {editableMeta ? (
          <>
            <FieldInput
              phone={phone}
              mono
              width={NARROW.date}
              id={`${key}-date`}
              aria-label={SESSION_DIALOG_COPY.date}
              value={date}
              maxLength={10}
              placeholder={SESSION_DIALOG_COPY.dateHint}
              /* Prompt 24: the phone's own date picker (its value is the same 2026-10-12); a pick saves as a blur would. */
              type={phone ? "date" : "text"}
              onChange={(event) => {
                setDate(event.target.value);
                const day = event.target.value.trim();
                if (phone && isIsoDay(day) && day !== (view.editable?.date ?? "")) {
                  setWrongDate(false);
                  h.onSessionMeta?.(key, { date: day });
                }
              }}
              onBlur={() => {
                const day = date.trim();
                const ok = isIsoDay(day);
                setWrongDate(day !== "" && !ok);
                if (ok && day !== (view.editable?.date ?? "")) h.onSessionMeta?.(key, { date: day });
              }}
            />
            {wrongDate ? <Hint>{SESSION_DIALOG_COPY.badDate}</Hint> : null}
          </>
        ) : (
          <span style={BODY_TEXT}>{view.date || SESSION_DIALOG_COPY.notDated}</span>
        )}
      </OptionalField>
      {/* SW-06a P3: what it could reach, listed only when something is filled in. */}
      {h.onSessionExtras && extras.access?.length ? (
        <OptionalField name={SESSION_DIALOG_COPY.access} summary={accessHeld(extras)} phone={phone}>
          <AccessControl id={`${key}-review`} extras={extras} proposed={proposedAccess(setup.filter((row) => row.kind === SETUP_KIND_LABEL.server).map((row) => row.name))} phone={phone} onChange={saveExtras} />
        </OptionalField>
      ) : null}
      {h.onSessionExtras ? (
        <OptionalField name={EXTRAS_COPY.trace} description={EXTRAS_COPY.traceHint} summary={extras.traceUrl ?? null} phone={phone}>
          <TraceControl id={key} extras={extras} phone={phone} onChange={saveExtras} />
        </OptionalField>
      ) : null}
      {h.onSessionExtras ? (
        <OptionalField name="Messages" summary={messagesHeld(extras, view.run)} phone={phone}>
          <MessagesControl id={key} extras={extras} run={view.run} phone={phone} onChange={saveExtras} />
        </OptionalField>
      ) : null}
      {h.onSessionExtras ? (
        <OptionalField name="Compactions" summary={compactionsHeld(extras, view.run)} phone={phone}>
          <CompactionsControl id={key} extras={extras} run={view.run} phone={phone} onChange={saveExtras} />
        </OptionalField>
      ) : null}
      {h.onSessionExtras ? (
        <OptionalField name="Output links" summary={outputsHeld(extras)} phone={phone}>
          <OutputsControl id={key} extras={extras} phone={phone} onChange={saveExtras} />
        </OptionalField>
      ) : null}
      {h.onSessionExtras ? (
        <OptionalField name="Human review" summary={reviewHeld(extras)} phone={phone}>
          <ReviewControl id={key} extras={extras} phone={phone} onChange={saveExtras} />
        </OptionalField>
      ) : null}
      {h.onSessionExtras ? (
        <OptionalField name={EXTRAS_COPY.how} summary={methodHeld(extras)} phone={phone}>
          <MethodControl id={key} extras={extras} phone={phone} onChange={saveExtras} />
        </OptionalField>
      ) : null}
      {h.onSessionExtras ? (
        <OptionalField name={EXTRAS_COPY.startedWith} summary={extras.startedWith?.trim() || null} phone={phone}>
          <StartedWithControl key={`${key}:started`} id={key} extras={extras} phone={phone} onChange={saveExtras} />
        </OptionalField>
      ) : null}
      {h.onSessionExtras ? (
        <OptionalField name={EXTRAS_COPY.ownCopy} summary={[extras.ownCopy, isolationOf(extras)].filter(Boolean).join(" · ") || null} phone={phone}>
          <OwnCopyControl id={key} extras={extras} phone={phone} onChange={saveExtras} />
          <IsolationControl id={`${key}-review`} extras={extras} phone={phone} onChange={saveExtras} />
        </OptionalField>
      ) : null}
      {(view.others ?? []).length > 0 && h.onSessionTogether ? (
        <OptionalField name={EXTRAS_COPY.together} summary={togetherHeld(extras, view.others ?? [])} phone={phone}>
          <TogetherControl
            extras={extras}
            others={view.others ?? []}
            phone={phone}
            onTogether={(keys) => {
              setExtras((now) => ({ ...now, parallelWith: keys.length > 0 ? keys : undefined }));
              h.onSessionTogether?.(key, keys);
            }}
          />
        </OptionalField>
      ) : null}
      <OptionalField name={SESSION_DIALOG_COPY.prompts} titleCount={SESSION_DIALOG_COPY.promptsIn(Object.values(shared).filter(Boolean).length, view.total)} summary={SESSION_DIALOG_COPY.promptsIn(Object.values(shared).filter(Boolean).length, view.total)} phone={phone}>
        <div data-testid="session-prompts">
          {view.status === "loading" ? (
            <LoadingRegion what="prompts" data-testid="session-prompts-loading">
              <LoadingBlocks kind="box" rows={SESSION_PROMPT_ROWS} width="fill" />
            </LoadingRegion>
          ) : null}
          {view.status === "error" ? (
            /* G30: the shared failed state; the read's own error is reported by the query cache. */
            <PageState read={readOf("error", undefined, () => h.onRetrySessionPrompts?.(view.key), PROMPTS_FAILED)} thing="these prompts" region="Prompts" skeleton={null}>
              {() => null}
            </PageState>
          ) : null}
          <div role="group" aria-label="Prompts in this session" style={PANEL_LIST}>
            {view.checklist.map((row) => (
              <label key={row.ordinal} style={BODY_TEXT}>
                <Inline>
                  <Checkbox
                    checked={shared[row.ordinal] ?? false}
                    onChange={(event) => {
                      setShared((now) => ({ ...now, [row.ordinal]: event.target.checked }));
                      h.onToggleSessionPrompt(view, row, event.target.checked);
                    }}
                  />
                  {row.label}
                </Inline>
              </label>
            ))}
          </div>
        </div>
      </OptionalField>
    </>
  );

  return (
    <ProgressionWindow<SessionExtras, Held>
      where={SESSION_DIALOG_COPY.title(view.number)}
      scopeKey={`session-${key}`}
      questions={questions}
      answers={extras}
      held={held}
      start={start}
      more={more}
      moreLabel={SESSION_DIALOG_COPY.moreDetail}
      snapshot={snapshot}
      restore={restore}
      isDirty={() => buffer.size > 0}
      onSave={submit}
      onClose={close}
      testId="edit-session-dialog"
      describe={h.onSessionMeta || h.onSessionExtras ? { kind: "session", text: description, onText: setDescription, apply: applyFound, call: describeCall } : undefined}
    />
  );
}

/** The window for a session, in edit mode: the Session progression (SW-06). */
export function SessionDialog({ view, ...rest }: SessionDialogProps) {
  if (!view) return null;
  return <Form key={view.key} view={view} {...rest} />;
}

export default SessionDialog;
