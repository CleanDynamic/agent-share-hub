/* UX-05 Part 4: sending a post, written ahead of the server's answer (as Me too is).

   The post goes into every cached list it belongs in at once; the database is asked after. A refusal puts each list back as it
   was, says so, and hands the window's content back so the reader can try again. Nothing here is a component, so the send goes on
   after the window has closed. */

import type { InfiniteData, QueryClient, QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";

import type { AttachmentInput, CardsPage, LabelledWork, Post, PostAttachment, Space } from "@/lib/openbuilds";
import { KIND_COPY, PENDING_ID_PREFIX, PostCheckError, answersFromWords, bodyOf, createPost, kindTitleLive, resolveMentionIds, storedWords, type PostKind } from "@/lib/openbuilds";
import type { CardWork } from "@/lib/openbuilds/cardWork";
import { reportError } from "@/lib/errors/report";

/** Everything the window holds, so a failed send can give it back. */
export interface NewPostDraft {
  /** The words as one box, for a draft that comes from words only (a failed run). The window turns it into a title and answers (`startDraft`). */
  body: string;
  /** CM-03: what the person is doing, their title, and an answer to each question the kind asks (by the question's key). */
  kind?: PostKind | null;
  title?: string;
  answers?: Record<string, string>;
  explainTerms?: boolean;
  spaceIds: string[];
  attachments: { key: string; input: AttachmentInput; /** A file's name, for the row that stands for it. */ name?: string }[];
  /** From a draft that came from a failed run: the rows added from + Add (they are kept so the run can still say where it failed). */
  added: ("open" | "tags")[];
  stillOpen: boolean;
  /** The step of an attached build the post is about. */
  openNodeId: string | null;
  tags: string;
  /** CM-02: what the check found when this draft came back, one thing per line. The window says it under the box. */
  checkNotes?: string[];
}

export const EMPTY_DRAFT: NewPostDraft = { body: "", kind: null, title: "", answers: {}, explainTerms: false, spaceIds: [], attachments: [], added: [], stillOpen: false, openNodeId: null, tags: "" };

/**
 * The draft as the window holds it: one with only words (a failed run, a build's Start a post) becomes a title and an answer, and a
 * run that marked a step still open starts as Ask for help. A draft that already has a title or kind is left as it is.
 */
export function startDraft(draft: NewPostDraft): NewPostDraft {
  if (draft.title !== undefined && draft.title !== "") return { ...draft, answers: draft.answers ?? {} };
  const kind = draft.kind ?? (draft.stillOpen ? "ask_for_help" : null);
  const parsed = draft.body.trim() ? answersFromWords(draft.body, kind ?? "ask_for_help") : { title: "", answers: {} };
  return { ...draft, kind, body: "", title: parsed.title, answers: { ...parsed.answers, ...draft.answers }, explainTerms: draft.explainTerms ?? false };
}

/** The post's title and the words under it, from the kind's answers; a draft with no kind (one that never went through `startDraft`) is its one box. */
export function wordsOf(draft: NewPostDraft): { title: string; body: string } {
  if (!draft.kind) return { title: draft.title?.trim() ?? "", body: draft.body.trim() };
  return { title: (draft.title ?? "").trim(), body: bodyOf({ kind: draft.kind, answers: draft.answers ?? {}, explainTerms: draft.explainTerms ?? false }) };
}

/** Whether there is anything to send: a title, words, or one attachment. */
export const hasContent = (draft: NewPostDraft): boolean => {
  const { title, body } = wordsOf(draft);
  return title.length > 0 || body.length > 0 || draft.attachments.length > 0;
};

/** "scoring, #cv" to ["scoring", "cv"]. */
export const tagsOf = (text: string): string[] => [...new Set(text.split(/[\s,]+/).map((tag) => tag.replace(/^#+/, "").toLowerCase()).filter(Boolean))].slice(0, 10);

/** The post's fields as the draft's added rows say them. */
export function fieldsOf(draft: NewPostDraft) {
  return {
    // Ask for help, Request a build and Ask for feedback are the kinds that wait for an answer; Discuss never does (CM-03).
    stillOpen: draft.kind ? KIND_COPY[draft.kind].answerable : draft.added.includes("open") || draft.stillOpen,
    aboutNodeId: draft.stillOpen ? draft.openNodeId : null,
    tags: draft.kind || draft.added.includes("tags") ? tagsOf(draft.tags) : [],
  };
}

/** What a picked row attaches. */
export function inputOf(work: LabelledWork): AttachmentInput {
  if (work.size === "build") return { kind: "build", buildId: work.buildId };
  if (work.size === "part") return { kind: "part", buildId: work.buildId, partKey: work.partKey ?? "" };
  if (work.size === "session") return { kind: "session", buildId: work.buildId, sessionKey: work.sessionKey ?? "" };
  return { kind: "step", buildId: work.buildId, nodeId: work.nodeId ?? "" };
}

export const attachmentOf = (input: AttachmentInput, position: number): PostAttachment => ({
  position,
  kind: input.kind === "suggestion" ? "step" : input.kind,
  buildId: "buildId" in input ? input.buildId : null,
  nodeId: input.kind === "step" || input.kind === "suggestion" ? input.nodeId : null,
  partKey: input.kind === "part" ? input.partKey : null,
  sessionKey: input.kind === "session" ? input.sessionKey : null,
  mediaPath: input.kind === "media" ? input.mediaPath : null,
  mediaKind: input.kind === "media" ? input.mediaKind : null,
  snapshot: input.kind === "suggestion" ? { ...input.snapshot, suggestion: true } : null,
});

export interface Sender {
  id: string;
  handle: string | null;
  name: string | null;
  avatarUrl: string | null;
}

/** The post as the list will draw it until the server answers. */
export function pendingPost(draft: NewPostDraft, spaces: readonly Space[], sender: Sender, now: Date = new Date()): Post {
  const fields = fieldsOf(draft);
  const buildInput = draft.attachments.find((attachment) => "buildId" in attachment.input)?.input;
  const words = wordsOf(draft);
  const stored = words.title ? storedWords(words.title, words.body, kindTitleLive() === true) : { title: null, body: words.body };
  return {
    id: `${PENDING_ID_PREFIX}${now.getTime()}`,
    authorId: sender.id,
    parentId: null,
    rootId: `${PENDING_ID_PREFIX}${now.getTime()}`,
    body: stored.body,
    kind: draft.kind ?? null,
    title: stored.title,
    aboutBuildId: fields.aboutNodeId && buildInput && "buildId" in buildInput ? buildInput.buildId : null,
    aboutNodeId: fields.aboutNodeId,
    stillOpen: fields.stillOpen,
    tags: fields.tags,
    pinnedBy: null,
    pinnedAt: null,
    hiddenBy: null,
    hiddenReason: null,
    likeCount: 0,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    author: { id: sender.id, handle: sender.handle, name: sender.name, avatarUrl: sender.avatarUrl },
    attachments: draft.attachments.map((attachment, index) => attachmentOf(attachment.input, index)),
    spaces: spaces.filter((space) => draft.spaceIds.includes(space.id)).map((space) => ({ id: space.id, slug: space.slug, name: space.name })),
    replyCount: 0,
  };
}

/** Whether a cached list is one the post belongs in. Feed keys: [.., "feed", scope, open, viewer]; space keys: [.., "space", id, ..]. */
export function belongsIn(key: QueryKey, post: Post): boolean {
  if (key[2] === "feed") return (key[4] !== true || post.stillOpen) && (key[3] === "everyone" || post.spaces.length > 0);
  if (key[2] === "space") return post.spaces.some((space) => space.id === key[3]);
  return false;
}

/** The post at the top of the first page, with the work its cards need. */
export function withPostOnTop(data: InfiniteData<CardsPage, number>, post: Post, work: CardWork): InfiniteData<CardsPage, number> {
  const [first, ...rest] = data.pages;
  if (!first) return data;
  return {
    ...data,
    pages: [{ ...first, posts: [post, ...first.posts], extras: { ...first.extras, work: { builds: new Map([...first.extras.work.builds, ...work.builds]), nodes: new Map([...first.extras.work.nodes, ...work.nodes]) } } }, ...rest],
  };
}

export interface SendOptions {
  qc: QueryClient;
  draft: NewPostDraft;
  spaces: readonly Space[];
  sender: Sender;
  work: CardWork;
  /** Puts the window back, with its content. */
  reopen: (draft: NewPostDraft) => void;
}

/** The names of the files a draft attaches, by their stored path: the check reads each file's name with the file. */
export function fileNamesOf(draft: NewPostDraft): Record<string, string> {
  const names: Record<string, string> = {};
  for (const attachment of draft.attachments) if (attachment.input.kind === "media" && attachment.name) names[attachment.input.mediaPath] = attachment.name;
  return names;
}

/**
 * Show the post at once, marked Checking (it is the author's only: nothing is written until the check has passed); then check it and
 * ask the database. A refusal puts the lists back and hands the window its content, with what the check found.
 */
export async function sendPost({ qc, draft, spaces, sender, work, reopen }: SendOptions): Promise<void> {
  const post = pendingPost(draft, spaces, sender);
  const before = qc.getQueriesData<InfiniteData<CardsPage, number>>({ queryKey: ["posts", "listPostCards"] });
  for (const [key, data] of before) {
    if (data && belongsIn(key, post)) qc.setQueryData(key, withPostOnTop(data, post, work));
  }
  try {
    const fields = fieldsOf(draft);
    const words = wordsOf(draft);
    await createPost({
      body: words.body,
      ...(draft.kind && words.title ? { kind: draft.kind, title: words.title } : words.title ? { title: words.title } : null),
      spaceIds: draft.spaceIds,
      attachments: draft.attachments.map((attachment) => attachment.input),
      aboutBuildId: post.aboutBuildId,
      aboutNodeId: fields.aboutNodeId,
      stillOpen: fields.stillOpen,
      tags: fields.tags,
      mentionIds: await resolveMentionIds(`${words.title}\n${words.body}`),
      fileNames: fileNamesOf(draft),
    });
    void qc.invalidateQueries({ queryKey: ["posts", "listPostCards"] });
    void qc.invalidateQueries({ queryKey: ["posts", "listRecentPostTimes"] });
  } catch (error) {
    for (const [key, data] of before) qc.setQueryData(key, data);
    if (error instanceof PostCheckError) {
      // Nothing was written. The window returns with every word and attachment, and says what was found. The kinds only are reported.
      reportError(new Error(error.unfinished ? "post check unfinished" : "post check found something"), { source: "openbuilds", context: "checkPost" });
      reopen({ ...draft, checkNotes: error.lines });
      return;
    }
    reportError(error, { source: "openbuilds", context: "createPost" });
    toast.error("Your post didn't send. Try again.");
    reopen(draft);
  }
}
