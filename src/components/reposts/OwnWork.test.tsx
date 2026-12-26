// RP-05 Parts 2 and 3: a copy as its readers see it, and opened: from the copy and nothing else, with nothing that leads to the draft, and
// nothing that acts on it as if it were posted.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const { copyText, added, asked } = vi.hoisted(() => ({ copyText: vi.fn(async (_words: string) => true), added: vi.fn(), asked: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "priya" }, isLoggedIn: true, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: new Proxy({}, { get: (_target, key) => (asked(key), undefined) }) }));
vi.mock("@/lib/connect/copyText", () => ({ copyText }));
vi.mock("@/pages/site/openbuilds/AddToDraft", () => ({ AddToDraftMenu: ({ step, children }: { step: unknown; children: React.ReactNode }) => <div onClickCapture={() => added(step)}>{children}</div>, useAddToDraft: () => ({ list: [], failed: false, signedIn: true, signIn: () => undefined, add: () => undefined }) }));
vi.mock("@/components/shell/useMinWidth", async (original) => ({ ...(await original<object>()), useIsPhone: () => false }));

import { DRAFT_SESSION, DRAFT_STEP, payroll } from "@/dev/fixtures/reposts/work";
import { partSnapshot } from "@/lib/library/savedItems";
import { nestNodes } from "@/lib/build/nodes";
import type { NodeTree } from "@/lib/build/types";
import { draftSessionCopy, groupStepSnapshot } from "@/lib/openbuilds/attach";
import type { OwnWork } from "@/lib/reposts/ownWork";

import { OwnWorkTile } from "./OwnWork";

const tree = nestNodes(payroll.nodes as never) as NodeTree[];
const find = (id: string, from: NodeTree[] = tree): NodeTree => from.flatMap((node) => [node, ...(node.children ?? [])]).find((node) => node.id === id) as NodeTree;
const base = { key: "p1:1", buildId: payroll.build.id, slug: null, title: "Payroll engine for a small charity", day: "24 Dec" };
const session = (over: Partial<OwnWork> = {}): OwnWork => ({ ...base, of: "session", ref: DRAFT_SESSION.d1s2, copy: draftSessionCopy(tree, DRAFT_SESSION.d1s2, payroll.build as never) as unknown as Record<string, unknown>, ...over });
const step = (id: string, number: string, over: Partial<OwnWork> = {}): OwnWork => ({ ...base, of: "step", ref: id, copy: { ...(groupStepSnapshot(tree, find(id), payroll.build as never) as unknown as Record<string, unknown>), number }, ...over });

const draw = (work: OwnWork) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <OwnWorkTile work={work} size="desktop" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
const reader = () => screen.findByTestId("copy-reader");

/** The step tile's own parts load as they are first drawn: drawn once here, so no test waits for them. */
beforeAll(async () => {
  await import("./CopyReader");
  draw(step(DRAFT_STEP.d1n21, "2.1"));
  await screen.findByText("Name every figure with its tax year", undefined, { timeout: 20_000 });
  cleanup();
}, 30_000);
afterEach(() => (cleanup(), vi.clearAllMocks()));

describe("a copy", () => {
  it("of a session says where it is from, its number and its steps, and asks for nothing", () => {
    draw(session());
    expect(screen.getByTestId("own-from")).toHaveTextContent("Payroll engine for a small charity · Draft, 24 Dec");
    const tile = screen.getByTestId("own-session");
    expect(tile).toHaveTextContent("Session 2");
    expect(tile).toHaveTextContent("The engine");
    expect(tile).toHaveTextContent("2Write the payslip engine");
    expect(tile).toHaveTextContent("3Check it against 24 real payslips");
    expect(document.querySelectorAll("a")).toHaveLength(0);
    expect(asked).not.toHaveBeenCalled();
  });

  it("of a step keeps the number it had, inside a step too", async () => {
    draw(step(DRAFT_STEP.d1n21, "2.1"));
    expect(await screen.findByText("Name every figure with its tax year")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "2.1 · Code · Step 2: Name every figure with its tax year" })).toBeInTheDocument();
  });

  it("whose draft is posted opens the build from its title, and draws what was copied", () => {
    draw(session({ slug: "payroll-engine", title: "Payroll for charities" }));
    expect(screen.getByRole("link", { name: "Payroll for charities" })).toHaveAttribute("href", "/b2/payroll-engine");
    expect(screen.getByTestId("own-from")).not.toHaveTextContent("Draft");
    expect(screen.getByTestId("own-session")).toHaveTextContent("Write the payslip engine");
    expect(asked).not.toHaveBeenCalled();
  });

  it("of a whole draft is its steps under its title", () => {
    const root = { id: "d1", type: "build", title: base.title, note: null, payload: {}, children: tree } as unknown as NodeTree;
    draw({ ...base, of: "build", ref: null, copy: partSnapshot(root, payroll.build as never) as unknown as Record<string, unknown> });
    expect(screen.getByTestId("own-build")).toHaveTextContent("Put this year's payroll rules in one table");
  });

  it("that is not a copy of anything says so", () => {
    draw(session({ copy: { nonsense: true } }));
    expect(screen.getByTestId("own-work").textContent).not.toBe("");
  });
});

describe("a copy opened", () => {
  it("has its name, where it is from and every step open, and gives the press its place back", async () => {
    draw(session());
    const title = screen.getByRole("button", { name: /The engine/ });
    title.focus();
    fireEvent.click(title);
    const open = await reader();
    expect(within(open).getByRole("heading", { name: "Session 2" })).toBeInTheDocument();
    expect(within(open).getByTestId("own-from")).toHaveTextContent("Payroll engine for a small charity · Draft, 24 Dec");
    // Both steps' words, whole: nothing to unfold.
    expect(await within(open).findByText(/one pure function/)).toBeInTheDocument();
    expect([...open.querySelectorAll('[data-testid="number-badge"]')].map((node) => node.textContent)).toEqual(expect.arrayContaining(["2", "3"]));
    fireEvent.click(within(open).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByTestId("copy-reader")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(title));
  });

  it("copies every step's words, and adds itself to a draft with its builder's name on it", async () => {
    const work = session();
    draw(work);
    fireEvent.click(screen.getByRole("button", { name: /The engine/ }));
    const open = await reader();
    fireEvent.click(within(open).getByRole("button", { name: "Copy" }));
    expect(copyText).toHaveBeenCalledTimes(1);
    expect(copyText.mock.calls[0][0]).toContain("write one pure function that takes a month's pay");
    fireEvent.click(within(open).getByRole("button", { name: "Add to a draft" }));
    expect(added).toHaveBeenCalledWith({ kind: "session_copy", sessionKey: DRAFT_SESSION.d1s2, snapshot: work.copy });
    expect((work.copy?.source as { makerId?: string }).makerId).toBe(payroll.build.creator_id);
  });

  it("opens from a tile inside a step, by the keyboard and by a press, and its menu keeps its own press", async () => {
    draw(step(DRAFT_STEP.d1n21, "2.1"));
    const tile = screen.getByRole("group", { name: "2.1 · Code · Step 2: Name every figure with its tax year" });
    fireEvent.click(within(tile).getByRole("button", { name: /options$/ }));
    expect(screen.queryByTestId("copy-reader")).toBeNull();
    fireEvent.click(tile);
    expect(within(await reader()).getByRole("heading", { name: "Step 2.1" })).toBeInTheDocument();
    fireEvent.click(within(screen.getByTestId("copy-reader")).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByTestId("copy-reader")).toBeNull());
    fireEvent.keyDown(tile, { key: "Enter" });
    expect(await reader()).toBeInTheDocument();
  });

  it("offers nothing that needs a posted build: no Rebuild, no comments, no Repost, no link", async () => {
    draw(step(DRAFT_STEP.d1n2, "2"));
    const tile = await screen.findByRole("group", { name: "Step 2: Write the payslip engine" });
    fireEvent.keyDown(tile, { key: "Enter" });
    const open = await reader();
    expect(within(open).getByRole("heading", { name: "Step 2" })).toBeInTheDocument();
    for (const word of [/rebuild/i, /comment/i, /repost/i, /copy link/i, /suggest/i, /^save/i]) expect(within(open).queryByRole("button", { name: word })).toBeNull();
    expect(open.querySelectorAll("a")).toHaveLength(0);
    expect(within(open).getAllByRole("button").map((node) => node.getAttribute("aria-label") ?? node.textContent)).toEqual(expect.arrayContaining(["Close", "Copy", "Add to a draft"]));
    expect(asked).not.toHaveBeenCalled();
  });
});
