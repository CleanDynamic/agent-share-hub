// RP-05: work of the writer's own, as every place shows it: in the window, in the reply box, on a card, in a reply and opened.
//
// Posted work is live and is named by its id. Work from a draft is the copy made of it: what is drawn is what readers get, never the draft.
// Whether the draft has been posted since is asked of the build itself, which answers only once it is.

import type { AttachmentInput } from "@/lib/openbuilds/attach";

/** The work a post can carry of its writer's own. */
export type WorkInput = Extract<AttachmentInput, { kind: "build" | "part" | "session" | "step" }>;
export const isWork = (input: AttachmentInput): input is WorkInput => input.kind === "build" || input.kind === "part" || input.kind === "session" || input.kind === "step";

/** A piece as the box holds it: which one, and the name it was chosen by ("Session 2 · The engine"). Never what is in it. */
export interface OwnPiece {
  input: WorkInput;
  name: string | null;
}

export interface OwnWork {
  key: string;
  of: WorkInput["kind"];
  /** The step's id, or the session's or the part's key. Null for a build, and for a copy whose draft has gone. */
  ref: string | null;
  buildId: string | null;
  /** The posted build it is from, which its title opens. Null while it is a draft. */
  slug: string | null;
  title: string | null;
  /** A draft's piece: the copy, which is all there is to draw. Null for posted work, which is live. */
  copy: Record<string, unknown> | null;
  /** The day the copy was taken: "24 Dec". */
  day: string | null;
}

/** RP-09: a piece that isn't there any more: the line in its place. */
export interface GoneWork {
  key: string;
  gone: string;
}
export type ShownWork = OwnWork | GoneWork;

/** "24 Dec", or "24 Dec 2025" of another year. */
export function dayOf(at: string | number | Date, now: number = Date.now()): string {
  const day = new Date(at);
  const other = day.getFullYear() !== new Date(now).getFullYear();
  return day.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(other ? { year: "numeric" } : null) });
}

export const refOf = (input: WorkInput): string | null => (input.kind === "step" ? input.nodeId : input.kind === "session" ? input.sessionKey : input.kind === "part" ? input.partKey : null);

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

/** What a copy calls itself: "Session 2" and "Step 2.1", with its own title. */
export function copyNames(work: Pick<OwnWork, "of" | "copy">): { number: string | null; title: string | null } {
  const number = work.copy?.number;
  return { number: typeof number === "number" ? String(number) : text(number), title: text(work.copy?.title) };
}
