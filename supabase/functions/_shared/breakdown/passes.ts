/* RE-03: which pass comes next. The order is the README's: list everything, read it for each subject, settle what disagrees, ask
 * the builder, give every detail a place, write. PURE: from what is recorded, never from what a project says. */
import { subjectsFor } from "./kinds.ts";
import { type OpenItem, openItems } from "./open.ts";
import { type Breakdown, type OutputKind, SUBJECTS, type Subject } from "./types.ts";
import { FORMAT_FILES } from "../format/files.ts";

export type Stage = "list" | "read" | "again" | "differences" | "questions" | "plan" | "write";

interface PassText {
  /** The file its section is in, when that isn't from-output.md. */
  file?: string;
  title: string;
  section: string;
  record: string;
  done: string;
}
interface Method {
  version: number;
  /** The last three are done after the draft is stored. They are named, never lent, and nothing about them is kept (RE-07). */
  passes: Record<Stage | "read_through" | "copy" | "last", PassText>;
  subjects: Record<Subject, { title: string; section: string }>;
  kinds: Record<OutputKind, { title: string; units: string; first: Subject[]; skip: Subject[] }>;
}
/** passes.json, the published data every pass is made from. */
export const METHOD = JSON.parse(FORMAT_FILES["passes.json"]) as Method;

/** A pass as it was stored: lent, or done. One whose time ran out isn't here. */
export interface StoredPass {
  id: string;
  stage: Stage;
  subject?: Subject | null;
  area?: string | null;
  units: string[];
  /** For a reading pass: each unit read in it, with its sha256 then. */
  read_units: Record<string, string>;
  done: boolean;
}

/** One breakdown as the database returns it. */
export interface StoredBreakdown extends Omit<Breakdown, "none"> {
  passes: StoredPass[];
  build_id?: string | null;
}

export interface Pass {
  stage: Stage;
  subject?: Subject;
  area?: string;
  /** What to read. */
  units: string[];
  /** The details or questions it is about. */
  about: string[];
}

export interface Next {
  passes: Pass[];
  /** Passes still to do, these included. More can come from what they find. */
  left: number;
  /** Only reading passes are done side by side. */
  beside: boolean;
}

/** Small enough to be read to the end in one go, in a chat app's turn too. */
export const MAX_PASS_UNITS = 30;
/** Their keys and names, so the pass stays under 24,000 characters with its instructions. */
const MAX_PASS_UNIT_CHARS = 12_000;
/** Keys of details or questions named in one pass. The rest are in openbuilds_check_breakdown. */
export const MAX_PASS_ABOUT = 100;

function chunks(units: Breakdown["units"]): string[][] {
  const out: string[][] = [];
  let size = Infinity;
  for (const unit of units) {
    const chars = unit.key.length + unit.name.length + 8;
    if (size + chars > MAX_PASS_UNIT_CHARS || out[out.length - 1]?.length >= MAX_PASS_UNITS) {
      out.push([]);
      size = 0;
    }
    out[out.length - 1].push(unit.key);
    size += chars;
  }
  return out;
}

const subjectOrder = (kind: OutputKind): Subject[] => {
  const wanted = subjectsFor(kind);
  const { first } = METHOD.kinds[kind];
  return [...first.filter((s) => wanted.includes(s)), ...SUBJECTS.filter((s) => wanted.includes(s) && !first.includes(s))];
};

/** Each area and subject still to be read, with its units: never read for that subject, or changed since. */
function toRead(b: StoredBreakdown): Pass[] {
  const areas = new Map<string, Breakdown["units"]>();
  for (const unit of b.units) if (unit.state !== "set_aside") areas.set(unit.area, [...(areas.get(unit.area) ?? []), unit]);
  const covered = new Map<Subject, Map<string, Set<string>>>();
  for (const pass of b.passes) {
    if (!pass.done || pass.stage !== "read" || !pass.subject) continue;
    const of = covered.get(pass.subject) ?? new Map<string, Set<string>>();
    covered.set(pass.subject, of);
    for (const [key, sha] of Object.entries(pass.read_units)) of.set(key, (of.get(key) ?? new Set()).add(sha));
  }
  const passes: Pass[] = [];
  for (const [area, units] of areas) {
    for (const subject of subjectOrder(b.kind)) {
      const left = units.filter((unit) => !covered.get(subject)?.get(unit.key)?.has(unit.sha256 ?? ""));
      for (const some of chunks(left)) passes.push({ stage: "read", subject, area, units: some, about: [] });
    }
  }
  return passes;
}

/** Everything open, with the subjects an area hasn't been read for. */
export function openIn(b: StoredBreakdown, document?: unknown): OpenItem[] {
  const unread = toRead(b);
  const at = (subject: string, area: string) => `${subject}\n${area}`;
  const missing = new Set(unread.map((pass) => at(pass.subject!, pass.area!)));
  // A done pass found a detail or said there was none, so once nothing is left to read the subject has been answered.
  const none = b.passes.flatMap((p) => (p.done && p.stage === "read" && !missing.has(at(p.subject!, p.area!)) ? [{ subject: p.subject!, area: p.area! }] : []));
  const items = openItems({ ...b, none }, document);
  const said = new Set(items.flatMap((item) => (item.kind === "subject_no_detail" ? [at(item.key, item.area!)] : [])));
  const more: OpenItem[] = [];
  for (const pass of unread) {
    const key = at(pass.subject!, pass.area!);
    if (said.has(key)) continue;
    said.add(key);
    more.push({ kind: "subject_no_detail", key: pass.subject!, area: pass.area! });
  }
  const from = items.findIndex((item) => item.kind !== "unit_unread" && item.kind !== "unit_changed");
  return from < 0 ? [...items, ...more] : [...items.slice(0, from), ...more, ...items.slice(from)];
}

/** The next passes, in order. `document` is the draft as it is stored, once there is one. */
export function nextPasses(b: StoredBreakdown, document?: unknown): Next {
  const done = (stage: Stage) => b.passes.filter((p) => p.done && p.stage === stage).length;
  const items = openIn(b, document);
  const keys = (...kinds: OpenItem["kind"][]) => items.filter((item) => kinds.includes(item.kind)).map((item) => item.key);
  const one = (stage: Stage, about: string[] = []): Pass => ({ stage, units: [], about: about.slice(0, MAX_PASS_ABOUT) });

  const listed = b.units.length > 0 && done("list") > 0;
  const reads = listed ? toRead(b) : [];
  // Read, and led nowhere. Only asked once every subject has been, since another may have used it.
  const nowhere = new Set(keys("unit_no_detail"));
  const again = chunks(b.units.filter((unit) => nowhere.has(unit.key))).map((units): Pass => ({ stage: "again", units, about: [] }));

  const rest: Pass[] = [];
  const against = keys("detail_against");
  if (!done("differences") || against.length) rest.push(one("differences", against));
  const unasked = keys("detail_worked_out");
  if (!done("questions") || unasked.length) rest.push(one("questions", [...unasked, ...keys("question_unanswered")]));
  const homeless = keys("detail_no_home");
  if (!done("plan") || homeless.length) rest.push(one("plan", homeless));
  // Asked, and not answered: once more before the writing. After that the builder can say to leave it.
  const unanswered = keys("question_unanswered");
  if (rest.length === 0 && unanswered.length && done("questions") < 2) rest.push(one("questions", unanswered));
  const unheld = keys("home_not_held", "exact_not_in_home");
  if (!b.build_id || unheld.length) rest.push(one("write", unheld));

  const waiting = [...(listed ? [] : [one("list")]), ...reads, ...(reads.length ? [] : again), ...rest];
  const first = waiting[0]?.stage;
  return {
    passes: first === "read" ? reads : waiting.slice(0, 1),
    left: waiting.length,
    beside: first === "read" && reads.length > 1,
  };
}
