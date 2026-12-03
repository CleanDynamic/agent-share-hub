/* CS-10 Part 3: the posts that attach or link this build, under its rebuilds.

   "Discussed in 3 posts", then one link per post: its first line, and who started it. Nothing is drawn at zero. The heading says the
   count, so no label sits above it. Line up steps stays where it was, on the post.

   PURE: the page reads the posts (`listTopicsAbout`) and hands in rows. */

import { PANEL_GUTTER } from "@/components/shell/chromeSize";
import { PageLink as Link } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

export const DISCUSSED_POSTS_COPY = {
  heading: (count: number) => `Discussed in ${count.toLocaleString("en-GB")} ${count === 1 ? "post" : "posts"}`,
  by: (handle: string) => `@${handle}`,
  untitled: "A post",
} as const;

export interface DiscussedPostRow {
  id: string;
  /** The post's first line. */
  heading: string;
  to: string;
  /** The author's handle, without "@", when the profile has one. */
  handle: string | null;
}

function PostLink({ row }: { row: DiscussedPostRow }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <Link to={row.to} data-testid="build-discussed-post" {...handlers} style={{ fontFamily: FIGTREE, fontSize: 15, fontWeight: 600, lineHeight: "20px", color: t.text, textDecoration: state.hovered ? "underline" : "none", textUnderlineOffset: 3, overflowWrap: "anywhere", borderRadius: r.chip, ...ring(state.focusVisible) }}>
      {row.heading.trim() || DISCUSSED_POSTS_COPY.untitled}
    </Link>
  );
}

export function DiscussedPosts({ posts }: { posts: readonly DiscussedPostRow[] }) {
  if (posts.length === 0) return null;
  return (
    <section data-testid="build-discussed-posts" aria-labelledby="build-discussed-posts-heading" style={{ display: "flex", flexDirection: "column", gap: PANEL_GUTTER, minWidth: 0 }}>
      <h2 id="build-discussed-posts-heading" style={{ margin: 0, fontFamily: FIGTREE, fontSize: 20, fontWeight: 600, color: t.text }}>
        {DISCUSSED_POSTS_COPY.heading(posts.length)}
      </h2>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: PANEL_GUTTER }}>
        {posts.map((row) => (
          <li key={row.id} style={{ background: t.module, borderRadius: 12, padding: 16, display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
            <PostLink row={row} />
            {row.handle ? <span style={{ fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", color: t.label }}>{DISCUSSED_POSTS_COPY.by(row.handle)}</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default DiscussedPosts;
