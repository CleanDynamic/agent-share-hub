/* CS-04 P3: every field the builder filled in a kind's composer dialog, as label and value, for the build page's part window.

   Each kind's existing body stays (the code well, the check's runs, the tool and file bodies); this adds the fields those
   bodies do not draw. A field that holds nothing is not here. Pure: a step in, rows out. */

import { PART_OF_LABEL } from "@/lib/build/codePart";
import type { Step } from "@/lib/build/graph";
import { MERGE_LABEL, WORKSPACE_COPY } from "@/lib/build/teamFields";
import { modelRunLine } from "@/lib/build/modelRun";
import { AGENT_PATTERN_LABEL, CHECK_METHOD_LABEL, SCORING_LABEL, TOGETHER_LABEL, checkReviewerText } from "@/lib/build/tileExtras";
import { modelLabel } from "@/lib/models/registry";
import { BEHAVIOUR_COPY, finishLabel, scheduleEndLabel, startLabel } from "@/lib/build/agentBehaviour";
import { countWords } from "@/lib/build/teamLinks";
import { TOOL_ACCESS_LABEL, TOOL_ACCOUNT_LABEL, accessOfPermission } from "@/lib/build/toolAccess";

export interface PartField {
  key: string;
  label: string;
  value: string;
}

export const PART_FIELD_COPY = {
  belongsTo: "Belongs to",
  runsWhere: "Where it worked",
  modelRun: "How the model was set up",
  role: "Role",
  install: "Installation command",
  memory: "Memory",
  memoryTidy: "How it tidies its notes",
  limits: "What it must not do",
  output: "Where its output goes",
  outputRules: "Output rules",
  /** SW-07: "Sample run" took CS-15's out word; it holds a transcript. */
  sample: "Sample transcript",
  /** SW-07 P1: a tool's facts the body does not draw, in the Tool progression's order. */
  canDo: "What it could do",
  account: "Whose account",
  plan: "Required plan",
  setup: "Setup steps",
  alternatives: "Alternatives",
  /** SW-07 P2: an agent's purpose and behaviour, in the Agent progression's words. */
  purpose: "What it is for",
  starts: "When it starts",
  finishes: BEHAVIOUR_COPY.finishes,
  atOnce: BEHAVIOUR_COPY.ranAtOnce,
  atOnceLimit: BEHAVIOUR_COPY.atOnceLimit,
  handoffs: "Hands off to",
  pattern: TOGETHER_LABEL,
  teamInstructions: "Team instructions",
  workspace: "Shared workspace",
  exampleRun: "Example transcript",
  method: "How it was tested",
  reviewer: "Who judged it",
  scoring: "Scored by",
  modelTested: "Model tested",
  /** SW-08: a check's `evidence`, as the Check progression asks it. */
  evidence: "Where to see it",
  cases: "Test cases",
  perRun: "Cases in each round",
  runsPerCase: "Rounds of each case",
} as const;

const upper = (said: string): string => said.charAt(0).toUpperCase() + said.slice(1);
const words = (raw: string): string => upper(raw.replace(/_/g, " "));

/** The rows a kind's window adds. `names` gives an agent's name by node id (for hand-offs). */
export function partFieldsOf(step: Step, names: Readonly<Record<string, string>> = {}): PartField[] {
  const rows: PartField[] = [];
  const add = (key: string, label: string, value: string | null | undefined) => {
    if (value && value.trim()) rows.push({ key, label, value: value.trim() });
  };
  if (step.kind === "agent" || step.kind === "team") {
    add("purpose", PART_FIELD_COPY.purpose, step.purpose);
    add("starts", PART_FIELD_COPY.starts, step.behaviour?.starts.map(startLabel).join(", "));
    add("scheduleEnds", BEHAVIOUR_COPY.scheduleEnds, step.behaviour?.scheduleEnds ? scheduleEndLabel(step.behaviour.scheduleEnds) : null);
    add("finishes", PART_FIELD_COPY.finishes, step.behaviour?.finishes ? finishLabel(step.behaviour.finishes) : null);
    add("atOnce", PART_FIELD_COPY.atOnce, step.behaviour && step.behaviour.atOnce !== null ? countWords(step.behaviour.atOnce) : null);
    add("atOnceLimit", PART_FIELD_COPY.atOnceLimit, step.atOnceLimit ? upper(countWords(step.atOnceLimit)) : null);
  }
  switch (step.kind) {
    case "tool": {
      // SW-07 P1: through the one mapping, so a stored `delegated` reads Read and write · The builder's own account.
      const access = accessOfPermission(step.app?.permissions, step.app?.account);
      add("canDo", PART_FIELD_COPY.canDo, access.access ? TOOL_ACCESS_LABEL[access.access] : null);
      add("account", PART_FIELD_COPY.account, access.account ? TOOL_ACCOUNT_LABEL[access.account] : null);
      add("plan", PART_FIELD_COPY.plan, step.app?.plan);
      add("setup", PART_FIELD_COPY.setup, step.app?.setup?.join("\n"));
      add("alternatives", PART_FIELD_COPY.alternatives, step.app?.alternatives?.join(", "));
      break;
    }
    case "code":
      add("part", PART_FIELD_COPY.belongsTo, step.partOf ? PART_OF_LABEL[step.partOf] : null);
      add("where", PART_FIELD_COPY.runsWhere, step.runsWhere);
      add("run", PART_FIELD_COPY.modelRun, step.modelRun ? modelRunLine(step.model ?? "", step.modelRun) : null);
      break;
    case "agent":
      add("role", PART_FIELD_COPY.role, step.role);
      add("install", PART_FIELD_COPY.install, step.install);
      add("memory", PART_FIELD_COPY.memory, step.memory);
      add("tidy", PART_FIELD_COPY.memoryTidy, step.memoryTidy);
      add("limits", PART_FIELD_COPY.limits, step.limits?.join("\n"));
      add("output", PART_FIELD_COPY.output, step.output);
      add("rules", PART_FIELD_COPY.outputRules, step.outputRules?.join("\n"));
      add("handoffs", PART_FIELD_COPY.handoffs, step.handoffs?.map((handoff) => `${names[handoff.to] ?? "An agent"}: ${handoff.when}${handoff.needs_approval ? " (a person approves first)" : ""}`).join("\n"));
      add("run", PART_FIELD_COPY.modelRun, step.modelRun ? modelRunLine(step.model ?? "", step.modelRun) : null);
      add("sample", PART_FIELD_COPY.sample, step.sample);
      break;
    case "team":
      add("pattern", PART_FIELD_COPY.pattern, step.pattern ? AGENT_PATTERN_LABEL[step.pattern] : null);
      add("instructions", PART_FIELD_COPY.teamInstructions, step.teamInstructions);
      add("workspace", PART_FIELD_COPY.workspace, step.workspace ? [words(step.workspace.kind), step.workspace.merge ? `${WORKSPACE_COPY.merge}: ${MERGE_LABEL[step.workspace.merge].toLowerCase()}` : null].filter(Boolean).join(" · ") : null);
      add("example", PART_FIELD_COPY.exampleRun, step.exampleRun?.map((entry) => `${entry.agent}: ${entry.did}${entry.passed_on ? ` → ${entry.passed_on}` : ""}`).join("\n"));
      break;
    case "check": {
      const check = step.check;
      add("method", PART_FIELD_COPY.method, check?.method ? CHECK_METHOD_LABEL[check.method] : null);
      add("reviewer", PART_FIELD_COPY.reviewer, check ? checkReviewerText(check) : null);
      add("scoring", PART_FIELD_COPY.scoring, check?.scoring ? [SCORING_LABEL[check.scoring.how], check.scoring.target].filter(Boolean).join(" · ") : null);
      add("model", PART_FIELD_COPY.modelTested, check?.modelTested ? [modelLabel(check.modelTested.model) || check.modelTested.model, check.modelTested.version].filter(Boolean).join(" · ") : null);
      add("evidence", PART_FIELD_COPY.evidence, check?.evidence ? [check.evidence.name, check.evidence.url].filter(Boolean).join(" · ") : null);
      add("cases", PART_FIELD_COPY.cases, step.cases?.length ? String(step.cases.length) : null);
      add("perRun", PART_FIELD_COPY.perRun, check?.casesPerRun ? String(check.casesPerRun) : null);
      add("runsPerCase", PART_FIELD_COPY.runsPerCase, check?.runsPerCase ? String(check.runsPerCase) : null);
      break;
    }
    default:
      break;
  }
  return rows;
}
