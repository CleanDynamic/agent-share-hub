// BP-04: on the build page a step can be shown in full in place, with Show all and Show less (README Decisions 4 and 5). The window
// stays as it is and a double click still opens it; Expand all opens every step in full and Collapse all puts them back; the
// composer never draws Show all.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { buildSteps, sessionGroups } from "@/lib/build/graph";
import { buildCounts, readerSteps } from "@/lib/build/readerSteps";
import type { NodeTree } from "@/lib/build/types";

import type { BuildStepsView } from "./buildModel";
import { StepsList } from "./BuildSteps";
import { BuildList, type BuildListProps } from "../compose/BuildList";

let scrolled: { id: string; block?: ScrollLogicalPosition }[] = [];
beforeEach(() => {
  scrolled = [];
  Element.prototype.scrollIntoView = function (this: Element, options?: boolean | ScrollIntoViewOptions) {
    scrolled.push({ id: this.id, block: typeof options === "object" ? options.block : undefined });
  };
});
afterEach(cleanup);

const LONG = "First line of the prompt.\nSecond line, which the tile cuts.\nThird line.\nFourth line, the last.";
const CODE = ["// one", "export const a = 1;", "export const b = 2;", "export const c = 3;", "export const d = 4;", "export const e = 5;"].join("\n");

const node = (id: string, position: number, type: string, payload: Record<string, unknown>, title: string | null = null, children: NodeTree[] = [], parent: string | null = null): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, position, type, title, note: null, payload: { session: "typed-a", ...payload }, source_ref: null, event_id: null, is_gap: false, created_at: "2026-10-07T09:00:00.000Z", children }) as unknown as NodeTree;

const TREE: NodeTree[] = [
  node("p1", 0, "prompt", { text: LONG, reply: "Done.\nWrote the second part too." }, "A long prompt"),
  node("d1", 1, "dataset", { step: true, description: "A long description of the estates the desk checks, far too long to sit on one line of a tile at any width.", columns: ["client_ref", "age", "residence_gbp", "investments_gbp", "pension_dc_gbp"] }, "Client estates"),
  node("c1", 2, "code", { source: CODE, language: "ts", filename: "src/engine.ts" }, "src/engine.ts"),
  node("g1", 3, "prompt", { text: "Check the dataset sent with this step." }, "A grouped step", [
    node("g1-d", 0, "dataset", { step: true, description: "Inside the group", columns: ["a", "b"] }, "Gift ledger", [], "g1"),
    node("g1-p", 1, "prompt", { text: "An inner prompt.\nWith a second line." }, null, [], "g1"),
  ]),
];

function view(): BuildStepsView {
  const making = { excluded_models: [], sessions: [], session_tools: {}, sessions_meta: { "typed-a": { tool: "claude", date: "2026-10-12", title: "Planning" } } };
  const steps = readerSteps(TREE, making as never, new Map());
  const { title: _t, outcome: _o, ...rest } = buildStepsFixture("list");
  const groups = sessionGroups(buildSteps(TREE), [], {}, making.sessions_meta as never, ["typed-a"]);
  return { ...rest, steps, groups, counts: buildCounts(steps), focus: null };
}

const tree = (v: BuildStepsView, phone: boolean) => (
  <MemoryRouter>
    <StepsList view={v} phone={phone} announce={vi.fn()} />
  </MemoryRouter>
);
const mount = (phone = false) => {
  const v = view();
  const out = render(tree(v, phone));
  return { at: (focus: BuildStepsView["focus"]) => out.rerender(tree({ ...v, focus }, phone)) };
};
const openSession = () => fireEvent.click(screen.getByRole("button", { name: "Expand Session 1" }));
const card = (id: string) => document.getElementById(`step-${id}`) as HTMLElement;
const showAll = (id: string) => within(card(id)).getAllByTestId("show-all").find((button) => button.parentElement === card(id)) as HTMLElement;

describe("Part 1: Show all and Show less", () => {
  it("draws Show all at the foot of every step, inside the tile", () => {
    mount();
    openSession();
    for (const id of ["p1", "d1", "c1", "g1"]) {
      const button = showAll(id);
      expect(button.textContent).toBe("Show all");
      expect(button.getAttribute("aria-expanded")).toBe("false");
      expect(card(id).lastElementChild).toBe(button);
    }
  });

  it("shows a prompt in full, every line with its line breaks, then Show less", () => {
    mount();
    openSession();
    const text = within(card("p1")).getByTestId("key-text").querySelector("p") as HTMLElement;
    expect(text.style.whiteSpace).not.toBe("pre-wrap");
    fireEvent.click(showAll("p1"));
    expect(showAll("p1").textContent).toBe("Show less");
    expect(showAll("p1").getAttribute("aria-expanded")).toBe("true");
    const full = within(card("p1")).getByTestId("key-text").querySelector("p") as HTMLElement;
    expect(full.textContent).toBe(LONG);
    expect(full.style.whiteSpace).toBe("pre-wrap");
    expect(full.style.overflow).toBe("visible");
    const reply = within(card("p1")).getByTestId("prompt-reply");
    expect(reply.textContent).toContain("Done.\nWrote the second part too.");
    fireEvent.click(showAll("p1"));
    expect(showAll("p1").textContent).toBe("Show all");
    expect((within(card("p1")).getByTestId("key-text").querySelector("p") as HTMLElement).style.whiteSpace).not.toBe("pre-wrap");
  });

  it("shows a dataset in full: its description and columns uncut", () => {
    mount();
    openSession();
    expect(within(card("d1")).getByTestId("dataset-description").style.whiteSpace).toBe("nowrap");
    fireEvent.click(showAll("d1"));
    expect(within(card("d1")).getByTestId("dataset-description").style.whiteSpace).toBe("pre-wrap");
    expect(within(card("d1")).getByTestId("dataset-structure").style.textOverflow).toBe("clip");
  });

  it("shows no code on a code tile (WD-14): one mono line, whatever is shown in full, and no Show all <n> lines", () => {
    mount();
    openSession();
    expect(within(card("c1")).queryByTestId("code-lines")).toBeNull();
    expect(within(card("c1")).getByTestId("code-mono-line")).toBeTruthy();
    expect(within(card("c1")).queryByText("Show all 6 lines")).toBeNull();
  });

  it("shows a grouped step in full: every tile inside it in full too", () => {
    mount();
    openSession();
    const inner = within(card("g1")).getAllByTestId("sent-with-tile");
    expect(inner.length).toBeGreaterThan(0);
    const prompt = inner.find((tile) => tile.textContent?.includes("An inner prompt")) as HTMLElement;
    const words = () => Array.from(prompt.querySelectorAll("p")).find((p) => p.textContent?.includes("An inner prompt")) as HTMLElement;
    expect(words().style.overflow).toBe("hidden");
    fireEvent.click(showAll("g1"));
    expect(words().style.overflow).toBe("visible");
    expect(words().style.whiteSpace).toBe("pre-wrap");
    // The tiles inside have no Show all of their own.
    expect(within(card("g1")).getAllByTestId("show-all")).toHaveLength(1);
  });

  it("never opens the window or selects the tile; a double click on the tile still opens its window", () => {
    mount();
    openSession();
    fireEvent.click(showAll("p1"));
    fireEvent.doubleClick(showAll("p1"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(card("p1").getAttribute("data-selected")).toBeNull();
    fireEvent.doubleClick(card("p1"));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("a single click on the tile still selects it at 1024 and up", () => {
    mount();
    openSession();
    fireEvent.click(card("d1"));
    expect(card("d1").getAttribute("data-selected")).toBe("true");
  });

  it("is reached and worked by the keyboard", () => {
    mount();
    openSession();
    const button = showAll("c1");
    button.focus();
    expect(document.activeElement).toBe(button);
    expect(button.tagName).toBe("BUTTON");
    // A button's Enter and Space are its click.
    fireEvent.keyDown(button, { key: "Enter" });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
  });

  it("is full width and 36 tall on a phone", () => {
    mount(true);
    openSession();
    const button = showAll("p1");
    expect(button.style.height).toBe("36px");
    expect(button.style.alignSelf).toBe("stretch");
  });
});

describe("Part 2: the rest of the page", () => {
  it("keeps a step shown in full while its session folds and opens again", () => {
    mount();
    openSession();
    fireEvent.click(showAll("p1"));
    fireEvent.click(screen.getByRole("button", { name: "Collapse Session 1" }));
    expect(card("p1")).toBeNull();
    openSession();
    expect(showAll("p1").textContent).toBe("Show less");
  });

  it("an address to a step shown in full lands on its top", async () => {
    const m = mount();
    openSession();
    fireEvent.click(showAll("p1"));
    m.at({ id: "p1", n: 1 });
    await waitFor(() => expect(scrolled.find((entry) => entry.id === "step-p1")?.block).toBe("start"));
    scrolled = [];
    m.at({ id: "d1", n: 2 });
    await waitFor(() => expect(scrolled.find((entry) => entry.id === "step-d1")?.block).toBe("center"));
  });
});

describe("Expand all and Collapse all", () => {
  it("Expand all opens every step in full; Collapse all puts every one back", () => {
    mount();
    fireEvent.click(screen.getByTestId("expand-all"));
    /* LC-04 (Decision 6): while Expand all is on, Collapse all is the one control: no step draws its own Show less. */
    for (const id of ["p1", "d1", "c1", "g1"]) {
      expect(within(card(id)).queryAllByTestId("show-all").filter((button) => button.parentElement === card(id))).toHaveLength(0);
      expect(card(id).querySelector(":scope > [data-shown-full]")).not.toBeNull();
    }
    fireEvent.click(screen.getByTestId("expand-all"));
    expect(card("p1")).toBeNull();
    openSession();
    for (const id of ["p1", "d1", "c1", "g1"]) expect(showAll(id).textContent).toBe("Show all");
  });
});

describe("the composer", () => {
  it("never draws Show all", () => {
    const none = () => undefined;
    const props = {
      steps: buildSteps(TREE),
      groups: [],
      dividers: new Map(),
      names: {},
      suggestions: [],
      intoResult: new Set<string>(),
      results: [],
      selectedId: null,
      phone: false,
      onSelect: none,
      onRename: none,
      onMove: none,
      onRemove: none,
      onAccept: none,
      onDismiss: none,
      onAddPrompt: async () => false,
      onAddAgentPrompt: async () => false,
      onAddAgentTo: none,
    } as unknown as BuildListProps;
    render(
      <MemoryRouter>
        <BuildList {...props} />
      </MemoryRouter>,
    );
    expect(screen.getAllByTestId("step-card").length).toBeGreaterThan(0);
    expect(screen.queryByTestId("show-all")).toBeNull();
  });
});
