// WD-13: the windows for code sent with a prompt, made by a prompt, and written by hand.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WD_CODE_IDS as C, wdCodeTree } from "@/dev/fixtures/wd";
import { CODE_INSIDE_COPY, codeInsideOf, manualCodeOf, shownDiffLines } from "@/lib/build/codeInside";
import { buildSteps, nestRefusal } from "@/lib/build/graph";
import { lineDiff, patchOf } from "@/lib/build/lineDiff";
import type { NodeTree } from "@/lib/build/types";

const copyText = vi.fn(async (_value: string) => true);
vi.mock("@/lib/connect/copyText", () => ({ copyText: (value: string) => copyText(value) }));

import type { DetailsHandlers, DetailsView } from "./DetailsPanel";
import { resolveView } from "./detailsView";
import { saveProgression } from "./progressionKit";
import { TileEditDialog } from "./TileEditDialog";

beforeEach(() => {
  copyText.mockClear();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const tree = wdCodeTree();
const viewOf = (id: string, among: NodeTree[] = tree): DetailsView =>
  resolveView({ selectedId: id, steps: buildSteps(among), groups: [], tree: among, sources: [], sourceFiles: [], promptsState: () => ({ prompts: [], error: false }), intoResult: new Set<string>(), media: () => undefined }) as DetailsView;

const HANDLERS = ["onExtras", "onRename", "onRemoveInside", "onCodeSource", "onAttachCode", "onAddUse", "onRemoveUse", "onAddMade", "onRemoveMade", "onFields", "onManual", "onModel", "onRuns"] as const;
const handlers = () => Object.fromEntries(HANDLERS.map((name) => [name, vi.fn()])) as unknown as DetailsHandlers & Record<(typeof HANDLERS)[number], ReturnType<typeof vi.fn>>;

function open(id: string, h = handlers(), onNavigate = vi.fn()) {
  const steps = buildSteps(tree);
  render(<TileEditDialog view={viewOf(id)} handlers={h} inBuild={[]} onClose={vi.fn()} steps={steps} groups={[]} onNavigate={onNavigate} />);
  return { h, onNavigate };
}

describe("the headers (Decision 18)", () => {
  it("code sent with a prompt: 3.2 · Code · Sent with Step 3, title the file name", () => {
    open(C.router);
    expect(screen.getByTestId("modal-eyebrow").textContent).toBe("Step 3.2 · Code · Sent with Step 3");
    expect(screen.getByTestId("modal-title").textContent).toBe("router.ts");
  });
  it("code made by a prompt: 3.3 · Code · Made by Step 3", () => {
    open(C.searchV2);
    expect(screen.getByTestId("modal-eyebrow").textContent).toBe("Step 3.3 · Code · Made by Step 3");
  });
  it("code written by hand: 6.1 · Code", () => {
    open(C.deploy);
    expect(screen.getByTestId("modal-eyebrow").textContent).toBe("Step 6.1 · Code");
  });
  it("never asks for the harness, model or prompt (Decision 21)", () => {
    for (const id of [C.router, C.searchV2, C.deploy]) {
      open(id);
      expect(screen.queryByText("Generated with")).toBeNull();
      cleanup();
    }
  });
});

describe("sent with a prompt (Part 1)", () => {
  it("asks where it is from, what it is, and what is shared, in that order, and reads the repository file", () => {
    open(C.router);
    const dialog = screen.getByRole("dialog");
    const sections = Array.from(dialog.querySelectorAll("[data-section]")).map((box) => box.getAttribute("data-section"));
    expect(sections.slice(0, 5)).toEqual(["from", "why", "sharing", "code", "facts"]);
    expect(within(dialog).getByTestId("code-source-row").textContent).toContain("owner/support-bot · src/router.ts · commit a1b2c3d");
    expect(within(dialog).getByTestId("code-read-from").textContent).toBe("Read from the repository at commit a1b2c3d");
  });
  it("saves a changed purpose through onExtras", async () => {
    const { h } = open(C.router);
    fireEvent.change(screen.getByLabelText(CODE_INSIDE_COPY.whySent), { target: { value: "The router, so the prompt edits it." } });
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(h.onExtras).toHaveBeenCalled());
    expect(h.onExtras.mock.calls[0][1]).toMatchObject({ purpose: "The router, so the prompt edits it." });
  });
});

describe("made by a prompt (Part 2)", () => {
  const inside = codeInsideOf(tree, C.searchV2)!;
  const diff = lineDiff(codeInsideOf(tree, C.searchV1)!.earlier ? "" : (tree.find((n) => n.id === C.searchV1)!.payload as { source: string }).source, (tree.find((n) => n.id === C.searchV2)!.payload as { source: string }).source);

  it("works the changes out from the earlier version", () => {
    expect(inside.earlier?.id).toBe(C.searchV1);
    expect(inside.version).toBe(2);
    expect(inside.diff?.added).toBe(diff.added);
  });
  it("Changes shows exactly lineDiff's changed lines, with their surrounding code on request", () => {
    open(C.searchV2);
    const shown = screen.getAllByTestId("code-change-line");
    const want = shownDiffLines(inside.diff!, 1);
    expect(shown.length).toBe(want.length);
    expect(shown.filter((row) => row.getAttribute("data-kind") !== "same").length).toBe(inside.diff!.added + inside.diff!.removed);
    fireEvent.click(screen.getByRole("button", { name: CODE_INSIDE_COPY.showMore }));
    expect(screen.getAllByTestId("code-change-line").length).toBe(inside.diff!.lines.length);
  });
  it("Copy resulting code never carries a + or - marker column; Copy changes is the patch", async () => {
    open(C.searchV2);
    const source = (tree.find((n) => n.id === C.searchV2)!.payload as { source: string }).source;
    fireEvent.click(screen.getByRole("button", { name: CODE_INSIDE_COPY.copyResulting }));
    await waitFor(() => expect(copyText).toHaveBeenCalledTimes(1));
    expect(copyText.mock.calls[0][0]).toBe(source);
    fireEvent.click(screen.getByRole("button", { name: CODE_INSIDE_COPY.copyChanges }));
    await waitFor(() => expect(copyText).toHaveBeenCalledTimes(2));
    expect(copyText.mock.calls[1][0]).toBe(patchOf(inside.diff!));
    expect(copyText.mock.calls[1][0]).toMatch(/^[+\- ]/m);
  });
  it("the earlier version is a row that opens it", () => {
    const { onNavigate } = open(C.searchV2);
    fireEvent.click(within(screen.getByTestId("code-version-row")).getByRole("button"));
    expect(onNavigate).toHaveBeenCalledWith(C.searchV1);
  });
  it("draws its sections in the picture's order: changes, version, changed after, outputs, language, then what it does", () => {
    open(C.searchV2);
    const sections = Array.from(screen.getByRole("dialog").querySelectorAll("[data-section]")).map((box) => box.getAttribute("data-section"));
    expect(sections).toEqual(["code", "version", "changed", "outputs", "facts", "does", "use", "permissions"]);
  });
  it("asks Changed after the AI wrote it? and What changed?", () => {
    open(C.searchV2);
    expect(screen.getByText(CODE_INSIDE_COPY.changedAfter)).toBeTruthy();
    expect((screen.getByLabelText(CODE_INSIDE_COPY.changedNote) as HTMLInputElement).value).toBe("Renamed the prop.");
  });
  it("code with no earlier version is the editor with its line count", () => {
    open(C.searchV1);
    expect(screen.queryByTestId("code-changes")).toBeNull();
    expect(screen.getByTestId("edit-code")).toBeTruthy();
    expect(screen.getByRole("dialog").textContent).toContain("3 lines");
  });
});

describe("written by hand (Part 3)", () => {
  it("the manual step lists its code as rows, with Attach code on the head and Remove on each", () => {
    const { h } = open(C.step6);
    const block = screen.getByTestId("edit-manual-code");
    expect(within(block).getByText(CODE_INSIDE_COPY.attachCode)).toBeTruthy();
    const rows = within(block).getAllByTestId("manual-code-row");
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain("deploy.sh");
    expect(rows[0].textContent).toContain("6.1");
    fireEvent.click(within(block).getByRole("button", { name: "Remove deploy.sh" }));
    // The window saves what it queued when Save is pressed.
    saveProgression();
    expect(h.onRemoveInside).toHaveBeenCalledWith(C.deploy);
    fireEvent.click(within(block).getByText(CODE_INSIDE_COPY.attachCode));
    expect(h.onAttachCode).toHaveBeenCalledWith(C.step6);
  });
  it("holds code and nothing else", () => {
    expect(manualCodeOf(tree, C.step6).map((row) => row.id)).toEqual([C.deploy]);
    expect(nestRefusal(tree, C.step3, C.step6)).not.toBeNull();
    expect(nestRefusal(tree, C.router, C.step6)).toBeNull();
  });
  it("the code tile's own window is the editor with Language, What it does and Use this code", () => {
    open(C.deploy);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByTestId("edit-code")).toBeTruthy();
    expect(within(dialog).getByText(CODE_INSIDE_COPY.language)).toBeTruthy();
    expect(within(dialog).getByText(CODE_INSIDE_COPY.whatItDoes)).toBeTruthy();
    expect(within(dialog).getByText(CODE_INSIDE_COPY.useThisCode)).toBeTruthy();
  });
});
