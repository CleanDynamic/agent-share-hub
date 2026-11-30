// MS-15 — a dev composer mirror's Map is the map editor, as the composer's is, loaded when the Map is shown; nothing is written.

import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "@/contexts/ThemeContext";
import ReferencesDemo from "@/pages/dev/ReferencesDemo";

// A computer: every min-width query matches, so the editor is not folded to read-only (MS-13).
vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
afterEach(cleanup);

const open = (url: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ThemeProvider>
        <MemoryRouter initialEntries={[url]}>
          <ReferencesDemo fit="content" viewport="desktop" />
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );

describe("useDevMap", () => {
  it("draws the column's head over the map editor, with no panel and no old drawing of sessions", async () => {
    open("/dev/kit/pages/sandbox?build=references&lens=map");
    expect(screen.getByTestId("map-title")).toBeTruthy();
    expect((await screen.findByTestId("map-canvas", undefined, { timeout: 15_000 })).getAttribute("data-mode")).toBe("maker");
    expect(screen.getByTestId("map-toolbar")).toBeTruthy();
    expect(screen.queryByTestId("map-panel")).toBeNull();
    expect(screen.queryByTestId("session-map-drawing")).toBeNull();
  });

  it("draws no map in the List", () => {
    open("/dev/kit/pages/sandbox?build=references");
    expect(screen.queryByTestId("session-map")).toBeNull();
    expect(screen.queryByTestId("map-canvas")).toBeNull();
  });
});
