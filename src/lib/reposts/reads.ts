// RP-02: what the pages read about reposts. Every read is defensive: a database without the migrations answers "not live" (null), which is
// remembered and shared (live.ts), and never a failure of the page.

import { db, postLayerError } from "@/lib/openbuilds/types";
import { learnReposts, repostsKnown } from "./live";
import { targetKey, type EarlierWords, type RepostCard, type RepostOriginal, type RepostPerson, type RepostState, type RepostTarget, type WithheldWords, type WithheldWork } from "./types";

/** The most one read answers for (get_repost_state, get_repost_cards). A longer list is asked in turns. */
export const STATE_MAX = 200;
export const CARDS_MAX = 50;

/** Not there yet: PostgREST's and Postgres's codes for a missing function, table or column. By code, never by words. */
const MISSING = new Set(["PGRST202", "PGRST205", "PGRST204", "PGRST200", "42883", "42P01", "42703"]);
export const isMissing = (error: unknown): boolean => MISSING.has(String((error as { code?: unknown } | null)?.code ?? ""));

const turns = <T>(list: readonly T[], size: number): T[][] => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

/** Ask a read function in turns. Null while reposts aren't there: the first answer of any read is the one the whole site uses. */
async function ask<Row>(operation: string, ids: readonly string[], size: number, run: (some: string[]) => PromiseLike<{ data: unknown; error: unknown; status?: number | null }>): Promise<Row[] | null> {
  if (repostsKnown() === false) return null;
  const answers = await Promise.all(turns([...new Set(ids)], size).map((some) => run(some)));
  const rows: Row[] = [];
  for (const answer of answers) {
    if (answer.error) {
      if (!isMissing(answer.error)) throw postLayerError(operation, answer);
      learnReposts(false);
      return null;
    }
    rows.push(...((answer.data ?? []) as Row[]));
  }
  if (answers.length > 0) learnReposts(true);
  return rows;
}

interface StateRow {
  target_key: string;
  reposted: boolean;
  repost_count: number;
}

/**
 * Whether the reader has reposted each of these, and how many have, in one read, by `targetKey`. Null while reposts aren't live; every
 * thing asked about has an answer otherwise. This is the read that finds out whether they are.
 */
export async function repostState(targets: readonly RepostTarget[]): Promise<Map<string, RepostState> | null> {
  const keys = targets.map(targetKey);
  const rows = await ask<StateRow>("repostState", keys, STATE_MAX, (some) => db.rpc("get_repost_state", { p_keys: some }));
  if (!rows) return null;
  const found = new Map(rows.map((row) => [row.target_key, { on: row.reposted === true, count: row.repost_count ?? 0 }]));
  return new Map(keys.map((key) => [key, found.get(key) ?? { on: false, count: 0 }]));
}

interface PersonJson {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}
interface WordsJson {
  state: "ok" | WithheldWords;
  id?: string;
  root_id?: string;
  title?: string | null;
  kind?: string | null;
  body?: string;
  created_at?: string;
  reply_count?: number;
  is_repost?: boolean;
  author?: PersonJson;
}
interface WorkJson {
  state: "ok" | WithheldWork;
  build_id?: string;
  build_slug?: string | null;
  build_title?: string | null;
  posted_at?: string | null;
  node_id?: string | null;
  session_key?: string | null;
  seen_steps?: number | null;
  snapshot?: Record<string, unknown> | null;
  author?: PersonJson;
}
interface CardRow {
  post_id: string;
  earlier: WordsJson[] | null;
  original: ({ of: "post" } & WordsJson) | ({ of: "build" | "session" | "step" } & WorkJson) | null;
}

const personOf = (json: PersonJson | undefined): RepostPerson => ({ id: json?.id ?? "", handle: json?.username ?? null, name: json?.display_name ?? null, avatarUrl: json?.avatar_url ?? null });

const wordsOf = (json: WordsJson): EarlierWords =>
  json.state === "ok" && json.id
    ? {
        state: "ok",
        id: json.id,
        rootId: json.root_id ?? json.id,
        title: json.title ?? null,
        kind: json.kind ?? null,
        body: json.body ?? "",
        createdAt: json.created_at ?? "",
        replyCount: json.reply_count ?? 0,
        isRepost: json.is_repost === true,
        author: personOf(json.author),
      }
    : { state: json.state === "ok" ? "removed" : json.state };

function originalOf(json: CardRow["original"]): RepostOriginal | null {
  if (!json) return null;
  if (json.of === "post") return { ...wordsOf(json), of: "post" };
  if (json.state !== "ok" || !json.build_id) return { of: json.of, state: json.state === "ok" ? "build" : json.state };
  return {
    of: json.of,
    state: "ok",
    buildId: json.build_id,
    buildSlug: json.build_slug ?? null,
    buildTitle: json.build_title ?? null,
    postedAt: json.posted_at ?? null,
    nodeId: json.node_id ?? null,
    sessionKey: json.session_key ?? null,
    seenSteps: json.seen_steps ?? null,
    snapshot: json.snapshot ?? null,
    builder: personOf(json.author),
  };
}

/**
 * The earlier words and the original under each repost with words, for a page of posts, in one read. Null while reposts aren't live. A post
 * the reader may not read has no entry.
 */
export async function readRepostCards(postIds: readonly string[]): Promise<Map<string, RepostCard> | null> {
  const rows = await ask<CardRow>("readRepostCards", postIds, CARDS_MAX, (some) => db.rpc("get_repost_cards", { p_ids: some }));
  if (!rows) return null;
  return new Map(rows.map((row) => [row.post_id, { earlier: (row.earlier ?? []).map(wordsOf), original: originalOf(row.original) }]));
}
