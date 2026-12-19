// CS-13: a saved step, part or session is drawn as the shared tile from its snapshot, a saved build as the build card, each with a
// link to its address; a saved build whose steps changed after the save says Edited; a piece whose source is gone says so and still
// shows what was saved.

import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { LibrarySavedItem } from "@/lib/library/savedItems";
import type { GalleryBuild } from "@/lib/build/gallery";

import { STATE_WORD, savedBuildRow, savedItemRow, tileOf } from "./libraryModel";
import { ItemRow } from "./LibraryView";

const NOW = Date.parse("2026-12-03T12:00:00Z");

const item = (over: Partial<LibrarySavedItem> = {}): LibrarySavedItem => ({
  id: "si-1",
  kind: "step",
  buildId: "b1",
  ref: "n1",
  snapshot: { type: "prompt", title: "Write the Tailwind 4 config", payload: { text: "Set up Tailwind 4 with the Vite plugin.", model: "Sonnet 5.5" }, source: { buildTitle: "Café homepage", buildSlug: "cafe" } },
  sourceVersion: null,
  note: null,
  savedAt: "2026-12-01T00:00:00Z",
  lastUsedAt: "2026-12-02T00:00:00Z",
  ...over,
});

describe("tileOf", () => {
  it("draws a step from its snapshot: its words, its model, and the address of the step", () => {
    const tile = tileOf(item());
    expect(tile?.piece).toEqual({ kind: "step", id: "n1" });
    expect(tile?.saved).toMatchObject({ type: "prompt", title: "Write the Tailwind 4 config", payload: { text: "Set up Tailwind 4 with the Vite plugin.", model: "Sonnet 5.5" } });
    expect(tile?.from).toBe("Café homepage");
    expect(tile?.href).toBe("/b2/cafe#node-n1");
  });

  it("draws a part and a session from what was saved: the whole copy goes to PieceView, nothing is cut down here", () => {
    const children = [{ id: "c1", type: "prompt", title: "Theme", note: null, payload: { text: "Set the tokens" }, children: [] }, { id: "c2", type: "prompt", title: "Layout", note: null, payload: {}, children: [] }];
    const part = tileOf(item({ kind: "part", ref: "p1", snapshot: { type: "part", title: "Design", payload: {}, children, source: { buildSlug: "cafe" } } }));
    expect(part).toMatchObject({ piece: { kind: "part", key: "p1" }, fromCopy: true });
    expect((part?.saved as { children: unknown[] }).children).toHaveLength(2);
    const nodes = [{ id: "n1", type: "prompt", title: null, note: null, payload: { text: "Start with the theme tokens" }, children: [] }];
    const session = tileOf(item({ kind: "session", ref: "s1", snapshot: { title: "Theme, then page", model: "Opus 5.5", prompts: [{ text: "Start with the theme tokens" }], nodes, source: { buildSlug: "cafe" } } }));
    expect(session?.piece).toEqual({ kind: "session", key: "s1" });
    expect((session?.saved as { nodes: unknown[] }).nodes).toHaveLength(1);
    expect(session?.href).toContain("/b2/cafe");
  });

  it("has no tile for a request, a filter set or a topic", () => {
    expect(tileOf(item({ kind: "request" }))).toBeUndefined();
    expect(tileOf(item({ kind: "filter_set" }))).toBeUndefined();
  });

  it("has no address when the build is not known", () => {
    expect(tileOf(item({ snapshot: { type: "prompt", title: "T", payload: {}, source: {} } }))?.href).toBeNull();
  });
});

describe("saved rows", () => {
  const build = { id: "b1", slug: "bakery", title: "Bakery homepage", outcome: "A one-page site", shape: "app" } as unknown as GalleryBuild;

  it("a saved build is a card linking to the build, and is Edited when its steps changed after it was saved", () => {
    expect(savedBuildRow({ savedAt: "2026-12-01T00:00:00Z", build }, NOW).card).toEqual({ title: "Bakery homepage", outcome: "A one-page site", href: "/b2/bakery" });
    expect(savedBuildRow({ savedAt: "2026-12-01T00:00:00Z", build }, NOW).state).toBe("same");
    expect(savedBuildRow({ savedAt: "2026-12-01T00:00:00Z", build }, NOW, true).state).toBe("edited");
  });

  it("a saved piece whose source is gone says No longer in the build and still has its tile", () => {
    const row = savedItemRow(item(), new Map(), NOW, new Map([["si-1", { state: "removed" as const, version: null }]]));
    expect(STATE_WORD[row.state]).toBe("No longer in the build");
    expect(JSON.stringify(row.tile?.saved)).toContain("Tailwind 4");
  });
});

describe("LC-08 (R1): the facts line under a saved build", () => {
  it("says the build's type once: the card's foot says it, so the line under it starts at what happened to it", () => {
    const build = { id: "b1", slug: "bakery", title: "Bakery homepage", outcome: "A one-page site", shape: "app" } as unknown as GalleryBuild;
    const row = savedBuildRow({ savedAt: "2026-12-01T00:00:00Z", build }, NOW, true);
    render(
      <MemoryRouter>
        <ItemRow row={row} selected={false} usedIn onSelect={() => undefined} />
      </MemoryRouter>,
    );
    const li = screen.getByTestId("library-row");
    expect(within(screen.getByTestId("library-build-card")).getByText(row.type)).toBeTruthy();
    expect(li.textContent?.split(row.type).length).toBe(2);
    expect(li.textContent).toContain(STATE_WORD.edited);
  });
});
