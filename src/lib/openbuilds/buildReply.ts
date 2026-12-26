// CM-06 Part 4: Build a reply. The reply box's text action opens the composer replying to a post (`/compose/new?reply=<post id>`);
// the composer says "Answering ‘<post title>’" after its breadcrumb (CN-07), and Post and reply posts the build and the reply with
// the build attached, once. Post posts the build alone. The build's
// page then says "Shared in reply to '<post title>'".
//
// Nothing new is stored: the reply is an ordinary reply attaching the build (create_post), so "once" is a read of the post's replies
// by the builder that already attach it, and "Shared in reply to" is the same read from the build's side.

import { plainWords } from "@/lib/references/references";
import { createReply } from "./posts";
import { db, postLayerError } from "./types";
import { POST_OF_WORK } from "./workOfPost";
import { currentUserId } from "@/lib/social/types";

export const BUILD_REPLY_COPY = {
  answering: "Answering",
  shared: (title: string) => `Shared in reply to '${title}'`,
  posted: "Your reply is in the post.",
  failed: "The build is posted, but the reply didn't send. Open the post to reply with it.",
  untitled: "a post",
} as const;

/** The reply parameter's name on a composer address. */
export const BUILD_REPLY_PARAM = "reply";

export const buildReplyHref = (postId: string): string => `/compose/new?${BUILD_REPLY_PARAM}=${encodeURIComponent(postId)}`;

/** CN-07 (H10): what stands after the composer's breadcrumb: the words, the topic's name and its page. */
export const answeringNote = (target: ReplyTarget): { words: string; label: string; href: string } => ({ words: BUILD_REPLY_COPY.answering, label: target.title, href: `/openbuilds/topics/${target.id}` });

/** The post a composer address replies to, or null. */
export function replyTargetOf(search: string): string | null {
  const id = new URLSearchParams(search).get(BUILD_REPLY_PARAM)?.trim() ?? "";
  return /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

/** A post's heading: its title, else its first line (as `headingOf` reads a post). */
export const headingOfRow = (row: { title?: string | null; body?: string | null } | null | undefined): string => {
  const title = row?.title?.trim();
  if (title) return title;
  const first = plainWords(row?.body ?? "").split("\n").map((line) => line.trim()).find((line) => line.length > 0) ?? "";
  return first.length > 80 ? `${first.slice(0, 79)}…` : first || BUILD_REPLY_COPY.untitled;
};

export interface ReplyTarget {
  id: string;
  title: string;
}

/** The post a build is being made in reply to: a root post a reader can see, not hidden. Null when it is gone. */
export async function readReplyTarget(postId: string): Promise<ReplyTarget | null> {
  const response = await db.from("openbuild_posts").select("id, title, body, parent_id, hidden_by").eq("id", postId).limit(1).maybeSingle();
  if (response.error) throw postLayerError("readReplyTarget", response);
  const row = response.data as { id: string; title?: string | null; body: string; parent_id: string | null; hidden_by: string | null } | null;
  if (!row || row.parent_id !== null || row.hidden_by !== null) return null;
  return { id: row.id, title: headingOfRow(row) };
}

/** Post the reply carrying the build, unless the builder already replied in this post with it. Resolves with the reply's id. */
export async function postBuildReply(postId: string, buildId: string): Promise<string> {
  const me = await currentUserId();
  const have = await db
    .from("post_attachments")
    .select(`post_id, post:${POST_OF_WORK}!inner(id, root_id, author_id)`)
    .eq("build_id", buildId)
    .eq("kind", "build")
    .eq("post.root_id", postId)
    .eq("post.author_id", me ?? "")
    .limit(1);
  if (have.error) throw postLayerError("postBuildReply", have);
  const found = (have.data ?? []) as unknown as { post_id: string }[];
  if (found.length > 0) return found[0].post_id;
  return createReply({ parentId: postId, body: "", attachments: [{ kind: "build", buildId }] });
}

export interface SharedInReply {
  rootId: string;
  replyId: string;
  title: string;
}

interface SharedRow {
  post: { id: string; root_id: string; parent_id: string | null; author_id: string; hidden_by: string | null; created_at: string; root?: { title?: string | null; body?: string | null; hidden_by?: string | null } | null } | null;
}

/** The first reply its maker shared the build in, with the post's heading. Null when there is none a reader can see. */
export async function sharedInReplyOf(buildId: string, makerId: string): Promise<SharedInReply | null> {
  const response = await db
    .from("post_attachments")
    .select(`post:${POST_OF_WORK}!inner(id, root_id, parent_id, author_id, hidden_by, created_at, root:root_id(title, body, hidden_by))`)
    .eq("build_id", buildId)
    .eq("kind", "build")
    .eq("post.author_id", makerId)
    .not("post.parent_id", "is", null)
    .is("post.hidden_by", null)
    .limit(20);
  if (response.error) throw postLayerError("sharedInReplyOf", response);
  const rows = ((response.data ?? []) as unknown as SharedRow[]).flatMap((row) => (row.post && !row.post.root?.hidden_by ? [row.post] : [])).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const first = rows[0];
  return first ? { rootId: first.root_id, replyId: first.id, title: headingOfRow(first.root) } : null;
}
