// WD-14 (Decisions 18, 21, 22): what a reader is told about a piece of code, worked out once from the tree. PURE; nothing here is stored.
//
// One function writes the mono line ("Changes to Search.tsx · based on Step 1 · TypeScript", "Whole file · src/router.ts · TypeScript",
// "Code not shared · private project"): a tile's second line and the first line of its reader window both read it, so they cannot
// disagree. The rest is what the window draws: the gaps line, Changes and Resulting code, Made by, Versions, key and value rows.

import { repeats, type SaidAbove } from "./saidAbove";
import { codeFactsOf, LANGUAGE_LABEL, type CodeFacts } from "./codeFields";
import { codeInsideOf, changesCounts, CODE_INSIDE_COPY } from "./codeInside";
import { codeRoleOf, type CodeRole } from "./codeRole";
import { codeVersionsOf } from "./codeVersions";
import { CODE_TYPE, FILE_TYPE, type Step } from "./graph";
import type { DiffLine } from "./lineDiff";
import type { LaterVersion } from "./stepGroups";
import type { NodeTree } from "./types";

export { LANGUAGE_LABEL };

export const CODE_READER_COPY = {
  notShared: "Code not shared",
  scopes: { whole: "Whole file", part: "Part of a file", changes: "Changes to a file", unsure: "Not sure what is shared" },
  reasons: { private: "private project", personal: "personal or customer data", permission: "permission unclear", other: "other reason", unsaid: "" },
  basedOn: (step: string) => `based on Step ${step}`,
  changesTo: (name: string) => `Changes to ${name}`,
  gaps: (names: readonly string[]) => `Not recorded: ${names.join(", ")}`,
  gapNames: { purpose: "what it does", ask: "what was asked", scope: "what is shared", based_on: "the earlier version", earlier_effect: "what it does to the earlier version", changed_after: "whether it was changed", needs: "what it needs", how_used: "how it was used", what_happened: "what happened", credit: "the credit", licence: "the licence", repo_ref: "where it is from" },
  ask: "What did you ask?",
  notSharedWhy: "Why isn't the code shared?",
  purpose: "What it does",
  changesHead: "Changes",
  codeHead: "Code",
  madeBy: "Came back from",
  versions: "Versions",
  outputs: "Outputs",
  madeHere: "Made here",
  usedIn: (n: string) => `Used in Step ${n}`,
  versionRow: (n: number, step: string | null, current: boolean) => [`Version ${n}`, current ? "this one" : step ? `from Step ${step}` : null].filter(Boolean).join(" · "),
  changedAfter: CODE_INSIDE_COPY.changedAfter,
  changedAfterChoices: CODE_INSIDE_COPY.changedAfterChoices,
  rows: { needs: "What it needs", howUsed: "How it was used", whatHappened: "What happened", credit: "Credit", licence: "Licence", repo: "Repository" },
  promptKind: "Prompt",
} as const;

const flat = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flat(node.children ?? [])]);
const payloadOf = (node: NodeTree): Record<string, unknown> => (node.payload && typeof node.payload === "object" && !Array.isArray(node.payload) ? (node.payload as Record<string, unknown>) : {});
const lineCount = (text: string): number => (text.trim() ? text.replace(/(\r?\n)+$/, "").split(/\r?\n/).length : 0);
const dotted = (...parts: readonly (string | null | undefined | false)[]): string => parts.filter(Boolean).join(" · ");

export interface CodeLineInput {
  facts: CodeFacts;
  filename: string | null;
  language: string | null;
  lines: number;
  /** The earlier version it changes: its file name and the step that made it. */
  earlier: { name: string; stepNumber: string | null } | null;
  /** LC-00: what the screen already says. Given, with every line of the code on screen, the line count is left out (R1). Absent: it stays (R2). */
  said?: SaidAbove;
}

/** "Whole file · src/router.ts · TypeScript". A code node saved before WD-11 says what it always said: language and length. */
export function codeLineOf({ facts, filename, language, lines: lineTotal, earlier, said }: CodeLineInput): string {
  const lines = said && repeats(said, { kind: "codeLines" }) ? 0 : lineTotal;
  const lang = language ? (LANGUAGE_LABEL[language] ?? language) : null;
  if (facts.shared === "none") return dotted(CODE_READER_COPY.notShared, facts.notSharedReason ? CODE_READER_COPY.reasons[facts.notSharedReason] : null);
  if (facts.scope === "changes" || (facts.basedOn && !facts.scope)) {
    const name = earlier?.name ?? filename ?? "a file";
    return dotted(CODE_READER_COPY.changesTo(name), earlier?.stepNumber ? CODE_READER_COPY.basedOn(earlier.stepNumber) : null, lang);
  }
  if (facts.scope) return dotted(CODE_READER_COPY.scopes[facts.scope], facts.repoRef ? facts.repoRef.path : filename, lang);
  return dotted(lang, lines > 0 ? `${lines.toLocaleString("en-GB")} ${lines === 1 ? "line" : "lines"}` : null);
}

export interface CodeVersionRow {
  id: string;
  name: string;
  version: number;
  stepNumber: string | null;
  current: boolean;
}

/** Everything the reader window draws, besides the code itself (`Step.text`). */
export interface CodeView {
  role: CodeRole;
  /** Its own number: "3.2", "3.3", "6.1"; "" for a code prompt (its step's number) or code nobody numbered. */
  number: string;
  /** The mono line: the tile's second line and the window's first. */
  line: string;
  /** LC-04: the same line where every line of the code is on screen, so it does not count them ("CSS", not "CSS · 8 lines"). */
  lineInFull: string;
  /** "Not recorded: what it needs", or null when nothing was marked as not recorded. */
  gaps: string | null;
  /** A code prompt's "What did you ask?", as text above the code. */
  ask: string | null;
  /** Code that is not shared: what it does and why. It has no Copy anywhere. */
  notShared: { purpose: string | null; reason: string | null } | null;
  /** Changes with the earlier version: the lines, and "+3 −1". Null with no earlier version. */
  changes: { lines: DiffLine[]; counts: string } | null;
  /** `based_on` names something outside the build: the text is the changes as given. */
  changesOnly: boolean;
  madeBy: { id: string; number: string; title: string } | null;
  changedAfter: { label: string; note: string | null } | null;
  /** Every version of this file, oldest first; empty when there is only one. */
  versions: CodeVersionRow[];
  /** Every id in the chain, oldest first: the same file across steps, so one colour. */
  chain: string[];
  rows: { key: string; label: string; value: string }[];
  usedIn: { id: string; number: string }[];
  /** TR-04: the newest version made after this one, when it changed later. */
  later?: LaterVersion;
}

const titleOf = (node: NodeTree | undefined): string => {
  if (!node) return "";
  const p = payloadOf(node);
  const said = [node.title ?? "", typeof p.title === "string" ? p.title : "", typeof p.text === "string" ? p.text.split(/\s+/).slice(0, 8).join(" ") : ""].find((value) => value.trim());
  return (said ?? "").trim();
};

/** The reader view of a code node, or null for anything else. */
export function codeViewOf(tree: readonly NodeTree[], id: string): CodeView | null {
  const role = codeRoleOf(tree, id);
  const inside = codeInsideOf(tree, id);
  if (!role || !inside) return null;
  const all = flat(tree);
  const node = all.find((candidate) => candidate.id === id) as NodeTree;
  const p = payloadOf(node);
  const facts = codeFactsOf(p);
  const source = typeof p.source === "string" ? p.source : "";
  const lineInput = { facts, filename: typeof p.filename === "string" && p.filename.trim() ? p.filename.trim() : null, language: typeof p.language === "string" ? p.language : null, lines: lineCount(source), earlier: inside.earlier ? { name: inside.earlier.name, stepNumber: inside.earlier.stepNumber } : null };
  const line = codeLineOf(lineInput);
  const lineInFull = codeLineOf({ ...lineInput, said: { codeShownInFull: true } });
  const states = facts.states;
  const gapKeys = (Object.keys(states) as (keyof typeof CODE_READER_COPY.gapNames)[]).filter((key) => states[key] === "not_recorded" && key in CODE_READER_COPY.gapNames);
  const { versions } = codeVersionsOf(tree, id);
  const owner = inside.ownerId ? all.find((candidate) => candidate.id === inside.ownerId) : undefined;
  const changedAfter = facts.changedAfter ? { label: CODE_READER_COPY.changedAfterChoices[facts.changedAfter], note: facts.changedNote } : null;
  const rows: ({ key: string; label: string; value: string } | null)[] = [
    facts.needs ? { key: "needs", label: CODE_READER_COPY.rows.needs, value: facts.needs } : null,
    facts.howUsed ? { key: "how", label: CODE_READER_COPY.rows.howUsed, value: facts.howUsed } : null,
    facts.whatHappened ? { key: "happened", label: CODE_READER_COPY.rows.whatHappened, value: facts.whatHappened } : null,
    facts.credit ? { key: "credit", label: CODE_READER_COPY.rows.credit, value: facts.credit } : null,
    facts.licence ? { key: "licence", label: CODE_READER_COPY.rows.licence, value: facts.licence } : null,
    facts.repoRef ? { key: "repo", label: CODE_READER_COPY.rows.repo, value: dotted(facts.repoRef.repo, facts.repoRef.path, facts.repoRef.commit ? `commit ${facts.repoRef.commit}` : null) } : null,
  ].flatMap((row) => (row ? [row] : []));
  return {
    role,
    number: inside.number,
    line,
    lineInFull,
    gaps: gapKeys.length > 0 ? CODE_READER_COPY.gaps(gapKeys.map((key) => CODE_READER_COPY.gapNames[key])) : null,
    ask: role === "prompt" ? facts.ask : null,
    notShared: facts.shared === "none" ? { purpose: facts.purpose, reason: facts.notSharedReason && CODE_READER_COPY.reasons[facts.notSharedReason] ? CODE_READER_COPY.reasons[facts.notSharedReason] : null } : null,
    changes: inside.diff ? { lines: inside.diff.lines, counts: changesCounts(inside.diff) } : null,
    changesOnly: inside.changesOnly,
    madeBy: role === "made" && inside.ownerId && inside.ownerNumber ? { id: inside.ownerId, number: inside.ownerNumber, title: titleOf(owner) } : null,
    changedAfter,
    versions:
      versions.length > 1
        ? versions.map((version) => {
            const found = all.find((candidate) => candidate.id === version.id);
            const stepNumber = version.step ? (codeInsideOf(tree, version.id)?.ownerNumber ?? null) : null;
            const name = found ? ((typeof payloadOf(found).filename === "string" && (payloadOf(found).filename as string).trim()) || found.title || "Code") : "Code";
            return { id: version.id, name: String(name), version: version.version, stepNumber, current: version.id === id };
          })
        : [],
    chain: versions.map((version) => version.id),
    rows,
    usedIn: inside.usedIn,
    ...(inside.later ? { later: inside.later } : null),
  };
}

/**
 * Put the reader view and the mono line on every code step, at any depth (children, tiles sent with a step). A step that is not code
 * is returned as it is; a code step with no node in the tree is left alone.
 */
export function withCodeViews(steps: Step[], tree: readonly NodeTree[]): Step[] {
  const byId = new Set(flat(tree).filter((node) => node.type === CODE_TYPE).map((node) => node.id));
  // LP-09: a file keeps its versions as code does. It has no reader of its own, so only the chain goes on it.
  const files = new Set(flat(tree).filter((node) => node.type === FILE_TYPE && payloadOf(node).based_on).map((node) => node.id));
  const visit = (step: Step): Step => {
    const children = step.children.length > 0 ? step.children.map(visit) : step.children;
    const sentWith = step.sentWith ? step.sentWith.map(visit) : undefined;
    const view = step.kind === "code" && byId.has(step.id) ? codeViewOf(tree, step.id) : null;
    const fileChain = files.has(step.id) ? codeVersionsOf(tree, step.id).versions.map(({ id }) => id) : null;
    if (!view && !fileChain && children === step.children && !sentWith) return step;
    return { ...step, children, ...(sentWith ? { sentWith } : null), ...(view ? { codeView: view } : null), ...(fileChain ? { fileChain } : null) };
  };
  return steps.map(visit);
}

/** Which file each code id belongs to: the first id of its chain. A tab or a Map output looks its colour up by this, so versions read as one file. */
export function sameFileOf(steps: readonly Step[]): (id: string) => string {
  const root = new Map<string, string>();
  const walk = (list: readonly Step[]) => {
    for (const step of list) {
      const chain = step.codeView?.chain ?? [];
      for (const id of chain) if (!root.has(id) || root.get(id) === id) root.set(id, chain[0]);
      walk(step.children);
      if (step.sentWith) walk(step.sentWith);
    }
  };
  walk(steps);
  return (id) => root.get(id) ?? id;
}
