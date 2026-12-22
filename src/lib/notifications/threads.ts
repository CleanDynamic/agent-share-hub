/* CN-09 H14, H15: the thread each notification is in, whether the reader muted it, and when they last opened it.

   A comment's thread is its step's, session's or part's address, or the build's comments (`commentWatchAddress`, as the database
   writes it); a reply is in its comment's. A post's thread is the post. The levels are CN-00's `watches` and CM-09's `post_follows`;
   the read points are `thread_reads` and `post_follows.last_read_at`. Where a table is not there yet, the thread says so with
   `muted: null` and nothing is offered. */

import { commentWatchAddress } from "@/lib/watch/watches";
import { readMutedAddresses } from "@/lib/watch/watchStore";
import { readThreadReads } from "@/lib/watch/threadReads";
import { readPostLevels } from "@/lib/openbuilds/follows";
import { db } from "@/lib/social/types";

import type { NotificationBuild, NotificationRow, NotificationTargetPreview, NotificationThread } from "./types";
import { buildIdOf } from "./resolveTarget";

interface CommentRow {
  id: string;
  parent_id: string | null;
  node_id: string | null;
  session_key: string | null;
  part_key: string | null;
}

const COLUMNS = "id, parent_id, node_id, session_key, part_key";

async function readComments(ids: readonly string[]): Promise<CommentRow[]> {
  if (ids.length === 0) return [];
  const response = await db.from("build_comments").select(COLUMNS).in("id", ids).limit(ids.length);
  // A row that cannot be read has no thread to mute; the notification still shows.
  return response.error ? [] : ((response.data ?? []) as CommentRow[]);
}

/** Each notification's thread, by the notification's id. One that is in none (a follow, a rebuild, a gone comment) is absent. */
export async function resolveNotificationThreads(
  rows: readonly NotificationRow[],
  builds: ReadonlyMap<string, NotificationBuild>,
  targets: ReadonlyMap<string, NotificationTargetPreview>,
): Promise<Map<string, NotificationThread>> {
  const commented = rows.filter((row) => row.target_type === "build_comment" && row.target_id);
  const comments = await readComments([...new Set(commented.map((row) => row.target_id as string))]);
  const answered = await readComments([...new Set(comments.flatMap((comment) => (comment.parent_id ? [comment.parent_id] : [])))]);
  const byId = new Map([...answered, ...comments].map((comment) => [comment.id, comment]));

  const addressOf = new Map<string, string>();
  for (const row of commented) {
    const said = byId.get(row.target_id as string);
    const slug = builds.get(buildIdOf(row) ?? "")?.slug;
    if (!said || !slug) continue;
    const top = (said.parent_id ? byId.get(said.parent_id) : null) ?? said;
    const address = commentWatchAddress(slug, { nodeId: top.node_id, sessionKey: top.session_key, partKey: top.part_key });
    if (address) addressOf.set(row.id, address);
  }
  const postOf = new Map<string, string>();
  for (const row of rows) {
    const root = row.target_type === "post" ? targets.get(`post:${row.target_id}`)?.extra?.root_id : null;
    if (typeof root === "string") postOf.set(row.id, root);
  }

  const addresses = [...new Set(addressOf.values())];
  const posts = [...new Set(postOf.values())];
  const [muted, reads, levels] = await Promise.all([readMutedAddresses(addresses), readThreadReads(addresses).catch(() => new Map<string, string>()), readPostLevels(posts)]);
  return new Map<string, NotificationThread>([
    ...[...addressOf].map(([id, address]) => [id, { kind: "build", key: address, muted: muted ? muted.has(address) : null, readAt: reads.get(address) ?? null }] as [string, NotificationThread]),
    ...[...postOf].map(([id, root]) => {
      const follow = levels?.get(root);
      return [id, { kind: "post", key: root, muted: levels ? follow?.level === "muted" : null, readAt: follow?.lastReadAt ?? null }] as [string, NotificationThread];
    }),
  ]);
}

/** PURE: a row is read when it was marked read, or when its thread was opened after it came. */
export const readInThread = (row: Pick<NotificationRow, "is_read" | "created_at">, thread: NotificationThread | undefined): boolean =>
  row.is_read || (Boolean(thread?.readAt) && Date.parse(row.created_at) <= Date.parse(thread?.readAt as string));
