// SW-06 Part 4: what a reader sees of a session in its window on the build page, as sections of label and value, in the order the
// Session progression asks them (README Decision 8): the model's effort, where it worked, its own copy of the code and how it was kept apart, its approvals, what it worked until,
// then time, tokens and cost. Harness, model and date are the facts line above them; setup and the steps follow. A fact that was
// not recorded is left out; nothing about questions, Skip or Not recorded reaches a reader. PURE.

import { APPROVALS_COPY } from "./agentFields";
import { approvalLabel, approvalNote } from "./harnessMap";
import { goalLine, type SessionGoal } from "./making";
import { accessLine, environmentLine, isolationOf } from "./sessionAccess";
import { FACTS_COPY, sessionLengthOf, type RunFacts, type SessionExtras } from "./sessionFacts";
import { SESSION_EFFORT_LABEL } from "./tileExtras";

export const SESSION_READER_COPY = {
  effort: "Reasoning effort",
  where: "Where it worked",
  ownCopy: "Own copy of the code",
  isolation: "Isolation",
  approvals: APPROVALS_COPY.label,
  access: "Access",
  goal: "Worked until",
  cost: "Time, tokens and cost",
  /** TR-01: "8 messages", which left the List for the window's facts. */
  length: "Length",
  note: "Note",
  minutes: (minutes: number) => `${minutes} ${minutes === 1 ? "minute" : "minutes"}`,
} as const;

export interface SessionReaderSection {
  key: "effort" | "where" | "own-copy" | "isolation" | "approvals" | "access" | "goal" | "cost" | "length" | "note";
  label: string;
  value: string;
  /** SW-06a P2: the approvals' harness note, said under the value. */
  note?: string;
}

/** The session's filled facts, each a section, in the progression's order. Tokens and cost only when the builder shows readers the cost. */
export function sessionReaderSections({ tool, extras = {}, goal, run }: { tool: string | null; extras?: SessionExtras; goal?: SessionGoal | null; run?: RunFacts }): SessionReaderSection[] {
  const out: SessionReaderSection[] = [];
  if (extras.effort && extras.effort !== "default") out.push({ key: "effort", label: SESSION_READER_COPY.effort, value: SESSION_EFFORT_LABEL[extras.effort] });
  const where = environmentLine(extras);
  if (where) out.push({ key: "where", label: SESSION_READER_COPY.where, value: where });
  // The line under the session's head says the branch or folder; how it was kept apart is said here only, beside it, with or without one.
  if (extras.ownCopy?.trim()) out.push({ key: "own-copy", label: SESSION_READER_COPY.ownCopy, value: extras.ownCopy.trim() });
  const isolation = isolationOf(extras);
  if (isolation) out.push({ key: "isolation", label: SESSION_READER_COPY.isolation, value: isolation });
  if (extras.approval_mode) {
    const note = approvalNote(extras.approval_mode, tool);
    out.push({ key: "approvals", label: SESSION_READER_COPY.approvals, value: approvalLabel(extras.approval_mode, tool), ...(note ? { note } : null) });
  }
  // SW-06a P3: what it could reach, under its approvals, only when something is filled in.
  const access = accessLine(extras.access)?.replace(/^Access: /, "");
  if (access) out.push({ key: "access", label: SESSION_READER_COPY.access, value: access });
  if (goal?.condition.trim() || goal?.target) out.push({ key: "goal", label: SESSION_READER_COPY.goal, value: goalLine(goal).replace(/^Worked until /, "") });
  const shown = extras.showCost === true;
  const cost = [
    extras.ms !== undefined ? SESSION_READER_COPY.minutes(Math.round((extras.ms / 60_000) * 10) / 10) : null,
    shown && extras.tokens !== undefined ? FACTS_COPY.tokens(extras.tokens) : null,
    shown && extras.cost !== undefined ? FACTS_COPY.cost(extras.cost, extras.currency ?? "GBP") : null,
  ].filter((part): part is string => part !== null);
  if (cost.length > 0) out.push({ key: "cost", label: SESSION_READER_COPY.cost, value: cost.join(" · ") });
  // TR-01: how long the session ran, in messages and compactions, after its time and cost.
  const length = sessionLengthOf({ extras, run });
  if (length) out.push({ key: "length", label: SESSION_READER_COPY.length, value: length });
  // SW-11a: the builder's own words about the session (Describe it's description), the window's last section.
  if (extras.note?.trim()) out.push({ key: "note", label: SESSION_READER_COPY.note, value: extras.note.trim() });
  return out;
}
