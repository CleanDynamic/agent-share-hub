/* RE-03: what was left open, as the draft's own gaps. PURE. Plain words and counts: never a detail, a question, a name or a path,
 * because a gap is on the draft and a breakdown is not for anyone else to read. */
import type { OpenItem, OpenKind } from "./open.ts";
import { METHOD } from "./passes.ts";
import type { Detail, Subject } from "./types.ts";

export interface BreakdownGap {
  text: string;
  /** The step it belongs to, by its key in the document. */
  where: string | null;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);

export const KEPT_BACK_GAP = "The builder kept part of this step private";

const things = (n: number, one: string, many: string) => (n === 1 ? `One ${one}` : `${n.toLocaleString("en-GB")} ${many}`);
const lower = (title: string) => title[0].toLowerCase() + title.slice(1);

const SAYS: Partial<Record<OpenKind, (n: number) => string>> = {
  unit_unread: (n) => `${things(n, "part of the project wasn't", "parts of the project weren't")} read`,
  unit_changed: (n) => `${things(n, "part of the project", "parts of the project")} changed after being read`,
  unit_no_detail: (n) => `${things(n, "part of the project was", "parts of the project were")} read and led to nothing in the build`,
  detail_against: (n) => `${things(n, "thing", "things")} the project says two ways ${n === 1 ? "wasn't" : "weren't"} settled`,
  detail_worked_out: (n) => `${things(n, "thing was", "things were")} worked out, not seen, and the builder wasn't asked`,
  question_unanswered: (n) => `${things(n, "question", "questions")} for the builder ${n === 1 ? "wasn't" : "weren't"} answered`,
  detail_no_home: (n) => `${things(n, "thing", "things")} true of the project ${n === 1 ? "isn't" : "aren't"} in any step`,
  home_not_held: (n) => `${things(n, "thing was", "things were")} meant for a step the build doesn't have`,
};

/** Each step or piece of the document, and the step it is in. */
function stepsOf(document: unknown): Map<string, string> {
  const steps = new Map<string, string>();
  for (const session of isObj(document) ? list(document.sessions) : []) {
    for (const step of list(session.steps)) {
      if (typeof step.key !== "string") continue;
      steps.set(step.key, step.key);
      for (const piece of list(step.pieces)) if (typeof piece.key === "string" && !steps.has(piece.key)) steps.set(piece.key, step.key);
    }
  }
  return steps;
}

/** The gaps for what is open, and one for each step something was kept back from. */
export function gapsFor(details: Detail[], items: OpenItem[], document: unknown): BreakdownGap[] {
  const steps = stepsOf(document);
  const stepOf = (detail?: Detail) => (detail?.home?.in ? steps.get(detail.home.in) ?? null : null);
  const byKey = new Map(details.map((detail) => [detail.key, detail]));
  const gaps: BreakdownGap[] = [];

  const kept = new Set(details.filter((detail) => detail.home?.how === "kept_back").map(stepOf));
  for (const where of kept) gaps.push({ text: where ? KEPT_BACK_GAP : "The builder kept part of this private", where });

  const counts = new Map<OpenKind, number>();
  const unread = new Set<string>();
  const inStep = new Map<string | null, number>();
  for (const item of items) {
    if (item.kind === "subject_no_detail") unread.add(item.key);
    else if (item.kind === "exact_not_in_home") {
      const where = stepOf(byKey.get(item.key));
      inStep.set(where, (inStep.get(where) ?? 0) + (item.missing?.length ?? 1));
    } else counts.set(item.kind, (counts.get(item.kind) ?? 0) + 1);
  }
  for (const [kind, n] of counts) gaps.push({ text: SAYS[kind]!(n), where: null });
  for (const subject of unread) gaps.push({ text: `Not every part of the project was read for ${lower(METHOD.subjects[subject as Subject].title)}`, where: null });
  for (const [where, n] of inStep) gaps.push({ text: `${things(n, "exact value belongs", "exact values belong")} ${where ? "in this step" : "in the build"} and ${n === 1 ? "isn't" : "aren't"} there`, where });
  return gaps;
}
