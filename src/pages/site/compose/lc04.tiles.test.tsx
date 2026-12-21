// LC-04: tiles say each thing once (LC README rules R1, R2 and R6; Decisions 4, 5 and 6). Each removal goes when the screen
// provides its fact and stays when it doesn't (R2).

import { promptLinesOf } from "@/lib/build/cardLayout";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { ArtefactRenderer } from "@/components/build/renderers/artefact";
import { ToolTileBody } from "@/components/build/tileBodies";
import { codeViewOf } from "@/lib/build/codeReader";
import { buildSteps, promptTitleOf, sessionGroups, untitledName, untitledWords, type Step } from "@/lib/build/graph";
import { buildCounts, readerSteps } from "@/lib/build/readerSteps";
import { repeats, SaidAboveProvider, type SaidAbove } from "@/lib/build/saidAbove";
import { saidBySession } from "@/lib/build/saidSources";
import { outputNameOf } from "@/lib/build/stepEdges";
import { footerFactsOf } from "@/lib/build/tileLines";
import type { NodeTree } from "@/lib/build/types";
import type { BuildStepsView } from "@/pages/site/build/buildModel";
import { StepsList } from "@/pages/site/build/BuildSteps";

import { BuildList, type BuildListProps } from "./BuildList";
import { StepTile } from "./StepTile";
import { buildFactsOf } from "./detailsView";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const node = (id: string, type: string, payload: Record<string, unknown>, position: number, title: string | null = null, children: NodeTree[] = [], parent: string | null = null): NodeTree =>
  ({ id, build_id: "b", parent_id: parent, position, type, title, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "2026-10-07T09:00:00.000Z", children }) as NodeTree;

function list(steps: readonly Step[], over: Partial<BuildListProps> = {}) {
  const props: BuildListProps = {
    phone: false, steps, dividers: new Map(), names: {}, suggestions: [], intoResult: new Set(), results: [], selectedId: null,
    onSelect: vi.fn(), onRename: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAccept: vi.fn(), onDismiss: vi.fn(),
    onAddPrompt: vi.fn(() => Promise.resolve(true)), onAddAgentPrompt: vi.fn(() => Promise.resolve(true)), onAddAgentTo: vi.fn(), ...over,
  };
  render(
    <MemoryRouter>
      <BuildList {...props} />
    </MemoryRouter>,
  );
}

/** One tile as the map draws it, compact: its title and its foot, no text (`show` empty). */
function mapTile(step: Step, steps: readonly Step[], said: SaidAbove = {}) {
  render(
    <MemoryRouter>
      <SaidAboveProvider said={said}>
        <StepTile tile={{ step }} steps={steps} show={[]} />
      </SaidAboveProvider>
    </MemoryRouter>,
  );
}

const card = (kind: string) => document.querySelector(`[data-testid="step-card"][data-kind="${kind}"]`) as HTMLElement;
const foot = (kind: string) => within(card(kind)).queryByTestId("tile-footer-facts")?.textContent ?? "";

const CHECK = node("c", "eval_run", { tested: "Answers match the key", passing: "40 of 40", passed: 40, total: 40, run_at: "2026-10-14" }, 1, "Answers match", [
  node("f1", "document", { title: "cases.csv", media_id: "m-f1", rows: 40 }, 1, null, [], "c"),
]);

describe("the rules, as pure functions", () => {
  it("leaves a kind word out only where the kind line says it", () => {
    expect(repeats({ kindLine: "Tool · MCP server" }, { kind: "kindLabel", label: "MCP server" })).toBe(true);
    expect(repeats({ kindLine: "Tool · MCP server" }, { kind: "kindLabel", label: "Tool" })).toBe(false);
    expect(repeats({}, { kind: "kindLabel", label: "MCP server" })).toBe(false);
  });

  it("says a step's title again only under a session of more than one step (Decision 5)", () => {
    expect(repeats({ sessionTitle: "Set up the repo", sessionSteps: 1 }, { kind: "stepTitle", title: "Set up the repo" })).toBe(true);
    expect(repeats({ sessionTitle: "Set up the repo", sessionSteps: 2 }, { kind: "stepTitle", title: "Set up the repo" })).toBe(false);
    expect(repeats({ sessionTitle: "Set up the repo" }, { kind: "stepTitle", title: "Set up the repo" })).toBe(false);
    expect(saidBySession({ tool: "claude-code", detail: "Sonnet 5.5 · 5 Oct", date: "5 Oct", title: "Set up the repo" }, 1)).toMatchObject({ sessionTitle: "Set up the repo", sessionSteps: 1 });
  });

  it("drops a check's Last used under a since line, and an agent's prompt count with its prompts listed; keeps both otherwise (R2)", () => {
    const [check] = buildSteps([CHECK]);
    expect(footerFactsOf(check, undefined, { said: { sinceShown: true } })).toEqual(["40 test cases"]);
    expect(footerFactsOf(check)).toEqual(["40 test cases", "Last used 14 Oct 2026"]);
    const [agent] = buildSteps([node("a", "agent_config", { system_prompt: "Answer.", model: "Opus 5.5" }, 1, "Helper", [node("a1", "prompt", { text: "Say hello." }, 1, null, [], "a")])]);
    expect(footerFactsOf(agent, undefined, { said: { promptsListed: true } }).join(" · ")).not.toMatch(/prompt/);
    expect(footerFactsOf(agent).join(" · ")).toMatch(/prompts?$/);
  });

  it("names an untitled prompt by its first words in quotes, '…' only when cut (Decision 4)", () => {
    const [short, long, titled] = buildSteps([
      node("p1", "prompt", { text: "Write three replies." }, 1),
      node("p2", "prompt", { text: "Write three reply drafts for each ticket in the queue today." }, 2),
      node("p3", "prompt", { text: "Build it." }, 3, "Build the homepage"),
    ]);
    expect(untitledWords(short)).toBe('"Write three replies."');
    expect(untitledName(short)).toBe('Step 1 · "Write three replies."');
    expect(untitledName(long)).toBe('Step 2 · "Write three reply drafts for each ticket in…"');
    expect(untitledName(titled)).toBe("Step 3 · Build the homepage");
    expect(outputNameOf(long)).toBe(untitledName(long));
    // The stored default title does not change; only what is drawn does.
    expect(long.defaultTitle).toBe(promptTitleOf(long.text, "2"));
    // Details' Inputs and Outputs rows: the badge gives the number, the name the words.
    const facts = buildFactsOf({ steps: [short, long, titled], groups: [], names: {} });
    expect(facts.ref("p2")?.name).toBe(untitledWords(long));
    expect(facts.ref("p3")?.name).toBe("Build the homepage");
  });

  it("counts the code's lines only where the code is not shown in full", () => {
    const tree = [node("p1", "prompt", { text: "Write the styles." }, 1, "Styles", [node("k1", "code", { source: "a {}\nb {}\nc {}", language: "css", filename: "app.css" }, 1, null, [], "p1")])];
    const view = codeViewOf(tree, "k1");
    expect(view?.line).toMatch(/3 lines/);
    expect(view?.lineInFull).not.toMatch(/lines?/);
  });
});

describe("Part 1: the List leaves out what is said above", () => {
  it("a check with its since line says no Last used; the map tile, which draws no since line, keeps it (R2)", () => {
    const steps = buildSteps([CHECK]);
    list(steps);
    expect(within(card("check")).getByTestId("check-status").textContent).toMatch(/since 14 Oct/);
    expect(foot("check")).toBe("40 test cases");
    cleanup();
    mapTile(steps[0], steps);
    expect(within(card("check")).queryByTestId("check-status")).toBeNull();
    expect(foot("check")).toBe("40 test cases · Last used 14 Oct 2026");
  });

  it("an agent whose instructions are listed says them once, and does not count the prompt it lists", () => {
    const steps = buildSteps([node("a", "agent_config", { system_prompt: "Read each new ticket and send it on.", model: "Opus 5.5" }, 1, "Ticket router")]);
    list(steps);
    const agent = card("agent");
    expect(within(agent).getAllByTestId("agent-instructions")).toHaveLength(1);
    expect(within(agent).queryByTestId("agent-instructions-line")).toBeNull();
    expect(foot("agent")).not.toMatch(/prompt/);
  });

  it("an agent folded behind Show prompts keeps its line and its count (R2)", () => {
    const steps = buildSteps([node("a", "agent_config", { system_prompt: "Read each new ticket and send it on.", model: "Opus 5.5" }, 1, "Ticket router", [node("a1", "prompt", { text: "Sort today's tickets." }, 1, null, [], "a")])]);
    list(steps);
    const agent = card("agent");
    expect(within(agent).getByTestId("agent-instructions-line").textContent).toBe("Read each new ticket and send it on.");
    expect(foot("agent")).toMatch(/prompts?$/);
  });

  it("a tool's body does not say the connection its kind line says; alone, it does (R2)", () => {
    const [tool] = buildSteps([node("t", "integration", { step: true, service: "Vercel", connection: "mcp", scopes: "Deployed main", permissions: "write" }, 1, "Vercel")]);
    render(<ToolTileBody step={tool} />);
    expect(screen.getByTestId("tool-how").textContent).toBe("MCP server");
    cleanup();
    render(
      <SaidAboveProvider said={{ kindLine: "Tool · MCP server" }}>
        <ToolTileBody step={tool} />
      </SaidAboveProvider>,
    );
    expect(screen.queryByTestId("tool-how")).toBeNull();
  });

  it("a prompt drawing its Response line has no Response box row; without a response the row stays (R2)", () => {
    const boxes = { box_titles: { Response: "What it built", "Model settings": "Project rules" } };
    list(buildSteps([node("p", "prompt", { text: "Build it.", reply: "Built app/page.tsx.", ...boxes }, 1, "Build the homepage")]));
    expect(screen.getByTestId("prompt-reply")).toBeTruthy();
    expect(screen.queryAllByTestId("tile-box-row").map((row) => row.textContent)).toEqual(["Project rules"]);
    cleanup();
    list(buildSteps([node("p", "prompt", { text: "Build it.", ...boxes }, 1, "Build the homepage")]));
    expect(screen.queryAllByTestId("tile-box-row").map((row) => row.textContent)).toEqual(["What it built", "Project rules"]);
  });

  it("no Generated with under a session that names the same harness; another harness keeps it", () => {
    const code = (tool: string) => ({ id: "k", build_id: "b", parent_id: null, position: 1, type: "code", title: "app.css", note: null, payload: { source: "a {}", language: "css", tool }, source_ref: null, event_id: null, is_gap: false, created_at: "" }) as never;
    const draw = (tool: string) =>
      render(
        <SaidAboveProvider said={{ harness: "Claude Code" }}>
          <ArtefactRenderer node={code(tool)} build={{} as never} resolveNode={() => null} resolveMedia={() => null} />
        </SaidAboveProvider>,
      );
    draw("claude-code");
    expect(screen.queryByText(/Generated with/)).toBeNull();
    cleanup();
    draw("cursor");
    expect(screen.getByText(/Generated with Cursor/)).toBeTruthy();
  });
});

describe("Part 2: titles", () => {
  const untitled = () => buildSteps([node("p", "prompt", { text: "Write three reply drafts for each ticket in the queue today." }, 1)]);

  it("an untitled prompt's tile is titled by its first line (TR-01), and its menu is named by its first words", () => {
    const steps = untitled();
    list(steps);
    const tile = card("prompt");
    expect(within(tile).getByRole("heading").textContent).toBe(promptLinesOf(steps[0].text)[0]);
    expect(within(tile).getByRole("button", { name: `${untitledName(steps[0])} options` })).toBeTruthy();
  });

  it("where its text does not show (the map), the title is its first line too (TR-01), marked as no title of its own", () => {
    const steps = untitled();
    mapTile(steps[0], steps);
    const heading = within(card("prompt")).getByRole("heading");
    expect(heading.textContent).toBe(promptLinesOf(steps[0].text)[0]);
    expect(heading.getAttribute("data-default-title")).toBe("true");
  });

  it("the one step of a session with the same title draws no title; a session of more steps keeps it (Decision 5)", () => {
    const steps = buildSteps([node("p", "prompt", { text: "Set up a Next.js app." }, 1, "Set up the repo")]);
    mapTile(steps[0], steps, { sessionTitle: "Set up the repo", sessionSteps: 1 });
    expect(within(card("prompt")).queryByRole("heading")).toBeNull();
    cleanup();
    mapTile(steps[0], steps, { sessionTitle: "Set up the repo", sessionSteps: 2 });
    expect(within(card("prompt")).getByRole("heading").textContent).toBe("Set up the repo");
  });
});

describe("Part 3: Show less while Expand all is on (Decision 6)", () => {
  const TREE: NodeTree[] = [
    node("p1", "prompt", { text: "First.\nSecond.\nThird.", session: "typed-a" }, 0, "A prompt"),
    node("p2", "prompt", { text: "Another.", session: "typed-b" }, 1, "Another prompt"),
  ];
  function mount() {
    const making = { excluded_models: [], sessions: [], session_tools: {}, sessions_meta: { "typed-a": { tool: "claude", date: "2026-10-12", title: "Planning" }, "typed-b": { tool: "claude", date: "2026-10-13", title: "Writing" } } };
    const steps = readerSteps(TREE, making as never, new Map());
    const { title: _t, outcome: _o, ...rest } = buildStepsFixture("list");
    const groups = sessionGroups(buildSteps(TREE), [], {}, making.sessions_meta as never, ["typed-a", "typed-b"]);
    const view = { ...rest, steps, groups, counts: buildCounts(steps), focus: null } as BuildStepsView;
    render(
      <MemoryRouter>
        <StepsList view={view} phone={false} announce={vi.fn()} />
      </MemoryRouter>,
    );
  }
  const stepCard = (id: string) => document.getElementById(`step-${id}`) as HTMLElement;
  const ownToggle = (id: string) => within(stepCard(id)).queryAllByTestId("show-all").filter((button) => button.parentElement === stepCard(id));

  it("with Expand all on, no step has a Show less; turning it off brings back each open step's own", () => {
    mount();
    fireEvent.click(screen.getByTestId("expand-all"));
    for (const id of ["p1", "p2"]) expect(ownToggle(id)).toHaveLength(0);
    // Folding one session turns Expand all off: the step still open shows its own Show less again.
    fireEvent.click(screen.getByRole("button", { name: "Collapse Session 2" }));
    expect(screen.getByTestId("expand-all").textContent).toMatch(/Expand all/);
    expect(ownToggle("p1").map((button) => button.textContent)).toEqual(["Show less"]);
  });
});
