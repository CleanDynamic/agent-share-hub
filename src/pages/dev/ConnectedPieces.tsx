/* CS-13b — /dev/kit/pages/connected?shot=pieces&place=library|comment|post[&collapsed=1].

   A long part (two sessions, twelve steps) drawn in full in the three places that kept only a summary of it: a Library item, a quote in a
   comment and a post attachment. `collapsed=1` presses "Hide steps" once. Nothing is asked of a server: each draws from its saved copy.
   DEV ONLY: reached through ConnectedDemo. */

import { useEffect } from "react";
import { MemoryRouter } from "react-router-dom";

import { AttachedStep } from "@/components/post/AttachedStep";
import { WorkTile } from "@/components/social/CommentWork";
import type { BuildComment } from "@/lib/social";
import type { LibrarySavedItem } from "@/lib/library/savedItems";
import { t } from "@/lib/theme/tokens";
import { ItemRow } from "@/pages/site/library/LibraryView";
import { savedItemRow } from "@/pages/site/library/libraryModel";

const NOW = Date.parse("2026-12-03T12:00:00Z");
const none = () => undefined;
const SOURCE = { buildId: "b1", buildTitle: "Café homepage", buildSlug: "cafe-homepage", makerId: null };

const step = (id: string, text: string, title: string | null = null) => ({ id, type: "prompt", title, note: null, payload: { text }, children: [] });
const session = (key: string, title: string, tool: string, words: string[]) => ({ key, title, model: "Sonnet 5.5", source: { tool, date: "2026-12-01" }, nodes: words.map((text, at) => step(`${key}-${at}`, text)) });

export const LONG_PART = {
  type: "part",
  title: "Design",
  note: null,
  payload: {},
  steps: [],
  sessions: [
    session("d1", "Theme", "claude-code", ["Start with the theme tokens.", "Name the colours by job, not by hue.", "Add the dark theme.", "Check contrast on both themes.", "Write the type scale.", "Pin the spacing steps."]),
    session("d2", "Page", "cursor", ["Build the hero with the headline.", "Add the menu section.", "Add the opening hours.", "Add the contact form.", "Wire the form to Netlify.", "Deploy and check the form sends."]),
  ],
  source: SOURCE,
};

const COMMENT = { id: "c1", workKind: "quote", partKey: "design", nodeId: null, sessionKey: null, usedAt: null, snapshot: LONG_PART } as unknown as BuildComment;

const ITEM: LibrarySavedItem = { id: "p1", kind: "part", buildId: "b1", ref: "design", snapshot: LONG_PART as never, sourceVersion: null, note: null, savedAt: new Date(NOW - 300 * 3_600_000).toISOString(), lastUsedAt: new Date(NOW - 48 * 3_600_000).toISOString() };

export function PiecesShot({ place, collapsed, phone }: { place: string | null; collapsed: boolean; phone: boolean }) {
  useEffect(() => {
    if (!collapsed) return;
    document.querySelector<HTMLButtonElement>('[data-testid="piece-view-toggle"]')?.click();
  }, [collapsed, place]);
  const row = savedItemRow(ITEM, new Map(), NOW);
  return (
    <div data-testid="pieces-shot" data-place={place ?? "library"} style={{ width: 876, maxWidth: "100%", background: t.surface }}>
      {place === "comment" ? (
        <MemoryRouter>
          <WorkTile comment={COMMENT} directory={null} slug="cafe-homepage" phone={phone} />
        </MemoryRouter>
      ) : place === "post" ? (
        <MemoryRouter>
          <AttachedStep attachment={{ kind: "piece", key: "p:0", piece: { postId: "p", position: 0, buildId: "b1", nodeId: null, slug: null, builderId: null, badge: "P", place: "Part", snapshot: { type: "part", title: "Design", payload: {} }, origin: null, suggestion: false, size: "part", pieceKey: "design", raw: LONG_PART, buildTitle: "Café homepage" } }} phone={phone} />
        </MemoryRouter>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          <ItemRow row={row} selected={false} usedIn onSelect={none} />
        </ul>
      )}
    </div>
  );
}
