// CA-04 P2 — tiles inside tiles in the List, the Map and on the build page.

import { outputOf } from "@/test/outputOf";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildSteps, type Step } from "@/lib/build/graph";
import { sessionMapFor } from "@/lib/build/sessionMap";
import { buildCounts, readerMap, readerResults, readerSteps, whatYouNeed } from "@/lib/build/readerSteps";
import type { NodeTree } from "@/lib/build/types";
import type { BuildStepsView } from "@/pages/site/build/buildModel";
import { StepsList } from "@/pages/site/build/BuildSteps";

import { BuildList, NEST_LIST_COPY, type BuildListProps } from "./BuildList";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const node = (id: string, type: string, payload: Record<string, unknown>, position: number, parent: string | null = null, children: NodeTree[] = [], source_ref: unknown = null): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, position, type, title: null, note: null, payload, source_ref, event_id: null, is_gap: false, created_at: "", children }) as NodeTree;

/** Prompt 1; prompt 2 holding order-form.tsx, which holds menu.pdf. */
function tree(): NodeTree[] {
  const file = node("f1", "document", { title: "menu.pdf" }, 1, "c1");
  const code = node("c1", "code", { source: "export const Form = () => null;", language: "tsx", filename: "order-form.tsx" }, 1, "p2", [file]);
  return [node("p1", "prompt", { text: "Plan the order page." }, 1), node("p2", "prompt", { text: "Build the form from this." }, 2, null, [code])];
}

function list(steps: readonly Step[], over: Partial<BuildListProps> = {}) {
  const props: BuildListProps = {
    phone: false,
    steps,
    dividers: new Map(),
    names: {},
    suggestions: [],
    intoResult: new Set(),
    results: [],
    selectedId: null,
    onSelect: vi.fn(),
    onRename: vi.fn(),
    onMove: vi.fn(),
    onRemove: vi.fn(),
    onAccept: vi.fn(),
    onDismiss: vi.fn(),
    onAddPrompt: vi.fn(() => Promise.resolve(true)),
    
    onAddAgentPrompt: vi.fn(() => Promise.resolve(true)),
    onAddAgentTo: vi.fn(),
    onNest: vi.fn(() => Promise.resolve(true)),
    canNest: () => true,
    ...over,
  };
  render(
    <MemoryRouter>
      <BuildList {...props} />
    </MemoryRouter>,
  );
  return props;
}

describe("the List (CA-04 P2)", () => {
  it("draws a tile inside a step with its number in the step and the step it is part of, and a tile inside that (SW-02)", () => {
    list(buildSteps(tree()));
    const tiles = screen.getAllByTestId("sent-with-tile");
    expect(tiles.map((tile) => tile.getAttribute("data-kind"))).toEqual(["code", "file"]);
    // LC-02 R1: inside its own step a tile says no "Part of Step 2"; its number says where it sits.
    expect(within(tiles[0]).queryByText("Part of Step 2")).toBeNull();
    expect(within(tiles[0]).getAllByText("2.2")).toHaveLength(1);
    expect(within(tiles[1]).queryByText("Part of Step 2.2")).toBeNull();
    expect(within(tiles[1]).getByText("2.2.2")).toBeTruthy();
  });

  it("CA-12 P6: 'Send with the step tile above' is a button with a join glyph; on a computer it shows while its tile is hovered or focused, on a phone always", () => {
    list(buildSteps(tree()));
    const second = screen.getByRole("group", { name: /^Step 2:/ });
    const control = within(second).getAllByTestId("nest-control").find((c) => c.textContent === NEST_LIST_COPY.sendWithAbove("1")) as HTMLElement;
    const button = within(control).getByRole("button", { name: NEST_LIST_COPY.sendWithAbove("1") });
    expect(button.querySelector("svg")).toBeTruthy();
    expect(control.style.opacity).toBe("0");
    fireEvent.pointerEnter(second);
    expect(control.style.opacity).toBe("1");
    fireEvent.pointerLeave(second);
    expect(control.style.opacity).toBe("0");
    fireEvent.focusIn(second);
    expect(control.style.opacity).toBe("1");
    cleanup();
    list(buildSteps(tree()), { phone: true });
    expect((within(screen.getByRole("group", { name: /^Step 2:/ })).getAllByTestId("nest-control").find((c) => c.textContent === NEST_LIST_COPY.sendWithAbove("1")) as HTMLElement).style.opacity).toBe("1");
  });

  it("gives each tile a grip handle at its left, the only drag start", () => {
    list(buildSteps(tree()));
    expect(screen.getAllByTestId("drag-handle").map((handle) => handle.getAttribute("aria-label"))).toEqual(["Move Step 1", "Move Step 2", "Move order-form.tsx", "Move menu.pdf"]);
  });

  it("moves without a pointer: Send with the step tile above, and Make it its own step, then says what happened", async () => {
    const props = list(buildSteps(tree()));
    const second = screen.getByRole("group", { name: /^Step 2:/ });
    fireEvent.click(within(second).getAllByRole("button", { name: NEST_LIST_COPY.sendWithAbove("1") })[0]);
    expect(props.onNest).toHaveBeenCalledWith("p2", "p1", Number.MAX_SAFE_INTEGER);
    await waitFor(() => expect(screen.getByTestId("nest-said").textContent).toBe("Sent with Step 1."));
    const [code] = screen.getAllByTestId("sent-with-tile");
    fireEvent.click(within(code).getAllByRole("button", { name: NEST_LIST_COPY.ownStep }).at(-1) as HTMLElement);
    expect(props.onNest).toHaveBeenLastCalledWith("c1", null, 2);
    await waitFor(() => expect(screen.getByTestId("nest-said").textContent).toBe("Sent separately."));
    expect(screen.getByTestId("nest-said").getAttribute("aria-live")).toBeNull();
    // F2: directly below the prompt it came from (that prompt's index + 1), and it is the selection.
    expect(props.onSelect).toHaveBeenCalledWith("c1");
    expect(within(screen.getByRole("group", { name: /^Step 1:/ })).queryByRole("button", { name: NEST_LIST_COPY.sendWithAbove("1") })).toBeNull();
  });

  it("SW-02 P2, LC-02: draws what a step made after what was attached to it, each headed once", () => {
    list(buildSteps(tree()), { outputs: { p2: [outputOf("o1", "2.3", "form.png")], p1: [outputOf("o2", "1.2", "plan.md")] } });
    const second = screen.getByRole("group", { name: /^Step 2:/ });
    // The code tile sent with it holds a file of its own, headed by its own count; the step's comes first.
    expect(within(second).getAllByTestId("group-label-sent").map((label) => label.textContent)).toEqual(["1 attached", "1 attached"]);
    expect(within(second).getByTestId("group-label-output").textContent).toBe("Output");
    const output = within(second).getByTestId("output-tile");
    expect(output.getAttribute("aria-label")).toBe("Step 2.3 · Output · Part of Step 2: form.png");
    // Step 1 had nothing attached: no count, but its output is headed, as the item says no "Output" itself.
    const first = screen.getByRole("group", { name: /^Step 1:/ });
    expect(within(first).queryByTestId("group-label-sent")).toBeNull();
    expect(within(first).getByTestId("group-label-output").textContent).toBe("Output");
    expect(within(first).getByTestId("output-tile").textContent).toContain("1.2");
  });

  it("SW-02 P3: a step with tiles sent with it offers Send separately in its menu", async () => {
    const onSendSeparately = vi.fn();
    list(buildSteps(tree()), { onSendSeparately });
    const second = screen.getByRole("group", { name: /^Step 2:/ });
    const trigger = within(second).getAllByRole("button", { name: /^Step 2( · .+)? options$/ })[0];
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.keyDown(trigger, { key: "Enter" });
    const row = await screen.findByRole("menuitem", { name: NEST_LIST_COPY.ownStep });
    fireEvent.click(row);
    expect(onSendSeparately).toHaveBeenCalledWith("p2");
    cleanup();
    list(buildSteps(tree()), { onSendSeparately });
    const first = screen.getByRole("group", { name: /^Step 1:/ });
    const firstTrigger = within(first).getAllByRole("button", { name: /^Step 1( · .+)? options$/ })[0];
    fireEvent.pointerDown(firstTrigger, { button: 0, ctrlKey: false });
    fireEvent.keyDown(firstTrigger, { key: "Enter" });
    await screen.findAllByRole("menuitem");
    expect(screen.queryByRole("menuitem", { name: NEST_LIST_COPY.ownStep })).toBeNull();
  });

  it("SW-02: labels a check's files Test cases, numbered inside it", () => {
    list(buildSteps([node("p1", "prompt", { text: "go" }, 1), node("k1", "eval_run", { tested: "Routes right", passing: "38 of 40" }, 2, null, [node("f1", "document", { step: true, title: "cases.csv" }, 1, "k1")])]));
    const check = screen.getByRole("group", { name: /^Step 2:/ });
    expect(within(check).getByTestId("group-label-sent").textContent).toBe("Test cases");
    expect(within(check).getByTestId("sent-with-tile").textContent).toContain("2.2");
  });

  it("SW-02 (Decision 1): draws a prompt's attachments as tiles of its step, after its nested tiles, and no strip", async () => {
    const { groupedBuild } = await import("@/dev/fixtures/grouped");
    list(groupedBuild().steps);
    const first = screen.getByRole("group", { name: /^Step 1:/ });
    expect(within(first).queryByTestId("attachment-strip")).toBeNull();
    const tile = within(first).getByTestId("attachment-tile");
    expect(tile.getAttribute("aria-label")).toBe("Step 1.4 · File · Part of Step 1: categories.png");
    expect(tile.textContent).toContain("1.4");
  });

  it("offers nothing to move in a one-step build", () => {
    list(buildSteps([node("p1", "prompt", { text: "Only one." }, 1)]));
    expect(screen.queryByTestId("drag-handle")).toBeNull();
    expect(screen.queryByTestId("nest-said")).toBeNull();
  });

  it("offers code sent with an imported prompt as one row with Review; the panel lists each item: Accept puts it inside, Ignore leaves it (CA-15 P10)", () => {
    const ref = { source: "transcript", session_id: "e", index: 0, import_session_id: "imp" };
    const steps = buildSteps([node("p1", "prompt", { text: "Use this:\n```tsx order-form.tsx\nexport const A = 1;\n```" }, 1, null, [], ref), node("p2", "prompt", { text: "Next." }, 2)]);
    const onKeepSentWith = vi.fn();
    const onIgnoreSentWith = vi.fn();
    list(steps, { onKeepSentWith, onIgnoreSentWith });
    const row = screen.getByTestId("sent-with-found");
    expect(row.textContent).toContain("1 item sent with this prompt was found in the chat");
    expect(screen.queryByTestId("sent-with-suggestion")).toBeNull();
    fireEvent.click(within(row).getByRole("button", { name: "Review" }));
    const offer = screen.getByTestId("sent-with-suggestion");
    expect(screen.getByTestId("sent-with-review").textContent).toContain("Keep each one inside this prompt?");
    expect(offer.textContent).toContain("Code · order-form.tsx · 1 line");
    fireEvent.click(within(offer).getByRole("button", { name: "Accept" }));
    expect(onKeepSentWith).toHaveBeenCalledWith({ key: "sent:0", stepId: "p1", source: "export const A = 1;", language: "tsx", filename: "order-form.tsx" });
    fireEvent.click(within(offer).getByRole("button", { name: "Ignore" }));
    expect(onIgnoreSentWith).toHaveBeenCalledWith("p1", "sent:0");
  });
});

describe("the Map (CA-04 P2, CA-17 P4)", () => {
  it("lists a session's top-level tiles for the panel, not what a step sends with it", () => {
    const steps = buildSteps(tree());
    const model = sessionMapFor({ groups: [{ key: "s1", kind: "typed", sessionId: null, number: 1, tool: "Claude", model: null, startedAt: "2026-10-09", stepNumbers: steps.map((step) => step.number) }], steps, files: [], making: {} });
    expect(model.tiles.s1.map((tile) => tile.title)).toEqual(steps.map((step) => step.title ?? step.defaultTitle));
  });
});

describe("the build page (CA-04 P2)", () => {
  function view(): BuildStepsView {
    const t = tree();
    const steps = readerSteps(t, null);
    return { steps, results: readerResults(t), need: whatYouNeed(steps, t, null), counts: buildCounts(steps), map: readerMap(t, null), mapAvailable: false, onCopy: vi.fn(async () => true), resolveMedia: () => undefined, otherBody: () => null, focus: null };
  }

  it("shows what a step sends with it under its text (not indented, now that a step is a row), recursively", () => {
    render(
      <MemoryRouter>
        <StepsList view={view()} phone={false} announce={() => undefined} />
      </MemoryRouter>,
    );
    const card = screen.getAllByTestId("step-card")[1];
    const blocks = within(card).getAllByTestId("sent-with");
    expect(blocks).toHaveLength(2);
    expect(within(blocks[0]).queryByText("Part of Step 2")).toBeNull();
    expect(within(blocks[0]).getAllByText("2.2").length).toBeGreaterThan(0);
    // CS-02: a file sent with a step is the composer's File tile, named in its title.
    expect(within(blocks[1]).getAllByText(/menu\.pdf/).length).toBeGreaterThan(0);
  });

  it("copies a step together, as one message", async () => {
    const steps = view();
    render(
      <MemoryRouter>
        <StepsList view={steps} phone={false} announce={() => undefined} />
      </MemoryRouter>,
    );
    // CS-02: Copy is in the tile's ··· menu.
    fireEvent.keyDown(screen.getByRole("button", { name: /^Step 2( · .+)? options$/ }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Copy" }));
    await waitFor(() => expect(steps.onCopy).toHaveBeenCalledWith("Build the form from this.\n\n```tsx order-form.tsx\nexport const Form = () => null;\n```\n\nAttach menu.pdf"));
  });
});

describe("Details (CA-04 P2)", () => {
  it("opens a tile inside a step, its eyebrow saying what it is sent with", async () => {
    const { resolveView } = await import("./detailsView");
    const t = tree();
    const steps = buildSteps(t);
    const ctx = { steps, groups: [], tree: t, sources: [], sourceFiles: [], promptsState: () => ({ prompts: [], error: false }), intoResult: new Set<string>(), media: () => undefined };
    expect(resolveView({ ...ctx, selectedId: "c1" })).toMatchObject({ kind: "code", id: "c1", sentWithLine: "Part of Step 2", filename: "order-form.tsx" });
    expect(resolveView({ ...ctx, selectedId: "f1" })).toMatchObject({ kind: "file", id: "f1", name: "menu.pdf", sentWithLine: "Part of Step 2.2" });
  });
});

describe("CA-12 P12: what came back", () => {
  it("shows a prompt's reply as one line starting with Response; the prompt window reads all of it (CA-15 P10, F17)", () => {
    const steps = buildSteps([node("p1", "prompt", { text: "Plan the page.", reply: "First line\nSecond line\nThird line" }, 1)]);
    const props = list(steps, { onOpenPrompt: vi.fn() });
    const reply = screen.getByTestId("prompt-reply");
    expect(reply.textContent).toBe("Response First line Second line Third line");
    expect(reply.style.whiteSpace).toBe("nowrap");
    expect(within(reply).queryByRole("button", { name: "Read all" })).toBeNull();
    // F17: the window opens from Edit in the right panel or a double click, not a footer link.
    expect(screen.queryByRole("button", { name: "Open prompt" })).toBeNull();
    void props;
  });

  it("shows nothing when nothing came back", () => {
    list(buildSteps([node("p1", "prompt", { text: "Plan the page." }, 1)]));
    expect(screen.queryByTestId("prompt-reply")).toBeNull();
  });
});
