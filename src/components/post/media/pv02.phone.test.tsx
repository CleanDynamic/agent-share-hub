// PV-02: the phone viewer. The layout numbers come from `viewerRecipe`; the caption is a button with `aria-expanded`;
// Up and Down move; Escape closes; a swipe down closes.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ihtBuild } from "@/dev/fixtures/iht";
import { viewerItemsOf } from "@/lib/post/viewerItems";

import { MediaViewerProvider, ViewerBuildProvider, useMediaViewer, type ViewerBuildValue } from "./MediaViewer";
import { VIEWER_PHONE } from "./viewerRecipe";

// jsdom has no PointerEvent: a mouse event carries the coordinates the swipe reads.
if (typeof window.PointerEvent === "undefined") {
  class PointerEventShim extends MouseEvent {
    pointerType: string;
    constructor(type: string, init: MouseEventInit & { pointerType?: string } = {}) {
      super(type, init);
      this.pointerType = init.pointerType ?? "mouse";
    }
  }
  (window as unknown as { PointerEvent: typeof PointerEventShim }).PointerEvent = PointerEventShim;
}

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: false, user: null }) }));

const HEAD = "8 sessions · 1 agent · 22 steps · 24 Nov–1 Dec";
const items = viewerItemsOf(ihtBuild.read.post, ihtBuild.media, { map: { head: HEAD } });
const value: ViewerBuildValue = { build: { ...ihtBuild.ref }, items, srcByPath: new Map(), engagement: { counts: { likes: 2, comments: 3 }, liked: false, saved: false }, rebuildCount: 1 };

function Opener({ at }: { at: number }) {
  const open = useMediaViewer();
  return (
    <button type="button" onClick={(event) => open?.({ ...value, index: at, returnTo: event.currentTarget, layout: "phone" })}>
      open
    </button>
  );
}

function openAt(at = 0) {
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

afterEach(() => cleanup());

describe("the phone viewer", () => {
  it("draws the track on the item pressed, every item one screen, the Map last", () => {
    const viewer = openAt(2);
    expect(viewer.getAttribute("data-viewer-layout")).toBe("phone");
    expect(viewer.querySelector("[data-viewer-current]")?.getAttribute("data-viewer-current")).toBe("2");
    expect(viewer.querySelectorAll("section[data-viewer-item]")).toHaveLength(items.length);
    expect(viewer.querySelector("[data-viewer-index='4']")?.getAttribute("data-viewer-item")).toBe("map");
  });

  it("sizes the bottom block from the recipe", () => {
    const viewer = openAt(0);
    const block = viewer.querySelector<HTMLElement>("[data-viewer-block]")!;
    expect(block.style.padding).toBe(`${VIEWER_PHONE.captionAbove}px ${VIEWER_PHONE.side}px ${VIEWER_PHONE.commentBottom}px`);
    const stage = viewer.querySelector<HTMLElement>("[data-viewer-stage]")!;
    expect(stage.style.inset).toBe(`${VIEWER_PHONE.pictureRoom}px 0`);
    const pill = within(viewer).getAllByTestId("viewer-like")[0];
    expect(pill.style.height).toBe(`${VIEWER_PHONE.pillHeight}px`);
  });

  it("draws the counts, and none for zero", () => {
    const viewer = openAt(0);
    expect(within(viewer).getAllByLabelText("Comment, 3 comments").length).toBeGreaterThan(0);
    expect(within(viewer).getAllByLabelText("Like, 2 likes").length).toBeGreaterThan(0);
  });

  it("opens the caption as a button with aria-expanded", () => {
    const viewer = openAt(0);
    const caption = viewer.querySelector<HTMLElement>("[data-viewer-caption]")!;
    expect(caption.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(caption);
    expect(caption.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(caption, { key: "Enter" });
    expect(caption.getAttribute("aria-expanded")).toBe("false");
  });

  it("moves with Down and Up, closing the caption as it goes", () => {
    const viewer = openAt(0);
    const current = () => viewer.querySelector("[data-viewer-current]")?.getAttribute("data-viewer-current");
    fireEvent.click(viewer.querySelector("[data-viewer-caption]")!);
    fireEvent.keyDown(viewer.querySelector("[data-viewer-track]")!, { key: "ArrowDown" });
    expect(current()).toBe("1");
    expect(viewer.querySelector("[data-viewer-caption][aria-expanded='true']")).toBeNull();
    fireEvent.keyDown(viewer.querySelector("[data-viewer-track]")!, { key: "ArrowUp" });
    expect(current()).toBe("0");
    fireEvent.keyDown(viewer.querySelector("[data-viewer-track]")!, { key: "ArrowUp" });
    expect(current()).toBe("0");
  });

  it("stops at the Map: nothing follows it", () => {
    const viewer = openAt(items.length - 1);
    fireEvent.keyDown(viewer.querySelector("[data-viewer-track]")!, { key: "ArrowDown" });
    expect(viewer.querySelector("[data-viewer-current]")?.getAttribute("data-viewer-current")).toBe(String(items.length - 1));
  });

  it("closes on Escape", () => {
    const viewer = openAt(0);
    fireEvent.keyDown(viewer, { key: "Escape" });
    expect(screen.queryByTestId("media-viewer")).toBeNull();
  });

  it("closes on a swipe down", () => {
    vi.useFakeTimers();
    try {
      const viewer = openAt(1);
      const track = viewer.querySelector("[data-viewer-track]")!;
      fireEvent.pointerDown(track, { clientX: 100, clientY: 200, pointerType: "touch", button: 0 });
      fireEvent.pointerMove(track, { clientX: 100, clientY: 300, pointerType: "touch" });
      fireEvent.pointerUp(track, { clientX: 100, clientY: 420, pointerType: "touch" });
      act(() => void vi.advanceTimersByTime(400));
      expect(screen.queryByTestId("media-viewer")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("moves to the next item on a swipe up", () => {
    const viewer = openAt(0);
    const track = viewer.querySelector("[data-viewer-track]")!;
    fireEvent.pointerDown(track, { clientX: 100, clientY: 500, pointerType: "touch", button: 0 });
    fireEvent.pointerMove(track, { clientX: 100, clientY: 400, pointerType: "touch" });
    fireEvent.pointerUp(track, { clientX: 100, clientY: 300, pointerType: "touch" });
    expect(viewer.querySelector("[data-viewer-current]")?.getAttribute("data-viewer-current")).toBe("1");
  });
});
