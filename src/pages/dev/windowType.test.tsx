// WD-02 (A-17, A-19): a step window uses at most six text styles and never weight 600. The census walks the dev kit's
// windows at desktop width.
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ThemeProvider } from "@/contexts/ThemeContext";
import { textStylesIn } from "@/lib/theme/textCensus";

import { WD_WINDOW_STATES, WdWindow } from "./WdDemo";

beforeEach(() => {
  window.matchMedia = ((query: string) => ({ matches: !/max-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  delete (window as { matchMedia?: unknown }).matchMedia;
});

describe("WD-02: the text-style census", () => {
  it.each(WD_WINDOW_STATES)("%s: no more than six styles, none at weight 600", (state) => {
    render(
      <ThemeProvider>
        <MemoryRouter>
          <WdWindow state={state} />
        </MemoryRouter>
      </ThemeProvider>,
    );
    const styles = textStylesIn(screen.getByRole("dialog"));
    const report = styles.map((s) => `${s.key} (${s.sample})`).join("\n");
    expect(styles.filter((s) => s.weight === "600" || s.weight === "700"), report).toEqual([]);
    expect(styles.length, report).toBeLessThanOrEqual(6);
  });
});

describe("WD-02: controls", () => {
  it("a field, a text box and a button in a window are 32 high at desktop width, with the 6px control radius", async () => {
    const { fieldStyle, areaStyle } = await import("@/pages/site/compose/modalRecipes");
    expect(fieldStyle(false).height).toBe(32);
    expect(fieldStyle(true).height).toBe(44);
    expect(fieldStyle(false).borderRadius).toBe("var(--r-control)");
    expect(areaStyle(false, 3).borderRadius).toBe("var(--r-control)");
    render(
      <ThemeProvider>
        <MemoryRouter>
          <WdWindow state="dataset-new" />
        </MemoryRouter>
      </ThemeProvider>,
    );
    const dialog = screen.getByRole("dialog");
    const inputs = Array.from(dialog.querySelectorAll<HTMLElement>("input:not([type=file]):not([type=hidden]):not([type=checkbox]):not([type=radio])"));
    expect(inputs.length).toBeGreaterThan(0);
    for (const input of inputs) expect(input.style.height, input.outerHTML.slice(0, 80)).toBe("32px");
    for (const button of dialog.querySelectorAll<HTMLElement>("button[data-variant]")) {
      expect(button.style.height).toBe("32px");
      expect(button.style.borderRadius).toBe("var(--r-control)");
    }
  });
});
