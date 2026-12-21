// CM-05: the replies the Mark answered window lists, and the links the answer note shows. Pure.

import { plainWords } from "@/lib/references/references";
import { firstName } from "@/components/post/postCardModel";
import type { PostThread } from "@/lib/openbuilds";
import { shortAge } from "@/lib/social/time";

import type { AnswerChoice } from "./MarkAnsweredWindow";

/** Every reply of a post at every depth read, in time order (the order they are shown in): hidden and removed ones are not offered. */
export function repliesInOrder(post: PostThread): PostThread[] {
  const out: PostThread[] = [];
  const visit = (list: readonly PostThread[]) => {
    for (const reply of list) {
      if (!reply.hiddenBy) out.push(reply);
      visit(reply.replies ?? []);
    }
  };
  visit(post.replies ?? []);
  return out.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

const NAMES: Record<string, string> = { build: "A build", part: "A part", session: "A session", step: "A step", media: "A file" };

/** A reply's first line in quotes, as 06-proposed-mark-answered.jpg shows it, or what it attaches when it has no words ("Suggested edit: Add the redirect URL", "A step"). */
export function replyLine(reply: Pick<PostThread, "body" | "attachments">): string {
  const words = plainWords(reply.body).split("\n").map((line) => line.trim()).find(Boolean);
  if (words) return `“${words}”`;
  const first = reply.attachments[0];
  if (!first) return "";
  const snapshot = (first.snapshot ?? null) as { title?: unknown; suggestion?: unknown } | null;
  const title = typeof snapshot?.title === "string" && snapshot.title.trim() ? snapshot.title.trim() : null;
  if (snapshot?.suggestion === true) return title ? `Suggested edit: ${title}` : "Suggested edit";
  if (first.kind === "media" && first.mediaPath) return first.mediaPath.split("/").pop() ?? NAMES.media;
  return title ?? NAMES[first.kind] ?? "Attached work";
}

const nameOf = (reply: Pick<PostThread, "author">): string => reply.author?.name?.trim() || (reply.author?.handle ? `@${reply.author.handle}` : "Someone");

export function answerChoices(post: PostThread, now: number): AnswerChoice[] {
  return repliesInOrder(post).map((reply) => ({ id: reply.id, author: nameOf(reply), age: shortAge(reply.createdAt, now), line: replyLine(reply) }));
}

/** The note's links: the chosen replies that are still there, in the starter's order, each "Kit Ward, 5h". */
export function helpedLinks(post: PostThread, replyIds: readonly string[], now: number): { id: string; label: string }[] {
  const byId = new Map(repliesInOrder(post).map((reply) => [reply.id, reply]));
  return replyIds.flatMap((id) => {
    const reply = byId.get(id);
    return reply ? [{ id, label: `${nameOf(reply)}, ${shortAge(reply.createdAt, now)}` }] : [];
  });
}

/** The starter's name as the note says it: "Maya". */
export const starterName = (post: Pick<PostThread, "author">): string => firstName(post.author?.name?.trim() || post.author?.handle || "Someone");
