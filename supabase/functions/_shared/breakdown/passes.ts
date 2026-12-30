/* RE-03: which pass comes next. The order is the README's: list everything, read it for each subject, settle what disagrees, ask
 * the builder, give every detail a place, write. PURE: from what is recorded, never from what a project says. */
import { subjectsFor } from "./kinds.ts";
import type { OpenItem } from "./open.ts";
import { chunks, openWith, type Pass, type Stage, stillToRead, type StoredBreakdown } from "./reading.ts";
import { type OutputKind, SUBJECTS, type Subject } from "./types.ts";
import { FORMAT_FILES } from "../format/files.ts";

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

export { MAX_PASS_UNITS, type Pass, type Stage, type StoredBreakdown, type StoredPass } from "./reading.ts";

export interface Next {
  passes: Pass[];
  /** Passes still to do, these included. More can come from what they find. */
  left: number;
  /** Only reading passes are done side by side. */
  beside: boolean;
}

/** Keys of details or questions named in one pass. The rest are in openbuilds_check_breakdown. */
export const MAX_PASS_ABOUT = 100;

const subjectOrder = (kind: OutputKind): Subject[] => {
  const wanted = subjectsFor(kind);
  const { first } = METHOD.kinds[kind];
  return [...first.filter((s) => wanted.includes(s)), ...SUBJECTS.filter((s) => wanted.includes(s) && !first.includes(s))];
};

/** Everything open, with the subjects an area hasn't been read for, in the method's order. */
export const openIn = (b: StoredBreakdown, document?: unknown): OpenItem[] => openWith(b, document, subjectOrder);
const toRead = (b: StoredBreakdown): Pass[] => stillToRead(b, subjectOrder);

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
