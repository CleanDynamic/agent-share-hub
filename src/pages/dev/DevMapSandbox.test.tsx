import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { ThemeProvider } from "@/contexts/ThemeContext";
import { MAP_SANDBOX_NAMES } from "@/dev/fixtures/mapSandbox";

import DevMapSandbox, { DEV_MAP_SANDBOX_COPY } from "./DevMapSandbox";

const open = (url: string) =>
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[url]}>
        <DevMapSandbox />
      </MemoryRouter>
    </ThemeProvider>,
  );

describe("/dev/map-sandbox", () => {
  it.each(MAP_SANDBOX_NAMES)("opens on %s", (name) => {
    const { unmount } = open(`/dev/map-sandbox?fixture=${name}`);
    expect((screen.getByTestId("map-sandbox-fixture") as HTMLSelectElement).value).toBe(name);
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
    expect(screen.getByTestId("map-canvas").getAttribute("data-mode")).toBe("maker");
    unmount();
  });

  it("draws the canvas for a reader, at the width asked for", () => {
    open("/dev/map-sandbox?fixture=supportInbox&mode=reader&width=720");
    expect((screen.getByTestId("map-sandbox-mode") as HTMLSelectElement).value).toBe("reader");
    expect(screen.getByTestId("map-canvas").getAttribute("data-mode")).toBe("reader");
    expect(screen.getByTestId("map-canvas").style.width).toBe("720px");
    expect(screen.getAllByTestId("map-tile")).toHaveLength(9);
  });

  it("opens on the support inbox, with its links as sentences and no stored layout", () => {
    open("/dev/map-sandbox");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("9 tiles in 3 sessions, 7 links");
    expect(within(screen.getByTestId("map-sandbox-links")).getByText("Check 6 tests Code 5")).toBeTruthy();
    expect(screen.getByText(DEV_MAP_SANDBOX_COPY.noLayout)).toBeTruthy();
  });

  it("shows the stored layout a fixture has, and a fixture with no links says so", () => {
    const { unmount } = open("/dev/map-sandbox?fixture=removedTile");
    expect(screen.getByTestId("map-sandbox-layout").textContent).toContain('"q-gone"');
    unmount();
    open("/dev/map-sandbox?fixture=noUses");
    expect(screen.getByText(DEV_MAP_SANDBOX_COPY.noLinks)).toBeTruthy();
  });

  it("MS-15: the maker's editor says it has written nothing until a change", () => {
    open("/dev/map-sandbox?fixture=supportInbox");
    expect(screen.getByTestId("map-sandbox-saves").textContent).toBe(DEV_MAP_SANDBOX_COPY.saves(0));
    expect(DEV_MAP_SANDBOX_COPY.saves(1)).toBe("Written once.");
    expect(DEV_MAP_SANDBOX_COPY.saves(3)).toBe("Written 3 times.");
  });

  it("MS-15: mode=page draws the build page's map, read-only, from a saved layout with saved=1", () => {
    open("/dev/map-sandbox?fixture=supportInbox&mode=page&saved=1");
    expect((screen.getByTestId("map-sandbox-mode") as HTMLSelectElement).value).toBe("page");
    expect(screen.getByTestId("reader-map")).toBeTruthy();
    expect(screen.getByTestId("map-canvas").getAttribute("data-mode")).toBe("reader");
    expect(screen.getAllByTestId("map-tile")).toHaveLength(9);
    expect(screen.queryByTestId("map-toolbar")).toBeNull();
    expect(screen.queryByTestId("map-sandbox-saves")).toBeNull();
  });

  it("reads an unknown fixture as the support inbox", () => {
    open("/dev/map-sandbox?fixture=nope");
    expect((screen.getByTestId("map-sandbox-fixture") as HTMLSelectElement).value).toBe("supportInbox");
  });
});
