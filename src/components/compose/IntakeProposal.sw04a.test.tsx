// SW-04a P1: the review on /compose/start draws an import's prompts as groups through the List's tile, with SW-02's numbers, and
// the file its reader could not place under "Not sent with a step". "Send with Step 2" puts it in Step 2's group, "Leave as its
// own step" makes it a step, and the proposal written carries the choice. Nothing is fetched.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { keepEverything, type ProposedEvent, type TranscriptProposal } from "@/lib/build/intake";
import { looseFilesOf, proposalPreview, withLooseChoices, type LooseChoice, type LooseChoices } from "@/lib/build/proposalGroups";
import { UNPLACED_COPY } from "@/pages/site/compose/UnplacedFiles";

import { IntakeProposal } from "./IntakeProposal";

afterEach(cleanup);

const event = (ordinal: number, text: string, items: NonNullable<ProposedEvent["payload"]["items"]>): ProposedEvent => ({
  ordinal,
  kind: "prompt",
  visibility: "public",
  occurred_at: null,
  payload: { text, response_summary: null, items },
  source_ref: { source: "transcript", session_id: "s-1", index: ordinal * 2 - 1 } as ProposedEvent["source_ref"],
  inferred: false,
  inferred_reason: null,
});

const proposal: TranscriptProposal = {
  events: [
    event(1, "Write the brief", [{ role: "sent", name: "brief.md", text: "# Brief", mime: "text/markdown", size: 7, hash: null }]),
    event(2, "Build the page", [{ role: "loose", name: "notes.txt", text: "Notes", mime: "text/plain", size: 5, hash: null }]),
    event(3, "Add the menu", []),
  ],
  nodes: [],
  summary: {
    session_id: "s-1",
    source_hint: null,
    detected_format: "claude",
    detected_labels: { user: [], assistant: [] },
    turn_count: 6,
    user_turn_count: 3,
    assistant_turn_count: 3,
    event_count: 3,
    node_count: 0,
    character_count: 0,
    line_count: 0,
    proposed_title: null,
    proposed_outcome: null,
  },
  warnings: [],
};

function Review({ onChoices }: { onChoices?: (choices: LooseChoices) => void }) {
  const [choices, setChoices] = useState<LooseChoices>(() => new Map());
  const choose = (key: string, choice: LooseChoice) =>
    setChoices((before) => {
      const next = new Map(before).set(key, choice);
      onChoices?.(next);
      return next;
    });
  return (
    <MemoryRouter>
      <IntakeProposal proposal={proposal} selection={keepEverything(proposal)} onChange={() => undefined} onConfirm={() => undefined} onSkip={() => undefined} isWriting={false} error={null} looseChoices={choices} onLooseChoice={choose} />
    </MemoryRouter>
  );
}

const steps = () => screen.getByTestId("intake-steps");
const list = () => screen.getByTestId("intake-steps-list");

describe("the review's steps", () => {
  it("draws each prompt as a group with SW-02's numbers, and the unplaced file under Not sent with a step", () => {
    render(<Review />);
    expect(list().textContent).toMatch(/Write the brief/);
    expect(list().textContent).toMatch(/brief\.md/);
    expect(list().textContent).toMatch(/Build the page/);
    // The loose file is not among the steps; it waits under its own heading with both actions.
    expect(list().textContent).not.toMatch(/notes\.txt/);
    const loose = within(steps()).getByTestId("unplaced-files");
    expect(within(loose).getByRole("heading", { name: UNPLACED_COPY.heading })).toBeTruthy();
    expect(within(loose).getByText("notes.txt")).toBeTruthy();
    const select = within(loose).getByRole("combobox") as HTMLSelectElement;
    const preview = proposalPreview(proposal);
    expect([...select.options].map((option) => option.textContent?.split(" · ")[0])).toEqual([...preview.steps.values()].map((step) => `Step ${step.number}`));
    // It came on the second prompt's turn, so that step is offered first.
    expect(within(loose).getByRole("button", { name: UNPLACED_COPY.sendWith(preview.steps.get(2)?.number ?? "") })).toBeTruthy();
  });

  it("Send with Step n puts it in that step's group, and the proposal written carries it there", () => {
    let chosen: LooseChoices = new Map();
    render(<Review onChoices={(next) => (chosen = next)} />);
    const number = proposalPreview(proposal).steps.get(2)?.number ?? "";
    fireEvent.click(within(steps()).getByRole("button", { name: UNPLACED_COPY.sendWith(number) }));
    expect(within(steps()).queryByTestId("unplaced-files")).toBeNull();
    expect(list().textContent).toMatch(/notes\.txt/);
    const written = withLooseChoices(proposal, chosen);
    expect(written.events[1].payload.items).toEqual([{ role: "sent", name: "notes.txt", text: "Notes", mime: "text/plain", size: 5, hash: null }]);
    expect(written.events[0]).toBe(proposal.events[0]);
  });

  it("Leave as its own step takes it off the list and draws it as a step", () => {
    let chosen: LooseChoices = new Map();
    render(<Review onChoices={(next) => (chosen = next)} />);
    fireEvent.click(within(steps()).getByRole("button", { name: UNPLACED_COPY.leave }));
    expect(within(steps()).queryByTestId("unplaced-files")).toBeNull();
    expect(list().textContent).toMatch(/notes\.txt/);
    // Left where the reader found it: the proposal written is the one read.
    expect(withLooseChoices(proposal, chosen)).toBe(proposal);
  });
});

describe("the loose files and the choices, as plain rules", () => {
  it("finds the one loose file and keys it by its turn", () => {
    expect(looseFilesOf(proposal).map((file) => [file.key, file.item.name])).toEqual([["2:0", "notes.txt"]]);
  });

  it("moves a file sent with another step to that step's event", () => {
    const written = withLooseChoices(proposal, new Map([["2:0", 3]]));
    expect(written.events[1].payload.items).toEqual([]);
    expect(written.events[2].payload.items).toEqual([{ role: "sent", name: "notes.txt", text: "Notes", mime: "text/plain", size: 5, hash: null }]);
  });

  it("numbers the preview as the List numbers it: the attachment does not take a step number", () => {
    const preview = proposalPreview(proposal);
    expect([...preview.steps.keys()]).toEqual([1, 2, 3]);
    expect(new Set([...preview.steps.values()].map((step) => step.number)).size).toBe(3);
  });
});

describe("MC-03: what a connector send says about itself", () => {
  it("shows the send line under the source line, as data", () => {
    render(
      <MemoryRouter>
        <IntakeProposal proposal={proposal} selection={keepEverything(proposal)} onChange={() => undefined} onConfirm={() => undefined} onSkip={() => undefined} isWriting={false} error={null} sourceLine="From Claude, 3 steps" sendLine="Sent by Claude from what it was given · coverage not known" />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("import-send-line").textContent).toBe("Sent by Claude from what it was given · coverage not known");
  });

  it("shows nothing when there is no send line", () => {
    render(
      <MemoryRouter>
        <IntakeProposal proposal={proposal} selection={keepEverything(proposal)} onChange={() => undefined} onConfirm={() => undefined} onSkip={() => undefined} isWriting={false} error={null} sourceLine="From Claude, 3 steps" />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId("import-send-line")).toBeNull();
  });
});
