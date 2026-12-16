// PV-06: every page opens the picture viewer. A card's press opens at once on the card's own pictures, in the build's order, and
// reads nothing before the press; a topic's pictures are its own items, with no Map unless it attaches one build.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PicturesBlock, attachedBuildOf } from "@/components/post/PostCard";
import type { CardAttachment } from "@/components/post/postCardModel";
import { ihtBuild } from "@/dev/fixtures/iht";
import { splitThread } from "@/lib/build/thread";

import { BuildViewerScope } from "./BuildViewerScope";
import { PostMediaGrid } from "./PostMediaGrid";
import { PostThread } from "../PostThread";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: false, user: null }) }));
const reads = vi.hoisted(() => ({ record: vi.fn(), thread: vi.fn(), files: vi.fn() }));
vi.mock("@/lib/build", async (original) => ({
  ...(await original<typeof import("@/lib/build")>()),
  getBuildBySlug: (...args: unknown[]) => reads.record(...args),
  getThreadMedia: (...args: unknown[]) => reads.thread(...args),
  getMediaForBuild: (...args: unknown[]) => reads.files(...args),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const wrap = (node: React.ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{node}</MemoryRouter>
  </QueryClientProvider>
);

function card() {
  return render(
    wrap(
      <BuildViewerScope build={{ ...ihtBuild.ref, rebuild_count: 0, published_at: null }} posts={splitThread(ihtBuild.read.post)} mediaById={ihtBuild.media} srcByPath={new Map()}>
        <PostThread posts={splitThread(ihtBuild.read.post)} mediaById={ihtBuild.media} srcByPath={new Map()} mode="open" />
      </BuildViewerScope>,
    ),
  );
}

describe("a card opens the build's viewer", () => {
  it("reads nothing before a press, opens at once on the pressed picture, and keeps the pictures when the reads fail", async () => {
    reads.record.mockRejectedValue(new Error("no"));
    reads.thread.mockRejectedValue(new Error("no"));
    reads.files.mockRejectedValue(new Error("no"));
    card();
    expect(reads.record).not.toHaveBeenCalled();
    const presses = document.querySelectorAll<HTMLButtonElement>("[data-open-viewer]");
    expect(presses.length).toBeGreaterThan(2);
    fireEvent.click(presses[2]);
    const viewer = screen.getByTestId("media-viewer");
    expect(viewer.querySelector("[data-viewer-count]")?.textContent).toMatch(/^3 \/ /);
    await waitFor(() => expect(reads.record).toHaveBeenCalledWith(ihtBuild.ref.slug));
    // No Map, and no error text, when the build could not be read.
    expect(viewer.querySelector("[data-viewer-map]")).toBeNull();
    expect(within(viewer).queryByText(/error|failed|wrong/i)).toBeNull();
    expect(viewer.querySelector("[data-viewer-count]")?.textContent).toMatch(/^3 \/ /);
  });
});

describe("a topic's own pictures", () => {
  const picture = (key: string): Extract<CardAttachment, { kind: "picture" }> => ({ kind: "picture", key, path: `p/${key}.png`, mediaKind: "image", src: `https://signed.test/${key}.png` });
  const withBuild = (to: string | null): CardAttachment => ({ kind: "build", key: "b", title: "Resume screener", harness: null, steps: 1, sessions: 1, tiles: [], to });

  it("are its items alone: no Map, no actions, no comment box", () => {
    render(wrap(<PicturesBlock pictures={[picture("a"), picture("b")]} />));
    fireEvent.click(document.querySelectorAll<HTMLButtonElement>("[data-open-viewer]")[1]);
    const viewer = screen.getByTestId("media-viewer");
    expect(viewer.querySelector("[data-viewer-count]")?.textContent).toBe("2 / 2");
    expect(viewer.querySelector("[data-viewer-actions]")).toBeNull();
    expect(viewer.querySelector("[data-viewer-map]")).toBeNull();
  });

  it("find the one build the post attaches, by its link, and none otherwise", () => {
    expect(attachedBuildOf([picture("a"), withBuild("/b2/resume-screener")])).toEqual({ slug: "resume-screener", title: "Resume screener" });
    expect(attachedBuildOf([picture("a")])).toBeNull();
    expect(attachedBuildOf([withBuild(null)])).toBeNull();
    expect(attachedBuildOf([withBuild("/b2/a"), { ...withBuild("/b2/b"), key: "c" }])).toBeNull();
  });

  it("read only the attached build's record and files, not its thread, once opened", async () => {
    reads.record.mockResolvedValue(null);
    reads.files.mockResolvedValue([]);
    render(wrap(<PicturesBlock pictures={[picture("a")]} build={{ slug: "resume-screener", title: "Resume screener" }} />));
    expect(reads.record).not.toHaveBeenCalled();
    fireEvent.click(document.querySelector<HTMLButtonElement>("[data-open-viewer]")!);
    await waitFor(() => expect(reads.record).toHaveBeenCalledWith("resume-screener"));
    expect(reads.thread).not.toHaveBeenCalled();
  });
});

it("PostMediaGrid still draws no opener without a provider", () => {
  render(<PostMediaGrid pictures={[]} mediaById={new Map()} srcByPath={new Map()} />);
  expect(document.querySelector("[data-open-viewer]")).toBeNull();
});
