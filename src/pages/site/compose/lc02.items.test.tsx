// LC-02: attached items and outputs, told apart and the same size (README R1, R2, R5; Decisions 1 and 3).

import { outputOf } from "@/test/outputOf";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildSteps, type Step } from "@/lib/build/graph";
import { groupCounts, GROUP_COUNT_COPY } from "./tileRecipes";
import { insideLabelOf, STEP_GROUP_COPY } from "@/lib/build/stepGroups";
import type { NodeTree } from "@/lib/build/types";
import { groupStepSnapshot } from "@/lib/openbuilds/attach";

import { BuildList, type BuildListProps } from "./BuildList";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const node = (id: string, type: string, payload: Record<string, unknown>, position: number, parent: string | null = null, children: NodeTree[] = []): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, position, type, title: null, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children }) as NodeTree;

/** Step 1 with a repository and a file sent with it, and a file it made. */
function tree(): NodeTree[] {
  const repo = node("r1", "document", { title: "owner/support-bot" }, 1, "p1");
  const file = node("f1", "document", { title: "categories.png" }, 2, "p1");
  return [node("p1", "prompt", { text: "Plan the ticket router." }, 1, null, [repo, file])];
}

function list(steps: readonly Step[], over: Partial<BuildListProps> = {}) {
  const props: BuildListProps = {
    phone: false, steps, dividers: new Map(), names: {}, suggestions: [], intoResult: new Set(), results: [], selectedId: null,
    onSelect: vi.fn(), onRename: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAccept: vi.fn(), onDismiss: vi.fn(),
    onAddPrompt: vi.fn(() => Promise.resolve(true)), onAddAgentPrompt: vi.fn(() => Promise.resolve(true)), onAddAgentTo: vi.fn(),
    onNest: vi.fn(() => Promise.resolve(true)), canNest: () => true, ...over,
  };
  render(
    <MemoryRouter>
      <BuildList {...props} />
    </MemoryRouter>,
  );
  return props;
}

const items = () => [...screen.getAllByTestId("sent-with-tile"), ...screen.getAllByTestId("output-tile")];

describe("LC-02 words", () => {
  it("heads a step's attached items by their count, and names no step", () => {
    expect(STEP_GROUP_COPY.attached(1)).toBe("1 attached");
    expect(STEP_GROUP_COPY.attached(3)).toBe("3 attached");
    expect(insideLabelOf({ kind: "prompt" }, 3)).toBe("3 attached");
    expect(insideLabelOf({ kind: "check" }, 3)).toBe("Test cases");
    expect(insideLabelOf({ kind: "prompt" }, 3, 2)).toBe("1 attached · 2 subagents");
    expect(insideLabelOf({ kind: "prompt" }, 1, 1)).toBe("1 subagent");
    expect(STEP_GROUP_COPY.outputsHeading(1)).toBe("Output");
    expect(STEP_GROUP_COPY.outputsHeading(2)).toBe("2 outputs");
  });

  it("a strip or map tile counts the attached items; the outputs only where they are not drawn beside it", () => {
    expect(GROUP_COUNT_COPY.sent(2)).toBe("2 attached");
    expect(groupCounts({ sent: 2, outputs: 1 })).toBe("2 attached · 1 output");
    expect(groupCounts({ sent: 2, outputs: 1, outputsShown: true })).toBe("2 attached");
    expect(groupCounts({ sent: 0, outputs: 1, outputsShown: true })).toBeNull();
  });
});

describe("LC-02 the List (R1, R2, R5)", () => {
  const outputs = { p1: [outputOf("o1", "1.4", "routing-plan.md")] };

  it("heads the attached items by their count and the output by 'Output'", () => {
    list(buildSteps(tree()), { outputs });
    expect(screen.getByTestId("group-label-sent").textContent).toBe("2 attached");
    expect(screen.getByTestId("group-label-output").textContent).toBe("Output");
  });

  it("says no 'Part of Step' on an item inside its own step, and no 'Output' on the output item", () => {
    list(buildSteps(tree()), { outputs });
    for (const item of items()) expect(item.textContent).not.toMatch(/Part of Step/);
    const output = screen.getByTestId("output-tile");
    expect(within(output).queryByText("Output")).toBeNull();
    expect(output.textContent).toBe("1.4routing-plan.md");
    // The number and kind are still said: the name for a reader keeps the step it is in.
    expect(output.getAttribute("aria-label")).toContain("Part of Step 1");
  });

  it("R2: a post attachment of an item inside a step still says 'Part of Step 1'", () => {
    const snapshot = groupStepSnapshot(tree(), tree()[0].children?.[0] as NodeTree, { id: "b", title: "Build" } as never);
    expect(snapshot.note).toBe("Part of Step 1");
  });

  it("an attached item and an output item share their grid, padding, number width and first column, so equal one-line items are equally tall", () => {
    list(buildSteps(tree()), { outputs });
    const [first, second] = screen.getAllByTestId("sent-with-tile");
    const made = screen.getByTestId("output-tile");
    for (const one of [second, made]) {
      expect(one.style.gridTemplateColumns).toBe(first.style.gridTemplateColumns);
      expect(one.style.padding).toBe(first.style.padding);
      expect(one.style.rowGap).toBe(first.style.rowGap);
    }
    for (const one of [first, second, made]) {
      const number = within(one).getByTestId("inner-card-number");
      expect(number.style.minWidth).toBe("4ch");
      // Slot, number, then the title's line: the number and the title are siblings in the one grid.
      expect(number.parentElement).toBe(one);
      expect(one.children[1]).toBe(number);
    }
  });
});
