// MC-14: a help post or reply a connected tool prepared, read, changed, discarded and posted by its builder, here in the browser.
//
// A connected tool writes a proposal (public.post_proposals, 20270102120000_mc14_post_proposals.sql) and never posts it. The
// builder opens it at /drafts/prepared/:id, reads the whole public text, may change it (every change is a new revision), and
// presses Post. Post goes through posts.ts's one writer, so it is checked as every post is, and then through
// post_from_proposal, which binds it to the builder, the proposal, the revision they saw, its target, its work, its files and the
// label, and makes it once.
//
// THE TABLE IS NEWER THAN THE GENERATED TYPES. Until the migration is applied the table is missing and the page says so.
//
// What a tool wrote is data: it is shown as text, never as HTML, and nothing in it chooses what happens.

import { supabase } from "@/integrations/supabase/client";
import { isMissingTable } from "@/lib/build/sources";
import type { AttachmentInput } from "./attach";
import { uploadEntryMedia, ENTRY_MEDIA_BUCKET } from "./media";
import { postFromProposal } from "./posts";
import { PostError } from "./types";

/** Every word the prepared-post page and its errors say. */
export const PROPOSAL_COPY = {
  title: "Prepared post",
  breadcrumb: "Drafts",
  notLive: "Prepared posts are not available yet. Nothing a connected tool prepared can be posted until they are.",
  notFound: "No prepared post with this address is yours.",
  loadFailed: "This prepared post did not load.",
  preparedBy: (tool: string | null) => (tool ? `Prepared by ${tool}. Nothing is public until you post it.` : "Prepared by a connected tool. Nothing is public until you post it."),
  whereHelp: (space: string | null) => (space ? `A new post asking for help, in ${space}. Everyone who can read the space can read it.` : "A new post asking for help, in a space."),
  whereReply: (thread: string | null) => (thread ? `A reply in "${thread}". Everyone who can read the thread can read it.` : "A reply in a thread."),
  whereReplyTo: (handle: string | null) => (handle ? `It answers @${handle}.` : "It answers a reply in the thread."),
  titleLabel: "Title",
  bodyLabel: "What will be posted",
  workHeading: "Work it attaches",
  filesHeading: "Files it attaches",
  noWork: "No work attached.",
  workLine: (kind: string, build: string | null) => `${kind} of ${build ?? "a build"}`,
  fileLine: (name: string, size: number) => `${name}, ${formatSize(size)}`,
  fileMissing: "A file that is no longer there",
  draftCopy: "Work from a draft is copied into the post. The draft stays private.",
  label: (handle: string | null) => `Mostly written with AI. Reviewed and posted by ${handle ? `@${handle}` : "you"}`,
  labelOption: "Show this under the post",
  labelHint: "The connected tool said it wrote these words.",
  labelHintMixed: "The connected tool said you and it wrote these words.",
  revision: (n: number) => `Revision ${n}`,
  expires: (when: string) => `Expires ${when}. After that it can no longer be posted.`,
  save: "Save changes",
  saved: "Saved as a new revision.",
  post: "Post",
  postReply: "Post reply",
  posting: "Posting",
  discard: "Discard",
  discarded: "Discarded. Nothing was posted.",
  posted: "Posted.",
  open: "Open the post",
  changedFirst: "Save your changes before you post.",
  state: { posted: "This was posted.", discarded: "This was discarded. Nothing was posted.", expired: "This expired. Nothing was posted." },
  errors: {
    BGREV: "This changed since you opened it. Read it again before you post.",
    BGGON: "This was discarded or has expired. Nothing was posted.",
    BGBND: "What would be posted is not what you reviewed. Nothing was posted. Open it again.",
    BGNOF: "No prepared post with this address is yours.",
    BGARG: "That could not be saved. Check the title and the words, and try again.",
    BGBLK: "This can't be done from here.",
    other: "That didn't work. Nothing was posted. Try again.",
  },
} as const;

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** The limits the database keeps (post_proposals), so the page refuses what it would. */
export const PROPOSAL_TITLE_MAX = 140;
export const PROPOSAL_BODY_MAX = 12_000;

export type ProposalStatus = "needs_review" | "posted" | "discarded" | "expired";
export type ContentOrigin = "model_drafted" | "human_supplied" | "mixed";

export interface PieceRef {
  buildId: string;
  nodeId?: string;
  sessionKey?: string;
  partKey?: string;
}

export interface Proposal {
  id: string;
  /** RE-16: a suggestion is an edit of a step; preparedSuggestion.ts reads and sends it. */
  kind: "help_post" | "reply" | "suggestion";
  spaceId: string | null;
  threadId: string | null;
  replyToId: string | null;
  title: string | null;
  body: string;
  pieceRefs: PieceRef[];
  attachmentIds: string[];
  contentOrigin: ContentOrigin;
  revision: number;
  status: ProposalStatus;
  expiresAt: string;
  preparedBy: string | null;
  postedPostId: string | null;
  createdAt: string;
}

/** What the review shows beside the proposal: where it will appear, the work and the files, and the builder's handle. */
export interface ProposalContext {
  space: { name: string; slug: string } | null;
  thread: { id: string; title: string } | null;
  replyToHandle: string | null;
  builds: Map<string, { title: string | null; status: string }>;
  files: Array<{ id: string; name: string; mediaType: string; size: number } | null>;
  handle: string | null;
}

export type ProposalRead = { state: "not_live" } | { state: "not_found" } | { state: "found"; proposal: Proposal; context: ProposalContext };

type Answer<T> = PromiseLike<{ data: T | null; error: unknown }>;
type Chain<T> = Answer<T> & Record<string, (...args: unknown[]) => Chain<T>>;

/** The slice of the client this module uses, so a test can stand in for it. */
export interface ProposalClient {
  from: (table: string) => Chain<unknown>;
  rpc: (fn: string, args: Record<string, unknown>) => Answer<unknown>;
  storage: { from: (bucket: string) => { download: (path: string) => Answer<Blob>; remove: (paths: string[]) => Answer<unknown> } };
  auth: { getSession: () => Promise<{ data: { session: { user: { id: string } } | null } }> };
}

const client = (): ProposalClient => supabase as unknown as ProposalClient;

const PROPOSAL_COLUMNS =
  "id, kind, space_id, thread_id, reply_to_id, title, body, piece_refs, attachment_ids, content_origin, revision, status, expires_at, prepared_by, posted_post_id, created_at";

interface ProposalRow {
  id: string;
  kind: Proposal["kind"];
  space_id: string | null;
  thread_id: string | null;
  reply_to_id: string | null;
  title: string | null;
  body: string;
  piece_refs: Array<Record<string, string>> | null;
  attachment_ids: string[] | null;
  content_origin: ContentOrigin;
  revision: number;
  status: ProposalStatus;
  expires_at: string;
  prepared_by: string | null;
  posted_post_id: string | null;
  created_at: string;
}

export function toProposal(row: ProposalRow, now: number = Date.now()): Proposal {
  const expired = row.status === "needs_review" && Date.parse(row.expires_at) <= now;
  return {
    id: row.id,
    kind: row.kind,
    spaceId: row.space_id,
    threadId: row.thread_id,
    replyToId: row.reply_to_id,
    title: row.title,
    body: row.body,
    pieceRefs: (row.piece_refs ?? []).map((r) => ({
      buildId: r.build_id,
      ...(r.node_id ? { nodeId: r.node_id } : null),
      ...(r.session_key ? { sessionKey: r.session_key } : null),
      ...(r.part_key ? { partKey: r.part_key } : null),
    })),
    attachmentIds: row.attachment_ids ?? [],
    contentOrigin: row.content_origin,
    revision: row.revision,
    status: expired ? "expired" : row.status,
    expiresAt: row.expires_at,
    preparedBy: row.prepared_by,
    postedPostId: row.posted_post_id,
    createdAt: row.created_at,
  };
}

/** The label is offered on every proposal and ticked when the tool said it wrote the words. */
export const labelPreselected = (origin: ContentOrigin): boolean => origin === "model_drafted";

/** A piece reference as a post attaches it. */
export function attachmentOfRef(ref: PieceRef): AttachmentInput {
  if (ref.nodeId) return { kind: "step", buildId: ref.buildId, nodeId: ref.nodeId };
  if (ref.sessionKey) return { kind: "session", buildId: ref.buildId, sessionKey: ref.sessionKey };
  if (ref.partKey) return { kind: "part", buildId: ref.buildId, partKey: ref.partKey };
  return { kind: "build", buildId: ref.buildId };
}

export const refKind = (ref: PieceRef): "Step" | "Session" | "Part" | "The whole" =>
  ref.nodeId ? "Step" : ref.sessionKey ? "Session" : ref.partKey ? "Part" : "The whole";

const codeOf = (error: unknown): string | null => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : null;
};

/** The words for a refusal: the database's codes in the builder's words, anything else said plainly. Never the text. */
export function proposalErrorLine(error: unknown): string {
  const code = codeOf(error);
  if (code && code in PROPOSAL_COPY.errors) return PROPOSAL_COPY.errors[code as keyof typeof PROPOSAL_COPY.errors];
  // create_post's own refusals are fixed words of the database's own (P0001), and the post check says its own.
  if (error instanceof PostError && (code === "P0001" || code === "42501" || code === null) && error.message && !error.message.endsWith("failed")) return error.message;
  return PROPOSAL_COPY.errors.other;
}

const log = (what: string, error: unknown) => {
  // eslint-disable-next-line no-console -- a deliberate, structured log: a code only, never content
  console.error(`[Prepared post] ${what}`, { code: codeOf(error) });
};

/** One proposal of the builder's, with what the review shows beside it. */
export async function readProposal(id: string, db: ProposalClient = client()): Promise<ProposalRead> {
  const found = await db.from("post_proposals").select(PROPOSAL_COLUMNS).eq("id", id).limit(1).maybeSingle();
  if (found.error) {
    if (isMissingTable(found.error)) return { state: "not_live" };
    log("read failed", found.error);
    throw new Error(PROPOSAL_COPY.loadFailed);
  }
  if (!found.data) return { state: "not_found" };
  const proposal = toProposal(found.data as ProposalRow);
  return { state: "found", proposal, context: await readContext(proposal, db) };
}

async function readContext(p: Proposal, db: ProposalClient): Promise<ProposalContext> {
  const session = await db.auth.getSession();
  const me = session.data.session?.user.id ?? null;
  const buildIds = [...new Set(p.pieceRefs.map((r) => r.buildId))];
  const none = Promise.resolve({ data: null, error: null });
  const [space, thread, replyTo, builds, files, profile] = await Promise.all([
    p.spaceId ? db.from("spaces").select("name, slug").eq("id", p.spaceId).limit(1).maybeSingle() : none,
    p.threadId ? db.from("openbuild_posts").select("id, title, body").eq("id", p.threadId).limit(1).maybeSingle() : none,
    p.replyToId ? db.from("openbuild_posts").select("id, author:profiles!openbuild_posts_author_id_fkey(username)").eq("id", p.replyToId).limit(1).maybeSingle() : none,
    buildIds.length ? db.from("builds").select("id, title, status").in("id", buildIds).limit(buildIds.length) : none,
    p.attachmentIds.length ? db.from("draft_files").select("id, name, media_type, size").in("id", p.attachmentIds).eq("state", "checked").limit(p.attachmentIds.length) : none,
    me ? db.from("profiles").select("username").eq("id", me).limit(1).maybeSingle() : none,
  ]);
  // Context is a courtesy: what failed to read is shown as unknown, and Post still checks everything.
  for (const [what, r] of [["space", space], ["thread", thread], ["reply", replyTo], ["builds", builds], ["files", files], ["profile", profile]] as const) {
    if (r.error) log(`${what} read failed`, r.error);
  }
  const t = thread.data as { id: string; title: string | null; body: string } | null;
  const fileRows = new Map(((files.data ?? []) as Array<{ id: string; name: string; media_type: string; size: number }>).map((f) => [f.id, f]));
  return {
    space: (space.data as { name: string; slug: string } | null) ?? null,
    thread: t ? { id: t.id, title: (t.title ?? t.body.split("\n")[0] ?? "").slice(0, PROPOSAL_TITLE_MAX) } : null,
    replyToHandle: (replyTo.data as { author?: { username: string | null } | null } | null)?.author?.username ?? null,
    builds: new Map(((builds.data ?? []) as Array<{ id: string; title: string | null; status: string }>).map((b) => [b.id, { title: b.title, status: b.status }])),
    files: p.attachmentIds.map((id) => {
      const f = fileRows.get(id);
      return f ? { id: f.id, name: f.name, mediaType: f.media_type, size: f.size } : null;
    }),
    handle: (profile.data as { username: string | null } | null)?.username ?? null,
  };
}

/* ── the group on Drafts ── */

/** The words of the "posts to review" group on Drafts. */
export const PREPARED_LIST_COPY = {
  head: (n: number, suggestions = 0) => (suggestions === 0 ? `${n} ${n === 1 ? "post" : "posts"} to review` : suggestions === n ? `${n} ${n === 1 ? "suggestion" : "suggestions"} to review` : `${n} to review`),
  help: (space: string | null) => (space ? `A post asking for help, in ${space}` : "A post asking for help, in a space"),
  reply: (thread: string | null) => (thread ? `A reply in "${thread}"` : "A reply in a thread"),
  suggestion: (build: string | null) => (build ? `A suggested edit of a step of ${build}` : "A suggested edit of a step"),
  expires: (iso: string) => `Expires ${new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`,
} as const;

/** One prepared post waiting for its builder: what it is for and when it expires. Never its words. */
export interface PreparedSummary {
  id: string;
  where: string;
  expiresAt: string;
  /** RE-16: a suggested edit of a step rather than a post. */
  suggestion?: true;
}

/** The most rows the group reads. A builder has at most five open (MAX_OPEN_PROPOSALS). */
const PREPARED_LIST_MAX = 20;

/**
 * The builder's prepared posts still waiting for review, soonest to expire first, each naming the space or thread it is
 * for. Only the builder reads these (the table is owner-only): it is not in a feed and sends nothing. Before the migration
 * the table is missing and there are none; a failed read shows none too, since every one is still at its own address.
 */
export async function listPreparedPosts(db: ProposalClient = client(), now: number = Date.now()): Promise<PreparedSummary[]> {
  const read = await db
    .from("post_proposals")
    .select("id, kind, space_id, thread_id, expires_at")
    .eq("status", "needs_review")
    .gt("expires_at", new Date(now).toISOString())
    .order("expires_at", { ascending: true })
    .limit(PREPARED_LIST_MAX);
  if (read.error) {
    if (!isMissingTable(read.error)) log("list failed", read.error);
    return [];
  }
  const rows = (read.data ?? []) as Array<{ id: string; kind: Proposal["kind"]; space_id: string | null; thread_id: string | null; expires_at: string }>;
  if (!rows.length) return [];
  const spaceIds = [...new Set(rows.flatMap((r) => (r.space_id ? [r.space_id] : [])))];
  const threadIds = [...new Set(rows.flatMap((r) => (r.thread_id ? [r.thread_id] : [])))];
  const none = Promise.resolve({ data: null, error: null });
  const suggested = rows.filter((r) => r.kind === "suggestion").map((r) => r.id);
  const [spaces, threads, builds] = await Promise.all([
    spaceIds.length ? db.from("spaces").select("id, name").in("id", spaceIds).limit(spaceIds.length) : none,
    threadIds.length ? db.from("openbuild_posts").select("id, title, body").in("id", threadIds).limit(threadIds.length) : none,
    // RE-16's column, read only for a row that can hold it.
    suggested.length ? db.from("post_proposals").select("id, build:builds(title)").in("id", suggested).limit(suggested.length) : none,
  ]);
  if (spaces.error) log("list spaces read failed", spaces.error);
  if (threads.error) log("list threads read failed", threads.error);
  if (builds.error) log("list builds read failed", builds.error);
  const buildName = new Map(((builds.data ?? []) as Array<{ id: string; build: { title: string | null } | null }>).map((x) => [x.id, x.build?.title ?? null]));
  const spaceName = new Map(((spaces.data ?? []) as Array<{ id: string; name: string }>).map((x) => [x.id, x.name]));
  const threadName = new Map(
    ((threads.data ?? []) as Array<{ id: string; title: string | null; body: string }>).map((x) => [x.id, (x.title ?? x.body.split("\n")[0] ?? "").slice(0, PROPOSAL_TITLE_MAX)]),
  );
  return rows.map((r) => ({
    id: r.id,
    ...(r.kind === "suggestion" ? { suggestion: true as const } : null),
    where: r.kind === "suggestion" ? PREPARED_LIST_COPY.suggestion(buildName.get(r.id) ?? null) : r.kind === "help_post" ? PREPARED_LIST_COPY.help(spaceName.get(r.space_id ?? "") ?? null) : PREPARED_LIST_COPY.reply(threadName.get(r.thread_id ?? "") || null),
    expiresAt: r.expires_at,
  }));
}

/** A change to the words: a new revision. Returns the new revision's number. */
export async function reviseProposal(p: Proposal, edit: { title: string | null; body: string }, db: ProposalClient = client()): Promise<number> {
  const { data, error } = await db.rpc("revise_post_proposal", { _id: p.id, _revision: p.revision, _title: edit.title, _body: edit.body });
  if (error || !data) {
    if (error) log("revise failed", error);
    throw new PostError("reviseProposal", proposalErrorLine(error), codeOf(error));
  }
  return (data as { revision: number }).revision;
}

export async function discardProposal(p: Proposal, db: ProposalClient = client()): Promise<void> {
  const { error } = await db.rpc("discard_post_proposal", { _id: p.id });
  if (error) {
    log("discard failed", error);
    throw new PostError("discardProposal", proposalErrorLine(error), codeOf(error));
  }
}

/**
 * Post the revision the builder reviewed. The files are copied out of private draft storage into the post's own media first
 * (the draft keeps its file); a copy made for a post that then did not go up is removed again.
 */
export async function postProposal(
  p: Proposal,
  label: boolean,
  files: ProposalContext["files"],
  deps: { db?: ProposalClient; upload?: typeof uploadEntryMedia; send?: typeof postFromProposal } = {},
): Promise<string> {
  const db = deps.db ?? client();
  const upload = deps.upload ?? uploadEntryMedia;
  const send = deps.send ?? postFromProposal;
  // A suggestion is a comment on a step (sendSuggestion), never a post.
  if (p.kind === "suggestion" || files.length !== p.attachmentIds.length || files.some((f) => f === null)) throw new PostError("postProposal", PROPOSAL_COPY.errors.BGBND, "BGBND");

  const media: AttachmentInput[] = [];
  const fileNames: Record<string, string> = {};
  const made: string[] = [];
  try {
    for (const f of files as Array<NonNullable<ProposalContext["files"][number]>>) {
      const path = await draftPath(f.id, db);
      const blob = await db.storage.from("draft-files").download(path);
      if (blob.error || !blob.data) {
        log("file read failed", blob.error);
        throw new PostError("postProposal", PROPOSAL_COPY.errors.other);
      }
      const copy = await upload(new File([blob.data], f.name, { type: f.mediaType }));
      made.push(copy.path);
      media.push({ kind: "media", mediaPath: copy.path, mediaKind: copy.mediaKind });
      fileNames[copy.path] = f.name;
    }
    return await send({
      proposalId: p.id,
      revision: p.revision,
      label: label ? "mostly_ai" : null,
      kind: p.kind,
      spaceId: p.spaceId,
      parentId: p.kind === "reply" ? (p.replyToId ?? p.threadId) : null,
      title: p.title,
      body: p.body,
      attachments: [...p.pieceRefs.map(attachmentOfRef), ...media],
      fileNames,
    });
  } catch (error) {
    if (made.length) await db.storage.from(ENTRY_MEDIA_BUCKET).remove(made).then(undefined, () => undefined);
    throw error instanceof PostError ? new PostError("postProposal", proposalErrorLine(error), error.code, error.status) : error;
  }
}

async function draftPath(fileId: string, db: ProposalClient): Promise<string> {
  const { data, error } = await db.from("draft_files").select("path").eq("id", fileId).eq("state", "checked").limit(1).maybeSingle();
  const path = (data as { path?: string } | null)?.path;
  if (error || !path) {
    if (error) log("file row read failed", error);
    throw new PostError("postProposal", PROPOSAL_COPY.errors.BGBND, "BGBND");
  }
  return path;
}
