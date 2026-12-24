/* LP-06: the links a builder makes by hand, from the answers to their questions, and back into them. PURE.

   Three flows. "Ran beside other sessions" (2 questions) makes a `parallel` link, "Repeats" (3) a `repeats` link with the selected steps
   as its turns, and "Agents this step started" (3) an `each` link on the step. "I asked each time" makes nothing: the steps stay as they
   are. A link that is there opens with its answers in them, and what a flow never asks about it (where it was read, the counts a session
   gave) is kept as it was. */

import type { BuildLink, BuildLinkPart, LinkCounts, LinkRule } from "./buildLinks";
import { RULE_LINES, sessionsOfLink } from "./buildLinks";
import type { Step, Use } from "./graph";
import { loopLines } from "./linkGroups";
import { chainOf, pinned, ruleFromAfter, sameFile, type LinesRead } from "./definitionVersions";
import type { LinkPiece, LinkPieces } from "./linkPieces";
import { clauseOf, limitOfStop } from "./loopFiles";

/** What the builder asked for: from a session's menu, a step's, or Edit in a group's window. */
export type LinkAsk = { kind: "beside"; session: string } | { kind: "repeats"; steps: readonly string[] } | { kind: "started"; step: string } | { kind: "edit"; id: string; /** LP-09: a loop's lines, read again from the newest version of their file. */ again?: true };

/** What a flow makes: the link, the pieces that hold its design, and the step to add where the work came together. */
export interface MadeLink {
  link: BuildLink;
  /** Absent where the flow does not ask. */
  defines?: readonly string[];
  /** A manual step with these inputs, after this step. The link then says that the work came together in it. */
  addStep?: { uses: Use[]; afterId: string | null; session: string | null; sessions: number };
}

export type LinkFlow = { kind: "beside"; self: string; link: BuildLink | null } | { kind: "repeats"; steps: readonly string[]; link: BuildLink | null; again?: true } | { kind: "started"; step: string; link: BuildLink | null };

const turnsOf = (link: BuildLink): string[] => link.parts.flatMap((part) => (part.type === "step" ? [part.node] : []));
const same = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((one) => b.includes(one));

/** Which questions to open, and over which link: what is already said about the same pieces opens with its answers, never twice. */
export function linkFlowOf(ask: LinkAsk, links: readonly BuildLink[]): LinkFlow | null {
  if (ask.kind === "edit") {
    const link = links.find((one) => one.id === ask.id);
    if (link?.kind === "parallel") return sessionsOfLink(link).length > 0 ? { kind: "beside", self: sessionsOfLink(link)[0], link } : null;
    if (link?.kind === "repeats") return { kind: "repeats", steps: turnsOf(link), link, ...(ask.again && link.ruleFrom ? { again: true } : null) };
    const step = link?.kind === "each" ? turnsOf(link)[0] : undefined;
    return link && step ? { kind: "started", step, link } : null;
  }
  if (ask.kind === "beside") return { kind: "beside", self: ask.session, link: links.find((link) => link.kind === "parallel" && sessionsOfLink(link).includes(ask.session)) ?? null };
  if (ask.kind === "started") return { kind: "started", step: ask.step, link: links.find((link) => link.kind === "each" && turnsOf(link)[0] === ask.step) ?? null };
  return ask.steps.length > 0 ? { kind: "repeats", steps: ask.steps, link: links.find((link) => link.kind === "repeats" && same(turnsOf(link), ask.steps)) ?? null } : null;
}
/** Whether a group's window has questions to go back into. The tasks a planner delegated are read from its session, never made by hand. */
export const hasQuestions = (link: BuildLink): boolean => linkFlowOf({ kind: "edit", id: link.id }, [link]) !== null;

/* ── ran beside ── */

export type CameTogetherAnswer = "step" | "other" | "add" | "separate" | "not_recorded";
export interface BesideAnswers {
  others: string[];
  where: CameTogetherAnswer | null;
  /** The step, for "step" and "other". */
  step: string | null;
}
/** What a link says of where its work came together, as an answer. `offered`: the steps that have a row of their own. */
export function whereOf(link: BuildLink | null, offered: readonly string[]): Pick<BesideAnswers, "where" | "step"> {
  const joined = link?.joinedIn;
  if (typeof joined === "object") return { where: offered.includes(joined.node) ? "step" : "other", step: joined.node };
  return { where: joined === "not_applicable" ? "separate" : joined === "not_recorded" ? "not_recorded" : null, step: null };
}
const joinedOf = ({ where, step }: Pick<BesideAnswers, "where" | "step">): Pick<BuildLink, "joinedIn"> =>
  (where === "step" || where === "other") && step ? { joinedIn: { node: step } } : where === "separate" ? { joinedIn: "not_applicable" } : where === "not_recorded" ? { joinedIn: "not_recorded" } : {};

const without = <K extends keyof BuildLink>(link: BuildLink, keys: readonly K[]): Omit<BuildLink, K> => Object.fromEntries(Object.entries(link).filter(([key]) => !(keys as readonly string[]).includes(key))) as Omit<BuildLink, K>;
/** What the builder says by hand is said by them, and says what happened. */
const started = (id: string, kind: string, was: BuildLink | null): BuildLink => was ?? { id, kind, parts: [], source: "you_said", intent: "recorded" };

/** `order`: every session's key as the build has them, so a group's members stand in the build's order. */
export function besideLink(id: string, self: string, answers: BesideAnswers, order: readonly string[], was: BuildLink | null = null): BuildLink {
  const members = [self, ...answers.others.filter((key) => key !== self)];
  const { source = "you_said", intent = "recorded", ...link } = without(started(id, "parallel", was), ["parts", "joinedIn", "fromFacts"]);
  return { ...link, source, intent, parts: [...members].sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((key) => ({ type: "session", key })), ...joinedOf(answers) } as BuildLink;
}

/* ── repeats ── */

/** What made it repeat. `asked` is no loop. */
export type RepeatsBy = "file" | "harness" | "asked" | "words";
export interface RepeatsAnswers {
  by: RepeatsBy;
  /** The four lines as they stand in their fields. */
  rule: LinkRule;
  what: string;
  /** The file it was read from, and every piece that defines it. */
  file: string | null;
  defines: readonly string[];
  /** LP-09: the file the lines were just read from, and whether that was the newer version of the one they were from. */
  read?: LinesRead | null;
  again?: boolean;
}
/** The answer a link already holds. One the builder described stays theirs, whichever files they ticked. */
export const repeatsBy = (link: BuildLink | null): RepeatsBy | null => (!link ? null : link.source === "built_in" ? "harness" : link.definition && link.source !== "you_said" ? "file" : "words");
/** The lines as a window says them, "When the review asks for changes", to be typed over. */
export const ruleWords = (link: BuildLink | null): LinkRule =>
  // A clause that would not come back as it was (a name in small letters) is shown as it is kept.
  Object.fromEntries((link ? loopLines(link) : []).map((line) => [line.key, link?.rule?.[line.key] && clauseOf(line.key, line.words) !== link.rule[line.key] ? link.rule[line.key] : line.words]));

const clausesOf = (typed: LinkRule): LinkRule => Object.fromEntries(RULE_LINES.flatMap((key) => (clauseOf(key, typed[key] ?? "") ? [[key, clauseOf(key, typed[key] as string)]] : [])));

/** The definition is the version the turns used, and stays the one the link names while the file is the same. Null for "I asked each time". */
export function repeatsLink(id: string, steps: readonly string[], answers: RepeatsAnswers, pieces: Pick<LinkPieces, "all" | "piece" | "session">, was: BuildLink | null = null): BuildLink | null {
  if (answers.by === "asked") return null;
  const rule = clausesOf(answers.rule);
  const file = answers.file && answers.defines.includes(answers.file) ? answers.file : (answers.defines[0] ?? null);
  const kept = file && was?.definition && sameFile(was.definition.node, file, pieces) ? was.definition : null;
  const parts = was?.parts ?? steps.map((node) => ({ type: "step" as const, node }));
  const definition = kept ?? (file ? pinned(file, { parts }, pieces) : null);
  const ruleFrom = ruleFromAfter(rule, was, pieces, answers.read, answers.again);
  const fromFile = answers.by === "file" && definition !== null;
  const stopChanged = rule.stop !== was?.rule?.stop;
  const limit = limitOfStop(rule.stop) ?? (stopChanged ? null : was?.limit);
  /** Edited without another answer to "What made it repeat?": where it was read, and whether it was set up or happened, stay as they were. */
  const kind = was && repeatsBy(was) === answers.by && (answers.by !== "file" || fromFile) ? was : null;
  const link = without(started(id, "repeats", was), ["what", "until", "limit", "rule", "ruleFrom", "definition", "source", "intent"]);
  return {
    ...link,
    parts,
    ...(answers.what.trim() ? { what: answers.what.trim() } : null),
    ...(Object.keys(rule).length > 0 ? { rule } : null),
    ...(limit ? { limit } : null),
    ...(definition ? { definition } : null),
    ...(ruleFrom ? { ruleFrom } : null),
    // What a file or the harness sets up is a design. In the builder's own words, it is what happened.
    source: kind?.source ?? (fromFile ? "file" : answers.by === "harness" ? "built_in" : "you_said"),
    intent: kind?.intent ?? (fromFile || answers.by === "harness" ? "set_up" : "recorded"),
  };
}

/* ── agents this step started ── */

export interface SetupAnswer {
  node: string;
  count: number | null;
}
export interface StartedAnswers {
  agents: LinkCounts["reported"];
  atOnce: LinkCounts["atOnce"];
  setups: readonly SetupAnswer[];
  tasks: "chosen_during" | "list" | null;
  /** The list, one task a line. */
  list: string;
  where: "step" | "other" | "not_recorded" | null;
  piece: string | null;
}
export function startedAnswers(link: BuildLink | null, offered: readonly string[]): StartedAnswers {
  const { where, step } = whereOf(link, offered);
  return {
    agents: link?.counts?.reported,
    atOnce: link?.counts?.atOnce,
    setups: (link?.parts ?? []).flatMap((part) => (part.type === "agent" ? [{ node: part.node, count: part.count ?? null }] : [])),
    tasks: Array.isArray(link?.tasks) ? "list" : (link?.tasks ?? null),
    list: Array.isArray(link?.tasks) ? link.tasks.join("\n") : "",
    where: where === "step" || where === "other" || where === "not_recorded" ? where : null,
    piece: step,
  };
}
export const tasksIn = (list: string): string[] => list.split(/\r?\n/).map((line) => line.replace(/^\s*(?:[-*]|\d+[.)])\s+/, "").trim()).filter(Boolean);

/** `versionOf`: the version a setup is at. One the link already names keeps the version it ran in. */
export function startedLink(id: string, step: string, answers: StartedAnswers, versionOf: (node: string) => string | null, was: BuildLink | null = null): BuildLink {
  const link = without(started(id, "each", was), ["parts", "counts", "tasks", "joinedIn"]);
  const setups = answers.setups.map(({ node, count }): BuildLinkPart => {
    const before = was?.parts.find((part) => part.type === "agent" && part.node === node);
    const version = (before?.type === "agent" ? before.version : undefined) ?? versionOf(node);
    return { type: "agent", node, ...(version ? { version } : null), ...(count ? { count } : null) };
  });
  const others = (was?.parts ?? []).filter((part) => part.type !== "agent" && !(part.type === "step" && part.node === step));
  const counts: LinkCounts = { ...(answers.agents !== undefined ? { reported: answers.agents } : null), ...(was?.counts?.included !== undefined ? { included: was.counts.included } : null), ...(answers.atOnce !== undefined ? { atOnce: answers.atOnce } : null) };
  const list = answers.tasks === "list" ? tasksIn(answers.list) : [];
  return {
    ...link,
    parts: [{ type: "step", node: step }, ...others, ...setups],
    ...(Object.keys(counts).length > 0 ? { counts } : null),
    ...(answers.tasks === "chosen_during" ? { tasks: "chosen_during" as const } : list.length > 0 ? { tasks: list } : null),
    ...joinedOf({ where: answers.where, step: answers.piece }),
  } as BuildLink;
}

/* ── the pieces a flow offers ── */

const NO_TEXT = /\.(png|jpe?g|gif|webp|svg|avif|mp4|mov|webm|mp3|wav|m4a|pdf|zip|docx?|xlsx?|pptx?)$/i;
/** Names a loop is likely set up under: a settings file, an agent, a script, a workflow. */
const LIKELY = /(^|\/)(settings(\.local)?\.json|hooks[^/]*\.json|\.claude\/|\.cursor\/|\.codex\/|\.github\/workflows\/|agents\/|crontab)|\.(sh|bash|zsh|ya?ml|toml)$|(loop|schedule|cron|watch|hook)/i;

export interface FileChoice {
  id: string;
  number: string;
  name: string;
  text: string;
  /** Which version of the file it is, where the build has more than one. */
  version: string | null;
  likely: boolean;
}
const filenameOf = (piece: LinkPiece): string => piece.step?.filename ?? piece.made?.name ?? piece.step?.title ?? piece.step?.defaultTitle ?? piece.number;

/** The pieces that define a link once these files are ticked: a ticked file's other versions that already did still do. */
export function definersKept(link: string, ticked: readonly string[], pieces: readonly LinkPiece[]): string[] {
  const chains = pieces.flatMap(({ id, step }) => (ticked.includes(id) && step ? [chainOf(step)[0]] : []));
  const older = pieces.filter(({ step }) => step?.defines?.includes(link) && chains.includes(chainOf(step)[0]));
  return [...new Set([...ticked, ...older.map((piece) => piece.id)])];
}

/** The files and code of a build that can hold a design, one row a file at its newest version, the likely ones first; then its prompts. */
export function definitionChoices(pieces: readonly LinkPiece[]): FileChoice[] {
  const files = pieces.filter(({ step }) => step && (step.kind === "code" || step.kind === "file") && !NO_TEXT.test(step.filename ?? ""));
  const newest = files.filter(({ step }, at) => !files.some((other, index) => index !== at && chainOf(other.step as Step)[0] === chainOf(step as Step)[0] && chainOf(other.step as Step).indexOf(other.id) > chainOf(step as Step).indexOf((step as Step).id)));
  const choice = (piece: LinkPiece): FileChoice => {
    const chain = chainOf(piece.step as Step);
    const name = filenameOf(piece);
    return { id: piece.id, number: piece.number, name, text: piece.step?.text ?? "", version: chain.length > 1 ? String(chain.indexOf(piece.id) + 1) : null, likely: LIKELY.test(name) || Boolean(piece.step?.defines?.length) };
  };
  const all = newest.map(choice);
  const prompts = pieces.filter(({ step, home }) => step?.kind === "prompt" && home === step).map((piece) => ({ ...choice(piece), likely: false }));
  return [...all.filter((one) => one.likely), ...all.filter((one) => !one.likely), ...prompts];
}
