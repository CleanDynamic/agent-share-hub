/* RE-12: builds you're making, as Library says them (`design/reference/your-ai/pictures/09-builds-youre-making.jpg`). Pure: the
   database's answer in, words out. Nothing here is a score: a Check is said in the words of what they saw. */
import type { MakingRow, MakingState, MakingStep, Outcome } from "@/lib/making/makings";
import { shortDay } from "@/lib/build/shortDay";

import { clock } from "../drafts/hubModel";

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

export const MAKING_COPY = {
  heading: (n: number) => `${plural(n, "build")} you're making`,
  private: "Only you can see these.",
  by: (handle: string) => `by @${handle}`,
  onPage: "On this page",
  connected: "A connected tool",
  today: (time: string) => `Today ${time}`,
  yesterday: "Yesterday",
  place: (at: number, of: number) => `Step ${at} of ${of}`,
  finished: "Finished",
  carryOn: "Carry on",
  carryOnWith: (title: string) => `Carry on with ${title}`,
  postYours: "Post your version",
  postYoursOf: (title: string) => `Post your version of ${title}`,
  openDraft: "Open your draft",
  openDraftOf: (title: string) => `Open your draft of ${title}`,
  seeYours: "See your version",
  seeYoursOf: (title: string) => `See your version of ${title}`,
  leftOut: (what: string) => `Left out: ${what}`,
  added: (what: string) => `Added: ${what}`,
  show: (title: string) => `Show ${title}`,
  partOf: (name: string, title: string) => `${name}, from ${title}`,
  next: (at: number) => `Step ${at} is next`,
  untitled: "Untitled step",
  things: (n: number) => `${plural(n, "thing")} you changed`,
  steps: (n: number) => `${plural(n, "step")} done`,
  outcome: { as_expected: "as expected", not_as_expected: "not as expected", not_looked_at: "not looked at", skipped: "skipped" } satisfies Record<Outcome, string>,
  check: (title: string, outcome: string) => `${title}: ${outcome}`,
  yourAi: "your AI says",
  wentOn: "you went on",
  buildChanged: (handle: string | null) => `${handle ? `@${handle}` : "The builder"} changed this build since you started. Your steps are as they were.`,
  look: "Look at the build",
  gone: (reached: number) => (reached > 0 ? `This build can't be opened any more. The ${plural(reached, "step")} you reached ${reached === 1 ? "is" : "are"} still yours; the rest can't be fetched.` : "This build can't be opened any more, and you hadn't reached a step of it."),
  reached: "Steps you reached",
  copyStep: (title: string) => `Copy ${title}`,
  copied: "Copied.",
  copyFailed: "Couldn't copy that. Try again.",
  putAway: "Put away",
  putAwayDone: "Put away. Make it again from the build and you carry on where you were.",
  putAwayUndo: "Undo",
  failed: "Couldn't save that. Try again.",
  back: "Back to your library",
  panel: (title: string) => `Making ${title}`,
} as const;

export interface MakingLine {
  id: string;
  title: string;
  /** "by @amara · Claude Code · Today 11:42". */
  line: string;
  /** "Step 8 of 15" or "Finished". */
  place: string;
  finished: boolean;
  /** The build can be opened, so it can be carried on. */
  served: boolean;
}

const startOfDay = (ms: number): number => new Date(ms).setHours(0, 0, 0, 0);

/** "Today 11:42", "Yesterday", "19 Dec". */
export function workedWords(iso: string, now: number): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "";
  const days = Math.round((startOfDay(now) - startOfDay(then)) / 86_400_000);
  return days <= 0 ? MAKING_COPY.today(clock(iso)) : days === 1 ? MAKING_COPY.yesterday : shortDay(iso);
}

/** What it is called: the build, or the part, session or step of it. */
export const makingTitle = (row: Pick<MakingRow, "what" | "what_name" | "title">): string => (row.what !== "build" && row.what_name ? MAKING_COPY.partOf(row.what_name, row.title) : row.title);

export function makingLine(row: MakingRow, now: number): MakingLine {
  const where = row.place === "page" ? MAKING_COPY.onPage : (row.tool ?? MAKING_COPY.connected);
  return {
    id: row.id,
    title: makingTitle(row),
    line: [row.builder ? MAKING_COPY.by(row.builder) : null, where, workedWords(row.worked_at, now)].filter(Boolean).join(" · "),
    place: row.state === "finished" ? MAKING_COPY.finished : MAKING_COPY.place(row.on_step, row.step_count),
    finished: row.state === "finished",
    served: row.served,
  };
}

export interface MakingPanelFacts {
  id: string;
  /** The making's own name, for a screen reader and the phone's head. */
  name: string;
  /** "Step 8 is next", or "Finished". */
  title: string;
  /** The next step's own title. */
  line: string | null;
  changed: { title: string; lines: string[] } | null;
  done: { title: string; lines: string[] } | null;
  /** "@amara changed this build since you started." */
  buildChanged: string | null;
  gone: string | null;
  /** With the build gone: what they can still read. */
  reached: { at: number; title: string }[];
}

/** "The totals match: as expected". Who says so only when it was their AI. */
export function outcomeLine(step: Pick<MakingStep, "title" | "outcome" | "said_by" | "went_on">): string | null {
  if (!step.outcome) return null;
  const words = [MAKING_COPY.outcome[step.outcome], step.said_by === "your_ai" ? MAKING_COPY.yourAi : null, step.went_on ? MAKING_COPY.wentOn : null].filter(Boolean).join(", ");
  return MAKING_COPY.check(step.title ?? MAKING_COPY.untitled, words);
}

export function makingPanel(state: MakingState): MakingPanelFacts {
  const next = state.steps.find((step) => step.at === state.next) ?? null;
  const changes = state.steps.flatMap((step) => step.changes.map(({ kind, what }) => (kind === "left_out" ? MAKING_COPY.leftOut(what) : kind === "added" ? MAKING_COPY.added(what) : what)));
  const done = state.steps.filter((step) => step.done);
  const reached = state.steps.filter((step) => step.reached);
  const finished = state.state === "finished";
  return {
    id: state.id,
    name: makingTitle(state),
    title: finished || !next ? MAKING_COPY.finished : MAKING_COPY.next(next.at),
    line: finished || !next ? null : (next.title ?? MAKING_COPY.untitled),
    changed: changes.length > 0 ? { title: MAKING_COPY.things(changes.length), lines: changes } : null,
    done: done.length > 0 ? { title: MAKING_COPY.steps(done.length), lines: state.steps.flatMap((step) => outcomeLine(step) ?? []) } : null,
    buildChanged: state.served && state.build_changed ? MAKING_COPY.buildChanged(state.builder) : null,
    gone: state.served ? null : MAKING_COPY.gone(reached.length),
    reached: state.served ? [] : reached.map((step) => ({ at: step.at, title: step.title ?? MAKING_COPY.untitled })),
  };
}
