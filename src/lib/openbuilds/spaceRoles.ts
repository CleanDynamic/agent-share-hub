// CM-10: who runs a space, what it is for, proposing one, moving a post, and Report this work. Read and written defensively.
//
// Everything new comes from supabase/migrations/20261219120000_cm10_spaces.sql (written, not applied). The way `postColumns.ts` learns
// about CM-03's columns: the first read that finds `purpose_examples`, `not_for` and `space_info` missing (Postgres 42703, PostgREST
// PGRST204, by code and never by words) is remembered and read again without them; a missing table (42P01, PGRST205, PGRST200) means
// that feature is off. Off draws nothing: no Space information, no examples, no Propose a space, no redirects, no Report this work.
// Until then the creator runs the space, as the migration's backfill will say.

import { plainWords } from "@/lib/references/references";
import { currentUserId } from "@/lib/social/types";

import { isMissingColumn } from "./postColumns";
import { PostError, SPACE_COLUMNS, db, postLayerError, signedOut, toSpace, unique, type Space, type SpaceRow, type WorkSize } from "./types";
import { savedIds } from "./pending";

/* ── liveness ── */

/** null: not known yet. */
let extrasLive: boolean | null = null;
const missingTables = new Set<string>();

const MISSING_TABLE_CODES = new Set(["42P01", "PGRST205", "PGRST200", "PGRST202"]);
export const isMissingTable = (error: unknown): boolean => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && MISSING_TABLE_CODES.has(code);
};

/** Whether CM-10's space columns are known to be there (true), known to be missing (false), or not known yet (null). */
export const spaceExtrasLive = (): boolean | null => extrasLive;

/** For tests: forget what was learned. */
export const forgetSpaceExtras = (): void => {
  extrasLive = null;
  missingTables.clear();
};

export const SPACE_EXTRA_COLUMNS = "purpose_examples, not_for, space_info";

/** Run a read of spaces with CM-10's columns; if they are missing, run it again without them and remember. */
export async function readSpacesWith<T extends { error: unknown }>(run: (columns: string) => PromiseLike<T>): Promise<T> {
  const first = await run(extrasLive === false ? SPACE_COLUMNS : `${SPACE_COLUMNS}, ${SPACE_EXTRA_COLUMNS}`);
  if (!first.error) {
    if (extrasLive === null) extrasLive = true;
    return first;
  }
  if (extrasLive === false || !isMissingColumn(first.error)) return first;
  extrasLive = false;
  return run(SPACE_COLUMNS);
}

/** A read or write of a CM-10 table or function: a missing one answers null, is remembered, and is never a failure of the page. */
async function guarded<T>(name: string, operation: string, call: () => PromiseLike<{ data: T | null; error: unknown; status?: number | null }>): Promise<T | null> {
  if (missingTables.has(name)) return null;
  const response = await call();
  if (response.error) {
    if (isMissingTable(response.error)) {
      missingTables.add(name);
      return null;
    }
    throw postLayerError(operation, response);
  }
  return (response.data ?? null) as T | null;
}

/** Whether a CM-10 table or function is known to be missing. */
export const tableMissing = (name: string): boolean => missingTables.has(name);

const rpc = (fn: string, args: Record<string, unknown>) => db.rpc(fn as never, args as never) as unknown as PromiseLike<{ data: unknown; error: unknown; status?: number | null }>;

/* ── what a space is for ── */

export interface SpaceInfoLine {
  text: string;
  href: string | null;
}

export interface SpaceAbout {
  /** "RAG", "MCP", ...: the purpose's examples. */
  examples: string[];
  /** What doesn't belong. */
  notFor: string;
  /** Space information: up to three lines. */
  info: SpaceInfoLine[];
}

export const SPACE_INFO_MAX = 3;
export const SPACE_INFO_LINE_MAX = 200;

/** A link the database takes: a site path or an https address. Anything else is dropped. */
export const safeHref = (href: unknown): string | null => (typeof href === "string" && /^(\/[^/]|https:\/\/)/.test(href.trim()) ? href.trim() : null);

/** space_info as stored, made safe: at most three lines with words, each link a site path or https. */
export function parseSpaceInfo(value: unknown): SpaceInfoLine[] {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((line) => {
      const text = typeof (line as { text?: unknown } | null)?.text === "string" ? (line as { text: string }).text.trim() : "";
      return text ? [{ text: text.slice(0, SPACE_INFO_LINE_MAX), href: safeHref((line as { href?: unknown }).href) }] : [];
    })
    .slice(0, SPACE_INFO_MAX);
}

interface ExtraRow {
  purpose_examples?: unknown;
  not_for?: unknown;
  space_info?: unknown;
}

/** The extras of a row read with them, or null when the columns are not there. */
export function aboutOf(row: ExtraRow): SpaceAbout | null {
  if (!("purpose_examples" in row) && !("not_for" in row) && !("space_info" in row)) return null;
  return {
    examples: Array.isArray(row.purpose_examples) ? row.purpose_examples.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0) : [],
    notFor: typeof row.not_for === "string" ? row.not_for : "",
    info: parseSpaceInfo(row.space_info),
  };
}

/* ── who runs it ── */

export interface SpacePerson {
  id: string;
  handle: string | null;
  name: string | null;
  avatarUrl: string | null;
}

export type SpaceStandingRole = "member" | "moderator" | "runner";

interface MemberRow {
  user_id: string;
  role: SpaceStandingRole;
  created_at?: string;
  profile?: { username: string | null; display_name: string | null; avatar_url: string | null } | null;
}

export const personOf = (row: MemberRow): SpacePerson => ({ id: row.user_id, handle: row.profile?.username ?? null, name: row.profile?.display_name ?? null, avatarUrl: row.profile?.avatar_url ?? null });

/**
 * Who runs the space and who moderates it, from its runner and moderator rows. Before the migration nobody is a runner and the creator
 * runs it (the migration's backfill says the same); once it is live, the rows say.
 */
export function staffOf(rows: readonly MemberRow[], creator: SpacePerson, live: boolean | null): { runners: SpacePerson[]; moderators: SpacePerson[] } {
  const runners = rows.filter((row) => row.role === "runner").map(personOf);
  const moderators = rows.filter((row) => row.role === "moderator" && !(live !== true && row.user_id === creator.id)).map(personOf);
  if (runners.length === 0 && live !== true) return { runners: [creator], moderators };
  return { runners, moderators };
}

/** "Run by @kit and @maya", "Run by @kit, @ana and @maya". Nobody: null. */
export function runByLine(runners: readonly Pick<SpacePerson, "handle" | "name">[]): string | null {
  const names = runners.map((person) => (person.handle ? `@${person.handle}` : person.name?.trim() || "someone"));
  if (names.length === 0) return null;
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `Run by ${list}`;
}

/** The members' rows that count, read once: runners and moderators with their profiles. */
export async function readSpaceStaff(spaceId: string): Promise<MemberRow[]> {
  const response = await db
    .from("space_members")
    .select("user_id, role, created_at, profile:profiles(username, display_name, avatar_url)")
    .eq("space_id", spaceId)
    .in("role", ["moderator", "runner"])
    .order("created_at", { ascending: true })
    .limit(40);
  if (response.error) throw postLayerError("readSpaceStaff", response);
  return (response.data ?? []) as unknown as MemberRow[];
}

/* ── the rules the database keeps, for the page to say before it asks ── */

export interface RoleRow {
  userId: string;
  role: SpaceStandingRole;
}

/** Whether a change leaves the space a runner: the last runner cannot leave or step down. */
export function keepsARunner(rows: readonly RoleRow[], change: { userId: string; role: SpaceStandingRole | null }): boolean {
  const after = rows.flatMap((row) => (row.userId !== change.userId ? [row] : change.role ? [{ ...row, role: change.role }] : []));
  return after.some((row) => row.role === "runner");
}

export interface Handover {
  from: string | null;
  to: string;
  at: string;
}

/** A handover as the database makes it: they run it, the runner who handed it over moderates, and it is recorded. */
export function handOver(rows: readonly RoleRow[], from: string, to: string, at: string): { rows: RoleRow[]; record: Handover } {
  if (!rows.some((row) => row.userId === from && row.role === "runner")) throw new PostError("handOver", "Only a runner hands a space over.");
  if (from === to) throw new PostError("handOver", "Hand it to someone else.");
  if (!rows.some((row) => row.userId === to)) throw new PostError("handOver", "They need to be a member first.");
  return {
    rows: rows.map((row) => (row.userId === to ? { ...row, role: "runner" } : row.userId === from ? { ...row, role: "moderator" } : row)),
    record: { from, to, at },
  };
}

/* ── writes ── */

const refusedWith = (operation: string, response: { error: unknown; status?: number | null }) => {
  if (isMissingTable(response.error)) return new PostError(operation, "This isn't open yet.");
  return postLayerError(operation, response);
};

/** Moderators and runners: the space's information, up to three lines. */
export async function setSpaceInfo(spaceId: string, info: readonly SpaceInfoLine[]): Promise<void> {
  const lines = parseSpaceInfo(info.map((line) => ({ text: line.text, href: line.href })));
  const response = await rpc("set_space_info", { _space: spaceId, _info: lines });
  if (response.error) throw refusedWith("setSpaceInfo", response);
}

/** Runners: appoint a moderator, or take it back. */
export async function setSpaceModerator(spaceId: string, userId: string, on: boolean): Promise<void> {
  const response = await rpc("set_space_moderator", { _space: spaceId, _user: userId, _on: on });
  if (response.error) throw refusedWith("setSpaceModerator", response);
}

/** Runners: hand the space to another member, recorded. */
export async function handOverSpace(spaceId: string, toUserId: string): Promise<void> {
  const response = await rpc("hand_over_space", { _space: spaceId, _to: toUserId });
  if (response.error) throw refusedWith("handOverSpace", response);
}

/** Moderators: move a post to another space, with why. The space it left keeps a redirect. */
export async function movePost(postId: string, toSpaceId: string, reason: string): Promise<void> {
  if (!reason.trim()) throw new PostError("movePost", "Say why it is moving.");
  const response = await rpc("move_post", { _post: postId, _to: toSpaceId, _reason: reason.trim() });
  if (response.error) throw refusedWith("movePost", response);
}

/** The space's own fields a runner changes. */
export interface SpacePurposeInput {
  description?: string;
  rules?: string;
  examples?: string[];
  notFor?: string;
}

export async function updateSpacePurpose(spaceId: string, input: SpacePurposeInput): Promise<Space> {
  const columns: Record<string, unknown> = {
    ...(input.description !== undefined ? { description: input.description } : null),
    ...(input.rules !== undefined ? { rules: input.rules } : null),
    ...(input.examples !== undefined && extrasLive !== false ? { purpose_examples: unique(input.examples.map((entry) => entry.trim()).filter(Boolean)).slice(0, 8) } : null),
    ...(input.notFor !== undefined && extrasLive !== false ? { not_for: input.notFor } : null),
  };
  const response = await db.from("spaces").update(columns).eq("id", spaceId).select(SPACE_COLUMNS).limit(1).maybeSingle();
  if (response.error) throw postLayerError("updateSpacePurpose", response);
  if (!response.data) throw new PostError("updateSpacePurpose", "Only the people who run a space change what it's for.");
  return toSpace(response.data as SpaceRow);
}

/* ── redirects ── */

export interface PostMove {
  postId: string;
  title: string;
  to: { slug: string; name: string };
  reason: string;
  movedAt: string;
}

interface MoveRow {
  post_id: string;
  reason: string;
  moved_at: string;
  to?: { slug: string; name: string } | null;
  post?: { title?: string | null; body?: string | null; hidden_by?: string | null } | null;
}

/** "Moved to Apps and coding". */
export const movedLine = (to: string): string => `Moved to ${to}`;

/** The redirects a space shows: the posts moved out of it, newest first, each once (its latest move), never a hidden one. */
export function redirectsOf(rows: readonly MoveRow[]): PostMove[] {
  const seen = new Set<string>();
  return [...rows]
    .sort((a, b) => b.moved_at.localeCompare(a.moved_at))
    .flatMap((row) => {
      if (seen.has(row.post_id) || !row.to || row.post?.hidden_by) return [];
      seen.add(row.post_id);
      const title = row.post?.title?.trim() || plainWords(row.post?.body ?? "").split("\n").map((line) => line.trim()).find(Boolean) || "A post";
      return [{ postId: row.post_id, title, to: { slug: row.to.slug, name: row.to.name }, reason: row.reason, movedAt: row.moved_at }];
    });
}

/** The posts moved out of a space. Before the migration: none. */
export async function listSpaceRedirects(spaceId: string): Promise<PostMove[]> {
  const rows = await guarded<MoveRow[]>("post_moves", "listSpaceRedirects", () =>
    (db
      .from("post_moves")
      .select("post_id, reason, moved_at, to:spaces!post_moves_to_space_id_fkey(slug, name), post:openbuild_posts!post_moves_post_id_fkey(title, body, hidden_by)")
      .eq("from_space_id", spaceId)
      .order("moved_at", { ascending: false })
      .limit(20)) as unknown as PromiseLike<{ data: MoveRow[] | null; error: unknown }>,
  );
  return redirectsOf(rows ?? []);
}

/* ── proposing a space ── */

export interface SpaceProposalInput {
  name: string;
  purpose: string;
  examples: [string, string];
  runnerIds: string[];
  closestSpaceIds: string[];
}

export interface SpaceProposal {
  id: string;
  name: string;
  status: "open" | "opened" | "declined";
  declineReason: string | null;
  createdAt: string;
}

/** What is missing from a proposal, in words; null when it can be sent. */
export function proposalRefusal(input: Pick<SpaceProposalInput, "name" | "purpose" | "examples" | "runnerIds">): string | null {
  if (!input.name.trim()) return "Name";
  if (!input.purpose.trim()) return "What it's for";
  if (input.examples.some((entry) => !entry.trim())) return "Two example posts";
  if (input.runnerIds.length === 0) return "Who will run it";
  return null;
}

/** The reader's own proposals, newest first. null: proposing is not open yet (the table is missing). */
export async function listMyProposals(): Promise<SpaceProposal[] | null> {
  const userId = await currentUserId();
  if (!userId) return [];
  const rows = await guarded<{ id: string; name: string; status: SpaceProposal["status"]; decline_reason: string | null; created_at: string }[]>("space_proposals", "listMyProposals", () =>
    db.from("space_proposals").select("id, name, status, decline_reason, created_at").eq("proposer_id", userId).order("created_at", { ascending: false }).limit(10),
  );
  if (rows === null) return tableMissing("space_proposals") ? null : [];
  return rows.map((row) => ({ id: row.id, name: row.name, status: row.status, declineReason: row.decline_reason, createdAt: row.created_at }));
}

export async function proposeSpace(input: SpaceProposalInput): Promise<void> {
  const userId = await currentUserId();
  if (!userId) throw signedOut("proposeSpace");
  const missing = proposalRefusal(input);
  if (missing) throw new PostError("proposeSpace", `Required: ${missing}`);
  const response = await db.from("space_proposals").insert({
    proposer_id: userId,
    name: input.name.trim(),
    purpose: input.purpose.trim(),
    example_posts: input.examples.map((entry) => entry.trim()),
    runner_ids: unique([userId, ...input.runnerIds]).slice(0, 5),
    closest_space_ids: unique(input.closestSpaceIds).slice(0, 5),
  });
  if (response.error) throw refusedWith("proposeSpace", response);
}

/* ── Find spaces ── */

export interface FoundSpace {
  space: Space;
  about: SpaceAbout | null;
  runners: SpacePerson[];
}

export type FindOrder = "az" | "newest";

/** Search over name and purpose, then A to Z or newest. Never by members or posts. Pure. */
export function findSpaces(found: readonly FoundSpace[], query: string, order: FindOrder): FoundSpace[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (entry: FoundSpace) => {
    const hay = [entry.space.name, entry.space.description, ...(entry.about?.examples ?? [])].join(" ").toLowerCase();
    return words.every((word) => hay.includes(word));
  };
  const out = found.filter(hit);
  return order === "az" ? out.sort((a, b) => a.space.name.localeCompare(b.space.name, "en-GB", { sensitivity: "base" })) : out.sort((a, b) => b.space.createdAt.localeCompare(a.space.createdAt));
}

/** Every space with what it's for and who runs it: two requests. */
export async function listFoundSpaces(): Promise<FoundSpace[]> {
  const spaces = await readSpacesWith((columns) => db.from("spaces").select(columns).order("created_at", { ascending: false }).limit(200));
  if (spaces.error) throw postLayerError("listFoundSpaces", spaces);
  const rows = (spaces.data ?? []) as unknown as (SpaceRow & ExtraRow)[];
  if (rows.length === 0) return [];
  const staff = await db
    .from("space_members")
    .select("space_id, user_id, role, profile:profiles(username, display_name, avatar_url)")
    .in("space_id", rows.map((row) => row.id))
    .in("role", ["moderator", "runner"])
    .order("created_at", { ascending: true })
    .limit(400);
  if (staff.error) throw postLayerError("listFoundSpaces", staff);
  const bySpace = new Map<string, MemberRow[]>();
  for (const row of (staff.data ?? []) as unknown as (MemberRow & { space_id: string })[]) bySpace.set(row.space_id, [...(bySpace.get(row.space_id) ?? []), row]);
  const creators = await db.from("profiles").select("id, username, display_name").in("id", unique(rows.map((row) => row.creator_id))).limit(rows.length);
  const creatorOf = new Map(((creators.data ?? []) as { id: string; username: string | null; display_name: string | null }[]).map((row) => [row.id, row]));
  return rows.map((row) => {
    const creator = creatorOf.get(row.creator_id);
    const person: SpacePerson = { id: row.creator_id, handle: creator?.username ?? null, name: creator?.display_name ?? null, avatarUrl: null };
    return { space: toSpace(row), about: aboutOf(row), runners: staffOf(bySpace.get(row.id) ?? [], person, extrasLive).runners };
  });
}

/* ── Report this work ── */

export type WorkReportReason = "private_data" | "key" | "ownership" | "abuse" | "dangerous";

export const WORK_REPORT_REASONS: ReadonlyArray<{ value: WorkReportReason; label: string }> = [
  { value: "private_data", label: "Private data" },
  { value: "key", label: "A key or password" },
  { value: "ownership", label: "Not theirs to share" },
  { value: "abuse", label: "Abuse" },
  { value: "dangerous", label: "Dangerous material" },
];

/** The piece a report names: where it was shared, and the snapshot it saw. */
export interface WorkRef {
  postId: string;
  position: number;
  kind: WorkSize | "media";
  /** The piece's ids and copy, as `sharedKey` names it (CM-07): the database keeps the same as `work_key`. */
  snapshotKey: string;
}

/** What the report says it is about: the piece, its snapshot, the reason. Pure, so a test can read it. */
export function workReportRow(ref: WorkRef, workKey: string, reporterId: string, reason: WorkReportReason, note: string): Record<string, unknown> {
  const clean = note.trim();
  return { post_id: ref.postId, position: ref.position, kind: ref.kind, work_key: workKey, reporter_id: reporterId, reason, note: clean ? clean.slice(0, 500) : null };
}

/** File a report. The work_key is read from the attachment itself, so the report names the snapshot it saw. */
export async function reportWork(ref: WorkRef, reason: WorkReportReason, note = ""): Promise<void> {
  const userId = await currentUserId();
  if (!userId) throw signedOut("reportWork");
  const found = await db.from("post_attachments").select("work_key").eq("post_id", ref.postId).eq("position", ref.position).limit(1).maybeSingle();
  if (found.error) throw refusedWith("reportWork", found);
  const workKey = (found.data as { work_key?: string | null } | null)?.work_key;
  if (!workKey) throw new PostError("reportWork", "That piece is no longer there.");
  const response = await db.from("work_reports").insert(workReportRow(ref, workKey, userId, reason, note));
  if (response.error && (response.error as { code?: string }).code !== "23505") throw refusedWith("reportWork", response);
}

export interface WorkAppearance {
  postId: string;
  rootId: string;
  position: number;
  hidden: boolean;
}

/** Where else the same snapshot appears, for the moderation view. */
export async function workAppearances(postId: string, position: number): Promise<WorkAppearance[]> {
  const rows = await guarded<{ post_id: string; root_id: string; position: number; hidden: boolean }[]>("work_appearances", "workAppearances", () => rpc("work_appearances", { _post: postId, _position: position }) as never);
  return (rows ?? []).map((row) => ({ postId: row.post_id, rootId: row.root_id, position: row.position, hidden: row.hidden }));
}

/** Hide a piece everywhere the site shows that snapshot. Returns how many places. */
export async function hideWork(postId: string, position: number, reason: string): Promise<number> {
  if (!reason.trim()) throw new PostError("hideWork", "Say why it is hidden.");
  const response = await rpc("hide_work", { _post: postId, _position: position, _reason: reason.trim() });
  if (response.error) throw refusedWith("hideWork", response);
  return typeof response.data === "number" ? response.data : 0;
}

export async function unhideWork(postId: string, position: number): Promise<void> {
  const response = await rpc("unhide_work", { _post: postId, _position: position });
  if (response.error) throw refusedWith("unhideWork", response);
}

export async function askWorkReview(postId: string, position: number): Promise<void> {
  const response = await rpc("ask_work_review", { _post: postId, _position: position });
  if (response.error) throw refusedWith("askWorkReview", response);
}

export interface HiddenWork {
  postId: string;
  position: number;
  reason: string;
  reviewAsked: boolean;
}

/** The hidden pieces of these posts the reader may see (their own, or as a moderator). Before the migration: none. */
export async function listHiddenWork(postIds: readonly string[]): Promise<HiddenWork[]> {
  const ids = unique(savedIds(postIds));
  if (ids.length === 0 || extrasLive === false) return [];
  const response = await db.from("post_attachments").select("post_id, position, hidden_reason, review_asked_at").in("post_id", ids).not("hidden_by", "is", null).limit(100);
  if (response.error) {
    if (isMissingColumn(response.error) || isMissingTable(response.error)) return [];
    throw postLayerError("listHiddenWork", response);
  }
  return ((response.data ?? []) as { post_id: string; position: number; hidden_reason: string | null; review_asked_at: string | null }[]).map((row) => ({
    postId: row.post_id,
    position: row.position,
    reason: row.hidden_reason ?? "",
    reviewAsked: row.review_asked_at !== null,
  }));
}

/** "Hidden by a moderator. Reason: <reason>." */
export const hiddenWorkLine = (reason: string): string => `Hidden by a moderator. Reason: ${reason.trim() || "not given"}.`;
