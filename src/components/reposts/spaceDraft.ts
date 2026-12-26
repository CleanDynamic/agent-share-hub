// RP-04: a repost that goes to a space is a post there: Start a post, with the words and the piece in it.

import type { AttachmentInput } from "@/lib/openbuilds/attach";
import type { WorkTarget } from "@/lib/reposts/chain";
import { EMPTY_DRAFT, type NewPostDraft } from "@/pages/site/openbuilds/sendPost";

const pieceOf = (work: WorkTarget): { key: string; input: AttachmentInput } => {
  if (work.kind === "build") return { key: `build:${work.buildId}`, input: { kind: "build", buildId: work.buildId } };
  if (work.kind === "session") return { key: `session:${work.buildId}:${work.sessionKey}`, input: { kind: "session", buildId: work.buildId, sessionKey: work.sessionKey } };
  return { key: `step:${work.buildId}:${work.nodeId}`, input: { kind: "step", buildId: work.buildId, nodeId: work.nodeId } };
};

/** Discuss, in that space: the first line of the words is its title and the rest its answer, as any draft of words becomes one. */
export const spaceDraftOf = (work: WorkTarget, words: string, spaceId: string): NewPostDraft => ({ ...EMPTY_DRAFT, kind: "discuss", body: words.trim(), spaceIds: [spaceId], attachments: [pieceOf(work)] });
