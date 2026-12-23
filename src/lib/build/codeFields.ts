// WD-11 Part 2: what a piece of code can say about itself. PURE, and every key optional: a code node saved before this reads exactly
// as it did (`source`, `language`, `filename`, `tool`, `model`, `entrypoint` keep their meaning).

import type { Json } from "@/integrations/supabase/types";
import { clean, lineCleaner, registerCleaners, type Cleaner } from "./tileExtras";
import { ShownError } from "@/lib/auth/authMessages";

/** How a stored language reads. */
export const LANGUAGE_LABEL: Record<string, string> = { ts: "TypeScript", tsx: "TypeScript (TSX)", js: "JavaScript", jsx: "JavaScript (JSX)", python: "Python", sql: "SQL", json: "JSON", yaml: "YAML", bash: "Bash", html: "HTML", css: "CSS", other: "Other" };

export const CODE_SCOPES = ["whole", "part", "changes", "unsure"] as const;
export type CodeScope = (typeof CODE_SCOPES)[number];
export const CODE_EARLIER_EFFECTS = ["replaces", "adds", "copy"] as const;
export type CodeEarlierEffect = (typeof CODE_EARLIER_EFFECTS)[number];
export const CODE_CHANGED_AFTER = ["none", "person", "ai", "both", "unsure"] as const;
export type CodeChangedAfter = (typeof CODE_CHANGED_AFTER)[number];
export const CODE_SHARED = ["all", "selected", "none"] as const;
export type CodeShared = (typeof CODE_SHARED)[number];
export const CODE_NOT_SHARED_REASONS = ["private", "personal", "permission", "other", "unsaid"] as const;
export type CodeNotSharedReason = (typeof CODE_NOT_SHARED_REASONS)[number];
export const CODE_STATES = ["not_recorded", "unknown", "not_applicable", "not_shared"] as const;
export type CodeState = (typeof CODE_STATES)[number];
/** The facts that can carry a state (WD Decision 9). */
export const CODE_FACT_KEYS = ["purpose", "ask", "scope", "based_on", "earlier_effect", "changed_after", "needs", "how_used", "what_happened", "credit", "licence", "repo_ref"] as const;
export type CodeFactKey = (typeof CODE_FACT_KEYS)[number];

export const CODE_ASK_MAX = 2000;
export const CODE_PURPOSE_MAX = 300;
export const CODE_LINE_MAX = 200;
export const CODE_NOTE_MAX = 200;
export const CODE_REPO_PART_MAX = 300;

export interface CodeRepoRef {
  repo: string;
  path: string;
  commit: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

const choice =
  <T extends string>(what: string, choices: readonly T[]): Cleaner =>
  (value) => {
    if (value === null || value === undefined || value === "") return null;
    if (!choices.includes(value as T)) throw new ShownError(`${what} is one of: ${choices.join(", ")}.`);
    return value as T;
  };

/** `{ repo, path, commit }`, each a short line; the repository and the path are needed, the commit is not. Empty takes the key off. */
export function cleanRepoRef(value: unknown): Json | null {
  if (value === null || value === undefined || value === "") return null;
  if (!isRecord(value)) throw new ShownError("The repository reference is a repository, a path and a commit.");
  const out: Record<string, string> = {};
  for (const key of ["repo", "path", "commit"] as const) {
    const said = clean(value[key]);
    if (said.length > CODE_REPO_PART_MAX) throw new ShownError(`The ${key}: ${CODE_REPO_PART_MAX} characters max`);
    if (said) out[key] = said;
  }
  if (Object.keys(out).length === 0) return null;
  if (!out.repo || !out.path) throw new ShownError("A repository reference needs the repository and the path.");
  return out;
}

registerCleaners("code", {
  ask: lineCleaner("What you asked", CODE_ASK_MAX),
  purpose: lineCleaner("What the code does", CODE_PURPOSE_MAX),
  scope: choice("What is shared", CODE_SCOPES),
  based_on: lineCleaner("The earlier version", 80),
  earlier_effect: choice("What it does to the earlier version", CODE_EARLIER_EFFECTS),
  changed_after: choice("Changed after the AI wrote it", CODE_CHANGED_AFTER),
  changed_note: lineCleaner("The note on the change", CODE_NOTE_MAX),
  shared: choice("What is shared", CODE_SHARED),
  not_shared_reason: choice("Why the code is not shared", CODE_NOT_SHARED_REASONS),
  removed_note: lineCleaner("What was taken out", CODE_NOTE_MAX),
  language_set: (value) => {
    if (value === null || value === undefined || value === false || value === "") return null;
    if (value !== true) throw new ShownError("The language is either picked or not.");
    return true;
  },
  repo_ref: cleanRepoRef,
  /** WD-13: the build's own code or file this was taken from ("From an earlier step"), and which part of the file it is. */
  from_node: lineCleaner("The step it came from", 80),
  part_note: lineCleaner("The part of the file", CODE_LINE_MAX),
  needs: lineCleaner("What it needs", CODE_LINE_MAX),
  how_used: lineCleaner("How it was used", CODE_LINE_MAX),
  what_happened: lineCleaner("What happened", CODE_LINE_MAX),
  credit: lineCleaner("The credit", CODE_LINE_MAX),
  licence: lineCleaner("The licence", CODE_LINE_MAX),
  states: (value) => {
    if (value === null || value === undefined) return null;
    if (!isRecord(value)) throw new ShownError("States are a fact and its state.");
    const out: Record<string, Json> = {};
    for (const [key, state] of Object.entries(value)) {
      if (!(CODE_FACT_KEYS as readonly string[]).includes(key)) throw new ShownError(`${key} is not a fact that can have a state.`);
      if (!(CODE_STATES as readonly string[]).includes(state as string)) throw new ShownError("A state is one of: Not recorded, Unknown, Not applicable, Not shared.");
      out[key] = state as CodeState;
    }
    return Object.keys(out).length > 0 ? out : null;
  },
});

/** Everything a code node says beyond its lines, read defensively. A key that is missing or out of range reads as absent. */
export interface CodeFacts {
  ask: string | null;
  purpose: string | null;
  scope: CodeScope | null;
  basedOn: string | null;
  earlierEffect: CodeEarlierEffect | null;
  changedAfter: CodeChangedAfter | null;
  changedNote: string | null;
  shared: CodeShared | null;
  notSharedReason: CodeNotSharedReason | null;
  removedNote: string | null;
  languageSet: boolean;
  repoRef: CodeRepoRef | null;
  needs: string | null;
  howUsed: string | null;
  whatHappened: string | null;
  credit: string | null;
  licence: string | null;
  states: Partial<Record<CodeFactKey, CodeState>>;
}

const lineOf = (value: unknown): string | null => {
  const said = typeof value === "string" ? value.trim() : "";
  return said || null;
};
const pick = <T extends string>(choices: readonly T[], value: unknown): T | null => (choices.includes(value as T) ? (value as T) : null);

export function codeFactsOf(payload: unknown): CodeFacts {
  const p = isRecord(payload) ? payload : {};
  const ref = isRecord(p.repo_ref) ? { repo: lineOf(p.repo_ref.repo), path: lineOf(p.repo_ref.path), commit: lineOf(p.repo_ref.commit) } : null;
  const states: Partial<Record<CodeFactKey, CodeState>> = {};
  if (isRecord(p.states)) for (const key of CODE_FACT_KEYS) if ((CODE_STATES as readonly string[]).includes(p.states[key] as string)) states[key] = p.states[key] as CodeState;
  return {
    ask: lineOf(p.ask),
    purpose: lineOf(p.purpose),
    scope: pick(CODE_SCOPES, p.scope),
    basedOn: lineOf(p.based_on),
    earlierEffect: pick(CODE_EARLIER_EFFECTS, p.earlier_effect),
    changedAfter: pick(CODE_CHANGED_AFTER, p.changed_after),
    changedNote: lineOf(p.changed_note),
    shared: pick(CODE_SHARED, p.shared),
    notSharedReason: pick(CODE_NOT_SHARED_REASONS, p.not_shared_reason),
    removedNote: lineOf(p.removed_note),
    languageSet: p.language_set === true,
    repoRef: ref && ref.repo && ref.path ? { repo: ref.repo, path: ref.path, commit: ref.commit ?? "" } : null,
    needs: lineOf(p.needs),
    howUsed: lineOf(p.how_used),
    whatHappened: lineOf(p.what_happened),
    credit: lineOf(p.credit),
    licence: lineOf(p.licence),
    states,
  };
}

/** Why a code payload cannot be saved, or null. With `shared: "none"` the lines may be empty and `purpose` is required. */
export function codeRefusal(payload: Record<string, unknown>): string | null {
  const facts = codeFactsOf(payload);
  const source = typeof payload.source === "string" ? payload.source : "";
  if (facts.shared === "none") return facts.purpose ? null : "Say what the code does: it is not shared, so a reader has nothing else.";
  return source.trim() ? null : "Code needs its lines.";
}

/**
 * Decision 24: the language is a suggestion until the builder picks one. A pick (`language_set`) wins over every guess, a file's
 * ending included; without a pick, a guess from the file name wins over the stored one.
 */
export function languageOfCode(payload: unknown, guessFromName: (name: string) => string | null): string {
  const p = isRecord(payload) ? payload : {};
  const stored = typeof p.language === "string" ? p.language : "other";
  if (p.language_set === true) return stored;
  const name = typeof p.filename === "string" ? p.filename : "";
  return (name ? guessFromName(name) : null) ?? stored;
}
