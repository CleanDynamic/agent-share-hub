/* LP-07: the groups a build's imports point to, for the builder to confirm. PURE, and worked out: a proposal is a link nobody has said yet.

   Sessions are proposed as having run beside each other from what their records say of each other: times that overlap, where every time
   says its zone, or worktrees of one repository that the record says were started from one place. A branch name alone proposes nothing.
   Loops, fan-outs and a planner's tasks are found in one session when it lands (`importRun.ts`, `foundLinks`); a composed draft's links
   come from the tool that composed it (`_shared/format/draft.ts`). All of them wait here until the builder groups them or says not now.

   An answered proposal is kept by what it is about (`making.links_answered`), so the same pieces are not asked about twice. */

import { buildLinksOf, sessionsOfLink, storedLinksOf, type BuildLink, type BuildLinkPart, type LinkRule } from "./buildLinks";
import { linesReadOf, newestOf, pinned, saysAny, withRuleFrom } from "./definitionVersions";
import { groupKey, stepTitle, type SessionGroup, type Step } from "./graph";
import { timesOverlap, type ImportedFacts } from "./importedFacts";
import { joinOf } from "./joins";
import type { LinkBuild } from "./linkGroups";
import { stepWord, type LinkPiece, type LinkPieces } from "./linkPieces";
import { saysEnough } from "./linkSentences";
import { hookClause } from "./loopFiles";
import { branchNamesOf, branchOf } from "./sessionBranches";
import type { NodeTree } from "./types";

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const said = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

export const PROPOSAL_COPY = {
  imports: "Proposed from your imports",
  composed: "Proposed with this draft",
  place: (at: number, of: number) => `${at} of ${of}`,
  heading: {
    parallel: "Sessions that ran beside each other",
    repeats: "Steps that repeat",
    each: "Agents this step started",
    combines: "Tasks this step delegated",
    other: "How these work together",
  },
  /** Why the site proposes it: only what the record says. */
  worktrees: (repository: string) => `Each worked in its own worktree of ${repository}`,
  overlap: "The times in their records overlap",
  adds: (sessions: string) => `Adds ${sessions} to a group you have`,
  hook: (name: string, turns: number) => `The ${name} hook started ${turns} more ${turns === 1 ? "turn" : "turns"}`,
  sent: (name: string, times: number) => `${name} sent the same prompt ${times} times`,
  schedule: (times: number) => `A schedule sent the same prompt ${times} times`,
  setup: (name: string, agents: number) => `${agents.toLocaleString("en-GB")} agents were started from ${name}`,
  plan: (agents: number) => `A plan was written before ${agents.toLocaleString("en-GB")} agents were started`,
  tool: "The tool that composed the draft linked these",
  noTimes: "no times recorded",
  times: (from: string, to: string) => `${from} to ${to}`,
} as const;

export interface ProposalRow {
  /** A session's key, or a step's id. */
  id: string;
  name: string;
  line: string;
}

export interface LinkProposal {
  /** What it is about, as `making.links_answered` keeps it. */
  key: string;
  /** The link it would make. Its id is the group's it adds to, or null for a new one. */
  link: BuildLink;
  adds: string | null;
  from: "imports" | "composed";
  why: string;
  /** The members to tick; empty where there is nothing to choose between. */
  rows: ProposalRow[];
  /** The pieces that would hold its design. */
  defines: string[];
}

export interface ProposalInput {
  making: unknown;
  build: LinkBuild;
  pieces: LinkPieces;
  /** The draft's own pieces, which a composed link's keys are found on. */
  tree?: readonly NodeTree[];
}

/* ── what was answered ── */

const memberOf = (part: BuildLinkPart): string => ("node" in part ? part.node : "key" in part ? part.key : "text" in part ? `:${part.text}` : `:${part.type}`);
export const proposalKey = (link: Pick<BuildLink, "kind" | "parts">): string => `${link.kind}:${[...new Set(link.parts.map(memberOf))].sort().join("+")}`;
export const answeredOf = (making: unknown): string[] => (isRecord(making) && Array.isArray(making.links_answered) ? making.links_answered.filter((key): key is string => typeof key === "string") : []);

/** Whether it was asked: about these pieces, or about them and more. */
function isAnswered(key: string, answered: readonly string[]): boolean {
  const split = (one: string): [string, string[]] => [one.slice(0, one.indexOf(":")), one.slice(one.indexOf(":") + 1).split("+")];
  const [kind, members] = split(key);
  return answered.some((one) => {
    const [other, asked] = split(one);
    return other === kind && members.every((member) => asked.includes(member));
  });
}

/* ── sessions beside each other ── */

const clock = (iso: string, day: boolean): string => new Date(iso).toLocaleString("en-GB", { ...(day ? { day: "numeric", month: "short" } : null), hour: "2-digit", minute: "2-digit" }).replace(",", "");
/** "5 Nov 10:02 to 10:31", in the builder's own time. */
export function timesLine(facts: ImportedFacts | undefined): string {
  if (!facts?.from || !facts.to) return PROPOSAL_COPY.noTimes;
  return PROPOSAL_COPY.times(clock(facts.from, true), clock(facts.to, new Date(facts.from).toDateString() !== new Date(facts.to).toDateString()));
}

/** One started the other. Then it did not run beside it by chance: it is part of its work. */
const startedOther = (a: ImportedFacts, b: ImportedFacts): boolean => Boolean((a.log && b.launched_from === a.log) || (b.log && a.launched_from === b.log));
/** Copies of one project that the record says were started from one place. */
const launchedTogether = (a: ImportedFacts, b: ImportedFacts): boolean =>
  Boolean(a.worktree && b.worktree && a.worktree !== b.worktree && a.repository && a.repository === b.repository && (startedOther(a, b) || (a.launched_from && a.launched_from === b.launched_from)));
const ranBeside = (a: ImportedFacts, b: ImportedFacts): boolean => launchedTogether(a, b) || (timesOverlap(a, b) && !startedOther(a, b));

function besideProposals(making: unknown, { build, pieces }: Pick<ProposalInput, "build" | "pieces">): LinkProposal[] {
  const sessions = (build.groups ?? []).filter((group) => group.extras?.imported && pieces.session(groupKey(group)));
  const factsOf = (group: SessionGroup): ImportedFacts => group.extras?.imported as ImportedFacts;
  const held = buildLinksOf(making).filter((link) => link.kind === "parallel").map((link) => ({ link, keys: sessionsOfLink(link) }));
  const taken = held.map(({ keys }) => keys);
  const out: LinkProposal[] = [];
  for (const first of sessions) {
    for (const second of sessions) {
      const [a, b] = [groupKey(first), groupKey(second)];
      if (a === b || !ranBeside(factsOf(first), factsOf(second)) || taken.some((keys) => keys.includes(a) && keys.includes(b))) continue;
      const members = [first, second];
      // Every one ran beside every other: two that never met are never put in one group.
      for (const next of sessions) if (!members.includes(next) && members.every((one) => ranBeside(factsOf(one), factsOf(next)))) members.push(next);
      const inOrder = sessions.filter((group) => members.includes(group));
      const keys = inOrder.map(groupKey);
      taken.push(keys);
      const grown = held.find(({ link, keys: were }) => !link.fromFacts && were.length > 1 && were.every((key) => keys.includes(key)));
      const facts = inOrder.map(factsOf);
      const repository = facts[0].repository;
      const apart = Boolean(repository) && facts.every((one) => one.worktree && one.repository === repository) && new Set(facts.map((one) => one.worktree)).size === facts.length;
      const parts = keys.map((key): BuildLinkPart => ({ type: "session", key }));
      const link: BuildLink = grown ? { ...grown.link, parts } : { id: proposalKey({ kind: "parallel", parts }), kind: "parallel", parts, source: "session", intent: "recorded", ...joinFor(keys, build) };
      const added = inOrder.filter((group) => !grown?.keys.includes(groupKey(group)));
      out.push({
        key: proposalKey(link), link, adds: grown?.link.id ?? null, from: "imports", defines: [],
        why: [apart ? PROPOSAL_COPY.worktrees(repository as string) : PROPOSAL_COPY.overlap, grown ? PROPOSAL_COPY.adds(added.map((group) => `Session ${group.number}`).join(", ")) : null].filter(Boolean).join(". "),
        rows: inOrder.map((group) => ({ id: groupKey(group), name: [`Session ${group.number}`, group.tool].filter(Boolean).join(" · "), line: [branchOf(group) ?? factsOf(group).branch, timesLine(factsOf(group))].filter(Boolean).join(" · ") })),
      });
    }
  }
  return out;
}

/** The step whose inputs are the work of two or more of these sessions. When there is none, that is what is said. */
export function joinFor(keys: readonly string[], build: LinkBuild): Pick<BuildLink, "joinedIn"> {
  const ctx = { steps: build.steps, outputs: build.outputs, groups: build.groups, names: build.names ?? branchNamesOf(build.groups ?? []) };
  const step = build.steps.find((one) => (joinOf(one, ctx, [])?.filter((group) => keys.includes(groupKey(group))).length ?? 0) > 1);
  return { joinedIn: step ? { node: step.id } : "not_recorded" };
}

/* ── what one session's import, or the tool that composed the draft, linked ── */

const plainName = (name: string): string => (name.split("/").pop() ?? name).replace(/\.(md|toml|json)$/i, "").replace(/[-_\s]+/g, " ").toLowerCase();
const homeName = (piece: LinkPiece): string => [stepWord(piece.number), piece.made?.name ?? (piece.step ? stepTitle(piece.step) : null)].filter(Boolean).join(" · ");
const sameParts = (a: BuildLink, b: BuildLink): boolean => proposalKey(a) === proposalKey(b);

function whyOf(raw: Raw, link: BuildLink): string {
  const [found, name] = [said(raw.found), said(raw.named)];
  const n = typeof link.counts?.reported === "number" ? link.counts.reported : link.parts.length;
  if (found === "hook") return PROPOSAL_COPY.hook(name || "same", n);
  if (found === "schedule") return PROPOSAL_COPY.schedule(n);
  if (found === "loop" || found === "script") return PROPOSAL_COPY.sent(name, n);
  if (found === "setup") return PROPOSAL_COPY.setup(name, n);
  return found === "plan" ? PROPOSAL_COPY.plan(n) : PROPOSAL_COPY.tool;
}

/** A stored proposal over the build as it stands: a part that is gone is dropped, and one with nothing left says nothing. */
function storedProposal(raw: Raw, { pieces, build }: Pick<ProposalInput, "pieces" | "build">, node: (id: string) => string, session: (key: string) => string): LinkProposal[] {
  const composed = said(raw.found) === "composed";
  const parsed = storedLinksOf({ links: [raw] })[0];
  if (!parsed) return [];
  const parts = parsed.parts.flatMap((part): BuildLinkPart[] => {
    if (part.type === "session") return pieces.session(session(part.key)) ? [{ ...part, key: session(part.key) }] : [];
    if (part.type === "step" || part.type === "agent") return pieces.piece(node(part.node)) ? [{ ...part, node: node(part.node) }] : [];
    return [part];
  });
  const { joinedIn, definition, ruleFrom: _notRead, sourceSession, ...rest } = parsed;
  const link: BuildLink = { ...rest, parts };
  const from = sourceSession ? session(sourceSession) : null;
  if (from && pieces.session(from)) link.sourceSession = from;
  const joined = typeof joinedIn === "object" ? pieces.piece(node(joinedIn.node)) : null;
  if (typeof joinedIn === "string") link.joinedIn = joinedIn;
  else if (joined) link.joinedIn = { node: joined.id };
  if (link.kind === "parallel" && !link.joinedIn) Object.assign(link, joinFor(sessionsOfLink(link), build));

  // A setup the call named, when the build holds one of that name; its own name when it does not.
  const setup = said(raw.found) === "setup" ? said(raw.named) : "";
  if (setup) {
    const held = pieces.setups.find((one) => plainName(stepTitle(one)) === plainName(setup));
    const count = typeof link.counts?.reported === "number" ? link.counts.reported : undefined;
    link.parts = [...parts, held ? { type: "agent", node: held.id, version: String(held.version ?? 1), ...(count ? { count } : null) } : { type: "custom", text: setup }];
  }

  const defines = (Array.isArray(raw.defines) ? raw.defines.map(said).map(node) : definition ? [node(definition.node)] : []).filter((id) => pieces.piece(id));
  const file = definition ? pieces.piece(node(definition.node)) : null;
  if (file) {
    // LP-09: the version the turns used. The lines are read from the newest one the import brought, which may be a later version.
    link.definition = link.kind === "repeats" ? pinned(file.id, link, pieces) : { node: file.id, ...(definition?.version ? { version: definition.version } : null) };
    const read = linesReadOf(file.id, pieces);
    if (!link.rule && read && saysAny(read.rule)) Object.assign(link, { rule: read.rule, ruleFrom: { node: read.node, version: read.version }, source: "file", intent: "set_up" });
  }
  if (!link.rule && said(raw.found) === "hook") {
    const when = hookClause(said(raw.named), pieces.session(link.sourceSession ?? "")?.tool ?? "the harness");
    if (when) link.rule = { when } satisfies LinkRule;
  }
  // One session, or one task, is no group; a loop can go round inside one step.
  const members = link.parts.filter((part) => "node" in part || "key" in part).length;
  if (members === 0 || !saysEnough(link) || (link.kind === "combines" && members < 2)) return [];
  if (link.kind === "each" && !link.parts.some((part) => part.type === "step")) return [];
  const chosen = link.kind === "each" ? [] : link.parts;
  const rows = chosen.flatMap((part): ProposalRow[] => {
    if (part.type === "session") {
      const group = pieces.session(part.key) as SessionGroup;
      return [{ id: part.key, name: [`Session ${group.number}`, group.tool].filter(Boolean).join(" · "), line: [branchOf(group), group.extras?.imported ? timesLine(group.extras.imported) : null].filter(Boolean).join(" · ") || (group.title ?? "") }];
    }
    const piece = part.type === "step" ? pieces.piece(part.node) : null;
    return piece ? [{ id: piece.id, name: stepWord(piece.number), line: homeName(piece).split(" · ").slice(1).join(" · ") }] : [];
  });
  return [{ key: proposalKey(link), link, adds: null, from: composed ? "composed" : "imports", why: whyOf(raw, link), rows: rows.length > 1 ? rows : [], defines }];
}

/** The pieces of a composed draft by the keys its document gave them. */
function composedIds(tree: readonly NodeTree[]): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (nodes: readonly NodeTree[]) => {
    for (const one of nodes) {
      const composed = isRecord(one.source_ref) && isRecord(one.source_ref.composed) ? one.source_ref.composed : {};
      if (said(composed.key)) out.set(said(composed.key), one.id);
      walk(one.children ?? []);
    }
  };
  walk(tree);
  return out;
}

/** Everything the build's imports point to that nobody has answered, in the build's order. */
export function linkProposalsOf({ making, build, pieces, tree = [] }: ProposalInput): LinkProposal[] {
  // The entries as they are stored: a composed session with no date is not in the list `sessionsMetaOf` reads.
  const entries = Object.entries(isRecord(making) && isRecord(making.sessions_meta) ? making.sessions_meta : {}).filter((entry): entry is [string, Raw] => isRecord(entry[1]));
  const answered = answeredOf(making);
  const links = buildLinksOf(making);
  const sessionKeys = new Map(entries.flatMap(([key, entry]) => (said(entry.composed_key) ? [[said(entry.composed_key), key]] : [])));
  let ids: Map<string, string> | null = null;
  const node = (id: string): string => (pieces.piece(id) ? id : ((ids ??= composedIds(tree)).get(id) ?? id));
  const stored = entries.flatMap(([, entry]) => (Array.isArray(entry.proposed_links) ? entry.proposed_links : []).filter(isRecord).flatMap((raw) => storedProposal(raw, { pieces, build }, node, (key) => sessionKeys.get(key) ?? key)));
  const covers = (link: BuildLink, held: BuildLink): boolean => held.kind === link.kind && (sameParts(link, held) || (link.kind === "each" ? memberOf(held.parts[0] ?? { type: "code" }) === memberOf(link.parts[0]) : link.kind !== "custom" && link.parts.every((part) => held.parts.some((other) => memberOf(other) === memberOf(part)))));
  const place = new Map<string, number>();
  build.steps.forEach((step: Step, at) => place.set(step.id, at));
  const at = ({ link }: LinkProposal): number => {
    const part = link.parts.find((one) => "node" in one || "key" in one);
    if (part?.type === "session") return place.get(build.steps.find((step) => pieces.session(part.key)?.stepNumbers.includes(step.number))?.id ?? "") ?? 0;
    return part && "node" in part ? (place.get(pieces.piece(part.node)?.home?.id ?? "") ?? 0) : 0;
  };
  const all = [...besideProposals(making, { build, pieces }), ...stored].filter((one, index, list) => list.findIndex((other) => other.key === one.key) === index);
  return all.filter((one) => !isAnswered(one.key, answered) && (one.adds !== null || !links.some((held) => covers(one.link, held)))).sort((a, b) => at(a) - at(b));
}

/* ── the answers ── */

/** `making` with this proposal answered, whichever way. Nothing else changes. */
export function withAnswered(making: Raw, key: string): Raw {
  const answered = answeredOf(making);
  return answered.includes(key) ? making : { ...making, links_answered: [...answered, key] };
}

/** The proposal's link with only the members left ticked. A step that brought the work together stays where it is. */
export function withMembers(link: BuildLink, chosen: ReadonlySet<string>, rows: readonly ProposalRow[]): BuildLink {
  if (rows.length === 0) return link;
  const parts = link.parts.filter((part) => !rows.some((row) => row.id === memberOf(part)) || chosen.has(memberOf(part)));
  const included = link.kind === "repeats" && link.counts?.included !== undefined ? { counts: { ...link.counts, included: parts.length } } : null;
  return { ...link, ...included, parts };
}
/** LP-09: a proposal as it is confirmed: a loop names the version its turns used, and says which version its lines are from while they are. */
export function confirmedLink(link: BuildLink, was: BuildLink, pieces: LinkPieces): BuildLink {
  if (link.kind !== "repeats") return link;
  const file = link.definition && newestOf(link.definition.node, pieces);
  return { ...withRuleFrom(link, was, pieces), ...(file ? { definition: pinned(file.id, link, pieces) } : null) };
}
/** How many members a group of this kind needs. */
export const leastMembers = (kind: string): number => (kind === "repeats" ? 1 : 2);
