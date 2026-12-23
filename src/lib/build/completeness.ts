/**
 * TR-05 (tile rule Decision 11): what is missing from a piece, read from `payload.completeness` by this one function. Three things,
 * never mixed: lines folded on this page (worked out by the view, not stored), lines the source left out, and secrets removed before
 * storing. Secrets are counted by kind; their values are never kept. PURE.
 */

import { secretKindLabel } from "../../../supabase/functions/_shared/secrets/kinds.ts";

export interface Completeness {
  /** The source left some out. `lines` is null when it did not say how many. */
  cut: { lines: number | null } | null;
  /** What was removed, by kind, most first. */
  secrets: { kind: string; count: number }[];
  /** Nobody recorded whether all of it is here. */
  unknown: boolean;
}

export const COMPLETENESS_COPY = {
  folded: "Folded here",
  cut: "Cut by the source",
  secrets: "Secrets removed",
  lines: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "line" : "lines"}`,
  none: "None",
  noneFound: "None found",
  notRecorded: "Not recorded",
  allKept: (n: number) => (n === 1 ? "The one line was kept." : `All ${n.toLocaleString("en-GB")} lines were kept.`),
  someKept: (kept: number, of: number) => `${kept.toLocaleString("en-GB")} of ${of.toLocaleString("en-GB")} lines were kept.`,
  howMuchNotKnown: "How much not known",
  /** TR-09: the row's name says how many, whatever their kinds: "Secrets removed · 2". */
  secretsCount: (n: number) => `Secrets removed · ${n.toLocaleString("en-GB")}`,
  secret: (label: string, count: number) => `${label.replace(/^./, (first) => first.toUpperCase())} · ${count}`,
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const count = (value: unknown): number | null => (typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null);

export function completenessOf(payload: unknown): Completeness {
  const said = isRecord(payload) && isRecord(payload.completeness) ? payload.completeness : {};
  const cut = isRecord(said.cut_by_source) ? { lines: count(said.cut_by_source.lines) } : null;
  const secrets = (Array.isArray(said.secrets_removed) ? said.secrets_removed : [])
    .flatMap((one) => (isRecord(one) && typeof one.kind === "string" && count(one.count) ? [{ kind: one.kind, count: one.count as number }] : []))
    .sort((a, b) => b.count - a.count);
  return { cut, secrets, unknown: said.unknown === true };
}

/** Whether the record says anything is missing, or that nobody knows: when a window with nothing folded has something to say. */
export const isMissing = (missing: Completeness): boolean => Boolean(missing.cut) || missing.secrets.length > 0 || missing.unknown;

/** What a structured file's credentials are called; the rest are the shared list's own labels, without their article. */
const STRUCTURED: Readonly<Record<string, string>> = { authentication_header: "auth header", credential_value: "credential value" };
export const removedKindLabel = (kind: string): string => STRUCTURED[kind] ?? secretKindLabel(kind).replace(/^an? /, "");

/** "OpenAI key · 2", one for each kind; empty when none was removed. */
export const secretLines = (missing: Completeness): string[] => missing.secrets.map((one) => COMPLETENESS_COPY.secret(removedKindLabel(one.kind), one.count));

/* ── "I pasted only part of it" (TR-06 Part 5, TR-09 Part 4) ── */

/** What the builder says is missing from a paste: nothing, or a part, with how many lines when they know. */
export type PastedPart = { lines: number | null } | null;

/** The payload with the builder's answer in it. What else the record says is missing, such as removed secrets, is kept. */
export function withPart<P extends Record<string, unknown>>(payload: P, part: PastedPart): P {
  const { cut_by_source: was, ...rest } = isRecord(payload.completeness) ? payload.completeness : {};
  if (part) return { ...payload, completeness: { ...rest, cut_by_source: { ...(isRecord(was) && count(was.lines) === part.lines ? was : null), ...(part.lines ? { lines: part.lines } : null) } } };
  if (!was) return payload;
  const { completeness: _was, ...others } = payload;
  return (Object.keys(rest).length > 0 ? { ...payload, completeness: rest } : others) as P;
}
