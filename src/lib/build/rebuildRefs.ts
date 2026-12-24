// rebuildRefs: comparing a source's payload with its copy's when the two name their own steps. Pure.
//
// forkBuild mints new step ids and points every reference in a copied payload at the copy's own steps (rewritePayload in fork.ts: a
// declared reference, one inside a list or an object, and `node:<id>`). Compared as stored, every linked step of an untouched copy
// reads as changed. So a source's reference is read through the pairs matchNodes made before it is compared, wherever it stands: any
// string that is a step's id, or `node:` and one. That is every string rewritePayload can rewrite.
//
//   - A reference to a step that has a pair reads as that pair: the same link is not a change, a link to another step is.
//   - A reference to a step the draft no longer has is a lost link. Losing it is not a change of its own (the removal is already
//     counted), whether the composer took it out of its list, cleared it, dropped its field or left it naming nothing.

import { canonicalJson } from "./layers";

/** The two sides a payload is read against. */
export interface RefPairs {
  /** Every step of the source. */
  sourceIds: ReadonlySet<string>;
  /** Every step of the draft. */
  draftIds: ReadonlySet<string>;
  /** Source step -> its pair in the draft. */
  draftBySource: ReadonlyMap<string, string>;
}

const PREFIX = "node:";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const isBlank = (value: unknown): boolean => value === undefined || value === null || (typeof value === "string" && value.trim() === "");

const idIn = (value: string): string => (value.startsWith(PREFIX) ? value.slice(PREFIX.length) : value);

/** The value names a source step the draft has no pair for. */
const isLost = (value: unknown, pairs: RefPairs): boolean => typeof value === "string" && pairs.sourceIds.has(idIn(value)) && !pairs.draftBySource.has(idIn(value));

/** A source step's id as its pair's; any other string as it is. */
function translated(value: string, pairs: RefPairs): string {
  const pair = pairs.draftBySource.get(idIn(value));
  return pair === undefined ? value : value.startsWith(PREFIX) ? `${PREFIX}${pair}` : pair;
}

/** What a lost link may read as in the draft: nothing, or an id that names no step there. */
const readsAsLost = (value: unknown, pairs: RefPairs): boolean => isBlank(value) || (typeof value === "string" && !pairs.draftIds.has(idIn(value)) && UUID.test(idIn(value)));

/**
 * The value is a lost link and nothing besides: the reference, an entry that holds one (`{ kind, node_id }`), or a list of only
 * those. It can be gone from the draft altogether.
 */
function isOnlyLostLinks(value: unknown, pairs: RefPairs): boolean {
  if (Array.isArray(value)) return value.length > 0 && value.every((item) => isOnlyLostLinks(item, pairs));
  if (isRecord(value)) return Object.values(value).some((item) => isLost(item, pairs) || (isRecord(item) && isOnlyLostLinks(item, pairs)));
  return isLost(value, pairs);
}

/** Whether `value` holds a lost link anywhere. */
export function holdsLostLink(value: unknown, pairs: RefPairs): boolean {
  if (Array.isArray(value)) return value.some((item) => holdsLostLink(item, pairs));
  if (isRecord(value)) return Object.values(value).some((item) => holdsLostLink(item, pairs));
  return isLost(value, pairs);
}

/** `before` (the source's) and `after` (the draft's) say the same, each naming its own steps. Neither side is changed. */
export function sameThroughPairs(before: unknown, after: unknown, pairs: RefPairs): boolean {
  if (isLost(before, pairs)) return readsAsLost(after, pairs);
  if (typeof before === "string" && typeof after === "string") return translated(before, pairs) === translated(after, pairs);
  if (Array.isArray(before) && (Array.isArray(after) || isBlank(after))) {
    const items = Array.isArray(after) ? after : [];
    let at = 0;
    for (const item of before) {
      if (at < items.length && sameThroughPairs(item, items[at], pairs)) at += 1;
      else if (!isOnlyLostLinks(item, pairs)) return false;
    }
    // An empty list and no list differ, as they did, unless the links that were in it are what went.
    return at === items.length && (Array.isArray(after) || before.length > 0);
  }
  if (isRecord(before) && isRecord(after))
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].every((key) => {
      // A key only one side has is a difference, unless the lost link was all it held.
      if (before[key] === undefined || after[key] === undefined) return before[key] === after[key] || isOnlyLostLinks(before[key], pairs);
      return sameThroughPairs(before[key], after[key], pairs);
    });
  if (isBlank(after) && isOnlyLostLinks(before, pairs)) return true;
  return canonicalJson(before) === canonicalJson(after);
}
