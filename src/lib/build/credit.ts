/* CS-04 P2: the credit a step carries.

   Stored on the build that took the piece, in the node's payload (`payload.credit`), by CS-07 (a used suggestion) and CS-08
   (Use this). Until those merge, nothing writes it, and a piece copied from another build is read from `source_ref`:

     payload.credit = { kind: "suggested", by: "kofi", at: "2026-12-02", reason?: "...", was?: "...", by_id?: "<user id>", comment_id?: "<comment id>" }
     payload.credit = { kind: "from", build: "Tailwind 4 starter", by: "ana" }
     source_ref     = { build: "Tailwind 4 starter", by: "ana" }   (`build_title` and `builder` are read too)
     payload.updated_from = { build: "Corner café", at: "2026-12-20T…" }   (CN-02: a change taken from a rebuild's source)

   Both `by` values are handles, with or without the @. Pure: no reads, no writes. */

export interface StepCredit {
  /** CN-02 H22: "updated" when the only credit is a change taken from the rebuild's source. */
  kind: "suggested" | "from" | "updated";
  by: string;
  /** "from": the build the piece came from. */
  build?: string;
  /** "suggested": the day the builder used it (an ISO day or time). */
  at?: string;
  /** "suggested": the suggester's reason, and the line the suggestion replaced. */
  reason?: string;
  was?: string;
  /** "suggested", written by Use this (CS-08): the suggester's user id and the comment, kept on the build so deleting the comment never removes the credit. */
  byId?: string;
  commentId?: string;
  /** CN-02 H22: a change taken from the rebuild's source (`payload.updated_from`): the source's title. */
  updatedFrom?: string;
}

/** LP-10: the build a copy comes from and its builder's handle, for the line that goes with it. */
export interface CopyCredit {
  build: string;
  by: string;
}

export const CREDIT_COPY = {
  suggested: (by: string, day: string) => (day ? `Suggested by @${by} · used ${day}` : `Suggested by @${by}`),
  from: (build: string, by: string) => `From ${build} by @${by}`,
  updated: (build: string) => `Updated from ${build}`,
} as const;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2 Dec" from an ISO day or time; "" when it is not one. */
export function creditDay(iso: string | undefined): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return "";
  const at = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(at.getTime()) ? "" : `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]}`;
}

const str = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const handle = (value: unknown): string => str(value).replace(/^@/, "");
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** The credit a node carries: `payload.credit`, else where `source_ref` says it came from; null when neither. CN-02: with "Updated from". */
export function creditOf(payload: Record<string, unknown>, sourceRef: unknown): StepCredit | null {
  const credit = ownCreditOf(payload, sourceRef);
  const updated = isRecord(payload.updated_from) ? str(payload.updated_from.build) : "";
  if (!updated) return credit;
  return credit ? { ...credit, updatedFrom: updated } : { kind: "updated", by: "", updatedFrom: updated };
}

function ownCreditOf(payload: Record<string, unknown>, sourceRef: unknown): StepCredit | null {
  const own = payload.credit;
  if (isRecord(own)) {
    const by = handle(own.by);
    if (own.kind === "suggested" && by) {
      return { kind: "suggested", by, ...(str(own.at) ? { at: str(own.at) } : null), ...(str(own.reason) ? { reason: str(own.reason) } : null), ...(str(own.was) ? { was: str(own.was) } : null), ...(str(own.by_id) ? { byId: str(own.by_id) } : null), ...(str(own.comment_id) ? { commentId: str(own.comment_id) } : null) };
    }
    if (own.kind === "from" && by && str(own.build)) return { kind: "from", by, build: str(own.build) };
  }
  if (isRecord(sourceRef)) {
    const by = handle(sourceRef.by ?? sourceRef.builder);
    const build = str(sourceRef.build ?? sourceRef.build_title);
    if (by && build) return { kind: "from", by, build };
  }
  return null;
}

/** The line under a step's place line: "Suggested by @kofi · used 2 Dec" or "From <build> by @<builder>". */
export function creditLine(credit: StepCredit | null | undefined): string | null {
  if (!credit) return null;
  const updated = credit.updatedFrom ? CREDIT_COPY.updated(credit.updatedFrom) : null;
  if (credit.kind === "updated") return updated;
  const line = credit.kind === "suggested" ? CREDIT_COPY.suggested(credit.by, creditDay(credit.at)) : CREDIT_COPY.from(credit.build ?? "", credit.by);
  return updated ? `${line} · ${updated}` : line;
}
