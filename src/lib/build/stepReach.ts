/* CN-03 H8, H15, H26: what a step knows of where it travelled, said on its count row. Pure: no reads.

   One row, the tile's own count row (today's "3 comments · 1 suggestion", "1 suggestion used"), merged with three new parts:
   `<n> new comments · <n> posts · <n> rebuilds`. Each new part is a link; a part at 0 is left out, and a row with nothing to say is not
   drawn (F5), so a step that has travelled nowhere draws the row it drew before.

   - NEW COMMENTS are the comments on the step's thread after the reader's read point (CN-00's `thread_reads`, `unseenCount`), not
     their own. They stand in for "<n> comments" when there are any, so the comments are counted once (F6). It opens the thread at the
     first unseen one.
   - POSTS are the posts at the far end of the step's own `discussed_in` and `answers` links (CN-00's `piece_relations`), each once,
     newest first. It opens the newest.
   - REBUILDS are the rebuilds that changed the step (`stepRebuildsOf`). It opens them under the step, and closes them again.

   On the Map the row says only new comments and posts: the rebuilds open under a List tile. */

import { pieceAddress } from "@/lib/build/addresses";
import { pathOf, type Relation } from "@/lib/relations/relations";
import { WORK_COPY, type PieceCount } from "@/lib/social/work";
import { threadKey } from "@/lib/watch/threadReads";

import type { StepRebuild } from "./stepRebuilds";
import { STEP_REBUILDS_COPY } from "./stepRebuilds";
import { USE_THIS_COPY } from "./useThis";

export const STEP_REACH_COPY = {
  newComments: (n: number) => `${n} new ${n === 1 ? "comment" : "comments"}`,
  newCommentsTitle: "Open the first comment you haven't seen",
  posts: (n: number) => `${n} ${n === 1 ? "post" : "posts"}`,
  postsTitle: (n: number) => (n === 1 ? "Open the post about this step" : "Open the newest post about this step"),
  /** VW-02: the step's suggestions, in the suggestion viewer. */
  suggestionsTitle: "Open the suggestions on this step",
  rebuilds: STEP_REBUILDS_COPY.rebuilds,
  rebuildsTitle: STEP_REBUILDS_COPY.rebuildsTitle,
} as const;

/** A comment on a step, as the read gives it. */
export interface StepComment {
  id: string;
  nodeId: string;
  at: string;
  authorId: string | null;
}

/** A comment the reader has not seen: its id (the thread opens at it) and when it was said. */
export interface Unseen {
  id: string;
  at: string;
}

const ms = (iso: string): number => {
  const at = Date.parse(iso);
  return Number.isFinite(at) ? at : 0;
};

/**
 * The comments of each step the reader has not seen: after the step thread's read point and not their own, oldest first. `reads` is
 * keyed as `thread_reads` keys a thread (`threadKey` of the step's address). A step with none is absent.
 */
export function unseenByStep(comments: readonly StepComment[], reads: ReadonlyMap<string, string>, slug: string, me: string | null): Map<string, Unseen[]> {
  const out = new Map<string, Unseen[]>();
  for (const comment of comments) {
    if (me && comment.authorId === me) continue;
    const address = pieceAddress(slug, { kind: "node", id: comment.nodeId });
    if (!address) continue;
    const readAt = reads.get(threadKey(address));
    if (readAt && !(ms(comment.at) > ms(readAt))) continue;
    out.set(comment.nodeId, [...(out.get(comment.nodeId) ?? []), { id: comment.id, at: comment.at }]);
  }
  for (const [id, rows] of out) out.set(id, [...rows].sort((a, b) => ms(a.at) - ms(b.at)));
  return out;
}

/** A post's address, without the reply: `/openbuilds/topics/<root>`. */
const postOf = (address: string): string | null => {
  const path = pathOf(address);
  return path.startsWith("/openbuilds/topics/") ? path : null;
};

/** The node a step's address names, or null. */
const nodeOf = (address: string, slug: string): string | null => {
  const prefix = `/b2/${slug}#node-`;
  return address.startsWith(prefix) ? decodeURIComponent(address.slice(prefix.length)) : null;
};

/**
 * Each step's posts, from the build's links (`useRelations(…, { inside: true })`, newest first): the posts at the far end of the step's
 * own `discussed_in` and `answers` links, each once.
 */
export function stepPostsOf(relations: readonly Relation[], slug: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const relation of relations) {
    if (relation.direction !== "out" || (relation.kind !== "discussed_in" && relation.kind !== "answers")) continue;
    const node = nodeOf(relation.from, slug);
    const post = postOf(relation.other);
    if (!node || !post) continue;
    const posts = out.get(node) ?? [];
    if (!posts.includes(post)) out.set(node, [...posts, post]);
  }
  return out;
}

/** What one tile knows: its group's unseen comments, its group's posts, and the rebuilds of the step itself. */
export interface StepReach {
  unseen: Unseen[];
  posts: string[];
  rebuilds: StepRebuild[];
}

export const NO_REACH: StepReach = { unseen: [], posts: [], rebuilds: [] };

/** The reach of a step's group (`groupCountIds`): the step first. Posts and unseen comments of every tile in it; rebuilds of the step. */
export function reachOf(ids: readonly string[], maps: { unseen?: ReadonlyMap<string, readonly Unseen[]>; posts?: ReadonlyMap<string, readonly string[]>; rebuilds?: ReadonlyMap<string, readonly StepRebuild[]> }): StepReach {
  const unseen = ids.flatMap((id) => maps.unseen?.get(id) ?? []).sort((a, b) => ms(a.at) - ms(b.at));
  const posts: string[] = [];
  for (const id of ids) for (const post of maps.posts?.get(id) ?? []) if (!posts.includes(post)) posts.push(post);
  const rebuilds = ids.length > 0 ? [...(maps.rebuilds?.get(ids[0]) ?? [])] : [];
  return { unseen, posts, rebuilds };
}

/** One part of the count row: its words, and what it does when it is a link. */
export type CountPart =
  | { key: "comments" | "suggestions" | "used"; words: string }
  | { key: "newComments"; words: string; title: string; commentId: string }
  | { key: "posts"; words: string; title: string; to: string }
  | { key: "rebuilds"; words: string; title: string };

export interface CountRowInput {
  /** The step's conversation, as the page counted it (CS-07); null where no page gave counts. */
  count: PieceCount | null;
  /** The step took a suggestion (CS-08). */
  used: boolean;
  reach: StepReach;
  onMap: boolean;
}

/**
 * The count row's parts, in order: comments (or new comments), suggestions, Used, posts, rebuilds. Without reach this is exactly
 * today's row: "3 comments · 1 suggestion", with "Used" after it, or "1 suggestion used" alone.
 */
export function countRowParts({ count, used, reach, onMap }: CountRowInput): CountPart[] {
  const parts: CountPart[] = [];
  const first = reach.unseen[0];
  if (first) parts.push({ key: "newComments", words: STEP_REACH_COPY.newComments(reach.unseen.length), title: STEP_REACH_COPY.newCommentsTitle, commentId: first.id });
  else if (count && count.comments > 0) parts.push({ key: "comments", words: WORK_COPY.comments(count.comments) });
  if (count && count.suggestions > 0) parts.push({ key: "suggestions", words: WORK_COPY.suggestions(count.suggestions) });
  if (used) {
    const spoken = parts.some((part) => part.key === "comments" || part.key === "newComments" || part.key === "suggestions");
    parts.push({ key: "used", words: spoken ? WORK_COPY.used : USE_THIS_COPY.footer(1) });
  }
  if (reach.posts.length > 0) parts.push({ key: "posts", words: STEP_REACH_COPY.posts(reach.posts.length), title: STEP_REACH_COPY.postsTitle(reach.posts.length), to: reach.posts[0] });
  if (!onMap && reach.rebuilds.length > 0) parts.push({ key: "rebuilds", words: STEP_REACH_COPY.rebuilds(reach.rebuilds.length), title: STEP_REACH_COPY.rebuildsTitle });
  return parts;
}

/** The row as plain words: what a tile with no links (and a test) reads. */
export const countRowWords = (parts: readonly CountPart[]): string | null => (parts.length > 0 ? parts.map((part) => part.words).join(" · ") : null);
