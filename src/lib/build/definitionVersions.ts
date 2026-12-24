/* LP-09: which version of its file a loop, and each of its turns, goes by. PURE.

   Every version of a file is a piece of its own, in one chain (`codeVersions.ts`). `definition` names the version the recorded turns
   used, set when they are recorded or confirmed. `rule_from` names the version the four lines were read from. Neither is worked out from
   the other, and a version added later changes neither.

   A turn stores no version: it is the newest one made in a step before it, and never later than the one the link names. A version made
   in the turn's own step was not there when the turn began. Where the record cannot tell, nothing is said. */

import { RULE_LINES, type BuildLink, type LinkRule } from "./buildLinks";
import type { Step } from "./graph";
import type { LinkPiece, LinkPieces } from "./linkPieces";
import { clauseOf, ruleOfFile } from "./loopFiles";

type Pieces = Pick<LinkPieces, "all" | "piece" | "session">;

/** Every version of a piece's file up to it, oldest first; itself alone for one that has no other. */
export const chainOf = (step: Pick<Step, "id" | "codeView" | "fileChain"> | undefined): readonly string[] => step?.codeView?.chain ?? step?.fileChain ?? (step ? [step.id] : []);
const holdsVersions = (step: Step | undefined): step is Step => step?.kind === "code" || step?.kind === "file";
const lengthTo = (piece: LinkPiece): number => (piece.step ? chainOf(piece.step).indexOf(piece.id) + 1 : 0);

/** The newest version of a piece's file that the build holds; itself where there is none later. Null for a piece that is gone. */
export function newestOf(node: string, { all, piece }: Pick<LinkPieces, "all" | "piece">): LinkPiece | null {
  let newest = piece(node);
  for (const one of all) if (newest && one.step && chainOf(one.step).includes(node) && lengthTo(one) >= lengthTo(newest)) newest = one;
  return newest;
}
/** Two versions of one file, or the same piece. */
export const sameFile = (a: string, b: string, pieces: Pick<LinkPieces, "all" | "piece">): boolean => a === b || newestOf(a, pieces)?.id === (newestOf(b, pieces)?.id ?? "");

/** ".claude/settings.json" is said as "settings.json". */
export const shortName = (piece: LinkPiece): string => {
  const name = piece.step?.filename ?? piece.made?.name ?? piece.step?.title ?? piece.step?.defaultTitle ?? piece.number;
  return name.split("/").filter(Boolean).pop() ?? name;
};

/* ── the turns ── */

interface TurnPlace {
  id: string;
  at: number;
}

/** A link's steps, or its sessions by the first step in each, in the build's order. */
function turnsIn(link: Pick<BuildLink, "parts">, pieces: Pieces, places: ReadonlyMap<string, number>): TurnPlace[] {
  const numbers = new Map(pieces.all.flatMap(({ id, home, step }) => (home && step && home.id === id ? [[step.number, id] as const] : [])));
  const turns = link.parts.flatMap((part): TurnPlace[] => {
    const home = part.type === "step" ? pieces.piece(part.node)?.home?.id : part.type === "session" ? numbers.get(pieces.session(part.key)?.stepNumbers[0] ?? "") : undefined;
    const at = home === undefined ? undefined : places.get(home);
    return at === undefined ? [] : [{ id: part.type === "session" ? part.key : (home as string), at }];
  });
  return turns.filter((turn, index) => turns.findIndex((one) => one.id === turn.id) === index).sort((a, b) => a.at - b.at);
}
const placesOf = (all: Pieces["all"]): Map<string, number> => new Map(all.flatMap(({ id, home }) => (home?.id === id ? [id] : [])).map((id, at) => [id, at]));

/** The version a turn began with, as its place in the chain, and whether the next one could have been there too. Null: none was made before it. */
function atTurn(turn: TurnPlace, chain: readonly string[], pieces: Pieces, places: ReadonlyMap<string, number>): { at: number; sure: boolean } | null {
  const madeAt = chain.map((id) => places.get(pieces.piece(id)?.home?.id ?? "") ?? null);
  // A first version nobody placed was there from the start: the loop is set up in it.
  const before = madeAt.flatMap((made, index) => ((made === null ? index === 0 : made < turn.at) ? [index] : []));
  if (before.length === 0) return null;
  const at = before[before.length - 1];
  return { at, sure: at + 1 >= chain.length || madeAt[at + 1] !== null };
}

/** The version each turn used, by the turn's id. A link that names no version, as every one made before LP-09 may, says nothing. */
export function versionsUsed(link: BuildLink, pieces: Pieces): Map<string, number> {
  const used = new Map<string, number>();
  const step = link.definition ? pieces.piece(link.definition.node)?.step : undefined;
  if (!link.definition?.version || !holdsVersions(step)) return used;
  const chain = chainOf(step).slice(0, chainOf(step).indexOf(step.id) + 1);
  const places = placesOf(pieces.all);
  const turns = turnsIn(link, pieces, places);
  turns.forEach((turn, index) => {
    const found = atTurn(turn, chain, pieces, places);
    // The last turn used the version the link names; so did every turn where that is the first one there was.
    const version = found?.sure ? found.at + 1 : found && index === turns.length - 1 ? chain.length : !found && chain.length === 1 ? 1 : null;
    if (version !== null) used.set(turn.id, version);
  });
  return used;
}

/** The version of a file these turns used: the last turn's. Where none was made before it, the one that was named. */
export function pinned(file: string, link: Pick<BuildLink, "parts">, pieces: Pieces): { node: string; version?: string } {
  const step = pieces.piece(file)?.step;
  if (!holdsVersions(step)) return { node: file };
  const chain = chainOf(step);
  const named = chain.indexOf(step.id);
  const places = placesOf(pieces.all);
  const last = turnsIn(link, pieces, places).pop();
  const found = last ? atTurn(last, chain.slice(0, named + 1), pieces, places) : null;
  const at = found?.sure ? found.at : named;
  return { node: chain[at], version: String(at + 1) };
}

/** Part 1: whether a turn recorded in one of the build's links went by this version, so that new text is a new version. */
export function usedByATurn(node: string, links: readonly BuildLink[], pieces: Pieces): boolean {
  const step = pieces.piece(node)?.step;
  if (!holdsVersions(step)) return false;
  const places = placesOf(pieces.all);
  const newest = chainOf(newestOf(node, pieces)?.step);
  return links.some((link) => {
    const named = link.definition && sameFile(link.definition.node, node, pieces) ? chainOf(pieces.piece(link.definition.node)?.step) : null;
    if (!named && !step.defines?.includes(link.id)) return false;
    const turns = turnsIn(link, pieces, places);
    if (turns.length === 0) return false;
    if (link.definition?.node === node) return true;
    const chain = named ?? newest;
    return turns.some((turn) => chain[atTurn(turn, chain, pieces, places)?.at ?? 0] === node);
  });
}

/* ── the lines ── */

/** What a file gave of the four lines, and which of its versions that was. */
export interface LinesRead {
  node: string;
  version: string;
  rule: LinkRule;
}
export function linesReadOf(node: string, { piece }: Pick<LinkPieces, "piece">): LinesRead | null {
  const step = piece(node)?.step;
  return holdsVersions(step) ? { node, version: String(chainOf(step).indexOf(node) + 1), rule: ruleOfFile(step.filename ?? "", step.text) } : null;
}
export const saysAny = (rule: LinkRule | undefined): boolean => RULE_LINES.some((key) => Boolean(rule?.[key]));

/** A line as it is compared: the first letter's case comes and goes with the field it stood in. */
const plain = (key: keyof LinkRule, line: string | undefined): string => (line ? clauseOf(key, line.charAt(0).toUpperCase() + line.slice(1)).toLowerCase() : "");
const sameLine = (key: keyof LinkRule, a: LinkRule | undefined, b: LinkRule | undefined): boolean => plain(key, a?.[key]) === plain(key, b?.[key]);
const anyAs = (rule: LinkRule | undefined, file: LinkRule): boolean => RULE_LINES.some((key) => Boolean(rule?.[key]) && sameLine(key, rule, file));

/**
 * Which version the lines are from, once they are saved. `read`: the file they were just read from; `again`: the builder read the same
 * file's newer version and confirmed it. It stays while any line is as the file gave it, and goes when none is: they typed them all.
 */
export function ruleFromAfter(rule: LinkRule | undefined, was: Pick<BuildLink, "rule" | "ruleFrom"> | null, pieces: Pick<LinkPieces, "piece">, read: LinesRead | null = null, again = false): BuildLink["ruleFrom"] {
  if (!saysAny(rule)) return undefined;
  if (read) {
    // A line that already stood there was not read now, whatever the file says.
    const fresh = again ? rule : Object.fromEntries(RULE_LINES.flatMap((key) => (rule?.[key] && !(was?.rule?.[key] && sameLine(key, rule, was.rule)) ? [[key, rule[key]]] : [])));
    if (anyAs(fresh, read.rule)) return { node: read.node, version: read.version };
    if (again) return undefined;
  }
  const from = was?.ruleFrom;
  if (!from || RULE_LINES.every((key) => sameLine(key, rule, was?.rule))) return from;
  // A file that is gone gives nothing to compare with: what it is kept beside is the lines nobody changed.
  const file = linesReadOf(from.node, pieces);
  return anyAs(rule, file ? file.rule : (was?.rule ?? {})) ? from : undefined;
}

/** A loop with its lines changed in its sentence, or confirmed from a proposal, over the one it was. */
export function withRuleFrom(link: BuildLink, was: Pick<BuildLink, "rule" | "ruleFrom"> | null, pieces: Pick<LinkPieces, "piece">): BuildLink {
  const { ruleFrom: _was, ...rest } = link;
  const from = ruleFromAfter(link.rule, was, pieces);
  return from ? { ...rest, ruleFrom: from } : rest;
}

export interface LinesFrom {
  /** "settings.json". */
  name: string;
  version: string;
  /** The newest version, where it is later than the one the lines are from. */
  newer: { node: string; version: string } | null;
}
/** Where a loop's lines are from. Null where nothing was stored, or its file is gone. */
export function linesFromOf(link: Pick<BuildLink, "ruleFrom">, pieces: Pick<LinkPieces, "all" | "piece">): LinesFrom | null {
  const from = link.ruleFrom;
  const piece = from ? pieces.piece(from.node) : null;
  if (!from || !piece) return null;
  const newest = newestOf(from.node, pieces);
  return { name: shortName(piece), version: from.version, newer: newest && newest.id !== from.node ? { node: newest.id, version: String(lengthTo(newest)) } : null };
}
