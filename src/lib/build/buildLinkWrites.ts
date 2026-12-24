/* LP-04: the one writer of the build's links (`builds.making.links`, read by `buildLinks.ts`). The changes are pure and take `making` as
   it stands; the functions at the end put one through the build's write queue (`patchMaking`).

   SESSIONS THAT RAN BESIDE EACH OTHER are said in two places: the link, and each member's own `parallelWith` (CA-05). Both are written in
   one step, whichever one the builder changes, so they never disagree. A link that says "set up to" is a design: it changes no session's
   facts. Every typed word goes through the redaction, and is kept as the text it is. */

import type { Json } from "@/integrations/supabase/types";
import { redactSecrets } from "@/lib/secrets/scan";

import { besidePairs, buildLinksOf, sessionsOfLink, storedLinksOf, RULE_LINES, type BuildLink, type BuildLinkPart, type LinkCounts } from "./buildLinks";
import { withAnswered } from "./linkProposals";
import { patchMaking, sessionsMetaOf, type SessionMeta } from "./making";
import { extrasOf, togetherChanges, withExtras } from "./sessionFacts";

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);

export const LINK_LINE_MAX = 240;
export const LINK_PARTS_MAX = 100;
export const LINK_TASKS_MAX = 1000;

/** What this file writes of a link. Anything else a stored one holds is kept as it is. */
const WRITES = ["id", "kind", "parts", "what", "until", "limit", "rule", "rule_from", "definition", "counts", "tasks", "joined_in", "source", "source_session", "intent"] as const;

const line = (value: string | undefined): string => redactSecrets(value ?? "").replace(/\s+/g, " ").trim().slice(0, LINK_LINE_MAX).trim();
const some = <T extends object>(value: T): T | null => (Object.keys(value).length > 0 ? value : null);

function storedPart(part: BuildLinkPart): Raw[] {
  if (part.type !== "custom") return [{ ...part }];
  const text = line(part.text);
  return text ? [{ type: "custom", text }] : [];
}
const storedCounts = ({ reported, included, atOnce }: LinkCounts): Raw => ({ ...(reported !== undefined ? { reported } : null), ...(included !== undefined ? { included } : null), ...(atOnce !== undefined ? { at_once: atOnce } : null) });

/** A link as it is stored, over what was stored before. `what` belongs to a loop: on any other kind it is not written. */
export function storedLink(link: BuildLink, before: Raw = {}): Raw {
  const kept = Object.fromEntries(Object.entries(before).filter(([key]) => !(WRITES as readonly string[]).includes(key)));
  const [what, until] = [link.kind === "repeats" ? line(link.what) : "", line(link.until)];
  const rule = some(Object.fromEntries(RULE_LINES.flatMap((key) => (line(link.rule?.[key]) ? [[key, line(link.rule?.[key])]] : []))));
  const counts = some(storedCounts(link.counts ?? {}));
  const tasks = Array.isArray(link.tasks) ? link.tasks.map(line).filter(Boolean).slice(0, LINK_TASKS_MAX) : link.tasks;
  return {
    ...kept, id: link.id, kind: link.kind, parts: link.parts.slice(0, LINK_PARTS_MAX).flatMap(storedPart),
    ...(what ? { what } : null),
    ...(until ? { until } : null),
    ...(link.limit ? { limit: { ...link.limit } } : null),
    ...(rule ? { rule } : null),
    ...(link.definition ? { definition: { ...link.definition } } : null),
    ...(link.ruleFrom ? { rule_from: { ...link.ruleFrom } } : null),
    ...(counts ? { counts } : null),
    ...(tasks?.length ? { tasks } : null),
    ...(link.joinedIn ? { joined_in: typeof link.joinedIn === "object" ? link.joinedIn.node : link.joinedIn } : null),
    ...(link.source ? { source: link.source } : null),
    ...(link.sourceSession ? { source_session: link.sourceSession } : null),
    ...(link.intent ? { intent: link.intent } : null),
  };
}

/* ── changes to `making` ── */

/** What a session's entry starts as where it has none, so its facts have somewhere to go. Null: the session is not in the build. */
export type EntryFor = (key: string) => SessionMeta | null;

/** Whether a link says these sessions did run at the same time. A design does not. */
const ranBeside = (link: BuildLink | undefined): link is BuildLink => link?.kind === "parallel" && link.intent !== "set_up";

/** The sessions' entries with who ran beside whom as `pairs` has it; only the ones that change are written. */
function withPairs(making: Raw, change: (pairs: Map<string, Set<string>>) => void, entryFor: EntryFor): Raw {
  const entries: Record<string, SessionMeta> = { ...sessionsMetaOf(making) };
  const pairs = besidePairs(making);
  change(pairs);
  let changed = false;
  for (const [key, beside] of pairs) {
    const entry = entries[key] ?? entryFor(key);
    const was = entry?.parallelWith ?? [];
    // A key the pairs do not know (a session taken out of the build) stays where it was written.
    const next = [...was.filter((other) => beside.has(other) || !pairs.has(other)), ...[...beside].filter((other) => !was.includes(other))];
    if (!entry || (next.length === was.length && next.every((other) => was.includes(other)))) continue;
    entries[key] = withExtras(entry, { ...extrasOf(entry), parallelWith: next });
    changed = true;
  }
  return changed ? { ...making, sessions_meta: entries } : making;
}

const setPair = (pairs: Map<string, Set<string>>, a: string, b: string, on: boolean) => {
  for (const [key, other] of [[a, b], [b, a]]) {
    const beside = pairs.get(key) ?? new Set<string>();
    if (on) beside.add(other);
    else beside.delete(other);
    pairs.set(key, beside);
  }
};
const eachPair = (keys: readonly string[], run: (a: string, b: string) => void) => keys.forEach((a, at) => keys.slice(at + 1).forEach((b) => run(a, b)));

const rawLinks = (making: Raw): unknown[] => (Array.isArray(making.links) ? making.links : []);
const idOf = (raw: unknown): string => (isRecord(raw) && typeof raw.id === "string" ? raw.id.trim() : "");
const withRaw = (making: Raw, links: unknown[]): Raw => {
  const { links: _was, ...rest } = making;
  return links.length > 0 ? { ...rest, links } : rest;
};

const nobody: EntryFor = () => null;

/** The facts of the sessions a link held and now holds, so each says who it ran beside. A pair another link still says is not taken off. */
function factsAfter(making: Raw, was: BuildLink | undefined, now: BuildLink | null, entryFor: EntryFor): Raw {
  const [before, after] = [ranBeside(was) ? sessionsOfLink(was) : [], now && ranBeside(now) ? sessionsOfLink(now) : []];
  if (before.length === 0 && after.length === 0) return making;
  const others = storedLinksOf(making).filter((link) => link.id !== now?.id && link.id !== was?.id && ranBeside(link)).map(sessionsOfLink);
  return withPairs(making, (pairs) => {
    eachPair(before, (a, b) => {
      if (!(after.includes(a) && after.includes(b)) && !others.some((group) => group.includes(a) && group.includes(b))) setPair(pairs, a, b, false);
    });
    eachPair(after, (a, b) => setPair(pairs, a, b, true));
  }, entryFor);
}

/** `making` with this link put in, over the one with its id. */
export function withLink(making: Raw, link: BuildLink, entryFor: EntryFor = nobody): Raw {
  const was = buildLinksOf(making).find((one) => one.id === link.id);
  const links = rawLinks(making);
  const at = links.findIndex((raw) => idOf(raw) === link.id);
  // A group read from the sessions' facts is stored once the builder changes something about it, under the id it already has.
  const next = at < 0 ? [...links, storedLink(link)] : links.map((raw, index) => (index === at ? storedLink(link, raw as Raw) : raw));
  return factsAfter(withRaw(making, next), was, link, entryFor);
}

/** `making` without this link: no piece is touched. A group of sessions goes from their facts too, or they would say it again. */
export function withoutLink(making: Raw, id: string): Raw {
  const was = buildLinksOf(making).find((one) => one.id === id);
  return was ? factsAfter(withRaw(making, rawLinks(making).filter((raw) => idOf(raw) !== id)), was, null, nobody) : making;
}

/** "Ran beside" in one session's own details: the pairing written on both sides, and the links that hold it changed with it. */
export function withTogether(making: Raw, key: string, next: readonly string[], entryFor: EntryFor = nobody): Raw {
  const changes = togetherChanges(Object.fromEntries(Object.entries(sessionsMetaOf(making)).map(([other, meta]) => [other, meta.parallelWith])), key, next);
  const entries: Record<string, SessionMeta> = { ...sessionsMetaOf(making) };
  for (const [other, parallelWith] of Object.entries(changes)) {
    const entry = entries[other] ?? entryFor(other);
    if (entry) entries[other] = withExtras(entry, { ...extrasOf(entry), parallelWith });
  }
  const links = rawLinks(making).flatMap((raw) => {
    const link = storedLinksOf({ links: [raw] })[0];
    if (!ranBeside(link)) return [raw];
    const members = sessionsOfLink(link);
    const others = members.filter((member) => member !== key);
    const all = others.length > 0 && others.every((member) => next.includes(member));
    if (members.includes(key) === all) return [raw];
    // It ran beside every one of them: it joins the group. It no longer did: it leaves, and one session on its own is no group.
    if (all) return [storedLink({ ...link, parts: [...link.parts, { type: "session", key }] }, raw as Raw)];
    return others.length > 1 ? [storedLink({ ...link, parts: link.parts.filter((part) => part.type !== "session" || part.key !== key) }, raw as Raw)] : [];
  });
  return { ...withRaw(making, links), ...(Object.keys(changes).length > 0 ? { sessions_meta: entries } : null) };
}

/* ── LP-07: proposals ── */

/** `making` with a proposal grouped: its link and the sentences written beside it, and that it was answered. */
export const withProposal = (making: Raw, links: readonly BuildLink[], answered: string, entryFor: EntryFor = nobody): Raw => withAnswered(links.reduce((now, link) => withLink(now, link, entryFor), making), answered);

/* ── copies ── */

/** Where a piece went in a copy: its new id or key, or null when it did not come along. */
export interface CameAlong {
  node: (id: string) => string | null;
  session: (key: string) => string | null;
}

/**
 * The links to write on a copy: the ones whose parts all came along, pointing at the copies. Where the work came together, and the piece
 * that holds the design, and the file its lines were read from, are left out when they stayed behind.
 */
export function linksForCopy(making: unknown, came: CameAlong, newId?: () => string): Json[] {
  return buildLinksOf(making).flatMap(({ fromFacts: _facts, ...link }) => {
    const parts = link.parts.flatMap((part): BuildLinkPart[] => {
      if (part.type === "session") return [came.session(part.key)].flatMap((key) => (key ? [{ ...part, key }] : []));
      if (part.type === "step" || part.type === "agent") return [came.node(part.node)].flatMap((node) => (node ? [{ ...part, node }] : []));
      return [part];
    });
    // One that names no piece has nothing to come along with.
    if (parts.length < link.parts.length || !parts.some((part) => "node" in part || "key" in part)) return [];
    const { joinedIn, definition, ruleFrom, sourceSession, ...rest } = link;
    const joined = typeof joinedIn === "object" ? came.node(joinedIn.node) : null;
    const design = definition ? came.node(definition.node) : null;
    const read = ruleFrom ? came.node(ruleFrom.node) : null;
    const from = sourceSession ? came.session(sourceSession) : null;
    const copy: BuildLink = {
      ...rest, id: newId?.() ?? link.id, parts,
      ...(typeof joinedIn === "string" ? { joinedIn } : joined ? { joinedIn: { node: joined } } : null),
      ...(definition && design ? { definition: { ...definition, node: design } } : null),
      ...(ruleFrom && read ? { ruleFrom: { ...ruleFrom, node: read } } : null),
      ...(from ? { sourceSession: from } : null),
    };
    return [storedLink(copy) as Json];
  });
}

/* ── through the write queue ── */

/** What `patchMaking` lays over `making`: a key that went is written as an empty one, never left as it was. */
const whole = (before: Raw, after: Raw): Raw | null => (before === after ? null : { ...after, ...("links" in before && !("links" in after) ? { links: [] } : null) });

export const saveBuildLink = (buildId: string, link: BuildLink, entryFor?: EntryFor): Promise<Raw> => patchMaking(buildId, (making) => whole(making, withLink(making, link, entryFor)));
export const removeBuildLink = (buildId: string, id: string): Promise<Raw> => patchMaking(buildId, (making) => whole(making, withoutLink(making, id)));
export const setSessionsTogether = (buildId: string, key: string, next: readonly string[], entryFor?: EntryFor): Promise<Raw> => patchMaking(buildId, (making) => whole(making, withTogether(making, key, next, entryFor)));
export const saveProposal = (buildId: string, links: readonly BuildLink[], answered: string, entryFor?: EntryFor): Promise<Raw> => patchMaking(buildId, (making) => whole(making, withProposal(making, links, answered, entryFor)));
/** Not now: no link, no session and no step is written, only that it was asked. */
export const dismissProposal = (buildId: string, answered: string): Promise<Raw> => patchMaking(buildId, (making) => whole(making, withAnswered(making, answered)));
/** Links that came with a copy, after the ones the build has. */
export const addCopiedLinks = (buildId: string, links: readonly Json[]): Promise<unknown> => (links.length === 0 ? Promise.resolve() : patchMaking(buildId, (making) => ({ links: [...rawLinks(making), ...links] })));

