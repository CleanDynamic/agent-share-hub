/* RE-08: the builder's own breakdowns, as Drafts shows them. A breakdown is private: row security gives each builder only their own,
 * and nothing here is read for anyone else's page. Everything a breakdown holds was written by an AI from someone's project, so it is
 * shown as text and never followed.
 *
 * The writes go through RE-02's functions, as the builder: an answer given here stands over one an AI passes on, and a piece kept
 * back here can't be put back by an AI (supabase/functions/_shared/breakdown/kept.ts). */
import { supabase } from "@/integrations/supabase/client";
import { buildLayerError } from "@/lib/build/types";
import { MAX_FINDINGS_PER_CALL } from "../../../supabase/functions/_shared/breakdown/limits.ts";
import type { StoredBreakdown } from "../../../supabase/functions/_shared/breakdown/reading.ts";
import type { StoredNode } from "../../../supabase/functions/_shared/breakdown/stored.ts";
import type { Home } from "../../../supabase/functions/_shared/breakdown/types.ts";

import { breakdownLive } from "./storage";

type Answer = { data: unknown; error: unknown; count?: number | null };
interface Query extends PromiseLike<Answer> {
  eq(column: string, value: unknown): Query;
  in(column: string, values: readonly unknown[]): Query;
  is(column: string, value: null): Query;
  order(column: string, options: { ascending: boolean }): Query;
  limit(n: number): Query;
  range(from: number, to: number): Query;
}
/** The slice of the client these calls use. The tables are newer than the generated types. */
interface Client {
  from(table: string): { select(columns: string, options?: { count: "exact"; head: true }): Query };
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<Answer>;
}
const db = supabase as unknown as Client;

/** What five in progress and a few just drafted come to. */
const LISTED = 20;

export interface BreakdownRow {
  id: string;
  title: string;
  /** The tool that started it. */
  tool: string | null;
  workedAt: string;
  details: number;
  /** Unanswered. */
  questions: number;
}

/** The breakdowns in progress, last worked on first, or null while their tables aren't there. One whose build is written isn't here:
 * its draft is in the list instead. */
export async function listBreakdowns(userId: string): Promise<BreakdownRow[] | null> {
  if (!(await breakdownLive())) return null;
  const { data, error } = await db
    .from("breakdowns").select("id, title, started_by, worked_at")
    .eq("user_id", userId).eq("state", "in_progress").order("worked_at", { ascending: false }).limit(LISTED);
  if (error) throw buildLayerError("listBreakdowns", error);
  const rows = (data ?? []) as Array<{ id: string; title: string; started_by: string | null; worked_at: string }>;
  const count = async (query: Query) => {
    const answer = await query;
    if (answer.error) throw buildLayerError("listBreakdowns", answer.error);
    return answer.count ?? 0;
  };
  return Promise.all(rows.map(async (row) => {
    const [details, questions] = await Promise.all([
      count(db.from("breakdown_details").select("key", { count: "exact", head: true }).eq("breakdown_id", row.id)),
      count(db.from("breakdown_questions").select("key", { count: "exact", head: true }).eq("breakdown_id", row.id).is("answer", null)),
    ]);
    return { id: row.id, title: row.title, tool: row.started_by, workedAt: row.worked_at, details, questions };
  }));
}

export interface DraftNodes {
  title: string | null;
  outcome: string | null;
  making: Record<string, unknown> | null;
  nodes: Array<StoredNode & { position: number | null }>;
}

export interface OpenedBreakdown {
  id: string;
  title: string;
  tool: string | null;
  createdAt: string;
  workedAt: string;
  data: StoredBreakdown;
  /** The draft written from it, once there is one. */
  draft: DraftNodes | null;
  /** Its build is posted: nothing more is written to it. */
  posted: boolean;
}

/** One of the builder's breakdowns with its words, and the draft written from it. Null when it isn't there, or isn't theirs. */
export async function readBreakdown(id: string): Promise<OpenedBreakdown | null> {
  const [row, state] = await Promise.all([
    db.from("breakdowns").select("id, title, started_by, created_at, worked_at, build_id").eq("id", id).limit(1),
    db.rpc("breakdown_state", { _id: id, _text: true }),
  ]);
  if (row.error) throw buildLayerError("readBreakdown", row.error);
  const about = (row.data as Array<{ id: string; title: string; started_by: string | null; created_at: string; worked_at: string; build_id: string | null }> | null)?.[0];
  if (!about) return null;
  if (state.error) throw buildLayerError("readBreakdown", state.error);
  const build = about.build_id ? await readDraft(about.build_id) : null;
  return {
    id: about.id, title: about.title, tool: about.started_by, createdAt: about.created_at, workedAt: about.worked_at,
    data: state.data as StoredBreakdown,
    draft: build?.draft ?? null,
    posted: build?.posted ?? false,
  };
}

const PAGE = 1_000;
async function readDraft(buildId: string): Promise<{ draft: DraftNodes; posted: boolean } | null> {
  const { data, error } = await db.from("builds").select("title, outcome, making, status").eq("id", buildId).limit(1);
  if (error) throw buildLayerError("readBreakdown", error);
  const build = (data as Array<Omit<DraftNodes, "nodes"> & { status: string }> | null)?.[0];
  if (!build) return null;
  const nodes: DraftNodes["nodes"] = [];
  // PostgREST answers with a thousand rows at most.
  for (let from = 0; from < 10 * PAGE; from += PAGE) {
    const page = await db.from("build_nodes").select("id, parent_id, type, title, payload, source_ref, position").eq("build_id", buildId).order("id", { ascending: true }).range(from, from + PAGE - 1);
    if (page.error) throw buildLayerError("readBreakdown", page.error);
    const rows = (page.data ?? []) as DraftNodes["nodes"];
    nodes.push(...rows);
    if (rows.length < PAGE) break;
  }
  return { draft: { title: build.title, outcome: build.outcome, making: build.making, nodes }, posted: build.status !== "draft" };
}

async function record(id: string, findings: Record<string, unknown[]>, what: string): Promise<void> {
  const { data, error } = await db.rpc("record_findings", { _id: id, _findings: findings });
  if (error) throw buildLayerError(what, error);
  if (((data as { refused?: unknown[] } | null)?.refused ?? []).length > 0) throw buildLayerError(what, new Error("not every finding was stored"));
}

/** The builder's answer, in their own words. The AI reads it at its next pass. */
export const answerQuestion = (id: string, question: string, answer: string): Promise<void> => record(id, { answers: [{ question, answer }] }, "answerQuestion");

/** Where each of these details goes now. */
export async function placeDetails(id: string, homes: Array<Home & { detail: string }>): Promise<void> {
  for (let at = 0; at < homes.length; at += MAX_FINDINGS_PER_CALL) await record(id, { homes: homes.slice(at, at + MAX_FINDINGS_PER_CALL) }, "placeDetails");
}

/** What is open or kept back now, as the draft's gaps. */
export async function joinDraft(id: string, buildId: string, gaps: Array<{ text: string; where: string | null }>): Promise<void> {
  const { error } = await db.rpc("join_breakdown_draft", { _id: id, _draft_id: buildId, _gaps: gaps });
  if (error) throw buildLayerError("joinDraft", error);
}

export async function deleteBreakdown(id: string): Promise<void> {
  const { error } = await db.rpc("delete_breakdown", { _id: id });
  if (error) throw buildLayerError("deleteBreakdown", error);
}

export interface StepDetail {
  key: string;
  text: string;
  exact: string[];
}

/** What one step of the draft was written to hold, by the key it was composed with. */
export async function detailsHeldBy(breakdownId: string, key: string): Promise<StepDetail[]> {
  const { data, error } = await db.from("breakdown_details").select("key, text, exact").eq("breakdown_id", breakdownId).eq("home_in", key)
    .in("home_how", ["said", "carried", "checked", "set_up", "variable"]).order("n", { ascending: true }).limit(PAGE);
  if (error) throw buildLayerError("detailsHeldBy", error);
  return ((data ?? []) as StepDetail[]).map((row) => ({ ...row, exact: row.exact ?? [] }));
}

/** The breakdown a draft was written from, for the composer's link to it. */
export async function breakdownOfDraft(buildId: string): Promise<string | null> {
  if (!(await breakdownLive())) return null;
  const { data, error } = await db.from("breakdowns").select("id").eq("build_id", buildId).limit(1);
  if (error) throw buildLayerError("breakdownOfDraft", error);
  return (data as Array<{ id: string }> | null)?.[0]?.id ?? null;
}
