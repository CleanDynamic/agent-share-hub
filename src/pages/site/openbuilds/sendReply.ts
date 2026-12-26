/* UX-06 Part 2: sending a reply, written ahead of the server's answer (as sendPost is for a post).

   The reply goes into the post's cached thread under the post or reply it answers at once; the database is asked after. A refusal
   puts the thread back as it was and hands back the database's words when it gave some (UX-04's authorship rule: "A reply can
   attach only your own work."), unchanged; any other failure is one plain sentence. Nothing here is a component. */

import type { QueryClient } from "@tanstack/react-query";

import { reportError } from "@/lib/errors/report";
import { PENDING_ID_PREFIX, PostCheckError, createReply, resolveMentionIds, type AttachmentInput, type PostAttachment, type PostThread } from "@/lib/openbuilds";
import { cantCopyLine } from "@/lib/openbuilds/copyKept";
import { isReplyStepRefusal, replyStepsLive } from "@/lib/openbuilds/replySteps";

import { attachmentOf, type Sender } from "./sendPost";
import { postPageKey } from "./postModel";
import { screenError } from "@/lib/auth/authMessages";

export const REPLY_FAILED = "Your reply didn't send. Try again.";

/** CM-06: one piece in the reply box. `source` is its well's second line ("From your draft Booking widget · Snapshot of 16 Dec"). */
export interface ReplyPiece {
  input: AttachmentInput;
  /** A file's own name. */
  name?: string;
  /** The tag's words, when the box knows them before the work is read ("Step 4 · Deploy to Vercel"). */
  tag?: string;
  source?: string;
  /** A piece of a draft: shared as a dated copy, and the box says the rest of the draft stays private. */
  fromDraft?: boolean;
  /** RP-05: that copy, for the reply as the thread draws it until the server answers. What is stored is made when it is sent. */
  copy?: Record<string, unknown>;
}

/** At most this many pieces on a reply (`post_attachments.position` is 0 to 19). */
export const REPLY_PIECES_MAX = 20;

export interface ReplyDraft {
  body: string;
  /** CM-06: a reply is words, work, or both: any number of pieces, each once. */
  attachments: ReplyPiece[];
  /** The step the reply is about. */
  about: { buildId: string | null; nodeId: string; label: string } | null;
}

export const EMPTY_REPLY: ReplyDraft = { body: "", attachments: [], about: null };

/** Words, or work. */
export const replyHasContent = (draft: ReplyDraft): boolean => draft.body.trim().length > 0 || draft.attachments.length > 0;

/** A piece's identity in the box: the same piece chosen twice is kept once. */
export const pieceKey = (input: AttachmentInput): string => {
  switch (input.kind) {
    case "media":
      return `media:${input.mediaPath}`;
    case "reply_step":
      return "reply_step";
    case "build":
      return `build:${input.buildId}`;
    case "part":
      return `part:${input.buildId}:${input.partKey}`;
    case "session":
      return `session:${input.buildId}:${input.sessionKey}`;
    default:
      return `${input.kind}:${input.buildId}:${input.nodeId}`;
  }
};

/** The reply as the thread draws it until the server answers. */
export function pendingReply(draft: ReplyDraft, parentId: string, rootId: string, sender: Sender, now: Date = new Date()): PostThread {
  const attachments: PostAttachment[] = draft.attachments.map((piece, index) => ({ ...attachmentOf(piece.input, index), ...(piece.copy ? { snapshot: piece.copy } : null) }));
  return {
    id: `${PENDING_ID_PREFIX}${now.getTime()}`,
    authorId: sender.id,
    parentId,
    rootId,
    body: draft.body.trim(),
    aboutBuildId: draft.about?.buildId ?? null,
    aboutNodeId: draft.about?.nodeId ?? null,
    kind: null,
    title: null,
    stillOpen: false,
    tags: [],
    pinnedBy: null,
    pinnedAt: null,
    hiddenBy: null,
    hiddenReason: null,
    likeCount: 0,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    author: { id: sender.id, handle: sender.handle, name: sender.name, avatarUrl: sender.avatarUrl },
    attachments,
    spaces: [],
    replyCount: 0,
    replies: [],
  };
}

/** The thread with the reply added under its parent, and every count above it one higher. */
export function withReply(thread: PostThread, reply: PostThread): PostThread {
  const add = (node: PostThread): { node: PostThread; added: boolean } => {
    if (node.id === reply.parentId) return { node: { ...node, replyCount: node.replyCount + 1, replies: [...node.replies, reply] }, added: true };
    let added = false;
    const replies = node.replies.map((child) => {
      const result = add(child);
      added ||= result.added;
      return result.node;
    });
    // RP-06: a reply to a later post of a thread, which the first post counts too.
    const later = node.later?.map((post) => {
      const result = add(post);
      added ||= result.added;
      return result.node;
    });
    return { node: added ? { ...node, replyCount: node.replyCount + 1, replies, ...(later ? { later } : null) } : node, added };
  };
  return add(thread).node;
}

export interface SendReplyOptions {
  qc: QueryClient;
  /** The post whose page this is (its thread is the cache entry to change). */
  pageId: string;
  parentId: string;
  rootId: string;
  draft: ReplyDraft;
  sender: Sender;
  /** CM-06 Part 3: what to send instead while the database cannot keep a reply's own step (a draft is made for it, as before). */
  fallback?: () => Promise<AttachmentInput[]>;
}

/** Show the reply at once; ask the database after. Resolves null when it is in, or the words to show under the box. */
export async function sendReply({ qc, pageId, parentId, rootId, draft, sender, fallback }: SendReplyOptions): Promise<string | null> {
  const key = postPageKey(pageId);
  const before = qc.getQueryData<PostThread | null>(key);
  if (before) qc.setQueryData(key, withReply(before, pendingReply(draft, parentId, rootId, sender, new Date())));
  try {
    const fileNames = Object.fromEntries(draft.attachments.flatMap((piece) => (piece.input.kind === "media" && piece.name ? [[piece.input.mediaPath, piece.name]] : [])));
    const reply = async (attachments: AttachmentInput[]) =>
      createReply({
        parentId,
        body: draft.body.trim(),
        attachments,
        aboutBuildId: draft.about?.buildId ?? null,
        aboutNodeId: draft.about?.nodeId ?? null,
        mentionIds: await resolveMentionIds(draft.body),
        fileNames: Object.keys(fileNames).length > 0 ? fileNames : undefined,
      });
    const inputs = draft.attachments.map((piece) => piece.input);
    const owned = inputs.some((input) => input.kind === "reply_step");
    try {
      // Refused once this visit: straight to the draft.
      await reply(owned && fallback && !replyStepsLive() ? await fallback() : inputs);
    } catch (error) {
      // CM-06 Part 3: before its migration the database keeps no build-less step; the reply goes the old way, once.
      if (!fallback || !owned || !replyStepsLive() || !isReplyStepRefusal(error)) throw error;
      await reply(await fallback());
    }
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: ["posts", "readPostExtras", pageId] });
    void qc.invalidateQueries({ queryKey: ["posts", "listPostCards"] });
    return null;
  } catch (error) {
    qc.setQueryData(key, before);
    // CM-02: nothing was written. The words are the check's own (a kind and a place, never a value), and the box keeps the reply.
    if (error instanceof PostCheckError) {
      reportError(new Error(error.unfinished ? "reply check unfinished" : "reply check found something"), { source: "openbuilds", context: "checkPost" });
      return error.lines.join(" ");
    }
    // RP-05: work that can't be copied is not a failure of ours: its own words say why.
    const why = cantCopyLine(error);
    if (why) return why;
    reportError(error, { source: "openbuilds", context: "createReply" });
    // The database's own refusal (a raised exception) is read into our words (G4); anything else is REPLY_FAILED.
    return screenError(error, REPLY_FAILED, false);
  }
}
