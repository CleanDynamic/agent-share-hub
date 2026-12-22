// BP-06: picking. What you need and the steps light each other (BP README Decisions 11 and 12). The example build is
// e2e/build-page/build.ts, the build the BP pictures were made from: 8 sessions in 4 parts; Claude Code ran Sessions 3 and 8.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildFixture } from "@/dev/fixtures/build";
import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { nestNodes } from "@/lib/build/nodes";
import type { NeedRow } from "@/lib/build/readerSteps";

import { N, S, build, nodes } from "../../../../e2e/build-page/build";
import { NeedPanel, StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { BuildView, type BuildViewProps } from "./BuildView";
import { stepTabs } from "./buildModel";
import { PICK_COPY, pickLightCss } from "./pickLight";
import { ReaderSelectionProvider } from "./readerSelection";
import { readerViewOf } from "./readerView";

let scrolled: string[] = [];
beforeEach(() => {
  scrolled = [];
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled.push(this.id);
  };
});
afterEach(cleanup);

/** The example build as the page reads it; `fold` folds parts as the builder would leave them. */
function view(fold: string[] = []): BuildStepsView {
  const making = { ...build.making, workstreams: build.making.workstreams.map((part) => (fold.includes(part.key) ? { ...part, collapsed: true } : part)) };
  const read = readerViewOf({ making } as never, nestNodes(nodes as never), new Map());
  if (!read) throw new Error("the example build has no reader view");
  const { title: _t, outcome: _o, ...rest } = buildStepsFixture("list");
  return { ...rest, ...read, groups: read.map.groups, focus: null } as BuildStepsView;
}

const rows = (v: BuildStepsView): NeedRow[] => v.need.flatMap((group) => group.rows);
const row = (v: BuildStepsView, title: string): NeedRow => rows(v).find((one) => one.title === title) as NeedRow;
const INSTRUCTIONS = `${N[22]}:instructions`;

const page = (v: BuildStepsView, announce = vi.fn()) => {
  const tree = (next: BuildStepsView) => (
    <MemoryRouter>
      <ReaderSelectionProvider>
        <StepsList view={next} phone={false} announce={announce} />
        <NeedPanel view={next} onOpenOther={() => undefined} />
      </ReaderSelectionProvider>
    </MemoryRouter>
  );
  const out = render(tree(v));
  return { announce, at: (focus: BuildStepsView["focus"]) => out.rerender(tree({ ...v, focus })) };
};
const needRow = (title: string) => within(screen.getByTestId("build-need")).getAllByTestId("need-row").find((one) => one.textContent?.startsWith(title)) as HTMLElement;
/* Below 1024 (jsdom's width) a click on a step opens its window, which hides the page from the role queries: the rows stay there. */
const button = (title: string) => within(needRow(title)).getByRole("button", { hidden: true });
const press = (title: string) => fireEvent.click(button(title));
const light = () => document.querySelector('[data-testid="pick-light"]')?.textContent ?? "";
const session = (key: string) => document.querySelector(`[data-session-key="${key}"]`) as HTMLElement;
const cards = (key: string) => within(session(key)).queryAllByTestId("step-card");

describe("Part 1: what each row uses", () => {
  const v = view();
  it("gives a harness every step of its sessions, each with its tiles, and its sessions' keys", () => {
    const claudeCode = row(v, "Claude Code");
    // WD-11: the example build's src/engine/iht.ts is code Step 6 made (`made_by`), so it is a piece of Step 6 (6.2), and lights with it.
    expect(claudeCode.ids).toEqual([N[9], N[8], N[10], N[11], N[12], N[22], INSTRUCTIONS, N[23], N[24], N[25]]);
    expect(claudeCode.sessions).toEqual([S.engine, S.rollout]);
    // Nothing of Session 2 (Claude): its prompt and the two datasets sent with it.
    for (const id of [N[6], N[4], N[5], N[7]]) expect(claudeCode.ids).not.toContain(id);
    expect(row(v, "Claude").sessions).toEqual([S.data, S.artifact]);
  });
  it("gives a model the steps that ran on it, a tool its own step, a file the step that made it and the steps that use it", () => {
    expect(row(v, "Haiku 5.5").ids).toEqual([N[22], INSTRUCTIONS]);
    expect(row(v, "Haiku 5.5").sessions).toBeUndefined();
    expect(row(v, "Microsoft 365").ids).toEqual([N[19]]);
    // estates-clean.csv: made in Step 4 (with its datasets), its own tile Step 5, used in Steps 6 (with its repository) and 12.
    expect(row(v, "estates-clean.csv").ids).toEqual([N[6], N[4], N[5], N[7], N[9], N[8], N[10], N[15], N[16]]);
  });
  it("gives the other groups nothing to pick", () => {
    for (const one of v.need.filter((group) => group.key !== "tools" && group.key !== "files").flatMap((group) => group.rows)) expect(one.ids).toBeUndefined();
  });
});

describe("Parts 2 and 3: one selection, both ways, and the light", () => {
  it("lights a harness's steps and its sessions' heads when its row is pressed, and opens nothing", () => {
    const { announce } = page(view());
    press("Claude Code");
    expect(button("Claude Code").getAttribute("aria-pressed")).toBe("true");
    expect(needRow("Claude Code").getAttribute("data-lit")).toBe("true");
    expect(needRow("Claude").getAttribute("data-lit")).toBeNull();
    expect(light()).toBe(pickLightCss(row(view(), "Claude Code").ids ?? [], [S.engine, S.rollout]));
    expect(light()).toContain(`[data-node-id="${N[9]}"]`);
    expect(light()).not.toContain(N[6]);
    // Folded sessions stay folded: the light is on their heads.
    expect(cards(S.engine)).toHaveLength(0);
    expect(cards(S.rollout)).toHaveLength(0);
    expect(announce).toHaveBeenCalledWith("Claude Code: 7 steps in 2 sessions");
  });
  it("lets go when the row is pressed again", () => {
    page(view());
    press("Claude Code");
    press("Claude Code");
    expect(button("Claude Code").getAttribute("aria-pressed")).toBe("false");
    expect(needRow("Claude Code").getAttribute("data-lit")).toBeNull();
    expect(light()).toBe("");
  });
  it("lights the sessions holding a lit step for a row that is not a harness", () => {
    const { announce } = page(view());
    press("estates-clean.csv");
    expect(light()).toContain(`[data-session-key="${S.data}"]`);
    expect(light()).toContain(`[data-session-key="${S.engine}"]`);
    expect(light()).toContain(`[data-session-key="${S.gifts}"]`);
    expect(light()).not.toContain(`[data-session-key="${S.edges}"]`);
    expect(announce).toHaveBeenCalledWith("estates-clean.csv: 3 steps in 3 sessions");
  });
  it("lights every row a selected step uses, and picking one lets go of the other", () => {
    page(view());
    press("Claude Code");
    fireEvent.click(screen.getByTestId("expand-all"));
    fireEvent.click(session(S.engine).querySelector(`[data-node-id="${N[9]}"]`) as HTMLElement);
    // The step leads now: the row is no longer picked, and every row Step 6 uses is lit.
    expect(light()).toBe("");
    expect(button("Claude Code").getAttribute("aria-pressed")).toBe("false");
    const lit = within(screen.getByTestId("build-need")).getAllByTestId("need-row").filter((one) => one.getAttribute("data-lit")).map((one) => one.querySelector("span span")?.textContent);
    expect(lit).toEqual(["Claude Code", "iht-rules-2026-27.md", "estates-clean.csv", "src/engine/iht.ts"]);
    // A row picked lets go of the step.
    press("Gemini");
    expect(document.querySelector('[data-testid="step-card"][data-selected="true"]')).toBeNull();
    expect(needRow("Claude Code").getAttribute("data-lit")).toBeNull();
  });
  it("lets go of the pick on Escape", () => {
    page(view());
    press("Claude Code");
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(light()).toBe("");
    expect(needRow("Claude Code").getAttribute("data-lit")).toBeNull();
  });
  it("words the announcement", () => {
    expect(PICK_COPY.lit("Haiku 5.5", 1, 1)).toBe("Haiku 5.5: 1 step in 1 session");
    expect(PICK_COPY.lit("Claude Code", 8, 2)).toBe("Claude Code: 8 steps in 2 sessions");
  });
});

describe("Part 4: opening a hidden step", () => {
  it("opens the folded part and the folded session an address names, and rings the step", async () => {
    const m = page(view(["w2"]));
    expect(session(S.engine)).toBeNull();
    m.at({ id: N[9], n: 1 });
    await waitFor(() => expect(cards(S.engine).length).toBeGreaterThan(0));
    await waitFor(() => expect(scrolled).toContain(`step-${N[9]}`));
    expect(cards(S.data)).toHaveLength(0);
  });
  it("never opens anything for a row picked in What you need", () => {
    page(view(["w2"]));
    press("Claude Code");
    expect(session(S.engine)).toBeNull();
    expect(scrolled).toEqual([]);
  });
});

describe("the phone picks", () => {
  beforeEach(() => {
    window.matchMedia = ((query: string) => ({ matches: query.includes("max-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => {
    delete (window as { matchMedia?: unknown }).matchMedia;
  });
  it("presses a row and lights its steps' sessions", async () => {
    const base = buildFixture("mobile");
    const props: BuildViewProps = { ...base, viewer: { ...base.viewer, tabs: stepTabs(false), tab: "anatomy" }, steps: view() };
    render(
      <MemoryRouter>
        <BuildView {...props} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("build-view").getAttribute("data-viewport")).toBe("mobile");
    press("Claude Code");
    expect(button("Claude Code").getAttribute("aria-pressed")).toBe("true");
    expect(light()).toContain(`[data-session-key="${S.rollout}"] [data-testid="session-head"]`);
    await waitFor(() => expect(screen.getByTestId("build-live").textContent).toBe("Claude Code: 7 steps in 2 sessions"));
  });
});
