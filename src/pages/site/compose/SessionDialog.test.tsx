// CA-18 P2, SW-06 P2: the Session window, a progression: its questions in order, the review, and its writes through the handlers
// Details used, with the same payloads as the window of fields it replaced.

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { tileView } from "@/dev/fixtures/detailsKinds";

import type { DetailsHandlers, SessionView } from "./DetailsPanel";
import { SessionDialog } from "./SessionDialog";
import { openOptional, openRow } from "./optionalKit";
import { next, openQuestion, questionTitle, saveProgression } from "./progressionKit";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const NAMES = ["onSessionTool", "onSessionMeta", "onSessionGoal", "onSessionExtras", "onSessionTogether", "onAddToSetup", "onNotShared", "onToggleSessionPrompt"] as const;
const handlers = () => Object.fromEntries(NAMES.map((name) => [name, vi.fn()])) as unknown as DetailsHandlers & Record<(typeof NAMES)[number], ReturnType<typeof vi.fn>>;

function view(): SessionView {
  const base = tileView("session", "full") as SessionView;
  return { ...base, editable: { tool: "claude-code", date: "2026-10-08" }, checklist: [{ ordinal: 0, label: "Fix the mobile layout", stepId: "p3" }, { ordinal: 1, label: "Add a footer", stepId: null }], total: 2 };
}

function open(over: Partial<SessionView> = {}, h = handlers(), start?: string) {
  const onClose = vi.fn();
  const v = { ...view(), ...over };
  render(<SessionDialog view={v} handlers={h} inBuild={[]} onClose={onClose} start={start} />);
  return { h, onClose, v };
}

/** A session made here with nothing said yet: no harness, no facts. */
const fresh: Partial<SessionView> = { editable: { tool: null, date: "" }, extras: undefined, goal: undefined, setup: undefined, model: "" };

const dialog = () => screen.getByRole("dialog");
const save = saveProgression;
const calls = (h: ReturnType<typeof handlers>) => NAMES.flatMap((name) => h[name].mock.calls.map((args) => [name, ...args]));
const QUESTIONS = ["Which harness?", "Which model?", "Where did it work?", "What could it do without asking?", "What was set up first?", "What was it for?", "Time, tokens and cost"];

describe("the Session progression", () => {
  it("asks its seven questions in order, one per screen, counting questions, then the review", () => {
    open({}, handlers(), "harness");
    const seen: string[] = [];
    for (let at = 1; at <= QUESTIONS.length; at++) {
      expect(screen.getByTestId("progression-eyebrow").textContent).toBe(`Session 2 · Question ${at} of 7`);
      seen.push(questionTitle());
      next();
    }
    expect(seen).toEqual(QUESTIONS);
    expect(questionTitle()).toBe("Review");
    expect(within(dialog()).getAllByTestId("review-row").map((row) => row.querySelector("label, span")?.textContent)).toEqual(QUESTIONS);
    expect(dialog().textContent).not.toMatch(/\bStep \d+ of\b|\brun\b/);
  });

  it("opens a session that holds answers on the review, each answer with Edit, and an imported one says so", () => {
    open({ editable: undefined });
    expect(questionTitle()).toBe("Review");
    const harness = within(dialog()).getAllByTestId("review-row")[0];
    expect(harness.textContent).toContain("Claude Code");
    expect(harness.textContent).toContain("From the import");
    expect(within(harness).getByRole("button", { name: "Edit: Which harness?" })).toBeTruthy();
    // A question with nothing recorded says so; Where did it work? holds nothing here.
    expect(within(dialog()).getAllByTestId("review-row")[2].textContent).toContain("Not recorded");
  });

  it("opens a new session on question 1; the harness is required: no Skip, and Next waits", () => {
    open(fresh);
    expect(questionTitle()).toBe("Which harness?");
    expect(screen.queryByTestId("progression-skip")).toBeNull();
    expect((screen.getByTestId("progression-next") as HTMLButtonElement).disabled).toBe(true);
    // WD-01: nothing comes before the first question, so it has no Back, and no Cancel.
    expect(screen.queryByTestId("progression-back")).toBeNull();
  });

  it("an answer's Edit opens its question, and Next returns to the review", () => {
    open();
    openQuestion("Where did it work?");
    expect(questionTitle()).toBe("Where did it work?");
    expect(screen.getByTestId("progression-next").textContent).toBe("Review");
    next();
    expect(questionTitle()).toBe("Review");
  });

  it("saves the same payload as the window of fields did, for the same answers", () => {
    // The answers CA-18's test gave the old window: a cost of 3.40 and the command it started with, on a session that ran in the background.
    const { h } = open({ extras: { background: true } });
    openQuestion("Time, tokens and cost");
    const cost = within(dialog()).getByRole("textbox", { name: "What it cost" });
    fireEvent.change(cost, { target: { value: "3.40" } });
    fireEvent.blur(cost);
    next();
    openRow("Started with");
    const started = within(dialog()).getByRole("textbox", { name: "Started with" });
    fireEvent.change(started, { target: { value: "claude -p" } });
    fireEvent.blur(started);
    expect(calls(h)).toEqual([]);
    save();
    expect(h.onSessionExtras).toHaveBeenCalledTimes(1);
    expect(h.onSessionExtras).toHaveBeenCalledWith("s2", { background: true, cost: 3.4, currency: "GBP", startedWith: "claude -p" });
  });

  it("walks every question and writes each fact under its key through its handler", () => {
    const { h } = open({ extras: undefined, goal: undefined }, handlers(), "harness");
    next(); // harness: as it is
    next(); // model
    fireEvent.click(within(dialog()).getByRole("radio", { name: "Cloud sandbox" }));
    // Isolation is asked once it says where it worked.
    fireEvent.click(within(dialog()).getByRole("radio", { name: "Git worktree" }));
    next();
    fireEvent.click(within(dialog()).getByRole("radio", { name: "Asks before risky actions · acceptEdits" }));
    next();
    next(); // setup
    const condition = within(dialog()).getByRole("textbox", { name: "The condition" });
    fireEvent.change(condition, { target: { value: "the tests pass" } });
    fireEvent.blur(condition);
    next();
    next(); // time, tokens and cost
    save();
    expect(calls(h)).toEqual([
      ["onSessionGoal", "s2", { condition: "the tests pass" }],
      ["onSessionExtras", "s2", { environment: "cloud_sandbox", isolation: "worktree", approval_mode: "risky" }],
    ]);
  });

  it("Skip stores nothing: the screen is put back as it opened, and the review says Not recorded", () => {
    const { h } = open({ extras: undefined }, handlers(), "approvals");
    fireEvent.click(within(dialog()).getByRole("radio", { name: /^Full access, never asks/ }));
    fireEvent.click(screen.getByTestId("progression-skip"));
    expect(questionTitle()).toBe("What was set up first?");
    fireEvent.click(screen.getByTestId("progression-back"));
    expect((within(dialog()).getByRole("radio", { name: "Not said" }) as HTMLInputElement).checked).toBe(true);
    for (let i = 0; i < 4; i++) next();
    expect(within(dialog()).getAllByTestId("review-row")[3].textContent).toContain("Not recorded");
    save();
    expect(calls(h)).toEqual([]);
  });

  it("holds the session's approvals, with the harness's own name for each mode and its note under the chosen one", () => {
    open({ tool: "Claude Code", extras: { approval_mode: "reviewer" } });
    openQuestion("What could it do without asking?");
    const text = dialog().textContent ?? "";
    expect(text).toContain("Asks before risky actions · acceptEdits");
    expect(text).toContain("Claude Code: it blocks risky actions rather than asking");
    // The access grid is for a build that holds it, folded under More detail.
    expect(within(dialog()).queryByRole("group", { name: /Access/ })).toBeNull();
    expect(within(dialog()).queryByText("More detail")).toBeNull();
  });

  it("keeps the access grid of a build that holds it under More detail on the approvals screen", () => {
    open({ extras: { access: [{ system: "code", scope: "write" }] } });
    openQuestion("What could it do without asking?");
    expect(within(dialog()).getByText("More detail")).toBeTruthy();
    expect(within(dialog()).queryByTestId("access-control")).toBeNull();
    openRow("Access");
    expect(within(dialog()).getByTestId("access-control")).toBeTruthy();
  });

  it("writes the date, under More detail, through onSessionMeta", () => {
    const { h } = open();
    openRow("Date");
    const field = within(dialog()).getByPlaceholderText("2026-10-12");
    fireEvent.change(field, { target: { value: "2026-10-09" } });
    fireEvent.blur(field);
    expect(h.onSessionMeta).not.toHaveBeenCalled();
    save();
    expect(calls(h)).toEqual([["onSessionMeta", "s2", { date: "2026-10-09" }]]);
  });

  it("says a day that is not one, and does not write it", () => {
    const { h } = open();
    openRow("Date");
    const field = within(dialog()).getByPlaceholderText("2026-10-12");
    fireEvent.change(field, { target: { value: "9 October" } });
    fireEvent.blur(field);
    expect(screen.getByText("Format: 2026-10-12")).toBeTruthy();
    save();
    expect(calls(h)).toEqual([]);
  });

  it("takes a goal off with null", () => {
    const { h } = open({ goal: { condition: "the tests pass", atMost: 40 } });
    openQuestion("What was it for?");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Remove goal" }));
    save();
    expect(calls(h)).toEqual([["onSessionGoal", "s2", null]]);
  });

  it("marks a setup item Not shared (onNotShared), and ticks a prompt under More detail (onToggleSessionPrompt)", () => {
    const { h, v } = open({ setup: [{ id: "su1", kind: "Skill", name: "Brand skill", description: null, notShared: false }] });
    openQuestion("What was set up first?");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Keep private: Brand skill" }));
    next();
    openRow("Prompts shared");
    fireEvent.click(within(within(dialog()).getByRole("group", { name: "Prompts in this session" })).getAllByRole("checkbox")[1]);
    save();
    expect(calls(h)).toEqual(
      expect.arrayContaining([
        ["onNotShared", "su1"],
        ["onToggleSessionPrompt", v, expect.objectContaining({ ordinal: 1 }), true],
      ]),
    );
    expect(calls(h)).toHaveLength(2);
  });

  it("Add to setup opens the file picker at once: it adds files, it is not a draft", () => {
    const { h } = open({ setup: [{ id: "su1", kind: "Skill", name: "Brand skill", description: null, notShared: false }] });
    openQuestion("What was set up first?");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Add to setup" }));
    expect(h.onAddToSetup).toHaveBeenCalledWith("s2");
  });

  it("Escape with nothing changed closes and writes nothing", () => {
    const { h, onClose } = open();
    fireEvent.keyDown(dialog(), { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
    expect(calls(h)).toEqual([]);
  });

  it("Escape with answers not saved asks in the footer: Keep going stays, Discard closes and writes nothing", () => {
    const { h, onClose } = open();
    openRow("Date");
    const field = within(dialog()).getByPlaceholderText("2026-10-12");
    fireEvent.change(field, { target: { value: "2026-10-09" } });
    fireEvent.blur(field);
    fireEvent.keyDown(dialog(), { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    expect(within(screen.getByTestId("modal-footer")).getByText("Discard your answers?")).toBeTruthy();
    // Never a second window.
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    fireEvent.click(within(dialog()).getByRole("button", { name: "Keep going" }));
    expect(screen.queryByText("Discard your answers?")).toBeNull();
    fireEvent.keyDown(dialog(), { key: "Escape" });
    fireEvent.click(within(dialog()).getByRole("button", { name: "Discard" }));
    expect(onClose).toHaveBeenCalled();
    expect(calls(h)).toEqual([]);
  });

  it("the close square on the first question closes and writes nothing", () => {
    const { h, onClose } = open(fresh);
    fireEvent.click(within(dialog()).getByRole("button", { name: /^Close/ }));
    expect(onClose).toHaveBeenCalled();
    expect(calls(h)).toEqual([]);
  });

  it("Enter is Next, but not in a text box of several lines; focus goes to the question and the live region says it", () => {
    vi.useFakeTimers();
    open({}, handlers(), "where");
    fireEvent.keyDown(within(dialog()).getByRole("radio", { name: "Cloud sandbox" }), { key: "Enter" });
    expect(questionTitle()).toBe("What could it do without asking?");
    expect(document.activeElement).toBe(screen.getByTestId("progression-title"));
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(document.querySelector('[data-ui="live-region"]')?.textContent).toBe("Question 4 of 7, What could it do without asking?");
    openQuestionByEdit("What was it for?");
    fireEvent.keyDown(within(dialog()).getByRole("textbox", { name: "The condition" }), { key: "Enter" });
    expect(questionTitle()).toBe("What was it for?");
  });

  it("a session whose client names its harness shows it and does not offer to change it", () => {
    open({ editable: undefined });
    openQuestion("Which harness?");
    expect(within(dialog()).getByText("Claude Code")).toBeTruthy();
    next();
    openOptional();
    expect(within(dialog()).queryByPlaceholderText("2026-10-12")).toBeNull();
  });
});

describe("SW-06a: the session's model is a choice", () => {
  const modelRow = () => within(dialog()).getAllByTestId("review-row")[1];
  const pick = (name: string) => {
    fireEvent.keyDown(within(dialog()).getByRole("button", { name: /^model/ }), { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitemradio", { name }));
  };

  it("an imported session opens on the review, its model From the import", () => {
    open({ editable: undefined });
    expect(questionTitle()).toBe("Review");
    expect(modelRow().textContent).toContain("Sonnet 5.5");
    expect(modelRow().textContent).toContain("From the import");
  });

  it("question 2 changes the model, then Model ID and effort; the review drops From the import, and Save writes it through onSessionMeta", () => {
    const { h } = open({ editable: undefined });
    openQuestion("Which model?");
    const body = within(dialog()).getByTestId("modal-body");
    const [model, id, effort] = [within(body).getByRole("button", { name: /^model/ }), within(body).getByRole("textbox", { name: "Model ID" }), within(body).getByRole("radiogroup", { name: "Reasoning effort" })];
    expect(model.compareDocumentPosition(id) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(id.compareDocumentPosition(effort) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    pick("Opus 5.5");
    next();
    expect(modelRow().textContent).toContain("Opus 5.5");
    expect(modelRow().textContent).not.toContain("From the import");
    expect(h.onSessionMeta).not.toHaveBeenCalled();
    save();
    expect(calls(h)).toEqual([["onSessionMeta", "s2", { model: "Opus 5.5" }]]);
  });

  it("a model the builder already picked is theirs: no From the import", () => {
    open({ editable: undefined, model: "Opus 5.5", ownModel: true });
    expect(modelRow().textContent).toContain("Opus 5.5");
    expect(modelRow().textContent).not.toContain("From the import");
  });

  it("Skip puts the imported model back and writes nothing", () => {
    const { h } = open({ editable: undefined });
    openQuestion("Which model?");
    pick("Opus 5.5");
    fireEvent.click(screen.getByTestId("progression-skip"));
    expect(modelRow().textContent).toContain("From the import");
    openQuestion("Which model?");
    expect(within(dialog()).getByRole("button", { name: /^model/ }).textContent).toContain("Sonnet 5.5");
    save();
    expect(calls(h)).toEqual([]);
  });

  it("a session made here picks its model the same way", () => {
    const { h } = open();
    openQuestion("Which model?");
    pick("Haiku 5.5");
    next();
    expect(modelRow().textContent).not.toContain("From the import");
    save();
    expect(calls(h)).toEqual([["onSessionMeta", "s2", { model: "Haiku 5.5" }]]);
  });
});

describe("SW-06a: access for every build", () => {
  /** The words over the rows ("More detail", "Add access details"): WD-10 drew them over closed rows in place of the CA-28 toggle. */
  const toggle = () => within(dialog()).getByTestId("optional-count");
  const reviewFields = () => {
    openOptional();
    return within(dialog()).getAllByTestId("optional-title").map((title) => title.textContent);
  };

  it("a new build adds access from question 4: Add access details opens the grid, and it saves and shows on the review", () => {
    const { h } = open({ ...fresh, editable: { tool: "claude-code", date: "2026-10-08" } }, handlers(), "approvals");
    expect(toggle().textContent).toBe("Add access details");
    expect(within(dialog()).queryByTestId("access-control")).toBeNull();
    openRow("Access");
    fireEvent.click(within(dialog()).getByRole("checkbox", { name: "Code: write" }));
    for (let i = 0; i < 4; i++) next();
    expect(questionTitle()).toBe("Review");
    expect(reviewFields()).toContain("Access");
    save();
    expect(h.onSessionExtras).toHaveBeenLastCalledWith("s2", { access: [{ system: "code", scope: "write" }] });
  });

  it("a build that holds a grid reads More detail, as before", () => {
    open({ extras: { access: [{ system: "code", scope: "write" }] } });
    openQuestion("What could it do without asking?");
    expect(toggle().textContent).toBe("More detail");
  });

  it("with nothing filled in, the review leaves access out", () => {
    open({ extras: { background: true } });
    expect(reviewFields()).not.toContain("Access");
  });
});

/** From a question, back to the review, then that question's Edit. */
function openQuestionByEdit(title: string) {
  for (let i = 0; i < 8 && questionTitle() !== "Review"; i++) next();
  openQuestion(title);
}
