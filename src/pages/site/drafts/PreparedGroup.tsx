/* MC-14: the "posts to review" group on Drafts. A connected tool prepared these; the builder opens each to review and
   post it. Only the builder sees the group: it is not in a feed and sends nothing. Each row names the space or thread
   the post is for and when it expires, and opens the review at /drafts/prepared/:id. With none, nothing is drawn.

   PURE: rows in, markup out. The words are the tool's only where they name a thread's title, and they are text. */

import { IntentLink } from "@/lib/routing/IntentLink";
import { Glyph } from "@/components/brand/Glyph";
import { PREPARED_LIST_COPY, type PreparedSummary } from "@/lib/openbuilds/proposals";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { ROW, SideHead } from "./DraftsFrame";

function PreparedRow({ item }: { item: PreparedSummary }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <li style={{ listStyle: "none", padding: "0 8px" }}>
      <IntentLink
        to={`/drafts/prepared/${item.id}`}
        data-testid="prepared-row"
        {...handlers}
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) 16px",
          columnGap: 16,
          alignItems: "center",
          minHeight: ROW,
          padding: "0 8px",
          borderRadius: r.card,
          background: state.hovered ? t.module : "transparent",
          textDecoration: "none",
          color: t.text,
          boxSizing: "border-box",
          ...ring(state.focusVisible),
        }}
      >
        <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ display: "block", fontSize: 15, fontWeight: 600, lineHeight: "20px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.where}</span>
          <span style={{ display: "block", fontSize: 13, lineHeight: "16px", color: t.label }}>{PREPARED_LIST_COPY.expires(item.expiresAt)}</span>
        </span>
        <span aria-hidden="true" style={{ display: "inline-flex", color: t.label }}>
          <Glyph name="chev" size={16} />
        </span>
      </IntentLink>
    </li>
  );
}

/** The group, headed by its count ("2 posts to review"). Nothing when there are none. */
export function PreparedGroup({ items }: { items: readonly PreparedSummary[] | undefined }) {
  if (!items || items.length === 0) return null;
  const head = PREPARED_LIST_COPY.head(items.length, items.filter((item) => item.suggestion).length);
  return (
    <section aria-label={head} data-testid="prepared-group" style={{ fontFamily: FIGTREE, margin: "8px 0 16px" }}>
      <SideHead title={head} />
      <ul style={{ margin: 0, padding: 0 }}>
        {items.map((item) => (
          <PreparedRow key={item.id} item={item} />
        ))}
      </ul>
    </section>
  );
}
