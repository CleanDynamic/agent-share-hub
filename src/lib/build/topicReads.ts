/* CN-08 H27: what a topic page reads beside Builds' own list: whether it has enough builds, its steps, and the posts about it. */

import { factClause, withReviewFilter } from "@/lib/build/gallery";
import { readBuildNodes, stepRowsOf, type StepBuild, type StepHit } from "@/lib/build/stepSearch";
import { buildLayerError } from "@/lib/build/types";
import { isMissingColumn } from "@/lib/classify/storage";
import { readCardExtras, type CardsPage } from "@/lib/openbuilds/cardWork";
import { attachmentsEmbed, readPostsWith } from "@/lib/openbuilds/postColumns";
import { withoutReposts } from "@/lib/reposts/leaveOut";
import { AUTHOR_EMBED, SPACES_EMBED, db, postLayerError, toPost, type PostRow } from "@/lib/openbuilds/types";
import { POST_OF_WORK } from "@/lib/openbuilds/workOfPost";

/** The builds a topic's steps are counted from, the builds read for one page of steps, and the posts of one page. */
export const TOPIC_BUILD_ROWS = 500;
export const TOPIC_STEP_BUILDS = 8;
export const TOPIC_POST_PAGE = 20;
const TOPIC_LINK_ROWS = 1000;

export interface TopicScope {
  /** Posted builds, exact. */
  builds: number;
  /** The newest builds, for the Steps tab. */
  newest: StepBuild[];
  /** Every step of the topic's builds; null when it can't be said in full. */
  steps: number | null;
}

interface ScopeRow extends StepBuild {
  step_count?: number | null;
}

/** The topic's posted builds, in one request. The stored step counts may not be there yet: then the steps have no number. */
export function readTopicScope(facts: readonly string[]): Promise<TopicScope> {
  return withReviewFilter(async (reviews) => {
    const ask = (counts: boolean) => {
      let query = db.from("builds").select(`id, slug, title${counts ? ", step_count" : ""}`, { count: "exact" }).in("status", ["published", "gallery"]);
      for (const key of facts) query = query.or(factClause(key));
      if (reviews) query = query.eq("in_review", false).eq("rebuild_light", false);
      return query.order("published_at", { ascending: false, nullsFirst: false }).order("id", { ascending: true }).limit(TOPIC_BUILD_ROWS);
    };
    let answer = await ask(true);
    if (answer.error && isMissingColumn(answer.error) && String((answer.error as { message?: unknown }).message).includes("step_count")) answer = await ask(false);
    if (answer.error) throw buildLayerError("readTopicScope", answer.error);
    const rows = (answer.data ?? []) as unknown as ScopeRow[];
    const builds = answer.count ?? rows.length;
    const whole = rows.length === builds && rows.every((row) => typeof row.step_count === "number");
    return { builds, newest: rows.map(({ id, slug, title }) => ({ id, slug, title: title ?? "" })), steps: whole ? rows.reduce((sum, row) => sum + (row.step_count ?? 0), 0) : null };
  });
}

export interface TopicStepsPage {
  rows: StepHit[];
  /** The place in `newest` the next page starts at; null at the end. */
  next: number | null;
}

/** The steps of a few of the topic's builds, build by build, newest build first. */
export async function listTopicSteps(builds: readonly StepBuild[], from: number): Promise<TopicStepsPage> {
  const page = builds.slice(from, from + TOPIC_STEP_BUILDS);
  const nodes = await readBuildNodes(page.map((build) => build.id));
  const next = from + TOPIC_STEP_BUILDS;
  return { rows: page.flatMap((build) => stepRowsOf(build, nodes.get(build.id) ?? [])), next: next < builds.length ? next : null };
}

interface LinkRow {
  post?: { root_id: string; root: { hidden_by: string | null } | null } | null;
  root_id?: string;
  root?: { hidden_by: string | null } | null;
}

/** The posts (each topic of OpenBuilds once, by its root) that attach one of the topic's builds or are about one. Two requests, together. */
export async function listTopicPostIds(facts: readonly string[]): Promise<string[]> {
  const root = "root:root_id(hidden_by)";
  let attached = db.from("post_attachments").select(`post:${POST_OF_WORK}!inner(root_id, hidden_by, ${root}), build:builds!inner(id)`).in("build.status", ["published", "gallery"]).is("post.hidden_by", null);
  let about = db.from("openbuild_posts").select(`root_id, ${root}, build:builds!about_build_id!inner(id)`).in("build.status", ["published", "gallery"]).is("hidden_by", null);
  for (const key of facts) {
    attached = attached.or(factClause(key), { referencedTable: "build" });
    about = about.or(factClause(key), { referencedTable: "build" });
  }
  const answers = await Promise.all([attached.limit(TOPIC_LINK_ROWS), about.limit(TOPIC_LINK_ROWS)]);
  const ids = new Set<string>();
  for (const answer of answers) {
    // `about_build_id` may not be there yet (CS-10): then only the attached builds are asked about.
    if (answer === answers[1] && answer.error && (isMissingColumn(answer.error) || (answer.error as { code?: unknown }).code === "PGRST200")) continue;
    if (answer.error) throw postLayerError("listTopicPostIds", answer);
    for (const row of (answer.data ?? []) as unknown as LinkRow[]) {
      const link = row.post ?? row;
      if (link.root_id && link.root && link.root.hidden_by === null) ids.add(link.root_id);
    }
  }
  return [...ids].sort();
}

const cardsOf = (columns: string, ids: readonly string[]) => db.from("openbuild_posts").select(`${columns}, ${AUTHOR_EMBED}, ${attachmentsEmbed(columns)}, ${SPACES_EMBED}`).in("id", [...ids]).is("parent_id", null).is("hidden_by", null);

/** A page of those posts with what their cards need, newest first. */
export async function listTopicPosts(ids: readonly string[], offset: number): Promise<CardsPage> {
  const response = await readPostsWith((columns) =>
    // RP-04: the posts people started, as OpenBuilds lists them: no reposts.
    withoutReposts((leave) => leave(cardsOf(columns, ids)).order("created_at", { ascending: false }).range(offset, offset + TOPIC_POST_PAGE - 1)),
  );
  if (response.error) throw postLayerError("listTopicPosts", response);
  const posts = ((response.data ?? []) as unknown as PostRow[]).map(toPost);
  return { posts, next: posts.length < TOPIC_POST_PAGE ? null : offset + posts.length, extras: await readCardExtras(posts) };
}
