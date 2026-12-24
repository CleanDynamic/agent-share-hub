// TR-08: a Check and its commands, on the CLI build under the tile rule.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import type { BuildNode } from "@/lib/build/types";

import { NeedPanel, StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { readerViewOf } from "./readerView";

const { build, nodes } = MAP_VISUALISER_BUILDS["cli-plain"];
const rows = nodes as unknown as BuildNode[];
const check = rows.find((row) => (row.payload as { tried_with?: unknown }).tried_with) as BuildNode;
const [first, second] = (check.payload as { tried_with: string[] }).tried_with;

let width = 1280;
beforeEach(() => {
  width = 1280;
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    return { matches: (!min || width >= Number(min[1])) && (!max || width <= Number(max[1])), media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false };
  });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const show = (of: BuildNode[], focus: string) => {
  const reader = readerViewOf({ making: build.making as unknown as Making as never }, nestNodes(of), new Map())!;
  const view = { ...reader, tree: nestNodes(of), groups: reader.map.groups ?? [], onCopy: async () => true, focus: { id: focus, n: 1 } } as unknown as BuildStepsView;
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><StepsList view={view} phone={false} announce={() => undefined} /></MemoryRouter></QueryClientProvider>);
};
/** Narrow screens open an addressed piece in its own window. */
const opened = async (of: BuildNode[], id: string) => {
  width = 900;
  show(of, id);
  return screen.findByRole("dialog");
};
/** A step's window opens from its own link. */
const checkOpened = async (of: BuildNode[]) => {
  show(of, check.id);
  const card = (await screen.findAllByTestId("step-card")).find((one) => one.getAttribute("data-kind") === "check" && one.textContent?.includes("Every v1 fixture loads")) as HTMLElement;
  fireEvent.click(within(card).getByRole("button", { name: /^Open check/ }));
  return screen.findByRole("dialog");
};
const withPayload = (of: BuildNode, payload: Record<string, unknown>): BuildNode[] => rows.map((row) => (row.id === of.id ? ({ ...row, payload: { ...(row.payload as object), ...payload } } as BuildNode) : row));

const WORDS = /\b(passed|proves?|verified)\b/i;

describe("a Check's window (Part 2)", () => {
  it("lists each command with its number, its end and the builder's note, and no word for a result", async () => {
    const dialog = await checkOpened(rows);
    expect(within(dialog).getAllByTestId("tried-row").map((row) => row.textContent)).toEqual([
      "5.4npx vitest run test/migrate.test.tsExit code 1 · before the fix",
      "5.5npx vitest run test/migrate.test.tsExit code 0 · after the fix",
    ]);
    expect(within(dialog).getByTestId("tried-linked").textContent).toBe("Linked by the builder. Each command shows this Check under Listed in.");
    expect(dialog.textContent).not.toMatch(WORDS);
    expect(within(dialog).queryByText("Add a command")).toBeNull();
  });

  it("says when a command it listed was deleted", async () => {
    const dialog = await checkOpened(withPayload(check, { tried_with: [second], tried_with_removed: 1 }));
    expect(within(dialog).getAllByTestId("tried-row")).toHaveLength(1);
    expect(within(dialog).getByTestId("tried-removed").textContent).toBe("A command linked here was deleted from the build.");
  });

  it("keeps a link an import proposed from readers", async () => {
    const nodes = withPayload(check, { tried_with_proposed: true });
    const dialog = await checkOpened(nodes);
    expect(within(dialog).queryByTestId("check-tried")).toBeNull();
    cleanup();
    expect(within(await opened(nodes, first)).queryByTestId("command-listed-in")).toBeNull();
  });
});

describe("a command's window (Part 2)", () => {
  it("says which Checks list it, and two can", async () => {
    const other = rows.find((row) => row.type === "eval_run" && row.id !== check.id) as BuildNode;
    const dialog = await opened(withPayload(other, { tried_with: [first] }), first);
    const said = within(dialog).getAllByTestId("command-listed-in").map((row) => row.textContent);
    expect(said).toHaveLength(2);
    expect(said[0]).toContain("Step 6 · Check");
    expect(within(dialog).getByTestId("command-note").textContent).toBe("before the fix");
  });
});
