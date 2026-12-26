// RP-08: the work on a build's comment, as RP-05's tile draws it. The same rule as a post's (postCardModel.ts): a copy keeps its draft's title
// until the draft is posted; then the build's own title opens it, and the copy stays as it was. The day a copy was taken is the comment's.

import type { BuildComment } from "@/lib/social/types";

import { REPOST_COPY } from "./copy";
import { dayOf, type OwnWork } from "./ownWork";

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const titleIn = (copy: Record<string, unknown> | null): string | null => text((copy?.source as { buildTitle?: unknown } | null | undefined)?.buildTitle);

export function shownOwnWork(comment: Pick<BuildComment, "id" | "createdAt" | "ownWork">): (OwnWork | { key: string; gone: string })[] {
  return (comment.ownWork ?? []).map(({ position, kind, buildId, sessionKey, nodeId, snapshot: copy, removed, build }) => {
    const key = `${comment.id}:${position}`;
    const slug = build?.status === "draft" ? null : (build?.slug ?? null);
    // Someone else's build that this reader can't open answers nothing, and neither does work that went.
    if (!copy && !slug) return { key, gone: REPOST_COPY.withheldWork(kind, removed ?? "unavailable") };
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
