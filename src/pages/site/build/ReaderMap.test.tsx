// CA-17 P4, P6, MS-05, MS-13 — the build page's map, rendered with the dev fixture: the canvas in reader mode under a head with no
// maker controls and Fit to screen only when it is wider than the column, a tile opening its window, the phone's stack, and the
// map offered only when the maker shows it.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildStepsFixture, type BuildStepsSample } from "@/dev/fixtures/buildSteps";

import type { BuildStepsView } from "./buildModel";
import ReaderMap from "./ReaderMap";
import { StepsList } from "./BuildSteps";

const REFINED = "/dev/kit/pages/build-steps";

beforeEach(() => {
  window.matchMedia = ((query: string) => ({ matches: query.includes("min-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
});
afterEach(() => vi.restoreAllMocks());

function view(which: BuildStepsSample = "list", over: Partial<BuildStepsView> = {}): BuildStepsView {
  const { title, outcome, ...steps } = buildStepsFixture(which);
  void title;
  void outcome;
  return { ...steps, ...over };
}

function mount(steps: BuildStepsView = view(), { phone = false, onRead = vi.fn() }: { phone?: boolean; onRead?: (id: string) => void } = {}) {
  render(
    <MemoryRouter initialEntries={[REFINED]}>
      <ReaderMap view={steps} announce={vi.fn()} onRead={onRead} phone={phone} />
    </MemoryRouter>,
  );
}

describe("ReaderMap", () => {
  it("draws a box for each session, with a head that has Fit to screen and nothing a maker changes", () => {
    mount();
    expect(screen.getAllByTestId("map-box").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByTestId("map-title").textContent).toMatch(/^\d+ sessions?/);
    // MS-13: the column fits the canvas, so Fit to screen isn't offered; it is when the column is narrower than the minimum canvas.
    expect(screen.queryByRole("button", { name: "Fit to screen" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Map direction" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Map options" })).toBeNull();
    // A reader's head does not say whether it is on the build page: they are reading it there.
    expect(screen.getByTestId("map-sub").textContent).not.toMatch(/build page/);
  });

  it("draws the canvas in reader mode with every placed tile, and a tile opens its Full prompt window", () => {
    const onRead = vi.fn();
    const steps = view();
    mount(steps, { onRead });
    expect(screen.getByTestId("map-canvas").getAttribute("data-mode")).toBe("reader");
    expect(screen.queryByTestId("session-map-drawing")).toBeNull();
    expect(screen.queryByTestId("map-panel")).toBeNull();
    const tiles = screen.getAllByTestId("map-tile");
    expect(tiles.length).toBeGreaterThan(0);
    const first = tiles[0];
    fireEvent.click(within(first).getAllByRole("group")[0]);
    expect(onRead).toHaveBeenCalledWith(first.dataset.tileId);
  });

  it("offers Fit to screen when the map is wider than the column, and fitting scales the canvas to it", () => {
    const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(560);
    mount();
    const fit = screen.getByRole("button", { name: "Fit to screen" });
    expect(fit.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(fit);
    expect(fit.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("map-canvas-fit").style.transform).toMatch(/scale\(0\.8/);
    width.mockRestore();
  });

  it("draws the canvas at the column's width, never past the width the maker set", () => {
    const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(700);
    mount();
    expect(parseFloat(screen.getByTestId("map-canvas").style.width)).toBe(700);
    cleanup();
    width.mockReturnValue(3000);
    mount();
    expect(parseFloat(screen.getByTestId("map-canvas").style.width)).toBeLessThanOrEqual(1600);
    width.mockRestore();
  });

  it("on a phone, the map is the stack: no well, no pinch, no panel of sessions, a tile opens its window", () => {
    const onRead = vi.fn();
    mount(view(), { phone: true, onRead });
    expect(screen.getByTestId("reader-map").hasAttribute("data-phone")).toBe(true);
    expect(screen.getByTestId("map-stack")).toBeTruthy();
    expect(screen.queryByTestId("reader-map-well")).toBeNull();
    expect(screen.queryByTestId("phone-map-session")).toBeNull();
    expect(screen.queryByTestId("map-panel")).toBeNull();
    expect(screen.queryByRole("button", { name: "Fit to screen" })).toBeNull();
    const tile = screen.getAllByTestId("map-tile")[0];
    fireEvent.click(within(tile).getAllByRole("group")[0]);
    expect(onRead).toHaveBeenCalledWith(tile.dataset.tileId);
  });
});

describe("StepsList", () => {
  const list = (over: Partial<BuildStepsView> = {}) =>
    render(
      <MemoryRouter initialEntries={[REFINED]}>
        <StepsList view={view("list", over)} phone={false} announce={() => undefined} />
      </MemoryRouter>,
    );

  it("shows the map when Map is chosen: the column and its canvas", async () => {
    list();
    fireEvent.click(screen.getByRole("button", { name: "Map" }));
    expect(await screen.findByTestId("reader-map")).toBeTruthy();
    expect(screen.getByTestId("map-canvas").getAttribute("data-mode")).toBe("reader");
  });

  it("offers no List and Map switch when the maker has not put the map on the build page", () => {
    list({ mapAvailable: false });
    expect(screen.queryByRole("button", { name: "Map" })).toBeNull();
    expect(screen.queryByTestId("reader-map")).toBeNull();
  });
});
