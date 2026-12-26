/* CN-08 H28: Home's Following: what the people the reader follows made (`get_build_feed`), and the builds of the topics they follow.

   Two reads for a page, started together and paged by the same time. Each answers down to some moment: its last row when it filled its
   page, or the end. The page is what both have answered for, newest first, and the next one starts there. Nothing is ranked. A build
   both bring is there once, and a person's name for it goes before a topic's. The reader's own builds are not news to them.

   With no topic followed, or before the `topic_follows` migration, this is `getBuildFeed` and nothing else. A topics read that fails
   leaves the people's feed standing, and is reported. */

import { factClause, withReviewFilter } from "@/lib/build/gallery";
import { readTopicFollows } from "@/lib/build/topicFollows";
import type { Topic } from "@/lib/build/topics";
import { buildLayerError } from "@/lib/build/types";
import { reportError } from "@/lib/errors/report";
import { FEED_PAGE_SIZE, getBuildFeed, toFeedItem, type BuildFeedPage, type BuildFeedRow, type FeedItem } from "@/lib/feed/getBuildFeed";
import { listBlockedIds } from "@/lib/settings/blocks";
import { currentUserId, db } from "@/lib/social/types";

interface TopicBuildRow extends Omit<BuildFeedRow, "item_kind" | "item_at" | "build_id"> {
  id: string;
  published_at: string;
  made_with: string[] | null;
  models_used: string[] | null;
  facets: string[] | null;
  maker: { username: string | null; display_name: string | null; avatar_url: string | null } | null;
  cover: { bucket: string; path: string; kind: string; poster_path: string | null } | null;
}

const COLUMNS =
  "id, slug, title, outcome, shape, cover_media_id, creator_id, rebuild_count, parent_build_id, source_title_at_fork, source_handle_at_fork, rebuild_note, status, made_for, published_at, made_with, models_used, facets, maker:profiles!builds_creator_id_fkey(username, display_name, avatar_url), cover:build_media!builds_cover_media_id_fkey(bucket, path, kind, poster_path)";

/** Any of the topics, each with all of its facts. */
export const topicsClause = (topics: readonly Topic[]): string => topics.map((topic) => `and(${topic.facts.map((fact) => `or(${factClause(fact.key)})`).join(",")})`).join(",");

const NOTHING: Pick<BuildFeedPage, "items" | "nextBefore"> = { items: [], nextBefore: null };

/** The posted builds of the followed topics older than `before`, each named for the first topic it is in. */
async function readTopicBuilds(before: string | undefined): Promise<Pick<BuildFeedPage, "items" | "nextBefore">> {
  const slugs = await readTopicFollows();
  if (!slugs?.length) return NOTHING;
  const { inTopic, topicOf } = await import("@/lib/build/topics");
  const topics = slugs.flatMap((slug) => topicOf(slug) ?? []);
  if (topics.length === 0) return NOTHING;
  const [me, blocked] = await Promise.all([currentUserId(), listBlockedIds()]);
  const rows = await withReviewFilter(async (reviews) => {
    let query = db.from("builds").select(COLUMNS).in("status", ["published", "gallery"]).not("published_at", "is", null).or(topicsClause(topics));
    if (before) query = query.lt("published_at", before);
    if (me) query = query.neq("creator_id", me);
    if (blocked.length > 0) query = query.not("creator_id", "in", `(${blocked.join(",")})`);
    if (reviews) query = query.eq("in_review", false).eq("rebuild_light", false);
    const { data, error } = await query.order("published_at", { ascending: false }).limit(FEED_PAGE_SIZE);
    if (error) throw buildLayerError("readTopicBuilds", error);
    return (data ?? []) as unknown as TopicBuildRow[];
  });
  const items = rows.map((row): FeedItem => ({
    ...toFeedItem({
      ...row,
      item_kind: row.parent_build_id ? "rebuild" : "build",
      item_at: row.published_at,
      build_id: row.id,
      creator_username: row.maker?.username ?? null,
      creator_display: row.maker?.display_name ?? null,
      creator_avatar: row.maker?.avatar_url ?? null,
      cover_bucket: row.cover?.bucket ?? null,
      cover_path: row.cover?.path ?? null,
      cover_kind: row.cover?.kind ?? null,
      cover_poster_path: row.cover?.poster_path ?? null,
    }),
    topic: topics.find((topic) => inTopic(row, topic))?.name,
  }));
  return { items, nextBefore: rows.length < FEED_PAGE_SIZE ? null : rows[rows.length - 1].published_at };
}

/** PURE: one page from the two, down to the moment both have answered for. */
export function mergeFollowing(people: BuildFeedPage, topics: Pick<BuildFeedPage, "items" | "nextBefore">): BuildFeedPage {
  const time = (at: string) => Date.parse(at);
  const ends = [people.nextBefore, topics.nextBefore].filter((at): at is string => at !== null).sort((a, b) => time(b) - time(a));
  const floor = ends[0] ?? null;
  const within = <T extends { at: string }>(list: readonly T[]) => (floor === null ? [...list] : list.filter((item) => time(item.at) >= time(floor)));
  const byPeople = new Set(people.items.map((item) => item.build.id));
  const items = within([...people.items, ...topics.items.filter((item) => !byPeople.has(item.build.id))]).sort((a, b) => time(b.at) - time(a.at));
  return { items, postItems: within(people.postItems), pieces: within(people.pieces ?? []), nextBefore: floor };
}

export async function getFollowingFeed({ before }: { before?: string } = {}): Promise<BuildFeedPage> {
  const [people, topics] = await Promise.all([
    getBuildFeed({ before, onlyFollowing: true }),
    readTopicBuilds(before).catch((error: unknown) => {
      reportError(error, { source: "home", context: "readTopicBuilds" });
      return null;
    }),
  ]);
  return topics && (topics.items.length > 0 || topics.nextBefore) ? mergeFollowing(people, topics) : people;
}
