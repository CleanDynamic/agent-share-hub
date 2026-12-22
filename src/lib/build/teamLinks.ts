// AG-08: how a team worked together, as links: who sends what to whom, who takes over, who works at the same time, what repeats,
// what waits, what is combined. Each link reads as one sentence with its agents, limits and counts as chips.
//
//   links    ordered `TeamLink[]` on the team's payload. Six layouts write them; the builder edits them.
//   decides  who chooses what happens next: a person, code, a model, another service, or an agent of the team.
//   lead     optional: an agent of the team.
//   output   how the output is put together (one agent's, combined by code, a person chose, voted or scored, kept separate, passed on).
//
// A payload saved before with only `pattern` reads as that layout's links (`teamLinksOf`), and is written once, on its first edit.
// Agents are node ids, so a copy's links point at the copy (`rewritePayload`, `rewriteDeploymentRefs`). Nothing here is drawn that a
// link does not say: a part nobody named is left out for a reader, and says "Choose who" to the builder.
//
// PURE, but for registering the cleaners the extras writer (`setExtras`) uses. It reads nothing from graph.ts.

import type { Json } from "@/integrations/supabase/types";
import { redactSecrets } from "@/lib/secrets/scan";

import { onFinishLabel, onFinishOf } from "./stepAnswers";
import { AGENT_PATTERN_LABEL, patternOf, registerCleaners, type AgentPattern } from "./tileExtras";

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const words = (value: unknown, max: number): string => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max).trim() : "");
const whole = (value: unknown): number | null => (typeof value === "number" && Number.isSafeInteger(value) && value >= 1 ? value : null);

export const LINK_KINDS = ["sends", "returns", "takes_over", "parallel", "repeats", "waits", "reads", "writes", "combines", "custom"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

/** One end of a link: an agent of the team, a person, code, or something the builder names. */
export type LinkPart = { agent: string } | { by: "person" | "code" } | { custom: string };

/** Decision 8: a limit says what it counts; "run" is "Chosen during the run". Absent: not recorded. */
export const LIMIT_UNITS = ["times", "cycles", "tool_calls", "minutes", "usd"] as const;
export type LimitUnit = (typeof LIMIT_UNITS)[number];
export type LinkLimit = { n: number; of: LimitUnit } | "run";
/** A plain count: how many at once. */
export type LinkCount = number | "run";

export interface TeamLink {
  kind: LinkKind;
  from?: LinkPart;
  to?: LinkPart;
  who?: LinkPart[];
  what?: string;
  /** `repeats`: what ends it. */
  until?: string;
  /** `combines`: how. */
  how?: string;
  /** `combines`: by whom. */
  by?: LinkPart;
  /** `reads`, `writes`: the shared store. */
  store?: string;
  /** `custom`: the sentence, and where it is explained. */
  text?: string;
  source?: string;
  limit?: LinkLimit;
  /** `parallel`: the most allowed at once, and how many ran at once. */
  most?: LinkCount;
  ran?: LinkCount;
}

export const DECIDERS = ["person", "code", "model", "service"] as const;
export type Decider = (typeof DECIDERS)[number];
export type Decides = { by: Decider } | { agent: string };

export const OUTPUT_WAYS = ["agent", "code", "person", "voted", "separate", "workflow"] as const;
export type OutputWay = (typeof OUTPUT_WAYS)[number];
export interface TeamOutput {
  how: OutputWay;
  /** `agent`: whose. */
  agent?: string;
  detail?: string;
}

/** What a team stores of how it worked together. */
export interface TeamWork {
  links: TeamLink[];
  decides: Decides | null;
  lead: string | null;
  output: TeamOutput | null;
}

export const LINKS_MAX = 24;
export const LINK_WHO_MAX = 40;
export const LINK_WORDS_MAX = 120;
export const LINK_TEXT_MAX = 240;
export const LINK_URL_MAX = 500;

export const TEAM_WORK_COPY = {
  question: "How did they work together?",
  what: "What happens",
  output: "How is the output put together?",
  chooseWho: "Choose who",
  person: "A person",
  code: "Code",
  decider: { person: "A person", code: "Code", model: "A model", service: "Another service" } satisfies Record<Decider, string>,
  way: {
    agent: "One agent's output",
    code: "Combined by code",
    person: "A person chose",
    voted: "Voted or scored",
    separate: "Kept separate",
    workflow: "Passed to another workflow",
  } satisfies Record<OutputWay, string>,
  chosenInRun: "Chosen during the run",
  notRecorded: "Not recorded",
  work: "the work",
  conversation: "one shared conversation",
  handsOff: "The agents hand off to each other",
} as const;

export const LIMIT_WORDS: Record<LimitUnit, (n: number) => string> = {
  times: (n) => (n === 1 ? "1 time" : `${n.toLocaleString("en-GB")} times`),
  cycles: (n) => (n === 1 ? "1 review cycle" : `${n.toLocaleString("en-GB")} review cycles`),
  tool_calls: (n) => (n === 1 ? "1 tool call" : `${n.toLocaleString("en-GB")} tool calls`),
  minutes: (n) => (n === 1 ? "1 minute" : `${n.toLocaleString("en-GB")} minutes`),
  usd: (n) => `$${n.toLocaleString("en-GB")}`,
};
export const limitWords = (limit: LinkLimit): string => (limit === "run" ? TEAM_WORK_COPY.chosenInRun.toLowerCase() : LIMIT_WORDS[limit.of](limit.n));
export const countWords = (count: LinkCount): string => (count === "run" ? TEAM_WORK_COPY.chosenInRun.toLowerCase() : count.toLocaleString("en-GB"));

/* ── reading and cleaning ── */

export const linkUrl = (value: unknown): string | null => {
  const said = words(value, LINK_URL_MAX);
  if (!said) return null;
  try {
    const url = new URL(said);
    return url.protocol === "https:" || url.protocol === "http:" ? (url.username || url.password ? null : said) : null;
  } catch {
    return null;
  }
};

export const isAgent = (part: LinkPart | Decides | null | undefined): part is { agent: string } => Boolean(part) && "agent" in (part as object);

function partOf(raw: unknown): LinkPart | null {
  if (!isRecord(raw)) return null;
  const agent = words(raw.agent, 80);
  if (agent) return { agent };
  if (raw.by === "person" || raw.by === "code") return { by: raw.by };
  const custom = words(raw.custom, LINK_WORDS_MAX);
  return custom ? { custom } : null;
}
const countOf = (raw: unknown): LinkCount | null => (raw === "run" ? "run" : whole(raw));
function limitOf(raw: unknown): LinkLimit | null {
  if (raw === "run") return "run";
  if (!isRecord(raw) || !LIMIT_UNITS.includes(raw.of as LimitUnit)) return null;
  const n = whole(raw.n);
  return n === null ? null : { n, of: raw.of as LimitUnit };
}

/** The parts each kind takes; anything else on a stored link is dropped. */
const TAKES: Record<LinkKind, readonly (keyof TeamLink)[]> = {
  sends: ["from", "what", "to", "limit"],
  returns: ["from", "what", "to", "limit"],
  takes_over: ["from", "to", "limit"],
  parallel: ["who", "most", "ran", "limit"],
  repeats: ["what", "until", "limit"],
  waits: ["who", "to", "limit"],
  reads: ["who", "store", "limit"],
  writes: ["who", "store", "limit"],
  combines: ["what", "how", "by", "limit"],
  custom: ["text", "source", "limit"],
};

function linkOf(raw: unknown): TeamLink | null {
  if (!isRecord(raw) || !LINK_KINDS.includes(raw.kind as LinkKind)) return null;
  const kind = raw.kind as LinkKind;
  const read: Omit<TeamLink, "kind"> = {
    from: partOf(raw.from) ?? undefined,
    to: partOf(raw.to) ?? undefined,
    who: Array.isArray(raw.who) ? raw.who.flatMap((part) => partOf(part) ?? []).slice(0, LINK_WHO_MAX) : undefined,
    what: words(raw.what, LINK_WORDS_MAX) || undefined,
    until: words(raw.until, LINK_WORDS_MAX) || undefined,
    how: words(raw.how, LINK_WORDS_MAX) || undefined,
    by: partOf(raw.by) ?? undefined,
    store: words(raw.store, LINK_WORDS_MAX) || undefined,
    text: words(raw.text, LINK_TEXT_MAX) || undefined,
    source: linkUrl(raw.source) ?? undefined,
    limit: limitOf(raw.limit) ?? undefined,
    most: countOf(raw.most) ?? undefined,
    ran: countOf(raw.ran) ?? undefined,
  };
  const kept = Object.fromEntries(TAKES[kind].flatMap((key) => (read[key as keyof typeof read] === undefined ? [] : [[key, read[key as keyof typeof read]]])));
  if (kind === "custom" && !kept.text) return null;
  return { kind, ...kept };
}
export const linksIn = (raw: unknown): TeamLink[] => (Array.isArray(raw) ? raw.flatMap((entry) => linkOf(entry) ?? []).slice(0, LINKS_MAX) : []);

export function decidesOf(raw: unknown): Decides | null {
  if (!isRecord(raw)) return null;
  const agent = words(raw.agent, 80);
  if (agent) return { agent };
  return DECIDERS.includes(raw.by as Decider) ? { by: raw.by as Decider } : null;
}
export function outputOf(raw: unknown): TeamOutput | null {
  if (!isRecord(raw) || !OUTPUT_WAYS.includes(raw.how as OutputWay)) return null;
  const how = raw.how as OutputWay;
  const agent = how === "agent" ? words(raw.agent, 80) : "";
  const detail = words(raw.detail, LINK_WORDS_MAX);
  return { how, ...(agent ? { agent } : null), ...(detail ? { detail } : null) };
}

/** Every typed word of a team's work through the redaction: a key or a token never reaches storage. An id is a node's own. */
function safeWords<T>(value: T): T {
  if (typeof value === "string") return redactSecrets(value) as T;
  if (Array.isArray(value)) return value.map(safeWords) as T;
  if (!isRecord(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, key === "agent" || key === "lead" ? entry : safeWords(entry)])) as T;
}

registerCleaners("team", {
  links: (value) => {
    const kept = linksIn(safeWords(value));
    return kept.length > 0 ? (kept as unknown as Json) : null;
  },
  decides: (value) => decidesOf(value) as unknown as Json,
  lead: (value) => words(value, 80) || null,
  output: (value) => outputOf(safeWords(value)) as unknown as Json,
});

/* ── the layouts ── */

/** The six starting layouts, in the grid's order. `handoff` is an earlier pattern: read, never offered. */
export const TEAM_LAYOUTS = ["sequential", "parallel", "lead", "delegate", "review", "group"] as const satisfies readonly AgentPattern[];
export type TeamLayout = (typeof TEAM_LAYOUTS)[number];

const at = (ids: readonly string[], index: number): LinkPart | undefined => (ids[index] ? { agent: ids[index] } : undefined);
const trim = (link: TeamLink): TeamLink => Object.fromEntries(Object.entries(link).filter(([, value]) => value !== undefined)) as unknown as TeamLink;

/** The links a layout writes for these agents, in their order. No limit and no count is made up: each says it is not recorded. */
export function layoutLinks(layout: AgentPattern, agents: readonly string[]): TeamLink[] {
  const everyone = agents.map((agent) => ({ agent }));
  // Each agent after the first; one unnamed when the team has no second yet.
  const others: (LinkPart | undefined)[] = agents.length > 1 ? everyone.slice(1) : [undefined];
  const links: TeamLink[] = (() => {
    switch (layout) {
      case "sequential":
        return others.map((to, index) => ({ kind: "sends" as const, from: at(agents, index), what: TEAM_WORK_COPY.work, to }));
      case "parallel":
        return [{ kind: "parallel" as const, who: everyone }, { kind: "combines" as const, what: "their work" }];
      case "lead":
        return others.flatMap((to) => [
          { kind: "sends" as const, from: at(agents, 0), what: "a task", to },
          { kind: "returns" as const, from: to, what: "the result", to: at(agents, 0) },
        ]);
      case "delegate":
        return [
          { kind: "sends" as const, from: at(agents, 0), what: "a task", to: others[0] },
          { kind: "returns" as const, from: others[0], what: "the result", to: at(agents, 0) },
        ];
      case "review":
        return [
          ...others.flatMap((to) => [
            { kind: "sends" as const, from: at(agents, 0), what: TEAM_WORK_COPY.work, to },
            { kind: "returns" as const, from: to, what: "rejected work", to: at(agents, 0) },
          ]),
          { kind: "repeats" as const, until: "the work is accepted" },
        ];
      case "group":
        return [
          { kind: "writes" as const, who: everyone, store: TEAM_WORK_COPY.conversation },
          { kind: "reads" as const, who: everyone, store: TEAM_WORK_COPY.conversation },
        ];
      case "handoff":
        // Saved as "Agents hand off to each other": it never said who to whom, so no connection is made up.
        return [{ kind: "custom" as const, text: TEAM_WORK_COPY.handsOff }];
    }
  })();
  return links.map(trim);
}

const KINDS_OF: Record<AgentPattern, readonly LinkKind[]> = {
  sequential: ["sends"],
  parallel: ["parallel", "combines"],
  lead: ["sends", "returns"],
  delegate: ["sends", "returns"],
  review: ["sends", "returns", "repeats"],
  group: ["writes", "reads"],
  handoff: ["custom"],
};
/** The layout the sentences started from, while they still say what it is; null once one it needs is gone. */
export const layoutStill = (layout: AgentPattern | null, links: readonly TeamLink[]): AgentPattern | null => (layout && KINDS_OF[layout].every((kind) => links.some((link) => link.kind === kind)) ? layout : null);

/** The keys of a team's payload that say how it worked together; null when none is there. */
export function teamWorkKeysOf(payload: unknown): Raw | null {
  if (!isRecord(payload)) return null;
  const kept = Object.fromEntries(["links", "pattern", "decides", "lead", "output", "on_finish"].flatMap((key) => (payload[key] === undefined || payload[key] === null ? [] : [[key, payload[key]]])));
  return Object.keys(kept).length > 0 ? kept : null;
}

/** A team's links: its own, or the ones its earlier `pattern` stands for. */
export function teamLinksOf(payload: unknown, agents: readonly string[]): TeamLink[] {
  const raw = isRecord(payload) ? payload : {};
  if (Array.isArray(raw.links)) return linksIn(raw.links);
  const pattern = patternOf(raw.pattern);
  return pattern ? layoutLinks(pattern, agents) : [];
}

/** The team's lead when it is said: its own answer, or the first agent of an earlier team saved as "The lead hands work to the
    others", whose window said the first was the lead. No other pattern, and no place in the list, says who led. */
export function leadOf(payload: unknown, agents: readonly string[]): string | null {
  const raw = isRecord(payload) ? payload : {};
  const own = words(raw.lead, 80);
  if (own) return agents.includes(own) ? own : null;
  if (Array.isArray(raw.links) || isRecord(raw.output)) return null;
  return patternOf(raw.pattern) === "lead" ? (agents[0] ?? null) : null;
}

/** What the team ran in when one answer stands for it: its lead's harness, or with no lead the one every agent shares. */
export function teamHarnessOf(payload: unknown, agents: readonly { id: string; harness?: string | null }[]): string | null {
  const lead = leadOf(payload, agents.map((agent) => agent.id));
  if (lead) return agents.find((agent) => agent.id === lead)?.harness || null;
  const [shared, ...others] = [...new Set(agents.map((agent) => agent.harness || null))];
  return others.length === 0 ? (shared ?? null) : null;
}

/** How the output is put together: its own answer, or an earlier `on_finish` as the nearest one. */
export function teamOutputOf(payload: unknown, agents: readonly string[]): TeamOutput | null {
  const raw = isRecord(payload) ? payload : {};
  const own = outputOf(raw.output);
  if (own) return own;
  const was = onFinishOf(raw);
  if (!was) return null;
  const detail = was.detail ? { detail: was.detail } : null;
  if (was.how === "kept") return { how: "separate", ...detail };
  if (was.how === "builder") return { how: "person", ...detail };
  // "The lead merges the work": the lead's where one is said, else an agent nobody named.
  const lead = leadOf(payload, agents);
  return { how: "agent", ...(lead ? { agent: lead } : null), ...detail };
}

export const teamWorkOf = (payload: unknown, agents: readonly string[]): TeamWork => ({
  links: teamLinksOf(payload, agents),
  decides: decidesOf(isRecord(payload) ? payload.decides : null),
  lead: leadOf(payload, agents),
  output: teamOutputOf(payload, agents),
});

/** What the output reads as in one line; an earlier `on_finish` keeps its own words until it is answered again. */
export function outputLine(payload: unknown, nameOf: (id: string) => string | null): string | null {
  const own = outputOf(isRecord(payload) ? payload.output : null);
  if (!own) {
    const was = onFinishOf(payload);
    return was ? onFinishLabel(was) : null;
  }
  const whose = own.agent ? nameOf(own.agent) : null;
  return [whose ? `${whose}'s output` : TEAM_WORK_COPY.way[own.how], own.detail].filter(Boolean).join(" · ");
}

/** A payload's links, decider, lead and output with no agent that has left the team; the same object when nothing changed. */
export function withoutGone(payload: Raw, members: readonly string[]): Raw {
  const here = (part: LinkPart | Decides | undefined | null): boolean => !isAgent(part) || members.includes(part.agent);
  const next: Raw = { ...payload };
  let changed = false;
  if (Array.isArray(payload.links)) {
    const links = linksIn(payload.links).flatMap((link) => {
      // A sentence about someone who left says nothing now; one about several goes on without them.
      if (!here(link.from) || !here(link.to)) return [];
      const who = link.who?.filter(here);
      if (link.who && who && who.length === 0 && link.who.length > 0) return [];
      const { by, ...rest } = link;
      return [{ ...rest, ...(who ? { who } : null), ...(by && here(by) ? { by } : null) }];
    });
    if (JSON.stringify(links) !== JSON.stringify(linksIn(payload.links))) {
      changed = true;
      next.links = links;
    }
  }
  if (!here(decidesOf(payload.decides))) {
    changed = true;
    delete next.decides;
  }
  if (typeof payload.lead === "string" && payload.lead && !members.includes(payload.lead)) {
    changed = true;
    delete next.lead;
  }
  const output = outputOf(payload.output);
  if (output?.agent && !members.includes(output.agent)) {
    changed = true;
    next.output = { how: output.how, ...(output.detail ? { detail: output.detail } : null) };
  }
  return changed ? next : payload;
}

/** Links, decider, lead and output with their agents' ids changed: a new agent's placeholder for its node, a copied one for its copy. */
export function swapAgents(work: Partial<TeamWork>, swap: (id: string) => string): Partial<TeamWork> {
  const part = <P extends LinkPart | Decides>(value: P): P => (isAgent(value) ? ({ agent: swap(value.agent) } as P) : value);
  return {
    ...work,
    ...(work.links
      ? { links: work.links.map((link) => ({ ...link, ...(link.from ? { from: part(link.from) } : null), ...(link.to ? { to: part(link.to) } : null), ...(link.by ? { by: part(link.by) } : null), ...(link.who ? { who: link.who.map(part) } : null) })) }
      : null),
    ...(work.decides ? { decides: part(work.decides) } : null),
    ...(work.lead ? { lead: swap(work.lead) } : null),
    ...(work.output?.agent ? { output: { ...work.output, agent: swap(work.output.agent) } } : null),
  };
}

/** What to store of a new team's work: only what it says. */
export const workPatch = ({ links, decides, lead, output }: Partial<TeamWork>): Raw => ({ ...(links?.length ? { links } : null), ...(decides ? { decides } : null), ...(lead ? { lead } : null), ...(output ? { output } : null) });

/** Whether a team's work names one of these agents. */
export const workNames = (work: Partial<TeamWork>, ids: readonly string[]): boolean => ids.some((id) => JSON.stringify(work) !== JSON.stringify(swapAgents(work, (agent) => (agent === id ? `${agent}:` : agent))));

/* ── sentences ── */

/** Which part of a link a chip changes. `who:2` is the third of several. */
export type ChipSlot = "from" | "to" | "by" | "limit" | "most" | "ran" | "add" | `who:${number}` | "decides" | "lead" | "output";
export type Bit = { text: string } | { chip: ChipSlot; label: string; missing?: true };

export interface SentenceNames {
  nameOf: (id: string) => string | null;
  /** A reader sees nothing that was not said: an unnamed part and an unset limit are left out. */
  reader?: boolean;
}

const partName = (part: LinkPart | undefined, nameOf: SentenceNames["nameOf"]): string | null =>
  !part ? null : "agent" in part ? nameOf(part.agent) : "by" in part ? TEAM_WORK_COPY[part.by] : part.custom;

const upper = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1);

/** One link as a sentence. Null for a reader when what it needs was never said. */
export function sentenceOf(link: TeamLink, { nameOf, reader = false }: SentenceNames): Bit[] | null {
  let whole = true;
  const chip = (slot: ChipSlot, part: LinkPart | undefined, need = true): Bit => {
    const name = partName(part, nameOf);
    if (name === null && need) whole = false;
    return name === null ? { chip: slot, label: TEAM_WORK_COPY.chooseWho, missing: true } : { chip: slot, label: name };
  };
  const everyone = (): Bit[] => {
    const who = (link.who ?? []).flatMap((part, index): Bit[] => (partName(part, nameOf) === null ? [] : [{ chip: `who:${index}`, label: partName(part, nameOf) as string }]));
    if (who.length === 0) whole = false;
    const joined = who.flatMap((bit, index): Bit[] => (index === 0 ? [bit] : [{ text: index === who.length - 1 ? " and " : ", " }, bit]));
    return reader ? joined : [...joined, ...(who.length > 0 ? [{ text: " " }] : []), { chip: "add", label: who.length > 0 ? "Add" : TEAM_WORK_COPY.chooseWho, missing: true }];
  };
  const several = (link.who?.length ?? 0) > 1;
  const what = link.what ?? TEAM_WORK_COPY.work;
  /** ", and stops after 3 review cycles": the builder is always shown where a limit goes; a reader only one that was said. */
  const stops = (lead: string): Bit[] =>
    link.limit ? [{ text: lead }, { chip: "limit", label: limitWords(link.limit) }] : !reader && link.kind === "repeats" ? [{ text: lead }, { chip: "limit", label: TEAM_WORK_COPY.notRecorded.toLowerCase(), missing: true }] : [];
  const bits: Bit[] = (() => {
    switch (link.kind) {
      case "sends":
        return [chip("from", link.from), { text: ` sends ${what} to ` }, chip("to", link.to), ...stops(", at most ")];
      case "returns":
        return [chip("from", link.from), { text: ` sends ${what} back to ` }, chip("to", link.to), ...stops(", at most ")];
      case "takes_over":
        return [chip("to", link.to), { text: " takes over from " }, chip("from", link.from), ...stops(", at most ")];
      case "parallel": {
        const count = (slot: "most" | "ran", lead: string, value: LinkCount | undefined): Bit[] =>
          value !== undefined ? [{ text: lead }, { chip: slot, label: countWords(value) }] : reader ? [] : [{ text: lead }, { chip: slot, label: TEAM_WORK_COPY.notRecorded.toLowerCase(), missing: true }];
        return [...everyone(), { text: several ? " work at the same time" : " runs several times at once" }, ...count("most", ". Limit at once: ", link.most), ...count("ran", ". Ran at once: ", link.ran), ...stops(", at most ")];
      }
      case "repeats":
        // A limit on its own is the whole sentence.
        if (!link.what && !link.until && link.limit) return stops("Stops after ");
        return [{ text: `${link.what ? `${upper(link.what)} repeats` : "This repeats"}${link.until ? ` until ${link.until}` : ""}` }, ...stops(link.until ? ", and stops after " : " and stops after ")];
      case "waits":
        return [...everyone(), { text: several ? " wait for " : " waits for " }, chip("to", link.to), ...stops(", at most ")];
      case "reads":
        return [...everyone(), { text: `${several ? " read" : " reads"} ${link.store ?? "a shared store"}` }, ...stops(", at most ")];
      case "writes":
        return [...everyone(), { text: `${several ? " write" : " writes"} to ${link.store ?? "a shared store"}` }, ...stops(", at most ")];
      case "combines": {
        const how = link.how ? ` ${link.how}` : "";
        if (reader && !link.by) return [{ text: `${upper(what)} ${/work$/.test(what) || !what.endsWith("s") ? "is" : "are"} combined${how}` }];
        return [chip("by", link.by, false), { text: ` combines ${what}${how}` }, ...stops(", at most ")];
      }
      case "custom":
        return [{ text: link.text ?? "" }, ...stops(", at most ")];
    }
  })();
  if (reader && !whole) return null;
  // A person and code start a sentence with a capital and stand inside one without it.
  const read = bits.map((bit, index): Bit => ("chip" in bit && index > 0 && (bit.label === TEAM_WORK_COPY.person || bit.label === TEAM_WORK_COPY.code) ? { ...bit, label: bit.label.toLowerCase() } : bit));
  return [...read, { text: bits.length === 1 && "text" in bits[0] && /[.!?]$/.test(bits[0].text) ? "" : "." }];
}

export const decidesSentence = (decides: Decides | null, { nameOf }: SentenceNames): Bit[] => {
  const name = decides ? (isAgent(decides) ? nameOf(decides.agent) : TEAM_WORK_COPY.decider[decides.by]) : null;
  return [name === null ? { chip: "decides", label: TEAM_WORK_COPY.chooseWho, missing: true } : { chip: "decides", label: name }, { text: " chooses what happens next." }];
};
export const leadSentence = (lead: string | null, { nameOf }: SentenceNames): Bit[] => {
  const name = lead ? nameOf(lead) : null;
  return [name === null ? { chip: "lead", label: TEAM_WORK_COPY.chooseWho, missing: true } : { chip: "lead", label: name }, { text: " leads the team." }];
};
/** Only one agent's output is a sentence: the other ways are the question's own answer. */
export const outputSentence = (output: TeamOutput, { nameOf }: SentenceNames): Bit[] | null => {
  if (output.how !== "agent") return null;
  const name = output.agent ? nameOf(output.agent) : null;
  return [{ text: "The output is " }, name === null ? { chip: "output", label: TEAM_WORK_COPY.chooseWho, missing: true } : { chip: "output", label: name }, { text: "'s work." }];
};
export const bitsText = (bits: readonly Bit[]): string => bits.map((bit) => ("text" in bit ? bit.text : bit.label)).join("");

/** Every sentence of a team, as a reader reads them. */
export function teamSentences(payload: unknown, agents: readonly string[], nameOf: SentenceNames["nameOf"]): string[] {
  const work = teamWorkOf(payload, agents);
  const as = { nameOf, reader: true };
  const own = isRecord(payload) ? payload : {};
  return [
    ...work.links.flatMap((link) => {
      const bits = sentenceOf(link, as);
      return bits ? [bitsText(bits)] : [];
    }),
    ...(work.decides ? [bitsText(decidesSentence(work.decides, as))] : []),
    // An earlier team's lead already reads in its layout's sentences.
    ...(typeof own.lead === "string" && work.lead ? [bitsText(leadSentence(work.lead, as))] : []),
    ...(own.output && work.output?.agent && outputSentence(work.output, as) ? [bitsText(outputSentence(work.output, as) as Bit[])] : []),
  ];
}

/* ── editing ── */

/** The value a chip takes, put in its place on the link. A `who` chip given null takes that one out. */
export function withPart(link: TeamLink, slot: ChipSlot, part: LinkPart | null): TeamLink {
  if (slot === "add") return part ? { ...link, who: [...(link.who ?? []), part].slice(0, LINK_WHO_MAX) } : link;
  if (slot.startsWith("who:")) {
    const index = Number(slot.slice(4));
    return { ...link, who: (link.who ?? []).flatMap((entry, i) => (i === index ? (part ? [part] : []) : [entry])) };
  }
  if (slot !== "from" && slot !== "to" && slot !== "by") return link;
  const { [slot]: _was, ...rest } = link;
  return part ? { ...rest, [slot]: part } : rest;
}

/** The sentence starts "+ Add a sentence" offers. */
export const LINK_START: Record<LinkKind, string> = {
  sends: "Someone sends work to…",
  returns: "Someone sends work back to…",
  takes_over: "Someone takes over from…",
  parallel: "They work at the same time",
  repeats: "It repeats until…",
  waits: "Someone waits for…",
  reads: "Someone reads a shared…",
  writes: "Someone writes to a shared…",
  combines: "The work is combined by…",
  custom: "Something else, in your words",
};
/** A new sentence of each kind, its parts still to choose. A custom one starts with words, as an empty one is never stored. */
export const newLink = (kind: LinkKind): TeamLink => ({ kind, ...(TAKES[kind].includes("who") ? { who: [] } : null), ...(kind === "repeats" ? { until: "it is done" } : null) });

/** The words of a link the builder types, in the order its editor asks for them. */
export const LINK_WORDS: Record<LinkKind, readonly ("what" | "until" | "how" | "store" | "text" | "source")[]> = {
  sends: ["what"],
  returns: ["what"],
  takes_over: [],
  parallel: [],
  repeats: ["what", "until"],
  waits: [],
  reads: ["store"],
  writes: ["store"],
  combines: ["what", "how"],
  custom: ["text", "source"],
};

/* ── "Describe it instead": each line into a link ── */

export interface NamedAgent {
  id: string;
  name: string;
}

/** One described line, its keys taken out, as a link: a shape we know whose ends are both named, or the line itself as a custom sentence. */
export function linkFromLine(line: string, agents: readonly NamedAgent[]): TeamLink | null {
  const said = words(redactSecrets(line), LINK_TEXT_MAX).replace(/[.;]+$/, "");
  if (!said) return null;
  const find = (raw: string | undefined): LinkPart | null => {
    const name = (raw ?? "").trim().toLowerCase().replace(/^(the|a|an) /, "");
    const agent = agents.find((entry) => entry.name.toLowerCase().replace(/^(the|a|an) /, "") === name);
    if (agent) return { agent: agent.id };
    return name === "code" || name === "script" ? { by: "code" } : name === "person" || name === "i" || name === "builder" || name === "human" ? { by: "person" } : null;
  };
  const all = (raw: string): LinkPart[] | null => {
    if (/^(they|everyone|all( of them| agents)?|the agents|both)$/i.test(raw.trim())) return agents.map((agent) => ({ agent: agent.id }));
    const found = raw.split(/,\s*(?:and\s+)?|\s+and\s+/i).filter(Boolean).map(find);
    return found.length > 0 && found.every((part) => part !== null) ? (found as LinkPart[]) : null;
  };
  let m: RegExpExecArray | null;
  if ((m = /^(.+?) (?:sends|returns|passes|gives) (.+?) back to (.+)$/i.exec(said)) && find(m[1]) && find(m[3])) return trim({ kind: "returns", from: find(m[1])!, what: m[2], to: find(m[3])! });
  if ((m = /^(.+?) (?:sends|passes|gives|hands) (.+?) to (.+)$/i.exec(said)) && find(m[1]) && find(m[3])) return trim({ kind: "sends", from: find(m[1])!, what: m[2], to: find(m[3])! });
  if ((m = /^(.+?) takes over from (.+)$/i.exec(said)) && find(m[1]) && find(m[2])) return { kind: "takes_over", from: find(m[2])!, to: find(m[1])! };
  if ((m = /^(.+?) (?:work|works|run|runs) (?:at the same time|in parallel)$/i.exec(said)) && all(m[1])) return { kind: "parallel", who: all(m[1])! };
  if ((m = /^(.+?) waits? for (.+)$/i.exec(said)) && all(m[1]) && find(m[2])) return { kind: "waits", who: all(m[1])!, to: find(m[2])! };
  if ((m = /^(.+?) reads? (?:from )?(.+)$/i.exec(said)) && all(m[1])) return { kind: "reads", who: all(m[1])!, store: words(m[2], LINK_WORDS_MAX) };
  if ((m = /^(.+?) writes? to (.+)$/i.exec(said)) && all(m[1])) return { kind: "writes", who: all(m[1])!, store: words(m[2], LINK_WORDS_MAX) };
  if ((m = /^(.+?) combines? (.+)$/i.exec(said)) && find(m[1])) return { kind: "combines", by: find(m[1])!, what: words(m[2], LINK_WORDS_MAX) };
  if ((m = /^(?:this|it|the work)? ?repeats? until (.+?)(?:,? (?:at most|up to|stops after) (\d+) (times|review cycles?))?$/i.exec(said))) {
    return trim({ kind: "repeats", until: words(m[1], LINK_WORDS_MAX), limit: m[2] && Number(m[2]) >= 1 ? { n: Number(m[2]), of: /review/i.test(m[3]) ? "cycles" : "times" } : undefined });
  }
  return { kind: "custom", text: said };
}
/** A description's lines, each a link. A paragraph is read a sentence at a time. */
export const linksFromLines = (lines: readonly string[], agents: readonly NamedAgent[]): TeamLink[] => lines.flatMap((line) => linkFromLine(line, agents) ?? []).slice(0, LINKS_MAX);
export const linesOfDescription = (text: string): string[] => text.split(/\n+|(?<=[.!?])\s+/).map((line) => line.trim()).filter(Boolean);

/* ── on the Map ── */

export interface TeamConnection {
  from: string;
  to: string;
  label: string;
}
/** The connections between two agents that the links say, in order. A part that is a person, code or unnamed draws none. */
export function teamConnections(links: readonly TeamLink[]): TeamConnection[] {
  const out: TeamConnection[] = [];
  const add = (from: LinkPart | undefined, to: LinkPart | undefined, label: string) => {
    if (isAgent(from) && isAgent(to) && from.agent !== to.agent && !out.some((entry) => entry.from === from.agent && entry.to === to.agent && entry.label === label)) out.push({ from: from.agent, to: to.agent, label });
  };
  for (const link of links) {
    if (link.kind === "sends") add(link.from, link.to, "sends");
    if (link.kind === "returns") add(link.from, link.to, "returns");
    if (link.kind === "takes_over") add(link.to, link.from, "takes over");
    if (link.kind === "waits") for (const who of link.who ?? []) add(who, link.to, "waits for");
    // Whose work is combined: the agents that worked at the same time.
    if (link.kind === "combines") for (const other of links) if (other.kind === "parallel") for (const who of other.who ?? []) add(link.by, who, "combines");
  }
  return out;
}

export const layoutLabel = (layout: AgentPattern): string => AGENT_PATTERN_LABEL[layout];
