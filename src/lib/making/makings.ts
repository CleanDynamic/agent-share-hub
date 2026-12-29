/* RE-12: the builds someone is making. Theirs alone: every call is a function that answers only the signed-in person, and nothing
   here is read for anyone else's page. What is typed is cleared of keys and tokens before it is sent; a variable named like one is
   never sent at all. */
import { supabase } from "@/integrations/supabase/client";
import { buildLayerError } from "@/lib/build/types";
import { redactSecrets } from "@/lib/secrets/scan";
import { MAX_STEPS_PER_READ } from "../../../supabase/functions/_shared/making/limits.ts";
import type { MakingCopy, MakingRow, MakingState, MakingWhat, Outcome, Recorded, StepChange } from "../../../supabase/functions/_shared/making/types.ts";

export type { MakingCopy, MakingRow, MakingState, MakingStep, MakingWhat, Outcome, Recorded, StepChange } from "../../../supabase/functions/_shared/making/types.ts";

/** The functions are newer than the generated types. */
const db = supabase as unknown as { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> };

async function answered<T>(what: string, asked: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await asked;
  if (error) throw buildLayerError(what, error);
  return data as T;
}

/** A function that isn't in the schema: PostgREST's PGRST202, or Postgres 42883. */
export const isMissingFunction = (error: unknown): boolean => ["PGRST202", "42883"].includes((error as { code?: string } | null)?.code ?? "");

export const MAKINGS_KEY = "makings";

/** What they are making, last worked on first, then finished. Null while it isn't kept here (its functions come with its tables, so
 *  this is one request, with no look for the table first). Those put away are left out. */
export async function listMakings(): Promise<MakingRow[] | null> {
  const { data, error } = await db.rpc("list_makings", {});
  if (isMissingFunction(error)) return null;
  if (error) throw buildLayerError("listMakings", error);
  return ((data as { items?: MakingRow[] } | null)?.items ?? []).filter((row) => row.state !== "put_away");
}

/** Every one of a making's steps that can still be read, in order. */
export async function readEveryCopy(state: MakingState): Promise<MakingCopy[]> {
  const at = state.steps.filter((step) => step.can_read).map((step) => step.at);
  const pages = Array.from({ length: Math.ceil(at.length / MAX_STEPS_PER_READ) }, (_, page) => at.slice(page * MAX_STEPS_PER_READ, (page + 1) * MAX_STEPS_PER_READ));
  const out: MakingCopy[] = [];
  for (const page of pages) out.push(...(await readStepCopies(state.id, page)));
  return out;
}

/** One of them, with each step's title and what they did with it. */
export const readMaking = (id: string): Promise<MakingState> => answered("readMaking", db.rpc("making_state", { _id: id }));

/** Steps as they were when they started. Reading one keeps it theirs. */
export const readStepCopies = (id: string, at: readonly number[]): Promise<MakingCopy[]> => answered("readStepCopies", db.rpc("making_step_copies", { _id: id, _at: at }));

/** Starts making it on the page, or carries on the one being made. */
export const startMaking = (buildId: string, what: MakingWhat = "build", key: string | null = null): Promise<MakingRow & { reused: boolean }> =>
  answered("startMaking", db.rpc("start_making", { _build_id: buildId, _place: "page", _what: what, _key: key }));

export interface StepSaid {
  done?: boolean;
  changes?: readonly StepChange[];
  outcome?: Outcome;
  got?: string;
  goOn?: boolean;
}

/** What they did with one step. The same call twice changes nothing. */
export const recordStep = (id: string, at: number, { goOn, got, changes, ...said }: StepSaid): Promise<Recorded> =>
  answered("recordStep", db.rpc("record_making_step", {
    _id: id,
    _at: at,
    _said: {
      ...said,
      ...(got?.trim() ? { got: redactSecrets(got.trim()) } : null),
      ...(changes ? { changes: changes.map((one) => ({ ...one, what: redactSecrets(one.what), ...(one.why ? { why: redactSecrets(one.why) } : null), ...(one.text ? { text: redactSecrets(one.text) } : null) })) } : null),
      ...(goOn ? { go_on: true } : null),
    },
  }));

export interface MakingSet {
  state?: MakingRow["state"];
  variables?: Readonly<Record<string, string>>;
  onStep?: number;
  /** RE-15: their own version of it. */
  versionId?: string;
}

export const setMaking = (id: string, { onStep, versionId, variables, ...to }: MakingSet): Promise<MakingRow> =>
  answered("setMaking", db.rpc("set_making", {
    _id: id,
    _to: { ...to, ...(onStep ? { on_step: onStep } : null), ...(versionId ? { version_id: versionId } : null), ...(variables ? { variables: Object.fromEntries(Object.entries(variables).map(([name, value]) => [name, redactSecrets(value)])) } : null) },
  }));
