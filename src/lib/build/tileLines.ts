// CA-15 P10: what every tile says about itself, as words: its type line, and the facts of its footer.
//
// CA-15b P3: the words of the boards "Tiles: prompts, results and parts" and "Tiles: agents, decisions and sources": a tool's
// foot is its permissions and its plan ("Read and write · Free plan"), code's who generated it, a check's cases and last run,
// an agent's prompts and supporting models, a team's agents and trigger, a decision how it is invoked and the code it is
// called from, a repository's ownership in a word ("Third-party").
//
// A tile reads as a header (its number, its type line and its title), a body of at most two lines of the thing itself, and a
// footer of at most three facts in one mono line, with at most one text link beside it. These two functions are the words of
// the first and the last. They are pure, and shared by the composer's List and by readers, so both say the same.
//
// A fact that does not exist is left out: never an empty fact, and never a zero ("0 variables"). Optional detail appears on a
// tile only as one of these counted facts, where it is useful; the rest lives in the modal and in Details.

import { accessOfPermission, toolAccessLine } from "./toolAccess";
import { countSaid } from "./agentCounts";
import { instructionWord } from "./stepKind";
import { modelLabel } from "@/lib/models/registry";
import { modelRunLine } from "./modelRun";
import { toolName } from "@/lib/tools/registry";

import { CODE_PROMPT_NAME, CONNECTION_LABEL, checkDay, manualWhereLabel, resultTypeLabel, type ResultFacts, type Step } from "./graph";
// F45: one formatter for a file's size, the tile's type line and the right panel alike.
import { fileSize } from "@/pages/site/compose/detailsModel";
import { AGENT_PATTERN_LABEL, variableNamesIn } from "./tileExtras";
import { DATASET_USE_LABEL, REPO_OWNERSHIP_LABEL, licenceLine } from "./sourceTiles";
import { SUMMARY_COPY } from "./summaryTurn";
import { codeLineOf } from "./codeReader";
import { codeFactsOf } from "./codeFields";
import { commandFooterOf } from "./commandFacts";
import { TEXT_COPY, textFooterOf } from "./textFacts";
import { triedLineOf } from "./triedWith";
import { WORKFLOW_COPY, workflowFooterOf } from "./workflowFacts";
import { VERSION_COPY } from "./agentVersions";
import { HELPER_LABEL } from "./helpers";
import { repeats, type SaidAbove } from "./saidAbove";

/** "3 test cases", "1 variable": a count with its noun, or nothing at all for none. */
export const counted = (n: number | null | undefined, one: string, many: string = `${one}s`): string | null => (typeof n === "number" && n > 0 ? `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}` : null);

const FILE_WORD = { text: "Text", code: "Code", pdf: "PDF", picture: "Picture", spreadsheet: "Spreadsheet", other: "File" } as const;

const lineCount = (text: string): number => (text.trim() ? text.replace(/(\r?\n)+$/, "").split(/\r?\n/).length : 0);

/** Parts joined by " · ", leaving out any that are missing. */
const dotted = (...parts: readonly (string | null | undefined | false)[]): string => parts.filter(Boolean).join(" · ");

/** CA-15b: a repository's ownership in the tile's eyebrow, as the board says it. */
const REPO_OWNERSHIP_WORD: Record<keyof typeof REPO_OWNERSHIP_LABEL, string> = { created: "Created in this build", owned: "Your existing repository", third_party: "Third-party" };

/** A plan as a fact: "Free plan"; a name that already says plan stays as it is. */
const planFact = (plan: string | undefined): string | null => (plan?.trim() ? (/\bplan\b/i.test(plan) ? plan.trim() : `${plan.trim()} plan`) : null);

/** A check's last run, "Last run 12 Oct 2026". */
const lastRun = (day: string | null | undefined): string | null => (day ? `Last used ${checkDay(day)}${/^\d{4}-/.test(day) ? ` ${day.slice(0, 4)}` : ""}` : null);

/** The type line under a tile's number: "Code · TypeScript · 42 lines", "System prompt · Applies to 3 prompts". Always at least the kind's name. */
export function typeLineOf(step: Step): string {
  switch (step.kind) {
    case "prompt":
      // SV-07 P7: a Summary tile says so, with its length.
      // SW-05 Part 4: Prompt for every harness, Trigger for an event with no words (`STEP_KIND_COPY`).
      return step.summary ? dotted(SUMMARY_COPY.kind, counted(step.words, "word")) : instructionWord(step);
    case "agent":
      // AG-01: its version, when its setup has had more than one.
      return dotted("Agent", step.version ? VERSION_COPY.short(step.version) : null, step.model ? modelRunLine(modelLabel(step.model), step.modelRun) : null);
    case "team":
      return dotted("Multi-agent team", step.pattern ? AGENT_PATTERN_LABEL[step.pattern] : null);
    case "tool":
      return dotted("Tool", step.app?.connection ? CONNECTION_LABEL[step.app.connection] : null);
    case "code": {
      // WD-14 (Decision 18): code on its own is a Code prompt; code inside a step says which (TR-02: "Code · Step 3"); written by hand is Code.
      const role = step.codeView?.role ?? (step.inside ? "sent" : "prompt");
      if (role === "prompt") return dotted(CODE_PROMPT_NAME, step.tool ? (toolName(step.tool) ?? step.tool) : null);
      const owner = role === "made" ? step.codeView?.madeBy?.number : role === "sent" ? step.inside?.label && step.number.includes(".") ? step.number.slice(0, step.number.lastIndexOf(".")) : null : null;
      return dotted("Code", owner ? `Step ${owner}` : null);
    }
    case "check":
      return "Check";
    case "file":
      // TR-07: a file that is a workflow says so, and for which platform.
      if (step.workflow) return dotted(WORKFLOW_COPY.workflow, step.workflow.platformName);
      return dotted("File", step.fileFacts ? FILE_WORD[step.fileFacts.kind] : null, step.fileFacts ? fileSize(step.fileFacts.size) : null);
    case "manual":
      // SV-28 P4: an Approval step says where nothing was done; its gate line says who approves what.
      if (step.gate) return "Manual step · Approval";
      // TR-05: one that ran a command reads as a command; its footer says it was run by hand.
      if (step.command) return dotted("Command", step.command.shell);
      return dotted("Manual step", manualWhereLabel(step.where ?? (step.tool ? { kind: "app", name: step.tool, url: null } : null)));
    case "decision": {
      const facts = step.decision;
      const service = facts ? (toolName(facts.provider) ?? facts.provider) : "";
      return dotted("Decision", service || null, facts?.model || null);
    }
    case "retrieval":
      return dotted("Retrieval", step.retrieval?.embeddingModel ?? null);
    case "system_prompt": {
      const n = step.systemPrompt?.appliesTo ?? 0;
      return dotted("System prompt", `Applies to ${n.toLocaleString("en-GB")} ${n === 1 ? "prompt" : "prompts"}`);
    }
    case "repo":
      return dotted("GitHub repository", step.repo?.ownership ? REPO_OWNERSHIP_WORD[step.repo.ownership] : null);
    case "dataset":
      return dotted("Dataset", step.dataset?.use ? DATASET_USE_LABEL[step.dataset.use] : null);
    case "command":
      return dotted("Command", step.command?.harness);
    case "text":
      return step.written?.plan ? dotted("Plan", step.written.plan.kind ? TEXT_COPY.kinds[step.written.plan.kind] : null) : "Text";
    default:
      return "Step";
  }
}

/**
 * The facts of a tile's footer, at most three, each only when it exists. `numberOf` gives another tile's number by its id,
 * where the caller knows the build (a decision's "Called from code 5"). UX-02 P10: `words: false` leaves a prompt's word count
 * out (the composer's List); the published page keeps it.
 */
export function footerFactsOf(step: Step, numberOf?: (id: string) => number | string | undefined, options: { words?: boolean; /** AG-07: the tile draws the line under its title. */ routed?: boolean; /** LC-00, LC-04: what the screen already says. Given, a "Last used" line under a "since" line, and an agent's prompt count with its prompts listed, are left out (R1). Absent: every fact stays (R2). */ said?: SaidAbove } = {}): string[] {
  const facts: (string | null)[] = [];
  switch (step.kind) {
    case "prompt":
      facts.push(options.words === false ? null : counted(step.words, "word"), counted(variableNamesIn(step.text).length, "variable"));
      break;
    case "code":
      // WD-14 (Decision 21): harness and model come from where the code sits; the tile's footer no longer says "Generated with".
      break;
    case "check":
      // TR-08: the commands it was tried with, by number.
      facts.push(triedLineOf(step.check?.tried, numberOf), counted(step.check?.caseList?.length ?? step.check?.cases ?? 0, "test case"), options.said && repeats(options.said, { kind: "lastUsed" }) ? null : lastRun(step.check?.runAt));
      break;
    case "agent":
      // LC-04: "1 prompt" goes where the agent's prompts are listed right there (R1); folded, the count stays (R2).
      facts.push(options.said && repeats(options.said, { kind: "promptCount" }) ? null : counted(step.children.filter((child) => child.kind === "prompt").length, "prompt"), counted(step.helpers?.length ?? 0, HELPER_LABEL));
      break;
    case "team": {
      const how = step.runs?.how === "event" ? "Event trigger" : step.runs?.how === "schedule" ? "Scheduled trigger" : null;
      // AG-07: the line under its title counts its agents (`teamLineOf`).
      facts.push(options.routed ? null : counted(step.children.length, "agent"), how);
      break;
    }
    case "tool":
      // SW-07 P1: what it could do and whose account, through the one mapping ("delegated" is write with the builder's own).
      facts.push(toolAccessLine(accessOfPermission(step.app?.permissions, step.app?.account)) || null, planFact(step.app?.plan));
      break;
    case "manual":
      if (step.command) facts.push(...commandFooterOf(step.command));
      else facts.push(counted(step.lines?.length && step.lines.length > 1 ? step.lines.length : 0, "step"), step.mediaId ? "1 screenshot" : null);
      break;
    case "decision": {
      const facts_ = step.decision;
      const via = facts_?.via === "adapter" ? "Through an adapter" : facts_?.via === "api" ? "Direct" : null;
      const numbers = (facts_?.calledFrom ?? []).map((id) => numberOf?.(id)).filter((n): n is number | string => n !== undefined);
      facts.push(via, facts_?.calledFrom?.length ? `Called from code${numbers.length ? ` ${numbers.join(", ")}` : ""}` : null);
      break;
    }
    case "system_prompt":
      facts.push(counted(variableNamesIn(step.text).length, "variable"), step.systemPrompt?.version ?? null);
      break;
    case "dataset":
      // WD-09: the tile's second line carries the structure and the access; the footer repeats none of it.
      break;
    case "repo": {
      const repo = step.repo;
      const fetched = repo?.fetched;
      const licence = fetched?.fetchedAt ? licenceLine(fetched.licenceSpdx, fetched.licenceName).text.replace(/ · reuse not granted$/, "") : null;
      facts.push(fetched?.language ?? null, licence, repo?.ownership === "third_party" && repo.author ? `Author ${repo.author}` : null);
      break;
    }
    case "command":
      facts.push(...(step.command ? commandFooterOf(step.command) : []));
      break;
    case "text":
      // TR-06: a plan's items, and where it was revised or what it changes.
      facts.push(...(step.written ? textFooterOf(step.written, step.planLinks) : []));
      break;
    case "file":
      facts.push(...(step.workflow ? workflowFooterOf(step.workflow) : [step.rows ? counted(step.rows, "row") : null]));
      break;
    default:
      break;
  }
  return facts.filter((fact): fact is string => Boolean(fact)).slice(0, 3);
}

/** AG-07: a team's line under its title: what it is made of, then how its agents worked together. LP-01: an agent in a
    team is a setup, so where one of them ran several at once the line counts setups and, for a team of one, says the other count in
    its own words: "1 setup · 120 ran at once". */
export function teamLineOf(step: Step): string | null {
  if (step.kind !== "team") return null;
  const ranOf = (one: Step): number | undefined => (one.runs?.how === "parallel" && one.runs.count && one.runs.count > 1 ? one.runs.count : undefined);
  const several = step.children.some(ranOf) || Boolean(ranOf(step));
  // The team's own count is the line under this one (`stepRunsLabel`).
  const ran = step.children.length === 1 ? ranOf(step.children[0]) : undefined;
  const many = step.children.length === 0 ? null : several ? countSaid("setups", step.children.length) : counted(step.children.length, "agent");
  return dotted(many, countSaid("ran", ran), step.pattern ? AGENT_PATTERN_LABEL[step.pattern] : null) || null;
}

/** A result's type line: "Result · Metric", or just "Result" while it holds nothing yet. */
export function resultTypeLine(facts: ResultFacts): string {
  return dotted("Result", resultTypeLabel(facts));
}

/** WD-14: the one mono line a code tile shows under its title (no code preview). The reader window opens with the same line. */
export function codeMonoLineOf(step: Step): string {
  if (step.codeView) return step.codeView.line;
  return codeLineOf({ facts: codeFactsOf({}), filename: step.filename ?? null, language: step.language ?? null, lines: lineCount(step.text), earlier: null });
}
