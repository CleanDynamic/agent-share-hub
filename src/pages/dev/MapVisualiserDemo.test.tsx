// MV-00: /dev/map-visualiser draws each example build through the build page's Map as main has it (`ReaderMap`).
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ThemeProvider } from "@/contexts/ThemeContext";

import { MAP_VISUALISER_BUILDS, MAP_VISUALISER_NAMES } from "../../../e2e/fixtures/map-visualiser";
import MapVisualiserDemo from "./MapVisualiserDemo";

/** A desktop window: every `min-width` query holds, no `max-width` one does. */
beforeEach(() => {
  window.matchMedia = ((query: string) => ({ matches: !/max-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  delete (window as { matchMedia?: unknown }).matchMedia;
});

const open = (url: string) =>
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[url]}>
        <MapVisualiserDemo />
      </MemoryRouter>
    </ThemeProvider>,
  );

const sessionsOf = (name: (typeof MAP_VISUALISER_NAMES)[number]) => (MAP_VISUALISER_BUILDS[name].build.making.session_order as string[]).length;

describe("/dev/map-visualiser", () => {
  it.each(MAP_VISUALISER_NAMES)("draws %s through the build page's Map", (name) => {
    open(`/dev/map-visualiser?build=${name}`);
    expect((screen.getByTestId("map-visualiser-build") as HTMLSelectElement).value).toBe(name);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(MAP_VISUALISER_BUILDS[name].build.title);
    expect(screen.getByTestId("reader-map")).toBeTruthy();
    expect(screen.getByTestId("map-canvas").getAttribute("data-mode")).toBe("reader");
    expect(new Set(screen.getAllByTestId("map-tile").map((tile) => tile.closest("[data-box-id]")?.getAttribute("data-box-id"))).size).toBeGreaterThanOrEqual(Math.min(2, sessionsOf(name)));
  });

  it("opens on the IHT desk calculator when the build is absent or unknown, and keeps ?shot=", () => {
    const { container } = open("/dev/map-visualiser?build=nope&shot=whole");
    expect((screen.getByTestId("map-visualiser-build") as HTMLSelectElement).value).toBe("iht");
    const main = container.querySelector("main") as HTMLElement;
    expect(main.dataset.build).toBe("iht");
    expect(main.dataset.shot).toBe("whole");
  });

  it.each(MAP_VISUALISER_NAMES)("MV-02: ?shot=map draws %s through MomentMap", (name) => {
    const { container } = open(`/dev/map-visualiser?build=${name}&shot=map`);
    expect(container.querySelector("[data-moment-map]")).toBeTruthy();
    expect(screen.queryByTestId("reader-map")).toBeNull();
    expect(container.querySelectorAll("[data-map-box]").length).toBeGreaterThanOrEqual(2);
  });

  it("changes build from the picker", () => {
    open("/dev/map-visualiser");
    fireEvent.change(screen.getByTestId("map-visualiser-build"), { target: { value: "cli" } });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(MAP_VISUALISER_BUILDS.cli.build.title);
  });
});
