// WD-00 Part 1: /dev/kit/pages/sandbox?build=wd opens every window state of the step window build, and the List without one.
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ThemeProvider } from "@/contexts/ThemeContext";

import WdDemo, { WD_WINDOW_STATES } from "./WdDemo";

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
        <WdDemo viewport="desktop" />
      </MemoryRouter>
    </ThemeProvider>,
  );

describe("/dev/kit/pages/sandbox?build=wd", () => {
  it("draws the build's List with no window", () => {
    open("/dev/kit/pages/sandbox?build=wd");
    expect(screen.getByTestId("wd-list")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([...WD_WINDOW_STATES])("opens %s", (state) => {
    open(`/dev/kit/pages/sandbox?build=wd&window=${state}`);
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("names the reader windows of a file, an agent and a result, which the audit could not open", () => {
    expect(WD_WINDOW_STATES).toEqual(expect.arrayContaining(["file-reader", "agent-reader", "result-reader"]));
    expect(WD_WINDOW_STATES).not.toContain("file-builder");
  });
});
