// CA-18 P1, P3: the modal and Details are the same sections. For every kind, a tile's window (in edit mode) and its Details are
// rendered for the same tile, and the section labels Details draws appear in the window, in the same order. Details leaves the
// empty ones out, so it can draw fewer; it never draws one the window lacks, and never in another order.

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildFacts, tileView } from "@/dev/fixtures/detailsKinds";
import { TILE_KINDS, readSections, sectionsOf, type TileKind } from "@/lib/build/tileSections";

import { DetailsPanel, type DetailsHandlers } from "./DetailsPanel";
import { TileEditDialog } from "./TileEditDialog";
import { FullPromptWindow } from "@/components/build/FullPromptWindow";
import { sandboxListProps } from "@/dev/fixtures/sandbox";
import type { PromptView } from "./DetailsPanel";
import { openOptional } from "./optionalKit";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const handlers = () => ({ onRename: vi.fn(), onModel: vi.fn(), onAddUse: vi.fn(), onRemoveUse: vi.fn(), onRuns: vi.fn(), onRemoveInside: vi.fn(), onToggleSessionPrompt: vi.fn(), onDownload: vi.fn(), onFields: vi.fn(), onAddPicture: vi.fn(), onUseAsCover: vi.fn(), onExtras: vi.fn(), onRuntime: vi.fn(), onRunsWhen: vi.fn(), onAgentSetup: vi.fn(), onAgentNotes: vi.fn(), onModelRun: vi.fn(), onCheckRuns: vi.fn(), onCheckCases: vi.fn(), onToolConnection: vi.fn(), onManual: vi.fn(), onInstructions: vi.fn(), onSessionExtras: vi.fn(), onSessionGoal: vi.fn(), onSessionMeta: vi.fn(), onSessionTogether: vi.fn(), onNotShared: vi.fn(), onAddToSetup: vi.fn(), onAddMade: vi.fn(), onRemoveMade: vi.fn(), onAttach: vi.fn(), onTrainedOn: vi.fn() }) as unknown as DetailsHandlers;

/** Where each label first appears as an element's own words (a choice among options is not a heading): its place in the document. */
function positions(root: HTMLElement, labels: readonly string[]): (number | null)[] {
  const all = [...root.querySelectorAll("*")];
  const choice = 'button[aria-pressed], [role="radio"], [role="menuitem"], [role="menuitemradio"], [role="option"], option';
  const own = (element: Element) =>
    Array.from(element.childNodes)
      .filter((node) => node.nodeType === 3)
      .map((node) => node.textContent ?? "")
      .join("")
      .trim();
  return labels.map((label) => {
    const at = all.findIndex((element) => own(element) === label && !element.closest(choice));
    return at < 0 ? null : at;
  });
}

/** The labels Details draws, from the DOM. */
const detailsLabels = (): string[] => screen.getAllByTestId("details-section").map((section) => section.querySelector("h4")?.textContent ?? "");

/** Details' section, and the window field that holds it. */
const SESSION_EXTRAS_AS: Record<string, string> = { "Cost and tokens": "What it cost", "At the same time as": "Ran alongside" };

/** SW-07: the kinds whose window is a progression are held by their review, below. */
const PROGRESSION_KINDS: readonly TileKind[] = ["tool", "agent", "team", "manual", "check"];
/** TR-10: a command and a text are written in windows of their own (AddCommandDialog, AddTextDialog), never in TileEditDialog. */
const WINDOW_KINDS: readonly TileKind[] = TILE_KINDS.filter((kind) => !["prompt", "file", "session", "dataset", "command", "text", ...PROGRESSION_KINDS].includes(kind));

/** WD-07: Details' dataset section, and the field of the dataset window that holds it. */
const DATASET_WINDOW_AS: Record<string, string> = {
  Summary: "Role",
  Gaps: "Rebuild and reuse",
  "What it is and how it was used": "What is this data, and what did you use it for here?",
  Use: "Role",
  Licence: "Terms",
  "Sample records": "Publish this row",
  "Chunk strategy": "Chunking",
  "Chunk size": "Chunking",
  "Chunk overlap": "Chunking",
  "Embedding model": "Chunking",
  Chunking: "Chunking",
};

/** SW-07: Details' section, and the question of a progression that asks it. */
/** SW-08 P1: the Team progression: a team's agents are its first question (an agent's Inside is its prompts, under More detail). */
const TEAM_REVIEW_AS: Record<string, string> = { Inside: "Which agents are in it?", Agents: "Which agents are in it?", Access: "Workspace" };
const PROGRESSION_REVIEW_AS: Record<string, string> = {
  Tool: "Which tool?",
  "Connection method": "How was it connected?",
  "Actions performed": "What did it do?",
  Permissions: "What did it do?",
  "Required plan": "What does it need?",
  "Setup steps": "What does it need?",
  Alternatives: "What does it need?",
  // SW-08 P2: the Manual step progression.
  Where: "Where?",
  "What was done": "What was done?",
  Picture: "What came of it?",
  // SW-08 P3: the Check progression.
  "Test description": "What did it test?",
  "Pass criteria": "What did it test?",
  "Test method": "How was it tested?",
  Reviewer: "How was it tested?",
  "Scoring method": "How was it tested?",
  "Met and total": "What happened?",
  "Test cases": "What happened?",
  "Failure notes": "What happened?",
  "Date tested": "What happened?",
  "Where to see it": "Where can it be seen?",
  "Model tested": "Which model and version?",
  // SW-07 P2: the Agent progression.
  "System instructions": "What is it called, and what is it for?",
  "Team instructions": "Which agents are in it?",
  "When it starts": "When does it start?",
  Models: "What can it use?",
  Harness: "What can it use?",
  "Available tools": "What can it use?",
  Memory: "What does it remember between sessions?",
  "Supporting model calls": "What can it use?",
  Approvals: "What could it do without asking?",
  "Other limits": "What else limits it?",
  "Output and destination": "What did it produce?",
  "Sample transcript": "What does its work look like?",
  "How they worked together": "How did they work together?",
};

/** SW-06: Details' session section, and the question or More detail field of the Session progression that holds it. */
const SESSION_REVIEW_AS: Record<string, string> = {
  "Harness and model": "Which harness?",
  "Worked until": "What was it for?",
  "Cost and tokens": "Time, tokens and cost",
  "At the same time as": "Ran alongside",
  Setup: "What was set up first?",
};

describe("a tile's window and its Details share their sections (CA-18)", () => {
  it.each(WINDOW_KINDS)("%s: every section Details draws is in the window, in the same order", (kind) => {
    const view = tileView(kind, "full");
    render(<DetailsPanel phone={false} view={view} build={buildFacts} {...handlers()} />);
    const drawn = detailsLabels();
    expect(drawn.length, `${kind} draws sections`).toBeGreaterThan(0);
    cleanup();
    render(<TileEditDialog view={view} handlers={handlers()} inBuild={[]} onClose={vi.fn()} />);
    openOptional();
    // CA-28: a session's extras are the window's own Optional fields, one each, in the window's words.
    const inWindow = drawn.map((label) => SESSION_EXTRAS_AS[label] ?? label);
    const at = positions(screen.getByRole("dialog"), inWindow);
    const missing = drawn.filter((_, i) => at[i] === null);
    expect(missing, `${kind}: in Details but not in its window`).toEqual([]);
    const found = at.filter((position): position is number => position !== null);
    expect(found, `${kind}: the order differs`).toEqual([...found].sort((a, b) => a - b));
  });

  it("dataset (WD-07): every section Details draws is in the window, which asks in the order of its four groups, not Details'", () => {
    const view = tileView("dataset", "full");
    render(<DetailsPanel phone={false} view={view} build={buildFacts} {...handlers()} />);
    const drawn = detailsLabels();
    expect(drawn.length).toBeGreaterThan(0);
    cleanup();
    render(<TileEditDialog view={view} handlers={handlers()} inBuild={[]} onClose={vi.fn()} />);
    const body = screen.getByRole("dialog");
    // The window shows what it holds as the label of a field, a fact of its structure or a row of Rebuild and reuse.
    const words = [...body.querySelectorAll("label, h3, button, dt, span, p")].map((element) => element.textContent ?? "").join("\n");
    expect(drawn.filter((label) => !words.includes(DATASET_WINDOW_AS[label] ?? label))).toEqual([]);
  });

  it("session (SW-06): every section Details draws is on the progression's review, a question or a field under More detail", () => {
    const view = tileView("session", "full");
    render(<DetailsPanel phone={false} view={view} build={buildFacts} {...handlers()} />);
    const drawn = detailsLabels();
    expect(drawn.length).toBeGreaterThan(0);
    cleanup();
    render(<TileEditDialog view={view} handlers={handlers()} inBuild={[]} onClose={vi.fn()} />);
    // The review asks in the progression's order (README Decision 6), not Details': only that each is there is held.
    openOptional();
    const at = positions(screen.getByRole("dialog"), drawn.map((label) => SESSION_REVIEW_AS[label] ?? label));
    expect(drawn.filter((_, i) => at[i] === null)).toEqual([]);
  });

  it.each(PROGRESSION_KINDS)("%s (SW-07): every section Details draws is on the progression's review, a question or under More detail", (kind) => {
    const view = tileView(kind, "full");
    render(<DetailsPanel phone={false} view={view} build={buildFacts} {...handlers()} />);
    const drawn = detailsLabels();
    expect(drawn.length).toBeGreaterThan(0);
    cleanup();
    render(<TileEditDialog view={view} handlers={handlers()} inBuild={[]} onClose={vi.fn()} />);
    openOptional();
    const at = positions(screen.getByRole("dialog"), drawn.map((label) => (kind === "team" ? TEAM_REVIEW_AS[label] : undefined) ?? PROGRESSION_REVIEW_AS[label] ?? label));
    expect(drawn.filter((_, i) => at[i] === null)).toEqual([]);
  });

  it("a prompt: the prompt window has the sections Details draws, in order", () => {
    const view = tileView("prompt", "full") as PromptView;
    render(<DetailsPanel phone={false} view={view} build={buildFacts} {...handlers()} />);
    const drawn = detailsLabels();
    cleanup();
    const base = sandboxListProps("bakery");
    render(<FullPromptWindow steps={base.steps} openId="p3" mode="maker" onClose={vi.fn()} onTitle={vi.fn()} onReply={vi.fn()} onExtras={vi.fn()} onText={vi.fn()} details={() => ({ ...view, id: "p3" })} handlers={handlers() as never} />);
    // F36: the model is drawn once, in the window's own Model section, so Model settings holds nothing here and Optional starts closed.
    openOptional();
    // CA-28: a session's extras are the window's own Optional fields, one each, in the window's words.
    const inWindow = drawn.map((label) => SESSION_EXTRAS_AS[label] ?? label);
    const at = positions(screen.getByRole("dialog"), inWindow);
    expect(drawn.filter((_, i) => at[i] === null)).toEqual([]);
    const found = at.filter((position): position is number => position !== null);
    expect(found).toEqual([...found].sort((a, b) => a - b));
  });

  it("every kind's list names the same sections whether Details draws them or leaves them empty", () => {
    for (const kind of TILE_KINDS) {
      const { sections, notSet } = readSections(tileView(kind, "full"), buildFacts);
      // UX-02 P9: a section read from the tile (a file's type and place) is never named as not set.
      const readOnly = sectionsOf(kind).filter((s) => ["type", "place"].includes(s.key) && !sections.some((drawn) => drawn.key === s.key)).map((s) => s.label);
      expect([...sections.map((s) => s.label), ...notSet, ...readOnly].sort(), kind).toEqual(sectionsOf(kind).map((s) => s.label).sort());
    }
  });
});
