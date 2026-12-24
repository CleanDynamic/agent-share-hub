// PV-04: the desktop viewer. The arrows hide at the ends; the counter; Left and Right; no Comment in the action bar; the comments
// heading on the caption's left edge; the panel's height eased between two captions' heights.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ihtBuild } from "@/dev/fixtures/iht";
import { viewerItemsOf } from "@/lib/post/viewerItems";

import { MediaViewerProvider, ViewerBuildProvider, useMediaViewer, type ViewerBuildValue } from "./MediaViewer";
import { PANEL, VIEWER_DESKTOP, VIEWER_TIMING } from "./viewerRecipe";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: false, user: null }) }));
const reduced = vi.hoisted(() => ({ value: false }));
vi.mock("@/lib/theme/motion", async (original) => ({ ...(await original<typeof import("@/lib/theme/motion")>()), prefersReducedMotion: () => reduced.value }));

const HEAD = "8 sessions · 1 agent · 22 steps · 24 Nov–1 Dec";
const items = viewerItemsOf(ihtBuild.read.post, ihtBuild.media, { map: { head: HEAD } });
const value: ViewerBuildValue = {
  build: { ...ihtBuild.ref },
  items,
  srcByPath: new Map(),
  engagement: { counts: { likes: 2, comments: 3 }, liked: false, saved: false },
  rebuildCount: 1,
  maker: { name: "Amara Bennett", day: "2 Dec" },
  renderComments: () => (
    <section data-testid="comments">
      <h2>3 comments</h2>
    </section>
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

const current = (viewer: HTMLElement) => viewer.querySelector("[data-viewer-current]")?.getAttribute("data-viewer-current");

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the desktop viewer", () => {
  it("draws the desktop layout: the stage less the panel, the panel at its width and padding", () => {
    const viewer = openAt(0);
    expect(viewer.getAttribute("data-viewer-shape")).toBe("desktop");
    const stage = viewer.querySelector<HTMLElement>("[data-viewer-stage]")!;
    expect(stage.style.right).toBe(`${VIEWER_DESKTOP.panelWidth}px`);
    const panel = viewer.querySelector<HTMLElement>("[data-viewer-panel]")!;
    expect(panel.style.width).toBe(`${VIEWER_DESKTOP.panelWidth}px`);
    expect(panel.style.padding).toBe(`${PANEL.side}px`);
    // jsdom drops a style written with var(); the colours (`t.module`, `t.treeLine`) are checked on the real page by the walk.
  });

  it("says the build, who and when, and which picture; the Map is not a picture", () => {
    const viewer = openAt(1);
    const panel = viewer.querySelector<HTMLElement>("[data-viewer-panel]")!;
    expect(within(panel).getByRole("heading", { name: ihtBuild.ref.title }).style.fontSize).toBe(`${PANEL.identity.titleSize}px`);
    expect(panel.querySelector("[data-viewer-meta]")?.textContent).toBe(`Amara Bennett · 2 Dec · picture 2 of ${items.length - 1}`);
    cleanup();
    expect(openAt(items.length - 1).querySelector("[data-viewer-panel] [data-viewer-meta]")?.textContent).toBe("Amara Bennett · 2 Dec");
  });

  it("hides each arrow at its end", () => {
    const viewer = openAt(0);
    expect(within(viewer).queryByRole("button", { name: "Previous picture" })).toBeNull();
    expect(within(viewer).getByRole("button", { name: "Next picture" })).toBeTruthy();
    cleanup();
    const last = openAt(items.length - 1);
    expect(within(last).getByRole("button", { name: "Previous picture" })).toBeTruthy();
    expect(within(last).queryByRole("button", { name: "Next picture" })).toBeNull();
    expect(last.querySelector("[data-viewer-current]")?.getAttribute("data-viewer-item")).toBe("map");
  });

  it("counts where you are", () => {
    const viewer = openAt(1);
    expect(viewer.querySelector("[data-viewer-count]")?.textContent).toBe(`2 / ${items.length}`);
    fireEvent.click(within(viewer).getByRole("button", { name: "Next picture" }));
    expect(viewer.querySelector("[data-viewer-count]")?.textContent).toBe(`3 / ${items.length}`);
  });

  it("moves with Left and Right, and not while typing", () => {
    const viewer = openAt(1);
    const stage = viewer.querySelector<HTMLElement>("[data-viewer-stage]")!;
    fireEvent.keyDown(stage, { key: "ArrowRight" });
    expect(current(viewer)).toBe("2");
    fireEvent.keyDown(stage, { key: "ArrowLeft" });
    fireEvent.keyDown(stage, { key: "ArrowLeft" });
    expect(current(viewer)).toBe("0");
    fireEvent.keyDown(stage, { key: "ArrowLeft" });
    expect(current(viewer)).toBe("0");
    const field = document.createElement("textarea");
    viewer.querySelector("[data-viewer-panel]")!.appendChild(field);
    fireEvent.keyDown(field, { key: "ArrowRight" });
    expect(current(viewer)).toBe("0");
  });

  it("has Rebuild, Like, Save and Share in the bar, and no Comment", () => {
    const viewer = openAt(0);
    const bar = viewer.querySelector<HTMLElement>("[data-viewer-actions]")!;
    const names = within(bar).getAllByRole("button").map((button) => button.getAttribute("aria-label"));
    expect(names).toEqual(["Rebuild, 1 rebuild", "Like, 2 likes", "Save", "Share"]);
    expect(within(viewer).queryByRole("button", { name: /^Comment/ })).toBeNull();
  });

  it("puts the comments' heading on the caption's left edge", () => {
    // jsdom has no layout: each element's left is the sum of its own and its ancestors' margins and padding, as a browser lays out
    // a block column. The walk measures the real page (film-desktop.spec.ts).
    const viewer = openAt(0);
    const panel = viewer.querySelector<HTMLElement>("[data-viewer-panel]")!;
    const leftOf = (el: HTMLElement) => {
      let x = 0;
      for (let at: HTMLElement | null = el; at && at !== panel; at = at.parentElement) x += (parseFloat(at.style.marginLeft) || 0) + (parseFloat(at.style.paddingLeft) || 0);
      return x;
    };
    const caption = viewer.querySelector<HTMLElement>("[data-viewer-caption]")!;
    const heading = within(viewer.querySelector<HTMLElement>("[data-viewer-comments]")!).getByRole("heading");
    expect(leftOf(heading)).toBe(leftOf(caption));
  });

  it("eases the panel's height from one caption's to the next, the old lines out before the new come in", () => {
    const animate = vi.fn(() => ({ cancel() {}, finished: Promise.resolve() }));
    (Element.prototype as unknown as { animate: unknown }).animate = animate;
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      const lines = this.getAttribute("data-viewer-lines");
      return lines === null ? 0 : 100 + 40 * Number(lines);
    });
    vi.useFakeTimers();
    try {
      const viewer = openAt(0);
      animate.mockClear();
      fireEvent.click(within(viewer).getByRole("button", { name: "Next picture" }));
      const block = viewer.querySelector<HTMLElement>("[data-viewer-panel-lines]")!;
      expect(block.querySelectorAll("[data-viewer-lines]")).toHaveLength(2);
      const calls = animate.mock.calls as unknown as [Keyframe[], KeyframeAnimationOptions][];
      const height = calls.find(([frames]) => "height" in frames[0]);
      expect(height?.[0]).toEqual([{ height: "100px" }, { height: "140px" }]);
      expect(height?.[1].duration).toBe(VIEWER_TIMING.panel);
      const fades = calls.filter(([frames]) => "opacity" in frames[0] && !("transform" in frames[0]));
      expect(fades[0][1].duration).toBe(VIEWER_TIMING.panel / 2);
      expect(fades[1][0]).toEqual([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }]);
      act(() => {
        vi.advanceTimersByTime(VIEWER_TIMING.panel);
      });
      expect(block.querySelectorAll("[data-viewer-lines]")).toHaveLength(1);
    } finally {
      vi.useRealTimers();
      delete (Element.prototype as unknown as { animate?: unknown }).animate;
    }
  });

  it("changes at once under reduced motion", () => {
    reduced.value = true;
    try {
      const viewer = openAt(0);
      fireEvent.click(within(viewer).getByRole("button", { name: "Next picture" }));
      expect(viewer.querySelectorAll("[data-viewer-panel-lines] [data-viewer-lines]")).toHaveLength(1);
      expect(viewer.querySelectorAll("[data-viewer-slide]")).toHaveLength(1);
    } finally {
      reduced.value = false;
    }
  });
});
