/* LP-02: how pieces relate across the build (`builds.making.links`), as far as the page reads them today. PURE.

   A link holds references only: its parts keep their own home, address and comments. This file reads the stored list defensively and
   puts a link into words; LP-04 writes it. A link whose id or kind is not known is skipped, and a part that names nothing is left out.

   A File, Code, Workflow or Prompt that holds the design of a link says so in `payload.defines: [link id]`, read by `definesOfPayload`. */

import { countSaid } from "./agentCounts";
import { limitLabel, runLimitOf, type RunLimit } from "./runLimit";

export type BuildLinkPart = { type: "step"; node: string } | { type: "session"; key: string } | { type: "agent"; node: string } | { type: "person" | "code" | "custom" };
export type LinkSource = "file" | "session" | "you_said" | "built_in";

export interface BuildLink {
  id: string;
  /** "repeats", "parallel", "each", "waits", "combines" or one of AG-08's. */
  kind: string;
  parts: BuildLinkPart[];
  /** `repeats` only: what does, "reviews". Its heading is worked out from it (`linkName`), never stored and never guessed from a file. */
  what?: string;
  until?: string;
  limit?: RunLimit;
  /** A loop's four lines, each a clause: "the review asks for changes". */
  rule?: { when?: string; then?: string; continue?: string; stop?: string };
  /** The piece that holds the design, in the version the link names. */
  definition?: string;
  /** How many agents it was reported to start. */
  reported?: number;
  /** The step where the work came together, or what was said instead. */
  joinedIn?: { node: string } | "not_recorded" | "not_applicable";
  source?: LinkSource;
  /** "Set up to", or what happened: never the same sentence. */
  intent?: "set_up" | "recorded";
}

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const said = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const SOURCES: readonly unknown[] = ["file", "session", "you_said", "built_in"] satisfies LinkSource[];

function partOf(raw: unknown): BuildLinkPart[] {
  if (!isRecord(raw)) return [];
  const node = said(raw.node);
  const key = said(raw.key);
  if (raw.type === "step" || raw.type === "agent") return node ? [{ type: raw.type, node }] : [];
  if (raw.type === "session") return key ? [{ type: "session", key }] : [];
  return raw.type === "person" || raw.type === "code" || raw.type === "custom" ? [{ type: raw.type }] : [];
}

function linkOf(raw: unknown): BuildLink[] {
  if (!isRecord(raw)) return [];
  const [id, kind] = [said(raw.id), said(raw.kind)];
  if (!id || !kind) return [];
  const words = (keys: readonly string[], from: Raw): Record<string, string> => Object.fromEntries(keys.flatMap((key) => (said(from[key]) ? [[key, said(from[key])]] : [])));
  const rule = isRecord(raw.rule) ? words(["when", "then", "continue", "stop"], raw.rule) : {};
  const limit = runLimitOf(raw.limit);
  const definition = isRecord(raw.definition) ? said(raw.definition.node) : "";
  const reported = isRecord(raw.counts) ? raw.counts.reported : undefined;
  const joined = said(raw.joined_in);
  return [{
    id, kind, parts: Array.isArray(raw.parts) ? raw.parts.flatMap(partOf) : [],
    ...words(kind === "repeats" ? ["what", "until"] : ["until"], raw),
    ...(limit ? { limit } : null),
    ...(Object.keys(rule).length > 0 ? { rule } : null),
    ...(definition ? { definition } : null),
    ...(typeof reported === "number" && Number.isInteger(reported) && reported > 0 ? { reported } : null),
    ...(joined ? { joinedIn: joined === "not_recorded" || joined === "not_applicable" ? joined : { node: joined } } : null),
    ...(SOURCES.includes(raw.source) ? { source: raw.source as LinkSource } : null),
    ...(raw.intent === "set_up" || raw.intent === "recorded" ? { intent: raw.intent } : null),
  }];
}

/** The build's links, from `builds.making`. */
export function buildLinksOf(making: unknown): BuildLink[] {
  const links = isRecord(making) && Array.isArray(making.links) ? making.links.flatMap(linkOf) : [];
  return links.filter((link, at) => links.findIndex((other) => other.id === link.id) === at);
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
} as const;

const upper = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);
const ended = (words: string): string => (/[.!?]$/.test(words) ? words : `${words}.`);

/** What a group is called: "Reviews repeat", "20 agents from 2 setups". Null for a link that is not a loop, a fan-out or a group of sessions. */
export function linkName(link: BuildLink): string | null {
  if (link.kind === "repeats") return link.what ? `${upper(link.what)} ${/s$/i.test(link.what) ? "repeat" : "repeats"}` : LINK_COPY.stepsRepeat;
  if (link.kind === "each") {
    const setups = link.parts.filter((part) => part.type === "agent").length;
    return link.reported && setups > 0 ? LINK_COPY.fromSetups(link.reported, setups) : LINK_COPY.oneForEach;
  }
  if (link.kind === "parallel") return (link.intent === "set_up" ? LINK_COPY.besideSetUp : LINK_COPY.beside)(link.parts.filter((part) => part.type === "session").length);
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
    rule.continue ? ended(`It takes another turn when ${rule.continue}`) : null,
    rule.stop ? ended(`It stops ${rule.stop}`) : link.limit ? ended(limitLabel(link.limit)) : null,
  ].filter(Boolean).join(" ");
}

/** "Set up · From the file": the design and what happened are told apart, with where it was read. */
export const linkSourceLine = (link: BuildLink): string => [link.intent ? (link.intent === "set_up" ? LINK_COPY.setUp : LINK_COPY.recorded) : null, link.source ? LINK_COPY.sources[link.source] : null].filter(Boolean).join(" · ");

/** Where a link goes until its group has an address of its own (LP-05): its first step, or its first session. */
export function linkPlace(link: BuildLink): { kind: "node" | "session"; id: string } | null {
  for (const part of link.parts) {
    if (part.type === "step") return { kind: "node", id: part.node };
    if (part.type === "session") return { kind: "session", id: part.key };
  }
  return null;
}
