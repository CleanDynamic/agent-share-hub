/* CS-13 — /dev/kit/pages/connected?shot=home[&as=commenter] and ?shot=library.

   Home's comment item (one row per build, its count and why the reader is told), a rebuild's row, and the Library's items as the
   real row draws them: a saved step, part and session as the shared tile, a saved build as the build card (and one edited since it
   was saved), and a piece whose source is gone, saying so and still showing what was saved. Nothing is asked of a server.
   DEV ONLY: reached through ConnectedDemo. */

import type { GalleryBuild } from "@/lib/build/gallery";
import type { CommentItem } from "@/lib/feed/commentItems";
import type { LibrarySavedItem } from "@/lib/library/savedItems";
import { t } from "@/lib/theme/tokens";
import { SinceSection } from "@/pages/site/home/HomeView";
import { COMMENT_ITEM_COPY, commentSection } from "@/pages/site/home/homeModel";
import { ItemRow } from "@/pages/site/library/LibraryView";
import { savedBuildRow, savedItemRow } from "@/pages/site/library/libraryModel";

const NOW = Date.parse("2026-12-03T12:00:00Z");
const none = () => undefined;
const iso = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();

const COMMENTS: CommentItem[] = [
  { buildId: "b1", slug: "bakery-homepage", title: "Bakery homepage", count: 2, at: iso(1), newest: "suggestion", reason: "built" },
  { buildId: "b2", slug: "cafe-homepage", title: "Café homepage", count: 1, at: iso(5), newest: "comment", reason: "commented" },
];

export function HomeSitesShot({ as }: { as: string | null }) {
  const items = as === "commenter" ? COMMENTS.filter((item) => item.reason === "commented") : COMMENTS;
  const section = commentSection(items);
  return (
    <>
      <div data-testid="home-comments-shot" style={{ width: 600, maxWidth: "100%", background: t.surface }}>
        {section ? <SinceSection rows={section.rows} now={NOW} heading={COMMENT_ITEM_COPY.heading(section.rows.length)} label="New comments" testId="home-comment-item" /> : null}
      </div>
    </>
  );
}

const saved = (over: Partial<LibrarySavedItem> & Pick<LibrarySavedItem, "id" | "kind" | "snapshot">): LibrarySavedItem => ({
  buildId: "b1", ref: "n1", sourceVersion: null, note: null, savedAt: iso(300), lastUsedAt: iso(48), ...over,
});

const SOURCE = { buildId: "b1", buildTitle: "Café homepage", buildSlug: "cafe-homepage", makerId: null };
const BUILD = { id: "b9", slug: "bakery-homepage", title: "Bakery homepage", outcome: "A one-page site for a bakery.", shape: "app" } as unknown as GalleryBuild;

export function LibrarySitesShot() {
  const rows = [
    savedBuildRow({ savedAt: iso(300), build: BUILD }, NOW, true),
    savedItemRow(saved({ id: "s1", kind: "step", snapshot: { type: "prompt", title: "Write the Tailwind 4 config", payload: { text: "Set up Tailwind 4 with the Vite plugin.", model: "Sonnet 5.5" }, source: SOURCE } }), new Map([["s1", 2]]), NOW),
    savedItemRow(saved({ id: "p1", kind: "part", ref: "p1", snapshot: { type: "part", title: "Design", payload: {}, children: [{ title: "Theme" }, { title: "Layout" }], source: SOURCE } }), new Map(), NOW),
    savedItemRow(saved({ id: "q1", kind: "session", ref: "q1", snapshot: { title: "Theme, then page", model: "Opus 5.5", prompts: [{ text: "Start with the theme tokens" }, { text: "Now the hero" }], source: SOURCE } }), new Map(), NOW),
    savedItemRow(saved({ id: "s2", kind: "step", ref: "n2", snapshot: { type: "prompt", title: "Deploy to Netlify", payload: { text: "Deploy with a contact form." }, source: SOURCE } }), new Map(), NOW, new Map([["s2", { state: "removed" as const, version: null }]])),
  ];
  return (
    <>
      <ul data-testid="library-shot" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12, width: 600, maxWidth: "100%" }}>
        {rows.map((row) => (
          <ItemRow key={row.id} row={row} selected={false} usedIn onSelect={none} />
        ))}
      </ul>
    </>
  );
}
