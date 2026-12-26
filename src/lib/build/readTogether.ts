// RP-10 Part 5: the builds behind several pieces on one screen, in one request: each build whole, its files, and how many comments its pieces
// have. Each comes back as `getBuildBySlug`, `getMediaForBuild` and `listPartCommentCounts` give it, so it is kept under their keys and the
// build's own page finds it there. What it leaves out is the registry of step types, which no card reads: the build page asks for its own.

import { supabase } from "@/integrations/supabase/client";
import { isMissingColumn } from "@/lib/classify/storage";
import { together } from "@/lib/query/together";
import { NAMES_A_PIECE, PART_COUNT_LIMIT, PIECE_MARK_SELECT, countsOfMarks, type PieceMark } from "@/lib/social/comments";
import type { PieceCounts } from "@/lib/social/work";

import { BUILD_COLUMNS, getBuildBySlug } from "./builds";
import { withContributorColumn } from "./contributors";
import { EVENT_COLUMNS, EVENT_LIMIT } from "./events";
import { MEDIA_COLUMNS } from "./media";
import { NODE_COLUMNS, NODE_LIMIT, nestNodes } from "./nodes";
import { buildLayerError, type Build, type BuildEvent, type BuildMedia, type BuildNode, type BuildRecord } from "./types";

export interface ReadBuild {
  record: BuildRecord | null;
  /** What came with it. Absent when the build was read alone: each of these is then its own read, as it always was. */
  with?: { media: BuildMedia[]; counts: PieceCounts };
}

interface Row extends Build {
  maker: { username: string | null; display_name: string | null; avatar_url: string | null } | null;
  build_nodes: BuildNode[] | null;
  build_events: BuildEvent[] | null;
  build_media: BuildMedia[] | null;
  build_comments: PieceMark[] | null;
}

/** One build, as its own page reads it. */
const alone = async (slug: string): Promise<[string, ReadBuild]> => [slug, { record: await getBuildBySlug(slug) }];

/* Each child names the key it hangs from: a build also points at one step, one picture and one event of its own. */
const columns = () =>
  `${BUILD_COLUMNS}, models_used, maker:profiles!builds_creator_id_fkey(username, display_name, avatar_url), ` +
  `build_nodes!build_nodes_build_id_fkey(${withContributorColumn(NODE_COLUMNS)}), build_events!build_events_build_id_fkey(${EVENT_COLUMNS}), ` +
  `build_media!build_media_build_id_fkey(${MEDIA_COLUMNS}), build_comments!build_comments_build_id_fkey(${PIECE_MARK_SELECT})`;

export async function readBuilds(slugs: string[]): Promise<Map<string, ReadBuild>> {
  if (slugs.length === 1) return new Map([await alone(slugs[0])]);
  const { data, error } = await supabase
    .from("builds")
    .select(columns() as "*")
    .in("slug", slugs)
    .neq("build_events.visibility", "hidden")
    .or(NAMES_A_PIECE, { referencedTable: "build_comments" })
    .order("position", { referencedTable: "build_nodes", ascending: true, nullsFirst: false })
    .order("created_at", { referencedTable: "build_nodes", ascending: true })
    .order("ordinal", { referencedTable: "build_events", ascending: true })
    .order("created_at", { referencedTable: "build_media", ascending: true })
    .limit(NODE_LIMIT, { referencedTable: "build_nodes" })
    .limit(EVENT_LIMIT, { referencedTable: "build_events" })
    .limit(PART_COUNT_LIMIT, { referencedTable: "build_comments" })
    .limit(slugs.length);
  // A database without one of the newer columns answers for each build alone, whose reads know how to do without it.
  if (error && isMissingColumn(error)) return new Map(await Promise.all(slugs.map(alone)));
  if (error) throw buildLayerError("readBuilds", error);
  return new Map(
    ((data ?? []) as unknown as Row[]).map(({ maker, build_nodes, build_events, build_media, build_comments, ...build }) => {
      const nodes = build_nodes ?? [];
      const record: BuildRecord = {
        build: build as Build,
        tree: nestNodes(nodes.filter((node) => node.position !== null)),
        tray: nodes.filter((node) => node.position === null),
        events: build_events ?? [],
        nodeTypes: [],
        maker: maker ? { username: maker.username, displayName: maker.display_name, avatarUrl: maker.avatar_url ?? null } : null,
      };
      return [build.slug as string, { record, with: { media: build_media ?? [], counts: countsOfMarks(build_comments ?? []) } }];
    }),
  );
}

const ask = together(readBuilds);

/** A build, read with every other build asked for in the same moment. */
export const readBuildTogether = async (slug: string): Promise<ReadBuild> => (await ask(slug)) ?? { record: null };
