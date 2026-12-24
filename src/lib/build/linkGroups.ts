/* LP-05: the build's links as the groups a page draws. PURE. A group is worked out from a link and the pieces it names; nothing about it is
   stored, and it holds no step or session of its own (reference README Decision 1).

   Four links make one: sessions that ran beside each other, a loop and its turns, the agents a step started, and the tasks a planner
   delegated. `linkGroupsOf` says what each holds and where it stands: above its first session, above its first turn, or inside its step.
   A group whose pieces are gone stands nowhere, and still has its window, which says what was removed. */

import { countSaid } from "./agentCounts";
import { linkName, linkSourceLine, sessionsOfLink, type BuildLink, type BuildLinkPart, type LinkReading, type LinkRule, RULE_LINES } from "./buildLinks";
import { linesFromOf, shortName, versionsUsed, type LinesFrom } from "./definitionVersions";
import { groupKey, plainPreview, stepTitle, type SessionGroup, type Step } from "./graph";
import { joinOf } from "./joins";
import { linkPiecesOf, stepWord, type LinkPiece, type LinkPieces } from "./linkPieces";
import { partLabel } from "./linkSentences";
import type { BuiltPiece } from "./placement";
import { limitLabel } from "./runLimit";
import { branchNamesOf, branchOf } from "./sessionBranches";
import type { CopyCredit } from "./credit";
import type { EdgeContext } from "./stepEdges";
import { subagentFactsIn } from "./stepModels";
import type { NodeTree } from "./types";

export const LINK_GROUP_COPY = {
  openGroup: "Open group",
  /** LP-12: over the title of a piece a group holds: "Step 8 › Cart review". */
  partOf: "Part of",
  backTo: (name: string) => `Back to ${name}`,
  turnHead: (n: number) => `Turn ${n}`,
  openLoop: "Open loop",
  branches: "branches from the session facts",
  linked: "Linked",
  inPart: (part: string) => `in ${part}`,
  cameTogether: "Their changes were brought together in",
  replies: "Their replies were combined in",
  separate: "Their work stayed separate",
  setUpBy: "Set up by the builder",
  setUpIn: (file: string, version?: string) => [`Set up in ${file}`, version ? `version ${version}` : null].filter(Boolean).join(" · "),
  lines: { when: "When", then: "Then", continue: "Continue", stop: "Stop" } satisfies Record<keyof LinkRule, string>,
  usedVersion: (version: number, file: string) => `Used version ${version} of ${file}`,
  olderTurns: (versions: readonly number[]) => `Older turns used ${versions.length > 1 ? "versions" : "version"} ${list(versions.map(String))}`,
  linesFrom: (file: string, version: string) => `From ${file}, version ${version}`,
  newerVersion: (file: string, newest: string, version: string) => `${file} has a version ${newest}. These lines are from version ${version}.`,
  turns: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "turn" : "turns"} recorded`,
  turnsNotRecorded: "How many turns: Not recorded",
  included: (n: number) => `${n.toLocaleString("en-GB")} included`,
  shown: (n: number) => `${n.toLocaleString("en-GB")} shown`,
  folded: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "turn" : "turns"} folded here`,
  show: "Show",
  hide: "Hide",
  hideTurns: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "turn" : "turns"} between the first and the last`,
  turn: (n: number) => `turn ${n}`,
  chosen: "Chosen during the work",
  tasksChosen: "Tasks chosen during the work",
  tasks: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "task" : "tasks"}`,
  conversations: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "conversation" : "conversations"} included`,
  notSupplied: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "conversation was" : "conversations were"} not supplied`,
  agentsNotRecorded: "How many agents: Not recorded",
  agentsChosen: "How many agents: Chosen during the work",
  showTasks: (n: number) => (n === 1 ? "Show the task" : `Show the ${n.toLocaleString("en-GB")} tasks`),
  hideTasks: (n: number) => (n === 1 ? "Hide the task" : `Hide the ${n.toLocaleString("en-GB")} tasks`),
  showConversations: (n: number) => (n === 1 ? "Show the conversation" : `Show the ${n.toLocaleString("en-GB")} conversations`),
  hideConversations: (n: number) => (n === 1 ? "Hide the conversation" : `Hide the ${n.toLocaleString("en-GB")} conversations`),
  delegated: (n: number) => `${n.toLocaleString("en-GB")} delegated ${n === 1 ? "task" : "tasks"}`,
  eyebrow: { beside: "Group", loop: "Loop", started: "Agents started", delegated: "Delegated tasks" },
  combines: (what: string) => `Combines ${what}`,
  agentsOf: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "agent" : "agents"}`,
  returned: (n: number) => `what ${n.toLocaleString("en-GB")} ${n === 1 ? "agent" : "agents"} returned`,
} as const;

/** Where a group's work came together. `inside`: in the step that holds the group, whose own tile says it. */
export type Joined = { id: string; number: string; title: string; inside: boolean; top: boolean } | "separate" | "not_recorded" | null;

interface GroupBase {
  link: BuildLink;
  id: string;
  /** Its heading: the fact it states. */
  name: string;
  /** Where it was read, on one line. */
  source: string;
  joined: Joined;
}

export interface MemberRow {
  key: string;
  session: SessionGroup;
  title: string;
  /** "Session 4 · Codex · feat/wire-commands". */
  line: string;
  steps: number;
  /** It stands under the group: next to the others, in the group's part. The rest are linked. */
  near: boolean;
}

export interface BesideGroup extends GroupBase {
  kind: "beside";
  members: MemberRow[];
}

/** A turn: a step of the build, or a whole session where the sessions repeat. */
export interface Turn {
  id: string;
  n: number;
  step: Step | null;
  session: SessionGroup | null;
}

export interface LoopGroup extends GroupBase {
  kind: "loop";
  /** When, Then, Continue, Stop, each said by the builder or its file. A line nobody gave is left out. */
  lines: { key: keyof LinkRule; label: string; words: string }[];
  /** The turns the build holds, in order. */
  turns: Turn[];
  reported: number | "not_recorded" | null;
  /** LP-09: "Older turns used version 1", where the turns did not all use the version the loop is set up in. */
  older: string | null;
  /** Which version of a file its lines are from, and whether there is a newer one. */
  from: LinesFrom | null;
}

export interface SetupCard {
  id: string;
  name: string;
  /** What it is for, in its own first words. */
  about: string;
  count: number | null;
  /** The setup is not in the build any more. */
  removed?: true;
}

export interface StartedGroup extends GroupBase {
  kind: "started";
  /** The step that started them; null when it was removed. */
  step: Step | null;
  setups: SetupCard[];
  /** The conversations supplied: the subagents of the step. */
  conversations: Step[];
  tasks: string[];
  /** "Tasks chosen during the work · 6 conversations included". */
  about: string;
  /** "14 issue readers · 6 repro writers". */
  shares: string;
  /** "How many ran at once: Not recorded · 14 conversations were not supplied". */
  coverage: string;
  reported: number | null;
}

export interface DelegatedGroup extends GroupBase {
  kind: "delegated";
  step: Step;
  tasks: Step[];
}

export type LinkGroup = BesideGroup | LoopGroup | StartedGroup | DelegatedGroup;

/** The build the links are about, whole: a piece quoted elsewhere still names what is not drawn beside it. */
export interface LinkBuild extends Pick<EdgeContext, "steps" | "outputs" | "groups">, Partial<Pick<EdgeContext, "names">> {
  built?: readonly BuiltPiece[];
  /** The part each session is in ("Part 2"), by its key. Absent with one part. */
  partOf?: ReadonlyMap<string, string>;
  /** LP-10: the build's tiles and whose it is, for what Copy gives: an agent's own file, and the credit. */
  tree?: readonly NodeTree[];
  credit?: CopyCredit | null;
}

export interface LinkGroups {
  all: LinkGroup[];
  byId: ReadonlyMap<string, LinkGroup>;
  /** The groups drawn above a session, by its key: the first of its members, or a loop's first turn where whole sessions repeat. */
  aboveSession: ReadonlyMap<string, (BesideGroup | LoopGroup)[]>;
  /** The loops drawn above a step: its first turn. */
  aboveStep: ReadonlyMap<string, LoopGroup[]>;
  /** The groups drawn inside a step. */
  inStep: ReadonlyMap<string, (StartedGroup | DelegatedGroup)[]>;
  /** The turn a step is. */
  turnOf: ReadonlyMap<string, { n: number; group: LoopGroup }>;
  /** LP-09: the version of its loop's file a turn used, said by its step or session. */
  usedVersion: ReadonlyMap<string, readonly string[]>;
  /** What a piece combines, for its foot: "Combines 1.2, 1.3 and 1.4". */
  combines: ReadonlyMap<string, string>;
  pieces: LinkPieces;
}

const upper = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);
const list = (words: readonly string[]): string => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : (words[0] ?? ""));
const line = (words: readonly (string | null | undefined | false)[]): string => words.filter(Boolean).join(" · ");

/** A loop's four lines as a page reads them. What is stored is a clause, "the review asks for changes"; a limit says the end when no line does. */
export function loopLines(link: BuildLink): LoopGroup["lines"] {
  const rule = link.rule ?? {};
  const when = (clause: string): string => (/^(when|while|until|if|as long as|after|every|each time)\b/i.test(clause) ? upper(clause) : `When ${clause}`);
  const words: LinkRule = {
    when: rule.when && upper(rule.when),
    then: rule.then && upper(rule.then),
    continue: rule.continue && when(rule.continue),
    stop: rule.stop ? upper(rule.stop) : line([link.until && when(link.until), link.limit && limitLabel(link.limit)]) || undefined,
  };
  return RULE_LINES.flatMap((key) => (words[key] ? [{ key, label: LINK_GROUP_COPY.lines[key], words: words[key] as string }] : []));
}

/** "14 issue readers": a setup's name in the plural when it is plain words, else the name as it is: "14 from code-review.md". */
const shareOf = (count: number, name: string): string => {
  const plain = /^[A-Za-z]?[a-z]+( [a-z]+)*$/.test(name) && !/s$/.test(name);
  return `${count.toLocaleString("en-GB")} ${plain ? `${name.charAt(0).toLowerCase()}${name.slice(1)}${count === 1 ? "" : "s"}` : `from ${name}`}`;
};

export function linkGroupsOf(links: readonly BuildLink[], build: LinkBuild, reading: Omit<LinkReading, "numberOf"> = {}): LinkGroups {
  const pieces = linkPiecesOf(build);
  const ctx: EdgeContext = { steps: build.steps, outputs: build.outputs, groups: build.groups, names: build.names ?? branchNamesOf(build.groups ?? []) };
  const numberOf = (key: string) => pieces.session(key)?.number;
  const order = new Map(build.steps.map((step, at) => [step.id, at]));
  const sourceOf = (link: BuildLink): string => {
    const file = link.definition && pieces.piece(link.definition.node);
    if (link.intent === "set_up" && link.source === "file" && file) return LINK_GROUP_COPY.setUpIn(file.made?.name ?? file.step?.filename ?? (file.step ? stepTitle(file.step) : stepWord(file.number)), link.definition?.version);
    if (link.intent === "set_up" && link.source === "you_said") return LINK_GROUP_COPY.setUpBy;
    return linkSourceLine(link, { ...reading, numberOf });
  };
  const joinedIn = (link: BuildLink, home: Step | null): Joined => {
    if (link.joinedIn === "not_applicable") return "separate";
    const at = (piece: LinkPiece): Joined => {
      const top = piece.home === piece.step && !piece.made;
      return { id: piece.id, number: piece.number, title: piece.made?.name ?? (piece.step ? stepTitle(piece.step) : piece.number), inside: home !== null && piece.home?.id === home.id, top };
    };
    const named = typeof link.joinedIn === "object" ? pieces.piece(link.joinedIn.node) : null;
    if (named) return at(named);
    if (link.kind !== "parallel") return link.joinedIn === "not_recorded" ? "not_recorded" : null;
    // Nobody named a step, but one whose inputs are two or more of the sessions' work brought it together.
    const members = new Set(sessionsOfLink(link));
    const join = build.steps.find((step) => (joinOf(step, ctx, [])?.filter((group) => members.has(groupKey(group))).length ?? 0) > 1);
    const found = join && pieces.piece(join.id);
    return found ? at(found) : "not_recorded";
  };
  const base = (link: BuildLink, home: Step | null, name = linkName(link) ?? ""): GroupBase => ({ link, id: link.id, name, source: sourceOf(link), joined: joinedIn(link, home) });
  const stepsIn = (link: BuildLink): LinkPiece[] => link.parts.flatMap((part) => (part.type === "step" ? (pieces.piece(part.node) ?? []) : []));

  const sessions = build.groups ?? [];
  /** A link's sessions as the build holds them, in its order. */
  const inOrder = (link: BuildLink): SessionGroup[] => sessionsOfLink(link).flatMap((key) => pieces.session(key) ?? []).sort((a, b) => sessions.indexOf(a) - sessions.indexOf(b));

  const beside = (link: BuildLink): BesideGroup => {
    const members = inOrder(link);
    const part = (group?: SessionGroup) => group && build.partOf?.get(groupKey(group));
    // The members that follow the first without a break, in its part, stand under the group.
    const near = new Set(members.slice(0, 1));
    const inPart = sessions.filter((group) => part(group) === part(members[0]));
    for (let next = inPart.indexOf(members[0]) + 1; members.includes(inPart[next]); next += 1) near.add(inPart[next]);
    const branched = members.some((group) => branchOf(group));
    const own = base(link, null);
    return {
      ...own,
      kind: "beside",
      source: line([own.source, branched && LINK_GROUP_COPY.branches]),
      members: members.map((group) => ({
        key: groupKey(group),
        session: group,
        title: group.title ?? group.tool ?? `Session ${group.number}`,
        line: line([`Session ${group.number}`, group.title ? group.tool : null, branchOf(group), !near.has(group) && part(group) && part(group) !== part(members[0]) ? LINK_GROUP_COPY.inPart(part(group) as string) : null]),
        steps: group.stepNumbers.length,
        near: near.has(group),
      })),
    };
  };

  const loop = (link: BuildLink): LoopGroup => {
    // A turn is a step of its own, in the order the page draws them; a piece inside a step is the step's.
    const homes = [...new Set(stepsIn(link).flatMap((piece) => piece.home ?? []))].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    const held: Omit<Turn, "n">[] = homes.length > 0 ? homes.map((step) => ({ id: step.id, step, session: null })) : inOrder(link).map((session) => ({ id: groupKey(session), step: null, session }));
    const reported = link.counts?.reported;
    return { ...base(link, null), kind: "loop", lines: loopLines(link), turns: held.map((turn, at) => ({ ...turn, n: at + 1 })), reported: typeof reported === "number" ? Math.max(reported, held.length) : reported === "not_recorded" ? reported : null, older: olderTurns(link), from: linesFromOf(link, pieces) };
  };

  /** LP-09: "Used version 1 of settings.json", by the turn's step or session. */
  const usedVersion = new Map<string, string[]>();
  const olderTurns = (link: BuildLink): string | null => {
    const used = versionsUsed(link, pieces);
    const file = link.definition && pieces.piece(link.definition.node);
    if (file) for (const [turn, version] of used) usedVersion.set(turn, [...(usedVersion.get(turn) ?? []), LINK_GROUP_COPY.usedVersion(version, shortName(file))]);
    const versions = [...new Set([...used.values(), ...(used.size > 0 ? [Number(link.definition?.version)] : [])])].filter(Boolean).sort((a, b) => a - b);
    return versions.length > 1 ? LINK_GROUP_COPY.olderTurns(versions.slice(0, -1)) : null;
  };

  const claimed = new Set<string>();
  const delegated = (link: BuildLink): DelegatedGroup | null => {
    const tasks = stepsIn(link).flatMap((piece) => (piece.step?.subagent ? [piece] : []));
    const home = tasks[0]?.home;
    if (!home || tasks.some((piece) => piece.home?.id !== home.id)) return null;
    const steps = tasks.flatMap((piece) => piece.step ?? []).filter((step) => !claimed.has(step.id));
    if (steps.length === 0) return null;
    steps.forEach((step) => claimed.add(step.id));
    return { ...base(link, home, LINK_GROUP_COPY.delegated(steps.length)), kind: "delegated", step: home, tasks: steps };
  };

  const started = (link: BuildLink): StartedGroup => {
    const home = stepsIn(link)[0]?.home ?? null;
    // The conversations that came with it: every subagent of the step no other group holds.
    const conversations = (home?.sentWith ?? []).filter((step) => step.subagent && !claimed.has(step.id));
    conversations.forEach((step) => claimed.add(step.id));
    const setups = link.parts.flatMap((part): SetupCard[] => {
      if (part.type !== "agent") return [];
      const found = pieces.piece(part.node);
      return [{ id: part.node, name: partLabel(part, pieces.nameOf).label.replace(/ (v\S+)$/, " · $1"), about: found?.step ? plainPreview(found.step.text) : "", count: part.count ?? null, ...(found ? null : { removed: true as const }) }];
    });
    const shares = link.parts.flatMap((part) => {
      const step = part.type === "agent" && part.count ? pieces.piece(part.node)?.step : undefined;
      return step && part.type === "agent" ? [shareOf(part.count as number, stepTitle(step))] : [];
    });
    const { reported, included, atOnce } = link.counts ?? {};
    const have = included ?? conversations.length;
    const tasks = Array.isArray(link.tasks) ? link.tasks : [];
    const own = base(link, home);
    return {
      ...own,
      kind: "started",
      step: home,
      setups,
      conversations,
      tasks,
      about: line([link.tasks === "chosen_during" ? LINK_GROUP_COPY.tasksChosen : tasks.length > 0 ? LINK_GROUP_COPY.tasks(tasks.length) : null, have > 0 ? LINK_GROUP_COPY.conversations(have) : null, reported === "not_recorded" ? LINK_GROUP_COPY.agentsNotRecorded : reported === "chosen_during" ? LINK_GROUP_COPY.agentsChosen : null]),
      shares: line(shares),
      coverage: line([own.source, countSaid("ran", atOnce), typeof reported === "number" && reported > have ? LINK_GROUP_COPY.notSupplied(reported - have) : null]),
      reported: typeof reported === "number" ? reported : null,
    };
  };

  // A planner's tasks are named one by one, so they are taken before a fan-out takes the rest of the step's subagents.
  const made = new Map<string, LinkGroup>();
  const take = (kind: string, read: (link: BuildLink) => LinkGroup | null) => links.filter((link) => link.kind === kind).forEach((link) => { const group = read(link); if (group) made.set(link.id, group); });
  take("combines", delegated);
  take("each", started);
  take("parallel", beside);
  take("repeats", loop);
  const all = links.flatMap((link) => made.get(link.id) ?? []);

  const put = <T,>(map: Map<string, T[]>, key: string, value: T) => map.set(key, [...(map.get(key) ?? []), value]);
  const aboveSession = new Map<string, (BesideGroup | LoopGroup)[]>();
  const aboveStep = new Map<string, LoopGroup[]>();
  const inStep = new Map<string, (StartedGroup | DelegatedGroup)[]>();
  const turnOf = new Map<string, { n: number; group: LoopGroup }>();
  const combines = new Map<string, string>();
  for (const group of all) {
    if (group.kind === "beside") {
      if (group.members.length > 1) put(aboveSession, group.members[0].key, group);
    } else if (group.kind === "loop") {
      if (group.turns.length > 0) put(group.turns[0].step ? aboveStep : aboveSession, group.turns[0].id, group);
      for (const turn of group.turns) if (turn.step && !turnOf.has(turn.id)) turnOf.set(turn.id, { n: turn.n, group });
    } else {
      if (group.step) put(inStep, group.step.id, group);
      const what = group.kind === "delegated" ? list(group.tasks.map((task) => task.number)) : group.reported ? LINK_GROUP_COPY.returned(group.reported) : null;
      if (what && group.joined && typeof group.joined === "object") combines.set(group.joined.id, LINK_GROUP_COPY.combines(what));
    }
  }
  return { all, byId: new Map(all.map((group) => [group.id, group])), aboveSession, aboveStep, inStep, turnOf, usedVersion, combines, pieces };
}

/** "4 turns recorded · 2 shown": how many there were, how many are here when that is fewer, and how many are drawn. */
export function turnsLine(group: LoopGroup, shown: number): string {
  const { reported, turns } = group;
  const many = reported === "not_recorded" ? LINK_GROUP_COPY.turnsNotRecorded : LINK_GROUP_COPY.turns(reported ?? turns.length);
  return line([many, reported === "not_recorded" || (reported ?? 0) > turns.length ? LINK_GROUP_COPY.included(turns.length) : null, shown < turns.length ? LINK_GROUP_COPY.shown(shown) : null]);
}

/** A loop shows its first turn and its last; the ones between are folded. Whole sessions fold by themselves. */
export const foldedTurns = (group: LoopGroup): Turn[] => group.turns.slice(1, -1).filter((turn) => turn.step);

/** The loop that folds a step, or a piece inside it, away; null for one that stands in the open. */
export function foldedIn(groups: LinkGroups | null, id: string): LoopGroup | null {
  if (!groups) return null;
  const home = groups.pieces.piece(id)?.home?.id ?? id;
  const turn = groups.turnOf.get(home);
  return turn && foldedTurns(turn.group).some((one) => one.id === home) ? turn.group : null;
}

/** The toggle of a fan-out's tasks: the tasks when they are known or counted, else the conversations. Null when there is nothing to show. */
export function tasksToggle(group: StartedGroup): { show: string; hide: string } | null {
  if (group.tasks.length === 0 && group.conversations.length === 0) return null;
  const tasks = group.tasks.length || group.reported;
  const n = tasks || group.conversations.length;
  return tasks ? { show: LINK_GROUP_COPY.showTasks(n), hide: LINK_GROUP_COPY.hideTasks(n) } : { show: LINK_GROUP_COPY.showConversations(n), hide: LINK_GROUP_COPY.hideConversations(n) };
}

/** The other sentences about the pieces of a group: links that make no group of their own, over any of the same parts. */
export function sentencesAbout(group: LinkGroup, links: readonly BuildLink[], groups: Pick<LinkGroups, "byId">): BuildLink[] {
  const idOf = (part: BuildLinkPart): string | null => ("node" in part ? part.node : "key" in part ? part.key : null);
  const own = new Set([...group.link.parts.map(idOf), ...(group.kind === "delegated" ? [group.step.id] : [])].filter(Boolean));
  return [group.link, ...links.filter((link) => link.id !== group.id && !groups.byId.has(link.id) && link.parts.some((part) => own.has(idOf(part) ?? "")))];
}

/** The tokens the conversations recorded, with how many that is ("84,000 across 3 subagents"), and the models they ran on. */
export const conversationFacts = (steps: readonly Step[]): { models: string[]; tokens: string | null } | null => subagentFactsIn({ model: null, kind: "prompt", children: steps });

/* ── the address of a group in a window's `open` (`link:<id>`). No post or comment points at one, so it is not one of `RefTarget`'s kinds. ── */

const LINK_TO = "link:";
export const linkTo = (id: string): string => `${LINK_TO}${id}`;
/** LP-10: the same group's Copy window. A page that opens one opens the other: it hands `to` to the same window. */
const COPY_TO = "copy/";
export const copyTo = (id: string): string => linkTo(`${COPY_TO}${id}`);
/** LP-12: the same group's tasks, when they are too many for its window. */
const TASKS_TO = "tasks/";
export const tasksTo = (id: string): string => linkTo(`${TASKS_TO}${id}`);
/** The group a `to` names, and which of its windows. */
export function parseLinkTo(to: string | null | undefined): { id: string; copy: boolean; tasks?: true } | null {
  if (!to?.startsWith(LINK_TO)) return null;
  const at = to.slice(LINK_TO.length);
  const copy = at.startsWith(COPY_TO);
  const tasks = at.startsWith(TASKS_TO);
  const id = copy ? at.slice(COPY_TO.length) : tasks ? at.slice(TASKS_TO.length) : at;
  return id ? { id, copy, ...(tasks ? { tasks } : null) } : null;
}

/** The group a piece is one of: a turn, a conversation or a delegated task first, then a session that ran beside others. */
export function groupHolding(id: string | null | undefined, groups: { all: readonly LinkGroup[] } | null): LinkGroup | null {
  if (!id || !groups) return null;
  const holds = (group: LinkGroup): boolean => {
    if (group.kind === "loop") return group.turns.some((turn) => (turn.session ? groupKey(turn.session) : turn.id) === id);
    if (group.kind === "beside") return group.members.some((member) => member.key === id);
    return (group.kind === "started" ? group.conversations : group.tasks).some((step) => step.id === id);
  };
  const held = groups.all.filter(holds);
  return held.find((group) => group.kind !== "beside") ?? held[0] ?? null;
}

/** "Group · Part 2", "Loop · Session 6", "3 · Agents started": the line over a group's name in its window. */
export function groupEyebrow(group: LinkGroup, build: Pick<LinkBuild, "partOf">, pieces: LinkPieces): string {
  const { eyebrow } = LINK_GROUP_COPY;
  if (group.kind === "beside") return line([eyebrow.beside, group.members[0] && build.partOf?.get(group.members[0].key)]);
  if (group.kind === "loop") {
    const session = group.turns[0] && (group.turns[0].session ? null : pieces.sessionOf(group.turns[0].id));
    return line([eyebrow.loop, session ? `Session ${session.number}` : null]);
  }
  return line([group.step?.number, eyebrow[group.kind]]);
}

