// RP-09 Parts 1 and 2: the thing under someone's words once it isn't what was passed on: edited, longer, or gone.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ATTACHMENTS, CALCULATOR_ID, ENGINE_STEPS, NODES, POST, SESSION, STEP, calculator } from "@/dev/fixtures/reposts";
import { nestNodes } from "@/lib/build/nodes";
import type { NodeTree } from "@/lib/build/types";
import { sessionSteps } from "@/lib/reposts/scopes";
import type { BuildReading } from "@/components/build/useBuildReader";
import { readerViewOf } from "@/pages/site/build/readerView";

const mocks = vi.hoisted(() => ({ reading: null as unknown, facts: vi.fn(), gone: vi.fn() }));
vi.mock("@/components/build/useBuildReader", () => ({ useBuildReader: () => mocks.reading }));
vi.mock("@/lib/reposts/builds", () => ({ readBuildFacts: mocks.facts }));
vi.mock("@/lib/build/goneStep", () => ({ readGoneStep: mocks.gone }));

import { Original, type Work } from "./Original";

type Node = (typeof NODES)[number];
const rows = NODES.filter((row) => row.build_id === CALCULATOR_ID);
const reads = (nodes: readonly Node[] = rows, more: Partial<BuildReading> = {}): void => {
  const tree = nestNodes(nodes as never) as NodeTree[];
  mocks.reading = { state: "found", published: true, tree, view: readerViewOf(calculator as never, tree, new Map()), build: { id: CALCULATOR_ID, slug: calculator.slug, title: calculator.title, builderId: calculator.creator_id }, ...more };
};
const missing = { state: "missing", published: false, view: null, build: null, tree: undefined } as const;
const person = { id: "amara", handle: "amara", name: "Amara Bennett", avatarUrl: null };
const snapshot = ATTACHMENTS.find((row) => row.post_id === POST.priyaOnStep)!.snapshot;
const base = { buildId: CALCULATOR_ID, slug: calculator.slug, title: calculator.title, builder: person };
const step: Work = { ...base, of: "step", nodeId: STEP[9], snapshot };
const session: Work = { ...base, of: "session", sessionKey: SESSION.engine, seenSteps: ENGINE_STEPS };
const build: Work = { ...base, of: "build" };
const draw = (work: Work, props: { live?: boolean; bare?: boolean } = {}) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <Original work={work} size="desktop" {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
const editFour = (change: Partial<Node>) => rows.map((row) => (row.id === STEP[9] ? { ...row, ...change } : row));

beforeEach(() => {
  reads();
  mocks.facts.mockResolvedValue({ build: calculator, sessions: 8, steps: 15 });
  mocks.gone.mockResolvedValue({ nearest: null, copies: [] });
});
afterEach(() => (cleanup(), vi.clearAllMocks()));

describe("a step edited later", () => {
  it("shows the copy, and says where the step is now", () => {
    reads(editFour({ title: "Write it all again", payload: { text: "Something else entirely.", session: SESSION.engine } }));
    draw(step);
    const tile = screen.getByTestId("original-step");
    expect(tile).toHaveTextContent("Write the engine from the rules table");
    expect(tile).not.toHaveTextContent("Something else entirely.");
    const line = screen.getByTestId("changed-since");
    expect(line).toHaveTextContent(/^Changed since · See Step 4 now$/);
    expect(within(line).getByRole("link", { name: "See Step 4 now" })).toHaveAttribute("href", `/b2/${calculator.slug}#node-${STEP[9]}`);
  });

  it("says nothing while it is the same, on a plain repost, or in the window", () => {
    draw(step);
    expect(screen.queryByTestId("changed-since")).toBeNull();
    cleanup();
    reads(editFour({ title: "Write it all again" }));
    draw({ ...step, snapshot: null }, { bare: true });
    expect(screen.getByTestId("original-step")).toHaveTextContent("Write it all again");
    expect(screen.queryByTestId("changed-since")).toBeNull();
    cleanup();
    draw(step, { live: false });
    expect(screen.queryByTestId("changed-since")).toBeNull();
  });
});

describe("a session changed later", () => {
  const count = () => sessionSteps((mocks.reading as BuildReading).view!.map.groups!.find((group) => group.key === SESSION.engine)!);

  it("is live, and says how many steps it has now", () => {
    const four = rows.find((row) => row.id === STEP[9])!;
    reads([...rows, { ...four, id: "new-1", position: four.position + 0.5, title: "Round to the penny" }]);
    expect(count()).toBe(ENGINE_STEPS + 1);
    draw(session);
    expect(screen.getByTestId("steps-now")).toHaveTextContent(/^4 steps now$/);
    expect(screen.getByTestId("session-facts")).toHaveTextContent(/^4 steps/);
  });

  it("counts the same way as the window that sent the number, so an unchanged one says nothing", () => {
    expect(count()).toBe(ENGINE_STEPS);
    draw(session);
    expect(screen.queryByTestId("steps-now")).toBeNull();
  });

  it("says nothing with no number stored, and one step as one", () => {
    draw({ ...session, seenSteps: null });
    expect(screen.queryByTestId("steps-now")).toBeNull();
    cleanup();
    const [first, ...rest] = rows.filter((row) => row.payload.session === SESSION.engine && row.parent_id === null);
    const left = new Set(rest.map((row) => row.id));
    reads(rows.filter((row) => !left.has(row.id) && !left.has(row.parent_id ?? "")));
    expect(first).toBeDefined();
    draw(session);
    expect(screen.getByTestId("steps-now")).toHaveTextContent(/^1 step now$/);
  });
});

describe("work that has gone", () => {
  it("is one quiet box with nobody's name over it", async () => {
    reads(rows.filter((row) => row.id !== STEP[9]));
    draw(step);
    expect(screen.getByTestId("original-gone")).toHaveTextContent(/^Step removed$/);
    expect(document.body).not.toHaveTextContent("Amara Bennett");
    cleanup();
    reads(rows.filter((row) => row.payload.session !== SESSION.engine));
    draw(session);
    expect(screen.getByTestId("original-gone")).toHaveTextContent(/^Session removed$/);
    cleanup();
    mocks.facts.mockResolvedValue(null);
    draw(build);
    expect(await screen.findByTestId("original-gone")).toHaveTextContent(/^Build removed$/);
  });

  it("offers the nearest step, where the table knows it", async () => {
    reads(rows.filter((row) => row.id !== STEP[9]));
    mocks.gone.mockResolvedValue({ nearest: STEP[11], copies: [] });
    draw(step);
    const link = await screen.findByRole("link", { name: /^Go to Step \d+, the nearest now$/ });
    expect(link).toHaveAttribute("href", `/b2/${calculator.slug}#node-${STEP[11]}`);
    expect(mocks.gone).toHaveBeenCalledWith(CALCULATOR_ID, STEP[9], expect.any(Set));
  });

  it("is the build that has gone when the build can't be read, or is a draft again", () => {
    for (const [work, more] of [[step, missing], [session, missing], [step, { published: false }]] as const) {
      reads(rows, more as Partial<BuildReading>);
      draw(work);
      expect(screen.getByTestId("original-gone")).toHaveTextContent(/^Build removed$/);
      cleanup();
    }
  });

  it("isn't said when the build only couldn't be read", async () => {
    reads(rows, { state: "failed", published: false, view: null, build: null, tree: undefined });
    draw(step);
    expect(screen.getByTestId("original-step")).toHaveTextContent("Write the engine from the rules table");
    cleanup();
    draw(session);
    expect(screen.getByTestId("original-gone")).toHaveTextContent(/^Couldn't load this build\.$/);
    cleanup();
    mocks.facts.mockRejectedValue(new Error("offline"));
    draw(build);
    expect(await screen.findByText("Couldn't load this build.")).toBeInTheDocument();
  });
});
