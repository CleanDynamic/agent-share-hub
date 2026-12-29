/* RE-13: a build someone is making without an account: kept in this browser and nowhere else, until they sign in. No step's words are
   kept, only which steps are done and what they typed, cleared of keys and tokens. Nothing here throws: with storage refused, it is
   kept while the page is open. */
import { redactSecrets } from "@/lib/secrets/scan";
import type { MakingStateWord, MakingWhat, Outcome, StepChange } from "../../../supabase/functions/_shared/making/types.ts";
import { MAX_OPEN_MAKINGS } from "../../../supabase/functions/_shared/making/limits.ts";

const KEY = "making:v1";

export interface LocalStep {
  done?: boolean;
  outcome?: Outcome;
  got?: string;
  wentOn?: boolean;
  changes?: StepChange[];
}

export interface LocalMaking {
  buildId: string;
  slug: string;
  what: MakingWhat;
  key: string | null;
  state: MakingStateWord;
  /** The step they are on, by its id. */
  onStep: string | null;
  variables: Record<string, string>;
  steps: Record<string, LocalStep>;
  workedAt: string;
}

/** A value whose name says it is a key is never kept: the database's own rule (set_making). */
export const KEY_NAMED = /(secret|passw|token|credential|api[ _-]?key|private[ _-]?key|access[ _-]?key)/i;

/** What may be kept of what they typed. */
export const keptVariables = (values: Readonly<Record<string, string>>): Record<string, string> =>
  Object.fromEntries(Object.entries(values).flatMap(([name, value]) => (KEY_NAMED.test(name) || !value.trim() ? [] : [[name, redactSecrets(value)]])));

let held: LocalMaking[] | null = null;
const heard = new Set<() => void>();

const isMaking = (value: unknown): value is LocalMaking => {
  const one = value as LocalMaking | null;
  return Boolean(one) && typeof one === "object" && typeof one?.buildId === "string" && typeof one.slug === "string" && typeof one.steps === "object" && one.steps !== null && typeof one.variables === "object" && one.variables !== null;
};

function read(): LocalMaking[] {
  if (held) return held;
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    held = Array.isArray(kept) ? kept.filter(isMaking) : [];
  } catch {
    held = [];
  }
  return held;
}

function write(next: LocalMaking[]): void {
  held = next.slice(0, MAX_OPEN_MAKINGS);
  try {
    if (held.length > 0) window.localStorage.setItem(KEY, JSON.stringify(held));
    else window.localStorage.removeItem(KEY);
  } catch {
    // Storage refused: it is kept while the page is open.
  }
  heard.forEach((tell) => tell());
}

const same = (a: Pick<LocalMaking, "buildId" | "what" | "key">, b: Pick<LocalMaking, "buildId" | "what" | "key">) => a.buildId === b.buildId && a.what === b.what && a.key === b.key;

/** Every one, last worked on first. The same list until something changes. */
export const localMakings = (): readonly LocalMaking[] => read();

export function onLocalMakings(tell: () => void): () => void {
  // Another tab wrote it.
  const other = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return;
    held = null;
    tell();
  };
  heard.add(tell);
  window.addEventListener("storage", other);
  return () => {
    heard.delete(tell);
    window.removeEventListener("storage", other);
  };
}

/** Starts one, or gives back the one not finished. */
export function startLocal(of: Pick<LocalMaking, "buildId" | "slug" | "what" | "key">, first: string): LocalMaking {
  const now = read().find((one) => same(one, of) && one.state !== "finished");
  const next: LocalMaking = { ...(now ?? { ...of, onStep: first, variables: {}, steps: {} }), state: "making", workedAt: new Date().toISOString() };
  write([next, ...read().filter((one) => !same(one, of))]);
  return next;
}

export function setLocal(of: Pick<LocalMaking, "buildId" | "what" | "key">, change: Partial<Pick<LocalMaking, "state" | "onStep" | "variables">> & { step?: { id: string } & LocalStep }): void {
  const now = read().find((one) => same(one, of));
  if (!now) return;
  const { step, variables, ...rest } = change;
  const steps = step
    ? { ...now.steps, [step.id]: { ...now.steps[step.id], ...Object.fromEntries(Object.entries({ done: step.done, outcome: step.outcome, wentOn: step.wentOn, changes: step.changes, got: step.got === undefined ? undefined : redactSecrets(step.got) }).filter(([, value]) => value !== undefined)) } }
    : now.steps;
  const next: LocalMaking = { ...now, ...rest, ...(variables ? { variables: keptVariables(variables) } : null), steps, workedAt: new Date().toISOString() };
  write([next, ...read().filter((one) => one !== now)]);
}

export const removeLocal = (of: Pick<LocalMaking, "buildId" | "what" | "key">): void => write(read().filter((one) => !same(one, of)));

/** For tests. */
export const forgetLocalMakings = (): void => {
  held = null;
};
