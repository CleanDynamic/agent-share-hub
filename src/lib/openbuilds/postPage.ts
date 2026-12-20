// What the post page reads beyond `getPost` (UX-06): one round of parallel reads that need the post's ids.
//
//   * the work the post and its replies name (readCardWork, as the cards read it) and the pictures they carry;
//   * the facts the Wall draws for each build in a reply: its maker's build it was rebuilt from (`parent_build_id`, with the handle
//     frozen at fork time);
//   * which of the posts the reader liked;
//   * the post's first space, with its maker, moderators and the reader's role, read by the id the post already carries,
//     all in the same round (`readSpaceCrowd`; getSpaceCrowd, which starts from a slug, takes up to three in a row).
//
// Named columns, a limit on every list, nothing read in a loop.

import { currentUserId } from "@/lib/social/types";

import { readCardWork, type CardWork } from "./cardWork";
import { signEntryMedia } from "./media";
import { readSpaceStaff, readSpacesWith } from "./spaceRoles";
import { crowdOf, type SpaceCrowd } from "./spacesFeed";
import { SPACE_COLUMNS, db, postLayerError, toSpace, unique, type Post, type PostThread, type SpaceRow } from "./types";
import { savedIds } from "./pending";

/** The post and every reply under it, the post first, then the replies in the order they are held. */
export function flattenThread(thread: PostThread): Post[] {
  const out: Post[] = [];
  const walk = (node: PostThread) => {
    out.push(node);
    for (const reply of node.replies) walk(reply);
  };
  walk(thread);
  return out;
}

export interface WallBuildFacts {
  id: string;
  slug: string | null;
  title: string | null;
  status: string;
  creatorId: string;
  /** The build it was rebuilt from, or null for a new build. */
  parentBuildId: string | null;
  /** The source maker's handle as it was when the rebuild was made. */
  sourceHandle: string | null;
}

export interface PostPageExtras {
  work: CardWork;
  signed: Map<string, string>;
  facts: Map<string, WallBuildFacts>;
  /** The posts the reader liked. Empty signed out. */
  liked: Set<string>;
  crowd: SpaceCrowd | null;
  /** MC-14: the posts their authors labelled "Mostly written with AI" when they posted them. Absent or empty before the migration. */
  labelled?: ReadonlySet<string>;
}

const FACT_COLUMNS = "id, slug, title, status, creator_id, parent_build_id, source_handle_at_fork";

/** The published builds the post and its replies attach by reference (a copy from a draft carries its own snapshot). */
export function attachedBuildIds(posts: readonly Post[]): string[] {
  return unique(posts.flatMap((post) => post.attachments.flatMap((attachment) => (attachment.kind === "build" && attachment.buildId && !attachment.snapshot ? [attachment.buildId] : []))));
}

/** The posts the signed-in reader liked, of these. */
export async function listMyLikes(postIds: readonly string[]): Promise<Set<string>> {
  const ids = unique(savedIds(postIds));
  const userId = await currentUserId();
  if (!userId || ids.length === 0) return new Set();
  const response = await db.from("post_likes").select("post_id").eq("user_id", userId).in("post_id", ids).limit(ids.length);
  if (response.error) throw postLayerError("listMyLikes", response);
  return new Set(((response.data ?? []) as { post_id: string }[]).map((row) => row.post_id));
}

/** Everything the page needs once the post is in, started together: one round. */
export async function readPostExtras(thread: PostThread, viewerId: string | null): Promise<PostPageExtras> {
  const posts = flattenThread(thread);
  const builds = attachedBuildIds(posts);
  const media = posts.flatMap((post) => post.attachments.flatMap((attachment) => (attachment.kind === "media" && attachment.mediaPath ? [{ path: attachment.mediaPath, mediaKind: attachment.mediaKind ?? ("file" as const) }] : [])));
  const space = thread.spaces[0] ?? null;

  const [work, signed, facts, liked, crowd, labelled] = await Promise.all([
    readCardWork(posts),
    media.length ? signEntryMedia(media) : Promise.resolve(new Map<string, string>()),
    builds.length ? db.from("builds").select(FACT_COLUMNS).in("id", builds).limit(builds.length) : Promise.resolve({ data: [], error: null }),
    viewerId ? listMyLikes(posts.map((post) => post.id)) : Promise.resolve(new Set<string>()),
    space ? readSpaceCrowd(space.id, viewerId) : Promise.resolve(null),
    readDisclosures(posts.map((post) => post.id)),
  ]);
  if (facts.error) throw postLayerError("readPostExtras", facts);

  const factMap = new Map<string, WallBuildFacts>();
  for (const row of (facts.data ?? []) as { id: string; slug: string | null; title: string | null; status: string; creator_id: string; parent_build_id: string | null; source_handle_at_fork: string | null }[]) {
    factMap.set(row.id, { id: row.id, slug: row.slug, title: row.title, status: row.status, creatorId: row.creator_id, parentBuildId: row.parent_build_id, sourceHandle: row.source_handle_at_fork });
  }
  return { work, signed, facts: factMap, liked, crowd, labelled };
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


/** A space by its id with its maker's handle, who runs and moderates it and the reader's role: the same answer as getSpaceCrowd. */
export async function readSpaceCrowd(spaceId: string, viewerId: string | null): Promise<SpaceCrowd | null> {
  const [found, staff, mine] = await Promise.all([
    readSpacesWith((columns) => db.from("spaces").select(`${columns}, creator:profiles!spaces_creator_id_fkey(username)`).eq("id", spaceId).limit(1).maybeSingle()),
    readSpaceStaff(spaceId),
    viewerId ? db.from("space_members").select("user_id").eq("space_id", spaceId).eq("user_id", viewerId).limit(1).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);
  for (const response of [found, mine]) if (response.error) throw postLayerError("readSpaceCrowd", response);
  const row = found.data as unknown as (SpaceRow & { creator?: { username: string | null } | null }) | null;
  if (!row) return null;
  return crowdOf(row, row.creator?.username ?? null, staff, Boolean(mine.data), viewerId);
}
