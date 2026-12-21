// CN-03 H8, H15, H26, H16 as drawn: the step tile's count row with where the step travelled, each new part a link; the rebuilds
// opened under the step and closed again; the window's "<n> rebuilds" section after Response; and the harness and model linked.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { openSessions } from "@/test/openSessions";
import { PieceCountsProvider } from "@/components/social/pieceCounts";
import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { buildSteps, sessionGroups } from "@/lib/build/graph";
import { buildCounts, readerSteps } from "@/lib/build/readerSteps";
import type { StepRebuild } from "@/lib/build/stepRebuilds";
import type { NodeTree } from "@/lib/build/types";
import type { BuildStepsView } from "@/pages/site/build/buildModel";
import { StepsList } from "@/pages/site/build/BuildSteps";

import { FullPromptWindow } from "./FullPromptWindow";
import { StepReachProvider, type StepReachValue } from "./StepReach";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const SLUG = "bakery-homepage";
const prompt = (id: string, position: number, extra: Record<string, unknown> = {}): NodeTree =>
  ({ id, build_id: "b", parent_id: null, position, type: "prompt", title: null, note: null, payload: { text: `Prompt ${id} text`, session: "typed-a", reply: "Done.", ...extra }, source_ref: null, event_id: null, is_gap: false, created_at: "2026-10-07T09:00:00.000Z", children: [] }) as unknown as NodeTree;

const TREE = [prompt("p1", 0), prompt("p2", 1)];
const META = { "typed-a": { tool: "claude-code", date: "2026-10-12", title: "Planning", model: "claude-opus-5-5" } };

function view(): BuildStepsView {
  const making = { excluded_models: [], sessions: [], session_tools: {}, sessions_meta: META, sessions_expanded: ["typed-a"] };
  const steps = readerSteps(TREE, making as never, new Map());
  const { title: _t, outcome: _o, ...rest } = buildStepsFixture("list");
  const groups = sessionGroups(buildSteps(TREE), [], {}, META as never, ["typed-a"]);
  return { ...rest, steps, groups, counts: buildCounts(steps), focus: null };
}

const rebuild = (handle: string, day: number, change = "Opus 5.5"): StepRebuild => ({
  buildId: `b-${handle}`,
  slug: `bakery-${handle}`,
  title: "Bakery homepage",
  handle,
  at: `2026-12-0${day}T10:00:00Z`,
  nodeId: `${handle}:p1`,
  number: "1",
  snapshot: { kind: "step", type: "prompt", title: null, payload: { text: `Prompt p1 text, by ${handle}` } } as never,
  marked: [{ text: "Prompt p1 text", mark: "same" }, { text: `, by ${handle}`, mark: "added" }],
  change,
});

const REACH: StepReachValue = {
  slug: SLUG,
  unseen: new Map([["p1", [{ id: "c1", at: "2026-12-01" }, { id: "c2", at: "2026-12-02" }]]]),
  posts: new Map([["p1", ["/openbuilds/topics/t2", "/openbuilds/topics/t1"]]]),
  rebuilds: new Map([["p1", [rebuild("rhys", 2), rebuild("ana", 4, "Warmer hero words"), rebuild("lee", 5), rebuild("kofi", 6)]]]),
  onOpenThread: vi.fn(),
};

const COUNTS = { node: { p1: { comments: 4, suggestions: 1 }, p2: { comments: 2, suggestions: 0 } }, session: {}, part: {} };

function list(reach: StepReachValue | null) {
  const out = render(
    <MemoryRouter>
      <PieceCountsProvider counts={COUNTS}>
        <StepReachProvider value={reach}>
          <StepsList view={view()} phone={false} announce={vi.fn()} />
        </StepReachProvider>
      </PieceCountsProvider>
    </MemoryRouter>,
  );
  openSessions();
  return out;
}

describe("the count row", () => {
  it("is today's row where no page gives where the step travelled", () => {
    list(null);
    expect(screen.queryByTestId("step-count-row")).toBeNull();
    expect(document.body.textContent).toContain("4 comments · 1 suggestion");
  });

  it("merges new comments, posts and rebuilds into the row, each a link", () => {
    list(REACH);
    const row = screen.getByTestId("step-count-row");
    expect(row.textContent).toBe("2 new comments · 1 suggestion · 2 posts · 4 rebuilds");
    expect(screen.getByTestId("step-reach-new-comments").getAttribute("href")).toBe(`/b2/${SLUG}#comment-c1`);
    expect(screen.getByTestId("step-reach-posts").getAttribute("href")).toBe("/openbuilds/topics/t2");
    fireEvent.click(screen.getByTestId("step-reach-new-comments"));
    expect(REACH.onOpenThread).toHaveBeenCalledWith("p1");
  });

  it("leaves a step that travelled nowhere as it was", () => {
    list(REACH);
    expect(document.body.textContent).toContain("2 comments");
    expect(screen.getAllByTestId("step-count-row")).toHaveLength(1);
  });
});

describe("the rebuilds, opened", () => {
  it("open under the step, three at a time in date order, then more; choosing rebuilds again closes them", () => {
    list(REACH);
    const toggle = screen.getByTestId("step-reach-rebuilds");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    const panel = screen.getByTestId("step-rebuilds");
    expect(toggle.getAttribute("aria-controls")).toBe(panel.id);
    expect(within(panel).queryByRole("heading")).toBeNull();
    const columns = within(panel).getAllByTestId("step-rebuild");
    expect(columns.map((column) => column.textContent?.match(/@\w+ · \d+ Dec/)?.[0])).toEqual(["@rhys · 2 Dec", "@ana · 4 Dec", "@lee · 5 Dec"]);
    fireEvent.click(within(panel).getByTestId("step-rebuilds-more"));
    expect(within(panel).getAllByTestId("step-rebuild")).toHaveLength(4);
    fireEvent.click(toggle);
    expect(screen.queryByTestId("step-rebuilds")).toBeNull();
  });
});

describe("H16, the harness and the model", () => {
  it("open Builds filtered by them, from the session header", () => {
    list(null);
    expect(screen.getByTestId("session-harness").getAttribute("href")).toMatch(/^\/builds\?tool=/);
    expect(screen.getByTestId("session-model-link").getAttribute("href")).toBe("/builds?model=opus-5-5");
  });
});

describe("the window", () => {
  function open(reach: StepReachValue | null) {
    render(
      <MemoryRouter>
        <StepReachProvider value={reach}>
          <FullPromptWindow steps={buildSteps(TREE)} openId="p1" mode="reader" onClose={vi.fn()} />
        </StepReachProvider>
      </MemoryRouter>,
    );
  }
  const headings = () => within(screen.getByTestId("full-prompt-window")).getAllByRole("heading").map((heading) => heading.textContent);

  it("has a rebuilds section after Response, one line per rebuild, each opening that rebuild at that step", () => {
    open(REACH);
    const names = headings();
    expect(names).toContain("4 rebuilds");
    expect(names.indexOf("4 rebuilds")).toBeGreaterThan(names.indexOf("Response"));
    const lines = within(screen.getByTestId("rebuilds-read")).getAllByTestId("rebuild-line");
    expect(lines.map((line) => line.textContent)).toEqual(["@rhys · Opus 5.5", "@ana · Warmer hero words", "@lee · Opus 5.5", "@kofi · Opus 5.5"]);
    expect(lines[0].getAttribute("href")).toBe("/b2/bakery-rhys#node-rhys%3Ap1");
  });

  it("has no section where no rebuild changed the step", () => {
    open(null);
    expect(screen.queryByTestId("rebuilds-read")).toBeNull();
  });
});
