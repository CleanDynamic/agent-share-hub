// CM-03: the columns a post is read with, and the two that may not be there yet.
//
// `kind` and `title` come from supabase/migrations/20261210120000_cm03_kind_title.sql (written, not applied). The way
// `src/lib/classify/storage.ts` does it: ask for them; a read that finds one missing (Postgres 42703 or PostgREST PGRST204, by code
// and never by words) is remembered, asked again without them, and every read after that leaves them out. A read that succeeds with
// them says they are live. Neither is ever a failure of the read that found it out.

import { POST_COLUMNS, POST_COLUMNS_LIVE } from "./types";

/** null: not known yet. */
let columnsLive: boolean | null = null;

const MISSING_COLUMN_CODES = new Set(["42703", "PGRST204"]);

export const isMissingColumn = (error: unknown): boolean => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && MISSING_COLUMN_CODES.has(code);
};

/** Whether the columns are known to be there (true), known to be missing (false), or not known yet (null). */
export const kindTitleLive = (): boolean | null => columnsLive;

/** For tests: forget what was learned. */
export const forgetKindTitle = (): void => {
  columnsLive = null;
};

/**
 * The columns to select for a post now. CM-11: with the three, `still_open` is left out (a request is its kind). CM-04: `answered_at` (CS-10's, applied before CM-03's) comes with the two, so a card can say
 * Answered or Not answered; a database without one of the three reads without all three.
 */
export const postColumns = (): string => (columnsLive === false ? POST_COLUMNS : `${POST_COLUMNS_LIVE}, kind, title, answered_at`);

/** Whether a column list carries the kind (and so the answered state): the filters of Requests for help read by it. */
export const carriesKind = (columns: string): boolean => /\bkind\b/.test(columns);

/**
 * Run a read of posts with the columns; if one is missing, run it again without them. `run` is given the column list. The first
 * success with them says they are live, so a write can tell.
 */
export async function readPostsWith<T extends { error: unknown }>(run: (columns: string) => PromiseLike<T>): Promise<T> {
  const first = await run(postColumns());
  if (!first.error) {
    if (columnsLive === null) columnsLive = true;
    return first;
  }
  if (columnsLive === false || !isMissingColumn(first.error)) return first;
  columnsLive = false;
  return run(postColumns());
}

/** For a read of a few other columns that wants the title and kind too (a shared topic's heading, related posts): `extra` is ", title, kind" or nothing. Same rule. */
export async function readTitleWith<T extends { error: unknown }>(run: (extra: string) => PromiseLike<T>): Promise<T> {
  const first = await run(columnsLive === false ? "" : ", title, kind");
  if (!first.error || columnsLive === false || !isMissingColumn(first.error)) return first;
  columnsLive = false;
  return run("");
}
