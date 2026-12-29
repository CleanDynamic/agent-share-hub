/* RE-08: a breakdown in words, for Drafts. PURE: no React and no data access. Counts are counts, and nothing says how good or how
 * finished a breakdown is. A detail, a name or a question in one was written by an AI from someone's project: it is passed on as text. */
import { nestNodes } from "@/lib/build/nodes";
import { groupPlaces, stepGroups } from "@/lib/build/stepGroups";
import type { BuildNode } from "@/lib/build/types";
import type { DraftNodes, OpenedBreakdown } from "@/lib/breakdown/breakdowns";
import { keptHere } from "../../../../supabase/functions/_shared/breakdown/kept.ts";
import type { OpenItem, OpenKind } from "../../../../supabase/functions/_shared/breakdown/open.ts";
import { openWith } from "../../../../supabase/functions/_shared/breakdown/reading.ts";
import { draftDocument } from "../../../../supabase/functions/_shared/breakdown/stored.ts";
import { type Detail, type HomeWay, type Question, SUBJECTS, type Subject } from "../../../../supabase/functions/_shared/breakdown/types.ts";

import { plural, rowCounts } from "./breakdownWords";
import { clock } from "./hubModel";

export const BREAKDOWN_COPY = {
  back: "All drafts",
  started: (tool: string | null, at: string) => `${tool ?? "A connected tool"} is reading it · started ${at}`,
  drafted: (tool: string | null) => `${tool ?? "A connected tool"} wrote a draft from it`,
  openDraft: "Open the draft",
  posted: "Its build is posted, so nothing here can be changed.",
  ...rowCounts,
  questionsLine: "Only you would know these. Your AI picks up the answers.",
  guess: (guess: string) => `Your AI's guess: ${guess}`,
  yes: "Yes",
  yesIs: (guess: string) => (/^yes\b/i.test(guess) ? guess : `Yes. ${guess}`),
  other: "Say something else",
  answerLabel: "Your answer",
  save: "Save answer",
  cancel: "Cancel",
  change: "Change",
  said: (answer: string) => `You said: ${answer}`,
  toldAi: (answer: string) => `You told your AI: ${answer}`,
  noDetails: "Your AI hasn't recorded anything yet.",
  allSubjects: "All",
  readFrom: (n: number) => `Read from ${plural(n, "file")}`,
  readFromOther: (n: number) => `Read from ${plural(n, "place")}`,
  told: "You told your AI",
  more: (n: number) => `Show ${n.toLocaleString("en-GB")} more`,
  open: (n: number) => `${n.toLocaleString("en-GB")} open`,
  openLine: "What your AI still has to do. It works through these before it finishes.",
  yours: "What readers will see of yours",
  yoursLine: "Nothing is shown until you post.",
  yoursEmpty: "Agents, instructions, code, data and pictures of yours appear here once your AI gives them a step.",
  keepBack: "Keep back",
  show: "Show",
  keptLine: "Kept back. Readers see that part is private.",
  keepTitle: (name: string) => `Keep back ${name}?`,
  keepBody: "It is taken out of the draft now. The step says you kept part of it private. If the step's own text says it too, change that in the draft.",
  shownInDraft: "It can go in again. Ask your AI to put it back in the draft.",
  carryOn: "Carry on in another tool",
  carryOnLine: "Any tool you've connected can pick this up where it stopped. A tool that didn't start it needs Read your Sources turned on.",
  delete: "Delete",
  goes: (day: string) => `This goes by itself on ${day}, 90 days after it was last worked on.`,
  deleteTitle: "Delete this breakdown?",
  deleteBody: "Its details, questions and answers are removed. A draft written from it stays. This can't be undone.",
  deleted: "Breakdown deleted.",
  gone: "This breakdown isn't here any more.",
  answerFailed: "Couldn't save that answer. Try again.",
  keepFailed: "Couldn't change that. Try again.",
  deleteFailed: "Couldn't delete it. Try again.",
} as const;

/** The request another tool is given. It names the project and which breakdown, and nothing that is in it. */
export function carryOnRequest(title: string, id: string): string {
  return `Carry on with my breakdown of "${oneLine(title)}" on OpenBuilds (breakdown ${id}). Read what is recorded, then do the next piece of work.`;
}

export const oneLine = (text: string): string => text.replace(/\s+/g, " ").replace(/"/g, "'").trim();

/** "11:02" for one started today, "12 Dec 11:02" before that. */
export function startedAt(iso: string, now: number): string {
  const at = new Date(iso);
  return at.toDateString() === new Date(now).toDateString() ? clock(iso) : `${at.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} ${clock(iso)}`;
}

/** The day it is deleted by itself, "28 March 2027". */
export function goesOn(workedAt: string, days: number): string {
  return new Date(Date.parse(workedAt) + days * 86_400_000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/* ── where a detail went ── */

interface Place {
  nodeId: string;
  /** The step's number, "4". */
  number: string | null;
  /** The step's key in the document. */
  stepKey: string | null;
  /** The piece's own name; null for the step itself. */
  piece: string | null;
}

const keyOf = (node: DraftNodes["nodes"][number]) => node.source_ref?.composed?.key ?? null;

/** Each step and piece of the draft, by the key it was composed with. */
export function placesOf(draft: DraftNodes | null): Map<string, Place> {
  const places = new Map<string, Place>();
  if (!draft) return places;
  const placed = draft.nodes.filter((node) => node.position !== null).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const byPiece = groupPlaces(stepGroups(nestNodes(placed as unknown as BuildNode[])));
  const byId = new Map(draft.nodes.map((node) => [node.id, node]));
  for (const node of draft.nodes) {
    const key = keyOf(node);
    if (!key || places.has(key)) continue;
    let at: DraftNodes["nodes"][number] | undefined = node;
    for (let hops = 0; at && !byPiece.has(at.id) && hops < 5; hops++) at = byId.get(at.parent_id ?? (typeof at.payload?.made_by === "string" ? at.payload.made_by : ""));
    const found = at ? byPiece.get(at.id) : undefined;
    const step = found ? byId.get(found.group.id) : undefined;
    const isStep = step?.id === node.id;
    places.set(key, {
      nodeId: node.id,
      number: found?.group.number ?? null,
      stepKey: step ? keyOf(step) : null,
      piece: isStep ? null : nameOf(node) ?? found?.piece.name ?? humanKey(key),
    });
  }
  return places;
}

const nameOf = (node: DraftNodes["nodes"][number]): string | null => {
  for (const value of [node.title, node.payload?.name, node.payload?.title, node.payload?.filename]) if (typeof value === "string" && value.trim()) return value.trim();
  return null;
};

/** A document key as words: "letter-agent" is "Letter agent". */
export function humanKey(key: string): string {
  const words = key.replace(/[-_.:]+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : key;
}

const HELD: Record<HomeWay, string> = {
  said: "in the prompt",
  carried: "given with it",
  checked: "in its check",
  set_up: "in its setup",
  variable: "as a variable",
  kept_back: "kept back",
  not_needed: "not needed",
};

/** "Step 4 · in the prompt"; the planned step's own name before there is a draft; null while it has no place. */
export function heldLine(detail: Detail, places: ReadonlyMap<string, Place>): string | null {
  const { home } = detail;
  if (!home) return null;
  if (home.how === "not_needed") return "Not needed";
  const place = home.in ? places.get(home.in) : undefined;
  const at = place?.number ? `Step ${place.number}` : home.in ? humanKey(home.in) : null;
  const how = home.how === "carried" && place?.piece ? `in ${place.piece}` : HELD[home.how];
  return at ? `${at} · ${how}` : how[0].toUpperCase() + how.slice(1);
}

/* ── the subjects ── */

export const SUBJECT_TITLE: Record<Subject, string> = {
  does: "What it does",
  looks: "How it looks",
  data: "Its data",
  rules: "Its rules and odd cases",
  ai: "The AI inside it",
  connects: "What it connects to",
  runs: "How it is set up and run",
  content: "Its words and assets",
  went_wrong: "What went wrong on the way",
};

export interface SubjectGroup {
  subject: Subject;
  title: string;
  details: Detail[];
}

/** The details by subject, in the order the subjects are read. */
export function bySubject(details: readonly Detail[]): SubjectGroup[] {
  return SUBJECTS.map((subject) => ({ subject, title: SUBJECT_TITLE[subject], details: details.filter((detail) => detail.subject === subject) })).filter((group) => group.details.length > 0);
}

/* ── what is open ── */

const OPEN_WORDS: Record<Exclude<OpenKind, "question_unanswered">, (n: number) => string> = {
  unit_unread: (n) => `${plural(n, "part")} not read yet`,
  unit_changed: (n) => `${plural(n, "part")} changed since being read`,
  subject_no_detail: (n) => `${plural(n, "subject")} not read for yet`,
  unit_no_detail: (n) => `${plural(n, "part")} read, with nothing recorded from ${n === 1 ? "it" : "them"}`,
  detail_against: (n) => `${plural(n, "detail")} the project says two ways`,
  detail_worked_out: (n) => `${plural(n, "detail")} worked out, not seen, and you haven't been asked`,
  detail_no_home: (n) => `${plural(n, "detail")} not in any step yet`,
  home_not_held: (n) => `${plural(n, "detail")} meant for a step the draft doesn't have`,
  exact_not_in_home: (n) => `${plural(n, "detail")} whose exact value isn't in ${n === 1 ? "its" : "their"} step`,
};

export interface OpenGroup {
  kind: OpenKind;
  title: string;
  names: string[];
}

/** What is open, grouped by why. The questions aren't here: they are first on the page. */
export function openGroups(opened: OpenedBreakdown): { count: number; groups: OpenGroup[] } {
  const items = openWith(opened.data, opened.draft ? draftDocument(opened.draft) : undefined);
  const units = new Map(opened.data.units.map((unit) => [unit.key, unit.name]));
  const details = new Map(opened.data.details.map((detail) => [detail.key, detail.text]));
  const name = (item: OpenItem) =>
    item.kind === "subject_no_detail" ? `${SUBJECT_TITLE[item.key as Subject]} · ${item.area}`
    : item.kind.startsWith("unit_") ? units.get(item.key) ?? item.key
    : details.get(item.key) ?? item.key;
  const groups = new Map<OpenKind, string[]>();
  for (const item of items) if (item.kind !== "question_unanswered") groups.set(item.kind, [...(groups.get(item.kind) ?? []), name(item)]);
  return {
    count: [...groups.values()].reduce((sum, names) => sum + names.length, 0),
    groups: [...groups].map(([kind, names]) => ({ kind, title: OPEN_WORDS[kind as Exclude<OpenKind, "question_unanswered">](names.length), names })),
  };
}

/* ── what readers will see ── */

export interface YourPiece {
  /** Its key in the document. */
  key: string;
  name: string;
  /** What it is, from the first detail it holds. */
  line: string;
  kept: boolean;
  /** Its details' keys. */
  details: string[];
  /** On the draft, when it is there. */
  nodeId: string | null;
  /** The step it is in, by key. */
  stepKey: string | null;
}

/** What of the builder's own is carried over as it is: agents, instructions, code, data and pictures. A step is never one. */
export function yourPieces(details: readonly Detail[], places: ReadonlyMap<string, Place>): YourPiece[] {
  const pieces = new Map<string, YourPiece>();
  for (const detail of details) {
    const keptKey = keptHere(detail);
    const key = keptKey ?? (detail.home?.how === "carried" ? detail.home.in : null);
    if (!key) continue;
    const place = places.get(key);
    if (place && place.piece === null) continue;
    const was = pieces.get(key);
    if (was) {
      was.details.push(detail.key);
      was.kept &&= keptKey !== null;
      continue;
    }
    pieces.set(key, { key, name: place?.piece ?? humanKey(key), line: detail.text, kept: keptKey !== null, details: [detail.key], nodeId: place?.nodeId ?? null, stepKey: place?.stepKey ?? null });
  }
  return [...pieces.values()];
}

/** The unanswered first, each kind in the order asked. */
export const questionsInOrder = (questions: readonly Question[]): Question[] => [...questions.filter((q) => !q.answer), ...questions.filter((q) => q.answer)];
