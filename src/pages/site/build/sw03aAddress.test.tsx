// SW-03a P6: `#node-<id>` of a tile inside a group.
//
// The claims: under 1024 the address opens the tile's window (at 900 a window, at 390 the phone sheet), whose footer reads "Back to
// Step 1"; Back opens the group's window; at 1280 the window does not open and the tile is selected, so Details shows it.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { groupedBuild } from "@/dev/fixtures/grouped";
import { stepsViewOf } from "@/pages/dev/ConnectedGrouped";

import { StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";

let width = 1280;
const matches = (query: string): boolean => {
  const min = /min-width:\s*(\d+)px/.exec(query);
  const max = /max-width:\s*(\d+)px/.exec(query);
  return (!min || width >= Number(min[1])) && (!max || width <= Number(max[1]));
};

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: matches(query), media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false }));
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

const { tree, making } = groupedBuild();
/** Step 1.3: the repository sent with Step 1's prompt. */
const TILE = "g3";

function show(at: number) {
  width = at;
  const view: BuildStepsView = { ...stepsViewOf(tree, making), focus: { id: TILE, n: 1 } };
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <StepsList view={view} phone={at < 768} announce={() => undefined} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("SW-03a P6: a tile's address", () => {
  it("at 900 opens the tile's window, its footer reading Back to Step 1", async () => {
    show(900);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByTestId("back-to-step").textContent).toBe("Back to Step 1");
    expect(dialog.textContent).toContain("owner/support-bot");
  });

  it("at 390 opens the tile's window as the phone sheet, with the same Back", async () => {
    show(390);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Back to Step 1" })).toBeTruthy();
  });

  it("Back opens the group's window, which has no Back of its own", async () => {
    show(900);
    const dialog = await screen.findByRole("dialog");
    await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Back to Step 1" })));
    const group = await screen.findByRole("dialog");
    expect(group.textContent).toContain("Plan the ticket router");
    expect(within(group).getByTestId("edge-inputs").textContent).toContain("sent with the prompt");
    expect(within(group).queryByTestId("back-to-step")).toBeNull();
  });

  it("at 1280 opens no window: the tile is selected and Details shows it", async () => {
    show(1280);
    await act(async () => undefined);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByTestId("back-to-step")).toBeNull();
    const selected = [...document.querySelectorAll('[data-selected="true"]')];
    expect(selected.map((element) => element.textContent).join(" ")).toContain("owner/support-bot");
  });
});
