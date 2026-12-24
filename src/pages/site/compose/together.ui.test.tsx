// CA-05 P5 — sessions at the same time on screen: Session Details names them and the copy of the code; the List and
// the build page say it under the head.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildSteps, sessionGroups } from "@/lib/build/graph";
import { readerSteps } from "@/lib/build/readerSteps";
import { ISOLATION_LABEL } from "@/lib/build/sessionAccess";
import type { NodeTree } from "@/lib/build/types";
import { StepsList } from "@/pages/site/build/BuildSteps";
import type { BuildStepsView } from "@/pages/site/build/buildModel";

import { BuildList } from "./BuildList";
import { dividers } from "./buildListModel";
import type { SessionView } from "./DetailsPanel";
import { SessionDialog } from "./SessionDialog";
import { openRow } from "./optionalKit";
import { openSessions } from "@/test/openSessions";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
// The menu of sessions stays open while more are ticked, and hides the window from the tree: Save is found through it.
const save = () => fireEvent.click(within(screen.getByRole("dialog", { hidden: true })).getByRole("button", { name: "Save", hidden: true }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const prompt = (id: string, position: number, session: string): NodeTree =>
  ({ id, build_id: "b", contributor_id: null, parent_id: null, position, type: "prompt", title: null, note: null, payload: { text: `Do ${id}.`, session }, source_ref: null, event_id: null, is_gap: false, created_at: "", updated_at: "", children: [] }) as NodeTree;
const tree = [prompt("p1", 1, "typed-a"), prompt("p2", 2, "typed-b"), prompt("p3", 3, "typed-c")];
const meta = {
  "typed-a": { tool: "claude-code", date: "2026-10-12" },
  "typed-b": { tool: "claude-code", date: "2026-10-12", parallelWith: ["typed-c"], ownCopy: "fix-totals" },
  "typed-c": { tool: "claude-code", date: "2026-10-12", parallelWith: ["typed-b"] },
};

const session = (over: Partial<SessionView> = {}): SessionView => ({ kind: "session", key: "typed-b", number: 2, tool: "Claude Code", model: "", date: "12 Oct", inBuild: 1, total: 1, status: "ready", checklist: [], ...over });
const OTHERS = [
  { key: "typed-a", label: "Session 1 · Claude Code" },
  { key: "typed-c", label: "Session 3 · Claude Code" },
];
function mount(view: SessionView) {
  const onSessionExtras = vi.fn();
  const onSessionTogether = vi.fn();
  render(<SessionDialog view={view} onClose={vi.fn()} handlers={{ onSessionExtras: onSessionExtras, onSessionTogether: onSessionTogether, onRename: vi.fn(), onModel: vi.fn(), onAddUse: vi.fn(), onRemoveUse: vi.fn(), onRuns: vi.fn(), onRemoveInside: vi.fn(), onToggleSessionPrompt: vi.fn(), onDownload: vi.fn(), onFields: vi.fn(), onAddPicture: vi.fn(), onUseAsCover: vi.fn() }} />);
  return { onSessionExtras, onSessionTogether };
}

describe("Session window › Ran at the same time as, Own copy of the code", () => {
  it("lists the other sessions and allows more than one", () => {
    const { onSessionTogether } = mount(session({ others: OTHERS, extras: { parallelWith: ["typed-c"] } }));
    // SW-06: the review keeps it under More detail.
    openRow("Ran alongside");
    fireEvent.keyDown(screen.getByRole("button", { name: "Ran alongside" }), { key: "Enter" });
    const items = screen.getAllByRole("menuitemcheckbox");
    expect(items.map((item) => item.textContent)).toEqual(["Session 1 · Claude Code", "Session 3 · Claude Code"]);
    expect(items[1].getAttribute("aria-checked")).toBe("true");
    fireEvent.click(items[0]);
    save();
    expect(onSessionTogether).toHaveBeenCalledWith("typed-b", ["typed-c", "typed-a"]);
  });

  it("has no menu when the build has no other session", () => {
    mount(session());
    // SW-06: the review keeps it under More detail.
    expect(screen.queryByRole("button", { name: "Ran alongside" })).toBeNull();
  });

  it("saves the name of the copy and keeps the rest of the entry", () => {
    const { onSessionExtras } = mount(session({ extras: { cost: 2, currency: "GBP" } }));
    // SW-06: the review keeps it under More detail.
    openRow("Own copy of the code");
    const field = screen.getByRole("textbox", { name: "Own copy of the code" });
    fireEvent.change(field, { target: { value: "fix-totals" } });
    fireEvent.blur(field);
    save();
    expect(onSessionExtras).toHaveBeenCalledWith("typed-b", { cost: 2, currency: "GBP", ownCopy: "fix-totals" });
  });
});

describe("Session window › how it was kept apart, beside Own copy of the code", () => {
  it.each([
    [{ ownCopy: "fix-totals", isolation: "worktree" as const }, "fix-totals · Git worktree"],
    [{ isolation: "none" as const }, "No isolation"],
    [{ isolation: "container" as const }, "Container"],
  ])("says it with or without a branch: %o", (extras, said) => {
    mount(session({ extras }));
    expect(screen.getByRole("button", { name: /^Own copy of the code/ }).textContent).toContain(said);
    openRow("Own copy of the code");
    expect((within(screen.getByRole("radiogroup", { name: "Isolation" })).getByRole("radio", { checked: true }) as HTMLInputElement).closest("label")?.textContent).toBe(ISOLATION_LABEL[extras.isolation]);
  });
});

describe("the line under the head", () => {
  it("is in the List and on the build page", () => {
    const steps = buildSteps(tree);
    const groups = sessionGroups(steps, [], {}, meta as never);
    render(
      <MemoryRouter>
        <BuildList phone={false} steps={steps} dividers={dividers(steps, groups)} names={{}} suggestions={[]} intoResult={new Set()} results={[]} selectedId={null} onSelect={vi.fn()} onRename={vi.fn()} onMove={vi.fn()} onRemove={vi.fn()} onAccept={vi.fn()} onDismiss={vi.fn()} onAddPrompt={vi.fn(async () => true)} onAddAgentPrompt={vi.fn(async () => true)} onAddAgentTo={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getAllByTestId("facts-line").map((line) => line.textContent)).toEqual(["fix-totals · Ran beside Session 3", "Ran beside Session 2"]);
    // Nothing to go to it with: the number is plain.
    expect(screen.queryByRole("button", { name: "Session 3" })).toBeNull();
    cleanup();
    const view = { steps: readerSteps(tree, { sessions: [], excluded_models: [], sessions_meta: meta as never }), results: [], need: [], counts: "", map: { groups: sessionGroups(buildSteps(tree), [], {}, meta as never), files: [], tools: [], results: [] }, mapAvailable: false, onCopy: vi.fn(), resolveMedia: () => undefined, otherBody: () => null, focus: null } as unknown as BuildStepsView;
    render(
      <MemoryRouter>
        <StepsList view={view} phone={false} announce={() => undefined} />
      </MemoryRouter>,
    );
    openSessions();
    expect(screen.getAllByTestId("facts-line")[0].textContent).toBe("fix-totals · Ran beside Session 3");
    expect(screen.getByRole("button", { name: "Session 3" }).textContent).toBe("3");
  });

  it("is absent when no session is marked", () => {
    const steps = buildSteps(tree);
    const groups = sessionGroups(steps, [], {}, { "typed-a": meta["typed-a"], "typed-b": { tool: "claude-code", date: "2026-10-12" }, "typed-c": { tool: "claude-code", date: "2026-10-12" } } as never);
    render(
      <MemoryRouter>
        <BuildList phone={false} steps={steps} dividers={dividers(steps, groups)} names={{}} suggestions={[]} intoResult={new Set()} results={[]} selectedId={null} onSelect={vi.fn()} onRename={vi.fn()} onMove={vi.fn()} onRemove={vi.fn()} onAccept={vi.fn()} onDismiss={vi.fn()} onAddPrompt={vi.fn(async () => true)} onAddAgentPrompt={vi.fn(async () => true)} onAddAgentTo={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId("session-beside")).toBeNull();
  });
});
