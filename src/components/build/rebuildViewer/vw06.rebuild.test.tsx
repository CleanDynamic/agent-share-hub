// VW-06: the rebuild viewer on the example build's rebuild. Its way in, its items, the two versions, the list, the panel and the phone.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { nestNodes } from "@/lib/build/nodes";
import type { BuildRecord } from "@/lib/build/types";
import { emptyCounts } from "@/lib/social/work";
import { RebuildsPanel } from "@/pages/site/build/RebuildsPanel";
import { AMARA, PRIYA, build, nodeTypes } from "../../../../e2e/build-page/build";
import { CHANGED, rebuild, rebuildNodes, viewerNodes } from "../../../../e2e/viewers/fixture-viewers";

import { current, itemIn, keys } from "../pieceViewer/testing";
import { Providers, width } from "../stepViewer/testing";
import "./BuildRebuildViewer";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: true, user: { id: "a-reader" } }) }));
vi.mock("@/lib/theme/motion", async (original) => ({ ...(await original<typeof import("@/lib/theme/motion")>()), prefersReducedMotion: () => true }));
vi.mock("@/hooks/useBuildComments", async (original) => ({
  ...(await original<typeof import("@/hooks/useBuildComments")>()),
  useCommentPages: () => ({ data: { pages: [{ rows: [], workAvailable: true }] }, isPending: false, isLoading: false, isError: false, hasNextPage: false }),
  usePartCommentCounts: () => ({ data: emptyCounts() }),
}));
vi.mock("@/hooks/useEngagement", () => ({ useEngagement: () => ({ counts: {}, liked: new Set(), saved: new Set(), loaded: true }) }));
const reads = vi.hoisted(() => ({ source: null as unknown, rebuild: null as unknown }));
vi.mock("@/lib/build/builds", async (original) => ({ ...(await original<typeof import("@/lib/build/builds")>()), getBuild: async () => reads.source }));
vi.mock("@/lib/build/readTogether", () => ({ readBuildTogether: async () => ({ record: reads.rebuild }) }));
vi.mock("@/lib/build/media", async (original) => ({ ...(await original<typeof import("@/lib/build/media")>()), getMediaForBuild: async () => [] }));

type Nodes = readonly { id: string }[];
const recordOf = (header: unknown, nodes: Nodes, maker: { username: string; display_name: string }): BuildRecord => ({ build: header, tree: nestNodes(nodes as never), tray: [], events: [], nodeTypes, maker: { username: maker.username, displayName: maker.display_name, avatarUrl: null } }) as never;

beforeEach(() => {
  Element.prototype.scrollIntoView = () => undefined;
  reads.source = recordOf(build, viewerNodes as Nodes, AMARA as never);
  reads.rebuild = recordOf(rebuild, rebuildNodes as Nodes, PRIYA as never);
});
afterEach(async () => {
  cleanup();
  await new Promise((done) => setTimeout(done, 0));
  delete (window as { matchMedia?: unknown }).matchMedia;
});

const mount = (px = 1440) => {
  width(px);
  render(
    <Providers>
      <RebuildsPanel sourceSlug={build.slug} rebuilds={[{ id: rebuild.id, slug: rebuild.slug, title: rebuild.title, handle: "priya", note: null, delta: null }]} />
    </Providers>,
  );
  return screen.getByTestId("build-rebuild-title");
};
async function open(px = 1440) {
  fireEvent.click(mount(px));
  return screen.findByTestId("rebuild-viewer");
}
const panelOf = (viewer: HTMLElement) => viewer.querySelector<HTMLElement>("[data-viewer-panel]")!;
const version = (viewer: HTMLElement, name: string) => itemIn(viewer).querySelector<HTMLElement>(`[data-version="${name}"]`)!;

describe("the way in", () => {
  it("a rebuild's title opens it; Escape closes it and the title has focus again", async () => {
    const link = mount();
    fireEvent.click(link);
    const viewer = await screen.findByTestId("rebuild-viewer");
    fireEvent.keyDown(viewer, { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("rebuild-viewer")).toBeNull());
    expect(document.activeElement).toBe(link);
    expect(screen.getByTestId("where").textContent).toBe("/b2/iht");
  });
  it("a press with a modifier stays the browser's", () => {
    const link = mount();
    expect(link.getAttribute("href")).toBe(`/b2/${rebuild.slug}`);
    fireEvent.click(link, { ctrlKey: true });
    expect(screen.queryByTestId("rebuild-viewer")).toBeNull();
  });
  it("follows the link when the original can't be read, or nothing changed", async () => {
    reads.source = null;
    fireEvent.click(mount());
    await waitFor(() => expect(screen.getByTestId("where").textContent).toBe(`/b2/${rebuild.slug}`));
    expect(screen.queryByTestId("rebuild-viewer")).toBeNull();
  });
});

describe("the items", () => {
  it("are the changed steps only, in step order", async () => {
    const viewer = await open();
    for (const [at, change] of CHANGED.entries()) {
      if (at > 0) keys(viewer, "ArrowRight");
      await waitFor(() => expect(current(viewer).dataset.itemId).toBe(change.node));
    }
    expect(viewer.querySelector("[data-viewer-next]")).toBeNull();
  });
  it("each version is named and marked against the other", async () => {
    const viewer = await open();
    expect(within(version(viewer, "original")).getByRole("heading").textContent).toBe("Original · @amara");
    expect(within(version(viewer, "rebuild")).getByRole("heading").textContent).toBe("Rebuild · @priya");
    expect(version(viewer, "rebuild").querySelector("ins")!.textContent).toMatch(/file,|Excel/);
    expect(version(viewer, "original").querySelector("ins")).toBeNull();
    expect(version(viewer, "original").querySelector("del")).toBeTruthy();
  });
  it("a pair made by place alone says so", async () => {
    const lone = (id: string, title: string, text: string) => [{ id, build_id: "b", parent_id: null, position: 0, type: "prompt", title, note: null, payload: { text }, source_ref: null, is_gap: false }];
    reads.source = recordOf(build, lone("a", "One", "One thing"), AMARA as never);
    reads.rebuild = recordOf(rebuild, lone("b", "Another", "Quite another"), PRIYA as never);
    const viewer = await open();
    expect(version(viewer, "rebuild").textContent).toContain("Not sure it is the same step");
  });
});

describe("the panel", () => {
  it("says whose it is, how much changed and why, once", async () => {
    const panel = panelOf(await open());
    expect(panel.textContent).toContain("Rebuilt from @amara's build");
    expect(within(panel).getAllByText(rebuild.title)).toHaveLength(1);
    expect(panel.textContent).toMatch(/Priya Shah · 9 Dec · 3 of \d+ steps changed/);
    expect(panel.textContent).toContain(rebuild.rebuild_note);
    expect([...panel.querySelectorAll("[data-viewer-actions] button")].map((button) => button.getAttribute("aria-label"))).toEqual(["Open", "Compare", "Save", "Share"]);
    expect(within(panel).getByRole("textbox", { name: "Comment on the rebuild" })).toBeTruthy();
  });
  it("lists the changes with the one on the stage marked, and a press goes to one", async () => {
    const viewer = await open();
    const rows = () => [...panelOf(viewer).querySelectorAll("[data-viewer-list] li")];
    const marked = () => rows().map((row) => row.getAttribute("aria-current") === "true");
    expect(marked()).toEqual([true, false, false]);
    fireEvent.click(within(rows()[2] as HTMLElement).getByRole("button"));
    await waitFor(() => expect(current(viewer).dataset.itemId).toBe(CHANGED[2].node));
    await waitFor(() => expect(marked()).toEqual([false, false, true]));
  });
  it("Compare goes to the whole of both builds", async () => {
    const panel = panelOf(await open());
    fireEvent.click(within(panel).getByRole("button", { name: "Compare" }));
    await waitFor(() => expect(screen.getByTestId("where").textContent).toBe(`/b2/${build.slug}/compare/${rebuild.slug}`));
    await waitFor(() => expect(screen.queryByTestId("rebuild-viewer")).toBeNull());
  });
});

describe("the phone", () => {
  it("opens on Rebuild, with Original a tab away, and the four pills", async () => {
    const viewer = await open(390);
    const tabs = within(itemIn(viewer)).getAllByRole("tab");
    expect(tabs.map((tab) => [tab.textContent, tab.getAttribute("aria-selected")])).toEqual([["Original", "false"], ["Rebuild", "true"]]);
    fireEvent.click(tabs[0]);
    expect(version(viewer, "original").hasAttribute("inert")).toBe(false);
    expect([...itemIn(viewer).querySelectorAll("[data-viewer-actions] button")].map((button) => button.getAttribute("aria-label"))).toEqual(["Comment", "Open", "Compare", "Save"]);
    expect(viewer.querySelector('[aria-label="Comment on the rebuild"], [placeholder="Comment on the rebuild"]')).toBeTruthy();
  });
});
