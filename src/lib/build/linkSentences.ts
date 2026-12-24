/* LP-04 Part 2: a link of the build as a sentence, in AG-08's shape: words with chips in them. PURE.

   "Sessions 4, 5 and 6 ran beside each other. Their work came together in Step 14." A chip is a step, a session, a setup or where the
   work came together; the page says what each is called (`LinkNames`). Sessions are named and never their tools, which two can share: their
   numbers are written together, in order, each its own chip. What was set up and what was recorded are never the same words. AG-08's other
   kinds are put through its own `sentenceOf`, with each part's place in the link standing for an agent's id. */

import { LINK_COPY, linkName, type BuildLink, type BuildLinkPart } from "./buildLinks";
import { LINK_KINDS, TEAM_WORK_COPY, sentenceOf, limitWords, type Bit, type ChipSlot, type LinkKind, type LinkPart } from "./teamLinks";

/** What the composer's history and its notices say of a change to a link. */
export const LINK_WRITE_COPY = {
  saved: "Changed how the work fits together",
  removed: "Removed a sentence about how the work fits together",
  /** LP-06: what each flow adds, and a group taken away. */
  added: { beside: "Added a group of sessions", repeats: "Added a loop", started: "Added the agents a step started" },
  /** LP-07: a proposed group confirmed, whatever its kind, and one the builder does not want now. */
  grouped: "Added a proposed group",
  notNow: "Left a proposed group out",
  groupRemoved: "Removed a group",
  /** LP-09: a file a loop used was changed. */
  newVersion: "Saved as a new version. The turns before it keep the version they used.",
  failed: "Couldn't save how the work fits together. Try again.",
} as const;

export const LINK_SENTENCE_COPY = {
  removed: { step: "Step removed", session: "Session removed", agent: "Setup removed" },
  sessions: "Sessions",
  chooseSteps: "Choose steps",
  chooseSessions: "Choose sessions",
  chooseStep: "Choose a step",
  chooseWhere: "Choose where",
  add: "Add",
  separate: "Their work stayed separate.",
  /** What "+ Add a sentence" offers for the build: the three new ones first. */
  starts: {
    repeats: "These steps repeat…",
    parallel: "These sessions ran beside each other…",
    each: "This step started one for each…",
    waits: "Someone waits for…",
    combines: "The work is combined in…",
    custom: "Something else, in your words",
  },
} as const;

/** The kinds the builder can add across the build, in the menu's order. */
export const BUILD_LINK_STARTS = ["repeats", "parallel", "each", "waits", "combines", "custom"] as const;
export type BuildLinkStart = (typeof BUILD_LINK_STARTS)[number];

/** What a part is called: "Step 14", "1.2", "Session 4", "Issue reader v1". Null for one the build no longer has. */
export type LinkNames = (part: BuildLinkPart) => string | null;

export interface LinkSentence {
  /** The builder is shown what is still to choose; a reader only what was said. */
  builder?: boolean;
  nameOf: LinkNames;
  /** A session's number as the build stands: a link keeps its key and never its number. */
  numberOf: (key: string) => number | undefined;
  /** False where the page says beside it where the work came together. */
  where?: boolean;
}

const WORDS_OF = { person: TEAM_WORK_COPY.person, code: TEAM_WORK_COPY.code } as const;

/** A part's chip: its name, or what to say of one that is gone. */
export function partLabel(part: BuildLinkPart, nameOf: LinkNames): { label: string; missing?: true } {
  if (part.type === "custom") return { label: part.text };
  if (part.type === "person" || part.type === "code") return { label: WORDS_OF[part.type] };
  const name = nameOf(part);
  return name === null ? { label: LINK_SENTENCE_COPY.removed[part.type], missing: true } : { label: name };
}

/** Which parts of a link a sentence lists, by their place in it: the setups of a fan-out, what a wait waits for left out. */
export function whoOf(link: BuildLink): number[] {
  const all = link.parts.map((_, at) => at);
  if (link.kind === "each") return all.filter((at) => link.parts[at].type === "agent" || link.parts[at].type === "custom");
  if (link.kind === "waits") return all.length > 1 ? all.slice(0, -1) : all;
  if (link.kind === "custom") return all.filter((at) => link.parts[at].type !== "custom");
  return all;
}
/** The step that started a fan-out, by its place. */
const starterOf = (link: BuildLink): number => link.parts.findIndex((part) => part.type === "step");

type ChipBit = Extract<Bit, { chip: ChipSlot }>;

/** Each thing a list names, with "and" or "or" before the last. */
const joined = (named: readonly Bit[][], last: string): Bit[] => named.flatMap((bits, at): Bit[] => (at === 0 ? bits : [{ text: at === named.length - 1 ? ` ${last} ` : ", " }, ...bits]));

/** What a list names: sessions next to each other are one thing, "Sessions 4, 5 and 6", in the order of their numbers. */
function namedIn(link: BuildLink, who: readonly number[], numberOf: LinkSentence["numberOf"], chip: (at: number) => ChipBit): Bit[][] {
  const runs: { at: number; number?: number }[][] = [];
  for (const at of who) {
    const part = link.parts[at];
    const number = part.type === "session" ? numberOf(part.key) : undefined;
    const last = runs[runs.length - 1];
    if (number !== undefined && last?.[0].number !== undefined) last.push({ at, number });
    else runs.push([{ at, number }]);
  }
  return runs.map((run) => {
    if (run.length === 1) return [chip(run[0].at)];
    const inOrder = [...run].sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
    const numbers = inOrder.map(({ at, number }): Bit[] => {
      const whole = chip(at);
      return [{ ...whole, label: String(number), name: whole.label }];
    });
    return [{ text: `${LINK_SENTENCE_COPY.sessions} ` }, ...joined(numbers, "and")];
  });
}

/** The link's own sentence, then where its work came together. */
export function linkBits(link: BuildLink, { builder = false, nameOf, numberOf, where: saysWhere = true }: LinkSentence): Bit[] {
  const chip = (at: number, slot: ChipSlot = `who:${at}`): ChipBit => ({ chip: slot, ...partLabel(link.parts[at], nameOf) });
  const recorded = link.intent !== "set_up";
  const who = whoOf(link);
  const named = namedIn(link, who, numberOf, chip);
  const list = (none: string, last = "and"): Bit[] => (who.length > 0 ? [...joined(named, last), ...(builder ? [{ text: " " }, { chip: "add", label: LINK_SENTENCE_COPY.add, missing: true } as Bit] : [])] : builder ? [{ chip: "add", label: none, missing: true }] : []);
  const stops = (link.what ? /s$/i.test(link.what) : who.length !== 1) ? "stop" : "stops";
  const limit: Bit[] = link.limit ? [{ text: `${link.until ? "," : ""} and ${stops} after ` }, { chip: "limit", label: limitWords(link.limit) }] : [];
  /** "Their work came together in Step 14." */
  const together = (lead: string): Bit[] => {
    if (!saysWhere) return [];
    if (link.joinedIn === "not_applicable") return [{ text: ` ${LINK_SENTENCE_COPY.separate}` }];
    if (typeof link.joinedIn === "object") return [{ text: ` ${lead} ` }, { chip: "by", ...partLabel({ type: "step", node: link.joinedIn.node }, nameOf) }, { text: "." }];
    return builder ? [{ text: ` ${lead} ` }, { chip: "by", label: link.joinedIn === "not_recorded" ? TEAM_WORK_COPY.notRecorded.toLowerCase() : LINK_SENTENCE_COPY.chooseWhere, missing: true }, { text: "." }] : [];
  };
  switch (link.kind) {
    case "repeats": {
      const until = link.until ? ` until ${link.until}` : "";
      const steps = list(LINK_SENTENCE_COPY.chooseSteps);
      const name = linkName(link) ?? LINK_COPY.stepsRepeat;
      // "Reviews repeat in Step 15 and Step 16"; with nothing said to repeat, the steps are what does.
      if (link.what || steps.length === 0) return [{ text: steps.length > 0 ? `${name} in ` : name }, ...steps, { text: until }, ...limit, { text: "." }];
      return [...steps, { text: `${who.length === 1 ? " repeats" : " repeat"}${until}` }, ...limit, { text: "." }];
    }
    case "parallel":
      return [...list(LINK_SENTENCE_COPY.chooseSessions), { text: `${recorded ? "" : who.length === 1 ? " is set up to" : " are set up to"} ${recorded ? "ran" : "run"} beside each other.` }, ...together("Their work came together in")];
    case "each": {
      const at = starterOf(link);
      const by: Bit = at < 0 ? { chip: "from", label: LINK_SENTENCE_COPY.chooseStep, missing: true } : chip(at, "from");
      const setups = who.length > 0 ? joined(named, "or") : [{ text: "agent" }];
      return [...(at < 0 && !builder ? [{ text: "A step" }] : [by]), { text: recorded ? " started one " : " is set up to start one " }, ...setups, { text: " for each task." }, ...together(recorded ? "Their replies were combined in" : "Their replies are combined in")];
    }
    case "waits": {
      const to = link.parts.length > 1 ? chip(link.parts.length - 1, "to") : ({ chip: "to", label: TEAM_WORK_COPY.chooseWho, missing: true } as Bit);
      if (!builder && link.parts.length < 2) return [];
      return [...list(TEAM_WORK_COPY.chooseWho), { text: recorded ? " waited for " : who.length === 1 ? " waits for " : " wait for " }, to, { text: "." }];
    }
    case "combines": {
      const where = together(`${who.length === 1 ? (recorded ? "was" : "is") : recorded ? "were" : "are"} combined in`);
      return where.length > 0 && link.joinedIn !== "not_applicable" ? [...list(TEAM_WORK_COPY.chooseWho), ...where] : [...list(TEAM_WORK_COPY.chooseWho), { text: `${recorded ? " were" : " are"} combined.` }];
    }
    case "custom": {
      const said = link.parts.flatMap((part) => (part.type === "custom" ? [part.text] : [])).join(" ");
      return said ? [{ text: /[.!?]$/.test(said) ? said : `${said}.` }] : [];
    }
  }
  // AG-08's other kinds, said by its own sentences.
  if (!(LINK_KINDS as readonly string[]).includes(link.kind)) return [];
  const part = (at: number): LinkPart | undefined => (link.parts[at] ? { agent: String(at) } : undefined);
  const said = sentenceOf(
    { kind: link.kind as LinkKind, from: part(0), to: part(1), who: link.parts.map((_, at) => ({ agent: String(at) })), ...(link.limit ? { limit: link.limit } : null) },
    { nameOf: (at) => partLabel(link.parts[Number(at)], nameOf).label, reader: !builder },
  );
  return said ?? [];
}

/* ── editing ── */

export const sameLinkPart = (a: BuildLinkPart, b: BuildLinkPart): boolean => a.type === b.type && ("node" in a && "node" in b ? a.node === b.node : "key" in a && "key" in b ? a.key === b.key : "text" in a && "text" in b ? a.text === b.text : true);

/** The part a chip stands for. `by` is where the work came together. */
export function partAt(link: BuildLink, slot: ChipSlot): BuildLinkPart | null {
  if (slot === "by") return typeof link.joinedIn === "object" ? { type: "step", node: link.joinedIn.node } : null;
  if (slot === "from") return link.parts[link.kind === "each" ? starterOf(link) : 0] ?? null;
  if (slot === "to") return (link.kind === "waits" ? (link.parts.length > 1 ? link.parts[link.parts.length - 1] : undefined) : link.parts[1]) ?? null;
  return slot.startsWith("who:") ? (link.parts[Number(slot.slice(4))] ?? null) : null;
}

/** The link with this part in a chip's place; null takes it out. A part is only ever in a list once. */
export function withLinkPart(link: BuildLink, slot: ChipSlot, part: BuildLinkPart | null): BuildLink {
  const put = (at: number): BuildLink => {
    const others = link.parts.filter((other, index) => index !== at);
    if (part && others.some((other) => sameLinkPart(other, part))) return link;
    return { ...link, parts: part ? link.parts.map((other, index) => (index === at ? part : other)) : others };
  };
  const add = (at: number): BuildLink => (part && !link.parts.some((other) => sameLinkPart(other, part)) ? { ...link, parts: [...link.parts.slice(0, at), part, ...link.parts.slice(at)] } : link);
  if (slot === "by") {
    const { joinedIn: _was, ...rest } = link;
    return part?.type === "step" || part?.type === "agent" ? { ...rest, joinedIn: { node: part.node } } : rest;
  }
  if (slot === "from" && link.kind === "each") return starterOf(link) < 0 ? add(0) : put(starterOf(link));
  if (slot === "to" && link.kind === "waits") return link.parts.length > 1 ? put(link.parts.length - 1) : add(link.parts.length);
  // Someone else who waits goes before what is waited for.
  if (slot === "add") return add(link.kind === "waits" && link.parts.length > 1 ? link.parts.length - 1 : link.parts.length);
  if (slot === "from" || slot === "to") return link.parts[slot === "from" ? 0 : 1] ? put(slot === "from" ? 0 : 1) : add(link.parts.length);
  return slot.startsWith("who:") ? put(Number(slot.slice(4))) : link;
}

/** A new sentence, about the pieces it was started from where it can be about them. It is what the builder said happened. */
export function newBuildLink(id: string, kind: BuildLinkStart, about: readonly BuildLinkPart[] = []): BuildLink {
  const takes: Record<BuildLinkStart, readonly BuildLinkPart["type"][]> = { repeats: ["step"], parallel: ["session"], each: ["step"], waits: ["step", "session", "agent"], combines: ["step", "session", "agent"], custom: ["step", "session", "agent"] };
  const parts = about.filter((part) => takes[kind].includes(part.type));
  return { id, kind, parts: kind === "each" ? parts.slice(0, 1) : parts, source: "you_said", intent: "recorded" };
}

/** Whether a sentence says enough to keep: what it is about, and what it says of it. */
export function saysEnough(link: BuildLink): boolean {
  if (link.kind === "parallel" || link.kind === "waits") return link.parts.length > 1;
  if (link.kind === "custom") return link.parts.some((part) => part.type === "custom" && part.text.trim());
  if (link.kind === "each") return starterOf(link) >= 0;
  return link.parts.length > 0;
}

export const startLabel = (kind: BuildLinkStart): string => LINK_SENTENCE_COPY.starts[kind];
