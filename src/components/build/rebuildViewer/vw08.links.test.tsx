// VW-08 Part 1: "Rebuilt from" and a rebuild count off the build page. A press opens the rebuild viewer; it is still a link.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { nestNodes } from "@/lib/build/nodes";
import type { BuildRecord } from "@/lib/build/types";
import { emptyCounts } from "@/lib/social/work";
import { RebuildCount } from "@/components/gallery/RebuildCount";
import { AMARA, PRIYA, build, nodeTypes } from "../../../../e2e/build-page/build";
import { rebuild, rebuildNodes, viewerNodes } from "../../../../e2e/viewers/fixture-viewers";

import { Providers, width } from "../stepViewer/testing";
import "./OnlyRebuildViewer";
import { RebuildLink } from "./RebuildLink";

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

const list = vi.hoisted(() => vi.fn());
vi.mock("@/lib/build/rebuild", async (original) => ({ ...(await original<typeof import("@/lib/build/rebuild")>()), listRebuilds: list }));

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

const where = () => screen.getByTestId("where").textContent;
const draw = (what: React.ReactNode) => {
  width(1440);
  render(<Providers>{what}</Providers>);
};

describe("Rebuilt from", () => {
  it("opens what the rebuild changed, and Escape gives the link the focus", async () => {
    draw(<RebuildLink opens={rebuild.slug} slug={rebuild.slug}>Rebuilt from @amara</RebuildLink>);
    const link = screen.getByRole("link", { name: "Rebuilt from @amara" });
    expect(link.getAttribute("href")).toBe(`/b2/${rebuild.slug}/lineage`);
    fireEvent.click(link);
    fireEvent.keyDown(await screen.findByTestId("rebuild-viewer"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("rebuild-viewer")).toBeNull());
    expect(document.activeElement).toBe(link);
    expect(where()).toBe("/b2/iht");
  });
});

describe("a rebuild count", () => {
  const press = (count: number) => {
    draw(<RebuildCount id={build.id} slug={build.slug} count={count} />);
    fireEvent.click(screen.getByTestId("feed-rebuild-count"));
  };
  it("of one opens that rebuild", async () => {
    list.mockResolvedValue([{ slug: rebuild.slug }]);
    press(1);
    expect(await screen.findByTestId("rebuild-viewer")).toBeTruthy();
    expect(list).toHaveBeenCalledWith(build.id);
  });
  it("of more than one goes to the family", async () => {
    press(3);
    await waitFor(() => expect(where()).toBe(`/b2/${build.slug}/lineage`));
  });
  it("that was out of date goes to the family too", async () => {
    list.mockResolvedValue([]);
    press(1);
    await waitFor(() => expect(where()).toBe(`/b2/${build.slug}/lineage`));
    expect(screen.queryByTestId("rebuild-viewer")).toBeNull();
  });
});
