// =============================================================================
// buildgallery — mcp: what a connected tool may do (MC-09)
// =============================================================================
// The builder chooses, per connected tool, four switches (design/reference/connector/README.md, Permissions):
//
//   Send to your Sources       sources:write    on by default
//   Compose drafts             drafts:write     on by default
//   Read your Sources          sources:read     off by default
//   Prepare posts and replies  proposals:write  off by default
//
// They live in public.connector_permissions (20261230120000_mc09_connect.sql), set on the consent screen and on Drafts,
// Manage. Every tool that needs one checks it on each call, beside the token's scope: the token first (no database
// call), then the builder's switch, read fresh through public.connector_switches(). Nothing is cached, so a switch
// turned off takes effect on the next call. The database checks the same again underneath (connector_may, the
// triggers on the send and compose tables, MC-08's policies).
//
// A TOKEN WITH NONE OF THE SERIES' SCOPES. Until MC-09 such a token kept the switches' defaults. Now the builder's
// switch decides it. Refusing it outright, with a challenge that asks the client to authorise again, waits for
// MCP_REQUIRE_SCOPES: see requireScopes below and design/audits/mc/mc-09-before.md.
// =============================================================================

import { DRAFTS_HTTPS_URL } from "./constants.ts";

export type SwitchKey = "sources_write" | "drafts_write" | "sources_read" | "proposals_write";
export type Switches = Record<SwitchKey, boolean>;

/** The four, in the order Connect, the consent screen and Manage show them, with their scope and default. */
export const SWITCHES: ReadonlyArray<{ key: SwitchKey; scope: string; label: string; on: boolean }> = [
  { key: "sources_write", scope: "sources:write", label: "Send to your Sources", on: true },
  { key: "drafts_write", scope: "drafts:write", label: "Compose drafts", on: true },
  { key: "sources_read", scope: "sources:read", label: "Read your Sources", on: false },
  { key: "proposals_write", scope: "proposals:write", label: "Prepare posts and replies", on: false },
];

export const DEFAULT_SWITCHES: Switches = Object.fromEntries(SWITCHES.map((s) => [s.key, s.on])) as Switches;

/** Every scope the switches stand for, space-separated: what a client is asked to request when it authorises again. */
export const SWITCH_SCOPES = SWITCHES.map((s) => s.scope).join(" ");

const BY_SCOPE = new Map(SWITCHES.map((s) => [s.scope, s]));

/**
 * The switches each tool needs, any one of them. A tool not listed needs none: whoami (identity), get_build_format
 * and check_build (the public format), MC-13's public reading and MC-14's inbox. list_drafts names drafts for a send and for a compose; list_my_work lists
 * drafts and builds with Compose drafts, and groups too with Read your Sources (MC-08).
 */
export const TOOL_SWITCHES: Readonly<Record<string, readonly string[]>> = {
  openbuilds_list_drafts: ["sources:write", "drafts:write"],
  openbuilds_begin_import: ["sources:write"],
  openbuilds_append_chunk: ["sources:write"],
  openbuilds_finish_import: ["sources:write"],
  openbuilds_get_import_status: ["sources:write"],
  openbuilds_list_imports: ["sources:write"],
  openbuilds_upload_files: ["drafts:write"],
  openbuilds_create_draft: ["drafts:write"],
  openbuilds_update_draft: ["drafts:write"],
  openbuilds_preview_draft: ["drafts:write"],
  // RE-03: a breakdown is made and read under Compose drafts by the tool that started it. The database asks any other of the
  // builder's tools for Read your Sources too (breakdown_gate), and logs its reads.
  openbuilds_start_breakdown: ["drafts:write"],
  openbuilds_next_pass: ["drafts:write"],
  openbuilds_record_findings: ["drafts:write"],
  openbuilds_check_breakdown: ["drafts:write"],
  openbuilds_get_breakdown: ["drafts:write"],
  // RE-14: a making is kept and carried on under Compose drafts by the tool that started it; any other needs Read your Sources too (making_gate).
  openbuilds_start_making: ["drafts:write"],
  openbuilds_next_step: ["drafts:write"],
  openbuilds_record_step: ["drafts:write"],
  openbuilds_list_my_work: ["sources:read", "drafts:write"],
  openbuilds_get_feed: ["sources:read"],
  openbuilds_list_sources: ["sources:read"],
  openbuilds_get_source: ["sources:read"],
  // RE-06: a draft's own words, so it is a read of the builder's material.
  openbuilds_get_draft: ["sources:read"],
  openbuilds_group_sources: ["sources:read"],
  // MC-14: preparing needs Prepare posts and replies, and so does the inbox: notifications hold other people's words,
  // and reading them is there to prepare replies. Every inbox read is logged (public.log_source_read).
  openbuilds_prepare_help_post: ["proposals:write"],
  openbuilds_prepare_reply: ["proposals:write"],
  // RE-16: one that comes from a making reads it, so making_gate asks for Compose drafts as well.
  openbuilds_prepare_suggestion: ["proposals:write"],
  openbuilds_list_notifications: ["proposals:write"],
  openbuilds_get_notification_context: ["proposals:write"],
};

const OURS = /^(sources|drafts|proposals|builds):/;

/** Whether the token carries any of the series' scopes. */
export function carriesScopes(scopes: readonly string[] | null | undefined): boolean {
  return (scopes ?? []).some((s) => OURS.test(s));
}

/**
 * The token's part: a token that carries the series' scopes must carry the one needed; a token that carries none of
 * them leaves it to the switch. public.connector_may says the same in the database.
 */
export function tokenAllows(scopes: readonly string[] | null | undefined, need: string): boolean {
  return carriesScopes(scopes) ? (scopes ?? []).includes(need) : true;
}

/** The switch's part. builds:read needs no switch; an unknown scope is off. */
export function switchAllows(switches: Switches, need: string): boolean {
  if (need === "builds:read") return true;
  const s = BY_SCOPE.get(need);
  return s ? switches[s.key] : false;
}

/** Both. */
export function allows(scopes: readonly string[] | null | undefined, switches: Switches, need: string): boolean {
  return tokenAllows(scopes, need) && switchAllows(switches, need);
}

/** What the database answered, read as four booleans; anything missing is its default. */
export function switchesOf(data: unknown): Switches {
  const row = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  return Object.fromEntries(SWITCHES.map((s) => [s.key, typeof row[s.key] === "boolean" ? row[s.key] : s.on])) as Switches;
}

/** What reads the switches: only `rpc`. */
export interface SwitchReader {
  rpc(fn: "connector_switches"): PromiseLike<{ data: unknown; error: { code?: string } | null }>;
}

export type SwitchRead = { ok: true; switches: Switches } | { ok: false };

const MISSING_FUNCTION = new Set(["PGRST202", "42883"]);

/**
 * The caller's switches, read now. Before the migration the function is missing and the defaults hold; any other
 * failure is not a yes (fail closed).
 */
export async function readSwitches(db: SwitchReader): Promise<SwitchRead> {
  const { data, error } = await db.rpc("connector_switches");
  if (error) {
    if (error.code && MISSING_FUNCTION.has(error.code)) return { ok: true, switches: DEFAULT_SWITCHES };
    return { ok: false };
  }
  return { ok: true, switches: switchesOf(data) };
}

// -----------------------------------------------------------------------------
// The words
// -----------------------------------------------------------------------------

const WHAT_NOT: Record<string, string> = {
  "sources:write": "nothing was sent",
  "drafts:write": "nothing was stored",
  "sources:read": "nothing was read",
  "proposals:write": "nothing was prepared or read",
};

/** A refusal that names the switch, says nothing happened, and says where the builder turns it on. */
export function errSwitchOff(need: string): string {
  const label = BY_SCOPE.get(need)?.label ?? need;
  return `${label} is off for this tool, so ${WHAT_NOT[need] ?? "nothing was done"}. The builder can turn it on for ` +
    `this tool under Manage on ${DRAFTS_HTTPS_URL}.`;
}

/** The refusal for a tool that needs any one of several switches, all off: it names the first. */
export function errSwitchesOff(needs: readonly string[]): string {
  return errSwitchOff(needs[0]);
}

export const ERR_SWITCHES_UNREADABLE = "This tool's permissions could not be checked, so nothing was done. Try again in a moment.";

export const ERR_RECONNECT =
  "This connection was made before the builder could choose what this tool may do. Nothing was done. Connect the " +
  "tool again: the builder chooses its permissions when they allow it.";

/**
 * Whether a token without the series' scopes is refused at the door. Off unless MCP_REQUIRE_SCOPES is "1" or "true":
 * the refusal only helps once the authorisation server puts the scopes on a token (mc-09-before.md, a question).
 */
export function requireScopes(env: (name: string) => string | undefined): boolean {
  const v = env("MCP_REQUIRE_SCOPES")?.trim().toLowerCase();
  return v === "1" || v === "true";
}

/**
 * The step-up answer (MCP authorization, scope challenge; RFC 6750 section 3): a 403 with
 * `WWW-Authenticate: Bearer error="insufficient_scope", scope="...", resource_metadata="..."`, so the client asks the
 * builder to authorise again with the four switches' scopes.
 */
export function reconnectResponse(resourceMetadataUrl: string | null): Response {
  const parts = [`error="insufficient_scope"`, `scope="${SWITCH_SCOPES}"`];
  if (resourceMetadataUrl) parts.push(`resource_metadata="${resourceMetadataUrl.replace(/["\\]/g, (c) => (c === '"' ? "%22" : "%5C"))}"`);
  return Response.json(
    { error: "insufficient_scope", error_description: ERR_RECONNECT },
    { status: 403, headers: { "content-type": "application/json", "WWW-Authenticate": `Bearer ${parts.join(", ")}` } },
  );
}
