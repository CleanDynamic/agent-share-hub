// The gallery: which published builds are worth putting in front of a reader
// who has not come looking for any one of them.
//
// MEMBERSHIP IS COMPUTED, NOT STORED. There is no 'in the gallery' flag on a
// build. A build is in the gallery when it is published: the publish control
// will not publish a build that has no title and no step, so that is the bar.
// There is no score to clear: a build carries none.
//
// status = 'gallery' IS RESERVED FOR EDITORIAL PROMOTION by an admin. Promotion
// changes the build's standing, not whether it appears.
//
// ONE QUERY. The home feed's fifteen-query pattern is the thing this file
// exists not to repeat. Everything a card renders — the header, the nodes its
// shape body reads, the media rows those nodes point at — arrives in a single
// PostgREST request through embedded resources, with the page count on the
// same response. The facets are a second request and are cached across filter
// changes, so changing a filter costs exactly one request.

import { supabase } from "@/integrations/supabase/client";
import { MODEL_VERSIONS, modelById, normaliseModel, type Lab, type ModelVersion } from "@/lib/models/registry";
import { TOOLS, spellingsOf, toolFor } from "@/lib/tools/registry";
import type { NodeTree } from "./types";
import { isPattern, type Pattern } from "./patterns";
import { moreCountOf, type ThreadDoc } from "./thread";
import { RANGE_FILTERS, RANGE_KEYS, type NumberRange, type RangeKey } from "./galleryRanges";
import { normalisedName } from "./customEntry";
import { normaliseQuery, searchBuildIds } from "./search";
import { isMissingColumn } from "@/lib/classify/storage";
import { findAcross, valueOf } from "@/lib/classify/taxonomy";
import { hasClassification, isFacetKey, readClassification } from "@/lib/classify/facets";
import type { Classification } from "@/lib/classify/types";
import {
  SHAPE_RULES,
} from "./signals";
import {
  buildLayerError,
  type Build,
  type BuildMedia,
  type BuildNode,
  type BuildShape,
  type NodeCategory,
} from "./types";

// =============================================================================
// The threshold
// =============================================================================

/**
 * The argument the database functions still take, per shape. Every one is 0, and the functions (CS-14b) ignore it: they count
 * every published build. It stays so the call works before and after that migration is applied.
 */
export const GALLERY_THRESHOLD: Record<BuildShape, number> = Object.fromEntries(
  (Object.keys(SHAPE_RULES) as BuildShape[]).map((shape) => [shape, 0]),
) as Record<BuildShape, number>;

/** Whether one loaded build would appear in the gallery, by the same rule. */
export function inGallery(build: Pick<Build, "status">): boolean {
  return build.status === "gallery" || build.status === "published";
}

// =============================================================================
// The query
// =============================================================================

/** One page of cards. Twenty-four divides into two, three and four columns. */
export const GALLERY_PAGE_SIZE = 24;

/**
 * The node types a card body can read.
 *
 * Embedding a build's whole tree would put every node of every card on the
 * wire for a grid that shows at most one of them. This is the closed list the
 * five bodies actually reach for — the prompt they truncate, the comparison
 * table they shrink, the variants they grid, the artefact or evidence node
 * they fall back to, and whatever the hero points at.
 *
 * A card whose build has none of these still renders: every body ends at the
 * outcome, set large. That is the guarantee, not an accident of this list.
 */
export const GALLERY_NODE_TYPES: readonly string[] = [
  "prompt",
  "system_prompt",
  "live_app",
  "repo",
  "document",
  "code",
  "generated_media",
  "result",
  "comparison_table",
  "eval_run",
  "screenshot",
  "recording",
  "dataset",
] as const;

/**
 * The part category each of those node types belongs to, as `node_types.category`
 * has it (the NS-P02 registry seed).
 *
 * A STATIC TABLE, AND ONLY FOR THE TYPES THE CARD'S OWN QUERY CARRIES. A card
 * must not ask the registry for itself — twenty-four cards would mean twenty-four
 * subscribers to a read that only one page needs — and the window above is
 * closed, so a table over exactly that window cannot be wrong about a type it
 * will never be handed. `partCategories` skips anything not named here rather
 * than guessing, and gallery.test.ts holds this table to GALLERY_NODE_TYPES in
 * both directions so adding a type to the window without a category fails there.
 */
export const GALLERY_NODE_CATEGORY: Readonly<Record<string, NodeCategory>> = {
  prompt: "instruction",
  system_prompt: "instruction",
  dataset: "data",
  code: "artefact",
  live_app: "artefact",
  repo: "artefact",
  generated_media: "artefact",
  document: "artefact",
  result: "evidence",
  comparison_table: "evidence",
  eval_run: "evidence",
  screenshot: "evidence",
  recording: "evidence",
};

/** The order a card's part chips read in: how a build is built, instruction first. */
const PART_CHIP_ORDER: readonly NodeCategory[] = [
  "instruction",
  "configuration",
  "data",
  "artefact",
  "evidence",
  "narrative",
];

/**
 * The part categories present among a card's nodes, once each, in reading order.
 *
 * `breakage` is never one of them: it is not a node category (a breakage is a
 * node of the narrative kind, or a gap), and a card says a build is missing a
 * part with its dashed edge and its open-ask line, not with a chip. A gap node
 * keeps its own category — a gap on an agent config is still configuration.
 *
 * Reads only the nodes the card was handed (at most NODES_PER_BUILD of the
 * types above), so a category the window did not carry is absent here even when
 * the build has it; the chip row says what the card can see.
 */
export function partCategories(nodes: readonly Pick<GalleryNode, "type">[]): NodeCategory[] {
  const present = new Set<NodeCategory>();
  for (const node of nodes) {
    const category = GALLERY_NODE_CATEGORY[node.type];
    if (category) present.add(category);
  }
  return PART_CHIP_ORDER.filter((category) => present.has(category));
}

/** Per build, not per page: PostgREST applies an embedded limit per parent. */
const NODES_PER_BUILD = 6;

/**
 * Files and audio are filtered out rather than counted against this: a card
 * renders neither. A build carrying more than twelve images still gets a card
 * — the bodies fall through to their non-media branch when the row they wanted
 * falls outside this window, and every branch ends somewhere that renders.
 */
const MEDIA_PER_BUILD = 12;

/** The only two kinds a card can put on screen. */
const GALLERY_MEDIA_KINDS = ["image", "video"] as const;

/**
 * The header columns a card reads. Explicit, because `*` on this table would
 * put monetisation and cost columns on the wire for every card that never
 * shows them.
 *
 * THE FIVE REBUILD COLUMNS ARE HERE BECAUSE THE CARD RENDERS THEM (NS-P40).
 * source_title_at_fork and source_handle_at_fork compose the credit line, which
 * the page hands down as a prop — they are on the wire so that the line can be
 * composed WITHOUT a second query per card, which is the whole reason
 * rebuildCredit.ts reads the frozen snapshot rather than the live parent.
 * parent_build_id and rebuild_note come with them because a card that credits a
 * source should be able to say whether that source is still there and what the
 * rebuilder said about it, and rebuild_count is the second earned number, shown
 * beside the reproduction count.
 */
export const GALLERY_BUILD_COLUMNS =
  "id, creator_id, slug, title, outcome, shape, status, made_for, made_with, live_url, repo_url, hero_node_id, cover_media_id, published_at, parent_build_id, rebuild_count, rebuild_note, source_title_at_fork, source_handle_at_fork, post_doc";

const GALLERY_NODE_COLUMNS = "id, type, title, payload, position, is_gap";

/**
 * poster_path is on this list because a card renders a VIDEO from its poster
 * (NS-P31): a still it can transform to the card's width, rather than a video
 * element pulling frames for a card nobody has clicked.
 *
 * width and height are what BG-P09's card RESERVES ITS MEDIA SLOTS FROM. They
 * are not decoration: an `aspect-ratio` computed from the stored pixels holds
 * the space before the picture arrives, which is the difference between a
 * gallery that settles as it loads and one that does not move at all.
 *
 * duration is the video chip's only source — a recording whose probe never got
 * one simply has no chip, which is better than a card printing "0:00".
 *
 * post_position and post_text arrived with BG-P09, and cover.ts's note on
 * CoverMedia is the prompt for them: the thread resolver needs BOTH columns on
 * every row it is handed, and until this list carried them a card could not ask
 * what the creator's post was without a query of its own. They cost two narrow
 * columns on a request the card already makes.
 */
const GALLERY_MEDIA_COLUMNS =
  "id, node_id, bucket, path, kind, width, height, poster_path, duration, post_position, post_text";

/**
 * The select string, embeds and all.
 *
 * The !hint on build_nodes is required rather than decorative: builds carries
 * hero_node_id, so there are TWO foreign keys between builds and build_nodes
 * and PostgREST refuses an ambiguous embed. The hint names the one that means
 * "the nodes of this build".
 */
export function gallerySelect(): string {
  return `${GALLERY_BUILD_COLUMNS}, build_nodes!build_nodes_build_id_fkey(${GALLERY_NODE_COLUMNS}), build_media!build_media_build_id_fkey(${GALLERY_MEDIA_COLUMNS})`;
}

/** The builder methods withCardEmbeds calls; every PostgREST filter builder has them. */
interface CardEmbedQuery {
  in(column: string, values: readonly unknown[]): CardEmbedQuery;
  eq(column: string, value: unknown): CardEmbedQuery;
  order(
    column: string,
    options: { referencedTable: string; ascending: boolean; nullsFirst: boolean },
  ): CardEmbedQuery;
  limit(count: number, options: { referencedTable: string }): CardEmbedQuery;
}

/**
 * RC-P14c — the card's embedded filters and caps, for a list of cards that is
 * not the gallery's.
 *
 * A card is the gallery's card only when it carries what the gallery's query
 * gives it: the nodes its body reads, the pictures it shows, the open ask on
 * its pill. Where next reads its rows with gallerySelect() and this, so a
 * build looks the same at the foot of a build page as it does in the gallery
 * ⟦law-of-similarity⟧. The filters and caps are listGallery's own, key for
 * key; listGallery keeps its inline copy because its ORDER BY is locked
 * (CONTRACT §4), and whereNext.test.ts holds the two equal.
 */
export function withCardEmbeds<Q>(query: Q, at = ""): Q {
  // `at` is where the card's build sits in the select, for a query that embeds it ("build." under a save): SV-03 P5.
  return (query as unknown as CardEmbedQuery)
    .in(`${at}build_nodes.type`, [...GALLERY_NODE_TYPES])
    .in(`${at}build_media.kind`, [...GALLERY_MEDIA_KINDS])
    .order("position", { referencedTable: `${at}build_nodes`, ascending: true, nullsFirst: false })
    .limit(NODES_PER_BUILD, { referencedTable: `${at}build_nodes` })
    .limit(MEDIA_PER_BUILD, { referencedTable: `${at}build_media` }) as unknown as Q;
}

/**
 * The feed's embeds: withCardEmbeds, with the pictures in their thread order.
 *
 * The feed draws post 1 of every build, so the twelve pictures it embeds must
 * be the thread's first twelve, not whichever twelve the database returns.
 * post_position ascending puts the placed pictures first in thread order and
 * the unplaced ones (null) after them. Only the feed asks: withCardEmbeds
 * stays what listGallery's inline copy is held equal to (whereNext.test.ts).
 */
function withFeedEmbeds<Q>(query: Q): Q {
  return (withCardEmbeds(query) as unknown as CardEmbedQuery).order("post_position", {
    referencedTable: "build_media",
    ascending: true,
    nullsFirst: false,
  }) as unknown as Q;
}

/** A card's node: the embedded columns, nothing more. */
export type GalleryNode = Pick<
  BuildNode,
  "id" | "type" | "title" | "payload" | "position" | "is_gap"
>;

/**
 * A card's media row. Satisfies MediaRef, so mediaUrl takes it as it stands —
 * and, since BG-P09, PostEntryMedia, so postEntriesOf takes it too.
 */
export type GalleryMedia = Pick<
  BuildMedia,
  | "id"
  | "node_id"
  | "bucket"
  | "path"
  | "kind"
  | "width"
  | "height"
  | "poster_path"
  | "duration"
  | "post_position"
  | "post_text"
>;

/** One card: a build header, the nodes its body reads, and their media. */
export interface GalleryBuild
  extends Pick<
    Build,
    | "id"
    | "creator_id"
    | "slug"
    | "title"
    | "outcome"
    | "shape"
    | "status"
    | "made_for"
    | "made_with"
    | "live_url"
    | "repo_url"
    | "hero_node_id"
    | "cover_media_id"
    | "published_at"
    | "parent_build_id"
    | "rebuild_count"
    | "rebuild_note"
    | "source_title_at_fork"
    | "source_handle_at_fork"
  > {
  /**
   * The thread (PT-01). Newer than the generated types, so typed here. Absent
   * on a card assembled from a feed row that did not carry it.
   */
  post_doc?: ThreadDoc | null;
  /**
   * SV-03 P4: the classification, when the read carried the column (the feed and the gallery list do), so a card needs no
   * read of its own after the list. Absent when the read did not ask; empty entries are left out, as getBuildClassifications does.
   */
  classifiedAs?: Classification;
  nodes: GalleryNode[];
  media: GalleryMedia[];
}

/**
 * The three ways a reader arrives at the gallery (RC-P10; CONTRACT §14), in the
 * order the lens row shows them ⟦hicks-law › Budgets: lens row⟧.
 *
 *   all        nothing narrowed: the gallery as it has always been
 *   rebuilt    rebuilt at least once: "can I build on it?"
 *   unsolved   has an open ask (a still-open topic about it): "where can I help?"
 *
 * A LENS FILTERS; IT NEVER REORDERS. Every lens reads the same ORDER BY below,
 * so a build keeps its place relative to its neighbours whichever lens is on.
 */
export type GalleryLens = "all" | "rebuilt" | "unsolved";

export const GALLERY_LENSES: readonly GalleryLens[] = ["all", "rebuilt", "unsolved"];

export interface GalleryFilters {
  /** Roles from made_for. Several are an OR: any one of them matches. */
  madeFor?: string[];
  /** Tools from made_with. Several are an OR. */
  madeWith?: string[];
  /**
   * Shapes (UI-P28). Several are an OR, and the whole is an AND with the other
   * filters. Values that are not one of GALLERY_SHAPES are dropped. Additive:
   * omitted or empty is the gallery exactly as it was.
   */
  shapes?: string[];
  /** Only builds with an open ask (the Still open lens's filter, beside another lens). */
  stillOpen?: boolean;
  /**
   * The lens (RC-P10). An AND with the facets and the query. Omitted, or a
   * value that is not one of GALLERY_LENSES, is "all".
   */
  lens?: GalleryLens;
  /**
   * What the reader searched for (RC-P10): SEARCH IS THE GALLERY WITH A QUERY.
   * Tidied by normaliseQuery here, so a query under two characters is no
   * query. It never appears in an error (CONTRACT §9).
   */
  query?: string;
}

/* ── SV-22 P3: a build in review stays out of Builds ───────────────────────────────────────────────────────────────────── */

/** `builds.in_review` is added by SV-22's migration. Until it is applied the filter names a column that is not there, so a read
    that fails with the missing-column code is run again without it, and the column is not asked for again. */
let reviewColumnMissing = false;
export const resetReviewColumn = (): void => {
  reviewColumnMissing = false;
};

interface ReviewQuery {
  eq(column: string, value: boolean): ReviewQuery;
}

/** A published build whose maker has put it in review is held out of Builds (listGallery, its counts, the table) until the review ends.
    CS-13: so is a rebuild that changed only its title or description (`rebuild_light`, CS-09b), as it is from the feed. Both columns
    come from migrations, so a read that finds either missing is run again without both, through the same fallback. */
export function leaveOutReviews<Q>(query: Q, reviews: boolean): Q {
  if (!reviews) return query;
  const held = (query as unknown as ReviewQuery).eq("in_review", false) as ReviewQuery;
  return held.eq("rebuild_light", false) as Q;
}

/** Runs `read` with the review filter, and again without it once if the column turns out to be missing. */
export async function withReviewFilter<T>(read: (reviews: boolean) => Promise<T>): Promise<T> {
  if (reviewColumnMissing) return read(false);
  try {
    return await read(true);
  } catch (error) {
    if (!isMissingColumn(error)) throw error;
    reviewColumnMissing = true;
    return read(false);
  }
}

export interface ListGalleryOptions extends GalleryFilters {
  limit?: number;
  offset?: number;
}

export interface GalleryPage {
  builds: GalleryBuild[];
  /** Total matching the filters, for pagination. Null if the count came back
   *  empty, which PostgREST does under some proxies rather than erroring. */
  total: number | null;
}

/** The one builder method applyLensFilters calls; every PostgREST filter builder has it. */
interface LensQuery {
  gte(column: string, value: string | number): LensQuery;
  eq(column: string, value: boolean): LensQuery;
}

/** Only builds with an open ask: `has_open_ask` is a computed column the generated types do not list. */
function withAskFilter<Q>(query: Q): Q {
  return (query as unknown as LensQuery).eq(ASK_FILTER, true) as unknown as Q;
}

/**
 * What a lens adds to a gallery query, on top of the membership clauses.
 *
 * Shared by listGallery and the counts (countGalleryLenses, getGalleryStats),
 * so a lens' number and its page cannot drift apart. Unsolved is the builds
 * with an open ask: `has_open_ask`, a computed column of `builds` (a still-open
 * topic that attaches the build or is about it).
 */
function applyLensFilters<Q>(query: Q, lens: GalleryLens): Q {
  const builder = query as unknown as LensQuery;
  if (lens === "rebuilt") {
    return builder.gte("rebuild_count", 1) as unknown as Q;
  }
  if (lens === "unsolved") {
    return withAskFilter(query);
  }
  return query;
}

/**
 * One page of the gallery, in one request.
 *
 * THE ORDER: newest published first (CS-14: no proof counts rank a build).
 */
export function listGallery(options: ListGalleryOptions = {}): Promise<GalleryPage> {
  return withReviewFilter((reviews) => listGalleryRows(options, reviews));
}

async function listGalleryRows(options: ListGalleryOptions, reviews: boolean): Promise<GalleryPage> {
  const limit = Math.max(1, Math.min(options.limit ?? GALLERY_PAGE_SIZE, 60));
  const offset = Math.max(0, options.offset ?? 0);

  const lens: GalleryLens = GALLERY_LENSES.includes(options.lens as GalleryLens)
    ? (options.lens as GalleryLens)
    : "all";
  // Still open is a lens (applyLensFilters), and `stillOpen` asks for the same filter beside another lens.
  const stillOpen = options.stillOpen === true && lens !== "unsolved";
  const search = normaliseQuery(options.query);

  let query = supabase
    .from("builds")
    .select(`${gallerySelect()}, classification`, { count: "exact" })
    // Never drafts. The RLS policy would hand a creator their own back.
    .in("status", ["published", "gallery"]);

  // SEARCH FINDS EVERY PUBLISHED BUILD (RC-P10): with a query only the status clause above holds, and the predicate is left off.
  if (search === null) query = query.or(galleryPredicate());

  query = query
    // Filters on an embedded column, without !inner, narrow the EMBEDDED rows
    // and leave the parent alone — a build with no prompt node still gets a
    // card, with an empty nodes array.
    .in("build_nodes.type", [...GALLERY_NODE_TYPES])
    .in("build_media.kind", [...GALLERY_MEDIA_KINDS])
    ;
  if (stillOpen) query = withAskFilter(query);

  const madeFor = cleanList(options.madeFor);
  if (madeFor.length > 0) query = query.overlaps("made_for", madeFor);

  const madeWith = cleanList(options.madeWith);
  if (madeWith.length > 0) query = query.overlaps("made_with", madeWith);

  const shapes = cleanShapes(options.shapes);
  if (shapes.length > 0) query = query.in("shape", shapes);

  // The query narrows to the ids search_build_ids matched. When it matched
  // nothing the answer is already known, so the builds request is never made.
  if (search !== null) {
    const ids = await searchBuildIds(search);
    if (ids.length === 0) return { builds: [], total: 0 };
    query = query.in("id", ids);
  }

  query = leaveOutReviews(applyLensFilters(query, lens), reviews);

  const { data, error, count } = await query
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("position", {
      referencedTable: "build_nodes",
      ascending: true,
      nullsFirst: false,
    })
    .limit(NODES_PER_BUILD, { referencedTable: "build_nodes" })
    .limit(MEDIA_PER_BUILD, { referencedTable: "build_media" })
    .range(offset, offset + limit - 1);

  if (error) throw buildLayerError("listGallery", error);

  const builds = ((data ?? []) as unknown as GalleryRow[]).map(toGalleryBuild);
  return { builds, total: count ?? null };
}

/** A published build, or one an admin promoted. */
function galleryPredicate(): string {
  return "status.eq.gallery,status.eq.published";
}

/** The row as PostgREST returns it: embeds keyed by table name. */
export interface GalleryRow
  extends Omit<GalleryBuild, "nodes" | "media"> {
  build_nodes: GalleryNode[] | null;
  build_media: GalleryMedia[] | null;
}

export function toGalleryBuild(row: GalleryRow): GalleryBuild {
  const { build_nodes, build_media, ...header } = row;
  const asked = "classification" in header;
  const read = asked ? readClassification((header as { classification?: unknown }).classification) : null;
  delete (header as { classification?: unknown }).classification;
  return {
    ...header,
    ...(read && hasClassification(read) ? { classifiedAs: read } : null),
    nodes: build_nodes ?? [],
    media: build_media ?? [],
  };
}

// =============================================================================
// The facets
// =============================================================================

/** One filter option: the stored value, how many builds carry it, its name. */
export interface GalleryFacet {
  /** The value as stored in made_for / made_with. What the query filters on. */
  value: string;
  count: number;
  /** The registry's name for a tool, when one matched. Null otherwise. */
  label: string | null;
  logo_url: string | null;
}

export interface GalleryFacets {
  roles: GalleryFacet[];
  tools: GalleryFacet[];
  /** CA-13 P12: how many gallery builds use each pattern. Empty until the CA-13 patterns migration is live: the RPC then carries no `patterns`. */
  patterns: { value: Pattern; count: number }[];
  /** CA-13 P12: the RPC answered with `patterns`, so the column exists and may be asked for. */
  patternsLive: boolean;
}

export const NO_FACETS: GalleryFacets = { roles: [], tools: [], patterns: [], patternsLive: false };

/**
 * The values worth offering as filters, counted over the same set of builds
 * the gallery shows.
 *
 * One request, because the alternative — reading every gallery build's arrays
 * back to count them in the browser — is the fifteen-query pattern wearing a
 * different hat, and it would offer a filter for a role that only appears on
 * page four.
 *
 * The thresholds travel WITH the call rather than living in the function, for
 * the same reason the main query spells them out: SHAPE_RULES is the source,
 * and a copy of these numbers in SQL is a copy that goes stale.
 */
export async function getGalleryFacets(): Promise<GalleryFacets> {
  const { data, error } = await supabase.rpc("gallery_facets", {
    thresholds: GALLERY_THRESHOLD as unknown as Record<string, number>,
  });

  if (error) throw buildLayerError("getGalleryFacets", error);

  const payload = (data ?? {}) as Partial<GalleryFacets> & { patterns?: unknown };
  const patterns = Array.isArray(payload.patterns)
    ? (payload.patterns as { value?: unknown; count?: unknown }[]).flatMap((entry) => (isPattern(entry.value) && typeof entry.count === "number" && entry.count > 0 ? [{ value: entry.value, count: entry.count }] : []))
    : [];
  return {
    roles: Array.isArray(payload.roles) ? payload.roles : [],
    tools: Array.isArray(payload.tools) ? payload.tools : [],
    patterns,
    patternsLive: Array.isArray(payload.patterns),
  };
}

/** CA-16 P6: how many gallery builds carry each classification facet value. */
export interface ClassificationFacets {
  /** `classification_facets` answered, so the columns exist and may be asked for. */
  live: boolean;
  /** `field:ai-ml` to a count. */
  counts: Record<string, number>;
}

export const NO_CLASSIFICATION_FACETS: ClassificationFacets = { live: false, counts: {} };

/**
 * The classification facet counts, over the same builds `gallery_facets` counts. NEVER AN ERROR: until the CA-16 migration is
 * applied the function does not exist and the answer is a failure, which reads as "not live" and leaves the Gallery as it was.
 */
export async function getClassificationFacets(): Promise<ClassificationFacets> {
  const { data, error } = await (
    supabase.rpc as unknown as (fn: string, params: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>
  )("classification_facets", { thresholds: GALLERY_THRESHOLD });
  if (error || !Array.isArray(data)) return NO_CLASSIFICATION_FACETS;
  const counts: Record<string, number> = {};
  for (const entry of data as { value?: unknown; count?: unknown }[]) {
    if (typeof entry.value === "string" && typeof entry.count === "number" && entry.count > 0) counts[entry.value] = entry.count;
  }
  return { live: true, counts };
}

/**
 * How many gallery builds have an open ask (a still-open topic about them or attaching them).
 *
 * ONE HEAD REQUEST, no rows, EXACT (a chip reading 4 above a grid of 7 is a bug report). Returns 0 rather than throwing when the
 * count cannot be read: the chip is an offer, and a gallery that failed to load because a badge could not be numbered would be the
 * wrong trade.
 */
export async function countStillOpenBuilds(): Promise<number> {
  try {
    return await withReviewFilter(async (reviews) => {
      const { count, error } = await leaveOutReviews(
        withAskFilter(
          supabase
            .from("builds")
            .select("id", { count: "exact", head: true })
            .in("status", ["published", "gallery"])
            .or(galleryPredicate()),
        ),
        reviews,
      );
      if (error) throw buildLayerError("countStillOpenBuilds", error);
      return count ?? 0;
    });
  } catch (error) {
    // eslint-disable-next-line no-console -- a deliberate, structured log that its tests assert (SV-26)
    console.warn("[countStillOpenBuilds] count unavailable", error);
    return 0;
  }
}

// =============================================================================
// The lens counts
// =============================================================================

/**
 * An estimated head count of the gallery's builds under one lens: the same
 * membership clauses and the same lens filters listGallery applies, and no rows.
 *
 * ESTIMATED, because PostgREST answers an estimated count with the exact one
 * until the table is large enough for the planner's figure to be close, so a
 * small gallery is counted exactly and a large one cheaply. Unsolved joins
 * the open-ask filter as countStillOpenBuilds does.
 */
function countGalleryBuilds(operation: string, lens: GalleryLens, shape?: BuildShape): Promise<number> {
  return withReviewFilter((reviews) => countGalleryBuildRows(operation, lens, shape, reviews));
}

async function countGalleryBuildRows(operation: string, lens: GalleryLens, shape: BuildShape | undefined, reviews: boolean): Promise<number> {
  let query = supabase
    .from("builds")
    .select("id", { count: "estimated", head: true })
    .in("status", ["published", "gallery"])
    .or(galleryPredicate());
  query = leaveOutReviews(applyLensFilters(query, lens), reviews);
  if (shape) query = query.eq("shape", shape);
  const { count, error } = await query;
  if (error) throw buildLayerError(operation, error);
  return count ?? 0;
}

/** BF-08: the Table's filters, without the lens, the sort and the page: what the lens counts follow. */
export type LensCountFilters = Omit<BuildsTableOptions, "lens" | "sort" | "offset" | "limit">;

/** BF-08: any of the Table's filters (or the search) holds a value. */
export function hasFilters(options: LensCountFilters | undefined): boolean {
  if (!options) return false;
  const ranges = Object.values(options.ranges ?? {}).some((range) => range && (range.min !== undefined || range.max !== undefined));
  return (
    (options.facets?.length ?? 0) > 0 ||
    Boolean(options.tool) ||
    (options.shapes?.length ?? 0) > 0 ||
    Boolean(options.pattern) ||
    options.stillOpen === true ||
    Boolean(options.query?.trim()) ||
    ranges ||
    Boolean(options.worksOn) ||
    Boolean(options.dataset) ||
    (options.within?.length ?? 0) > 0
  );
}

/**
 * How many gallery builds each lens holds, for the numbers on the lens row.
 * One head request per lens, sent together.
 *
 * BF-08 (C1): with a filter on, each lens is counted with the Table's filters (`countBuildsTable`, exact), so a lens' number is
 * the number of rows the list reports under it. With none, the four estimated counts, as before.
 */
export async function countGalleryLenses(filters?: LensCountFilters): Promise<Record<GalleryLens, number>> {
  if (hasFilters(filters)) {
    const counts = await Promise.all(GALLERY_LENSES.map((lens) => countBuildsTable({ ...filters, lens })));
    return Object.fromEntries(GALLERY_LENSES.map((lens, index) => [lens, counts[index]])) as Record<GalleryLens, number>;
  }
  const counts = await Promise.all(
    GALLERY_LENSES.map((lens) => countGalleryBuilds("countGalleryLenses", lens)),
  );

  const out = {} as Record<GalleryLens, number>;
  GALLERY_LENSES.forEach((lens, index) => {
    out[lens] = counts[index];
  });
  return out;
}

// =============================================================================
// The shape facet
// =============================================================================

/** The nine shapes, as the gallery's threshold table names them. */
export const GALLERY_SHAPES = Object.keys(GALLERY_THRESHOLD) as readonly BuildShape[];

/** One shape and how many gallery builds have it. */
export interface GalleryShapeFacet {
  value: BuildShape;
  count: number;
}

/** The number on the Gallery's stats row. */
export interface GalleryStats {
  /** Builds in the gallery: the All lens' count. */
  inGallery: number;
}

/** The stats row: how many builds the gallery holds. */
export async function getGalleryStats(): Promise<GalleryStats> {
  return { inGallery: await countGalleryBuilds("getGalleryStats", "all") };
}

// =============================================================================
// Shared
// =============================================================================

function cleanList(values: string[] | undefined): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  for (const value of values) {
    const trimmed = (value ?? "").trim();
    if (trimmed) seen.add(trimmed);
  }
  return [...seen];
}

/** Only shapes the gallery knows, trimmed, first occurrence kept. */
function cleanShapes(values: string[] | undefined): BuildShape[] {
  const known = new Set<string>(GALLERY_SHAPES);
  return cleanList(values).filter((value): value is BuildShape => known.has(value));
}

// =============================================================================
// The feed's reads (UI-P44b)
// =============================================================================
//
// The Gallery feed was retired by SV-11. What stays is what Home's posts and the Builds table read: the search, the
// filters and the order the feed wrote, and the posts by id.

/** Handles matched by a handle-shaped query. */
const FEED_HANDLE_LIMIT = 20;
const FEED_ID_CHUNK = 100;

export type GalleryFeedSort = "newest" | "rebuilt" | "steps" | "sessions";

/** The builder methods the feed calls on a builds query. */
interface FeedQuery extends PromiseLike<{ data: unknown; error: unknown; count?: number | null }> {
  in(column: string, values: readonly unknown[]): FeedQuery;
  or(filters: string): FeedQuery;
  eq(column: string, value: unknown): FeedQuery;
  ilike(column: string, pattern: string): FeedQuery;
  gte(column: string, value: string | number): FeedQuery;
  contains(column: string, values: readonly unknown[]): FeedQuery;
  overlaps(column: string, values: readonly unknown[]): FeedQuery;
  order(column: string, options: { ascending: boolean; nullsFirst?: boolean }): FeedQuery;
  limit(count: number): FeedQuery;
  range(from: number, to: number): FeedQuery;
}

interface FeedFrom {
  select(columns: string, options?: { count: "exact" }): FeedQuery;
}

function feedTable(table: string): FeedFrom {
  return (supabase as unknown as { from: (name: string) => FeedFrom }).from(table);
}

/**
 * CA-16 P6: the facet keys a query's terms name, by label or synonym ("NLP", "RAG", "Stata"): the whole query first, then
 * each word. At most eight, so the address of the request stays short.
 */
export function classificationKeysFor(query: string): string[] {
  const terms = [query, ...query.split(/\s+/)].map((term) => term.trim()).filter((term) => term.length >= 2);
  const keys: string[] = [];
  for (const term of new Set(terms)) {
    for (const hit of findAcross(term)) {
      const key = `${hit.facet}:${hit.value.id}`;
      if (!keys.includes(key)) keys.push(key);
    }
  }
  return keys.slice(0, 8);
}

/** A handle-shaped query: one word of handle characters, optionally with its @. */
const HANDLE_SHAPE = /^@?[a-z0-9_.-]{2,30}$/i;

/**
 * THE INTERIM SEARCH, until search_build_ids exists on live (audit fix 1).
 *
 * listGallery's query goes through the search_build_ids RPC, which returns 404
 * on live, so the feed does not use it. This asks the table directly: title and
 * outcome by ilike; a build whose models_used holds the named version when the
 * query is one; and the builds of a creator whose handle matches when the
 * query looks like a handle (one profiles lookup, at most FEED_HANDLE_LIMIT);
 * and custom names, where their migration is applied.
 * Returns the PostgREST `or` clause, or null when there is no query. Delete
 * this when the RPC is on live and the feed can take its ids as listGallery does.
 */
async function feedSearchClause(raw: string | undefined, classified = false): Promise<SearchClause | null> {
  const q = normaliseQuery(raw);
  if (q === null) return null;

  // Characters that would end or split an `or` clause or act as a wildcard.
  const text = q.replace(/[,()"\\%*]/g, " ").replace(/\s+/g, " ").trim();
  if (text.length < 2) return null;

  const clauses = [`title.ilike.%${text}%`, `outcome.ilike.%${text}%`];

  const version = normaliseModel(q);
  if (version) clauses.push(`models_used.cs.{"${version.name}"}`);

  // CA-16 P6: each term, mapped through the lists, also finds the builds classified that way, whatever their words.
  const keys = classified ? classificationKeysFor(q) : [];
  if (keys.length > 0) clauses.push(`facets.ov.{${keys.map((key) => `"${key}"`).join(",")}}`);

  if (HANDLE_SHAPE.test(q)) {
    const handle = q.replace(/^@/, "");
    const { data, error } = await feedTable("profiles")
      .select("id")
      .ilike("username", `%${handle}%`)
      .limit(FEED_HANDLE_LIMIT);
    if (error) throw buildLayerError("listGalleryFeed", error);
    const ids = ((data ?? []) as { id: string }[]).map((row) => row.id);
    if (ids.length > 0) clauses.push(`creator_id.in.(${ids.join(",")})`);
  }

  const plain = clauses.join(",");
  const named = customNameClause(text);
  return { plain, named: named ? `${plain},${named}` : plain };
}

/** The search as one `or` clause, without and with the custom names (RT-11), which need their migration. */
interface SearchClause {
  plain: string;
  named: string;
}

/**
 * RT-11: the names of harnesses, tools, servers and models the registry doesn't list, in posted builds. `custom_names` is a
 * computed column holding each name as compared, between bars; this makes the same key as the database's `custom_name_key`.
 * One character is matched as a whole name.
 */
function customNameClause(text: string): string | null {
  const key = normalisedName(text).replace(/[|]/g, "");
  if (!key) return null;
  return `custom_names.ilike.%${key.length === 1 ? `|${key}|` : key}%`;
}

/** Until the custom names' migration is applied the column isn't there: the read is made again without it, and it isn't asked for again. */
let customNamesMissing = false;

async function withCustomNames<T extends { error: unknown }>(search: SearchClause | null, ask: (search: string | null) => PromiseLike<T>): Promise<T> {
  if (!search || customNamesMissing) return ask(search?.plain ?? null);
  const answer = await ask(search.named);
  if (!isMissingColumn(answer.error) || !String((answer.error as { message?: unknown }).message).includes("custom_names")) return answer;
  customNamesMissing = true;
  return ask(search.plain);
}

/** CA-16 P6: the keys grouped by facet, unknown keys dropped: `{ field: [...], skill: [...] }` as a map. */
export function facetGroups(keys: readonly string[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const key of keys) {
    const at = key.indexOf(":");
    if (!isFacetKey(key)) continue;
    const facet = key.slice(0, at);
    const list = out.get(facet) ?? [];
    if (!list.includes(key)) list.push(key);
    out.set(facet, list);
  }
  return out;
}

/** TF-14 — what made_with may hold for a tool: its name and its other spellings. Empty for an id the registry does not name. */
export function madeWithSpellings(toolId: string | undefined): string[] {
  const tool = toolId ? TOOLS.find((entry) => entry.id === toolId) : undefined;
  return tool ? spellingsOf(tool) : [];
}

/** The sort's own database order, with id last so a page never repeats a row. BF-12: `ascending` turns the sort's own first
    order only, empty values staying last; the tie-breakers after it are unchanged. Steps and Sessions read the stored counts,
    so without them (`withCounts` false) only the tie-breakers are left. */
function feedOrder(query: FeedQuery, sort: GalleryFeedSort, ascending = false, withCounts = true): FeedQuery {
  const desc = { ascending: false, nullsFirst: false };
  const first = { ascending, nullsFirst: false };
  let q = query;
  if (sort === "rebuilt") {
    q = q.order("rebuild_count", first);
  } else if (sort === "steps" && withCounts) {
    q = q.order("step_count", first);
  } else if (sort === "sessions" && withCounts) {
    q = q.order("session_count", first);
  } else if (sort === "newest" && ascending) {
    q = q.order("published_at", first);
  }
  return q.order("published_at", desc).order("id", { ascending: true });
}

type EngagementColumns = { like_count?: number | null; comment_count?: number | null };

/** The counts a read carried, or undefined when it carried none. */
function engagementOf(row: EngagementColumns): GalleryPostBuild["engagement"] {
  if (row.like_count === undefined && row.comment_count === undefined) return undefined;
  return { likes: Math.max(0, row.like_count ?? 0), comments: Math.max(0, row.comment_count ?? 0) };
}

/** SV-10: a build post as Home's feed draws it: the card with its post, and what the feed row does not carry. */
export interface GalleryPostBuild extends GalleryBuild {
  models_used: string[];
  /** How many posts follow the first, from the thread the same request returns: the count Show more reads. */
  more_count: number;
  /** builds.like_count and comment_count, so the post's action row has its numbers without a request of its own. */
  engagement?: { likes: number; comments: number };
}

/**
 * SV-10: the builds Home's feed shows as posts, by id: each with its `post_doc`, its first pictures in thread order, its
 * classification and its counts. ONE REQUEST per call, in the order of the ids given; a build the reader cannot read, or
 * that has gone, is left out. Home asks for the posts near the screen in batches, so `post_doc` is read only where it
 * is about to be seen.
 */
export async function getGalleryBuildsByIds(ids: readonly string[]): Promise<GalleryPostBuild[]> {
  const wanted = [...new Set(ids)].slice(0, FEED_ID_CHUNK);
  if (wanted.length === 0) return [];

  const { data, error } = await withFeedEmbeds(
    feedTable("builds").select(`${gallerySelect()}, classification, models_used, like_count, comment_count`).in("id", wanted),
  ).limit(wanted.length);
  if (error) throw buildLayerError("getGalleryBuildsByIds", error);

  const byId = new Map(
    ((data ?? []) as unknown as (GalleryRow & { models_used: string[] | null } & EngagementColumns)[]).map((row) => [row.id, row]),
  );
  return wanted.flatMap((id) => {
    const row = byId.get(id);
    return row ? [{ ...toGalleryBuild(row), models_used: row.models_used ?? [], more_count: moreCountOf(row.post_doc), engagement: engagementOf(row) }] : [];
  });
}

// =============================================================================
// The Builds table (SV-11)
// =============================================================================

/** SV-11: the Table's first page; more come a page at a time. */
export const BUILDS_TABLE_PAGE_SIZE = 50;

/**
 * SV-11: what a Table row reads, and nothing else: no nodes, no pictures, no `post_doc`. The maker comes embedded (one
 * request), the classification gives What was built, Field and Cost to run, and the open asks give the Open column.
 */
const BUILDS_TABLE_COLUMNS =
  "id, slug, title, shape, made_with, published_at, rebuild_count, classification, " +
  // BF-10: Likes and Patterns, columns older than the UX-08 migration this read already needs.
  "like_count, patterns, models_used, " +
  "maker:profiles!builds_creator_id_fkey(username, display_name)";

/**
 * SV-23 P1: the stored counts the Steps and Sessions columns and range filters read. They are in the list's own select, so they cost no
 * request. Until the SV-23 migration is applied the columns are missing: the read says so once (`isMissingColumn`), is made again
 * without them, and `countsLive` on the page is false, so the page draws no Steps or Sessions and offers no range.
 */
const BUILDS_COUNT_COLUMNS = "step_count, session_count";
let countColumnsMissing = false;

/**
 * UX-08 P4: a build has an open ask when it has an open request OR a still-open topic that attaches it or is about it. The two
 * counts are computed columns of `builds` (the UX-08 migration): `has_open_ask` filters, `still_open_topic_count` is read with the
 * row, so both ride in the list's one request and the counts' one request each. They need the UX-08 migration
 * (20261107180000), which this code now requires.
 */
const ASK_COLUMNS = "still_open_topics:still_open_topic_count";
const ASK_FILTER = "has_open_ask";

/** For tests: forget that the count columns were missing. */
export const resetBuildsCountColumns = (): void => {
  countColumnsMissing = false;
  customNamesMissing = false;
};

/** One row of the Builds table. */
export interface BuildsTableBuild {
  id: string;
  slug: string;
  title: string;
  shape: string;
  madeWith: string[];
  publishedAt: string | null;
  rebuildCount: number;
  /** Absent when the build is not classified. */
  classifiedAs?: Classification;
  /** profiles.username and display_name; null when the profile was not found. */
  maker: { handle: string | null; name: string | null } | null;
  /** The still-open topics on the build (a topic that attaches it or is about it). */
  open: { count: number };
  /** SV-23 P1: the stored counts; null until the composer has saved the build since they existed. */
  stepCount?: number | null;
  sessionCount?: number | null;
  /** BF-10: the Likes, Patterns and Model columns. `modelsUsed` is `builds.models_used`, the models its steps' sessions used, as
      stored. Optional, since other pages (Profile) make rows of this shape without them. */
  likeCount?: number;
  patterns?: string[];
  modelsUsed?: string[];
}

export interface BuildsTableOptions {
  lens?: GalleryLens;
  /**
   * Classification facet keys (`field:ai-ml`): an OR within a facet and an AND across facets. Tools and stack keys also
   * match a build whose `made_with` names the same tool, so a build made before it was classified is still found.
   */
  facets?: readonly string[];
  /** CL-08: Tools' "All selected": the build has every Tools and stack key, not one of them. */
  toolsAll?: boolean;
  /** A tool id from the registry: `made_with` holds one of its spellings. */
  tool?: string;
  shapes?: readonly string[];
  pattern?: Pattern;
  /** Only builds with a still-open topic (UX-08 P4). The Still open lens is the same filter. */
  stillOpen?: boolean;
  query?: string;
  /** SV-23 P1: number filters on the stored counts. A build with no count is left out of a range on it. */
  ranges?: Partial<Record<RangeKey, NumberRange>>;
  /** CS-13: Model: a registry model id; builds whose steps used it (`builds.models_used`). */
  worksOn?: string;
  /** CN-07: a dataset's id: the builds holding that dataset, or a copy of it (`source_ref.node_id`). */
  dataset?: string;
  /** CN-07: a build left out: the one a count is shown on. */
  notBuild?: string;
  /** CN-08: a topic's facts: only its builds, whatever else is filtered. */
  within?: readonly string[];
  sort?: GalleryFeedSort;
  /** BF-12: the sort's own first order, smallest first. */
  ascending?: boolean;
  offset?: number;
  limit?: number;
}

export interface BuildsTablePage {
  /** SV-23 P1: the stored count columns exist (the migration is applied). */
  countsLive: boolean;
  builds: BuildsTableBuild[];
  /** Every build matching the filters (exact: the page shows it in full); null when the count did not come back. */
  total: number | null;
}

/** The builder methods the Table's read calls; every PostgREST filter builder has them. */
interface TableQuery extends PromiseLike<{ data: unknown; error: unknown; count?: number | null }> {
  in(column: string, values: readonly unknown[]): TableQuery;
  or(filters: string, options?: { referencedTable: string }): TableQuery;
  eq(column: string, value: unknown): TableQuery;
  neq(column: string, value: unknown): TableQuery;
  gte(column: string, value: string | number): TableQuery;
  lt(column: string, value: string | number): TableQuery;
  lte(column: string, value: string | number): TableQuery;
  contains(column: string, values: readonly unknown[]): TableQuery;
  overlaps(column: string, values: readonly unknown[]): TableQuery;
  order(column: string, options: { ascending: boolean; nullsFirst?: boolean }): TableQuery;
  limit(count: number, options?: { referencedTable: string }): TableQuery;
  range(from: number, to: number): TableQuery;
}

/** A `made_with` value spelt for an `or` clause: quoted, with the characters that would end the clause removed. */
const quoted = (value: string): string => `"${value.replace(/[,()"\\{}]/g, " ").trim()}"`;

/** SV-11: the Tools and stack keys as one clause: the build carries one of the keys, or `made_with` names one of the tools. */
export function stackClause(keys: readonly string[]): string {
  const spellings = new Set<string>();
  for (const key of keys) {
    const id = key.slice(key.indexOf(":") + 1);
    const tool = toolFor(valueOf("stack", id)?.label ?? null);
    if (tool) for (const spelling of spellingsOf(tool)) spellings.add(spelling);
  }
  const clauses = [`facets.ov.{${keys.map(quoted).join(",")}}`];
  if (spellings.size > 0) clauses.push(`made_with.ov.{${[...spellings].map(quoted).join(",")}}`);
  return clauses.join(",");
}

/** CL-08: "All selected": `facets` holds every key, or `made_with` names every one of the tools. */
export function stackAllClause(keys: readonly string[]): string {
  const all = `facets.cs.{${keys.map(quoted).join(",")}}`;
  const named = keys.map((key) => {
    const tool = toolFor(valueOf("stack", key.slice(key.indexOf(":") + 1))?.label ?? null);
    return tool ? `made_with.ov.{${spellingsOf(tool).map(quoted).join(",")}}` : null;
  });
  return named.includes(null) ? all : `${all},and(${named.join(",")})`;
}

/** CN-08 H27: one fact of a topic (`topics.ts`) as a clause. Every fact is its own `or`, so a pair is both. */
export function factClause(key: string): string {
  const id = key.slice(key.indexOf(":") + 1);
  if (key.startsWith("tool:")) return `made_with.ov.{${madeWithSpellings(id).map(quoted).join(",")}}`;
  if (key.startsWith("model:")) {
    const model = modelById(id);
    return `models_used.ov.{${(model ? modelUsedSpellings(model) : []).map(quoted).join(",")}}`;
  }
  return key.startsWith("stack:") ? stackClause([key]) : `facets.ov.{${quoted(key)}}`;
}

interface BuildsTableRow {
  id: string;
  slug: string;
  title: string | null;
  shape: string | null;
  made_with: string[] | null;
  published_at: string | null;
  rebuild_count: number | null;
  classification?: unknown;
  step_count?: number | null;
  session_count?: number | null;
  like_count?: number | null;
  patterns?: string[] | null;
  models_used?: string[] | null;
  maker: { username: string | null; display_name: string | null } | null;
  /** UX-08 P4: still-open topics that attach the build or are about it. */
  still_open_topics?: number | null;
}

function toBuildsTableBuild(row: BuildsTableRow): BuildsTableBuild {
  const read = readClassification(row.classification);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title ?? "",
    shape: row.shape ?? "",
    madeWith: row.made_with ?? [],
    publishedAt: row.published_at,
    rebuildCount: Math.max(0, row.rebuild_count ?? 0),
    ...(hasClassification(read) ? { classifiedAs: read } : null),
    maker: row.maker ? { handle: row.maker.username ?? null, name: row.maker.display_name?.trim() || null } : null,
    open: { count: Math.max(0, row.still_open_topics ?? 0) },
    stepCount: typeof row.step_count === "number" ? row.step_count : null,
    // BF-03 (D3): session_count defaults to 0 and an older writer filled it, so only a build the SV-23 writer has saved (its
    // step_count written) has a session count to trust; any other shows the empty mark, as its steps do.
    sessionCount: typeof row.step_count === "number" && typeof row.session_count === "number" ? row.session_count : null,
    likeCount: Math.max(0, row.like_count ?? 0),
    patterns: row.patterns ?? [],
    ...(Array.isArray(row.models_used) ? { modelsUsed: row.models_used } : null),
  };
}

/**
 * SV-11: one page of the Builds table, in ONE REQUEST: the gallery's membership rule, the lens, the filters, the search
 * and the sort, with the maker and the open requests embedded. The search is the feed's (`feedSearchClause`), which
 * works without `search_build_ids`; a query shaped like a handle looks its makers up first.
 */
export function listBuildsTable(options: BuildsTableOptions = {}): Promise<BuildsTablePage> {
  return withReviewFilter((reviews) => listBuildsTableRows(options, reviews));
}

/** CN-07: a build's datasets, embedded inner so only the builds holding one that matches come back. */
const DATASET_EMBED = "dataset_nodes";
const DATASET_JOIN = `${DATASET_EMBED}:build_nodes!build_nodes_build_id_fkey!inner(id)`;
/** The dataset itself, or a copy: a tile brought from another build carries the source's id (SV-17). */
const DATASET_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const datasetClause = (id: string): string => `id.eq.${id},source_ref->>node_id.eq.${id}`;

/**
 * BF-08: the Table's filters, between the base query and the lens: what the list applies and what its counts apply, so a count
 * cannot drift from the rows. `search` is the feed's clause for the query, worked out (awaited) before the request.
 */
function applyTableFilters(query: TableQuery, options: BuildsTableOptions, context: { lens: GalleryLens; withCounts: boolean; search: string | null }): TableQuery {
  const { lens, withCounts, search } = context;
  if (options.stillOpen && lens !== "unsolved") query = withAskFilter(query);

  const madeWith = madeWithSpellings(options.tool);
  if (madeWith.length > 0) query = query.overlaps("made_with", madeWith);
  const shapes = cleanShapes(options.shapes ? [...options.shapes] : undefined);
  if (shapes.length > 0) query = query.in("shape", shapes);
  if (options.pattern) query = query.contains("patterns", [options.pattern]);
  // A second `or` is an AND with the first: PostgREST ANDs repeated filters.
  for (const [facet, keys] of facetGroups(options.facets ?? [])) {
    query = facet === "stack" ? query.or(options.toolsAll && keys.length > 1 ? stackAllClause(keys) : stackClause(keys)) : query.overlaps("facets", keys);
  }
  if (search) query = query.or(search);
  // SV-23 P1: a range reads its stored column, so it is only asked while the columns are there.
  if (withCounts) {
    for (const key of RANGE_KEYS) {
      const range = options.ranges?.[key];
      if (range?.min !== undefined) query = query.gte(RANGE_FILTERS[key].column, range.min);
      if (range?.max !== undefined) query = query.lte(RANGE_FILTERS[key].column, range.max);
    }
  }
  // Model: `models_used` holds the models the build's steps used, as written; any spelling of the chosen version matches.
  const model = options.worksOn ? modelById(options.worksOn) : null;
  if (model) query = query.overlaps("models_used", modelUsedSpellings(model));
  if (options.dataset && DATASET_ID.test(options.dataset)) query = query.or(datasetClause(options.dataset), { referencedTable: DATASET_EMBED });
  if (options.notBuild) query = query.neq("id", options.notBuild);
  for (const key of options.within ?? []) query = query.or(factClause(key));
  return query;
}

async function listBuildsTableRows(options: BuildsTableOptions, reviews: boolean): Promise<BuildsTablePage> {
  const limit = Math.max(1, Math.min(options.limit ?? BUILDS_TABLE_PAGE_SIZE, 100));
  const offset = Math.max(0, options.offset ?? 0);
  const lens: GalleryLens = GALLERY_LENSES.includes(options.lens as GalleryLens) ? (options.lens as GalleryLens) : "all";
  const clause = await feedSearchClause(options.query, true);

  const request = (withCounts: boolean) => withCustomNames(clause, async (search) => {
    const columns = `${withCounts ? `${BUILDS_TABLE_COLUMNS}, ${BUILDS_COUNT_COLUMNS}` : BUILDS_TABLE_COLUMNS}, ${ASK_COLUMNS}${options.dataset ? `, ${DATASET_JOIN}` : ""}`;
    let query = (supabase as unknown as { from: (table: string) => { select: (columns: string, options: { count: "exact" }) => TableQuery } })
      .from("builds")
      .select(columns, { count: "exact" })
      .in("status", ["published", "gallery"])
      .or(galleryPredicate());
    query = applyTableFilters(query, options, { lens, withCounts, search });
    query = leaveOutReviews(applyLensFilters(query, lens), reviews);

    return (feedOrder(query as unknown as FeedQuery, options.sort ?? "newest", options.ascending === true, withCounts) as unknown as TableQuery)
      .range(offset, offset + limit - 1);
  });

  let withCounts = !countColumnsMissing;
  let answer = await request(withCounts);
  // The stored counts may not be there yet: say so once and ask again without them.
  if (answer.error && withCounts && isMissingColumn(answer.error)) {
    countColumnsMissing = true;
    withCounts = false;
    answer = await request(withCounts);
  }
  const { data, error, count } = answer;
  if (error) throw buildLayerError("listBuildsTable", error);

  return { countsLive: withCounts, builds: ((data ?? []) as BuildsTableRow[]).map((row) => toBuildsTableBuild(row)), total: typeof count === "number" ? count : null };
}

/**
 * BF-08: how many builds the Table's filters match, as one exact head request: the list's base, its filters
 * (`applyTableFilters`), its lens and its review filter, with no rows and no runs. Exact, because the number is shown in full
 * beside the list's own exact total (the dialog's "n builds match", the lens counts while a filter is on). Asked again
 * without the stored counts when they are missing, as the list is.
 */
export function countBuildsTable(options: BuildsTableOptions = {}): Promise<number> {
  return withReviewFilter((reviews) => countBuildsTableRows(options, reviews));
}

async function countBuildsTableRows(options: BuildsTableOptions, reviews: boolean): Promise<number> {
  const lens: GalleryLens = GALLERY_LENSES.includes(options.lens as GalleryLens) ? (options.lens as GalleryLens) : "all";
  const clause = await feedSearchClause(options.query, true);

  const request = (withCounts: boolean) => withCustomNames(clause, (search) => {
    let query = (supabase as unknown as { from: (table: string) => { select: (columns: string, options: { count: "exact"; head: true }) => TableQuery } })
      .from("builds")
      .select(options.dataset ? `id, ${DATASET_JOIN}` : "id", { count: "exact", head: true })
      .in("status", ["published", "gallery"])
      .or(galleryPredicate());
    query = applyTableFilters(query, options, { lens, withCounts, search });
    return leaveOutReviews(applyLensFilters(query, lens), reviews);
  });

  let withCounts = !countColumnsMissing;
  let answer = await request(withCounts);
  if (answer.error && withCounts && isMissingColumn(answer.error)) {
    countColumnsMissing = true;
    withCounts = false;
    answer = await request(withCounts);
  }
  if (answer.error) throw buildLayerError("countBuildsTable", answer.error);
  return answer.count ?? 0;
}

/** A dataset tile as the count reads it: its own id, and the dataset it is a copy of (itself when it is the first). */
export interface DatasetTileRef {
  id: string;
  dataset: string;
}

/** The datasets of a build's tree, each with the dataset it stands for: what its Builds filter is asked with. */
export function datasetRefsOf(tree: readonly NodeTree[]): DatasetTileRef[] {
  return tree.flatMap((node) => {
    const from = (node.source_ref as { node_id?: unknown } | null)?.node_id;
    const own = node.type === "dataset" ? [{ id: node.id, dataset: typeof from === "string" && DATASET_ID.test(from) ? from : node.id }] : [];
    return [...own, ...datasetRefsOf(node.children ?? [])];
  });
}

/** Datasets of one build counted on its page; the rest say nothing. */
const DATASETS_COUNTED = 12;

/**
 * CN-07: how many OTHER builds hold each dataset, by tile id. The number is Builds' own, asked with the same filter the link
 * opens (this build taken off when it is one of them), so the two can't disagree. Datasets in no other build are absent.
 */
export async function datasetUseCounts(buildId: string, refs: readonly DatasetTileRef[]): Promise<Map<string, number>> {
  const datasets = [...new Set(refs.map((ref) => ref.dataset))].slice(0, DATASETS_COUNTED);
  const counts = await Promise.all(datasets.map((dataset) => countBuildsTable({ dataset, notBuild: buildId })));
  const by = new Map(datasets.map((dataset, at) => [dataset, counts[at]] as const));
  return new Map(refs.flatMap((ref) => ((by.get(ref.dataset) ?? 0) > 0 ? [[ref.id, by.get(ref.dataset) as number] as const] : [])));
}

/** A dataset's name, for the filter's chip on Builds. Null when it can't be read. */
export async function getDatasetTitle(id: string): Promise<string | null> {
  const { data, error } = await supabase.from("build_nodes").select("title, payload").eq("id", id).eq("type", "dataset").limit(1).maybeSingle();
  if (error) throw buildLayerError("getDatasetTitle", error);
  const title = data?.title?.trim() || (data?.payload as { title?: unknown } | null)?.title;
  return typeof title === "string" && title.trim() ? title.trim() : null;
}

/**
 * SV-23 P1: how many published builds sit at each value of a number filter (a value above the filter's cap is counted at the cap),
 * for the panel's histograms. One request, started with the list. `null` when the function is not there yet or the read failed:
 * the filters it draws are then not drawn.
 */
export type CountSpread = Partial<Record<RangeKey, ReadonlyMap<number, number>>>;

export async function getCountSpread(): Promise<CountSpread | null> {
  const { data, error } = await (supabase as unknown as { rpc: (name: string) => PromiseLike<{ data: unknown; error: unknown }> }).rpc("builds_count_spread");
  if (error || !Array.isArray(data)) return null;
  const spread: Record<string, Map<number, number>> = {};
  for (const row of data as { kind?: unknown; value?: unknown; builds?: unknown }[]) {
    if (typeof row.kind !== "string" || typeof row.value !== "number" || typeof row.builds !== "number") continue;
    (spread[row.kind] ??= new Map()).set(row.value, row.builds);
  }
  return spread as CountSpread;
}

/**
 * CS-13: Model, the panel's counts: published builds that used each model in their steps, by registry model. `builds.models_used` is
 * read for the builds that have one and tallied here, newest first, up to MODEL_COUNT_ROWS builds (past it the counts are partial,
 * which the panel does not say). A build that names a model under two spellings counts once. `null` when the read fails.
 */
export interface ModelCount {
  model: ModelVersion;
  builds: number;
}

const MODEL_COUNT_ROWS = 2000;

/** The spellings of a model as `models_used` may hold it: its name, its id and its aliases, as written. */
export function modelUsedSpellings(model: ModelVersion): string[] {
  return [...new Set([model.name, model.id, ...model.aliases].map((spelling) => spelling.trim()).filter(Boolean))];
}

export async function getModelCounts(): Promise<ModelCount[] | null> {
  const { data, error } = await supabase
    .from("builds")
    .select("models_used")
    .in("status", ["published", "gallery"])
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(MODEL_COUNT_ROWS);
  if (error || !Array.isArray(data)) return null;
  const byModel = new Map<string, ModelCount>();
  for (const row of data as { models_used: string[] | null }[]) {
    const seen = new Set<string>();
    for (const raw of row.models_used ?? []) {
      const model = normaliseModel(raw);
      if (!model || seen.has(model.id)) continue;
      seen.add(model.id);
      const held = byModel.get(model.id);
      if (held) held.builds += 1;
      else byModel.set(model.id, { model, builds: 1 });
    }
  }
  return [...byModel.values()].sort((a, b) => b.builds - a.builds || a.model.name.localeCompare(b.model.name));
}
