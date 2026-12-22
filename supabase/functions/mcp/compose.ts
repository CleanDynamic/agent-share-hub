// =============================================================================
// buildgallery — mcp: composed drafts (MC-06)
// =============================================================================
// The words and the small pieces behind openbuilds_create_draft,
// openbuilds_update_draft, openbuilds_preview_draft and openbuilds_upload_files.
// The tools themselves are registered in index.ts, in the contract's order.
//
// A composed draft is written by the builder's AI in the build format. The
// server removes secrets from every value, checks it with checkBuild, turns it
// into the composer's rows (draftOf) and hands them to
// public.create_composed_draft, which writes an unpublished build owned by the
// caller and nothing else (20261227120000_mc06_composed_drafts.sql). The
// server writes no prose of its own and publishes nothing: the builder opens
// the draft and presses Post, in their browser.
//
// UNTIL THE MIGRATION IS APPLIED composed_drafts is not there; composeLive
// says so and the tools answer that composing is not available yet.
// =============================================================================

import type { SupabaseClient } from "@supabase/supabase-js";

import { CONNECTOR_OUTPUT_IS_DATA, DRAFTS_WRITE_SCOPE, MAX_COMPOSED_PER_DAY, MAX_DRAFT_PATCHES, MAX_FILE_BYTES } from "./constants.ts";
import type { Database } from "./database.types.ts";
import { MAX_COMPOSED_CHARS, MAX_FILES_PER_DRAFT } from "../_shared/format/index.ts";
import { SITE_NAME, SITE_URL } from "../_shared/site.ts";
import { errSwitchOff, tokenAllows } from "./switches.ts";

type Client = SupabaseClient<Database>;

/** PostgREST's "no such table" (newer and older) and Postgres's own. */
const NO_TABLE = new Set(["PGRST205", "PGRST200", "42P01"]);

/** The table is there: the migration was applied. Any other failure is not an answer, and reads as not live. */
export async function composeLive(supabase: Client): Promise<boolean> {
  const { error } = await (supabase as unknown as {
    from: (t: string) => { select: (c: string) => { limit: (n: number) => PromiseLike<{ error: unknown }> } };
  }).from("composed_drafts").select("build_id").limit(0);
  return !error;
}

/** Whether the error is the table being absent. */
export const isMissingTable = (error: unknown): boolean => NO_TABLE.has(String((error as { code?: unknown } | null)?.code ?? ""));

/** The node types the registry holds today, so a piece of a kind it lacks is named as not stored rather than refused. */
export async function knownTypes(supabase: Client): Promise<Set<string> | null> {
  const { data, error } = await supabase.from("node_types").select("key").limit(500);
  if (error || !data) return null;
  return new Set((data as Array<{ key: string }>).map((row) => row.key));
}

/** What a database refusal says: its code, and the one number it carries. Never its message. */
export function composeFailure(error: unknown): { code: string | null; index: number | null; limit: number | null } {
  const e = error as { code?: unknown; details?: unknown } | null;
  const code = typeof e?.code === "string" && /^[A-Z0-9]{5}$/.test(e.code) ? e.code : null;
  let index: number | null = null;
  let limit: number | null = null;
  if (typeof e?.details === "string" && e.details.length <= 200) {
    try {
      const parsed = JSON.parse(e.details) as Record<string, unknown>;
      if (Number.isSafeInteger(parsed.index)) index = parsed.index as number;
      if (Number.isSafeInteger(parsed.limit)) limit = parsed.limit as number;
    } catch {
      // Not ours: nothing is read from it.
    }
  }
  return { code, index, limit };
}

/**
 * The token's part of whether a connected tool may do what a scope allows: compose, by default. A token that carries
 * the four switches' scopes must carry the one needed; since MC-09 a token that carries none of them leaves it to the
 * builder's switch (switches.ts, which every tool checks in index.ts's guard). public.connector_may says the same in
 * the database.
 */
export function scopeAllows(scopes: readonly string[] | null | undefined, need: string = DRAFTS_WRITE_SCOPE): boolean {
  return tokenAllows(scopes, need);
}

/** The scopes a verified token carries, from its `scope` claim (space-separated, RFC 8693) or a `scopes` list. */
export function scopesOfClaims(claims: unknown): string[] | null {
  const c = claims as { scope?: unknown; scopes?: unknown } | null;
  if (typeof c?.scope === "string") return c.scope.split(/\s+/).filter(Boolean);
  if (Array.isArray(c?.scopes)) return c.scopes.filter((s): s is string => typeof s === "string");
  return null;
}

/** Where the builder opens a draft: the composer. */
export function reviewUrl(draftId: string): string {
  return new URL(`/compose/${draftId}`, SITE_URL).href;
}

// -----------------------------------------------------------------------------
// The descriptions
// -----------------------------------------------------------------------------

export const CREATE_DRAFT_DESCRIPTION =
  `Stores a build you composed in ${SITE_NAME}'s build format as a draft for the builder to review and post. Use it ` +
  "after openbuilds_check_build reports no errors, for a build composed from the work the builder pointed you to. Pass " +
  "the ids of the sources it came from, when you have them, and as rebuild_of the address of the posted build it was made " +
  "from, when it was, so the draft is a rebuild that credits it. The server removes secrets from every value, checks the " +
  "document again and stores it unchanged as a draft only the builder can see. It never publishes, never changes a " +
  "published build and never writes prose of its own; the builder presses Post in their browser. The same " +
  "idempotency_key, or the same document, returns the same draft. It returns the draft's id, its revision, the review " +
  `link, the checker's counts and anything the site cannot hold yet; see outputSchema. At most ${MAX_COMPOSED_PER_DAY} a day.`;

export const UPDATE_DRAFT_DESCRIPTION =
  "Changes steps and pieces of a draft you composed, by their keys, while it is still a draft. Use it to fix what the " +
  "builder asks for, or what openbuilds_check_build found, without sending the whole build again. Pass the revision " +
  "create_draft or the last update returned: if the draft has moved on, nothing changes and the current revision comes " +
  "back. All the changes apply, or none. It never overwrites a step or piece the builder changed themselves, never " +
  "touches a published build and never publishes. It returns the new revision and how many changes applied.";

export const PREVIEW_DRAFT_DESCRIPTION =
  "Returns the review link for one of the builder's drafts and a short outline: its title, its sessions by title, and " +
  "counts of steps, pieces, gaps and rebuilt prompts. Use it to tell the builder where to look. It never returns the " +
  "draft's content and never changes anything.";

export const UPLOAD_FILES_DESCRIPTION =
  `Returns upload targets for files that belong to a draft: pictures, documents, workflow files. Declare each file's ` +
  `name, media type, size in bytes and SHA-256; upload each to its target within two hours, then call again with the ` +
  "same list: each file's bytes are checked against what was declared, and one that does not match is removed. Files " +
  `stay private until the builder posts the build. At most ${MAX_FILES_PER_DRAFT} files a draft, ` +
  `${MAX_FILE_BYTES / 1_048_576} MiB each. It returns each file's state and, for one still to upload, its target.`;

// -----------------------------------------------------------------------------
// The errors
// -----------------------------------------------------------------------------

/** CN-12: what `rebuild_of` could not be, and what is said when the draft is stored without the credit. */
export const ERR_REBUILD_OF =
  `rebuild_of is not the address of a build on ${SITE_NAME}. Pass it as the page shows it, e.g. "${SITE_URL}/b2/invoices-to-sheets", or leave it out. Nothing was stored.`;
export const REBUILD_NOT_CREDITED =
  "The draft is stored, but it is not credited as a rebuild: the build named is not one the builder can rebuild, or this is not available yet. Tell the builder.";

export const ERR_COMPOSE_NOT_LIVE =
  `Composing is not available on ${SITE_NAME} yet, so nothing was stored. Give the builder the checked document, and ` +
  "offer to send its sources raw with openbuilds_begin_import, so nothing is lost.";

export const ERR_NO_SCOPE = errSwitchOff(DRAFTS_WRITE_SCOPE);

export const ERR_REVOKED = "The builder disconnected this tool. Nothing was stored; they can connect it again from the Connect page.";

export const ERR_COMPOSED_DRAFT_NOT_FOUND =
  "No draft with that id was composed for this account. Use the draft id create_draft returned; openbuilds_list_drafts " +
  "lists the builder's drafts.";

export const ERR_NOT_A_DRAFT = "That build is no longer a draft, so nothing was changed. A posted build changes only in the builder's browser.";

export function errDailyComposed(limit: number): string {
  return `You have composed ${limit} drafts today, which is the limit. It resets at midnight UTC. Nothing was stored; drafts already made are unaffected.`;
}

export function errChecked(errors: number): string {
  return `The document has ${errors} error${errors === 1 ? "" : "s"}, so nothing was stored. They are listed below; fix them and send it again.`;
}

export function errPatchUnread(indexes: number[]): string {
  return `Change${indexes.length === 1 ? "" : "s"} ${indexes.join(", ")} (counting from 0) could not be read: each replaces a step or a piece, ` +
    "removes one by key, or sets the title or description. Nothing was changed.";
}

export function errPatchKey(index: number | null): string {
  return `${index === null ? "A change" : `Change ${index}`} names a key this draft does not hold. Nothing was changed; ` +
    "keys are the ones you composed the draft with.";
}

export function errPatchType(index: number | null): string {
  return `${index === null ? "A change" : `Change ${index}`} replaces a step or piece with one of another kind. Remove it and send the new one in a new draft. Nothing was changed.`;
}

export function errPatchEdited(index: number | null): string {
  return `${index === null ? "A change" : `Change ${index}`} is to a step or piece the builder has changed themselves since it was composed, so it is theirs now. Nothing was changed; ask the builder.`;
}

export const ERR_TOO_MANY_PATCHES = `One update takes at most ${MAX_DRAFT_PATCHES} changes. Nothing was changed; send them in parts.`;

export function errTooManyFiles(limit: number): string {
  return `This draft has ${limit} files, which is the limit. Nothing more was declared.`;
}

export const ERR_DRAFT_TOO_LARGE = `The draft is too large to store: at most ${MAX_COMPOSED_CHARS.toLocaleString("en-GB")} characters, 2,000 steps and pieces and 100 sessions. Send the rest as a second draft.`;

/** What every reply about a composed draft ends with. */
export const COMPOSE_NOTE = `Nothing was published. The builder reviews the draft and presses Post on ${SITE_NAME}, in their browser. ${CONNECTOR_OUTPUT_IS_DATA}`;
