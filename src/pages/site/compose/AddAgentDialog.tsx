/* UI-P69, CA-15 P7, CA-15b P2, SW-07 P2 and P3: Add › "Agent": a model that runs on its own, with instructions and tools.

   AG-02: adding, it first asks "What are you recording?" (`RecordingField`). Each answer is a path (`AGENT_PATHS`): the questions
   it asks, in order; the rest are rows under More detail on the review. A change goes to the agent that is there, work inside a
   step becomes a subagent under it, and a team opens the Team progression. An agent that is there, and one added from inside a
   team, are asked every question below, as before.

   AG-03: "Paste its file instead" reads the agent's own file (`agentFiles.ts`) into the same controls, and asks only what the file
   does not answer (`PASTED_ASKS`). The file is kept with the setup.

   AG-04: every answer says where it came from (`from`: the file, the session, the builder, or built in), and every question can be
   answered Not shared, or with another state (`states`), in place of a value. The review lists the answers in four groups.

   Since SW-07 it is the Agent progression (`ProgressionWindow`): one question per screen, then the review.

   1. What is it called, and what is it for? Name (required), then a one-line purpose (`purpose`), then the instructions as
      today.
   2. When does it start? Checkboxes, any number: When I asked, On a schedule (the schedule line), When something happened (the
      event line), From a script or GitHub, All the time in the background. Stored as `starts`.
   3. When does the schedule end? (AG-09) Asked only when it starts on a schedule or all the time. Stored as `schedule_ends`.
      What ends each run? Any number of ends, each with what it needs; a limit is a kind and a number. Stored as `finishes`.
   4. How many at once? One, or several with a count. Asked only when it starts on a schedule, an event or a script. Stored as
      `at_once`.
   5. What can it use? Where it runs, its models and its tools. What it remembers is asked only of one that starts on its own.
   6. What could it do without asking? Approvals, opened on the session's answer ("From Session 2: Asks before risky actions")
      with Change for this agent, which writes the agent's own `approval_mode`.
   7. What did it produce? Output and destination; a team's pattern.
   Supporting model calls, other limits, and the sample transcript and trace link are never asked: they are under More detail.

   An agent inside a team (Step 3.1) opens questions 2 to 4 on the team's answers, with Change. The old `payload.runs` is read
   through `agentBehaviourOf` and kept as it was; a new agent also writes its nearest `runs`, so its payload is today's plus the
   new keys. "Add as an agent" (CA-02 P4) opens it with the tool as where it runs and the prompt's text as the instructions.
   Nothing here asks for, shows or stores a secret. */

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { ANSWER_COPY, fromLabel, hidesValue, statedAnswer, withoutNotShared, type AgentAnswer, type AgentStated, type AnswerFrom, type AnswerFroms, type AnswerStates } from "@/lib/agents/answerSource";
import { Checkbox } from "@/components/brand/Checkbox";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { readAgentFile, type AgentFileRead } from "@/lib/agents/agentFiles";
import { AGENT_FILE_COPY, agentFileLabel, type AgentFile } from "@/lib/agents/agentSource";
import {
  AGENT_STARTS,
  RUN_ENDS,
  PURPOSE_MAX,
  START_DETAIL_MAX,
  STARTS_LABEL,
  BEHAVIOUR_COPY,
  asksAtOnce,
  runBeside,
  thisTimeLine,
  atOnceLabel,
  finishLabel,
  finishesOf,
  scheduleEndLabel,
  scheduleEndOf,
  startLabel,
  asksScheduleEnd,
  startsOnItsOwn,
  ALL_OWNED,
  NONE_OWNED,
  mergeBehaviour,
  sameBehaviour,
  type AgentBehaviour,
  type BehaviourOwned,
  type AgentFinish,
  type AgentStart,
  type ScheduleEnd,
  type StartEntry,
} from "@/lib/build/agentBehaviour";
import { APPROVAL_LABEL, APPROVAL_MODES, APPROVALS_COPY, OWN_MODE_MAX, type ApprovalMode, type OwnMode } from "@/lib/build/agentFields";
import { TITLE_MAX, type AgentModel, type Runs } from "@/lib/build/graph";
import { HARNESS_MAP, approvalLabel, modesOf } from "@/lib/build/harnessMap";
import { HELPERS_LABEL, type Helper } from "@/lib/build/helpers";
import { INTERNALS_COPY } from "@/lib/build/stepModels";
import { TEAM_LAYOUTS, TEAM_WORK_COPY, countWords, type LinkCount } from "@/lib/build/teamLinks";
import { AGENT_PATTERN_LABEL, LIMITS_MAX, LIMIT_LINE_MAX, OUTPUT_MAX, SAMPLE_MAX, TOGETHER_LABEL, linesOf, type AgentPattern } from "@/lib/build/tileExtras";
import { TEAM_INSTRUCTIONS_COPY } from "@/lib/build/teamFields";
import { traceRefusal } from "@/lib/build/trace";
import { MODEL_VERSIONS, modelLabel } from "@/lib/models/registry";
import { harnessTool, hiddenModelName, startingModel } from "@/lib/tools/modelRules";
import { toolFor, toolName } from "@/lib/tools/registry";
import { describedModel, foundOption, foundOptions, foundText, preparedDescription, type Found } from "@/lib/build/describeIt";

import { AgentFileField, NO_FILE, PASTE_FILE_COPY, wordsIn, type PastedFile } from "./AgentFileField";
import { AGENT_SETUP_COPY, savedModels, setupReady, useAgentSetupFields, type AgentSetupValue } from "./AgentSetupFields";
import { NO_ANSWERS, SUBAGENT_DIALOG_COPY, SubagentFields, saidOfSubagent, type SubagentAnswers } from "./AddSubagentDialog";
import { AGENT_CHANGES, ChangedField, RECORDING_COPY, RecordingField, type AgentChange, type AgentPathsData } from "./AgentPathFields";
import { AnswerStateField } from "./AnswerStateField";
import { ChoiceGrid } from "./ChoiceGrid";
import { ChoiceRows } from "./ChoiceRows";
import { HelpersField } from "./HelpersField";
import type { EditMode } from "./ModalFrame";
import { BODY_TEXT, Block, BlockHead, FieldArea, FieldInput, HINT, Hint, Inline, NARROW, PANEL_LIST, RemovableTag, Row, TagList, TextLink } from "./modalRecipes";
import { ModelPicker } from "./ModelPicker";
import { FinishesField, ScheduleEndField } from "./RunEndFields";
import { CountField } from "./TeamTogether";
import { PickMenu } from "./PickMenu";
import { AGENT_PATHS, PASTED_ASKS, PROGRESSION_COPY, type AgentPath, type ReviewEntry } from "./progressionModel";
import { ProgressionWindow, type ProgressionScreen } from "./ProgressionWindow";
import { ToolMark } from "./refinedPieces";

export const AGENT_DIALOG_COPY = {
  title: "Add an agent",
  subtitle: "Autonomous model with instructions and tools",
  name: "Name",
  purpose: "What it is for",
  purposePlaceholder: "Writes the weekly menu from stock",
  /** CA-12 P11. */
  instructions: "System instructions",
  instructionsPlaceholder: "Every Monday, write this week's menu from what is in stock",
  starts: "When it starts",
  schedule: "Schedule",
  schedulePlaceholder: "Weekdays 07:30",
  event: "Triggering event",
  eventPlaceholder: "A new email arrives",
  script: "Command or GitHub Action",
  scriptPlaceholder: ".github/workflows/agent.yml",
  listensFor: "What it listens for",
  listensForPlaceholder: "The support inbox",
  channels: "Channels that start it",
  atOnce: BEHAVIOUR_COPY.ranAtOnce,
  atOnceLimit: BEHAVIOUR_COPY.atOnceLimit,
  notRecorded: TEAM_WORK_COPY.notRecorded,
  oneAtOnce: "One",
  several: "Several",
  count: "How many",
  limitOf: (n: string) => `Limit: ${n}`,
  approvals: APPROVALS_COPY.label,
  fromSession: (n: number, label: string) => `From Session ${n}: ${label}`,
  fromTeam: (team: string) => `From ${team}`,
  change: "Change for this agent",
  /** SW-07a P1. */
  useTeam: "Use the team's answer",
  fromTheTeam: (answer: string) => `From the team: ${answer}`,
  changedHere: "Changed for this agent",
  /** AG-05: over a harness's own modes. */
  ownModes: (harness: string) => `${harness}'s own modes.`,
  /** AG-09: a harness whose modes are not known here is answered in its own word. */
  modeName: "What it was set to",
  modeNameHint: (harness: string) => `In ${harness}'s own words.`,
  modeNameCode: "In your code's own words.",
  modePlaceholder: "ask before writing",
  modeNeedsHarness: "Say where it ran first. What it could do is named by the harness.",
  sessionUsed: (n: number, mode: string) => `Session ${n} used ${mode}.`,
  limits: "Other limits",
  limitsLine: "What the numbered limits do not say, such as what it must not do. One per line.",
  limitsPlaceholder: "Never sends a letter without a person's yes",
  output: "Output and destination",
  outputLine: "Format and destination",
  outputPlaceholder: "Menu document in the shared drive",
  /** SW-07: "Sample run" took CS-15's out word; the field is a transcript. */
  sample: "Sample transcript",
  sampleLine: "Transcript or trace of one session",
  trace: "Trace link",
  transcript: "Sample transcript",
  transcriptPlaceholder: "User: Summarise today's orders\nAgent: Three orders came in…",
  keyNames: "Key names only, not values",
  pattern: TOGETHER_LABEL,
  patternLine: "Sequential, lead and delegates, parallel then merge, writer and reviewer",
  /** SW-07: "Stored between runs" took CS-15's out word. */
  memoryLine: "Kept between sessions, and where",
  tools: "Available tools",
  helpers: HELPERS_LABEL,
  memory: "Memory",
  /** SW-07 P2: the Agent progression's questions, in their order. */
  questions: {
    name: "What is it called, and what is it for?",
    starts: "When does it start?",
    scheduleEnds: "When does the schedule end?",
    finishes: "What ends each run?",
    atOnce: "How many ran at once?",
    uses: "What can it use?",
    approvals: "What could it do without asking?",
    produced: "What did it produce?",
    memory: "What does it remember between sessions?",
    /** AG-09: never asked; under More detail. */
    helpers: "Which other models did it call?",
    limits: "What else limits it?",
    sample: "What does its work look like?",
  },
  /** AG-03: the harness's own tools, which are no app of the build. */
  builtInTools: "Built-in tools",
  removeBuiltIn: (name: string) => `Remove ${name}`,
  /** AG-03: the file its answers were read from. */
  sourceTitle: "Which file was it read from?",
  removeFile: "Remove the file",
  /** AG-04: the review's short labels. */
  rows: {
    source: AGENT_FILE_COPY.source,
    name: "Name",
    purpose: "What for",
    instructions: "Instructions",
    harness: "Harness",
    model: "Model",
    starts: "Starts",
    scheduleEnds: "Schedule ends",
    finishes: "Ends each run",
    atOnce: "At once",
    tools: "Tools",
    memory: "Memory",
    helpers: HELPERS_LABEL,
    limits: "Other limits",
    approvals: "Without asking",
    made: "Made",
    transcript: "Transcript",
    trace: "Trace",
    added: "Added",
    pattern: "Pattern",
    agent: "Agent",
    changed: "Changed",
    changedIn: "Changed in",
    whose: "This run",
    step: "Step",
    asked: "Asked",
    returned: "Returned",
    messages: "Messages",
    ownSession: "Its session",
    inside: "Its own work",
  },
  toolsAnswer: (n: number) => `${n} ${n === 1 ? "tool" : "tools"}`,
  helpersAnswer: (n: number) => `${n} ${n === 1 ? "supporting model call" : "supporting model calls"}`,
  limitsAnswer: (n: number) => `${n} ${n === 1 ? "limit" : "limits"}`,
  moreDetail: "More detail",
  limitsTooMany: `Other limits: ${LIMITS_MAX} max, one per line`,
  limitTooLong: `Each limit: ${LIMIT_LINE_MAX} characters max`,
} as const;

export interface AddAgentInput {
  kind: "agent" | "team";
  /** Null when left empty: the default title shows. */
  name: string | null;
  model: string;
  /** CA-02 P4: the system instructions, when the dialog was opened by "Add as an agent" or the maker wrote them. */
  instructions?: string;
  /** CA-02 P5: the harness, as an id or typed; null when it names none. */
  harness: string | null;
  /** SV-27: Built in code (no harness); absent with no harness is Not sure. */
  builtInCode?: boolean;
  /** CA-02 P5: every model with its role, the main one first; only when there is more than one. */
  models?: AgentModel[];
  /** CA-02 P5: the tools it can use, as ids or typed names. */
  tools: string[];
  /** CA-03 P6: its memory; only when it says. */
  memory?: string;
  /** CA-12 P11: how it starts; absent for "When I asked". SW-07: a new agent's nearest `runs` to its behaviour. */
  runs?: Runs;
  /** CA-13 P6: the supporting models it used. For a team, they go to the agent that leads it. */
  helpers?: Helper[];
  /** CA-15 P7: what it must not do, one per entry. */
  limits?: string[];
  /** CA-15 P7: what it produces and where that goes. */
  output?: string;
  /** CA-15 P7: a pasted transcript of one session. */
  sample?: string;
  /** CA-15 P7: a trace link (https only). */
  traceUrl?: string;
  /** CA-15 P7: a team's orchestration pattern; never given for a single agent. */
  pattern?: AgentPattern;
  /** SW-07 P2: what it is for, in one line. */
  purpose?: string;
  /** SW-07 P2: when it starts and finishes, and how many at once; null when not recorded or it follows its team. */
  behaviour?: AgentBehaviour | null;
  /** AG-08: how many were allowed at once, and whether one at a time was said; absent when neither was. */
  counts?: AtOnceCounts;
  /** SW-07a P1: for an agent inside a team, which of the three answers it made its own; `behaviour` then holds all three. */
  owned?: BehaviourOwned;
  /** SW-07 P2: its own approvals; null when it follows its session or nothing was said. */
  approval?: ApprovalMode | null;
  /** AG-05: the same answer as its harness names it. */
  ownMode?: OwnMode | null;
  /** SW-07 P2: the Channel tiles that start it, for an event or all the time (edit only). */
  channels?: string[];
  /** AG-03: the harness's own tools it could use, by the harness's names. */
  builtInTools?: string[];
  /** AG-03: the file its answers were read from; absent when there is none. */
  file?: AgentFile;
  /** AG-04: where each stored answer came from, and the questions answered with a state. */
  from?: AnswerFroms;
  states?: AnswerStates;
  /** SW-09: the builder's description, saved as the step's note once it is added. */
  note?: string;
}

/** CA-02 P4: what "Add as an agent" opens the dialog with. */
export interface AgentSeed {
  harness: string | null;
  instructions: string;
}

/** CA-18: what the form starts with on an agent or a team that is there. */
export interface AgentCurrent {
  kind: "agent" | "team";
  name: string;
  setup: AgentSetupValue;
  instructions: string;
  limits: string[];
  output: string;
  trace: string;
  transcript: string;
  pattern: AgentPattern | null;
  helpers: Helper[];
  /** SW-07 P2. */
  purpose?: string;
  /** Its own behaviour, read through `agentBehaviourOf`; null when it says nothing of its own (it follows its team). */
  behaviour?: AgentBehaviour | null;
  counts?: AtOnceCounts;
  /** SW-07a P1: inside a team, which answers are its own (`ownedOf`); the others follow the team. */
  owned?: BehaviourOwned;
  /** Its own approvals (`approval_mode`), or null. */
  approval?: ApprovalMode | null;
  /** AG-05. */
  ownMode?: OwnMode | null;
  /** The Channel tiles that start it. */
  channels?: string[];
  /** AG-03. */
  builtInTools?: string[];
  file?: AgentFile | null;
  /** AG-04. */
  from?: AnswerFroms;
  states?: AnswerStates;
}

/** SW-07 P2, P3: the answers an agent follows until it changes them. */
export interface AgentInherited {
  /** Its session's approvals: "From Session 2: Asks before risky actions". AG-03: adding, the session it goes into, with what that session ran in and on. */
  session?: { number: number; mode?: ApprovalMode | null; harness?: string | null; model?: string | null } | null;
  /** Its team's behaviour, for an agent inside a team: "From Team 3". */
  team?: { label: string; behaviour: AgentBehaviour; /** AG-09: a reviewer in it sends work back. */ reviews?: boolean } | null;
  /** The build's Channel tiles that can start it. */
  channels?: readonly { id: string; name: string }[];
}

export interface AddAgentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The number the new step will take, for the placeholder ("Agent 4"). */
  nextNumber: number;
  onAdd?: (input: AddAgentInput) => void;
  /** CA-02 P4: set when "Add as an agent" opened the dialog. */
  seed?: AgentSeed | null;
  /** The tools the build already uses, first in the pickers. */
  inBuild?: readonly string[];
  /** CA-18: an agent or a team that is there. */
  current?: AgentCurrent | null;
  /** `after` is kept under More detail; `slots.memory` and `slots.changes` sit on their questions. */
  edit?: EditMode<AddAgentInput>;
  /** SW-07: what it follows until it says otherwise. */
  inherited?: AgentInherited | null;
  /** A dev page's screen to open on: a question's id or "review". */
  start?: string | null;
  /** AG-02: the build's agents and steps, and where a change or work inside a step is saved. */
  paths?: AgentPathsData;
  /** SW-08 P1: an agent added from the Team progression: it is asked every question, never what is being recorded. */
  kindFixed?: boolean;
  /** SW-08 P1, AG-02: "A team" opens the Team progression in place of this one; absent, it is not offered. */
  onTeam?: () => void;
  /** Whether the site has teams switched on; when not, "A team" is shown switched off. */
  teamsAvailable?: boolean;
}

/** AG-09: what a file says of memory, as the file says it. */
const fileMemoryLine = (said: string): string => `memory: ${said}`;

/** The model a new agent starts on. */
export const DEFAULT_AGENT_MODEL = MODEL_VERSIONS[0].name;

/** Where a new agent starts: its host from "Add as an agent", else none, on the model that host offers. */
function firstSetup(seed: AgentSeed | null | undefined): AgentSetupValue {
  const harness = seed?.harness ?? null;
  return { harness, models: [{ model: startingModel(harness, DEFAULT_AGENT_MODEL), role: "main" }], tools: [] };
}

/** The line of each start that takes one: its label, placeholder and length. */
const START_LINE: Partial<Record<AgentStart, { label: string; placeholder: string }>> = {
  schedule: { label: AGENT_DIALOG_COPY.schedule, placeholder: AGENT_DIALOG_COPY.schedulePlaceholder },
  event: { label: AGENT_DIALOG_COPY.event, placeholder: AGENT_DIALOG_COPY.eventPlaceholder },
  script: { label: AGENT_DIALOG_COPY.script, placeholder: AGENT_DIALOG_COPY.scriptPlaceholder },
  ["background" as AgentStart]: { label: AGENT_DIALOG_COPY.listensFor, placeholder: AGENT_DIALOG_COPY.listensForPlaceholder },
};

/** What a screen holds when it opens, put back by Skip. */
interface Held {
  name: string;
  purpose: string;
  instructions: string;
  setup: AgentSetupValue;
  starts: StartEntry[];
  scheduleEnds: ScheduleEnd | null;
  finishes: AgentFinish | null;
  atOnce: number | null;
  count: string;
  atOnceLimit: LinkCount | null;
  oneSaid: boolean;
  followTeam: BehaviourOwned;
  approval: ApprovalMode | null;
  ownMode: OwnMode | null;
  followSession: boolean;
  channels: string[];
  helpers: Helper[];
  limits: string;
  output: string;
  trace: string;
  transcript: string;
  pattern: AgentPattern | null;
  facts: SubagentAnswers;
  insideModel: string | null;
  changedIn: string | null;
  builtInTools: string[];
  file: AgentFile | null;
  states: AnswerStates;
}

/** AG-08: the two counts of runs at once: the limit, and whether it is said that one ran at a time. */
export interface AtOnceCounts {
  limit: LinkCount | null;
  one: boolean;
}

const whole = (value: string, min: number, max: number): number | null => {
  const n = Number(value.trim());
  return value.trim() && Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : null;
};

/** SW-08 P1: the starts, as checkboxes with each one's line; the Agent progression's and the Team progression's. */
export function StartsField({ starts, onChange, phone }: { starts: StartEntry[]; onChange: (next: StartEntry[]) => void; phone: boolean }) {
  const toggle = (on: AgentStart, checked: boolean) => {
    const next = checked ? [...starts.filter((entry) => entry.on !== on), { on }] : starts.filter((entry) => entry.on !== on);
    onChange(AGENT_STARTS.flatMap((key) => next.filter((entry) => entry.on === key)));
  };
  const detail = (on: AgentStart, text: string) => onChange(starts.map((entry) => (entry.on === on ? { ...entry, detail: text } : entry)));
  return (
    <div role="group" aria-label={AGENT_DIALOG_COPY.starts} style={PANEL_LIST}>
      {AGENT_STARTS.map((on) => {
        const entry = starts.find((candidate) => candidate.on === on);
        const lineOf = START_LINE[on];
        return (
          <div key={on} style={PANEL_LIST}>
            <label style={BODY_TEXT}>
              <Inline>
                <Checkbox checked={Boolean(entry)} onChange={(event) => toggle(on, event.target.checked)} />
                {STARTS_LABEL[on]}
              </Inline>
            </label>
            {entry && lineOf ? <FieldInput phone={phone} aria-label={lineOf.label} value={entry.detail ?? ""} maxLength={START_DETAIL_MAX[on]} placeholder={lineOf.placeholder} onChange={(event) => detail(on, event.target.value)} /> : null}
          </div>
        );
      })}
    </div>
  );
}

/** What a question's `shownWhen` reads. */
interface Answers {
  starts: StartEntry[];
  isTeam: boolean;
}

/** The least that is "Several". */
const SEVERAL = 2;
const NO_BEHAVIOUR: AgentBehaviour = { starts: [], finishes: null, atOnce: null };
const NEW_AGENT = "new";

/** AG-09: what no path asks: each is under More detail. */
const NEVER_ASKED = ["helpers", "limits", "sample"] as const;

/** AG-02: every answer an agent can have; those its path does not ask are under More detail. */
const asidesOf = (path: AgentPath, isThere: boolean): readonly string[] => {
  if (path === "inside") return ["insideMore"];
  const all = ["named", "instructions", "starts", "scheduleEnds", "finishes", "atOnce", "where", "tools", "memory", "approvals", "produced", ...NEVER_ASKED];
  // "What it was called" and "which agent" already hold its name; what changed already holds the setup.
  if (path === "used") return all.filter((id) => id !== "named");
  if (path === "change") return ["changedIn", "named", "atOnce", "memory", "produced", ...NEVER_ASKED];
  return isThere ? ["changedIn", ...all] : all;
};

function Form({ nextNumber, onAdd, onClose, phone, seed, inBuild = [], current, edit, inherited, start, paths, kindFixed, onTeam, teamsAvailable = true }: Omit<AddAgentDialogProps, "open" | "onOpenChange"> & { onClose: () => void; phone: boolean }) {
  const uid = useId();
  const team = inherited?.team ?? null;
  const ownBehaviour = current?.behaviour ?? null;
  /** SW-07a P1: which answers it made its own; each other answer follows the team until its own Change. */
  const owned = current?.owned ?? (ownBehaviour ? ALL_OWNED : NONE_OWNED);
  const first = team ? mergeBehaviour(ownBehaviour ?? { starts: [], finishes: null, atOnce: null }, team.behaviour, owned) : ownBehaviour;
  /** An old agent that ran several at once when asked keeps its count asked about. */
  const [loaded, setLoaded] = useState<{ id: string; current: AgentCurrent } | null>(null);
  /** The session it goes into, or is in; an agent that was picked may be in another. */
  const inSession = loaded ? null : (inherited?.session ?? null);
  const session = inSession?.mode ? { number: inSession.number, mode: inSession.mode, harness: inSession.harness ?? null } : null;
  const hadAtOnce = ((loaded ? loaded.current.behaviour : first)?.atOnce ?? null) !== null;
  /** AG-02: an agent that is there, and one added inside a team, are asked every question; any other says first what is being recorded. */
  const everything = Boolean(edit) || Boolean(kindFixed);

  const kind = current?.kind ?? "agent";
  const [path, setPath] = useState<AgentPath | null>(seed && !everything ? "made" : null);
  /** The step the agent's work went inside. */
  const [stepId, setStepId] = useState<string | null>(null);
  const [facts, setFacts] = useState<SubagentAnswers>(NO_ANSWERS);
  const [insideModel, setInsideModel] = useState<string | null>(null);
  /** The step that changed an agent that is there. */
  const [changedIn, setChangedIn] = useState<string | null>(null);
  /** The changes ticked open on "What changed?". */
  const [changing, setChanging] = useState<AgentChange[]>([]);
  /** Whether "Which agent was it?" is answered with a new one. */
  const [isNew, setIsNew] = useState(false);
  /** Whether a run that differs from the agent it is of says the agent changed, or that it was just this run. */
  const [agentChanged, setAgentChanged] = useState<"agent" | "run" | null>(null);
  const [name, setName] = useState(current?.name ?? "");
  const [purpose, setPurpose] = useState(current?.purpose ?? "");
  const [instructions, setInstructions] = useState(current?.instructions ?? seed?.instructions ?? "");
  const [setup, setSetup] = useState<AgentSetupValue>(() => current?.setup ?? firstSetup(seed));
  const [starts, setStarts] = useState<StartEntry[]>(first?.starts ?? []);
  const [finishes, setFinishes] = useState<AgentFinish | null>(first?.finishes ?? null);
  const [atOnce, setAtOnce] = useState<number | null>(first?.atOnce ?? null);
  const [scheduleEnds, setScheduleEnds] = useState<ScheduleEnd | null>(first?.scheduleEnds ?? null);
  const [count, setCount] = useState(String(first?.atOnce ?? SEVERAL));
  const [atOnceLimit, setAtOnceLimit] = useState<LinkCount | null>(current?.counts?.limit ?? null);
  /** One at a time is an answer only where it was given: an agent of a team made it its own, any other says so. */
  const [oneSaid, setOneSaid] = useState(Boolean(current?.counts?.one) || Boolean(team && current && owned.atOnce));
  /** It follows each of its team's answers until that answer's Change. */
  const [followTeam, setFollowTeam] = useState<BehaviourOwned>(team ? { starts: !owned.starts, finishes: !owned.finishes, atOnce: !owned.atOnce } : NONE_OWNED);
  const [approval, setApproval] = useState<ApprovalMode | null>(current?.approval ?? null);
  /** AG-05: the mode its harness calls it by. Chosen in one harness, it says nothing about another. */
  const [ownMode, setOwnMode] = useState<OwnMode | null>(current?.ownMode ?? null);
  const sameTool = (a: string | null | undefined, b: string | null | undefined): boolean => Boolean(a && b && (toolFor(a)?.id ?? a) === (toolFor(b)?.id ?? b));
  const modes = modesOf(setup.harness);
  /** AG-09: whose word a mode is: its harness's, or its own code's. */
  const modeHarness = setup.harness ?? (setup.builtInCode ? AGENT_SETUP_COPY.ownCode : null);
  const ownHere = ownMode && (ownMode.harness === modeHarness || sameTool(ownMode.harness, setup.harness)) ? ownMode : null;
  const approvalHere = ownMode && !ownHere ? null : approval;
  /** It follows its session's approvals until Change. */
  const [followSession, setFollowSession] = useState(Boolean(session) && !current?.approval && !current?.ownMode);
  const [channels, setChannels] = useState<string[]>(current?.channels ?? []);
  const [helpers, setHelpers] = useState<Helper[]>(current?.helpers ?? []);
  const [limits, setLimits] = useState((current?.limits ?? []).join("\n"));
  const [output, setOutput] = useState(current?.output ?? "");
  const [trace, setTrace] = useState(current?.trace ?? "");
  const [transcript, setTranscript] = useState(current?.transcript ?? "");
  const [pattern, setPattern] = useState<AgentPattern | null>(current?.pattern ?? null);
  const [description, setDescription] = useState("");
  /** AG-03: the harness's own tools, and the file kept with the agent. */
  const [builtInTools, setBuiltInTools] = useState<string[]>(current?.builtInTools ?? []);
  const [file, setFile] = useState<AgentFile | null>(current?.file ?? null);
  /** What the paste screen holds, and whether it is open. */
  const [pasted, setPasted] = useState<PastedFile>(NO_FILE);
  const [pasting, setPasting] = useState(false);
  /** AG-04: the questions answered with a state, and the answers as something other than the builder gave them, each with where from. */
  const [states, setStates] = useState<AnswerStates>(current?.states ?? {});
  const [given, setGiven] = useState<{ values: Record<AgentAnswer, string | null>; froms: AnswerFroms } | null>(null);
  /** Where the answers now in the controls came from, taken with their values once they are drawn. */
  const giving = useRef<AnswerFroms | null>(current ? (current.from ?? {}) : null);
  const off = (key: AgentStated): boolean => hidesValue(states[key]);
  const fromFile = path === "made" && Boolean(file) && !everything;
  /** AG-09: a file that names what the agent remembers ("memory: project") has it asked, as the word alone does not say what is kept. */
  const fileMemory = useMemo(() => (fromFile && file?.text ? (readAgentFile(file.text, { path: file.path, as: file.format }).read?.memory ?? null) : null), [fromFile, file]);
  const reviews = Boolean(team?.reviews);

  /** SW-09: found answers into the controls; the questions they answered. A model the harness does not offer is dropped. */
  const applyFound = (found: Found): string[] => {
    const ids: string[] = [];
    // AG-02: a description says which it is: one that started on its own, or else one the builder used.
    const said = foundOptions(found, "starts", AGENT_STARTS);
    const as: AgentPath = said.some((entry) => entry !== "asked") ? "ownRun" : "used";
    setPath(as);
    setIsNew(as === "ownRun");
    const named = foundText(found, "name");
    const forWhat = foundText(found, "purpose");
    if (named) setName(named.slice(0, TITLE_MAX));
    if (forWhat) setPurpose(forWhat.slice(0, PURPOSE_MAX));
    if (named || forWhat) ids.push(as === "used" ? "work" : "named");
    const on = foundOptions(found, "starts", AGENT_STARTS);
    if (on.length > 0) {
      setStarts(on.map((entry) => ({ on: entry })));
      setFollowTeam((now) => ({ ...now, starts: false }));
      ids.push("starts");
    }
    const how = foundOption(found, "finishes", RUN_ENDS);
    if (how) {
      setFinishes({ ends: [how] });
      setFollowTeam((now) => ({ ...now, finishes: false }));
      ids.push("finishes");
    }
    const harnessSaid = foundText(found, "harness");
    const harness = harnessSaid ? (toolFor(harnessSaid)?.id ?? harnessSaid) : setup.harness;
    const model = describedModel(harness, foundText(found, "model"));
    if (harnessSaid || model) {
      setSetup((now) => ({ ...now, ...(harnessSaid ? { harness, builtInCode: undefined } : null), ...(model ? { models: [{ model, role: now.models[0]?.role ?? "main" }, ...now.models.slice(1)] } : null) }));
      ids.push("where");
    }
    // AG-09: said in one of the four, kept in the harness's own word for it; with none, it is still to answer.
    const mode = modesOf(harness).find((entry) => entry.reads === foundOption(found, "approval", APPROVAL_MODES));
    if (mode?.reads && harness) {
      setApproval(mode.reads);
      setOwnMode({ harness, name: mode.name });
      setFollowSession(false);
      ids.push("approvals");
    }
    const made = foundText(found, "output");
    if (made) {
      setOutput(made.slice(0, OUTPUT_MAX));
      ids.push("produced");
    }
    return ids;
  };

  /** A team has no model, instructions of an agent, tools or notes of its own. */
  const isTeam = kind === "team" && Boolean(edit);
  const modelless = setup.models.every((row) => !row.model?.trim());
  /** AG-02: an agent nobody was asked the model of is kept without one; a path that asks it waits for it. */
  const modelAsked = everything ? !(current && current.setup.models.every((row) => !row.model?.trim())) : path === "used" || path === "made";
  const ready = off("where") || setupReady(setup) || (modelless && !modelAsked);
  const parts = useAgentSetupFields({ value: setup, onChange: setSetup, phone, inBuild, dialog: true, bare: true });
  const limitLines = linesOf(limits);
  const traceWhy = traceRefusal(trace);
  const limitsWhy = (limitLines.length > LIMITS_MAX ? AGENT_DIALOG_COPY.limitsTooMany : limitLines.some((entry) => entry.length > LIMIT_LINE_MAX) ? AGENT_DIALOG_COPY.limitTooLong : null);
  const why = traceWhy ?? limitsWhy;
  const toolNames = setup.tools.map((tool) => toolName(tool) ?? tool);
  const defaultName = `${kind === "team" ? "Team" : "Agent"} ${nextNumber}`;

  const behaviour = (): AgentBehaviour | null => {
    const cleaned = off("finishes") ? null : finishesOf(finishes);
    const kept = (off("starts") ? [] : starts).map((entry) => ({ on: entry.on, ...(entry.detail?.trim() ? { detail: entry.detail.trim() } : null) }));
    const several = !off("at_once") && (asksAtOnce(kept) || hadAtOnce) ? atOnce : null;
    if (!team && kept.length === 0 && !cleaned && several === null) return null;
    const ends = asksScheduleEnd(kept) && !off("schedule_ends") ? scheduleEndOf(scheduleEnds) : null;
    return { starts: kept, finishes: cleaned, atOnce: several, ...(ends ? { scheduleEnds: ends } : null) };
  };
  const nearestRuns = (said: AgentBehaviour | null): Runs | undefined => {
    if (!said) return undefined;
    // A new agent writes today's `runs` too: the first of a schedule, an event or a script, with its line, as the old Trigger did.
    const startOn = said.starts.find((entry) => entry.on === "schedule" || entry.on === "event");
    return startOn ? ({ how: startOn.on, ...(startOn.detail ? { detail: startOn.detail } : null) } as Runs) : undefined;
  };

  /** What the controls hold for each answer, to tell one the builder changed from one that was given; null for none. */
  const values = (): Record<AgentAnswer, string | null> => {
    const said = behaviour();
    const held = (value: unknown, empty: boolean) => (empty ? null : JSON.stringify(value));
    const models = setup.models.filter((row) => row.model?.trim());
    return {
      name: name.trim() || null,
      purpose: purpose.trim() || null,
      instructions: instructions.trim() || null,
      harness: setup.harness ?? (setup.builtInCode ? AGENT_SETUP_COPY.ownCode : null),
      model: held(models.map((row) => [row.model, row.role]), models.length === 0),
      tools: held([builtInTools, setup.tools], builtInTools.length + setup.tools.length === 0),
      approvals: followSession && session ? null : (ownHere?.name ?? approvalHere),
      starts: held(said?.starts, !said?.starts.length || (Boolean(team) && followTeam.starts)),
      schedule_ends: held(said?.scheduleEnds, !said?.scheduleEnds || (Boolean(team) && followTeam.starts)),
      finishes: held(said?.finishes, !said?.finishes || (Boolean(team) && followTeam.finishes)),
      at_once: held(said?.atOnce, (said?.atOnce ?? null) === null || (Boolean(team) && followTeam.atOnce)),
      memory: setup.memory?.trim() || null,
      helpers: held(helpers, helpers.length === 0),
      limits: held(limitLines, limitLines.length === 0),
      output: output.trim() || null,
      sample: held([transcript.trim(), trace.trim()], !transcript.trim() && !trace.trim()),
    };
  };
  const QUESTION_OF: Partial<Record<AgentAnswer, AgentStated>> = { purpose: "name", harness: "where", model: "where" };
  /** AG-04: where each answer that will be stored came from. One that was given and not changed keeps where it was from; one kept before this was recorded says nothing. */
  const froms = (): AnswerFroms => {
    const now = values();
    const hiddenModel = hiddenModelName(harnessTool(setup.harness));
    return Object.fromEntries(
      (Object.keys(now) as AgentAnswer[]).flatMap((key): [string, AnswerFrom][] => {
        const question = QUESTION_OF[key] ?? (key as AgentStated);
        if (off(question)) return key === "purpose" ? [] : [[key, { from: "you" }]];
        if (now[key] === null) return [];
        if (given && given.values[key] === now[key]) return given.froms[key] ? [[key, given.froms[key]]] : [];
        // A harness that hides its model saves its own name: nobody chose one.
        return [[key, { from: key === "model" && hiddenModel && setup.models[0]?.model === hiddenModel ? "built_in" : "you" }]];
      }),
    );
  };

  /** The answers as they will be stored; a state that stands in place of one leaves it out. */
  const input = (): AddAgentInput => {
    const said = behaviour();
    const runs = edit || loaded ? undefined : nearestRuns(said);
    const shared = file ? (withoutNotShared({ agent_file: file }, states).agent_file as AgentFile) : null;
    const where = off("where");
    // An answer to a question that no longer applies goes with it.
    const { schedule_ends: ending, ...others } = states;
    const kept: AnswerStates = ending && asksScheduleEnd(starts) ? { ...others, schedule_ends: ending } : others;
    return {
      kind,
      name: off("name") ? null : name.trim() || null,
      ...(where ? { model: "" } : savedModels(setup)),
      harness: where ? null : setup.harness,
      ...(!where && !setup.harness && setup.builtInCode ? { builtInCode: true } : null),
      tools: off("tools") ? [] : setup.tools,
      ...(!off("instructions") && instructions.trim() ? { instructions } : null),
      ...(runs ? { runs } : null),
      ...(!off("memory") && setup.memory?.trim() ? { memory: setup.memory.trim() } : null),
      ...(!off("helpers") && helpers.length ? { helpers } : null),
      ...(!off("limits") && limitLines.length ? { limits: limitLines } : null),
      ...(!off("output") && output.trim() ? { output: output.trim() } : null),
      ...(!off("sample") && transcript.trim() ? { sample: transcript.trim() } : null),
      ...(!off("sample") && trace.trim() ? { traceUrl: trace.trim() } : null),
      ...(kind === "team" && pattern ? { pattern } : null),
      ...(!off("name") && purpose.trim() ? { purpose: purpose.trim() } : null),
      ...(said ? { behaviour: said } : null),
      ...(!off("at_once") && (atOnceLimit !== null || (oneSaid && atOnce === null)) ? { counts: { limit: atOnceLimit, one: oneSaid && atOnce === null } } : null),
      ...(team ? { owned: { starts: !followTeam.starts && !off("starts"), finishes: !followTeam.finishes && !off("finishes"), atOnce: !followTeam.atOnce && !off("at_once") } } : null),
      ...(!off("approvals") && !followSession && approvalHere ? { approval: approvalHere } : null),
      ...(!off("approvals") && !followSession && ownHere ? { ownMode: ownHere } : null),
      ...((edit || loaded) && channels.length > 0 ? { channels } : null),
      ...(!off("tools") && builtInTools.length > 0 ? { builtInTools } : null),
      ...(shared ? { file: shared } : null),
      ...(Object.keys(kept).length > 0 ? { states: kept } : null),
    };
  };
  const saved = (): AddAgentInput => ({ ...input(), from: froms() });
  useLayoutEffect(() => {
    if (!giving.current) return;
    const from = giving.current;
    giving.current = null;
    setGiven({ values: values(), froms: from });
  });
  const opened = useRef(JSON.stringify(input()));

  const snapshot = (): Held => ({ name, purpose, instructions, setup, starts, scheduleEnds, finishes, atOnce, count, atOnceLimit, oneSaid, followTeam, approval, ownMode, followSession, channels, helpers, limits, output, trace, transcript, pattern, facts, insideModel, changedIn, builtInTools, file, states });
  const restore = (held: Held) => {
    setName(held.name);
    setPurpose(held.purpose);
    setInstructions(held.instructions);
    setSetup(held.setup);
    setStarts(held.starts);
    setFinishes(held.finishes);
    setAtOnce(held.atOnce);
    setScheduleEnds(held.scheduleEnds);
    setCount(held.count);
    setAtOnceLimit(held.atOnceLimit);
    setOneSaid(held.oneSaid);
    setFollowTeam(held.followTeam);
    setApproval(held.approval);
    setOwnMode(held.ownMode);
    setFollowSession(held.followSession);
    setChannels(held.channels);
    setHelpers(held.helpers);
    setLimits(held.limits);
    setOutput(held.output);
    setTrace(held.trace);
    setTranscript(held.transcript);
    setPattern(held.pattern);
    setFacts(held.facts);
    setInsideModel(held.insideModel);
    setChangedIn(held.changedIn);
    setBuiltInTools(held.builtInTools);
    setFile(held.file);
    setStates(held.states);
  };

  /* AG-02: an agent that is there puts its answers in the controls; leaving it puts back a new agent's, so none of its setup is
     carried into another. `opened` is taken again once the controls hold them: what differs from it is what changed. */
  const rebase = useRef(false);
  const load = (agent: { id: string; current: AgentCurrent } | null, as: AgentPath | null) => {
    const from = agent?.current;
    setLoaded(agent);
    setName(from?.name ?? "");
    setPurpose(from?.purpose ?? "");
    setInstructions(from?.instructions ?? seed?.instructions ?? "");
    setSetup(from?.setup ?? newSetup(as));
    setStarts(from?.behaviour?.starts ?? []);
    setFinishes(from?.behaviour?.finishes ?? null);
    setAtOnce(from?.behaviour?.atOnce ?? null);
    setScheduleEnds(from?.behaviour?.scheduleEnds ?? null);
    setCount(from?.behaviour?.atOnce ? String(from.behaviour.atOnce) : String(SEVERAL));
    setApproval(from?.approval ?? null);
    setOwnMode(from?.ownMode ?? null);
    setFollowSession(!from && Boolean(inherited?.session?.mode));
    setBuiltInTools(from?.builtInTools ?? []);
    setFile(from?.file ?? null);
    setPasted(NO_FILE);
    setStates(from?.states ?? {});
    setGiven(null);
    giving.current = from ? (from.from ?? {}) : null;
    setChannels(from?.channels ?? []);
    setHelpers(from?.helpers ?? []);
    setLimits((from?.limits ?? []).join("\n"));
    setOutput(from?.output ?? "");
    setTrace(from?.trace ?? "");
    setTranscript(from?.transcript ?? "");
    setChanging([]);
    setChangedIn(null);
    setAgentChanged(null);
    rebase.current = true;
  };
  /** A path that does not ask the model starts with none, so a default nobody chose is never saved. */
  const newSetup = (as: AgentPath | null): AgentSetupValue => (as === "ownRun" ? { harness: null, models: [{ model: null, role: "main" }], tools: [] } : firstSetup(seed));
  const record = (as: AgentPath) => {
    if (as === path) return;
    // Another path is not the file's agent: what was read goes with it.
    if (loaded || file) load(null, as);
    else if (as === "ownRun" ? JSON.stringify(setup) === JSON.stringify(firstSetup(seed)) : modelless) setSetup(newSetup(as));
    setIsNew(false);
    setPath(as);
  };
  /** AG-03: a file's answers into the controls, in place of what the last one gave; what no file answers stays as it is. */
  const applyFile = (next: PastedFile) => {
    setPasted(next);
    const { read } = readAgentFile(next.text, next);
    const was = file;
    if (!read) {
      if (was) takeFile(null);
      return setFile(null);
    }
    takeFile(read);
    setFile({ format: read.format, ...(next.path ? { path: next.path } : null), text: next.text });
  };
  const takeFile = (read: AgentFileRead | null) => {
    setPath("made");
    setName((read?.name ?? "").slice(0, TITLE_MAX));
    setPurpose((read?.description ?? "").replace(/\s+/g, " ").slice(0, PURPOSE_MAX));
    setInstructions(read?.instructions ?? "");
    setBuiltInTools(read?.builtInTools ?? []);
    // A file that names no model runs on its session's.
    const sessionModel = read && inSession?.harness && toolFor(inSession.harness)?.id === read.harness ? inSession.model : null;
    const { memory: _held, ...before } = froms();
    // What the last file said it remembers goes with it.
    const kept = _held?.from === "file" ? "" : (setup.memory ?? "");
    const memory = read?.memory ? fileMemoryLine(read.memory) : kept;
    setSetup(() => (read ? { harness: read.harness, models: [{ model: read.model?.name ?? sessionModel ?? null, role: "main" }], tools: read.tools, ...(memory ? { memory } : null) } : firstSetup(seed)));
    setApproval(read?.approval ?? null);
    setOwnMode(read?.mode ? { harness: read.harness, name: read.mode } : null);
    setFollowSession(Boolean(session) && !read?.mode);
    // AG-04: each answer the file gave. A harness that is its session's is the session's; the others the builder gave stay theirs.
    const { name: _n, purpose: _p, instructions: _i, harness: _h, model: _m, tools: _t, approvals: _a, ...rest } = before;
    const fromSession = inSession ? ({ from: "session", session: inSession.number } as const) : null;
    const theirs = { from: "file" } as const;
    const sameHarness = Boolean(read && inSession?.harness && toolFor(inSession.harness)?.id === read.harness);
    giving.current = read
      ? { ...rest, name: theirs, purpose: theirs, instructions: theirs, harness: sameHarness && fromSession ? fromSession : theirs, model: read.model || !sessionModel || !fromSession ? theirs : fromSession, tools: theirs, approvals: theirs, ...(read.memory ? { memory: theirs } : _held && _held.from !== "file" ? { memory: _held } : null) }
      : rest;
  };
  const pathBefore = useRef<AgentPath | null>(null);
  const openPaste = () => {
    pathBefore.current = path;
    if (loaded) load(null, "made");
    setIsNew(false);
    setPasting(true);
  };
  const closePaste = () => {
    if (!file && path !== pathBefore.current) setPath(pathBefore.current);
    setPasting(false);
  };
  const pickAgent = (id: string) => {
    if (id === loaded?.id) return;
    const picked = paths?.agents.find((agent) => agent.id === id)?.current();
    if (!picked) return;
    setIsNew(false);
    load({ id, current: picked }, path);
  };
  useEffect(() => {
    if (!rebase.current) return;
    rebase.current = false;
    opened.current = JSON.stringify(input());
  });

  /** SW-07a P1: back to the team's answer for one of the three, leaving the other two as they are. */
  const followTeamFor = (key: keyof BehaviourOwned) => {
    if (!team) return;
    const said = team.behaviour;
    if (key === "starts") {
      setStarts(said.starts);
      setScheduleEnds(said.scheduleEnds ?? null);
    }
    if (key === "finishes") setFinishes(said.finishes);
    if (key === "atOnce") {
      setAtOnce(said.atOnce);
      setCount(said.atOnce ? String(said.atOnce) : String(SEVERAL));
    }
    setFollowTeam((now) => ({ ...now, [key]: true }));
  };
  /** "From Team 3 · On a schedule" with Change, while this answer follows the team. */
  const followingTeam = (key: keyof BehaviourOwned, answer: string | null): ReactNode =>
    team && followTeam[key] ? (
      <Block noRule testId="agent-from-team">
        <span style={BODY_TEXT}>{[AGENT_DIALOG_COPY.fromTeam(team.label), answer].filter(Boolean).join(" · ")}</span>
        <span>
          <TextLink phone={phone} onClick={() => setFollowTeam((now) => ({ ...now, [key]: false }))}>
            {AGENT_DIALOG_COPY.change}
          </TextLink>
        </span>
      </Block>
    ) : null;
  /** "Use the team's answer", under an answer made its own. */
  const backToTeam = (key: keyof BehaviourOwned): ReactNode =>
    team && !followTeam[key] ? (
      <span data-testid="agent-use-team">
        <TextLink phone={phone} onClick={() => followTeamFor(key)}>
          {AGENT_DIALOG_COPY.useTeam}
        </TextLink>
      </span>
    ) : null;

  const startsAnswer = starts.length > 0 ? starts.map(startLabel).join(", ") : null;
  const finish = finishesOf(finishes);
  const finishesAnswer = finish ? finishLabel(finish) : null;
  const scheduleEnd = scheduleEndOf(scheduleEnds);
  const scheduleEndsAnswer = scheduleEnd ? scheduleEndLabel(scheduleEnd) : null;
  const atOnceAnswer = [atOnce !== null ? atOnceLabel(atOnce) : oneSaid || (team && !followTeam.atOnce) ? AGENT_DIALOG_COPY.oneAtOnce : null, atOnceLimit !== null ? AGENT_DIALOG_COPY.limitOf(countWords(atOnceLimit)) : null].filter(Boolean).join(" · ") || null;
  /** SW-07a P1: the review says "From the team: Once" for an answer it follows, its own answer with "Changed for this agent" else. */
  const reviewOf = (key: keyof BehaviourOwned, answer: string | null) =>
    states[key === "atOnce" ? "at_once" : key]
      ? { answer: statedAnswer(team && followTeam[key] ? null : answer, states[key === "atOnce" ? "at_once" : key]), source: null }
      : team && followTeam[key] ? { answer: answer ? AGENT_DIALOG_COPY.fromTheTeam(answer) : null, source: null } : { answer, source: team ? AGENT_DIALOG_COPY.changedHere : null };
  /** AG-05: its session's mode, by the harness's own name for it, when it ran in the same one. */
  const sessionMode = session && (!session.harness || sameTool(session.harness, setup.harness)) ? (modes.find((entry) => entry.reads === session.mode)?.name ?? null) : null;
  const sessionLabel = session ? (sessionMode ?? approvalLabel(session.mode, setup.harness)) : null;
  const pickMode = (picked: string) => {
    if (!setup.harness) return;
    setFollowSession(false);
    setOwnMode({ harness: setup.harness, name: picked });
    setApproval(modes.find((entry) => entry.name === picked)?.reads ?? null);
  };
  const channelOptions = inherited?.channels ?? [];
  const takesChannels = Boolean(edit) && starts.some((entry) => entry.on === "event" || entry.on === "background");

  const usesAnswer = [
    setup.harness ? (toolName(setup.harness) ?? setup.harness) : setup.builtInCode ? AGENT_SETUP_COPY.ownCode : null,
    isTeam ? null : setup.models.map((row) => modelLabel(row.model) || row.model).filter(Boolean).join(", ") || null,
    toolNames.length + builtInTools.length > 0 ? AGENT_DIALOG_COPY.toolsAnswer(toolNames.length + builtInTools.length) : null,
  ].filter(Boolean).join(" · ");
  const producedAnswer = [output.trim() || null, kind === "team" && pattern ? AGENT_PATTERN_LABEL[pattern] : null].filter(Boolean).join(" · ");

  /** AG-04: a question's controls, with Not shared and the other states under them. */
  const withState = (key: AgentStated, label: string, controls: ReactNode): ReactNode => (
    <AnswerStateField
      label={label}
      state={states[key] ?? null}
      phone={phone}
      onChange={(next) =>
        setStates((now) => {
          const { [key]: _was, ...others } = now;
          return next ? { ...others, [key]: next } : others;
        })
      }
    >
      {controls}
    </AnswerStateField>
  );
  const ROWS = AGENT_DIALOG_COPY.rows;
  const nameRow = (placeholder = defaultName) => (
    <Row id={`${uid}-name`} label={AGENT_DIALOG_COPY.name} phone={phone} noRule>
      <FieldInput phone={phone} id={`${uid}-name`} value={name} maxLength={TITLE_MAX} placeholder={placeholder} onChange={(event) => setName(event.target.value)} />
    </Row>
  );
  const purposeRow = (label: string, placeholder: string) => (
    <Row id={`${uid}-purpose`} label={label} phone={phone}>
      <FieldInput phone={phone} id={`${uid}-purpose`} value={purpose} maxLength={PURPOSE_MAX} placeholder={placeholder} onChange={(event) => setPurpose(event.target.value)} />
    </Row>
  );
  /** AG-03: the harness's own tools, each with its remove; nothing when it has none. */
  const builtInTags =
    builtInTools.length > 0 ? (
      <>
        <Hint>{AGENT_DIALOG_COPY.builtInTools}</Hint>
        <TagList label={AGENT_DIALOG_COPY.builtInTools}>
          {builtInTools.map((tool) => (
            <RemovableTag key={tool} removeLabel={AGENT_DIALOG_COPY.removeBuiltIn(tool)} phone={phone} onRemove={() => setBuiltInTools((now) => now.filter((other) => other !== tool))}>
              {tool}
            </RemovableTag>
          ))}
        </TagList>
      </>
    ) : null;

  /** AG-09: asked of one that starts on its own; kept in sight where it was answered before. */
  const memoryScreen: ProgressionScreen<Answers> = {
    id: "memory",
    title: AGENT_DIALOG_COPY.questions.memory,
    // A file's own word for it is an answer still to look at.
    ...(fileMemory && setup.memory === fileMemoryLine(fileMemory) ? { answered: false } : null),
    answer: statedAnswer(setup.memory?.trim() || null, states.memory),
    render: () =>
      withState(
        "memory",
        ROWS.memory,
        <Block label={AGENT_DIALOG_COPY.memory} noRule testId="agent-memory">
          <BlockHead label={AGENT_DIALOG_COPY.memory} />
          <Hint>{AGENT_DIALOG_COPY.memoryLine}</Hint>
          {parts.memory}
          {edit?.slots?.memory}
        </Block>,
      ),
  };
  const scheduleEndsScreen: ProgressionScreen<Answers> = {
    id: "scheduleEnds",
    title: AGENT_DIALOG_COPY.questions.scheduleEnds,
    shownWhen: (answers) => asksScheduleEnd(answers.starts),
    answer: states.schedule_ends ? statedAnswer(null, states.schedule_ends) : team && followTeam.starts ? (scheduleEndsAnswer ? AGENT_DIALOG_COPY.fromTheTeam(scheduleEndsAnswer) : null) : scheduleEndsAnswer,
    render: () =>
      withState("schedule_ends", ROWS.scheduleEnds, followingTeam("starts", scheduleEndsAnswer) ?? (
        <Block noRule testId="agent-schedule-ends">
          <ScheduleEndField name={`${uid}-schedule-ends`} value={scheduleEnds} onChange={setScheduleEnds} phone={phone} />
        </Block>
      )),
  };
  /** AG-09: never asked. One that is answered is in its group of the review too. */
  const neverAsked: ProgressionScreen<Answers>[] = [
    {
      id: "helpers",
      title: AGENT_DIALOG_COPY.questions.helpers,
      answer: statedAnswer(helpers.length > 0 ? AGENT_DIALOG_COPY.helpersAnswer(helpers.length) : null, states.helpers),
      render: () =>
        withState(
          "helpers",
          ROWS.helpers,
          <Block noRule testId="agent-helpers">
            <HelpersField helpers={helpers} toolNames={toolNames} decisions={[]} phone={phone} onChange={setHelpers} bare />
          </Block>,
        ),
    },
    {
      id: "limits",
      title: AGENT_DIALOG_COPY.questions.limits,
      answer: statedAnswer(limitLines.length > 0 ? AGENT_DIALOG_COPY.limitsAnswer(limitLines.length) : null, states.limits),
      render: () =>
        withState(
          "limits",
          ROWS.limits,
          <Block noRule testId="agent-limits">
            <Hint>{AGENT_DIALOG_COPY.limitsLine}</Hint>
            <FieldArea phone={phone} aria-label={AGENT_DIALOG_COPY.limits} rows={3} value={limits} placeholder={AGENT_DIALOG_COPY.limitsPlaceholder} onChange={(event) => setLimits(event.target.value)} />
            {limitsWhy ? <Hint testId="agent-refusal">{limitsWhy}</Hint> : null}
          </Block>,
        ),
    },
    {
      id: "sample",
      title: AGENT_DIALOG_COPY.questions.sample,
      answer: statedAnswer([transcript.trim() ? AGENT_DIALOG_COPY.sample : null, trace.trim() || null].filter(Boolean).join(" · ") || null, states.sample),
      render: () =>
        withState(
          "sample",
          ROWS.transcript,
          <Block noRule label={AGENT_DIALOG_COPY.sample} testId="agent-sample">
            {edit ? null : (
              <Row id={`${uid}-trace`} label={AGENT_DIALOG_COPY.trace} phone={phone} noRule>
                <FieldInput phone={phone} id={`${uid}-trace`} inputMode="url" value={trace} onChange={(event) => setTrace(event.target.value)} />
              </Row>
            )}
            {traceWhy ? <Hint testId="agent-refusal">{traceWhy}</Hint> : null}
            <BlockHead label={AGENT_DIALOG_COPY.sample} htmlFor={`${uid}-sample`} />
            <FieldArea phone={phone} id={`${uid}-sample`} rows={4} mono maxLength={SAMPLE_MAX} value={transcript} placeholder={AGENT_DIALOG_COPY.transcriptPlaceholder} onChange={(event) => setTranscript(event.target.value)} />
            <Hint>{AGENT_DIALOG_COPY.keyNames}</Hint>
          </Block>,
        ),
    },
  ];
  // The window of an agent that is there has its supporting model calls in a block of its own.
  const asides = neverAsked
    .filter((screen) => !((edit || loaded) && screen.id === "helpers"))
    .map((screen): ProgressionScreen<Answers> => ({ ...screen, aside: true, grouped: screen.answer !== null }));
  const memoryAsked = startsOnItsOwn(starts) || Boolean(current?.setup.memory?.trim() || current?.states?.memory);

  const full: ProgressionScreen<Answers>[] = [
    {
      id: "name",
      title: AGENT_DIALOG_COPY.questions.name,
      required: !edit,
      answered: off("name") || Boolean(name.trim()),
      answer: off("name") ? statedAnswer(null, states.name) : [name.trim() || (edit ? defaultName : null), purpose.trim() || null].filter(Boolean).join(" · ") || null,
      render: () => (
        <>
          {withState("name", ROWS.name, <>{nameRow()}{purposeRow(AGENT_DIALOG_COPY.purpose, AGENT_DIALOG_COPY.purposePlaceholder)}</>)}
          {withState(
            "instructions",
            ROWS.instructions,
            <Block label={isTeam ? TEAM_INSTRUCTIONS_COPY.label : AGENT_DIALOG_COPY.instructions} testId="agent-instructions">
              <BlockHead label={isTeam ? TEAM_INSTRUCTIONS_COPY.label : AGENT_DIALOG_COPY.instructions} htmlFor={`${uid}-instructions`} />
              <FieldArea phone={phone} id={`${uid}-instructions`} rows={4} value={instructions} placeholder={isTeam ? TEAM_INSTRUCTIONS_COPY.placeholder : AGENT_DIALOG_COPY.instructionsPlaceholder} onChange={(event) => setInstructions(event.target.value)} />
            </Block>,
          )}
        </>
      ),
    },
    {
      id: "starts",
      title: AGENT_DIALOG_COPY.questions.starts,
      ...reviewOf("starts", startsAnswer),
      render: () =>
        withState("starts", ROWS.starts, followingTeam("starts", startsAnswer) ?? (
          <Block noRule testId="agent-starts">
            <StartsField starts={starts} onChange={setStarts} phone={phone} />
            {takesChannels && channelOptions.length > 0 ? (
              <div role="group" aria-label={AGENT_DIALOG_COPY.channels} style={PANEL_LIST}>
                <Hint>{AGENT_DIALOG_COPY.channels}</Hint>
                {channelOptions.map((channel) => (
                  <label key={channel.id} style={BODY_TEXT}>
                    <Inline>
                      <Checkbox checked={channels.includes(channel.id)} onChange={(event) => setChannels((now) => (event.target.checked ? [...now.filter((id) => id !== channel.id), channel.id] : now.filter((id) => id !== channel.id)))} />
                      {channel.name}
                    </Inline>
                  </label>
                ))}
              </div>
            ) : null}
            {backToTeam("starts")}
          </Block>
        )),
    },
    scheduleEndsScreen,
    {
      id: "finishes",
      title: AGENT_DIALOG_COPY.questions.finishes,
      ...reviewOf("finishes", finishesAnswer),
      render: () =>
        withState("finishes", ROWS.finishes, followingTeam("finishes", finishesAnswer) ?? (
          <Block noRule testId="agent-finishes">
            <FinishesField finishes={finishes} onChange={setFinishes} reviews={reviews} phone={phone} />
            {finishes?.ends.includes("condition") ? edit?.slots?.changes : null}
            {backToTeam("finishes")}
          </Block>
        )),
    },
    {
      id: "atOnce",
      title: AGENT_DIALOG_COPY.questions.atOnce,
      shownWhen: (answers) => asksAtOnce(answers.starts) || hadAtOnce,
      ...reviewOf("atOnce", atOnceAnswer),
      render: () =>
        withState("at_once", ROWS.atOnce, followingTeam("atOnce", atOnceAnswer) ?? (
          <Block noRule testId="agent-at-once">
            <ChoiceRows<"one" | "several" | "none">
              label={AGENT_DIALOG_COPY.atOnce}
              name={`${uid}-at-once`}
              phone={phone}
              value={atOnce !== null ? "several" : oneSaid || team ? "one" : "none"}
              onChange={(next) => {
                setOneSaid(next === "one");
                setAtOnce(next === "several" ? Math.max(SEVERAL, whole(count, 1, Number.MAX_SAFE_INTEGER) ?? SEVERAL) : null);
              }}
              rows={[
                { value: "one", label: AGENT_DIALOG_COPY.oneAtOnce },
                { value: "several", label: AGENT_DIALOG_COPY.several },
                // An agent of a team answers for itself or follows its team.
                ...(team ? [] : [{ value: "none" as const, label: AGENT_DIALOG_COPY.notRecorded }]),
              ]}
            />
            {atOnce !== null ? (
              <Inline>
                <span style={BODY_TEXT}>{AGENT_DIALOG_COPY.count}</span>
                <FieldInput
                  phone={phone}
                  width={NARROW.count}
                  inputMode="numeric"
                  aria-label={AGENT_DIALOG_COPY.count}
                  value={count}
                  maxLength={9}
                  onChange={(event) => setCount(event.target.value.replace(/[^0-9]/g, ""))}
                  onBlur={() => {
                    const n = whole(count, 1, Number.MAX_SAFE_INTEGER) ?? SEVERAL;
                    setCount(String(n));
                    // One at a time is the first choice.
                    setAtOnce(n > 1 ? n : null);
                    setOneSaid(n === 1);
                  }}
                />
              </Inline>
            ) : null}
            <CountField label={AGENT_DIALOG_COPY.atOnceLimit} value={atOnceLimit} onChange={setAtOnceLimit} phone={phone} />
            {backToTeam("atOnce")}
          </Block>
        )),
    },
    {
      id: "uses",
      title: AGENT_DIALOG_COPY.questions.uses,
      shownWhen: (answers) => !answers.isTeam,
      required: true,
      answered: ready,
      answer: usesAnswer || null,
      render: () => (
        <>
          {withState(
            "where",
            ROWS.model,
            <>
              {parts.models}
              <Block label={AGENT_SETUP_COPY.runsIn} testId="agent-runs-in">
                <BlockHead label={AGENT_SETUP_COPY.runsIn} />
                {parts.host}
              </Block>
            </>,
          )}
          {withState(
            "tools",
            ROWS.tools,
            <Block label={AGENT_DIALOG_COPY.tools} testId="agent-tools">
              <BlockHead label={AGENT_DIALOG_COPY.tools} />
              {builtInTags}
              {parts.tools}
            </Block>,
          )}
        </>
      ),
    },
    ...(isTeam ? [] : [memoryAsked ? memoryScreen : { ...memoryScreen, aside: true }]),
    {
      id: "approvals",
      title: AGENT_DIALOG_COPY.questions.approvals,
      shownWhen: (answers) => !answers.isTeam,
      answer: statedAnswer(followSession && sessionLabel ? sessionLabel : (ownHere?.name ?? (approvalHere ? approvalLabel(approvalHere, setup.harness) : null)), states.approvals),
      source: followSession && session ? `From Session ${session.number}` : session && (ownHere || approvalHere) ? AGENT_DIALOG_COPY.changedHere : null,
      render: () =>
        withState("approvals", ROWS.approvals, modes.length > 0 && setup.harness ? (
          <Block noRule testId="agent-own-modes">
            <Inline>
              <ToolMark tool={setup.harness} size={16} />
              <span style={HINT}>{[AGENT_DIALOG_COPY.ownModes(toolName(setup.harness) ?? setup.harness), session && sessionMode ? AGENT_DIALOG_COPY.sessionUsed(session.number, sessionMode) : null].filter(Boolean).join(" ")}</span>
            </Inline>
            {!followSession && approvalHere && !ownHere ? <span style={HINT}>{APPROVALS_COPY.recordedAs(APPROVAL_LABEL[approvalHere])}</span> : null}
            <ChoiceRows ruled label={AGENT_DIALOG_COPY.approvals} name={`${uid}-approvals`} phone={phone} value={(followSession ? sessionMode : ownHere?.name) ?? ""} onChange={pickMode} rows={modes.map((entry) => ({ value: entry.name, label: entry.name, line: entry.line, mono: true }))} />
          </Block>
        ) : session && followSession ? (
          <Block noRule testId="agent-from-session">
            <span style={BODY_TEXT}>{AGENT_DIALOG_COPY.fromSession(session.number, sessionLabel ?? "")}</span>
            <span>
              <TextLink
                phone={phone}
                onClick={() => setFollowSession(false)}
              >
                {AGENT_DIALOG_COPY.change}
              </TextLink>
            </span>
          </Block>
        ) : (
          <Block noRule testId="agent-approvals">
            {approvalHere && !ownHere ? <span style={HINT}>{APPROVALS_COPY.recordedAs(APPROVAL_LABEL[approvalHere])}</span> : null}
            {modeHarness ? (
              <>
                <Row id={`${uid}-mode`} label={AGENT_DIALOG_COPY.modeName} phone={phone} noRule>
                  <FieldInput
                    phone={phone}
                    id={`${uid}-mode`}
                    value={ownHere?.name ?? ""}
                    maxLength={OWN_MODE_MAX}
                    placeholder={AGENT_DIALOG_COPY.modePlaceholder}
                    onChange={(event) => {
                      setOwnMode(event.target.value ? { harness: modeHarness, name: event.target.value } : null);
                      setApproval(null);
                    }}
                  />
                </Row>
                <Hint>{setup.harness ? AGENT_DIALOG_COPY.modeNameHint(toolName(setup.harness) ?? setup.harness) : AGENT_DIALOG_COPY.modeNameCode}</Hint>
              </>
            ) : (
              <Hint>{AGENT_DIALOG_COPY.modeNeedsHarness}</Hint>
            )}
          </Block>
        )),
    },
    {
      id: "produced",
      title: AGENT_DIALOG_COPY.questions.produced,
      answer: statedAnswer(producedAnswer || null, states.output),
      render: () => (
        <>
          {isTeam ? null : withState("output", ROWS.made,
            <Row id={`${uid}-output`} label={AGENT_DIALOG_COPY.output} phone={phone} noRule>
              <FieldInput phone={phone} id={`${uid}-output`} maxLength={OUTPUT_MAX} value={output} placeholder={AGENT_DIALOG_COPY.outputPlaceholder} onChange={(event) => setOutput(event.target.value)} />
            </Row>,
          )}
          {kind === "team" ? (
            <Block label={AGENT_DIALOG_COPY.pattern} noRule={isTeam} testId="agent-pattern">
              <BlockHead label={AGENT_DIALOG_COPY.pattern} />
              <ChoiceGrid<AgentPattern> label={AGENT_DIALOG_COPY.pattern} items={TEAM_LAYOUTS.map((value) => ({ value, label: AGENT_PATTERN_LABEL[value] }))} value={pattern} onChange={setPattern} phone={phone} columns={2} allowClear />
            </Block>
          ) : null}
        </>
      ),
    },
    ...(isTeam ? [] : asides),
  ];

  const asked = (id: string) => full.find((question) => question.id === id) as ProgressionScreen<Answers>;
  const R = RECORDING_COPY.questions;
  const instructionsBlock = () => (
    <Block noRule testId="agent-instructions">
      <FieldArea phone={phone} aria-label={AGENT_DIALOG_COPY.instructions} rows={8} value={instructions} placeholder={AGENT_DIALOG_COPY.instructionsPlaceholder} onChange={(event) => setInstructions(event.target.value)} />
    </Block>
  );
  const whereBlocks = () => (
    <>
      <Block label={AGENT_SETUP_COPY.runsIn} noRule testId="agent-runs-in">
        <BlockHead label={AGENT_SETUP_COPY.runsIn} />
        {parts.host}
      </Block>
      {parts.models}
    </>
  );
  const toolsBlock = () => (
    <Block noRule testId="agent-tools">
      {builtInTags}
      {parts.tools}
    </Block>
  );
  const nameAnswer = statedAnswer([name.trim() || null, purpose.trim() || null].filter(Boolean).join(" · ") || null, states.name);
  const whereAnswer = [setup.harness ? (toolName(setup.harness) ?? setup.harness) : setup.builtInCode ? AGENT_SETUP_COPY.ownCode : null, setup.models.map((row) => modelLabel(row.model) || row.model).filter(Boolean).join(", ") || null].filter(Boolean).join(" · ") || null;

  /** What differs from the agent as it is, for "What changed?". */
  const was = loaded?.current;
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const changed = was
    ? AGENT_CHANGES.filter((change) => {
        // AG-04: a state put on or taken off is a change too.
        const stated: readonly AgentStated[] = change === "behaviour" ? ["starts", "schedule_ends", "finishes"] : [change];
        if (stated.some((key) => states[key] !== was.states?.[key])) return true;
        if (change === "instructions") return instructions !== was.instructions;
        if (change === "where") return !same([setup.harness, setup.builtInCode === true, setup.models], [was.setup.harness, was.setup.builtInCode === true, was.setup.models]);
        if (change === "tools") return !same([setup.tools, builtInTools], [was.setup.tools, was.builtInTools ?? []]);
        if (change === "approvals") return approval !== (was.approval ?? null) || !same(ownMode, was.ownMode ?? null);
        return !sameBehaviour(behaviour() ?? NO_BEHAVIOUR, was.behaviour ?? NO_BEHAVIOUR);
      })
    : [];
  /** A run of an agent that is there, beside the agent: what it fills in, and what differs. */
  const run = path === "ownRun" && was ? runBeside(was.behaviour ?? NO_BEHAVIOUR, behaviour() ?? NO_BEHAVIOUR) : null;
  const stepPicked = paths?.steps.find((step) => step.id === stepId) ?? null;
  const agentPicked = paths?.agents.find((agent) => agent.id === loaded?.id) ?? null;
  const agentRows = (more: { value: string; label: string }[] = []) => [...(paths?.agents ?? []).map((agent) => ({ value: agent.id, label: agent.label })), ...more];

  /** AG-02: the paths' own screens; the others are the agent's, as every agent is asked them. */
  const pathScreens: ProgressionScreen<Answers>[] = [
    { id: "work", title: R.work, required: true, answered: off("name") || Boolean(name.trim()), answer: nameAnswer, render: () => withState("name", ROWS.name, <>{nameRow()}{purposeRow(RECORDING_COPY.didWhat, RECORDING_COPY.didWhatPlaceholder)}</>) },
    { id: "named", title: AGENT_DIALOG_COPY.questions.name, required: true, answered: off("name") || Boolean(name.trim()), answer: nameAnswer, render: () => withState("name", ROWS.name, <>{nameRow()}{purposeRow(AGENT_DIALOG_COPY.purpose, AGENT_DIALOG_COPY.purposePlaceholder)}</>) },
    { id: "instructions", title: R.instructions, answer: statedAnswer(instructions.trim() || null, states.instructions), render: () => withState("instructions", ROWS.instructions, instructionsBlock()) },
    { id: "where", title: R.where, required: modelAsked, answered: ready, answer: statedAnswer(whereAnswer, states.where), render: () => withState("where", ROWS.model, whereBlocks()) },
    { id: "tools", title: R.tools, answer: statedAnswer([...builtInTools, ...toolNames].join(", ") || null, states.tools), render: () => withState("tools", ROWS.tools, toolsBlock()) },
    asked("approvals"),
    path === "ownRun" || fromFile ? { ...asked("starts"), title: R.ownStarts } : asked("starts"),
    scheduleEndsScreen,
    asked("finishes"),
    asked("atOnce"),
    asked("produced"),
    memoryScreen,
    ...asides,
    {
      id: "which",
      title: R.which,
      required: true,
      answer: agentPicked?.label ?? null,
      render: () => (
        <Block noRule testId="agent-which">
          <ChoiceRows<string> label={R.which} name={`${uid}-which`} phone={phone} value={loaded?.id ?? ""} onChange={pickAgent} rows={agentRows()} />
        </Block>
      ),
    },
    {
      id: "whichOrNew",
      title: R.whichOrNew,
      required: true,
      answered: isNew ? Boolean(name.trim()) : Boolean(loaded),
      answer: isNew ? name.trim() || null : (agentPicked?.label ?? null),
      render: () => (
        <>
          <Block noRule testId="agent-which">
            <ChoiceRows<string>
              label={R.whichOrNew}
              name={`${uid}-which`}
              phone={phone}
              value={isNew ? NEW_AGENT : (loaded?.id ?? "")}
              onChange={(id) => {
                if (id !== NEW_AGENT) return pickAgent(id);
                if (loaded) load(null, path);
                setIsNew(true);
              }}
              rows={agentRows([{ value: NEW_AGENT, label: RECORDING_COPY.newAgent }])}
            />
          </Block>
          {isNew ? nameRow() : null}
        </>
      ),
    },
    {
      id: "changed",
      title: R.changed,
      required: true,
      answer: changed.map((change) => RECORDING_COPY.changes[change]).join(", ") || null,
      render: () => (
        <ChangedField
          open={AGENT_CHANGES.filter((change) => changing.includes(change) || changed.includes(change))}
          onOpen={setChanging}
          fields={{ instructions: () => withState("instructions", ROWS.instructions, instructionsBlock()), where: () => withState("where", ROWS.model, whereBlocks()), tools: () => withState("tools", ROWS.tools, toolsBlock()), approvals: asked("approvals").render, behaviour: () => <>{asked("starts").render()}{asksScheduleEnd(starts) ? <><BlockHead label={AGENT_DIALOG_COPY.questions.scheduleEnds} />{scheduleEndsScreen.render()}</> : null}{asked("finishes").render()}</> }}
        />
      ),
    },
    {
      id: "changedIn",
      title: R.changedIn,
      answer: paths?.steps.find((step) => step.id === changedIn)?.label ?? null,
      render: () => (
        <Row id={`${uid}-changed-in`} label={RECORDING_COPY.changedInField} group phone={phone} noRule>
          <PickMenu<string> id={`${uid}-changed-in`} label={RECORDING_COPY.changedInField} options={(paths?.steps ?? []).filter((step) => step.id !== loaded?.id).map((step) => ({ value: step.id, label: step.label }))} value={changedIn} onChange={setChangedIn} placeholder={RECORDING_COPY.pickStep} phone={phone} field />
        </Row>
      ),
    },
    {
      id: "whose",
      title: R.whose,
      shownWhen: () => Boolean(run && run.differs.length > 0),
      required: true,
      answer: agentChanged ? RECORDING_COPY.whose[agentChanged].label : null,
      render: () => (
        <Block noRule testId="agent-whose">
          <ChoiceRows<"agent" | "run">
            label={R.whose}
            name={`${uid}-whose`}
            phone={phone}
            value={agentChanged ?? ("" as "agent" | "run")}
            onChange={setAgentChanged}
            rows={(["agent", "run"] as const).map((value) => ({ value, ...RECORDING_COPY.whose[value] }))}
          />
        </Block>
      ),
    },
    {
      id: "step",
      title: R.step,
      required: true,
      answer: stepPicked?.label ?? null,
      render: () => (
        <Row id={`${uid}-step`} label={RECORDING_COPY.stepField} group phone={phone} noRule>
          <PickMenu<string> id={`${uid}-step`} label={RECORDING_COPY.stepField} options={(paths?.steps ?? []).filter((step) => step.holds).map((step) => ({ value: step.id, label: step.label }))} value={stepId} onChange={setStepId} placeholder={RECORDING_COPY.pickStep} phone={phone} field />
        </Row>
      ),
    },
    {
      id: "asked",
      title: R.asked,
      answer: [facts.sent.trim() || null, facts.returned.trim() || null].filter(Boolean).join(" · ") || null,
      render: () => <SubagentFields facts={saidOfSubagent(facts)} part="asked" phone={phone} onChange={setFacts} />,
    },
    {
      id: "insideMore",
      title: R.insideMore,
      answer: [name.trim() || null, modelLabel(insideModel) || insideModel, facts.messages ? `${facts.messages} messages` : null, paths?.sessions?.find((entry) => entry.key === facts.teammate)?.label ?? null, facts.notShared ? INTERNALS_COPY.notShared : null].filter(Boolean).join(" · ") || null,
      render: () => (
        <>
          <Row id={`${uid}-name`} label={AGENT_DIALOG_COPY.name} phone={phone} noRule>
            <FieldInput phone={phone} id={`${uid}-name`} value={name} maxLength={TITLE_MAX} onChange={(event) => setName(event.target.value)} />
          </Row>
          <Row id={`${uid}-model`} label={SUBAGENT_DIALOG_COPY.model} group phone={phone}>
            <ModelPicker field tool={stepPicked?.tool ?? null} route={stepPicked?.route} value={insideModel} onChange={setInsideModel} phone={phone} anyWithoutTool />
          </Row>
          <SubagentFields facts={saidOfSubagent(facts)} sessions={paths?.sessions} part="rest" phone={phone} onChange={setFacts} />
        </>
      ),
    },
  ];
  /** AG-04: each question's lines in the review, with where each answer came from. */
  const came = froms();
  const line = (id: string, group: ReviewEntry["group"], answer: string | null, key: AgentAnswer | null, stated?: AgentStated, source?: string | null): ReviewEntry => {
    const from = key ? came[key] : { from: "you" as const };
    return { id, group, label: ROWS[id as keyof typeof ROWS], answer: statedAnswer(answer, stated ? states[stated] : null), source: source ?? (from ? fromLabel(from) : null) };
  };
  const some = (entry: ReviewEntry): ReviewEntry[] => (entry.answer ? [entry] : []);
  const nameLines = (): ReviewEntry[] => [line("name", "setup", name.trim() || (edit ? defaultName : null), "name", "name"), ...(off("name") ? [] : some(line("purpose", "work", purpose.trim() || null, "purpose")))];
  const instructionsLine = () => line("instructions", "setup", instructions.trim() ? PASTE_FILE_COPY.words(wordsIn(instructions)) : null, "instructions", "instructions");
  const whereLines = (): ReviewEntry[] => [
    line("harness", "setup", setup.harness ? (toolName(setup.harness) ?? setup.harness) : setup.builtInCode ? AGENT_SETUP_COPY.ownCode : null, "harness", "where"),
    line("model", "setup", setup.models.map((row) => modelLabel(row.model) || row.model).filter(Boolean).join(", ") || null, "model", "where"),
  ];
  const toolsLine = () => line("tools", "work", [...builtInTools, ...toolNames].join(", ") || null, "tools", "tools");
  const behaviourLine = (id: "starts" | "finishes" | "atOnce", key: "starts" | "finishes" | "at_once") => {
    const said = asked(id);
    return { ...line(id, "work", null, key, undefined, said.source), answer: said.answer, ...(team && followTeam[id] && !states[key] ? { source: null } : null) };
  };
  const mode = session && followSession ? session.mode : approvalHere;
  // The harness's own word for the mode, where it has one. An old answer keeps its label, said to be one.
  const modeSaid = (session && followSession ? sessionMode : ownHere?.name) ?? (mode ? (modes.length > 0 && !followSession ? APPROVALS_COPY.recordedAs(APPROVAL_LABEL[mode]) : (HARNESS_MAP.find((entry) => entry.harness === setup.harness)?.approvalModes?.[mode] ?? approvalLabel(mode))) : null);
  const linesFor: Record<string, () => ReviewEntry[]> = {
    // The full list's own name question asks its instructions too.
    name: () => [...nameLines(), instructionsLine()],
    work: nameLines,
    named: nameLines,
    instructions: () => [instructionsLine()],
    where: whereLines,
    uses: () => [...whereLines(), toolsLine()],
    tools: () => [toolsLine()],
    memory: () => [line("memory", "work", setup.memory?.trim() || null, "memory", "memory")],
    helpers: () => [line("helpers", "work", helpers.length > 0 ? AGENT_DIALOG_COPY.helpersAnswer(helpers.length) : null, "helpers", "helpers")],
    limits: () => [line("limits", "work", limitLines.length > 0 ? AGENT_DIALOG_COPY.limitsAnswer(limitLines.length) : null, "limits", "limits")],
    sample: () => (off("sample") || (!transcript.trim() && !trace.trim()) ? [line("transcript", "output", null, "sample", "sample")] : [...some(line("transcript", "output", transcript.trim() ? ROWS.added : null, "sample")), ...some(line("trace", "output", trace.trim() || null, "sample"))]),
    starts: () => [behaviourLine("starts", "starts")],
    scheduleEnds: () => [{ ...line("scheduleEnds", "work", null, "schedule_ends"), answer: scheduleEndsScreen.answer, ...(team && followTeam.starts ? { source: null } : null) }],
    finishes: () => [behaviourLine("finishes", "finishes")],
    atOnce: () => [behaviourLine("atOnce", "at_once")],
    approvals: () => [line("approvals", "access", modeSaid, "approvals", "approvals", session && followSession && !off("approvals") ? ANSWER_COPY.session(session.number) : null)],
    produced: () => [
      line("made", "output", output.trim() || null, "output", "output"),
      ...some(line("pattern", "work", kind === "team" && pattern ? AGENT_PATTERN_LABEL[pattern] : null, null)),
    ],
    which: () => [line("agent", "setup", agentPicked?.label ?? null, null)],
    whichOrNew: () => [line("agent", "setup", isNew ? name.trim() || null : (agentPicked?.label ?? null), null)],
    changed: () => [line("changed", "setup", changed.map((change) => RECORDING_COPY.changes[change]).join(", ") || null, null)],
    changedIn: () => [line("changedIn", "setup", paths?.steps.find((step) => step.id === changedIn)?.label ?? null, null)],
    whose: () => [line("whose", "work", agentChanged ? RECORDING_COPY.whose[agentChanged].label : null, null)],
    step: () => [line("step", "setup", stepPicked?.label ?? null, null)],
    asked: () => [line("asked", "work", facts.sent.trim() || null, null), line("returned", "output", facts.returned.trim() || null, null)],
    insideMore: () => [
      line("name", "setup", name.trim() || null, null),
      line("model", "setup", modelLabel(insideModel) || insideModel, null),
      ...some(line("messages", "work", facts.messages ? String(facts.messages) : null, null)),
      ...some(line("ownSession", "work", paths?.sessions?.find((entry) => entry.key === facts.teammate)?.label ?? null, null)),
      ...some(line("inside", "work", facts.notShared ? INTERNALS_COPY.notShared : null, null)),
    ],
    source: () => some(line("source", "setup", file ? agentFileLabel(file) : null, null, undefined, ANSWER_COPY.from.file)),
  };
  const sourceScreen: ProgressionScreen<Answers> = {
    id: "source",
    grouped: true,
    title: AGENT_DIALOG_COPY.sourceTitle,
    aside: true,
    answer: file ? agentFileLabel(file) : null,
    render: () =>
      file ? (
        <Block noRule testId="agent-source">
          <span style={BODY_TEXT}>{agentFileLabel(file)}</span>
          {file.text ? <FieldArea phone={phone} rows={8} mono capped titled={false} readOnly aria-label={PASTE_FILE_COPY.box} value={file.text} /> : null}
          <Hint>{PASTE_FILE_COPY.kept}</Hint>
          <span>
            <TextLink phone={phone} onClick={() => setFile(null)}>
              {AGENT_DIALOG_COPY.removeFile}
            </TextLink>
          </span>
        </Block>
      ) : (
        <Block noRule>
          <Hint>{PROGRESSION_COPY.notRecorded}</Hint>
        </Block>
      ),
  };
  const screenOf = (id: string) => pathScreens.find((screen) => screen.id === id) as ProgressionScreen<Answers>;
  /** Every question the path can ask; the two that wait for an answer are asked once it calls for them. */
  const canAsk: readonly string[] = fromFile ? PASTED_ASKS : path && path !== "team" ? AGENT_PATHS[path].flatMap((id) => (path === "ownRun" && id === "finishes" ? [id, "whose"] : [id])) : [];
  const waits = (id: string): boolean => (id === "scheduleEnds" && !asksScheduleEnd(starts)) || (id === "memory" && fromFile && !startsOnItsOwn(starts) && !fileMemory);
  const asks = canAsk.filter((id) => !waits(id));
  /** AG-03: what the file leaves to answer, in the order it is asked. */
  const unanswered = (screen: ProgressionScreen<Answers>): boolean => !(screen.answered ?? screen.answer !== null);
  const left = asks.map(screenOf).filter(unanswered);
  /** AG-09: those that wait for what starts it, while that is still to answer. */
  const waiting = left.some((screen) => screen.id === "starts") ? canAsk.filter(waits).map(screenOf).filter(unanswered).length : 0;
  const paste: ProgressionScreen<Answers> = {
    id: "recording",
    title: PASTE_FILE_COPY.title,
    eyebrow: PASTE_FILE_COPY.eyebrow(AGENT_DIALOG_COPY.title, RECORDING_COPY.paths.made.label),
    lead: true,
    required: true,
    answer: null,
    back: closePaste,
    primary: { label: PROGRESSION_COPY.next, disabled: !file, queue: canAsk.map(screenOf).filter(unanswered).map((screen) => screen.id) },
    render: () => <AgentFileField file={pasted} result={readAgentFile(pasted.text, pasted)} left={file ? left.map((screen) => screen.title) : []} waiting={waiting} onChange={applyFile} onAddFile={paths?.onAddFile ? (picked) => { paths.onAddFile?.(picked); onClose(); } : undefined} phone={phone} />,
  };
  const recording: ProgressionScreen<Answers> = {
    id: "recording",
    title: RECORDING_COPY.title,
    lead: true,
    required: true,
    answer: path ? RECORDING_COPY.paths[path].label : null,
    ...(path === "team" ? { primary: { label: PROGRESSION_COPY.next, onClick: () => onTeam?.() } } : null),
    render: () => <RecordingField name={`${uid}-recording`} value={path} onChange={record} data={paths} teams={onTeam ? (teamsAvailable ? "on" : "off") : "none"} onPaste={openPaste} phone={phone} />,
  };
  const asking: ProgressionScreen<Answers>[] = everything ? (file || current?.file ? [...full, sourceScreen] : full) : [pasting ? paste : recording, ...asks.map(screenOf), ...(path ? asidesOf(path, Boolean(loaded)) : []).filter((id) => !asks.includes(id)).flatMap((id): ProgressionScreen<Answers>[] => (screenOf(id) ? [{ ...screenOf(id), aside: true, required: false }] : [])), ...(fromFile ? [sourceScreen] : [])];

  const questions = asking.map((screen) => (linesFor[screen.id] ? { ...screen, rows: linesFor[screen.id]() } : screen));

  const where = edit ? edit.title : AGENT_DIALOG_COPY.title;
  const more = edit?.after ? edit.after(input()) : null;

  return (
    <ProgressionWindow<Answers, Held>
      where={where}
      eyebrow={edit?.eyebrow}
      place={edit?.place}
      nav={edit?.nav}
      scopeKey={edit?.id}
      questions={questions}
      answers={{ starts, isTeam }}
      held={Boolean(edit)}
      start={start}
      more={more}
      moreLabel={AGENT_DIALOG_COPY.moreDetail}
      grouped
      note={why ?? (states.instructions === "not_shared" ? ANSWER_COPY.notEnough : null)}
      snapshot={snapshot}
      restore={restore}
      isDirty={() => JSON.stringify(input()) !== opened.current || (path === "inside" && (stepId !== null || facts !== NO_ANSWERS || insideModel !== null))}
      onSave={() => {
        if (path === "inside" && !everything) {
          if (!stepPicked) return;
          paths?.onAddInside(stepPicked.id, { title: name, model: insideModel, ...saidOfSubagent(facts) });
          onClose();
          return;
        }
        if (!(ready || isTeam) || why) return;
        if (loaded) {
          if (!run) paths?.onChangeAgent(loaded.id, saved(), changedIn);
          else {
            const said = behaviour() ?? NO_BEHAVIOUR;
            const changes = run.differs.length > 0 && agentChanged === "agent";
            // An answer the run did not give leaves the agent's as it is, whichever was said.
            const kept = changes ? { ...run.behaviour, ...(run.differs.includes("starts") ? { starts: said.starts, scheduleEnds: said.scheduleEnds } : null), ...(run.differs.includes("finishes") ? { finishes: said.finishes } : null) } : run.behaviour;
            // AG-04: an answer this run did not give the agent keeps the agent's own state and where it was from.
            const from = froms();
            const stated = { ...states };
            for (const [answer, key] of [["starts", "starts"], ["scheduleEnds", "schedule_ends"], ["finishes", "finishes"]] as const) {
              const empty = answer === "starts" ? run.behaviour.starts.length === 0 : !run.behaviour[answer];
              if (run.filled.includes(answer) || (changes && run.differs.includes(answer)) || (empty && !was?.states?.[key])) continue;
              delete from[key];
              delete stated[key];
              if (was?.from?.[key]) from[key] = was.from[key];
              if (was?.states?.[key]) stated[key] = was.states[key];
            }
            paths?.onChangeAgent(loaded.id, { ...input(), from, states: stated, behaviour: kept }, changedIn, { filled: [...run.filled, ...(setup.memory?.trim() && !was?.setup.memory?.trim() ? ["memory" as const] : [])], words: changes ? null : thisTimeLine(said, run.differs) || null });
          }
          onClose();
          return;
        }
        const note = preparedDescription(description).text;
        if (edit) edit.onSave(saved());
        else onAdd?.({ ...saved(), ...(note ? { note } : null) });
        onClose();
      }}
      onClose={onClose}
      testId={edit ? "edit-agent-dialog" : "add-agent-dialog"}
      // SW-09: an agent being added on its own; one added inside the Team progression is the team's (its note is the team's).
      describe={edit || kindFixed ? undefined : { kind: "agent", text: description, onText: setDescription, apply: applyFound }}
    />
  );
}

export function AddAgentDialog({ open, onOpenChange, ...rest }: AddAgentDialogProps) {
  const phone = useIsPhone();
  // Each opening starts clean: the form mounts only while open.
  if (!open) return null;
  return <Form {...rest} phone={phone} onClose={() => onOpenChange(false)} />;
}

export default AddAgentDialog;
