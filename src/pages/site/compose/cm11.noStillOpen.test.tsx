// CM-11, Miles' answer 1: the editor has no still-open mark. Decision 2: nothing is posted when a build is published, and "Help
// requested" shows only where a post exists, so a builder asks for help from the build page's piece menu once the build is posted.
// A tile that still holds an old mark (`is_gap`) says nothing about it, and its menu offers neither marking nor asking.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sandboxListProps } from "@/dev/fixtures/sandbox";
import type { Step } from "@/lib/build/graph";

import { BuildList, type BuildListProps } from "./BuildList";
import { dividers } from "./buildListModel";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const make = (over: Partial<Step> & Pick<Step, "id" | "number" | "text" | "kind">): Step => ({ title: null, defaultTitle: `${over.kind} ${over.number}`, words: 3, model: null, sessionId: null, tool: null, runs: null, uses: [], children: [], ...over });

function list(steps: Step[]) {
  const props: BuildListProps = { ...sandboxListProps("bakery"), steps, dividers: dividers(steps, []), onSelect: vi.fn(), onOpenPrompt: vi.fn(), onEditTile: vi.fn(), results: [], intoResult: new Set() };
  render(
    <MemoryRouter>
      <BuildList {...props} />
    </MemoryRouter>,
  );
}

describe("CM-11: the editor has no still-open mark", () => {
  it.each(["prompt", "manual", "code"] as const)("a %s tile with an old mark says nothing about it, and its menu offers no mark and no Ask for help", async (kind) => {
    list([make({ id: "x1", number: "1", kind, text: "A thing", title: "Named", sessionId: "s1", stillOpen: "The retry logic" })]);
    const card = screen.getAllByTestId("step-card")[0];
    expect(within(card).queryByText("Still open")).toBeNull();
    const trigger = within(card).getByRole("button", { name: /options$/ });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(await screen.findByRole("menuitem", { name: "Rename" })).toBeTruthy();
    for (const gone of [/still open/i, /what's missing/i, /Ask for help/i]) expect(screen.queryByRole("menuitem", { name: gone })).toBeNull();
  });

  it("the window, its words and the part's request row are gone", () => {
    for (const file of ["StillOpenTile.tsx", "OpenRequestDialog.tsx", "openRequestCopy.ts", "AskNextSessionRow.tsx"]) {
      expect(existsSync(resolve(__dirname, file)), file).toBe(false);
    }
  });
});
