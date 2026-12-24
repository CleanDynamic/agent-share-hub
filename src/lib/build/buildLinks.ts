/* LP-02, LP-04: how pieces relate across the build (`builds.making.links`). PURE: the one reader. `buildLinkWrites.ts` is the one writer.

   A link holds references only: its parts keep their own home, address and comments. The stored list is read defensively: a link whose
   id or kind is not known is skipped, and a part that names nothing is left out. A part that points at a removed step or session stays,
   and its group's window says so. Sessions that ran at the same time (`parallelWith`, in their own facts) read as `parallel` links
   too, unless a stored one already names them.

   A File, Code, Workflow or Prompt that holds the design of a link says so in `payload.defines: [link id]`, read by `definesOfPayload`. */

import { countSaid } from "./agentCounts";
import { limitLabel, runLimitOf, type RunLimit } from "./runLimit";

export type BuildLinkPart =
  | { type: "step"; node: string }
  | { type: "session"; key: string }
  /** A setup, in the version it ran, and how many started from it. */
  | { type: "agent"; node: string; version?: string; count?: number }
  | { type: "person" | "code" }
  | { type: "custom"; text: string };
export type LinkSource = "file" | "session" | "you_said" | "built_in";

/** Each number says what it counts, and none is worked out from another. */
export interface LinkCounts {
  reported?: number | "not_recorded" | "chosen_during";
  included?: number;
  atOnce?: number | "not_recorded";
}

/** A loop's four lines, each a clause: "the review asks for changes". */
export const RULE_LINES = ["when", "then", "continue", "stop"] as const;
export type LinkRule = Partial<Record<(typeof RULE_LINES)[number], string>>;

export interface BuildLink {
  id: string;
  /** "repeats", "parallel", "each", "waits", "combines" or one of AG-08's. */
  kind: string;
  parts: BuildLinkPart[];
  /** `repeats` only: what does, "reviews". Its heading is worked out from it (`linkName`), never stored and never guessed from a file. */
  what?: string;
  until?: string;
  limit?: RunLimit;
  rule?: LinkRule;
  /** The piece that holds the design, in the version the recorded turns used (`definitionVersions.ts`). */
  definition?: { node: string; version?: string };
  /** LP-09: the file the four lines were read from, and its version. Absent when the builder typed them, and on a loop made before it. */
  ruleFrom?: { node: string; version: string };
  counts?: LinkCounts;
  /** `each`: the tasks, one a line, or that they were chosen as it went. */
  tasks?: "chosen_during" | string[];
  /** The step where the work came together, or what was said instead. */
  joinedIn?: { node: string } | "not_recorded" | "not_applicable";
  source?: LinkSource;
  /** The session it was read from. */
  sourceSession?: string;
  /** "Set up to", or what happened: never the same sentence. */
  intent?: "set_up" | "recorded";
  /** Read from the sessions' own facts, and not stored as a link. */
  fromFacts?: true;
}

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const said = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const whole = (value: unknown, from = 1): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= from;
/** A version is a name or a number, and reads as it is written. */
const versionOf = (value: unknown): string => (whole(value) ? String(value) : said(value));
const SOURCES: readonly unknown[] = ["file", "session", "you_said", "built_in"] satisfies LinkSource[];

function partOf(raw: unknown): BuildLinkPart[] {
  if (!isRecord(raw)) return [];
  const node = said(raw.node);
  const key = said(raw.key);
  const text = said(raw.text);
  const version = versionOf(raw.version);
  if (raw.type === "step") return node ? [{ type: "step", node }] : [];
  if (raw.type === "agent") return node ? [{ type: "agent", node, ...(version ? { version } : null), ...(whole(raw.count) ? { count: raw.count } : null) }] : [];
  if (raw.type === "session") return key ? [{ type: "session", key }] : [];
  if (raw.type === "custom") return text ? [{ type: "custom", text }] : [];
  return raw.type === "person" || raw.type === "code" ? [{ type: raw.type }] : [];
}

function countsOf(raw: unknown): LinkCounts {
  if (!isRecord(raw)) return {};
  return {
    ...(whole(raw.reported) || raw.reported === "not_recorded" || raw.reported === "chosen_during" ? { reported: raw.reported } : null),
    ...(whole(raw.included, 0) ? { included: raw.included } : null),
    ...(whole(raw.at_once) || raw.at_once === "not_recorded" ? { atOnce: raw.at_once } : null),
  };
}

function linkOf(raw: unknown): BuildLink[] {
  if (!isRecord(raw)) return [];
  const [id, kind] = [said(raw.id), said(raw.kind)];
  if (!id || !kind) return [];
  const words = (keys: readonly string[], from: Raw): Record<string, string> => Object.fromEntries(keys.flatMap((key) => (said(from[key]) ? [[key, said(from[key])]] : [])));
  const rule = isRecord(raw.rule) ? words(RULE_LINES, raw.rule) : {};
  const limit = runLimitOf(raw.limit);
  const definition = isRecord(raw.definition) ? { node: said(raw.definition.node), version: versionOf(raw.definition.version) } : null;
  const from = isRecord(raw.rule_from) ? { node: said(raw.rule_from.node), version: versionOf(raw.rule_from.version) } : null;
  const counts = countsOf(raw.counts);
  const tasks = raw.tasks === "chosen_during" ? raw.tasks : Array.isArray(raw.tasks) ? raw.tasks.map(said).filter(Boolean) : [];
  const joined = said(raw.joined_in);
  const session = said(raw.source_session);
  return [{
    id, kind, parts: Array.isArray(raw.parts) ? raw.parts.flatMap(partOf) : [],
    ...words(kind === "repeats" ? ["what", "until"] : ["until"], raw),
    ...(limit ? { limit } : null),
    ...(Object.keys(rule).length > 0 ? { rule } : null),
    ...(definition?.node ? { definition: { node: definition.node, ...(definition.version ? { version: definition.version } : null) } } : null),
    ...(from?.node && from.version ? { ruleFrom: from } : null),
    ...(Object.keys(counts).length > 0 ? { counts } : null),
    ...(tasks.length > 0 ? { tasks } : null),
    ...(joined ? { joinedIn: joined === "not_recorded" || joined === "not_applicable" ? joined : { node: joined } } : null),
    ...(SOURCES.includes(raw.source) ? { source: raw.source as LinkSource } : null),
    ...(session ? { sourceSession: session } : null),
    ...(raw.intent === "set_up" || raw.intent === "recorded" ? { intent: raw.intent } : null),
  }];
}

/** The links as they are stored, without the ones the sessions' facts say. */
export function storedLinksOf(making: unknown): BuildLink[] {
  const links = isRecord(making) && Array.isArray(making.links) ? making.links.flatMap(linkOf) : [];
  return links.filter((link, at) => links.findIndex((other) => other.id === link.id) === at);
}

/** The keys of a link's sessions, in its order. */
export const sessionsOfLink = (link: Pick<BuildLink, "parts">): string[] => link.parts.flatMap((part) => (part.type === "session" ? [part.key] : []));

/** Who ran beside whom, from the sessions' own facts: said by either one, it holds for both. A session with no entry is not there to name. */
export function besidePairs(making: unknown): Map<string, Set<string>> {
  const meta = isRecord(making) && isRecord(making.sessions_meta) ? making.sessions_meta : {};
  const pairs = new Map<string, Set<string>>(Object.keys(meta).map((key) => [key, new Set<string>()]));
  for (const [key, entry] of Object.entries(meta)) {
    for (const other of isRecord(entry) && Array.isArray(entry.parallelWith) ? entry.parallelWith : []) {
      if (typeof other !== "string" || other === key || !pairs.has(other)) continue;
      pairs.get(key)?.add(other);
      pairs.get(other)?.add(key);
    }
  }
  return pairs;
}

/** The sessions that all ran beside each other, for every pair no stored link names. Two that never named each other are never put in one group. */
function linksFromFacts(making: unknown, stored: readonly BuildLink[]): BuildLink[] {
  const pairs = besidePairs(making);
  const order = isRecord(making) && Array.isArray(making.session_order) ? making.session_order : [];
  const placeOf = (key: string): number => (order.includes(key) ? order.indexOf(key) : order.length);
  const keys = [...pairs.keys()].sort((a, b) => placeOf(a) - placeOf(b));
  const groups = stored.filter((link) => link.kind === "parallel").map(sessionsOfLink);
  const named = (a: string, b: string): boolean => groups.some((group) => group.includes(a) && group.includes(b));
  const found: BuildLink[] = [];
  for (const key of keys) {
    for (const other of keys) {
      if (!pairs.get(key)?.has(other) || named(key, other)) continue;
      const members = [key, other];
      for (const next of keys) if (!members.includes(next) && members.every((member) => pairs.get(next)?.has(member))) members.push(next);
      const inOrder = keys.filter((one) => members.includes(one));
      groups.push(inOrder);
      const id = `facts:${inOrder.join("+")}`;
      found.push({ id: stored.some((link) => link.id === id) ? `${id}+` : id, kind: "parallel", parts: inOrder.map((one) => ({ type: "session", key: one })), source: "session", intent: "recorded", fromFacts: true });
    }
  }
  return found;
}

/** The build's links, from `builds.making`: the stored ones, then the sessions their own facts say ran beside each other. */
export function buildLinksOf(making: unknown): BuildLink[] {
  const stored = storedLinksOf(making);
  return [...stored, ...linksFromFacts(making, stored)];
}

/** The links a piece holds the design of, by id. The one reader of `payload.defines`. */
export function definesOfPayload(payload: Raw): string[] {
  return Array.isArray(payload.defines) ? [...new Set(payload.defines.map(said).filter(Boolean))] : [];
}

/* ── in words ── */

export const LINK_COPY = {
  defines: (name: string) => `Defines ${name}`,
  usedBy: "Used by",
  /** A loop with nothing said to repeat. */
  stepsRepeat: "These steps repeat",
  oneForEach: "Starts one for each",
  beside: (n: number) => `${n > 1 ? `${n} sessions` : "Sessions"} ran beside each other`,
  besideSetUp: (n: number) => `${n > 1 ? `${n} sessions` : "Sessions"} set up beside each other`,
  fromSetups: (agents: number, setups: number) => `${agents.toLocaleString("en-GB")} ${agents === 1 ? "agent" : "agents"} from ${countSaid("setups", setups)}`,
  setUp: "Set up",
  recorded: "Recorded",
  /** Where a link came from, as a reader reads it. */
  sources: { file: "From the file", session: "From the session", you_said: "The builder said", built_in: "Built in" } satisfies Record<LinkSource, string>,
  /** The same, to the builder who said it. */
  youSaid: "You said",
  fromSession: (n: number) => `From Session ${n}`,
  fromFacts: "From the session facts",
} as const;

const upper = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);
/** A clause that does not say how it joins on follows "when": "the review asks for changes". */
const opens = (clause: string): string => (/^(when|while|until|if|as|after|before|once|every|each|at|by|on|up to)\b/i.test(clause) ? clause : `when ${clause}`);
const ended = (words: string): string => (/[.!?]$/.test(words) ? words : `${words}.`);

/** What a group is called: "Reviews repeat", "20 agents from 2 setups". Null for a link that is not a loop, a fan-out or a group of sessions. */
export function linkName(link: BuildLink): string | null {
  if (link.kind === "repeats") return link.what ? `${upper(link.what)} ${/s$/i.test(link.what) ? "repeat" : "repeats"}` : LINK_COPY.stepsRepeat;
  if (link.kind === "each") {
    const setups = link.parts.filter((part) => part.type === "agent").length;
    return typeof link.counts?.reported === "number" && setups > 0 ? LINK_COPY.fromSetups(link.counts.reported, setups) : LINK_COPY.oneForEach;
  }
  if (link.kind === "parallel") return (link.intent === "set_up" ? LINK_COPY.besideSetUp : LINK_COPY.beside)(sessionsOfLink(link).length);
  return null;
}

/**
 * The link as a sentence, from what was stored and nothing more: "When Claude Code stops after a change, a review agent reads the diff. It
 * takes another turn when the review asks for changes. It stops after 3 reviews, or when the builder stops it." A loop with no rule says
 * its end and its limit.
 */
export function linkSentence(link: BuildLink): string {
  const rule = link.rule ?? {};
  const name = linkName(link) ?? "";
  if (link.kind !== "repeats") return ended(name);
  const start = rule.when && rule.then ? `When ${rule.when}, ${rule.then}` : rule.then ? upper(rule.then) : rule.when ? `${name} when ${rule.when}` : link.until ? `${name} until ${link.until}` : name;
  return [
    ended(start),
    rule.continue ? ended(`It takes another turn ${opens(rule.continue)}`) : null,
    rule.stop ? ended(`It stops ${opens(rule.stop)}`) : link.limit ? ended(limitLabel(link.limit)) : null,
  ].filter(Boolean).join(" ");
}

/** Who is reading, and the session numbers a source is named by. */
export interface LinkReading {
  builder?: boolean;
  numberOf?: (key: string) => number | undefined;
}

/** "From the file", "From Session 2", "You said": where a link was read. Null for one that does not say. */
export function linkSourceLabel(link: Pick<BuildLink, "source" | "sourceSession" | "fromFacts">, { builder = false, numberOf }: LinkReading = {}): string | null {
  if (link.fromFacts) return LINK_COPY.fromFacts;
  if (!link.source) return null;
  if (link.source === "you_said" && builder) return LINK_COPY.youSaid;
  const number = link.source === "session" && link.sourceSession ? numberOf?.(link.sourceSession) : undefined;
  return number === undefined ? LINK_COPY.sources[link.source] : LINK_COPY.fromSession(number);
}

/** "Set up · From the file": the design and what happened are told apart, with where it was read. */
export const linkSourceLine = (link: BuildLink, reading?: LinkReading): string => [link.intent ? (link.intent === "set_up" ? LINK_COPY.setUp : LINK_COPY.recorded) : null, linkSourceLabel(link, reading)].filter(Boolean).join(" · ");
