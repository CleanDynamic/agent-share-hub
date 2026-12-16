// PV-05: the live Map in the desktop viewer. The Map card's place comes from the recipe; while focus is inside the Map the
// viewer's Left and Right leave the arrow keys to it; a step's window opens on a layer above the viewer's.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ihtBuild } from "@/dev/fixtures/iht";
import { viewerItemsOf } from "@/lib/post/viewerItems";
import { LAYER } from "@/pages/site/compose/layers";

import { keyIsElsewhere } from "./DesktopViewer";
import { MediaViewerProvider, ViewerBuildProvider, useMediaViewer, type ViewerBuildValue } from "./MediaViewer";
import { VIEWER_DESKTOP } from "./viewerRecipe";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: false, user: null }) }));

const HEAD = "8 sessions · 1 agent · 22 steps · 24 Nov–1 Dec";
const items = viewerItemsOf(ihtBuild.read.post, ihtBuild.media, { map: { head: HEAD } });
const MAP = items.length - 1;
const value: ViewerBuildValue = {
  build: { ...ihtBuild.ref },
  items,
  srcByPath: new Map(),
  engagement: { counts: { likes: 2, comments: 3 }, liked: false, saved: false },
  rebuildCount: 1,
  renderMap: ({ phone }) => (
    <div data-testid="the-map" data-phone={String(phone)}>
      <button type="button">Expand all</button>
      <div tabIndex={0} data-testid="tile">
        Desk voice
      </div>
    </div>
  ),
};

function Opener({ at }: { at: number }) {
  const open = useMediaViewer();
  return (
    <button type="button" onClick={(event) => open?.({ ...value, index: at, returnTo: event.currentTarget, layout: "desktop" })}>
      open
    </button>
  );
}

function openAt(at: number) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ViewerBuildProvider value={value}>
          <MediaViewerProvider>
            <Opener at={at} />
          </MediaViewerProvider>
        </ViewerBuildProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByText("open"));
  return screen.getByTestId("media-viewer");
}

const current = (viewer: HTMLElement) => viewer.querySelector("[data-viewer-current]")?.getAttribute("data-viewer-current");

afterEach(() => cleanup());

describe("the Map in the desktop viewer", () => {
  it("draws the page's Map, the desktop one, on a card in the stage at the recipe's place, scrolling inside", () => {
    const viewer = openAt(MAP);
    const card = viewer.querySelector<HTMLElement>("[data-viewer-map]")!;
    expect(within(card).getByTestId("the-map").getAttribute("data-phone")).toBe("false");
    expect(card.style.top).toBe(`${VIEWER_DESKTOP.mapTop}px`);
    expect(card.style.bottom).toBe(`${VIEWER_DESKTOP.mapBottom}px`);
    expect(card.style.left).toBe(`${VIEWER_DESKTOP.mapSide}px`);
    expect(card.style.right).toBe(`${VIEWER_DESKTOP.mapSide}px`);
    expect(card.style.overflow).toBe("auto");
    // The panel's caption is the build's head line.
    expect(viewer.querySelector("[data-viewer-panel] [data-viewer-caption]")?.textContent).toBe(HEAD);
  });

  it("leaves the arrow keys to the Map while focus is inside it", () => {
    const viewer = openAt(MAP);
    const tile = within(viewer).getByTestId("tile");
    fireEvent.keyDown(tile, { key: "ArrowLeft" });
    expect(current(viewer)).toBe(String(MAP));
    fireEvent.keyDown(viewer.querySelector("[data-viewer-stage]")!, { key: "ArrowLeft" });
    expect(current(viewer)).toBe(String(MAP - 1));
    expect(keyIsElsewhere(tile)).toBe(true);
  });

  it("opens a step's window on a layer above the viewer's", () => {
    const viewer = openAt(MAP);
    const viewerLayer = Number(viewer.style.zIndex);
    expect(viewerLayer).toBe(60);
    // `FullPromptWindow` and `PartWindow` both open at `LAYER.promptWindow`, above the viewer. Their scrim, one below it, is on the
    // viewer's layer and is drawn after it (a later portal), so it covers the viewer too.
    expect(LAYER.promptWindow).toBeGreaterThan(viewerLayer);
    expect(LAYER.promptWindow - 1).toBeGreaterThanOrEqual(viewerLayer);
  });
});
