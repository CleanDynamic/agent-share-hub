// WD-08: the dataset window for readers, in the order of the proposed picture; a private sample is never in the page's text.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { WD_IDS, WD_NAMES, wdBuild } from "@/dev/fixtures/wd";
import { refTo } from "@/lib/build/thread";

import { PartWindow } from "./PartWindow";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => cleanup());

function open(id: string) {
  const { steps, groups } = wdBuild();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PartWindow steps={steps} groups={groups} names={WD_NAMES} open={refTo({ kind: "node", id })} onClose={vi.fn()} onGo={vi.fn()} audience="reader" />
    </QueryClientProvider>,
  );
  return screen.getByTestId("part-window");
}

describe("the dataset reader window (WD-08)", () => {
  it("reads in the picture's order", () => {
    const win = open(WD_IDS.dataset);
    expect(screen.getByTestId("dataset-line").textContent).toBe("Examples · 240 rows · Not shared: customer data");
    expect(screen.getByTestId("dataset-gaps").textContent).toBe("Not recorded: known gaps · Terms not shared");
    const heads = [...win.querySelectorAll("[data-section-head]")].map((el) => el.textContent?.replace(/\s*·.*$/, ""));
    expect(heads.slice(0, 3)).toEqual(["What it is and how it was used", "Structure", "Rebuild and reuse"]);
    expect(screen.getByTestId("structure-line").textContent).toBe("CSV · 240 rows · 4 fields");
    expect(screen.getByTestId("rebuild-terms").textContent).toBe("Not shared");
  });

  it("keeps a private sample out of the page's text", () => {
    const win = open(WD_IDS.dataset);
    expect(screen.getByTestId("sample-hidden").textContent).toBe("Sample rows not published");
    expect(screen.queryByTestId("dataset-sample")).toBeNull();
    expect(win.textContent).not.toContain("App logs me out");
  });
});
