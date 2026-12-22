/* CN-06 H5: Spaces, the last section of the landing page's right column. The spaces the reader is not in, newest first and nothing
   ranked: each row its name 15/22 500, "<purpose> · 12 posts" 13 `--label` on one line (the purpose gives way, never the count), then
   Join. The head, the row's padding and its line are Your threads'. PURE: rows in; no rows, nothing drawn. */

import type { CSSProperties } from "react";

import { PostControl } from "@/components/post/postControls";
import { SectionHead } from "@/components/vision/SectionHead";
import { PageLink as Link } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { SPACES_PANEL, type OpenSpaceRow } from "./openBuildsFeedModel";

const words = (size: 13 | 15, color: string, extra: CSSProperties = {}): CSSProperties => ({ fontFamily: FIGTREE, fontSize: size, lineHeight: size === 15 ? "22px" : "20px", color, ...extra });
const cut: CSSProperties = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

function SpaceRow({ row, first, onJoin }: { row: OpenSpaceRow; first: boolean; onJoin: () => void }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <li data-testid="space-row" style={{ listStyle: "none", display: "flex", alignItems: "center", gap: space[3], padding: `${space[3]}px ${space[4]}px`, borderTop: first ? undefined : `1px solid ${t.line}` }}>
      <Link to={`/openbuilds/spaces/${row.slug}`} {...handlers} style={{ flex: "1 1 0", minWidth: 0, display: "block", color: t.text, textDecoration: "none", borderRadius: r.chip, ...ring(state.focusVisible) }}>
        <span style={{ display: "block", ...words(15, t.text, { fontWeight: 500 }), ...cut, textDecoration: state.hovered ? "underline" : "none", textUnderlineOffset: 3 }}>{row.name}</span>
        {row.purpose || row.posts ? (
          <span style={{ display: "flex", ...words(13, t.label) }}>
            {row.purpose ? <span style={cut}>{row.purpose}</span> : null}
            {row.posts ? <span style={{ flexShrink: 0, whiteSpace: "pre" }}>{row.purpose ? ` · ${row.posts}` : row.posts}</span> : null}
          </span>
        ) : null}
      </Link>
      <PostControl onClick={onJoin} aria-label={`Join ${row.name}`}>
        Join
      </PostControl>
    </li>
  );
}

export function SpacesPanel({ rows, onJoin }: { rows: readonly OpenSpaceRow[]; onJoin: (spaceId: string) => void }) {
  if (rows.length === 0) return null;
  return (
    <section aria-label={SPACES_PANEL} data-testid="spaces-panel" style={{ display: "flex", flexDirection: "column", gap: space[2] }}>
      <SectionHead title={SPACES_PANEL} headingLevel={2} />
      <ul style={{ margin: 0, padding: 0 }}>
        {rows.map((row, at) => (
          <SpaceRow key={row.id} row={row} first={at === 0} onJoin={() => onJoin(row.id)} />
        ))}
      </ul>
    </section>
  );
}

export default SpacesPanel;
