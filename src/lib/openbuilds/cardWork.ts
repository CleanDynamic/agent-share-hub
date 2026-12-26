// What a list of posts needs besides the posts (UX-05 Part 1): the work their attachments name, and a digest of their replies.
//
// Two reads for a page of posts, started together by the caller, neither in a loop:
//   * readCardWork: the published builds the posts attach or are about (title, tool, reproduction facts), their top-level steps
//     and any step an attachment names, and, only when a session or a part is attached, the build's `making`.
//   * readReplyDigests: the replies of all the page's roots in one request, folded to a strip per root.
// Work copied from a draft carries its own snapshot and needs no read.

import { LIGHT_COLUMNS, type LightFields } from "@/lib/build/lightRows";
import { reportError } from "@/lib/errors/report";
import { onlyReplies } from "@/lib/reposts/leaveOut";
import { readRepostCards } from "@/lib/reposts/reads";
import { readThreads } from "@/lib/reposts/threads";
import type { RepostCard } from "@/lib/reposts/types";
import { toolName } from "@/lib/tools/registry";

import { signEntryMedia } from "./media";
import { isSuggestionSnapshot } from "./pieceState";
import { savedIds } from "./pending";
import { listPosts, type ListPostsOptions, type PostsPage } from "./posts";
import { db, AUTHOR_EMBED, postLayerError, unique, type Post } from "./types";
import { WORK_OF_POST } from "./workOfPost";

/** The rows read per kind of read, so a page of twenty posts cannot ask for an unbounded list. */
const NODE_ROWS_PER_BUILD = 200;
const REPLY_ROWS = 300;

export interface CardBuildFacts {
  id: string;
  slug: string | null;
  title: string | null;
  madeWith: string | null;
  status: string;
  published_at: string | null;
  /** CS-10: who built it, for a piece's origin line ("from Café homepage by @ana"). */
  builderId?: string | null;
  builder?: string | null;
  /** Only for a build with a session or a part attached. */
  making?: unknown;
}

export interface CardNode extends LightFields {
  id: string;
  build_id: string;
  parent_id: string | null;
  type: string;
  title: string | null;
  position: number | null;
  is_gap: boolean;
  tested: unknown;
  setup: unknown;
  step: unknown;
  /** A prompt's or a step's own words, for a step attached on its own. */
  text: string | null;
  /** The session a top-level prompt belongs to. */
  session: string | null;
  /** CS-10: the model and harness a step names, for its tile's footer. */
  model?: string | null;
  tool?: string | null;
  /** CS-16: a step attached on its own is read whole, as the build page reads it (a code step's lines are in `payload.source`). */
  payload?: Record<string, unknown> | null;
  /** CN-09 H23: the step's version (SV-19), for "Changed since this post". Absent before that migration. */
  updated_at?: string | null;
}

export interface CardWork {
  builds: Map<string, CardBuildFacts>;
  nodes: Map<string, CardNode[]>;
  /** RP-09: the builds that were asked for. One that isn't in `builds` can't be read by this reader any more, which is not the same as not read yet. */
  asked?: ReadonlySet<string>;
}

export const NO_CARD_WORK: CardWork = { builds: new Map(), nodes: new Map() };

const BUILD_FACTS = "id, slug, title, made_with, status, published_at, creator_id, creator:profiles!builds_creator_id_fkey(username)";
const NODE_COLUMNS =
  `id, build_id, parent_id, type, title, position, is_gap, model:payload->>model, tool:payload->>tool, ${LIGHT_COLUMNS}`;

interface BuildRow {
  id: string;
  slug: string | null;
  title: string | null;
  /** UX-06: the database keeps a list of tools (text[]). */
  made_with: string[] | string | null;
  status: string;
  published_at: string | null;
  creator_id?: string | null;
  creator?: { username: string | null } | { username: string | null }[] | null;
}

/** UX-06: a build's harness from `made_with`: the first tool, by its name. */
export function harnessOf(madeWith: BuildRow["made_with"]): string | null {
  const first = Array.isArray(madeWith) ? madeWith.find((tool) => typeof tool === "string" && tool.trim()) : madeWith;
  return first?.trim() ? (toolName(first) ?? first.trim()) : null;
}

/** The build ids a page of posts names, and the step ids to read (a copy from a draft needs none of its steps). */
export function workNamedBy(posts: readonly Post[]): { builds: string[]; strips: string[]; steps: string[]; making: string[] } {
  const builds: string[] = [];
  const strips: string[] = [];
  const steps: string[] = [];
  const making: string[] = [];
  for (const post of posts) {
    if (post.aboutBuildId) builds.push(post.aboutBuildId);
    if (post.aboutNodeId) steps.push(post.aboutNodeId);
    for (const attachment of post.attachments) {
      if (attachment.kind === "media" || !attachment.buildId) continue;
      // A copy from a draft carries its own words; a reply's suggestion still names a published step, which is read for its place. RP-05: the
      // build of a copy is asked for alone, which answers nothing until the draft is posted and then gives the title that opens it.
      if (attachment.snapshot && !isSuggestionSnapshot(attachment.snapshot)) {
        builds.push(attachment.buildId);
        continue;
      }
      builds.push(attachment.buildId);
      if (attachment.kind === "build" || attachment.kind === "session" || attachment.kind === "step") strips.push(attachment.buildId);
      if (attachment.kind === "step" && attachment.nodeId) steps.push(attachment.nodeId);
      if (attachment.kind === "session" || attachment.kind === "part") making.push(attachment.buildId);
    }
  }
  return { builds: unique(builds), strips: unique([...strips, ...posts.flatMap((post) => (post.aboutBuildId ? [post.aboutBuildId] : []))]), steps: unique(steps), making: unique(making) };
}

/** The work a page of posts names, in at most one round: builds, nodes and (only when needed) `making`, together. */
export const readCardWork = (posts: readonly Post[]): Promise<CardWork> => readNamedWork(workNamedBy(posts));

/** A read of nodes with their version, asked again without it when the column is not there yet (SV-19). */
async function withVersion<T extends { error: unknown }>(ask: (columns: string) => PromiseLike<T>, columns: string): Promise<T> {
  const response = await ask(`${columns}, updated_at`);
  return (response.error as { code?: string } | null)?.code === "42703" ? ask(columns) : response;
}

/** The same reads for work named directly (the New post window's attachments). */
export async function readNamedWork(named: ReturnType<typeof workNamedBy>): Promise<CardWork> {
  if (named.builds.length === 0 && named.steps.length === 0) return NO_CARD_WORK;

  const buildsRead = named.builds.length
    ? db.from("builds").select(BUILD_FACTS).in("id", named.builds).limit(named.builds.length)
    : Promise.resolve({ data: [], error: null });
  const makingRead = named.making.length
    ? db.from("builds").select("id, making").in("id", named.making).limit(named.making.length)
    : Promise.resolve({ data: [], error: null });
  const stripsRead = named.strips.length
    ? withVersion((columns) =>
        db
          .from("build_nodes")
          .select(columns)
          .in("build_id", named.strips)
          .is("parent_id", null)
          .order("build_id", { ascending: true })
          .order("position", { ascending: true })
          .limit(NODE_ROWS_PER_BUILD * named.strips.length),
        NODE_COLUMNS)
    : Promise.resolve({ data: [], error: null });
  const stepsRead = named.steps.length
    ? withVersion((columns) => db.from("build_nodes").select(columns).in("id", named.steps).limit(named.steps.length), `${NODE_COLUMNS}, payload`)
    : Promise.resolve({ data: [], error: null });

  const [builds, making, strips, steps] = await Promise.all([buildsRead, makingRead, stripsRead, stepsRead]);
  for (const response of [builds, making, strips, steps]) if (response.error) throw postLayerError("readCardWork", response);

  const facts = new Map<string, CardBuildFacts>();
  for (const row of (builds.data ?? []) as BuildRow[]) {
    const { creator, creator_id: builderId, ...rest } = row;
    const profile = Array.isArray(creator) ? creator[0] : creator;
    facts.set(row.id, { ...rest, madeWith: harnessOf(row.made_with), builderId: builderId ?? null, builder: profile?.username ?? null });
  }
  for (const row of (making.data ?? []) as { id: string; making: unknown }[]) {
    const known = facts.get(row.id);
    if (known) known.making = row.making;
  }
  const nodes = new Map<string, CardNode[]>();
  const seen = new Set<string>();
  for (const row of [...((strips.data ?? []) as CardNode[]), ...((steps.data ?? []) as CardNode[])]) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    nodes.set(row.build_id, [...(nodes.get(row.build_id) ?? []), row]);
  }
  return { builds: facts, nodes, asked: new Set(named.builds) };
}

/* ── replies ── */

export interface ReplyDigest {
  /** Up to three distinct people who replied, the latest first. */
  people: { id: string; name: string; avatarUrl: string | null }[];
  /** Replies that carry a build. */
  builds: number;
  latest: { handle: string | null; at: string } | null;
}

interface ReplyRow {
  root_id: string;
  created_at: string;
  author: { id: string; username: string | null; display_name: string | null; avatar_url: string | null } | null;
  attachments: { kind: string; build_id?: string | null }[] | null;
}

/** A strip for each root post: who replied, how many replies carry a build, and the latest. One request for the whole page. */
export async function readReplyDigests(rootIds: readonly string[]): Promise<Map<string, ReplyDigest>> {
  const ids = unique(rootIds);
  const out = new Map<string, ReplyDigest>();
  if (ids.length === 0) return out;
  const response = await onlyReplies((only) =>
    only(db.from("openbuild_posts").select(`root_id, created_at, ${AUTHOR_EMBED}, attachments:${WORK_OF_POST}(kind, build_id)`).in("root_id", ids).not("parent_id", "is", null))
      .is("hidden_by", null)
      .order("created_at", { ascending: false })
      .limit(REPLY_ROWS),
  );
  if (response.error) throw postLayerError("readReplyDigests", response);
  for (const row of (response.data ?? []) as unknown as ReplyRow[]) {
    const digest = out.get(row.root_id) ?? { people: [], builds: 0, latest: null };
    if (!digest.latest) digest.latest = { handle: row.author?.username ?? null, at: row.created_at };
    if (row.author && digest.people.length < 3 && !digest.people.some((person) => person.id === row.author!.id)) {
      digest.people.push({ id: row.author.id, name: row.author.display_name?.trim() || row.author.username || "Someone", avatarUrl: row.author.avatar_url });
    }
    // Since RP-02 a deleted build leaves its row, naming no build.
    if ((row.attachments ?? []).some((attachment) => attachment.kind === "build" && attachment.build_id !== null)) digest.builds += 1;
    out.set(row.root_id, digest);
  }
  return out;
}

/* ── a page of posts with everything its cards need ── */

export interface CardExtras {
  work: CardWork;
  digests: Map<string, ReplyDigest>;
  signed: Map<string, string>;
  /** MC-14: the posts that carry "Mostly written with AI". Absent or empty before the migration. */
  labelled?: Set<string>;
  /** RP-04: what is under each repost with words, by post. Empty before reposts are live. */
  reposts?: Map<string, RepostCard>;
  /** RP-06: the later posts of each thread among them, by its first post, in order. */
  threads?: Map<string, Post[]>;
}

export interface CardsPage extends PostsPage {
  extras: CardExtras;
}

/** The five reads a page of cards needs beyond its posts, started together: one round. */
export async function readCardExtras(posts: readonly Post[]): Promise<CardExtras> {
  const media = posts.flatMap((post) => post.attachments.flatMap((attachment) => (attachment.kind === "media" && attachment.mediaPath ? [{ path: attachment.mediaPath, mediaKind: attachment.mediaKind ?? ("file" as const) }] : [])));
  const [work, digests, signed, labelled, reposts, threads] = await Promise.all([
    readCardWork(posts),
    readReplyDigests(posts.filter((post) => post.replyCount > 0).map((post) => post.id)),
    media.length ? signEntryMedia(media) : Promise.resolve(new Map<string, string>()),
    readDisclosures(posts.map((post) => post.id)),
    readUnderReposts(posts),
    readThreadsOf(posts),
  ]);
  /* RP-06: two things only the first answers name: the work the later posts carry, and the threads a post passed on is one of. */
  const [laterWork, others] = await Promise.all([readCardWork([...threads.values()].flat()), readThreadsPassedOn(reposts)]);
  return { work: joinWork(work, laterWork), digests, signed, labelled, reposts, threads: new Map([...threads, ...others]) };
}

/** Two reads of work as one, each step once. */
function joinWork(one: CardWork, other: CardWork): CardWork {
  if (other === NO_CARD_WORK) return one;
  const nodes = new Map(one.nodes);
  for (const [build, rows] of other.nodes) {
    const held = nodes.get(build) ?? [];
    const ids = new Set(held.map((row) => row.id));
    nodes.set(build, [...held, ...rows.filter((row) => !ids.has(row.id))]);
  }
  // `making` comes only with the read that needed it.
  const builds = new Map(one.builds);
  for (const [id, facts] of other.builds) builds.set(id, facts.making === undefined ? { ...facts, ...builds.get(id) } : facts);
  return { builds, nodes, asked: new Set([...(one.asked ?? []), ...(other.asked ?? [])]) };
}

/** RP-06: the threads these posts are part of: a repost's own, and a later post's when it is passed on alone. */
const readThreadsOf = (posts: readonly Post[]) => readThreadsAt(unique(posts.flatMap((post) => (post.isRepost || post.threadPosition ? [post.rootId] : []))));

/** The threads whose later posts these reposts are about, so each can say which post it is. */
export const readThreadsPassedOn = (reposts: ReadonlyMap<string, RepostCard>) =>
  readThreadsAt(unique([...reposts.values()].flatMap(({ original }) => (original?.of === "post" && original.state === "ok" && original.id !== original.rootId ? [original.rootId] : []))));

/** Read beside the rest; a failure is reported and each first post is drawn alone, as it would be with nothing after it. */
async function readThreadsAt(rootIds: readonly string[]): Promise<Map<string, Post[]>> {
  if (rootIds.length === 0) return new Map();
  try {
    return await readThreads(savedIds(rootIds));
  } catch (error) {
    reportError(error, { source: "openbuilds", context: "readThreads" });
    return new Map();
  }
}

/**
 * RP-04: what is under each repost with words among these posts. Only a first post in no space with something under it can be one, so a page
 * with none asks nothing. Read beside the rest; a failure is reported and the posts are drawn as any other.
 */
export async function readUnderReposts(posts: readonly Pick<Post, "id" | "parentId" | "spaces" | "attachments" | "passesOn">[]): Promise<Map<string, RepostCard>> {
  const ids = savedIds(posts.filter((post) => !post.parentId && post.spaces.length === 0 && (post.attachments.length > 0 || post.passesOn)).map((post) => post.id));
  if (ids.length === 0) return new Map();
  try {
    return (await readRepostCards(ids)) ?? new Map();
  } catch (error) {
    reportError(error, { source: "openbuilds", context: "readRepostCards" });
    return new Map();
  }
}

/**
 * MC-14: which of these posts carry the label "Mostly written with AI" (public.post_disclosures, readable wherever the post is).
 * The label is beside the post, never in the way of it: before the migration, or on a failed read, there are none.
 */
export async function readDisclosures(ids: readonly string[]): Promise<Set<string>> {
  const wanted = unique([...ids]);
  if (!wanted.length) return new Set();
  try {
    const response = await db.from("post_disclosures" as never).select("post_id").in("post_id", wanted).limit(wanted.length);
    if (response.error) {
      // eslint-disable-next-line no-console -- a deliberate, structured log: a code only
      if (!["PGRST205", "42P01"].includes(String((response.error as { code?: unknown }).code))) console.error("[Post] post_disclosures read failed", { code: (response.error as { code?: unknown }).code ?? null });
      return new Set();
    }
    return new Set(((response.data ?? []) as unknown as { post_id: string }[]).map((row) => row.post_id));
  } catch {
    return new Set();
  }
}

/** A page of topics with its cards' extras: two rounds in all (the posts, then the extras), so a list changes in one step. */
export async function listPostCards(options: ListPostsOptions): Promise<CardsPage> {
  const page = await listPosts(options);
  return { ...page, extras: await readCardExtras(page.posts) };
}
