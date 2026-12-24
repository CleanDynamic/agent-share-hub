// LP-00: a step whose subagents and outputs were recorded in one order, in the composer's List: the numbers, and each piece's Move up and Move down.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildSteps } from "@/lib/build/graph";
import { nestNodes } from "@/lib/build/nodes";
import { madeOutputs } from "@/lib/build/placement";
import type { BuildNode } from "@/lib/build/types";
import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";

import { BuildList, type BuildListProps } from "./BuildList";

const rows = MAP_VISUALISER_BUILDS.cli.nodes as unknown as BuildNode[];
const idOf = (title: string): string => (rows.find((row) => row.title === title) as BuildNode).id;

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function list() {
  const tree = nestNodes(rows);
  const steps = buildSteps(tree);
  const onMove = vi.fn();
  render(
    <MemoryRouter>
      <BuildList
        {...({
          phone: false, steps: steps.slice(0, 1), outputs: madeOutputs(tree, steps), dividers: new Map(), names: {}, suggestions: [], intoResult: new Set(), results: [], selectedId: null,
          onSelect: vi.fn(), onRename: vi.fn(), onMove, onRemove: vi.fn(), onAccept: vi.fn(), onDismiss: vi.fn(),
          onAddPrompt: vi.fn(() => Promise.resolve(true)), onAddAgentPrompt: vi.fn(() => Promise.resolve(true)), onAddAgentTo: vi.fn(),
        } as BuildListProps)}
      />
    </MemoryRouter>,
  );
  return onMove;
}

/** The menu's row for one piece, with the menu open. */
function row(number: string, name: "Move up" | "Move down"): HTMLElement {
  const trigger = screen.getAllByRole("button").find((button) => button.getAttribute("aria-label")?.startsWith(number) && button.getAttribute("aria-label")?.endsWith("options")) as HTMLElement;
  fireEvent.keyDown(trigger, { key: "Enter" });
  return within(screen.getByRole("menu")).getByRole("menuitem", { name: new RegExp(`^${name}`) });
}

describe("the composer's List › a step with one recorded order", () => {
  it("draws the plan, the subagents under their count, then the audit", () => {
    list();
    const drawn = [...document.querySelectorAll<HTMLElement>('[data-testid="group-label-subagents"], [data-testid="group-label-sent"], [data-testid="group-label-output"], [data-testid="sent-with-tile"], [data-testid="output-tile"]')];
    expect(drawn.map((one) => (one.dataset.testid?.startsWith("group-label") ? one.textContent : one.textContent?.match(/\d+\.\d+/)?.[0]))).toEqual(["1.1", "3 subagents", "1.2", "1.3", "1.4", "1.5"]);
  });

  it("a subagent moves among its step's pieces, past the plan and the audit", () => {
    const onMove = list();
    const first = row("1.2", "Move up");
    expect(first.getAttribute("aria-disabled")).not.toBe("true");
    fireEvent.click(first);
    expect(onMove).toHaveBeenCalledWith(idOf("Read src/commands and list each config key"), -1);
    cleanup();
    expect(list()).not.toHaveBeenCalled();
    expect(row("1.4", "Move down").getAttribute("aria-disabled")).not.toBe("true");
  });

  it("the plan is first and the audit last", () => {
    list();
    expect(row("1.1", "Move up").getAttribute("aria-disabled")).toBe("true");
    cleanup();
    list();
    expect(row("1.5", "Move down").getAttribute("aria-disabled")).toBe("true");
  });
});
