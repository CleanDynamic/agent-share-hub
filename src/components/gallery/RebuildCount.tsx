import type { CSSProperties } from "react";

import { RebuildLink } from "@/components/build/rebuildViewer/RebuildLink";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

const LINE: CSSProperties = { flex: "none", fontFamily: FIGTREE, fontSize: 13, lineHeight: "16px", color: t.text2 };

/** RP-01: "3 rebuilds" on a card's build line, once Rebuild has left the row. It goes where the build page's own count goes: the family. VW-08: a count of one opens that rebuild. Nothing at nought. */
export function RebuildCount({ id, slug, count }: { /** The build's. */ id: string; slug: string; count: number | null | undefined }) {
  if (!count || count < 1) return null;
  return (
    <RebuildLink opens={count === 1 ? { onlyOf: id } : null} slug={slug} data-testid="feed-rebuild-count" hoverColor={t.text} reach style={LINE}>
      {REPOST_COPY.rebuilds(count)}
    </RebuildLink>
  );
}
