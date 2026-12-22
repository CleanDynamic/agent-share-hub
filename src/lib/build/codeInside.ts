// WD-13 (Decisions 18 to 23): what the windows for code inside a step say, worked out from the tree. PURE; nothing here is stored.
//
//   sent   "3.1 · Code · Step 3"
//   made   "3.2 · Code · Step 3", with Changes and Resulting code when it is based on an earlier version
//   manual "6.1 · Code"

import { codeFactsOf } from "./codeFields";
import { codeRoleOf, type CodeRole } from "./codeRole";
import { codeVersionsOf } from "./codeVersions";
import { CODE_TYPE, makersOf, MANUAL_STEP_TYPE, usesOf } from "./graph";
import { diffCounts, lineDiff, patchOf, type DiffLine, type LineDiff } from "./lineDiff";
import { stepGroups, type LaterVersion } from "./stepGroups";
import type { NodeTree } from "./types";

export const CODE_INSIDE_COPY = {
  /** TR-02: a piece inside a step says the step it is in, and nothing else: its place says whether it was sent or made. */
  insideStep: (n: string) => `Step ${n}`,
  kind: "Code",
  changesTo: (name: string) => `Changes to ${name}`,
  versionOf: (n: number, name: string) => `Version ${n} of ${name}`,
  earlierVersion: "Earlier version",
  versionMadeBy: (n: number, step: string | null) => (step ? `Version ${n} · made by Step ${step}` : `Version ${n}`),
  changesTab: "Changes",
  resultingTab: "Resulting code",
  showMore: "Show more surrounding code",
  showLess: "Show less surrounding code",
  copyResulting: "Copy resulting code",
  copyChanges: "Copy changes · patch",
  copied: "Copied",
  changesOnly: "Changes only · Resulting code not available",
  lines: (n: number) => `${n} ${n === 1 ? "line" : "lines"}`,
  changedAfter: "Changed after the AI wrote it?",
  changedNote: "What changed?",
  changedAfterChoices: { none: "Used without changes", person: "Changed by a person", ai: "Changed with more AI help", both: "Changed by a person and AI", unsure: "Not sure" },
  whereFrom: "Where is it from?",
  whySent: "What is it, and why was it sent?",
  sharing: "What are you sharing?",
  sharings: { whole: "Whole file", part: "Part of a file", notShared: "Not shared" },
  whatItDoes: "What it does",
  whatItDoesHint: (n: string) => `The prompt in Step ${n} says what was asked`,
  useThisCode: "Use this code",
  whereItGoes: "Where it goes",
  permissions: "Source and permissions",
  language: "Language",
  licence: "Licence",
  attachCode: "Attach code",
  remove: "Remove",
  sources: { paste: "Paste code", upload: "Upload files", step: "From an earlier step", repo: "From the repository" },
  sourceLines: { paste: "Type or paste it here", upload: "Kept together in this step", step: "A file a step in this build made", repo: "A file in a repository at a fixed version" },
  fromRepo: (commit: string) => (commit ? `Read from the repository at commit ${commit}` : "Read from the repository"),
  repoLine: (repo: string, path: string, commit: string) => [repo, path, commit ? `commit ${commit}` : null].filter(Boolean).join(" · "),
} as const;

const flat = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flat(node.children ?? [])]);
const payloadOf = (node: NodeTree): Record<string, unknown> => (node.payload && typeof node.payload === "object" && !Array.isArray(node.payload) ? (node.payload as Record<string, unknown>) : {});
const nameOf = (node: NodeTree): string => {
  const p = payloadOf(node);
  const named = [typeof p.filename === "string" ? p.filename : "", node.title ?? "", typeof p.language === "string" ? p.language : ""].find((value) => value.trim());
  return (named ?? "Code").trim();
};

/** The earlier version a piece of code changes, as a row that opens it. */
export interface EarlierVersion {
  id: string;
  name: string;
  /** 1 for the first. */
  version: number;
  /** The number of the step that made it ("1"), or null when nobody placed it. */
  stepNumber: string | null;
  source: string;
}

export interface CodeInside {
  role: CodeRole;
  /** Its own number: "3.1", "3.2", "6.1"; "" for a code prompt or code nobody numbered. */
  number: string;
  name: string;
  /** The step it sits in or was made by: its id and number. Null for a code prompt. */
  ownerId: string | null;
  ownerNumber: string | null;
  /** "Step 3" for code inside a step, or "" (a code prompt). */
  placeWords: string;
  /** Which version this is, and the earlier one it changes (null for the first or for code with no earlier version). */
  version: number;
  earlier: EarlierVersion | null;
  /** `based_on` is set but names something that is not in the build: "Changes only". */
  changesOnly: boolean;
  /** The line difference from the earlier version to this one, when there is an earlier version. */
  diff: LineDiff | null;
  /** TR-04: the newest version made after this one, when it changed later. */
  later?: LaterVersion;
  /** The steps that take it in (Outputs: "Used in Step 5 · Code"): their ids and numbers. Empty: "Made here". */
  usedIn: { id: string; number: string }[];
}

const groupsOf = new WeakMap<readonly NodeTree[], ReturnType<typeof stepGroups>>();
/** The step groups of a tree, read once per tree: every code piece asks for its number, and a build can hold many. */
const groupsOfTree = (tree: readonly NodeTree[]): ReturnType<typeof stepGroups> => {
  const known = groupsOf.get(tree);
  if (known) return known;
  const made = stepGroups(tree);
  groupsOf.set(tree, made);
  return made;
};

/** The number a piece of code shows: the step group's own numbering (`stepGroups`), so a tile and its window never disagree. */
export function codeNumberOf(tree: readonly NodeTree[], id: string): string {
  for (const group of groupsOfTree(tree)) {
    const piece = group.pieces.find((candidate) => candidate.id === id);
    if (piece) return piece.number;
  }
  return "";
}

/** TR-04: the newest version made after a piece, read from its group. */
function laterOf(tree: readonly NodeTree[], id: string): { later?: LaterVersion } {
  const later = groupsOfTree(tree).flatMap((group) => group.pieces).find((piece) => piece.id === id)?.later;
  return later ? { later } : {};
}

/** The shown number of a step (a group's head), or null. */
function stepNumberOf(tree: readonly NodeTree[], id: string): string | null {
  const group = groupsOfTree(tree).find((candidate) => candidate.id === id || candidate.pieces.some((piece) => piece.id === id));
  return group ? group.number : null;
}

export function codeInsideOf(tree: readonly NodeTree[], id: string): CodeInside | null {
  const role = codeRoleOf(tree, id);
  if (!role) return null;
  const all = flat(tree);
  const node = all.find((candidate) => candidate.id === id) as NodeTree;
  const ownerId = role === "made" ? (makersOf(tree).get(id) ?? null) : role === "prompt" ? null : node.parent_id;
  const ownerNumber = ownerId ? stepNumberOf(tree, ownerId) : null;
  const placeWords = ownerNumber && role !== "prompt" ? CODE_INSIDE_COPY.insideStep(ownerNumber) : "";
  const { versions, resolved } = codeVersionsOf(tree, id);
  const own = versions[versions.length - 1];
  const before = versions.length > 1 ? versions[versions.length - 2] : null;
  const earlierNode = before ? all.find((candidate) => candidate.id === before.id) : null;
  const earlier: EarlierVersion | null =
    before && earlierNode ? { id: before.id, name: nameOf(earlierNode), version: before.version, stepNumber: before.step ? stepNumberOf(tree, before.step) : null, source: before.source } : null;
  const basedOn = codeFactsOf(payloadOf(node)).basedOn;
  return {
    role,
    number: codeNumberOf(tree, id),
    name: nameOf(node),
    ownerId,
    ownerNumber,
    placeWords,
    version: own?.version ?? 1,
    earlier,
    changesOnly: Boolean(basedOn) && !resolved && !earlier,
    diff: earlier ? lineDiff(earlier.source, own?.source ?? "") : null,
    usedIn: all
      .filter((candidate) => candidate.id !== id && usesOf(candidate).some((use) => use.node_id === id))
      .flatMap((candidate) => {
        const number = stepNumberOf(tree, candidate.id);
        return number ? [{ id: candidate.id, number }] : [];
      }),
    ...laterOf(tree, id),
  };
}

/** The code tiles a manual step holds, in order: its own list, and nothing else is ever attached (`nestRefusal`). */
export function manualCodeOf(tree: readonly NodeTree[], manualId: string): { id: string; name: string; number: string; language: string | null }[] {
  const manual = flat(tree).find((node) => node.id === manualId && node.type === MANUAL_STEP_TYPE);
  return (manual?.children ?? [])
    .filter((node) => node.type === CODE_TYPE)
    .map((node) => ({ id: node.id, name: nameOf(node), number: codeNumberOf(tree, node.id), language: typeof payloadOf(node).language === "string" ? (payloadOf(node).language as string) : null }));
}

/* ── what the buttons copy ── */

/** Copy resulting code: the code as it is. Never a `+` or `-` marker column. */
export const resultingCodeOf = (source: string): string => source;
/** Copy changes · patch: the lines with their markers. */
export const patchOfChanges = (diff: LineDiff): string => patchOf(diff);

/** "+3 −1" for the head of Changes. */
export const changesCounts = (diff: LineDiff): string => diffCounts(diff);

/**
 * The lines Changes shows: only the changed ones with `context` unchanged lines either side, or every line with `context` null.
 * Nothing is re-ordered.
 */
export function shownDiffLines(diff: LineDiff, context: number | null): DiffLine[] {
  if (context === null) return diff.lines;
  const keep = new Set<number>();
  diff.lines.forEach((line, at) => {
    if (line.kind === "same") return;
    for (let i = Math.max(0, at - context); i <= Math.min(diff.lines.length - 1, at + context); i++) keep.add(i);
  });
  return diff.lines.filter((_, at) => keep.has(at));
}

/** The code of this build "From an earlier step" can take: every other code piece that holds lines, named as its tile is. */
export function earlierChoicesOf(tree: readonly NodeTree[], id: string): { id: string; name: string; source: string }[] {
  return flat(tree)
    .filter((node) => node.type === CODE_TYPE && node.id !== id && typeof payloadOf(node).source === "string" && (payloadOf(node).source as string).trim())
    .map((node) => ({ id: node.id, name: nameOf(node), source: payloadOf(node).source as string }));
}
