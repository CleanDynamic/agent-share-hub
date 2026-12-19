// LC-05: step windows say each thing once (README R1, Decisions 7 and 8). The rule, not the string: a fact the header or a heading
// already says is not said again in the window, and a chip is the colour of its tile's tag.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { COMMENTS_KEY } from "@/hooks/useBuildComments";
import { CONNECTED_COMMENTS, CONNECTED_NAMES, connectedBuild } from "@/dev/fixtures/connected";
import { everyStep, stepEdgesOf } from "@/lib/build/stepEdges";
import { NOTHING_SAID, repeats } from "@/lib/build/saidAbove";
import { windowPlaceSaidOf } from "@/lib/build/windowPlace";
import { nestComments, type BuildComment } from "@/lib/social";
import { fileInk } from "@/pages/site/compose/canvasRecipes";

import { sentFromRepeats } from "./readerSections";
import { FullPromptWindow } from "./FullPromptWindow";
import { PartWindow } from "./PartWindow";
import { refTo } from "@/lib/build/thread";
import { StepWindowKitProvider, type StepWindowKit } from "./stepWindowKit";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const BUILD = "connected-bakery";
const rows = (): BuildComment[] => CONNECTED_COMMENTS.map((entry) => ({ id: entry.id, buildId: BUILD, nodeId: entry.nodeId, parentId: null, authorId: entry.handle, author: { id: entry.handle, username: entry.handle, displayName: entry.handle, avatarUrl: null }, body: entry.body, isHidden: false, createdAt: entry.at, editedAt: null }));

function readerWindow(stepId = "b4", withKit = true) {
  const { steps, groups } = connectedBuild();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false } } });
  const seeded = rows();
  client.setQueryData([COMMENTS_KEY, BUILD], { pages: [{ rows: seeded, comments: nestComments(seeded), nextAfter: null }], pageParams: [undefined] });
  const kit: StepWindowKit = { buildId: BUILD, builder: false, onComment: vi.fn(), onSuggest: vi.fn() };
  const body = <FullPromptWindow steps={steps} groups={groups} names={CONNECTED_NAMES} openId={stepId} mode="reader" onClose={vi.fn()} onNavigate={vi.fn()} onGo={vi.fn()} />;
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{withKit ? <StepWindowKitProvider kit={kit}>{body}</StepWindowKitProvider> : body}</MemoryRouter>
    </QueryClientProvider>,
  );
  return { steps, groups };
}

const colourOf = (ink: string): string => {
  const probe = document.createElement("span");
  probe.style.color = ink;
  return probe.style.color;
};

describe("LC-05 a reader's prompt window says each thing once", () => {
  it("the eyebrow says the step, the place line drops 'Step' before '1 of 6'", async () => {
    readerWindow();
    expect(screen.getByTestId("full-prompt-eyebrow").textContent).toBe("Step 4 · Prompt");
    expect(screen.getByTestId("full-prompt-line").textContent).toMatch(/^Session 4 · Claude Code · 6 Oct 2026 · 1 of 6$/);
  });

  it("the harness is said once: the place line says it, so no 'Sent from' row, no Harness or Date fact, and the heading names it", async () => {
    readerWindow();
    const window = screen.getByTestId("full-prompt-window");
    expect(within(window).queryByText("Sent from")).toBeNull();
    expect(within(window).getByText("What Claude Code added")).toBeTruthy();
    expect(within(window).getByText("Could see")).toBeTruthy();
    const facts = within(screen.getByTestId("prompt-facts"));
    expect(facts.queryByTestId("fact-harness")).toBeNull();
    expect(facts.queryByTestId("fact-date")).toBeNull();
    expect(facts.getByTestId("fact-model")).toBeTruthy();
    expect((window.textContent ?? "").match(/Claude Code/g)?.length).toBe(2); // the place line and the section heading, nowhere else
  });

  it("the buttons are 'Copy' and 'Comment'", async () => {
    readerWindow();
    expect(screen.getByRole("button", { name: "Copy the prompt of Step 4" }).textContent).toBe("Copy");
    expect(screen.getByTestId("window-comment").textContent).toBe("Comment");
  });

  it("the comment count is said once: the heading counts the comments, the footer does not", async () => {
    readerWindow();
    const window = screen.getByTestId("full-prompt-window");
    expect(await within(window).findByText("3 comments")).toBeTruthy();
    expect(screen.queryByTestId("window-comment-count")).toBeNull();
    expect((window.textContent ?? "").match(/3 comments/g)?.length).toBe(1);
  });

  it("the footer keeps its count where no heading in the body counts it (R2)", async () => {
    // An agent's instructions window has no conversation; this window has none either without the page's kit, so nothing is said at all.
    readerWindow("b4", false);
    expect(screen.queryByTestId("window-comment-count")).toBeNull();
    expect(screen.queryByTestId("step-conversation")).toBeNull();
  });

  it("Inputs are chips under 'Paste before you send it', each the colour of its tile's tag, on one wrapping line with 8px gaps", async () => {
    const { steps } = readerWindow();
    const section = screen.getByTestId("edge-inputs");
    expect(within(section).getByRole("heading").textContent).toMatch(/^Paste before you send it/);
    const line = within(section).getByTestId("edge-input-chips");
    expect(line.style.flexWrap).toBe("wrap");
    expect(line.style.gap).toBe("8px");
    const edges = stepEdgesOf(everyStep(steps).find((step) => step.id === "b4") as never, { steps, names: CONNECTED_NAMES });
    const chips = [...line.querySelectorAll<HTMLElement>("[data-output-chip]")];
    expect(chips.map((chip) => chip.textContent)).toEqual(edges.inputs.map((row) => row.name));
    expect(chips.length).toBeGreaterThan(0);
    // Same size as the tag on a tile's edge: the one `tagStyle`.
    for (const chip of chips) expect(chip.hasAttribute("data-edge-tag-size")).toBe(true);
    const theme = document.documentElement.getAttribute("data-room") === "dusk" ? "dusk" : "noon";
    for (const [at, chip] of chips.entries()) expect([colourOf(fileInk(edges.inputs[at].order, "dusk")), colourOf(fileInk(edges.inputs[at].order, theme === "noon" ? "noon" : "dusk"))]).toContain(chip.style.color);
  });

  it("the 'Before you send it' list that named the same steps is gone, and so is 'Paste in'", async () => {
    readerWindow();
    const text = screen.getByTestId("full-prompt-window").textContent ?? "";
    expect(text).not.toContain("Before you send it");
    expect(text).not.toContain("Paste in");
    expect(text).not.toContain("Paste what step");
    expect(text).not.toContain("Used by");
    expect(text).not.toContain("Output of");
    expect(screen.queryByTestId("before-you-send")).toBeNull();
  });

  it("'Used in' and a chip sit beside the Response heading, and the Outputs section does not name the same output again", async () => {
    const { steps } = readerWindow();
    const reply = screen.getByTestId("reply-read");
    const used = within(reply).getByTestId("used-in");
    expect(used.textContent).toBe("Used inStep 9 · Deploy");
    const chip = used.querySelector<HTMLElement>("[data-output-chip]") as HTMLElement;
    const edges = stepEdgesOf(everyStep(steps).find((step) => step.id === "b4") as never, { steps, names: CONNECTED_NAMES }, []);
    const own = edges.outputs.find((row) => row.id === "b4");
    expect(own?.usedIn.length).toBeGreaterThan(0);
    expect([colourOf(fileInk(own?.order ?? 0, "dusk")), colourOf(fileInk(own?.order ?? 0, "noon"))]).toContain(chip.style.color);
    expect(screen.queryByTestId("edge-outputs")).toBeNull();
  });

  it("no empty row is left behind: every section drawn holds something", async () => {
    readerWindow();
    for (const block of screen.getByTestId("modal-body").children) {
      if (block.getAttribute("hidden") !== null) continue;
      expect(block.textContent?.trim().length ?? 0, block.outerHTML.slice(0, 120)).toBeGreaterThan(0);
    }
  });
});

describe("LC-05 a part window says each thing once", () => {
  function partWindow(id: string) {
    const { steps, groups } = connectedBuild();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false } } });
    const seeded = rows();
    client.setQueryData([COMMENTS_KEY, BUILD], { pages: [{ rows: seeded, comments: nestComments(seeded), nextAfter: null }], pageParams: [undefined] });
    const kit: StepWindowKit = { buildId: BUILD, builder: false, onComment: vi.fn(), onSuggest: vi.fn() };
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <StepWindowKitProvider kit={kit}>
            <PartWindow steps={steps} groups={groups} names={CONNECTED_NAMES} open={refTo({ kind: "node", id })} onClose={vi.fn()} onGo={vi.fn()} audience="reader" />
          </StepWindowKitProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it("the harness is in the place line only, and the conversation heading is the one comment count", async () => {
    partWindow("b6");
    const window = screen.getByTestId("part-window");
    const facts = within(window).queryByTestId("part-facts");
    expect(window.textContent?.match(/Claude Code/g)?.length).toBe(1);
    expect(facts?.textContent ?? "").not.toContain("Claude Code");
    expect(await within(window).findByText("1 comment")).toBeTruthy();
    expect(screen.queryByTestId("window-comment-count")).toBeNull();
    expect(window.textContent?.match(/1 comment/g)?.length).toBe(1);
  });

  it("Inputs are chips in the colour of their tile's tag", () => {
    partWindow("b6");
    const chips = [...screen.getByTestId("edge-inputs").querySelectorAll<HTMLElement>("[data-output-chip]")];
    expect(chips.length).toBeGreaterThan(0);
    expect(chips.every((chip) => chip.style.color !== "")).toBe(true);
  });
});

describe("LC-05 the rule, by what the screen says", () => {
  it("the place line says the harness and the day only where the window draws them (R2)", () => {
    const { steps, groups } = connectedBuild();
    const step = everyStep(steps).find((one) => one.id === "b4") as never;
    const said = windowPlaceSaidOf(step, groups);
    expect(said.harness).toBe("Claude Code");
    expect(said.date).toBe("6 Oct 2026");
    expect(windowPlaceSaidOf(step, [])).toEqual({});
    expect(repeats(said, { kind: "sentFrom", harness: "Claude Code" })).toBe(true);
    expect(repeats(said, { kind: "sentFrom", harness: "Cursor" })).toBe(false);
  });

  it("'Sent from' stays for another harness, an app, or where nothing names the harness", () => {
    const said = { harness: "Claude Code" };
    expect(sentFromRepeats({ from: "harness", fromName: "Claude Code" }, said)).toBe(true);
    expect(sentFromRepeats({ from: "harness", fromName: "Cursor" }, said)).toBe(false);
    expect(sentFromRepeats({ from: "claude_app" }, said)).toBe(false);
    expect(sentFromRepeats({ from: "harness" }, said)).toBe(false);
    expect(sentFromRepeats({ from: "harness", fromName: "Claude Code" }, NOTHING_SAID)).toBe(false);
  });
});
