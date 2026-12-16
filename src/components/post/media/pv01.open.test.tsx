// PV-01 Part 2: a press opens the build's items on the picture pressed; the old grid request still works.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ihtBuild } from "@/dev/fixtures/iht";
import type { GalleryMedia } from "@/lib/build";
import { splitThread } from "@/lib/build/thread";
import { viewerItemsOf } from "@/lib/post/viewerItems";
import type { BuildThreadView } from "@/pages/site/build/buildModel";
import { PostGroup } from "@/pages/site/build/PostGroup";

import { MediaViewerProvider } from "./MediaViewer";
import { drawnRequest } from "./viewerRequest";
import { PostMediaGrid } from "./PostMediaGrid";

// PV-04: the desktop layout draws the build's actions, which read who is signed in.
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: false, user: null }) }));

const HEAD = "8 sessions · 1 agent · 22 steps · 24 Nov–1 Dec";
const thread: BuildThreadView = {
  posts: splitThread(ihtBuild.read.post),
  mediaById: ihtBuild.media,
  srcByPath: new Map(),
  published: null,
  build: { ...ihtBuild.ref, rebuild_count: 0 },
  engagement: { counts: { likes: 0, comments: 0 }, liked: false, saved: false },
  map: { head: HEAD },
};

afterEach(() => cleanup());

describe("opening the build's items", () => {
  it("opens every picture of the build's post on the third when the third is pressed", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <PostGroup thread={thread} phone={false} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const presses = document.querySelectorAll<HTMLButtonElement>("[data-open-viewer]");
    expect(presses).toHaveLength(4);
    fireEvent.click(presses[2]);
    const viewer = screen.getByTestId("media-viewer");
    // Each of the post's grids holds one picture: before PV-01 the viewer opened that one alone, with no counter. PV-04: the
    // desktop layout counts the Map too.
    expect(within(viewer).getByText("3 / 5")).toBeTruthy();
    expect(viewer.querySelector("[data-viewer-media]")?.getAttribute("aria-label")).toContain("The one-page summary");
  });

  it("asks for index 2 of the build's items, the Map last", () => {
    const items = viewerItemsOf(ihtBuild.read.post, ihtBuild.media, { map: { head: HEAD } });
    const drawn = drawnRequest({ build: { ...ihtBuild.ref }, items, index: 2, srcByPath: new Map(), returnTo: null });
    expect(drawn.index).toBe(2);
    expect(drawn.items).toHaveLength(4);
    // The Map (index 4) is not drawn until PV-02 and PV-04: the last picture stands in.
    expect(drawnRequest({ build: { ...ihtBuild.ref }, items, index: 4, srcByPath: new Map(), returnTo: null }).index).toBe(3);
  });

  it("still opens a grid's own pictures where no build is given", () => {
    const media = [...ihtBuild.media.values()].slice(0, 2) as GalleryMedia[];
    const pictures = media.map((one) => ({ type: "postMedia", attrs: { mediaId: one.id, alt: "" } }));
    render(
      <MediaViewerProvider>
        <PostMediaGrid pictures={pictures} mediaById={new Map(media.map((one) => [one.id, one]))} srcByPath={new Map()} />
      </MediaViewerProvider>,
    );
    fireEvent.click(document.querySelectorAll<HTMLButtonElement>("[data-open-viewer]")[1]);
    expect(within(screen.getByTestId("media-viewer")).getByText("2 / 2")).toBeTruthy();
  });
});
