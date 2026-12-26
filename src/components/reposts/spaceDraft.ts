// RP-04: a repost that goes to a space is a post there: Start a post, with the words and the piece in it.

import type { AttachmentInput } from "@/lib/openbuilds/attach";
import type { WorkTarget } from "@/lib/reposts/chain";
import type { OwnPiece } from "@/lib/reposts/ownWork";
import { EMPTY_DRAFT, type NewPostDraft } from "@/pages/site/openbuilds/sendPost";
import { pieceKey } from "@/pages/site/openbuilds/sendReply";

const inputOf = (work: WorkTarget): AttachmentInput => (work.kind === "build" ? { kind: "build", buildId: work.buildId } : work.kind === "session" ? { kind: "session", buildId: work.buildId, sessionKey: work.sessionKey } : { kind: "step", buildId: work.buildId, nodeId: work.nodeId });

/** Discuss, in that space: the first line of the words is its title and the rest its answer, as any draft of words becomes one. The writer's own work comes after what is reposted, each piece once. */
export function spaceDraftOf(work: WorkTarget, words: string, spaceId: string, own: readonly OwnPiece[] = []): NewPostDraft {
  const attachments: NewPostDraft["attachments"] = [];
  for (const input of [inputOf(work), ...own.map((piece) => piece.input)]) {
    const key = pieceKey(input);
    if (!attachments.some((one) => one.key === key)) attachments.push({ key, input });
  }
  return { ...EMPTY_DRAFT, kind: "discuss", body: words.trim(), spaceIds: [spaceId], attachments };
}
