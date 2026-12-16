// PV-03: the Map in the phone viewer. The Map item is the build's own Map, drawn by the page's `renderMap`; its caption is the
// build's head line; it can be pinched and panned, and at rest a vertical swipe moves the track.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ihtBuild } from "@/dev/fixtures/iht";
import { viewerItemsOf } from "@/lib/post/viewerItems";

import { MapTouch } from "./PhoneViewer";
import { MediaViewerProvider, ViewerBuildProvider, useMediaViewer, type ViewerBuildValue } from "./MediaViewer";
import { VIEWER_PHONE } from "./viewerRecipe";

if (typeof window.PointerEvent === "undefined") {
  class PointerEventShim extends MouseEvent {
    pointerType: string;
    pointerId: number;
    constructor(type: string, init: MouseEventInit & { pointerType?: string; pointerId?: number } = {}) {
      super(type, init);
      this.pointerType = init.pointerType ?? "mouse";
      this.pointerId = init.pointerId ?? 1;
    }
  }
  (window as unknown as { PointerEvent: typeof PointerEventShim }).PointerEvent = PointerEventShim;
}

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: false, user: null }) }));

const HEAD = "8 sessions · 1 agent · 22 steps · 24 Nov–1 Dec";
const items = viewerItemsOf(ihtBuild.read.post, ihtBuild.media, { map: { head: HEAD } });
const renderMap = vi.fn(({ phone }: { phone: boolean }) => <div data-testid="the-map" data-phone={String(phone)} style={{ height: 900 }} />);
const value: ViewerBuildValue = { build: { ...ihtBuild.ref }, items, srcByPath: new Map(), renderMap };

function Opener() {
  const open = useMediaViewer();
  return (
    <button type="button" onClick={(event) => open?.({ ...value, index: items.length - 1, returnTo: event.currentTarget, layout: "phone" })}>
      open
    </button>
  );
}

afterEach(() => {
  cleanup();
  renderMap.mockClear();
});

describe("the Map in the phone viewer", () => {
  it("draws the page's own Map as the last item, with the build's head line as its caption", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <ViewerBuildProvider value={value}>
            <MediaViewerProvider>
              <Opener />
            </MediaViewerProvider>
          </ViewerBuildProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByText("open"));
    const viewer = screen.getByTestId("media-viewer");
    const item = viewer.querySelector("[data-viewer-index='4']") as HTMLElement;
    expect(item.getAttribute("data-viewer-item")).toBe("map");
    expect(within(item).getByTestId("the-map").getAttribute("data-phone")).toBe("true");
    expect(within(item).getByText(HEAD)).toBeTruthy();
    // Fitted to the screen's width less twice the side, from the top room.
    const stage = item.querySelector<HTMLElement>("[data-viewer-stage]")!;
    expect([stage.style.left, stage.style.right, stage.style.top]).toEqual([`${VIEWER_PHONE.mapSide}px`, `${VIEWER_PHONE.mapSide}px`, `${VIEWER_PHONE.pictureRoom}px`]);
    // It has the same comment box as a picture (here signed out, so its sign-in).
    expect(within(item).getByText("Sign in to comment")).toBeTruthy();
  });
});

describe("pinching the Map", () => {
  const down = (target: Element, id: number, x: number, y: number) => fireEvent.pointerDown(target, { pointerId: id, clientX: x, clientY: y, pointerType: "touch", button: 0 });
  const move = (target: Element, id: number, x: number, y: number) => fireEvent.pointerMove(target, { pointerId: id, clientX: x, clientY: y, pointerType: "touch" });
  const up = (target: Element, id: number, x: number, y: number) => fireEvent.pointerUp(target, { pointerId: id, clientX: x, clientY: y, pointerType: "touch" });

  it("zooms with two fingers, takes the swipe from the track, and snaps back at rest", () => {
    const claim = vi.fn();
    const outer = vi.fn();
    render(
      <div onPointerDown={outer} onPointerMove={outer}>
        <MapTouch onClaim={claim}>
          <div style={{ height: 900 }} />
        </MapTouch>
      </div>,
    );
    const map = document.querySelector("[data-viewer-map]")!;
    expect(map.getAttribute("data-zoom")).toBe("1");
    down(map, 1, 100, 300);
    expect(outer).toHaveBeenCalledTimes(1); // one finger at rest: the track's swipe
    down(map, 2, 200, 300);
    expect(claim).toHaveBeenCalled();
    expect(outer).toHaveBeenCalledTimes(1); // the second finger is the Map's
    move(map, 2, 300, 300);
    expect(Number(map.getAttribute("data-zoom"))).toBeGreaterThan(1.5);
    up(map, 2, 300, 300);
    up(map, 1, 100, 300);
    expect(Number(map.getAttribute("data-zoom"))).toBeGreaterThan(1.5);
    // Zoomed, one finger pans: the track does not see it.
    outer.mockClear();
    down(map, 3, 100, 300);
    move(map, 3, 120, 320);
    expect(outer).not.toHaveBeenCalled();
    up(map, 3, 120, 320);
  });
});
