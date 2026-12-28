/* RE-02: what is open in a breakdown. Worked out each time and never stored, so nothing can claim to be finished. PURE.
 *
 * Without a document, the two kinds that read one are left out: no step exists yet for a home to name. */
import { subjectsFor } from "./kinds.ts";
import type { Breakdown, Detail, Subject } from "./types.ts";

/** In the order they are worked on. */
export const OPEN_KINDS = [
  "unit_unread",
  "unit_changed",
  "subject_no_detail",
  "unit_no_detail",
  "detail_against",
  "detail_worked_out",
  "question_unanswered",
  "detail_no_home",
  "home_not_held",
  "exact_not_in_home",
] as const;
export type OpenKind = (typeof OPEN_KINDS)[number];

export interface OpenItem {
  kind: OpenKind;
  /** The unit's, detail's or question's key. For a subject with no detail, the subject. */
  key: string;
  /** For a subject with no detail: where. */
  area?: string;
  /** For an exact value: which of the detail's, counting from 0. Never the value. */
  missing?: number[];
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** Names that say how a value is known or found, not what it says. */
const NOT_CONTENT = new Set(["key", "kind", "role", "order", "source", "source_ref", "details", "worked_from", "requested_by", "variant"]);

function valuesOf(value: unknown, out: string[]): void {
  if (typeof value === "string") out.push(value);
  else if (typeof value === "number" || typeof value === "boolean") out.push(String(value));
  else if (Array.isArray(value)) for (const item of value) valuesOf(item, out);
  else if (isObj(value)) for (const [name, item] of Object.entries(value)) if (!NOT_CONTENT.has(name)) valuesOf(item, out);
}

/** Between two values, so nothing is found across them. */
const BREAK = "\u0000";
const textOf = (value: unknown): string => {
  const out: string[] = [];
  valuesOf(value, out);
  return plain(out.join(BREAK));
};

/** What each step or piece holds, by key, already in plain form. A piece answers with the whole step it is in: they are read together. */
export type Homes = Map<string, string>;

export function homesOf(document: unknown): Homes {
  const homes: Homes = new Map();
  const add = (key: unknown, text: string) => {
    if (typeof key === "string" && !homes.has(key)) homes.set(key, text);
  };
  // Everything with a key inside `value` answers with `text`, or with its own when none is given.
  const within = (value: unknown, text?: string): void => {
    if (Array.isArray(value)) for (const item of value) within(item, text);
    else if (isObj(value)) {
      add(value.key, text ?? textOf(value));
      for (const item of Object.values(value)) if (typeof item === "object") within(item, text);
    }
  };
  if (!isObj(document)) return homes;
  const { sessions, result, ...rest } = document;
  const listed = Array.isArray(sessions) ? sessions.filter(isObj) : [];
  // Steps first: a step's key is never taken by something inside another.
  for (const session of listed) {
    for (const step of Array.isArray(session.steps) ? session.steps : []) if (isObj(step)) add(step.key, textOf(step));
  }
  for (const session of listed) {
    // Not the session's own key: a stored draft doesn't keep it, so a detail placed there would be lost.
    const { steps, key: _key, ...around } = session;
    for (const step of Array.isArray(steps) ? steps : []) if (isObj(step)) within(step, homes.get(step.key as string));
    within(around, textOf(around));
  }
  within(rest);
  // The finished thing's own summary has no key in the document. It is "result", as it is on a stored draft.
  if (result !== undefined) add("result", textOf(result));
  return homes;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const plain = (text: string) =>
  text
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/\s+/g, " ")
    .replace(/#[0-9a-f]{3,8}(?![0-9a-z])/gi, (colour) => colour.toLowerCase());

/** What may follow a number and leave it that number: "25" is in "25th", "5" is in "5s". */
const AFTER_A_NUMBER = "(?:st|nd|rd|th|px|pt|rem|em|ms|s|x|k|m|am|pm|cm|mm|kg|g)(?!\\w)";

/** True when the value is there on its own: "0.2" isn't in "0.25", "5%" isn't in "25%", "10" isn't in "10,000". Spaces, curly quotes
 * and the case of a hex colour don't matter. Everything else does. */
export function holdsExact(text: string, value: string): boolean {
  return holdsPlain(plain(text), value);
}

function holdsPlain(text: string, value: string): boolean {
  const wanted = plain(value).trim();
  if (!wanted) return true;
  const before = /^\w/.test(wanted) ? `(?<!\\w|\\d\\.${/^\d{3}(?!\d)/.test(wanted) ? "|\\d," : ""})` : "";
  const after = /\d$/.test(wanted)
    ? `(?:(?!\\w)|(?=${AFTER_A_NUMBER}))(?!\\.\\d|,\\d{3}(?!\\d))`
    : /\w$/.test(wanted) ? "(?!\\w)" : "";
  return new RegExp(before + escape(wanted) + after).test(text);
}

/** Which of a detail's exact values its home doesn't hold, by number. Empty when they are all there. */
export function missingExact(detail: Detail, homes: Homes): number[] {
  const text = detail.home?.in ? homes.get(detail.home.in) : undefined;
  if (text === undefined) return [];
  return (detail.exact ?? []).flatMap((value, at) => (holdsPlain(text, value) ? [] : [at]));
}

/** Everything open, in the order it would be worked on. */
export function openItems(breakdown: Breakdown, document?: unknown): OpenItem[] {
  const found = new Map<OpenKind, OpenItem[]>(OPEN_KINDS.map((kind) => [kind, []]));
  const open = (kind: OpenKind, key: string, more: Partial<OpenItem> = {}) => found.get(kind)!.push({ kind, key, ...more });
  const areaOf = new Map(breakdown.units.map((unit) => [unit.key, unit.area]));

  const ledTo = new Set(breakdown.details.flatMap((detail) => detail.from));
  const areas = new Set<string>();
  for (const unit of breakdown.units) {
    if (unit.state === "set_aside") continue;
    areas.add(unit.area);
    if (unit.state === "unread") open("unit_unread", unit.key);
    else if ((unit.sha256 ?? null) !== (unit.read_sha256 ?? null)) open("unit_changed", unit.key);
    else if (!unit.nothing_here && !ledTo.has(unit.key)) open("unit_no_detail", unit.key);
  }

  const said = new Set<string>();
  const at = (subject: Subject, area: string) => `${subject}${BREAK}${area}`;
  for (const none of breakdown.none) said.add(at(none.subject, none.area));
  for (const detail of breakdown.details) {
    for (const unit of detail.from) if (areaOf.has(unit)) said.add(at(detail.subject, areaOf.get(unit)!));
  }
  for (const area of areas) {
    for (const subject of subjectsFor(breakdown.kind)) if (!said.has(at(subject, area))) open("subject_no_detail", subject, { area });
  }

  const asked = new Set(breakdown.questions.flatMap((question) => question.details));
  const homes = document === undefined ? null : homesOf(document);
  for (const detail of breakdown.details) {
    if (detail.against?.length && !detail.decided) open("detail_against", detail.key);
    if (detail.known === "worked_out" && !asked.has(detail.key)) open("detail_worked_out", detail.key);
    const home = detail.home;
    if (!home) {
      open("detail_no_home", detail.key);
      continue;
    }
    if (!homes || home.how === "not_needed") continue;
    if (home.how === "kept_back") {
      // Its step says something was left out. What it was is never looked for.
      if (home.in && !homes.has(home.in)) open("home_not_held", detail.key);
      continue;
    }
    if (!home.in || !homes.has(home.in)) {
      open("home_not_held", detail.key);
      continue;
    }
    const missing = missingExact(detail, homes);
    if (missing.length) open("exact_not_in_home", detail.key, { missing });
  }
  for (const question of breakdown.questions) if (!question.answer) open("question_unanswered", question.key);

  return OPEN_KINDS.flatMap((kind) => found.get(kind)!);
}

/** How many of each kind, for the kinds there are any of. */
export function countOpen(items: OpenItem[]): Partial<Record<OpenKind, number>> {
  const counts: Partial<Record<OpenKind, number>> = {};
  for (const item of items) counts[item.kind] = (counts[item.kind] ?? 0) + 1;
  return counts;
}
