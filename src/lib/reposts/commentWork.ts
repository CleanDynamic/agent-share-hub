// RP-08: the work on a build's comment, as RP-05's tile draws it. The same rule as a post's (postCardModel.ts): a copy keeps its draft's title
// until the draft is posted; then the build's own title opens it, and the copy stays as it was. The day a copy was taken is the comment's.

import type { BuildComment } from "@/lib/social/types";

import { REPOST_COPY } from "./copy";
import { dayOf, type ShownWork } from "./ownWork";

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const titleIn = (copy: Record<string, unknown> | null): string | null => text((copy?.source as { buildTitle?: unknown } | null | undefined)?.buildTitle);

export function shownOwnWork(comment: Pick<BuildComment, "id" | "createdAt" | "ownWork">): ShownWork[] {
  return (comment.ownWork ?? []).map(({ position, kind, buildId, sessionKey, nodeId, snapshot: copy, removed, build }) => {
    const key = `${comment.id}:${position}`;
    const slug = build?.status === "draft" ? null : (build?.slug ?? null);
    // RP-09: a build taken back to a draft counts as gone, as it does under a repost. This reader is told nothing else about it.
    if (!copy && !slug) return { key, gone: REPOST_COPY.withheldWork(kind, removed ?? "build") };
    return {
      key,
      of: kind,
      ref: kind === "step" ? nodeId : kind === "session" ? sessionKey : null,
      buildId,
      slug,
      title: (slug ? text(build?.title) : null) ?? titleIn(copy),
      copy,
      day: copy ? dayOf(comment.createdAt) : null,
    };
  });
}
