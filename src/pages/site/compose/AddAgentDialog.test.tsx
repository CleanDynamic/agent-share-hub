import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AddAgentDialog, AGENT_DIALOG_COPY, DEFAULT_AGENT_MODEL, type AddAgentDialogProps, type AgentCurrent } from "./AddAgentDialog";
import { withHarness } from "./AgentSetupFields";
import { next, openQuestion, questionTitle, reviewLines } from "./progressionKit";

let phone = false;
beforeEach(() => {
  phone = false;
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: phone && /max-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function openAny(over: Partial<AddAgentDialogProps> = {}) {
  const props: AddAgentDialogProps = { open: true, onOpenChange: vi.fn(), nextNumber: 4, onAdd: vi.fn(), ...over };
  render(<AddAgentDialog {...props} />);
  return props;
}

const Q = AGENT_DIALOG_COPY.questions;
const save = () => fireEvent.click(screen.getByTestId("progression-save"));
const nextButton = () => screen.getByTestId("progression-next") as HTMLButtonElement;
const named = (value: string) => fireEvent.change(screen.getByLabelText("Name"), { target: { value } });
/** Next until the review. */
function toReview() {
  for (let i = 0; i < 10 && screen.queryByTestId("progression-next"); i += 1) next();
}
const added = (props: AddAgentDialogProps) => vi.mocked(props.onAdd!).mock.calls[0][0];

describe("every question, as an agent added inside a team is asked them (SW-07 P2)", () => {
  // AG-02: any other agent says first what is being recorded (AddAgentPaths.test.tsx).
  const open = (over: Partial<AddAgentDialogProps> = {}) => openAny({ kindFixed: true, ...over });

  it("asks its questions one a screen, the name first and required; what ends each run is the one title that says run", () => {
    open();
    expect(questionTitle()).toBe(Q.name);
    expect(nextButton().disabled).toBe(true);
    named("Order checker");
    expect(nextButton().disabled).toBe(false);
    const titles = [questionTitle()];
    while (screen.queryByTestId("progression-next")) {
      next();
      if (!screen.queryByTestId("progression-review")) titles.push(questionTitle());
    }
    expect(titles).toEqual([Q.name, Q.starts, Q.finishes, Q.uses, Q.approvals, Q.produced]);
    expect(titles.filter((title) => title !== Q.finishes).join(" ")).not.toMatch(/\bruns?\b/i);
    expect(screen.getAllByTestId("review-row").length).toBeGreaterThanOrEqual(6);
  });

  it("hands back today's payload for the answers both give: the name trimmed, the default model, no runs", () => {
    const props = open();
    named("  Order checker ");
    toReview();
    save();
    expect(props.onAdd).toHaveBeenCalledWith({ kind: "agent", name: "Order checker", model: DEFAULT_AGENT_MODEL, harness: null, tools: [], from: { name: { from: "you" }, model: { from: "you" } } });
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("adds the purpose and the starts, finishes and at_once, and writes the nearest runs for a schedule", () => {
    const props = open();
    named("Menu writer");
    fireEvent.change(screen.getByLabelText(AGENT_DIALOG_COPY.purpose), { target: { value: " Writes the weekly menu " } });
    next();
    fireEvent.click(screen.getByRole("checkbox", { name: "On a schedule" }));
    fireEvent.change(screen.getByLabelText("Schedule"), { target: { value: "Mondays 07:00" } });
    next();
    // AG-09: a schedule's end is its own question.
    expect(questionTitle()).toBe(Q.scheduleEnds);
    fireEvent.click(screen.getByRole("radio", { name: "On a date" }));
    fireEvent.change(screen.getByLabelText("The date"), { target: { value: "31 January 2027" } });
    next();
    fireEvent.click(screen.getByRole("checkbox", { name: "A condition is met" }));
    fireEvent.change(screen.getByLabelText("The condition"), { target: { value: "the menu is approved" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "A limit is reached" }));
    fireEvent.change(screen.getByLabelText("At most: number of times"), { target: { value: "3" } });
    next();
    expect(questionTitle()).toBe(Q.atOnce);
    fireEvent.click(screen.getByRole("radio", { name: "Several" }));
    fireEvent.change(screen.getByLabelText("How many"), { target: { value: "4" } });
    fireEvent.blur(screen.getByLabelText("How many"));
    toReview();
    save();
    expect(added(props)).toMatchObject({
      purpose: "Writes the weekly menu",
      runs: { how: "schedule", detail: "Mondays 07:00" },
      behaviour: { starts: [{ on: "schedule", detail: "Mondays 07:00" }], scheduleEnds: { how: "date", detail: "31 January 2027" }, finishes: { ends: ["condition", "limit"], condition: "the menu is approved", limits: [{ n: 3, of: "times" }] }, atOnce: 4 },
    });
  });

  it("takes any number of starts, and asks How many at once only for a schedule, an event or a script", () => {
    const props = open();
    named("Helper");
    next();
    fireEvent.click(screen.getByRole("checkbox", { name: "When I asked" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "All the time, in the background" }));
    next();
    expect(questionTitle()).toBe(Q.scheduleEnds);
    next();
    next();
    expect(questionTitle()).toBe(Q.uses);
    toReview();
    save();
    expect(added(props)).not.toHaveProperty("runs");
    expect(added(props).behaviour?.starts.map((entry) => entry.on)).toEqual(["asked", "background"]);
  });

  it("an event start writes the nearest runs as an event", () => {
    const props = open();
    named("Inbox triage");
    next();
    fireEvent.click(screen.getByRole("checkbox", { name: "When something happened" }));
    fireEvent.change(screen.getByLabelText("Triggering event"), { target: { value: " A new email arrives " } });
    toReview();
    save();
    expect(added(props).runs).toEqual({ how: "event", detail: "A new email arrives" });
  });

  it("refuses a trace link that is not https, in plain words, and adds nothing", () => {
    const props = open();
    named("Checker");
    toReview();
    openQuestion(Q.sample);
    fireEvent.change(screen.getByLabelText("Trace link"), { target: { value: "http://example.com/x" } });
    expect(screen.getByTestId("agent-refusal").textContent).toBe("A trace link starts with https://.");
    next();
    save();
    expect(props.onAdd).not.toHaveBeenCalled();
  });

  it("hands back limits, output and the sample transcript", () => {
    const props = open();
    named("Review team");
    toReview();
    openQuestion(Q.limits);
    fireEvent.change(screen.getAllByLabelText("Other limits").find((node) => node.tagName === "TEXTAREA") as HTMLElement, { target: { value: "Never merges\n\n Stops after 20 steps " } });
    next();
    openQuestion(Q.produced);
    fireEvent.change(screen.getByLabelText("Output and destination"), { target: { value: " A pull request review " } });
    next();
    openQuestion(Q.sample);
    fireEvent.change(screen.getAllByLabelText("Sample transcript").find((node) => node.tagName === "TEXTAREA") as HTMLElement, { target: { value: "User: hi" } });
    next();
    save();
    expect(added(props)).toMatchObject({ kind: "agent", limits: ["Never merges", "Stops after 20 steps"], output: "A pull request review", sample: "User: hi" });
  });

  it("supporting model calls, other limits and the sample are never asked: they are under More detail (AG-09)", () => {
    open();
    named("Checker");
    toReview();
    for (const title of [Q.helpers, Q.limits, Q.sample]) {
      expect(reviewLines(title)).toEqual([]);
      expect(reviewLines(title, "aside-row").length).toBeGreaterThan(0);
    }
    // Nor is what it remembers, while it starts only when asked.
    expect(reviewLines(Q.memory)).toEqual([]);
    openQuestion(Q.starts);
    fireEvent.click(screen.getByRole("checkbox", { name: "When something happened" }));
    next();
    expect(reviewLines(Q.memory).length).toBe(1);
    // A schedule's end is asked only of a schedule.
    expect(reviewLines(Q.scheduleEnds)).toEqual([]);
  });

  it("a limit's number is asked only once it says a limit ends it, and review cycles only where a reviewer sends work back (AG-09)", () => {
    const units = () => {
      fireEvent.keyDown(screen.getByRole("button", { name: /^What the limit counts/ }), { key: "Enter" });
      return screen.getAllByRole("menuitemradio").map((entry) => entry.textContent);
    };
    const limit = () => {
      named("Checker");
      next();
      next();
      expect(questionTitle()).toBe(Q.finishes);
      expect(screen.queryByTestId("run-limits")).toBeNull();
      fireEvent.click(screen.getByRole("checkbox", { name: "A limit is reached" }));
      expect(screen.getByTestId("run-limits")).toBeTruthy();
    };
    open();
    limit();
    expect(units()).not.toContain("review cycles");
    cleanup();
    open({ inherited: { team: { label: "Team 3", behaviour: { starts: [], finishes: null, atOnce: null }, reviews: true } } });
    named("Checker");
    next();
    next();
    fireEvent.click(screen.getByRole("button", { name: AGENT_DIALOG_COPY.change }));
    fireEvent.click(screen.getByRole("checkbox", { name: "A limit is reached" }));
    expect(units()).toContain("review cycles");
  });

  it("a harness whose modes are not known is answered in its own word, never one of the four (AG-09)", () => {
    const props = open({ seed: { harness: "hermes-agent", instructions: "Triage my inbox" } });
    named("Inbox");
    toReview();
    openQuestion(Q.approvals);
    expect(screen.queryByRole("radiogroup", { name: AGENT_DIALOG_COPY.approvals })).toBeNull();
    fireEvent.change(screen.getByLabelText(AGENT_DIALOG_COPY.modeName), { target: { value: "confirm writes" } });
    next();
    expect(reviewLines(Q.approvals)[0]).toContain("confirm writes");
    save();
    expect(added(props)).toMatchObject({ ownMode: { harness: "hermes-agent", name: "confirm writes" } });
    expect(added(props).approval ?? null).toBeNull();
  });

  it("opens with Add as an agent's host and text", () => {
    const props = open({ seed: { harness: "hermes-agent", instructions: "Triage my inbox" } });
    expect((screen.getAllByLabelText("System instructions").find((node) => node.tagName === "TEXTAREA") as HTMLTextAreaElement).value).toBe("Triage my inbox");
    named("Inbox");
    toReview();
    save();
    expect(added(props)).toMatchObject({ harness: "hermes-agent", instructions: "Triage my inbox" });
  });

  it("keeps one row for a host that names tiers, and clears a model that is not one", () => {
    const { value, cleared } = withHarness({ harness: null, models: [{ model: "Opus 5.5", role: "main" }], tools: [] }, "v0");
    expect(value.models).toEqual([{ model: null, role: "main" }]);
    expect(cleared).toBe("Opus 5.5 not on v0. Cleared.");
  });

  it("is the step sheet on a phone, and draws nothing while closed", () => {
    phone = true;
    open();
    expect(screen.getByTestId("add-agent-dialog").getAttribute("data-motion")).toBe("sheet");
    cleanup();
    phone = false;
    open({ open: false });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

const OLD: AgentCurrent = {
  kind: "agent",
  name: "Ticket router",
  setup: { harness: null, models: [{ model: "Opus 5.5", role: "main" }], tools: ["github"] },
  instructions: "Route tickets",
  limits: ["Never closes a ticket"],
  output: "A label on each ticket",
  trace: "",
  transcript: "",
  pattern: null,
  helpers: [],
  purpose: "",
  behaviour: { starts: [{ on: "event", detail: "A new ticket" }], finishes: { ends: ["returns"] }, atOnce: null },
  approval: null,
};

function edit(over: Partial<AddAgentDialogProps> = {}) {
  const onSave = vi.fn();
  openAny({ current: OLD, edit: { title: "Step 2", onSave } as unknown as AddAgentDialogProps["edit"], ...over });
  return onSave;
}

describe("an agent that is there, and what it follows (SW-07 P2, P3)", () => {
  it("an old agent opens on the review with every answer filled", () => {
    edit();
    expect(screen.getByTestId("progression-review")).toBeTruthy();
    const rows = screen.getAllByTestId("review-row").map((row) => row.textContent ?? "");
    expect(rows.join(" ")).toContain("Ticket router");
    expect(rows.join(" ")).toContain("When something happened");
    expect(rows.join(" ")).toContain("It returns its output");
    expect(rows.join(" ")).toContain("A label on each ticket");
  });

  it("a team agent opens questions 2 to 4 on the team's answers, with Change", () => {
    const onSave = edit({ current: { ...OLD, behaviour: null }, inherited: { team: { label: "Team 3", behaviour: { starts: [{ on: "schedule", detail: "Hourly" }], finishes: { ends: ["returns"] }, atOnce: null } } } });
    // SW-07a P1: the review reads "From the team: …" for each answer it follows.
    expect(screen.getAllByText(/^From the team: /).length).toBeGreaterThan(0);
    openQuestion(Q.starts);
    expect(screen.getByTestId("agent-from-team").textContent).toContain("From Team 3");
    expect(screen.queryByRole("checkbox", { name: "On a schedule" })).toBeNull();
    next();
    save();
    expect(onSave.mock.calls[0][0].owned).toEqual({ starts: false, finishes: false, atOnce: false });
    cleanup();
    const changed = edit({ current: { ...OLD, behaviour: null }, inherited: { team: { label: "Team 3", behaviour: { starts: [{ on: "schedule", detail: "Hourly" }], finishes: { ends: ["returns"] }, atOnce: null } } } });
    openQuestion(Q.starts);
    fireEvent.click(screen.getByRole("button", { name: AGENT_DIALOG_COPY.change }));
    expect((screen.getByRole("checkbox", { name: "On a schedule" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "When I asked" }));
    next();
    save();
    expect(changed.mock.calls[0][0].behaviour.starts.map((entry: { on: string }) => entry.on)).toEqual(["asked", "schedule"]);
  });

  it("SW-07a P1: changing only when it starts leaves its finish and how many at once following the team", () => {
    const team = { label: "Team 3", behaviour: { starts: [{ on: "schedule" as const, detail: "Hourly" }], finishes: { ends: ["condition" as const], condition: "the menu is full" }, atOnce: 3 } };
    const onSave = edit({ current: { ...OLD, behaviour: null, owned: { starts: false, finishes: false, atOnce: false } }, inherited: { team } });
    openQuestion(Q.starts);
    fireEvent.click(screen.getByRole("button", { name: AGENT_DIALOG_COPY.change }));
    fireEvent.click(screen.getByRole("checkbox", { name: "When I asked" }));
    next();
    // Its finish still follows the team, with its own Change.
    openQuestion(Q.finishes);
    expect(screen.getByTestId("agent-from-team").textContent).toContain("Until the menu is full");
    expect(screen.getByRole("button", { name: AGENT_DIALOG_COPY.change })).toBeTruthy();
    next();
    openQuestion(Q.atOnce);
    expect(screen.getByTestId("agent-from-team").textContent).toContain("Several at the same time · 3");
    next();
    expect(reviewLines(Q.starts)[0]).toContain(AGENT_DIALOG_COPY.changedHere);
    expect(reviewLines(Q.finishes)[0]).toContain("From the team: Until the menu is full");
    expect(reviewLines(Q.atOnce)[0]).toContain("From the team: Several at the same time · 3");
    save();
    expect(onSave.mock.calls[0][0].owned).toEqual({ starts: true, finishes: false, atOnce: false });
    expect(onSave.mock.calls[0][0].behaviour.starts.map((entry: { on: string }) => entry.on)).toEqual(["asked", "schedule"]);
  });

  it("SW-07a P1: Use the team's answer puts back one answer and leaves the other two", () => {
    const team = { label: "Team 3", behaviour: { starts: [{ on: "schedule" as const, detail: "Hourly" }], finishes: { ends: ["condition" as const], condition: "the menu is full" }, atOnce: 3 } };
    const own = { starts: [{ on: "event" as const, detail: "A new ticket" }], finishes: { ends: ["returns" as const] }, atOnce: 2 };
    const onSave = edit({ current: { ...OLD, behaviour: own, owned: { starts: true, finishes: true, atOnce: true } }, inherited: { team } });
    openQuestion(Q.finishes);
    fireEvent.click(screen.getByRole("button", { name: AGENT_DIALOG_COPY.useTeam }));
    expect(screen.getByTestId("agent-from-team").textContent).toContain("Until the menu is full");
    next();
    save();
    const saved = onSave.mock.calls[0][0];
    expect(saved.owned).toEqual({ starts: true, finishes: false, atOnce: true });
    expect(saved.behaviour).toEqual({ starts: [{ on: "event", detail: "A new ticket" }], finishes: { ends: ["condition"], condition: "the menu is full" }, atOnce: 2 });
  });

  it("SW-07a answer 2: an agent with no session and no approvals reads Not recorded on the review", () => {
    edit();
    expect(reviewLines(Q.approvals)[0]).toContain("Not recorded");
  });

  it("approvals read From Session n until Change for this agent", () => {
    const onSave = edit({ inherited: { session: { number: 2, mode: "risky" } } });
    openQuestion(Q.approvals);
    expect(screen.getByTestId("agent-from-session").textContent).toMatch(/^From Session 2: /);
    fireEvent.click(screen.getByRole("button", { name: AGENT_DIALOG_COPY.change }));
    // AG-09: no harness is recorded, so there are no words to offer; the answer is typed once it says where it ran.
    expect(screen.queryByRole("radiogroup", { name: AGENT_DIALOG_COPY.approvals })).toBeNull();
    expect(screen.getByText(AGENT_DIALOG_COPY.modeNeedsHarness)).toBeTruthy();
    next();
    save();
    expect(onSave.mock.calls[0][0].approval ?? null).toBeNull();
  });
});
