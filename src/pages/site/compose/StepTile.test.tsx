import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { mapSandboxFixture } from "@/dev/fixtures/mapSandbox";
import type { Step } from "@/lib/build/graph";

import { ListTile, type BuildListProps } from "./BuildList";
import { StepTile } from "./StepTile";

const fixture = mapSandboxFixture("supportInbox");
const none = () => undefined;
const no = async () => false;
const listProps: BuildListProps = {
  phone: false,
  steps: fixture.steps,
  dividers: new Map(),
  names: {},
  suggestions: [],
  intoResult: new Set(),
  results: [],
  selectedId: null,
  onSelect: none,
  onRename: none,
  onMove: none,
  onRemove: none,
  onAccept: none,
  onDismiss: none,
  onAddPrompt: no,
  onAddAgentPrompt: no,
  onAddAgentTo: none,
};

/** The List's foot, or the first of its facts there. */
const USED_IN = /Used in \d+(?:, \d+)*(?: and \d+)?(?: · )?/;

/** The words a tile shows, with what only the List has taken out: the drag handle, the menu, Uses chips, the footer link and,
    since TR-04, its inputs row, which the map says with its lines. */
function wordsOf(card: HTMLElement): string {
  const copy = card.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[aria-label^="Move "], [aria-haspopup="menu"], button').forEach((element) => element.remove());
  copy.querySelectorAll('[data-testid="step-inputs"]').forEach((element) => element.remove());
  // The Uses row: the row whose first words are "Uses".
  copy.querySelectorAll("div").forEach((row) => {
    if (row.firstElementChild?.textContent === "Uses") row.remove();
  });
  return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
}

const kinds = (["p1", "f2", "c5", "k6", "a7", "t8"] as const).map((id) => fixture.steps.find((step) => step.id === id) as Step);

describe("StepTile: the List's tile on the map", () => {
  it.each(kinds.map((step) => [step.kind, step] as const))("%s: the same tile, less the List's own controls", (_kind, step) => {
    const { unmount } = render(<ListTile step={step} index={0} last props={listProps} />);
    const listed = screen.getByTestId("step-card");
    const listWords = wordsOf(listed);
    unmount();

    render(<StepTile tile={{ step }} steps={fixture.steps} />);
    const mapped = screen.getByTestId("step-card");
    // LC-07: the map says where an output is used at the right of its kind line; the List says it in the piece's foot (TR-04).
    const used = within(mapped).queryByTestId("map-used-in");
    expect(used !== null, "both say where it is used, or neither").toBe(USED_IN.test(listWords));
    used?.remove();
    expect(wordsOf(mapped)).toBe(listWords.replace(USED_IN, "").trim());
    expect(within(mapped).queryAllByRole("button", { name: /^Move / })).toHaveLength(0);
    expect(within(mapped).queryByRole("button", { name: /options$/ })).toBeNull();
  });

  it("the Result's card is the List's", () => {
    render(<StepTile tile={{ result: fixture.results[0] }} steps={fixture.steps} />);
    expect(screen.getByTestId("result-card")).toHaveTextContent("Support inbox");
  });

  it("the badge shows the map's number, and only the parts in show", () => {
    const code = fixture.steps.find((step) => step.id === "c5") as Step;
    const { rerender } = render(<StepTile tile={{ step: code }} steps={fixture.steps} badge="S2·2" />);
    expect(screen.getByTestId("step-card")).toHaveTextContent("S2·2");
    expect(screen.getByTestId("code-mono-line")).toBeInTheDocument(); // WD-14: a code tile is its mono line, whatever parts are shown
    rerender(<StepTile tile={{ step: code }} steps={fixture.steps} show={["settings"]} />);
    expect(screen.queryByTestId("code-lines")).toBeNull();
    const prompt = fixture.steps[0];
    rerender(<StepTile tile={{ step: prompt }} steps={fixture.steps} show={[]} />);
    expect(screen.getByTestId("step-card")).not.toHaveTextContent("Label the last 200 emails.");
  });
});
