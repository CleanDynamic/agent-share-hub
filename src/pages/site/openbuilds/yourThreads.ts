/* CM-09 Part 2: Your threads and Waiting for a first reply, worked out. PURE: what `listYourThreads` and `listWaitingForFirstReply`
   read, in; the rows the right column draws, out.

   A thread is a post the reader started, replied to, follows or was mentioned in (one `post_follows` row each). Its events are the
   replies the reader would hear about (CM-09 Part 3): every reply on All replies, and always for the person who started it; on
   Replies to me and mentions, the replies to the reader and the replies that mention them. Threads are ordered by their latest such
   event, newest first; a thread with none yet by when it was followed. Unseen is what came after `last_read_at`. */

import { headingOf, replyHref, topicHref } from "@/components/post/postCardModel";
import type { FollowReason, ThreadReply, WaitingPost, YourThreadsData } from "@/lib/openbuilds/follows";
import { KIND_NAMES } from "@/lib/openbuilds/postKind";
import { shortAge } from "@/lib/social/time";

export const THREADS_COPY = {
  heading: "Your threads",
  notifications: "Notifications",
  waiting: "Waiting for a first reply",
  waitingLead: "Requests for help with no reply yet, oldest first.",
  why: { started: "You started this", replied: "You replied", followed: "You follow this", mentioned: "You were mentioned" } as Record<FollowReason, string>,
  fresh: (n: number) => `${n} new ${n === 1 ? "reply" : "replies"}`,
  continue: "Continue reading",
  none: "Posts you start, reply to or follow show here.",
  nobodyWaiting: "Every request in your spaces has a reply.",
} as const;

export interface ThreadRow {
  id: string;
  title: string;
  /** "You replied · 2h". */
  line: string;
  /** The latest event the reader would hear about, or when they followed it. */
  at: string;
  unseen: number;
  /** The post at the first reply the reader has not seen, or the post. */
  to: string;
  /** CN-05: why the reader has it, and its space, for Home's rows. */
  reason: FollowReason;
  space: string | null;
}

/** The replies of one thread the reader would hear about. */
export function heardReplies(data: Pick<YourThreadsData, "me" | "mentions">, follow: { level: string }, root: { id: string; authorId: string }, replies: readonly ThreadReply[]): ThreadReply[] {
  if (follow.level === "muted") return [];
  const authorOf = new Map<string, string>([[root.id, root.authorId], ...replies.map((reply): [string, string] => [reply.id, reply.authorId])]);
  const everything = follow.level === "all" || root.authorId === data.me;
  return replies.filter((reply) => reply.authorId !== data.me && (everything || authorOf.get(reply.parentId) === data.me || data.mentions.has(reply.id)));
}

export function yourThreadsOf(data: YourThreadsData, now: number = Date.now()): ThreadRow[] {
  const roots = new Map(data.roots.map((root) => [root.id, root]));
  const byRoot = new Map<string, ThreadReply[]>();
  for (const reply of data.replies) byRoot.set(reply.rootId, [...(byRoot.get(reply.rootId) ?? []), reply]);
  const rows = data.follows.flatMap((follow): ThreadRow[] => {
    const root = roots.get(follow.postId);
    if (!root || follow.level === "muted") return [];
    const heard = heardReplies(data, follow, root, byRoot.get(root.id) ?? []).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    const since = Date.parse(follow.lastReadAt ?? follow.createdAt);
    const unseen = heard.filter((reply) => Date.parse(reply.createdAt) > since);
    const at = heard.length ? heard[heard.length - 1].createdAt : follow.createdAt;
    return [
      {
        id: root.id,
        title: headingOf(root) || "Untitled post",
        line: `${THREADS_COPY.why[follow.reason]} · ${shortAge(at, now)}`,
        at,
        unseen: unseen.length,
        to: unseen[0] ? replyHref(root.id, unseen[0].id) : topicHref(root.id),
        reason: follow.reason,
        space: root.space ?? null,
      },
    ];
  });
  return rows.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

export interface WaitingRow {
  id: string;
  title: string;
  /** "Ask for help · Apps and coding · 8h". */
  line: string;
  to: string;
}

export function waitingRowsOf(posts: readonly WaitingPost[], now: number = Date.now()): WaitingRow[] {
  return posts.map((post) => ({
    id: post.id,
    title: headingOf(post) || "Untitled post",
    line: [KIND_NAMES[post.kind], post.space?.name ?? null, shortAge(post.createdAt, now)].filter(Boolean).join(" · "),
    to: topicHref(post.id),
  }));
}
