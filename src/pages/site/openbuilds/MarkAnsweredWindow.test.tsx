// CM-05 Part 2: the Mark answered window. Choose replies, add a note, or neither; the preview shows what readers will see.

import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

class NoResize {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", NoResize);

import { MARK_ANSWERED_COPY, MarkAnsweredWindow } from "./MarkAnsweredWindow";

const replies = [
  { id: "r1", author: "Kit Ward", age: "5h", line: "Cache the rubric." },
  { id: "r2", author: "Ola Ade", age: "2h", line: "Suggested edit: Score" },
];

function draw(extra: Partial<Parameters<typeof MarkAnsweredWindow>[0]> = {}) {
  const onMark = vi.fn();
  const onClose = vi.fn();
  render(<MarkAnsweredWindow kind="Ask for help" space="Claude Code" title="Make the scorer faster" starter="Maya" replies={replies} onMark={onMark} onClose={onClose} {...extra} />);
  return { onMark, onClose, window: screen.getByTestId("mark-answered-window") };
}

describe("Mark answered", () => {
  it("says what it is, where, and who may undo it", () => {
    const { window } = draw();
    expect(within(window).getByText("Ask for help · Claude Code")).toBeInTheDocument();
    expect(within(window).getByText(MARK_ANSWERED_COPY.hint)).toBeInTheDocument();
    expect(within(window).getByText(MARK_ANSWERED_COPY.footer)).toBeInTheDocument();
    expect(within(window).getByText(MARK_ANSWERED_COPY.preview)).toBeInTheDocument();
  });

  it("can be marked without choosing anything", () => {
    const { window, onMark } = draw();
    fireEvent.click(within(window).getByRole("button", { name: MARK_ANSWERED_COPY.submit }));
    expect(onMark).toHaveBeenCalledWith({ note: null, replyIds: [] });
  });

  it("keeps the chosen replies in the thread's order, whatever order they were ticked in, and previews them", () => {
    const { window, onMark } = draw();
    const boxes = within(window).getAllByRole("checkbox");
    fireEvent.click(boxes[1]);
    fireEvent.click(boxes[0]);
    fireEvent.change(within(window).getByLabelText(/Note/), { target: { value: "  Both helped.  " } });
    const preview = within(window).getByTestId("answer-note");
    expect(preview).toHaveTextContent("Maya marked this answered");
    expect(preview).toHaveTextContent("“Both helped.”");
    expect(preview.textContent).toMatch(/Kit Ward, 5h[\s\S]*Ola Ade, 2h/);
    // The preview has no links to follow and no Undo.
    expect(within(preview).queryByRole("link")).toBeNull();
    expect(within(preview).queryByRole("button")).toBeNull();
    fireEvent.click(within(window).getByRole("button", { name: MARK_ANSWERED_COPY.submit }));
    expect(onMark).toHaveBeenCalledWith({ note: "Both helped.", replyIds: ["r1", "r2"] });
  });

  it("starts from what was chosen last time, without a reply that is gone", () => {
    const { window, onMark } = draw({ initial: { note: "Old", replyIds: ["r2", "gone"] } });
    fireEvent.click(within(window).getByRole("button", { name: MARK_ANSWERED_COPY.submit }));
    expect(onMark).toHaveBeenCalledWith({ note: "Old", replyIds: ["r2"] });
  });

  it("says so when there are no replies yet", () => {
    const { window } = draw({ replies: [] });
    expect(within(window).getByText(MARK_ANSWERED_COPY.noReplies)).toBeInTheDocument();
  });
});
