/**
 * VW-05 Part 1: the build's code as files, one each, in step order, and what a file's version changed.
 *
 * README Decision 7. The earlier version is the one the code names (`payload.based_on`, followed by `codeVersionsOf`); where it names none,
 * the one with the same file name made by an earlier step. A file is on its newest version unless an earlier one was pressed.
 *
 * Code that is not shared gives no lines here, and neither does a difference from it: the lines taken out would be its own.
 *
 * PURE.
 */

import { LANGUAGE_LABEL } from "./codeFields";
import { codeViewOf } from "./codeReader";
import { codeVersionsOf } from "./codeVersions";
import { buildSteps, type Step } from "./graph";
import { lineDiff, type LineDiff } from "./lineDiff";
import { inStepOrder } from "./outputItems";
import { madePieces, type BuiltPiece } from "./placement";
import type { NodeTree } from "./types";

export interface StepRef {
  id: string;
  number: string;
}

export interface CodeFile {
  /** The version shown. */
  id: string;
  /** Its number inside its step ("14.1"); null when no step is known to have made it. */
  number: string | null;
  /** The path, or what the code is called. */
  name: string;
  /** "TypeScript"; null when it was not said. */
  language: string | null;
  /** The step that made this version. */
  step: StepRef | null;
  source: string;
  lines: number;
  /** Why there is nothing to read. */
  notShared: { purpose: string | null; reason: string | null } | null;
  /** What was kept is the changes, and the file they were made to is not in the build. */
  changesOnly: boolean;
  /** The step that made the earlier version, and what this one changed in it. Null with no earlier version that can be read. */
  change: { from: StepRef | null; diff: LineDiff } | null;
  /** The step that made the first version. */
  madeBy: StepRef | null;
  /** The step that made this one, where there was one before it. */
  changedBy: StepRef | null;
  /** The other steps that use the file, in any version. */
  usedIn: StepRef[];
}

/** The code's lines, without the empty one after the last line break. */
const linesOf = (source: string): string => source.replace(/\r\n?/g, "\n").replace(/\n$/, "");
export const lineCountOf = (source: string): number => (linesOf(source) === "" ? 0 : linesOf(source).split("\n").length);

/** What goes in a line's margin: its number in the file it is in, and its mark. */
export interface CodeRow {
  kind: "same" | "add" | "remove";
  number: number;
  text: string;
}

/** The file's lines in full; with a change, the lines taken out stand where they were, numbered as they were. */
export function codeRowsOf(file: Pick<CodeFile, "source" | "change">): CodeRow[] {
  if (!file.change) return linesOf(file.source).split("\n").map((text, at) => ({ kind: "same", number: at + 1, text }));
  let before = 0;
  let after = 0;
  return file.change.diff.lines.map(({ kind, text }) => {
    if (kind !== "add") before += 1;
    if (kind !== "remove") after += 1;
    return { kind, number: kind === "remove" ? before : after, text };
  });
}

interface Version {
  piece: BuiltPiece;
  name: string;
  /** What it is based on, oldest first, and itself. */
  chain: string[];
}

export function codeFilesOf(tree: readonly NodeTree[], openId?: string | null): CodeFile[] {
  const steps = buildSteps(tree);
  const at = new Map(steps.map((step, i) => [step.id, i]));
  const refs = new Map(steps.map((step): [string, StepRef] => [step.id, { id: step.id, number: step.number }]));
  const byNumber = new Map(steps.map((step) => [step.number, step.id]));
  const pieces = inStepOrder(madePieces(tree, steps).filter((piece) => piece.step.kind === "code"), steps);

  const files: Version[][] = [];
  for (const piece of pieces) {
    const name = nameOf(piece.step);
    const chain = codeVersionsOf(tree, piece.step.id).versions.map((version) => version.id);
    const file = files.find((versions) => versions.some((one) => chain.includes(one.piece.step.id) || one.chain.includes(piece.step.id) || (piece.step.filename && one.name === name)));
    if (file) file.push({ piece, name, chain });
    else files.push([{ piece, name, chain }]);
  }

  return files.map((versions): CodeFile => {
    const own = versions.find((one) => one.piece.step.id === openId) ?? versions[versions.length - 1];
    const { step, madeBy } = own.piece;
    const earlier = earlierOf(own, versions, at);
    const said = codeViewOf(tree, step.id);
    const notShared = said?.notShared ?? null;
    const before = earlier ? codeOf(tree, earlier) : null;
    const source = notShared ? "" : step.text;
    const change = before && !before.notShared && !notShared ? { from: before.step ? (refs.get(before.step) ?? null) : null, diff: lineDiff(linesOf(before.source), linesOf(source)) } : null;
    const used = new Map(versions.flatMap((one) => codeViewOf(tree, one.piece.step.id)?.usedIn ?? []).map(({ number }) => [number, byNumber.get(number)]));
    const changedBy = earlier ? madeBy : null;
    return {
      id: step.id,
      number: step.number || null,
      name: own.name,
      language: step.language && step.language !== "other" ? (LANGUAGE_LABEL[step.language] ?? null) : null,
      step: madeBy,
      source,
      lines: lineCountOf(source),
      notShared,
      changesOnly: said?.changesOnly === true && !change,
      change,
      madeBy: earlier ? (refs.get(codeVersionsOf(tree, own.chain.length > 1 ? own.chain[0] : versions[0].piece.step.id).versions[0]?.step ?? "") ?? null) : madeBy,
      changedBy,
      usedIn: [...used].flatMap(([number, id]) => (id && id !== changedBy?.id ? [{ id, number }] : [])).sort((a, b) => (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0)),
    };
  });
}

const nameOf = (step: Step): string => step.filename?.trim() || step.title || step.defaultTitle;

/** The version before one: what it says it is based on, or the file's last version from a step before its own. */
function earlierOf(own: Version, versions: readonly Version[], at: ReadonlyMap<string, number>): string | null {
  if (own.chain.length > 1) return own.chain[own.chain.length - 2];
  const mine = own.piece.madeBy ? at.get(own.piece.madeBy.id) : undefined;
  if (mine === undefined) return null;
  const before = versions.filter((one) => one !== own && one.piece.madeBy && (at.get(one.piece.madeBy.id) ?? Infinity) < mine);
  return before[before.length - 1]?.piece.step.id ?? null;
}

/** One version's code, the step it came from, and whether it may be read. */
function codeOf(tree: readonly NodeTree[], id: string): { source: string; step: string | null; notShared: boolean } | null {
  const { versions } = codeVersionsOf(tree, id);
  const version = versions[versions.length - 1];
  return version ? { source: version.source, step: version.step, notShared: Boolean(codeViewOf(tree, id)?.notShared) } : null;
}
