// PV-07 Part 1: the viewer's words. They come from `VIEWER_COPY`; no label is said twice on one screen.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ihtBuild } from "@/dev/fixtures/iht";
import { viewerItemsOf } from "@/lib/post/viewerItems";

import { MediaViewerProvider, ViewerBuildProvider, useMediaViewer, type ViewerBuildValue } from "./MediaViewer";
import { VIEWER_COPY, actionName, viewerCounter } from "./viewerCopy";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: false, user: null }) }));

const HEAD = "8 sessions · 1 agent · 22 steps · 24 Nov–1 Dec";
const items = viewerItemsOf(ihtBuild.read.post, ihtBuild.media, { map: { head: HEAD } });
const value: ViewerBuildValue = {
  build: { ...ihtBuild.ref },
  items,
  srcByPath: new Map(),
  engagement: { counts: { likes: 2, comments: 3 }, liked: false, saved: false },
  rebuildCount: 1,
  byline: <span data-testid="byline">Amara</span>,
  renderComments: () => <section data-testid="comments">3 comments</section>,
  renderMap: () => <div data-testid="map" />,
};

function Opener({ layout, at }: { layout: "phone" | "desktop"; at: number }) {
  const open = useMediaViewer();
  return (
    <button type="button" onClick={(event) => open?.({ ...value, index: at, returnTo: event.currentTarget, layout })}>
      open
    </button>
  );
}

function openAs(layout: "phone" | "desktop", at = 0) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ViewerBuildProvider value={value}>
          <MediaViewerProvider>
            <Opener layout={layout} at={at} />
          </MediaViewerProvider>
        </ViewerBuildProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByText("open"));
  return screen.getByTestId("media-viewer");
}

afterEach(cleanup);

describe("the viewer's words", () => {
  it("name an action with its count, and only the count there is", () => {
    expect(actionName(VIEWER_COPY.comment, 3, VIEWER_COPY.nouns.comment)).toBe("Comment, 3 comments");
    expect(actionName(VIEWER_COPY.rebuild, 1, VIEWER_COPY.nouns.rebuild)).toBe("Rebuild, 1 rebuild");
    expect(actionName(VIEWER_COPY.like, 0, VIEWER_COPY.nouns.like)).toBe("Like");
    expect(actionName(VIEWER_COPY.save, null, undefined)).toBe("Save");
    expect(viewerCounter(1, 5)).toBe("2 / 5");
  });

  it("are in sentence case with no em dash", () => {
    const words = (Object.values(VIEWER_COPY) as unknown[]).filter((one): one is string => typeof one === "string");
    for (const word of words) {
      expect(word).not.toMatch(/—/);
      if (word) expect(word.charAt(0)).toBe(word.charAt(0).toUpperCase());
    }
  });

  it("have a Comment button on the phone, named with its count, and none on desktop beside the comments", () => {
    // Each item holds its own block; the ones off screen are inert, so only the item on screen is heard.
    const phone = openAs("phone");
    const shown = phone.querySelector<HTMLElement>("section[data-viewer-item]:not([inert])") as HTMLElement;
    expect(within(shown).getByRole("button", { name: "Comment, 3 comments" })).toBeTruthy();
    cleanup();
    const desktop = openAs("desktop");
    expect(within(desktop).queryByRole("button", { name: /^Comment/ })).toBeNull();
    expect(within(desktop).getByTestId("comments")).toBeTruthy();
  });

  it("have no byline on the phone, where one picture was opened, and one in the desktop panel", () => {
    expect(within(openAs("phone")).queryByTestId("byline")).toBeNull();
    cleanup();
    expect(within(openAs("desktop")).getByTestId("byline")).toBeTruthy();
  });

  it("title the dialog, and never say the build's title and its head line together", () => {
    for (const layout of ["phone", "desktop"] as const) {
      const viewer = openAs(layout, items.length - 1);
      expect(screen.getByRole("dialog", { name: VIEWER_COPY.title })).toBeTruthy();
      const text = viewer.textContent ?? "";
      expect(text.includes(HEAD) && text.includes(ihtBuild.ref.title)).toBe(false);
      cleanup();
    }
  });
});
