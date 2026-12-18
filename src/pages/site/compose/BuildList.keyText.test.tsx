// CS-16 Part 2 (CS-01 Part 1's table): the key text of a prompt, a system prompt, an agent, a manual step and a check sits on the
// notepad layer (`KeyText`, `data-testid="key-text"`), and a prompt's Response does not. Code keeps its well; the other kinds keep
// their bodies.

import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sandboxListProps } from "@/dev/fixtures/sandbox";
import { buildSteps } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

import { t } from "@/lib/theme/tokens";

import { BuildList, type BuildListProps } from "./BuildList";
import { KEY_TEXT_LAYER } from "./tileRecipes";

vi.mock("@/lib/build/media", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/build/media")>()), getMediaById: vi.fn(() => Promise.resolve(null)) }));

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

let seq = 0;
const node = (id: string, type: string, payload: Record<string, unknown>, over: Partial<NodeTree> = {}): NodeTree =>
  ({ id, build_id: "b", parent_id: null, position: ++seq, type, title: null, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "2026-10-07T09:00:00.000Z", children: [], ...over }) as NodeTree;

const NODES = (): NodeTree[] => [
  node("pr", "prompt", { text: "Write a two-line poem about a fox.", reply: "The fox ran by." }, { title: "Fox poem" }),
  node("sp", "system_prompt", { step: true, text: "Write in plain English." }, { title: "Voice" }),
  // LC-04: with a prompt of its own the agent folds, so its line of instructions is its key text (listed, the 3.1 item says it once).
  node("ag", "agent_config", { system_prompt: "Review the draft.", model: "Opus 5.5" }, { title: "Reviewer", children: [node("ag1", "prompt", { text: "Check the tone." }, { parent_id: "ag" })] }),
  node("mn", "manual_step", { text: "Resize the hero image." }, { title: "Resize" }),
  node("ck", "eval_run", { tested: "Places an order", passing: "The total shows £9.00" }, { title: "Order check" }),
  node("cd", "code", { source: "const a = 1;", language: "ts" }, { title: "Constant" }),
];

function show(phone = false) {
  const props = {
    ...sandboxListProps("bakery"),
    steps: buildSteps(NODES()),
    dividers: new Map(),
    results: [],
    phone,
    onSelect: vi.fn(),
    onRename: vi.fn(),
    onMove: vi.fn(),
    onRemove: vi.fn(),
    onAccept: vi.fn(),
    onDismiss: vi.fn(),
  } as unknown as BuildListProps;
  render(
    <MemoryRouter>
      <BuildList {...props} />
    </MemoryRouter>,
  );
}

const TITLES: Record<string, string> = { pr: "Fox poem", sp: "Voice", ag: "Reviewer", mn: "Resize", ck: "Order check", cd: "Constant" };
/** A tile by its title: the outermost step card that holds it. */
const tile = (id: string) => screen.getAllByTestId("step-card").find((card) => within(card).queryByText(TITLES[id], { exact: true })) as HTMLElement;

describe("the notepad layer on every kind with key text (CS-16)", () => {
  it.each([
    ["pr", "Write a two-line poem about a fox."],
    ["sp", "Write in plain English."],
    ["ag", "Review the draft."],
    ["mn", "Resize the hero image."],
    ["ck", "The total shows £9.00"],
  ])("%s: the key text is inside the layer", (id, words) => {
    show();
    const layer = within(tile(id)).getByTestId("key-text");
    expect(layer.textContent).toContain(words);
  });

  it("a prompt's Response is not on the layer", () => {
    show();
    const layer = within(tile("pr")).getByTestId("key-text");
    expect(layer.textContent).not.toContain("The fox ran by.");
    expect(tile("pr").textContent).toContain("The fox ran by.");
  });

  it("code keeps its well, with no layer", () => {
    show();
    expect(within(tile("cd")).queryByTestId("key-text")).toBeNull();
  });

  it("each layer is the one recipe: the notepad colour and its edge", () => {
    show();
    for (const layer of screen.getAllByTestId("key-text")) {
      // jsdom drops a var() given to the background shorthand, so the colour is read from the recipe and the edge from the tile.
      expect(layer.getAttribute("style")).toContain("var(--notepad-edge)");
    }
    expect(KEY_TEXT_LAYER().background).toBe(t.notepad);
    for (const layer of screen.getAllByTestId("key-text")) {
      expect(layer.style.borderRadius).toBe(String(KEY_TEXT_LAYER().borderRadius));
    }
  });
});
