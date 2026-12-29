/* MC-07: the hub on Drafts. What the page reads to show the builder's connected tools, every source each one sent,
   the sources grouped into likely builds, and every read; and the writes the hub makes (a suggestion asked for, a
   group dismissed, a tool's switches, a tool disconnected).

   THE HUB IS ON WHEN public.source_groups AND suggest_source_groups() ANSWER (20261228120000_mc07_hub.sql, written, not
   applied), the function with a count. Until then
   `readHub` says `live: false` and the Drafts page is today's. The tables later prompts add are read the same way:
   `public.source_reads` (MC-08) and `public.connector_permissions` (MC-09). Missing, each says so and its section is
   not drawn (reads) or shows the defaults, not changeable (switches). Nothing here invents a column those prompts name.

   CONNECTED TOOLS ARE SUPABASE'S OWN GRANTS (`listApps`, src/lib/settings/apps.ts). What each one sent is joined on
   `client_id`, which MC-05 and MC-06 store from the verified token. Disconnect is `revokeApp`: the block (MC-01), then
   the grant. A tool's sources stay where they are.

   EVERYTHING HERE IS METADATA. No read selects a source's text, which stays in the private bucket. Titles, names and
   repo names are the builder's own data, shown as text. */

import { supabase } from "@/integrations/supabase/client";
import { listApps, revokeApp, type ConnectedApp } from "@/lib/settings/apps";

import { isMissingTable } from "./sources";

/* ── what the hub holds ── */

export type Scope = "sources_write" | "drafts_write" | "sources_read" | "proposals_write";

/** The four switches, in the order Connect and Manage show them, with the reference README's defaults. */
export const SWITCHES: ReadonlyArray<{ key: Scope; label: string; on: boolean }> = [
  { key: "sources_write", label: "Send to your Sources", on: true },
  { key: "drafts_write", label: "Compose drafts", on: true },
  { key: "sources_read", label: "Read your Sources", on: false },
  { key: "proposals_write", label: "Prepare posts and replies", on: false },
];

export type Permissions = Record<Scope, boolean>;

export const DEFAULT_PERMISSIONS: Permissions = Object.fromEntries(SWITCHES.map((s) => [s.key, s.on])) as Permissions;

export interface HubSource {
  id: string;
  clientId: string | null;
  /** The harness or app it came from ("Claude Code"), or null. */
  tool: string | null;
  title: string | null;
  sourceKind: string | null;
  /** The repo, folder or project it came from, from its hints; null when it has none. */
  project: string | null;
  knownLosses: string[];
  revision: number;
  createdAt: string;
  updatedAt: string;
  /** Its latest import that carries a proposal: what Compose here and Send raw add to a draft. */
  importId: string | null;
  /** Some import of it is in a draft, or a composed draft names it. */
  inBuild: boolean;
}

export interface Reason {
  code: "same_repo" | "same_folder" | "same_project" | "shared_files" | "overlapping_times" | string;
  value?: string;
  count?: number;
}

export interface HubGroup {
  id: string;
  name: string;
  origin: "suggested" | "builder" | "tool" | string;
  reasons: Reason[];
  /** Its sources' ids, in time order (oldest first). */
  sourceIds: string[];
}

export interface HubTool {
  clientId: string;
  name: string;
  connectedAt: string;
  /** The newest thing it sent (a source or a composed draft), or null. */
  lastSentAt: string | null;
  /** From MC-09's table, or the defaults. */
  permissions: Permissions;
  /** Its block is newer than its grant: Disconnect wrote the block and the grant has not gone yet. */
  blocked: boolean;
}

export interface HubRead {
  clientId: string | null;
  tool: string | null;
  sourceIds: string[];
  groupId: string | null;
  /** Which read (MC-08, MC-14, RE-02, RE-06, RE-12, RE-17): list_my_work, list_sources, get_source, list_notifications, get_notification_context, breakdown, draft, making, get_feed, collection. */
  kind: string | null;
  at: string;
}

export interface ComposedByTool {
  buildId: string;
  clientId: string | null;
  composedBy: string | null;
  composedAt: string;
}

export interface HubData {
  live: true;
  sources: HubSource[];
  /** Kept sources in all, which can be more than the page read. */
  sourceCount: number;
  groups: HubGroup[];
  tools: HubTool[];
  /** False until MC-08's read log is there: the reads sections are not drawn. */
  readsLive: boolean;
  /** The last seven days, newest first. */
  reads: HubRead[];
  /** False until MC-09's switches are there: Manage shows the defaults, not changeable. */
  permissionsLive: boolean;
  composed: ComposedByTool[];
}

export type HubState = HubData | { live: false };

export const HUB_NOT_LIVE: HubState = { live: false };

/** The sources the page reads at most; the count says how many there are in all. */
export const HUB_SOURCES_MAX = 200;
/** Imports read to find each source's latest and whether it is in a draft. */
const HUB_IMPORTS_MAX = 1000;
const WEEK_MS = 7 * 86_400_000;

/* ── the client slice ── */

type Answer = { data: unknown; error: unknown; count?: number | null };

/** A query: any of these filters, then awaited. The narrowest shape the reads below use, so a test can stand in for it. */
export interface HubQuery extends PromiseLike<Answer> {
  eq(column: string, value: unknown): HubQuery;
  is(column: string, value: null): HubQuery;
  not(column: string, op: string, value: unknown): HubQuery;
  in(column: string, values: readonly unknown[]): HubQuery;
  gte(column: string, value: string): HubQuery;
  order(column: string, options: { ascending: boolean }): HubQuery;
  limit(n: number): HubQuery;
  select(columns: string): HubQuery;
}

export interface HubClient {
  from(table: string): {
    select(columns: string, options?: { count?: "exact" }): HubQuery;
    update(patch: Record<string, unknown>): HubQuery;
    upsert(row: Record<string, unknown>, options?: { onConflict?: string }): HubQuery;
  };
  rpc(fn: string, params?: Record<string, unknown>): PromiseLike<Answer>;
}

export interface HubDeps {
  client: HubClient;
  apps: () => Promise<ConnectedApp[]>;
  revoke: (clientId: string) => Promise<void>;
}

/** The grants, or none when the auth server cannot list them or the list fails: the rest of the hub still shows. */
const appsListed = async (): Promise<ConnectedApp[]> => {
  try {
    const state = await listApps();
    return state.state === "listed" ? state.apps : [];
  } catch (error) {
    // eslint-disable-next-line no-console -- a deliberate, structured log: the hub is drawn without its tools
    console.error("[Drafts] listApps failed", (error as { code?: string; status?: number })?.code ?? (error as { status?: number })?.status ?? "unknown");
    return [];
  }
};

const deps = (): HubDeps => ({ client: supabase as unknown as HubClient, apps: appsListed, revoke: revokeApp });

/* ── reading ── */

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value.trim() : null);

/** The repo, folder or project a source's hints name, in that order. */
export function projectOf(hints: unknown): string | null {
  if (!hints || typeof hints !== "object" || Array.isArray(hints)) return null;
  const h = hints as Record<string, unknown>;
  return text(h.repo) ?? text(h.folder) ?? text(h.project);
}

const later = (a: string | null, b: string | null): string | null => (!a ? b : !b ? a : a > b ? a : b);

/** A table that is not there yet answers `null`; any other failure throws. */
async function optional<T>(query: PromiseLike<Answer>): Promise<T[] | null> {
  const { data, error } = await query;
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  return (data ?? []) as T[];
}

/**
 * Everything the hub shows, in one read. Asks the database for its suggestion first (a failure there is logged and the
 * groups already stored are shown). `live: false` when the MC-07 migration is not applied.
 */
export async function readHub(userId: string | null, now: number = Date.now(), d: HubDeps = deps()): Promise<HubState> {
  if (!userId) return HUB_NOT_LIVE;
  const { client } = d;

  const probe = await optional<{ id: string }>(client.from("source_groups").select("id").limit(1));
  if (probe === null) return HUB_NOT_LIVE;

  /* The suggestion is MC-07's own function, so it is the second half of the probe: it answers a count. A function that
     is not there (PostgREST PGRST202, Postgres 42883), or an answer that is not a count, is not MC-07's: the page stays
     as it was. Any other failure is logged and the groups already stored are shown. */
  const suggested = await client.rpc("suggest_source_groups");
  if (suggested.error) {
    const code = (suggested.error as { code?: string }).code ?? "unknown";
    if (code === "PGRST202" || code === "42883") return HUB_NOT_LIVE;
    // eslint-disable-next-line no-console -- a deliberate, structured log: the stored groups are still shown
    console.error("[Drafts] suggest_source_groups failed", code);
  } else if (typeof suggested.data !== "number") {
    return HUB_NOT_LIVE;
  }

  const since = new Date(now - WEEK_MS).toISOString();
  const [sourcesAnswer, groups, members, imports, composed, reads, permissions, blocks, apps] = await Promise.all([
    client
      .from("import_sources")
      .select("id, client_id, tool, title, source_kind, project_hints, known_losses, revision, created_at, updated_at", { count: "exact" })
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(HUB_SOURCES_MAX),
    optional<{ id: string; name: string; origin: string; reasons: unknown }>(
      client.from("source_groups").select("id, name, origin, reasons, updated_at").eq("user_id", userId).is("dismissed_at", null).order("updated_at", { ascending: false }),
    ),
    optional<{ group_id: string; source_id: string }>(client.from("source_group_members").select("group_id, source_id").eq("user_id", userId)),
    optional<{ id: string; source_id: string; build_id: string | null; status: string; created_at: string }>(
      client
        .from("import_sessions")
        .select("id, source_id, build_id, status, created_at")
        .eq("user_id", userId)
        .not("source_id", "is", null)
        .order("created_at", { ascending: false })
        .limit(HUB_IMPORTS_MAX),
    ),
    optional<{ build_id: string; client_id: string | null; composed_by: string | null; composed_at: string; source_ids: string[] | null }>(
      client.from("composed_drafts").select("build_id, client_id, composed_by, composed_at, source_ids").eq("user_id", userId).order("composed_at", { ascending: false }),
    ),
    optional<{ client_id: string | null; tool: string | null; kind: string | null; source_ids: string[] | null; group_id: string | null; at: string }>(
      client.from("source_reads").select("client_id, tool, kind, source_ids, group_id, at").eq("user_id", userId).gte("at", since).order("at", { ascending: false }).limit(500),
    ),
    optional<Record<string, unknown>>(client.from("connector_permissions").select("client_id, sources_write, drafts_write, sources_read, proposals_write").eq("user_id", userId)),
    optional<{ client_id: string; blocked_at: string }>(client.from("blocked_grants").select("client_id, blocked_at").eq("user_id", userId)),
    d.apps(),
  ]);

  if (sourcesAnswer.error) {
    if (isMissingTable(sourcesAnswer.error)) return HUB_NOT_LIVE;
    throw sourcesAnswer.error;
  }
  const rows = (sourcesAnswer.data ?? []) as Array<Record<string, unknown>>;

  /* Each source's latest import with a proposal, and whether any of its imports is in a draft. */
  const latestImport = new Map<string, string>();
  const inDraft = new Set<string>();
  for (const row of imports ?? []) {
    if (row.build_id) inDraft.add(row.source_id);
    if (!latestImport.has(row.source_id) && (row.status === "parsed" || row.status === "claimed")) latestImport.set(row.source_id, row.id);
  }
  for (const draft of composed ?? []) for (const id of draft.source_ids ?? []) inDraft.add(id);

  const sources: HubSource[] = rows.map((row) => ({
    id: String(row.id),
    clientId: text(row.client_id),
    tool: text(row.tool),
    title: text(row.title),
    sourceKind: text(row.source_kind),
    project: projectOf(row.project_hints),
    knownLosses: Array.isArray(row.known_losses) ? (row.known_losses as unknown[]).filter((c): c is string => typeof c === "string") : [],
    revision: typeof row.revision === "number" ? row.revision : 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at ?? row.created_at),
    importId: latestImport.get(String(row.id)) ?? null,
    inBuild: inDraft.has(String(row.id)),
  }));
  const byId = new Map(sources.map((s) => [s.id, s]));

  const memberIds = new Map<string, string[]>();
  for (const m of members ?? []) {
    if (!byId.has(m.source_id)) continue;
    memberIds.set(m.group_id, [...(memberIds.get(m.group_id) ?? []), m.source_id]);
  }
  const hubGroups: HubGroup[] = (groups ?? [])
    .map((g) => ({
      id: g.id,
      name: g.name,
      origin: g.origin,
      reasons: Array.isArray(g.reasons) ? (g.reasons as Reason[]).filter((r) => r && typeof r.code === "string") : [],
      sourceIds: (memberIds.get(g.id) ?? []).sort((a, b) => (byId.get(a)!.createdAt < byId.get(b)!.createdAt ? -1 : 1)),
    }))
    .filter((g) => g.sourceIds.length > 0);

  const perms = new Map<string, Permissions>();
  for (const row of permissions ?? []) {
    const clientId = text(row.client_id);
    if (!clientId) continue;
    perms.set(clientId, Object.fromEntries(SWITCHES.map((s) => [s.key, typeof row[s.key] === "boolean" ? (row[s.key] as boolean) : s.on])) as Permissions);
  }
  const blockedAt = new Map((blocks ?? []).map((b) => [b.client_id, b.blocked_at]));
  const lastSent = new Map<string, string>();
  for (const s of sources) if (s.clientId) lastSent.set(s.clientId, later(lastSent.get(s.clientId) ?? null, s.createdAt)!);
  for (const c of composed ?? []) if (c.client_id) lastSent.set(c.client_id, later(lastSent.get(c.client_id) ?? null, c.composed_at)!);

  /* Newest sender first, as the hub lists them; a tool that has sent nothing after those, newest grant first. */
  const tools: HubTool[] = apps.map((app) => {
    const block = blockedAt.get(app.clientId) ?? blockedAt.get("*") ?? null;
    return {
      clientId: app.clientId,
      name: app.name,
      connectedAt: app.grantedAt,
      lastSentAt: lastSent.get(app.clientId) ?? null,
      permissions: perms.get(app.clientId) ?? DEFAULT_PERMISSIONS,
      blocked: block !== null && Date.parse(block) >= Date.parse(app.grantedAt),
    };
  }).sort((a, b) => (b.lastSentAt ?? "").localeCompare(a.lastSentAt ?? "") || b.connectedAt.localeCompare(a.connectedAt));

  return {
    live: true,
    sources,
    sourceCount: sourcesAnswer.count ?? sources.length,
    groups: hubGroups,
    tools,
    readsLive: reads !== null,
    reads: (reads ?? []).map((r) => ({ clientId: r.client_id, tool: r.tool, sourceIds: r.source_ids ?? [], groupId: r.group_id, kind: r.kind ?? null, at: r.at })),
    permissionsLive: permissions !== null,
    composed: (composed ?? []).map((c) => ({ buildId: c.build_id, clientId: c.client_id, composedBy: c.composed_by, composedAt: c.composed_at })),
  };
}

/* ── writing ── */

/** The builder says a suggested group is not one build. It is not suggested again. */
export async function dismissGroup(groupId: string, d: HubDeps = deps()): Promise<void> {
  const { error } = await d.client.from("source_groups").update({ dismissed_at: new Date().toISOString() }).eq("id", groupId).select("id");
  if (error) throw error;
}

/** MC-09's switch, turned on or off for one tool. Only called when `permissionsLive`. */
export async function setPermission(userId: string, clientId: string, current: Permissions, key: Scope, on: boolean, d: HubDeps = deps()): Promise<void> {
  const row = { user_id: userId, client_id: clientId, ...current, [key]: on, updated_at: new Date().toISOString() };
  const { error } = await d.client.from("connector_permissions").upsert(row, { onConflict: "user_id,client_id" }).select("client_id");
  if (error) throw error;
}

/**
 * Disconnect: the block first, then the grant (`revokeApp`, MC-01). Its sources stay in the builder's Sources: nothing
 * here touches them.
 */
export async function disconnectTool(clientId: string, d: HubDeps = deps()): Promise<void> {
  await d.revoke(clientId);
}

/* ── MC-09: one tool's switches, for the consent screen ── */

export interface ToolPermissions {
  /** connector_permissions answers: the switches can be stored. */
  live: boolean;
  permissions: Permissions;
}

/** The builder's switches for one tool: the stored row, or the defaults. `live: false` until MC-09's table answers. */
export async function readToolPermissions(userId: string, clientId: string, d: Pick<HubDeps, "client"> = deps()): Promise<ToolPermissions> {
  const { data, error } = await d.client
    .from("connector_permissions")
    .select("client_id, sources_write, drafts_write, sources_read, proposals_write")
    .eq("user_id", userId)
    .eq("client_id", clientId)
    .limit(1);
  if (error) {
    if (isMissingTable(error)) return { live: false, permissions: DEFAULT_PERMISSIONS };
    throw error;
  }
  const row = ((Array.isArray(data) ? data[0] : null) ?? {}) as Record<string, unknown>;
  return {
    live: true,
    permissions: Object.fromEntries(SWITCHES.map((s) => [s.key, typeof row[s.key] === "boolean" ? (row[s.key] as boolean) : s.on])) as Permissions,
  };
}

/** All four of one tool's switches, stored at once (the consent screen's Allow). */
export async function saveToolPermissions(userId: string, clientId: string, permissions: Permissions, d: Pick<HubDeps, "client"> = deps()): Promise<void> {
  const row = { user_id: userId, client_id: clientId, ...permissions, updated_at: new Date().toISOString() };
  const { error } = await d.client.from("connector_permissions").upsert(row, { onConflict: "user_id,client_id" }).select("client_id");
  if (error) throw error;
}
