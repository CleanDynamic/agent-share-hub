/* AG-02: the screens Add an agent has beyond the agent's own answers: what is being recorded, which agent or step it is about, and
   what changed. The agent's own fields stay `AddAgentDialog`'s; these are given their values and say what was picked. */

import type { ReactNode } from "react";

import { Checkbox } from "@/components/brand/Checkbox";
import type { RunAnswer } from "@/lib/build/agentBehaviour";
import type { SubagentInput } from "@/lib/build/graph";
import type { ModelLink } from "@/lib/tools/routeModels";

import type { AddAgentInput, AgentCurrent } from "./AddAgentDialog";
import { ChoiceRows, type ChoiceRow } from "./ChoiceRows";
import { BODY_TEXT, Block, Hint, Inline, TextLink } from "./modalRecipes";
import { pathCount, type AgentPath } from "./progressionModel";

export const RECORDING_COPY = {
  title: "What are you recording?",
  paths: {
    used: { label: "An agent I used", line: "Its setup and what it did" },
    made: { label: "An agent I made", line: "Its setup, to share or reuse" },
    change: { label: "A change to an agent", line: "A new version of one in this build" },
    ownRun: { label: "A run that started on its own", line: "On a schedule, an event or in the background" },
    inside: { label: "Work an agent did inside a step", line: "A subagent or a delegated task" },
    team: { label: "A team", line: "Agents working together" },
  } satisfies Record<AgentPath, { label: string; line: string }>,
  /** "4 questions"; AG-09: "5 or 6 questions", where one waits for an answer. */
  count: (least: number, most = least) => `${least === most ? least : `${least} or ${most}`} ${most === 1 ? "question" : "questions"}`,
  noAgents: "This build has no agents yet",
  noSteps: "This build has no steps yet",
  /** The site's `team` type is not switched on. */
  noTeams: "Not available yet",
  /** AG-03. */
  paste: "Paste its file instead",
  pasteLine: "From .claude/agents, .codex/agents or .cursor/agents. Read, never run.",
  questions: {
    work: "What was it called, and what did it do?",
    instructions: "What are its instructions?",
    where: "Where did it work, and on which model?",
    tools: "Which tools could it use?",
    which: "Which agent?",
    whichOrNew: "Which agent was it?",
    ownStarts: "What starts it?",
    whose: "Did the agent change, or just this run?",
    changed: "What changed?",
    changedIn: "Which step changed it?",
    step: "Which step?",
    asked: "What was it asked, and what came back?",
    insideMore: "What was it, and where is its own work?",
  },
  didWhat: "What it did",
  didWhatPlaceholder: "Wrote the import and its tests",
  newAgent: "A new agent",
  /** A run that started or finished in another way than the agent it is of. */
  whose: {
    agent: { label: "The agent changed", line: "It starts and ends this way from now on" },
    run: { label: "Just this run", line: "Kept as words on its step. The agent stays as it is" },
  },
  changes: {
    instructions: "Its instructions",
    where: "Where it ran and its model",
    tools: "Its tools",
    approvals: "What it could do without asking",
    behaviour: "When it starts and what ends it",
  },
  changedInField: "Changed in",
  stepField: "Step",
  pickStep: "Pick a step",
} as const;

/** One agent of the build, as the paths name it. */
export interface PathAgent {
  id: string;
  /** "16 · Estate letter drafter". */
  label: string;
  /** Its answers as they are now, read when it is picked. */
  current: () => AgentCurrent | null;
}

/** One numbered step of the build. */
export interface PathStep {
  id: string;
  label: string;
  /** Whether work an agent did can go inside it. */
  holds: boolean;
  tool: string | null;
  route?: readonly ModelLink[];
}

/** A run of an agent that is there: what it filled in of the agent, which is no change to it, and what it did differently, for the step's note. */
export interface RecordedRun {
  filled: readonly (RunAnswer | "memory")[];
  words: string | null;
}

/** What the build gives the paths, and where they save. Absent, the paths that need it can't be chosen. */
export interface AgentPathsData {
  agents: readonly PathAgent[];
  steps: readonly PathStep[];
  /** The build's sessions, one of which can hold a teammate's own work. */
  sessions?: readonly { key: string; label: string }[];
  /** Save the answers to an agent that is there, with the step that changed it. */
  onChangeAgent: (id: string, input: AddAgentInput, changedIn: string | null, run?: RecordedRun) => void;
  /** The subagent, under the chosen step. */
  onAddInside: (stepId: string, input: SubagentInput) => void;
  /** AG-03: an AGENTS.md or a CLAUDE.md pasted as an agent, added to the build as the file it is. */
  onAddFile?: (file: File) => void;
}

export function RecordingField({ name, value, onChange, data, teams, onPaste, phone }: { name: string; value: AgentPath | null; onChange: (path: AgentPath) => void; data?: AgentPathsData; teams: "on" | "off" | "none"; onPaste?: () => void; phone: boolean }) {
  const why: Partial<Record<AgentPath, string | false>> = {
    change: !data?.agents.length && RECORDING_COPY.noAgents,
    inside: !data?.steps.some((step) => step.holds) && RECORDING_COPY.noSteps,
    team: teams === "off" && RECORDING_COPY.noTeams,
  };
  const rows = (Object.keys(RECORDING_COPY.paths) as AgentPath[])
    .filter((path) => path !== "team" || teams !== "none")
    .map((path): ChoiceRow<AgentPath> => {
      const missing = why[path];
      return { value: path, label: RECORDING_COPY.paths[path].label, line: missing || RECORDING_COPY.paths[path].line, end: RECORDING_COPY.count(...pathCount(path)), disabled: Boolean(missing) };
    });
  return (
    <>
      <Block noRule testId="agent-recording">
        <ChoiceRows<AgentPath> label={RECORDING_COPY.title} name={name} rows={rows} value={value ?? ("" as AgentPath)} onChange={onChange} phone={phone} ruled />
      </Block>
      {onPaste ? (
        <Block testId="agent-paste">
          <span>
            <TextLink phone={phone} onClick={onPaste}>
              {RECORDING_COPY.paste}
            </TextLink>
          </span>
          <Hint>{RECORDING_COPY.pasteLine}</Hint>
        </Block>
      ) : null}
    </>
  );
}

/** What can change in an agent's setup; each ticked shows its own fields under it. */
export type AgentChange = keyof typeof RECORDING_COPY.changes;
export const AGENT_CHANGES = Object.keys(RECORDING_COPY.changes) as AgentChange[];

export function ChangedField({ open, onOpen, fields }: { open: readonly AgentChange[]; onOpen: (next: AgentChange[]) => void; fields: Record<AgentChange, () => ReactNode> }) {
  return (
    <>
      {AGENT_CHANGES.map((change) => (
        <div key={change} data-testid={`agent-change-${change}`}>
          <Block noRule>
            <label style={BODY_TEXT}>
              <Inline>
                <Checkbox checked={open.includes(change)} onChange={(event) => onOpen(event.target.checked ? [...open, change] : open.filter((entry) => entry !== change))} />
                {RECORDING_COPY.changes[change]}
              </Inline>
            </label>
          </Block>
          {open.includes(change) ? fields[change]() : null}
        </div>
      ))}
    </>
  );
}
