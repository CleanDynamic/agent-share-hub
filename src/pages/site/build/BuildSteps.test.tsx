// UI-P90 — The build and What you need in the refined look, rendered with the dev fixture: the same steps, words,
// names and handlers as `StepsList` and `NeedPanel`, on modules, tiles and rows with the tools' real marks.

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildStepsFixture, type BuildStepsSample } from "@/dev/fixtures/buildSteps";
import { SHAPES } from "@/dev/fixtures/shapes";
import { readerSteps, whatYouNeed } from "@/lib/build/readerSteps";
import type { NodeTree } from "@/lib/build/types";

import { MISSING, type BuildStepsView } from "./buildModel";
import { NeedPanel, StepsList } from "./BuildSteps";
import { openSessions } from "@/test/openSessions";

const REFINED = "/dev/kit/pages/build-steps";

function view(which: BuildStepsSample = "list", over: Partial<BuildStepsView> = {}): BuildStepsView {
  const { title, outcome, ...steps } = buildStepsFixture(which);
  void title;
  void outcome;
  return { ...steps, ...over };
}

function mountList(steps: BuildStepsView, announce = vi.fn(), phone = false) {
  render(
    <MemoryRouter initialEntries={[REFINED]}>
      <StepsList view={steps} phone={phone} announce={announce} />
    </MemoryRouter>,
  );
  openSessions();
  return announce;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("StepsList", () => {
  it("draws the list sample's five steps under four session heads, each led by its tool's real mark", () => {
    mountList(view("list"));
    const list = screen.getByTestId("build-steps");
    expect(screen.getAllByTestId("step-card")).toHaveLength(5);
    expect(screen.getAllByTestId("session-head")).toHaveLength(4);
    const heads = screen.getAllByTestId("session-head");
    expect(heads.find((head) => /^Session \d · ChatGPT$/.test(head.getAttribute("aria-label") ?? ""))?.querySelector('[data-mark="openai"]')).not.toBeNull();
    expect(heads.find((head) => /^Session \d · Claude Code$/.test(head.getAttribute("aria-label") ?? ""))?.querySelector('[data-mark="claudecode-color"]')).not.toBeNull();
    // No initial in a tile: the mark is the logo alone.
    expect(list.querySelector('[data-mark] span')).toBeNull();
    // Synth 08: the heading is the fact, alone, with the List and Map pills at its right.
    expect(screen.getByRole("heading", { level: 2, name: "4 sessions · 5 steps · 1 file · 3–6 Oct" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "How to look at the build" })).toBeTruthy();
  });

  it("a tile's ··· menu holds Copy and nothing a maker uses; Copy copies the step's text and says so", async () => {
    const onCopy = vi.fn().mockResolvedValue(true);
    const steps = view("list", { onCopy });
    const announce = mountList(steps);
    fireEvent.keyDown(screen.getByRole("button", { name: /^Step 1( · .+)? options$/ }), { key: "Enter" });
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Copy"]);
    await act(async () => {
      fireEvent.click(items[0]);
    });
    expect(onCopy).toHaveBeenCalledWith(steps.steps[0].step.text);
    expect(announce).toHaveBeenCalledWith("Copied.");
  });




  it("Enter on a selected prompt opens the full prompt window, with Before you send it", () => {
    mountList(view("list"));
    // Step 4 is the long prompt, with its model settings.
    const card = screen.getAllByTestId("step-card")[3];
    fireEvent.keyDown(card, { key: "Enter" });
    const window = screen.getByTestId("full-prompt-window");
    expect(window.textContent).toContain("Follow CLAUDE.md");
    const before = within(window).getByTestId("before-you-send");
    expect(within(before).getAllByTestId("before-row").length).toBeGreaterThan(0);
    expect(before.querySelector("svg.lucide")).toBeNull();
  });

  it("the result is the List's own Result tile: the host it was published to and where it came from", () => {
    mountList(view("list"));
    const result = screen.getByTestId("result-card");
    expect(within(result).getAllByText("crumb-bakery.vercel.app").length).toBeGreaterThan(0);
  });

  it("says when a team runs as one quiet line, and nothing for When I asked (CA-03 P3)", () => {
    mountList(view("team"));
    expect(screen.getAllByTestId("runs-line").map((line) => line.textContent)).toEqual(["On a schedule · Mondays 07:00"]);
    expect(screen.getByTestId("build-steps").textContent).not.toMatch(/Runs once|When I asked/);
  });

  it("a team is the composer's team tile: its agents, Uses, never Paste in", () => {
    mountList(view("team"));
    expect(screen.getByTestId("team-agents")).toBeTruthy();
    expect(screen.getAllByTestId("team-agent")).toHaveLength(4);
    // TR-04: what a step takes in is the row under its title, a group named by its count.
    expect(screen.getAllByRole("group", { name: /^\d+ inputs?$/ }).length).toBeGreaterThan(0);
    expect(screen.getByTestId("build-steps").textContent).not.toContain("Paste in");
  });

  it("a single prompt has no List and Map switch", () => {
    mountList(view("one"));
    expect(screen.getAllByTestId("step-card")).toHaveLength(1);
    expect(screen.queryByRole("group", { name: "How to look at the build" })).toBeNull();
  });
});

/** Step 1 makes brand-guide.md; step 2 attaches it. */
function madeFileView(): BuildStepsView {
  const node = (id: string, position: number, type: string, payload: object): NodeTree =>
    ({ id, build_id: "b", parent_id: null, position, type, title: null, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "2026-10-07T09:00:00.000Z", children: [] }) as NodeTree;
  const tree = [
    node("p1", 1, "prompt", { text: "Write a brand guide." }),
    node("p2", 2, "prompt", { text: "Use the guide.", uses: [{ kind: "file", node_id: "bg" }] }),
    node("bg", 3, "document", { title: "brand-guide.md", made_by: "p1" }),
  ];
  const steps = readerSteps(tree, null);
  return view("list", { steps, need: whatYouNeed(steps, tree, null), results: [] });
}

describe("a file a step makes", () => {


  it("What you need lists a made file once, saying where it is made and used, with no Download", () => {
    render(
      <MemoryRouter initialEntries={[REFINED]}>
        <NeedPanel view={madeFileView()} onOpenOther={vi.fn()} />
      </MemoryRouter>,
    );
    const need = screen.getByTestId("build-need");
    const rows = within(need).getAllByTestId("need-row").filter((entry) => (entry.textContent ?? "").includes("brand-guide.md"));
    expect(rows).toHaveLength(1);
    // BP-05: the group says "file", so the line says only where it is made and used.
    expect(rows[0].textContent).toContain("Made in step 1 · used in step 2");
    expect(rows[0].textContent).not.toContain("File ·");
    expect(within(need).queryByRole("link", { name: /Download/ })).toBeNull();
  });
});

describe("NeedPanel", () => {
  it("groups tools and files by kind, each group headed by its count; no subtitle, no footer note, no model not recorded", () => {
    render(
      <MemoryRouter initialEntries={[REFINED]}>
        <NeedPanel view={view("list")} onOpenOther={vi.fn()} details={[{ label: "Made with", value: "ChatGPT" }, { label: "Made for", value: "Bakers" }, { label: "Setup", value: MISSING }, { label: "First result", value: "35 min" }]} />
      </MemoryRouter>,
    );
    const need = screen.getByTestId("build-need");
    expect(within(need).getByRole("heading", { level: 2, name: "What you need" })).toBeTruthy();
    expect(within(need).queryByText("to repeat this build")).toBeNull();
    expect(need.textContent).not.toContain("copies all");
    expect(need.textContent).not.toContain("model not recorded");
    // BP-05: one group per kind, headed by its count ("1 harness"), instead of the kind on every row.
    const heads = within(need).getAllByTestId("need-kind").map((group) => group.getAttribute("aria-label") ?? "");
    expect(heads.some((head) => /^\d+ harness(es)?$/.test(head))).toBe(true);
    expect(heads.some((head) => /^\d+ files?$/.test(head))).toBe(true);
    // Synth 08: a file row is a link to its step, with a small secondary Download when the file has one.
    expect(within(need).getByRole("link", { name: "Download CLAUDE.md" })).toBeTruthy();
    expect(within(need).getByText("4 sessions over 3 days")).toBeTruthy();
    // Details: stated rows only, without Made with, and without First result because Time is shown.
    const detailsGroup = within(need).getByRole("region", { name: "Details" });
    expect(detailsGroup.textContent).toContain("Made for");
    expect(detailsGroup.textContent).not.toContain("Made with");
    expect(detailsGroup.textContent).not.toContain("Setup");
    expect(detailsGroup.textContent).not.toContain("First result");
  });
});

describe("StepsList · an agent that reads content it doesn't control (CA-03 P7)", () => {
  it("has the warning module under it, naming the tools", () => {
    mountList(view("list", { steps: readerSteps(SHAPES.agent.tree, null) }));
    const warning = screen.getByTestId("outside-warning");
    expect(warning.textContent).toBe("This agent reads content it doesn't control.It can use Hermes Agent and Gmail. Before you use it, check what it's allowed to change.");
    expect(warning.querySelector("svg")).toBeNull();
  });
});

describe("Synth 08: titled text boxes on a step", () => {
  it("draws a row for each titled box with its length, opens the notepad read only on press, and skips an untitled box", () => {
    const v = view("list");
    const steps = v.steps.map((entry, index) =>
      index === 0
        ? { ...entry, step: { ...entry.step, boxes: [{ title: "Rules", text: "x".repeat(512) }] } }
        : entry,
    );
    mountList({ ...v, steps });
    const rows = screen.getAllByTestId("tile-box-row");
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain("Rules");
    fireEvent.click(rows[0]);
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("512 characters");
    expect((within(dialog).getByTestId("notepad-title") as HTMLInputElement).value).toBe("Rules");
    expect(within(dialog).queryByRole("button", { name: "Done" })).toBeNull();
    expect(within(dialog).getByRole("button", { name: "Copy" })).toBeTruthy();
  });
});
