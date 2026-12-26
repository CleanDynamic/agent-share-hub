// RP-03: a person's plain reposts as their profile shows them. get_profile_feed answers each by the `reposts` row's own id, so what was
// passed on is read here, with whose it is. A row that names something no longer there is left out, as a profile's other rows are.

import { getGalleryBuildsByIds, type GalleryPostBuild } from "@/lib/build/gallery";
import type { RepostedPiece } from "@/lib/feed/getBuildFeed";
import { db, postLayerError, unique } from "@/lib/openbuilds/types";

import { learnReposts } from "./live";
import { isMissing } from "./reads";
import type { RepostKind, RepostPerson } from "./types";

interface RepostRow {
  id: string;
  target_kind: RepostKind;
  build_id: string | null;
  session_key: string | null;
  node_id: string | null;
  post_id: string | null;
  first_at: string;
}

export type ProfileRepost =
  | { of: "build"; at: string; build: GalleryPostBuild; builder: RepostPerson }
  | { of: "piece"; at: string; piece: Omit<RepostedPiece, "reposted"> }
  | { of: "post"; at: string; postId: string };

/** Whether they have any that stand. Null while the tables aren't there: the filter isn't offered then either. */
export async function hasReposts(userId: string): Promise<boolean | null> {
  const answer = await db.from("reposts").select("id").eq("user_id", userId).is("undone_at", null).limit(1);
  if (answer.error) {
    if (!isMissing(answer.error)) throw postLayerError("hasReposts", answer);
    learnReposts(false);
    return null;
  }
  learnReposts(true);
  return (answer.data ?? []).length > 0;
}

/** These reposts, by their own ids. Posts are only named: the profile reads them with its other posts. */
export async function readProfileReposts(ids: readonly string[]): Promise<Map<string, ProfileRepost>> {
  const found = new Map<string, ProfileRepost>();
  if (ids.length === 0) return found;
  const answer = await db.from("reposts").select("id, target_kind, build_id, session_key, node_id, post_id, first_at").in("id", [...ids]).limit(ids.length);
  if (answer.error) throw postLayerError("readProfileReposts", answer);
  learnReposts(true);
  const rows = (answer.data ?? []) as unknown as RepostRow[];
  const builds = new Map((await getGalleryBuildsByIds(unique(rows.flatMap((row) => row.build_id ?? [])))).map((build) => [build.id, build]));
  const people = await readPeople(unique([...builds.values()].map((build) => build.creator_id)));
  for (const row of rows) {
    const at = row.first_at;
    if (row.target_kind === "post") {
      if (row.post_id) found.set(row.id, { of: "post", at, postId: row.post_id });
      continue;
    }
    const build = row.build_id ? builds.get(row.build_id) : undefined;
    if (!build) continue;
    const builder = people.get(build.creator_id) ?? { id: build.creator_id, handle: null, name: null, avatarUrl: null };
    if (row.target_kind === "build") {
      found.set(row.id, { of: "build", at, build, builder });
      continue;
    }
    const target: RepostedPiece["target"] | null = row.target_kind === "session" ? (row.session_key ? { kind: "session", buildId: build.id, sessionKey: row.session_key } : null) : row.node_id ? { kind: "step", buildId: build.id, nodeId: row.node_id } : null;
    if (target) found.set(row.id, { of: "piece", at, piece: { kind: "piece", key: `repost:${row.id}`, at, target, build: { id: build.id, slug: build.slug, title: build.title, postedAt: build.published_at ?? null, rebuild: Boolean(build.parent_build_id) }, builder, title: null } });
  }
  return found;
}

async function readPeople(ids: readonly string[]): Promise<Map<string, RepostPerson>> {
  if (ids.length === 0) return new Map();
  const answer = await db.from("profiles").select("id, username, display_name, avatar_url").in("id", [...ids]).limit(ids.length);
  if (answer.error) throw postLayerError("readPeople", answer);
  return new Map(((answer.data ?? []) as { id: string; username: string | null; display_name: string | null; avatar_url: string | null }[]).map((row) => [row.id, { id: row.id, handle: row.username, name: row.display_name, avatarUrl: row.avatar_url }]));
}
