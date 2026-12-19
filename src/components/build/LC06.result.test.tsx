// LC-06: the result, sessions and parts say each thing once (LC README R1, R2, R3 and Decision 5). The rule, not the string: the
// result's address appears once in its frame, a session's window says its harness and date once, and a one-step session with
// the same title draws that title once.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: "https://media.example/m" } }) }) } } }));

import { COMMENTS_KEY } from "@/hooks/useBuildComments";
import { CONNECTED_COMMENTS, connectedBuild } from "@/dev/fixtures/connected";
import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { sandboxListProps } from "@/dev/fixtures/sandbox";
import { buildSteps, resultFactsOf, resultTitleSaysIt, sessionGroups, groupKey } from "@/lib/build/graph";
import { GRID_LINKS_COPY } from "@/lib/build/gridSteps";
import { buildCounts, readerSteps } from "@/lib/build/readerSteps";
import { refTo } from "@/lib/build/thread";
import type { NodeTree } from "@/lib/build/types";
import { sessionWindowPlace, sessionWindowTitle } from "@/lib/build/windowPlace";
import { nestComments, type BuildComment } from "@/lib/social";
import type { BuildStepsView } from "@/pages/site/build/buildModel";
import { StepsList } from "@/pages/site/build/BuildSteps";
import { BuildList, type BuildListProps } from "@/pages/site/compose/BuildList";
import type { ListResult } from "@/pages/site/compose/buildListModel";
import { dividers } from "@/pages/site/compose/buildListModel";

import { PartWindow } from "./PartWindow";
import { ResultTileBody } from "./tileBodies";
import { StepWindowKitProvider, type StepWindowKit } from "./stepWindowKit";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** How many times `needle` is in `hay`, case ignored. */
const count = (hay: string, needle: string): number => hay.toLowerCase().split(needle.toLowerCase()).length - 1;

function resultCard(result: ListResult) {
  const props: BuildListProps = { ...sandboxListProps("bakery"), steps: [], dividers: dividers([], []), onSelect: vi.fn(), onOpenPrompt: vi.fn(), onEditTile: vi.fn(), results: [result], intoResult: new Set() };
  render(
    <MemoryRouter>
      <BuildList {...props} />
    </MemoryRouter>,
  );
  return { card: screen.getByTestId("result-card"), props };
}

const DEPLOYED: ListResult = { id: "r1", title: "crumb-bakery.vercel.app", holds: "a deployed app", facts: resultFactsOf({ payload: { kind: "deployed", url: "https://crumb-bakery.vercel.app" } }), from: "9" };

describe("LC-06 Part 1: the result is said once", () => {
  it("knows when a title is the result itself: its address, its file's name, its table's name", () => {
    const link = resultFactsOf({ payload: { url: "https://www.plumandrye.example/shop/" } });
    expect(resultTitleSaysIt("plumandrye.example", link)).toBe(true);
    expect(resultTitleSaysIt("plumandrye.example/shop", link)).toBe(true);
    expect(resultTitleSaysIt("https://plumandrye.example/shop", link)).toBe(true);
    expect(resultTitleSaysIt("The shop page", link)).toBe(false);
    expect(resultTitleSaysIt("", link)).toBe(false);
    const file = resultFactsOf({ payload: { media_id: "m", file_name: "spec.pdf", file_size: 2048 } });
    expect(resultTitleSaysIt("spec.pdf", file)).toBe(true);
    expect(resultTitleSaysIt("The spec", file)).toBe(false);
    const table = resultFactsOf({ payload: { kind: "table", file_name: "estates.csv", media_id: "t" } });
    expect(table.detail?.kind).toBe("table");
    expect(resultTitleSaysIt("estates.csv", table)).toBe(true);
  });

  it("the header is 'Result · <kind>', the title is the address, once, and the footer is 'From Step 9' and 'Open site'", () => {
    const { card, props } = resultCard(DEPLOYED);
    expect(within(card).getByTestId("result-eyebrow").textContent).toBe("Result · Deployed app");
    expect(count(card.textContent ?? "", "crumb-bakery.vercel.app")).toBe(1);
    expect(count(card.textContent ?? "", "Deployed app")).toBe(1);
    expect(within(card).queryByTestId("result-link")).toBeNull();
    // The title is the link to the site, so the address is still one click away.
    const title = within(card).getByTestId("result-title-link") as HTMLAnchorElement;
    expect(title.href).toBe("https://crumb-bakery.vercel.app/");
    expect(title.textContent).toBe("crumb-bakery.vercel.app");
    const footer = within(card).getByTestId("tile-footer");
    expect(within(footer).getByTestId("tile-footer-facts").textContent).toBe("From Step 9");
    within(footer).getByRole("button", { name: "Open site" }).click();
    expect(props.onEditTile).toHaveBeenCalledWith("r1");
  });

  it("a title in the maker's own words keeps the link row, which then is the only place the address is said (R2)", () => {
    const { card } = resultCard({ ...DEPLOYED, title: "The bakery's site" });
    expect(within(card).getByTestId("result-link").textContent).toContain("crumb-bakery.vercel.app");
    expect(count(card.textContent ?? "", "crumb-bakery.vercel.app")).toBe(1);
    expect(within(card).queryByTestId("result-title-link")).toBeNull();
  });

  it("a file titled by its name says the name once and keeps its kind and size", () => {
    const facts = resultFactsOf({ payload: { media_id: "m", file_name: "spec.pdf", file_size: 2048 } });
    const { card } = resultCard({ id: "r2", title: "spec.pdf", holds: "a file", facts, from: null });
    expect(count(card.textContent ?? "", "spec.pdf")).toBe(1);
    expect(within(card).getByTestId("result-file").textContent).toMatch(/PDF · 2\.0 KB/);
  });

  it("the window, where the link is the way to the site, still draws it", () => {
    render(<ResultTileBody facts={DEPLOYED.facts} />);
    expect(screen.getByTestId("result-link").textContent).toContain("crumb-bakery.vercel.app");
  });

  it("the post names the step as everywhere else: 'From Step 9 · Deploy' (R3)", () => {
    expect(GRID_LINKS_COPY.from({ number: "9", title: "Deploy" })).toBe("From Step 9 · Deploy");
    expect(GRID_LINKS_COPY.linked({ number: "4.2", title: "Build agent" })).toBe("Linked to Step 4.2 · Build agent");
    expect(GRID_LINKS_COPY.from({ number: "9", title: "" })).toBe("From Step 9");
  });
});

const BUILD = "connected-bakery";
const rows = (): BuildComment[] => CONNECTED_COMMENTS.map((entry) => ({ id: entry.id, buildId: BUILD, nodeId: entry.nodeId, parentId: null, authorId: entry.handle, author: { id: entry.handle, username: entry.handle, displayName: entry.handle, avatarUrl: null }, body: entry.body, isHidden: false, createdAt: entry.at, editedAt: null }));

describe("LC-06 Part 2: sessions", () => {
  it("a session's window says its harness, date and comment count once", async () => {
    const { steps, groups } = connectedBuild();
    const session = groups.find((group) => group.number === 4);
    if (!session) throw new Error("the fixture has a Session 4");
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false } } });
    const seeded = rows();
    client.setQueryData([COMMENTS_KEY, BUILD], { pages: [{ rows: seeded, comments: nestComments(seeded), nextAfter: null }], pageParams: [undefined] });
    const kit: StepWindowKit = { buildId: BUILD, builder: false, onComment: vi.fn(), onSuggest: vi.fn(), onRebuild: vi.fn() };
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <StepWindowKitProvider kit={kit}>
            <PartWindow steps={steps} groups={groups} open={refTo({ kind: "session", id: groupKey(session) })} onClose={vi.fn()} onGo={vi.fn()} />
          </StepWindowKitProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const window = screen.getByTestId("part-window");
    expect(screen.getByTestId("part-eyebrow").textContent).toBe("Session 4");
    expect(within(window).getByRole("heading", { level: 2 }).textContent).toBe("Build and deploy");
    expect(screen.getByTestId("part-place").textContent).toBe("Claude Code · 6 Oct 2026");
    const text = window.textContent ?? "";
    expect(count(text, "Claude Code")).toBe(1);
    expect(count(text, "6 Oct")).toBe(1);
    expect(within(screen.getByTestId("part-facts")).getByText("Sonnet 5.5")).toBeTruthy();
    expect(screen.queryByTestId("session-comment-count")).toBeNull();
    expect((await screen.findByTestId("window-comment-count")).textContent).toBe("4 comments");
    expect(count(window.textContent ?? "", "4 comments")).toBe(1);
  });

  it("an untitled session keeps 'Session 4 · Claude Code' as its title, and its place line says the date alone", () => {
    const group = { number: 4, tool: "Claude Code", title: undefined, startedAt: "2026-10-06T09:00:00Z", kind: "import" as const, sessionId: "s4" };
    expect(sessionWindowTitle(group)).toBe("Session 4 · Claude Code");
    expect(sessionWindowPlace(group)).toBe("6 Oct 2026");
    expect(sessionWindowTitle({ ...group, title: "Build and deploy" })).toBe("Build and deploy");
    expect(sessionWindowPlace({ ...group, title: "Build and deploy" })).toBe("Claude Code · 6 Oct 2026");
  });

  const node = (id: string, payload: Record<string, unknown>, position: number, title: string | null): NodeTree =>
    ({ id, build_id: "b", parent_id: null, position, type: "prompt", title, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "2026-10-07T09:00:00.000Z", children: [] }) as NodeTree;

  function page(tree: NodeTree[], meta: Record<string, unknown>) {
    const making = { excluded_models: [], sessions: [], session_tools: {}, sessions_meta: meta };
    const steps = readerSteps(tree, making as never, new Map());
    const { title: _t, outcome: _o, ...rest } = buildStepsFixture("list");
    const groups = sessionGroups(buildSteps(tree), [], {}, making.sessions_meta as never, Object.keys(meta));
    const view = { ...rest, steps, groups, counts: buildCounts(steps), focus: null } as BuildStepsView;
    render(
      <MemoryRouter>
        <StepsList view={view} phone={false} announce={vi.fn()} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByTestId("expand-all"));
  }

  it("a one-step session with the step's title draws that title once, on the session (Decision 5)", () => {
    page([node("p1", { text: "Set up a Next.js app with the App Router.", session: "typed-a" }, 0, "Set up the repo")], { "typed-a": { tool: "claude", date: "2026-10-05", title: "Set up the repo" } });
    const step = document.getElementById("step-p1") as HTMLElement;
    expect(step).toBeTruthy();
    expect(within(step).queryByText("Set up the repo")).toBeNull();
    expect(screen.getAllByTestId("session-title-text").map((each) => each.textContent)).toEqual(["Set up the repo"]);
  });

  it("a session of two steps keeps each step's title (R2)", () => {
    page(
      [node("p1", { text: "Set up a Next.js app.", session: "typed-a" }, 0, "Set up the repo"), node("p2", { text: "Add CLAUDE.md.", session: "typed-a" }, 1, "Write the rules")],
      { "typed-a": { tool: "claude", date: "2026-10-05", title: "Set up the repo" } },
    );
    expect(within(document.getElementById("step-p1") as HTMLElement).getByText("Set up the repo")).toBeTruthy();
  });
});
