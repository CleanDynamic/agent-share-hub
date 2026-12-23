// TR-09 Parts 2 and 4: the two ticks. "I pasted only part of it" wherever code is typed or pasted, and, on imported code the builder
// changed, whether readers can still read what it said.

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WD_CODE_IDS as C, wdCodeTree } from "@/dev/fixtures/wd";
import { buildSteps } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";
import { VALUE_SOURCE_COPY } from "@/lib/build/valueSource";

import { AddCodeDialog } from "./AddCodeDialog";
import { COMPOSED_COPY, ComposedPanel } from "./ComposedPanel";
import type { DetailsHandlers } from "./DetailsPanel";
import { resolveView } from "./detailsView";
import { PASTED_PART_COPY } from "./PastedPartField";
import { TileEditDialog } from "./TileEditDialog";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const LOG = { source: "transcript", session_id: "s", index: 1, record_index: 9 };
const handlers = () => ({ onCodeSource: vi.fn(), onExtras: vi.fn(), onRename: vi.fn(), onFields: vi.fn() }) as unknown as DetailsHandlers & { onCodeSource: ReturnType<typeof vi.fn> };
function edit(id: string, over: (node: NodeTree) => Partial<NodeTree>) {
  const tree = wdCodeTree().map((node) => (node.id === id ? { ...node, ...over(node) } : node)) as NodeTree[];
  const steps = buildSteps(tree);
  const h = handlers();
  const view = resolveView({ selectedId: id, steps, groups: [], tree, sources: [], sourceFiles: [], promptsState: () => ({ prompts: [], error: false }), intoResult: new Set<string>(), mediaById: new Map() } as never);
  render(<TileEditDialog view={view as never} handlers={h} inBuild={[]} onClose={vi.fn()} steps={steps} groups={[]} onNavigate={vi.fn()} />);
  return h;
}
const tick = (name: string) => screen.getByRole("checkbox", { name }) as HTMLInputElement;
const code = () => screen.getByRole("dialog").querySelector("textarea") as HTMLTextAreaElement;

describe("I pasted only part of it, on code (Part 4)", () => {
  it("a new step of code hands on that it is a part, with the count when one is given", () => {
    const onAdd = vi.fn();
    render(<AddCodeDialog open onOpenChange={vi.fn()} onAdd={onAdd} />);
    expect(screen.queryByRole("checkbox", { name: PASTED_PART_COPY.tick })).toBeNull();
    fireEvent.change(code(), { target: { value: "let a = 1" } });
    fireEvent.click(tick(PASTED_PART_COPY.tick));
    fireEvent.change(screen.getByLabelText(PASTED_PART_COPY.lines), { target: { value: "60" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onAdd.mock.calls[0][0].part).toEqual({ lines: 60 });
  });

  it("code inside a step saves the tick on its own, and leaves the code as it is", () => {
    const h = edit(C.searchV1, () => ({}));
    fireEvent.click(tick(PASTED_PART_COPY.tick));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(h.onCodeSource).toHaveBeenCalledWith(C.searchV1, { part: { lines: null } });
  });
});

describe("keeping the imported words (Part 2)", () => {
  it("is asked once imported code is changed, is on, and off says so", () => {
    const h = edit(C.searchV1, () => ({ source_ref: LOG as never }));
    expect(screen.queryByTestId("keep-original")).toBeNull();
    fireEvent.change(code(), { target: { value: "let a = 2" } });
    expect(tick(VALUE_SOURCE_COPY.keep).checked).toBe(true);
    expect(screen.getByText(VALUE_SOURCE_COPY.kept)).toBeTruthy();
    fireEvent.click(tick(VALUE_SOURCE_COPY.keep));
    expect(screen.getByText(VALUE_SOURCE_COPY.notKept)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(h.onCodeSource.mock.calls[0][1]).toMatchObject({ source: "let a = 2", keepOriginal: false });
  });

  it("is not asked of code made here", () => {
    edit(C.searchV1, () => ({}));
    fireEvent.change(code(), { target: { value: "let a = 2" } });
    expect(screen.queryByTestId("keep-original")).toBeNull();
  });
});

describe("the review panel (Part 3)", () => {
  const draft = { buildId: "b", composedBy: "Claude", composedAt: "2026-12-18T14:06:00Z", revision: 1, sources: 1, tools: ["Claude"], values: { quoted: 1, read_from_file: 0, from_conversation: 0, ai_written: 0, rebuilt: 0 }, gaps: [], rebuilt: [], aiWritten: [], descriptionWritten: false, secrets: [] };
  it("names each piece with no producing step, and shows it in the List", () => {
    const onShow = vi.fn();
    render(<ComposedPanel draft={draft as never} loose={[{ id: "x", name: "check.sh" }]} onShow={onShow} />);
    expect(screen.getByText(COMPOSED_COPY.loose(1))).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "check.sh" }));
    expect(onShow).toHaveBeenCalledWith("x");
  });
});
