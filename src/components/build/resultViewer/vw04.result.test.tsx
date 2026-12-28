// VW-04: the live result on the example build. Its ways in, the app in its sandbox at two widths, what a site that refuses gets, and the panel.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { emptyCounts } from "@/lib/social/work";
import { N } from "../../../../e2e/build-page/build";
import { LIVE_URL } from "../../../../e2e/viewers/fixture-viewers";

import { cardOf, itemIn, mediaRows, openList, treeOf, viewOf, type Change } from "../pieceViewer/testing";
import { Providers } from "../stepViewer/testing";
import { LOAD_WAIT_MS, LiveStage } from "./LiveStage";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: true, user: { id: "a-reader" } }) }));
vi.mock("@/lib/theme/motion", async (original) => ({ ...(await original<typeof import("@/lib/theme/motion")>()), prefersReducedMotion: () => true }));
const saves = vi.hoisted(() => ({ toggle: vi.fn() }));
vi.mock("@/hooks/useSavedPieces", () => ({ useSavedPieces: () => ({ isSaved: () => false, toggle: saves.toggle }) }));
vi.mock("@/hooks/useBuildComments", async (original) => ({
  ...(await original<typeof import("@/hooks/useBuildComments")>()),
  useCommentPages: () => ({ data: { pages: [{ rows: [], workAvailable: true }] }, isPending: false, isLoading: false, isError: false, hasNextPage: false }),
  usePartCommentCounts: () => ({ data: emptyCounts() }),
}));
const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast, Toaster: () => null }));
vi.mock("@/lib/build/media", async (original) => ({ ...(await original<typeof import("@/lib/build/media")>()), getMediaForBuild: async () => mediaRows }));
vi.mock("@/lib/build/outputSource", async (original) => ({ ...(await original<typeof import("@/lib/build/outputSource")>()), signOutput: async (at: { path: string }) => `https://storage.example/${at.path}` }));

beforeEach(() => {
  Element.prototype.scrollIntoView = () => undefined;
  vi.clearAllMocks();
});
afterEach(async () => {
  vi.useRealTimers();
  cleanup();
  vi.unstubAllEnvs();
  await new Promise((done) => setTimeout(done, 0));
  delete (window as { matchMedia?: unknown }).matchMedia;
});

const card = () => cardOf(N[26]);
async function open(how: { px?: number; change?: Change } = {}) {
  openList(how);
  fireEvent.click(card());
  return screen.findByTestId("result-viewer");
}
const panel = (viewer: HTMLElement) => viewer.querySelector<HTMLElement>("[data-viewer-panel]")!;
const labels = (el: HTMLElement) => [...el.querySelectorAll("[data-viewer-actions] button")].map((button) => button.getAttribute("aria-label") ?? button.textContent).map((said) => said!.split(",")[0]);

describe("the ways in", () => {
  it("is the card, or a plain press on its link; with a modifier key the link is the browser's", async () => {
    openList();
    const link = card().querySelector("a")!;
    fireEvent.click(link, { metaKey: true });
    expect(screen.queryByTestId("result-viewer")).toBeNull();
    fireEvent.click(link);
    expect(await screen.findByTestId("result-viewer")).toBeTruthy();
  });
  it("is not there for a result with no address", () => {
    openList({ change: { [N[26]]: { url: undefined } } });
    fireEvent.click(card());
    expect(screen.queryByTestId("result-viewer")).toBeNull();
  });
});

describe("the stage", () => {
  it("frames the address with scripts and nothing else, on the card's ground until it has loaded", async () => {
    const item = itemIn(await open());
    const frame = item.querySelector("iframe")!;
    expect(frame.getAttribute("src")).toBe(LIVE_URL);
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
    expect(frame.style.opacity).toBe("0");
    fireEvent.load(frame);
    expect(frame.style.opacity).toBe("1");
  });
  it("changes width without loading the app again, by press and by arrow", async () => {
    const viewer = await open();
    const frame = itemIn(viewer).querySelector("iframe")!;
    fireEvent.load(frame);
    const tabs = within(viewer).getAllByRole("tab");
    expect(tabs.map((tab) => [tab.textContent, tab.getAttribute("aria-selected")])).toEqual([["Desktop", "true"], ["Phone", "false"]]);
    fireEvent.click(tabs[1]);
    expect(tabs[1].getAttribute("aria-selected")).toBe("true");
    expect(itemIn(viewer).querySelector("iframe")).toBe(frame);
    expect(frame.style.opacity).toBe("1");
    fireEvent.keyDown(tabs[1], { key: "ArrowLeft" });
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tabs[0]);
  });
  it("starts on Phone on the phone", async () => {
    const viewer = await open({ px: 390 });
    expect(within(viewer).getAllByRole("tab").map((tab) => [tab.textContent, tab.getAttribute("aria-selected")])).toEqual([["Phone", "true"], ["Desktop", "false"]]);
  });
});

describe("a site that refuses", () => {
  const stage = () => render(<Providers><LiveStage url={LIVE_URL} name="The desk" picture={{ bucket: "build-media", path: "desk.png", kind: "image" }} phone={false} /></Providers>);
  it("shows the result's picture and Open in a new tab once it has not loaded, and not once it has", async () => {
    vi.useFakeTimers();
    const { container, unmount } = stage();
    act(() => void vi.advanceTimersByTime(LOAD_WAIT_MS));
    expect(container.querySelector("iframe")).toBeNull();
    const link = within(container).getByRole("link", { name: "Open in a new tab" });
    expect(link.getAttribute("href")).toBe(LIVE_URL);
    expect(link.getAttribute("rel")).toContain("noopener");
    vi.useRealTimers();
    await waitFor(() => expect(container.querySelector("img")?.getAttribute("src")).toContain("desk.png"));
    unmount();
    vi.useFakeTimers();
    const loaded = stage().container;
    fireEvent.load(loaded.querySelector("iframe")!);
    act(() => void vi.advanceTimersByTime(LOAD_WAIT_MS));
    expect(loaded.querySelector("iframe")).toBeTruthy();
  });
});

describe("the panel", () => {
  it("is the build's: the step that deployed it, the title, the host, the summary and four actions", async () => {
    const viewer = await open();
    const from = viewOf(treeOf()).results[0].from;
    const text = panel(viewer).textContent!;
    expect(text).toContain(`Deployed by Step ${from}`);
    expect(panel(viewer).querySelector("[data-viewer-meta]")!.textContent).toBe("Live · desk.example");
    expect(text).toContain("The calculator in daily use on the planning desk");
    await waitFor(() => expect(labels(panel(viewer))).toEqual(["Open", "Copy link", "Rebuild", "Save"]));
    const go = vi.spyOn(window, "open").mockReturnValue(null);
    fireEvent.click(within(panel(viewer)).getByRole("button", { name: "Open" }));
    expect(go).toHaveBeenCalledWith(LIVE_URL, "_blank", "noopener,noreferrer");
    go.mockRestore();
  });
  it("on the phone has Comment, Rebuild, Open and Save", async () => {
    const viewer = await open({ px: 390 });
    await waitFor(() => expect(labels(itemIn(viewer))).toEqual(["Comment", "Rebuild", "Open", "Save"]));
  });
});
