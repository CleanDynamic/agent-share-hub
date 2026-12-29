/* RE-03, RE-08: what of a project is still to be read, and so everything that is open. PURE, and without the method's text, so the
 * site can work it out without downloading the format's files. */
import { subjectsFor } from "./kinds.ts";
import { type OpenItem, openItems } from "./open.ts";
import type { Breakdown, OutputKind, Subject } from "./types.ts";

export type Stage = "list" | "read" | "again" | "differences" | "questions" | "plan" | "write";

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

type SubjectOrder = (kind: OutputKind) => Subject[];

/** Small enough to be read to the end in one go, in a chat app's turn too. */
export const MAX_PASS_UNITS = 30;
/** Their keys and names, so the pass stays under 24,000 characters with its instructions. */
const MAX_PASS_UNIT_CHARS = 12_000;
export function chunks(units: Breakdown["units"]): string[][] {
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

/** Each area and subject still to be read, with its units: never read for that subject, or changed since. */
export function stillToRead(b: StoredBreakdown, order: SubjectOrder = subjectsFor): Pass[] {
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
    for (const subject of order(b.kind)) {
      const left = units.filter((unit) => !covered.get(subject)?.get(unit.key)?.has(unit.sha256 ?? ""));
      for (const some of chunks(left)) passes.push({ stage: "read", subject, area, units: some, about: [] });
    }
  }
  return passes;
}

/** Everything open, with the subjects an area hasn't been read for. */
export function openWith(b: StoredBreakdown, document?: unknown, order: SubjectOrder = subjectsFor): OpenItem[] {
  const unread = stillToRead(b, order);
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
