import type { CSSProperties } from "react";

import { PageLink } from "@/lib/routing/PageLink";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

const LINE: CSSProperties = { position: "relative", flex: "none", fontFamily: FIGTREE, fontSize: 13, lineHeight: "16px", color: t.text2, textDecoration: "none", borderRadius: 4 };

/** RP-01: "3 rebuilds" on a card's build line, once Rebuild has left the row. It goes where the build page's own count goes: the family. Nothing at nought. */
export function RebuildCount({ slug, count }: { slug: string; count: number | null | undefined }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  if (!count || count < 1) return null;
  return (
    <PageLink to={`/b2/${slug}/lineage`} data-testid="feed-rebuild-count" {...handlers} style={{ ...LINE, ...(state.hovered ? { color: t.text } : null), ...ring(state.focusVisible) }}>
      {REPOST_COPY.rebuilds(count)}
      {/* The target is 44 tall without moving the line (UX-04's rule for a line's links). */}
      <span aria-hidden="true" style={{ position: "absolute", inset: "-14px -6px" }} />
    </PageLink>
  );
}
