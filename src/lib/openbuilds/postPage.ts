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

import type { RepostCard } from "@/lib/reposts/types";
import { readCardWork, readDisclosures, readThreadsPassedOn, readUnderReposts, type CardWork } from "./cardWork";
import { signEntryMedia } from "./media";
import { readSpaceStaff, readSpacesWith } from "./spaceRoles";
import { crowdOf, type SpaceCrowd } from "./spacesFeed";
import { SPACE_COLUMNS, db, postLayerError, toSpace, unique, type Post, type PostThread, type SpaceRow } from "./types";
import { savedIds } from "./pending";

/** The post and every reply under it, the post first (RP-06: then the later posts of its thread, each with its own replies), then the replies in the order they are held. */
export function flattenThread(thread: PostThread): Post[] {
  const out: Post[] = [];
  const walk = (node: PostThread) => {
    out.push(node);
    for (const reply of [...(node.later ?? []), ...node.replies]) walk(reply);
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
  /** RP-04: what is under the post's words, when it is a repost with words. */
  reposts?: ReadonlyMap<string, RepostCard>;
  /** RP-06: the thread of the post it is about, when that is a later post. Its own is the page's. */
  threads?: ReadonlyMap<string, readonly Post[]>;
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

  const [work, signed, facts, liked, crowd, labelled, reposts] = await Promise.all([
    readCardWork(posts),
    media.length ? signEntryMedia(media) : Promise.resolve(new Map<string, string>()),
    builds.length ? db.from("builds").select(FACT_COLUMNS).in("id", builds).limit(builds.length) : Promise.resolve({ data: [], error: null }),
    viewerId ? listMyLikes(posts.map((post) => post.id)) : Promise.resolve(new Set<string>()),
    space ? readSpaceCrowd(space.id, viewerId) : Promise.resolve(null),
    readDisclosures(posts.map((post) => post.id)),
    readUnderReposts([thread]),
  ]);
  if (facts.error) throw postLayerError("readPostExtras", facts);

  const factMap = new Map<string, WallBuildFacts>();
  for (const row of (facts.data ?? []) as { id: string; slug: string | null; title: string | null; status: string; creator_id: string; parent_build_id: string | null; source_handle_at_fork: string | null }[]) {
    factMap.set(row.id, { id: row.id, slug: row.slug, title: row.title, status: row.status, creatorId: row.creator_id, parentBuildId: row.parent_build_id, sourceHandle: row.source_handle_at_fork });
  }
  return { work, signed, facts: factMap, liked, crowd, labelled, reposts, threads: await readThreadsPassedOn(reposts) };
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
