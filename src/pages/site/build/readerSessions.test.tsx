// CA-14 P2, P3, P6 — what a reader sees of sessions: the maker's titles, their order, the ones left folded, a session list
// once there are three, and none of the maker's controls.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { openSessions } from "@/test/openSessions";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { buildSteps, sessionGroups } from "@/lib/build/graph";
import { buildCounts, readerSteps } from "@/lib/build/readerSteps";
import type { NodeTree } from "@/lib/build/types";

import type { BuildStepsView } from "./buildModel";
import { StepsList } from "./BuildSteps";

afterEach(cleanup);

const prompt = (id: string, position: number, session: string): NodeTree =>
  ({ id, build_id: "b", parent_id: null, position, type: "prompt", title: null, note: null, payload: { text: `Prompt ${id} text`, session }, source_ref: null, event_id: null, is_gap: false, created_at: "2026-10-07T09:00:00.000Z", children: [] }) as unknown as NodeTree;

const KEYS = ["typed-a", "typed-b", "typed-c"];
const meta = {
  "typed-a": { tool: "claude", date: "2026-10-12", title: "Planning" },
  "typed-b": { tool: "chatgpt", date: "2026-10-13", title: "Router" },
  "typed-c": { tool: "cursor", date: "2026-10-14" },
};

function view(keys: string[], extra: Record<string, unknown> = {}): BuildStepsView {
  const tree = keys.flatMap((key, at) => [prompt(`${key}-1`, at * 2, key), prompt(`${key}-2`, at * 2 + 1, key)]);
  const making = { excluded_models: [], sessions: [], session_tools: {}, sessions_meta: Object.fromEntries(keys.map((key) => [key, meta[key as keyof typeof meta]])), ...extra };
  const steps = readerSteps(tree, making as never, new Map());
  const { title: _t, outcome: _o, ...rest } = buildStepsFixture("list");
  // CS-02: the List draws its sessions from the build's groups, so they are the ones these steps make.
  const groups = sessionGroups(buildSteps(tree), [], {}, making.sessions_meta as never, (extra.session_order as string[] | undefined) ?? keys);
  return { ...rest, steps, groups, counts: buildCounts(steps) };
}

const mount = (v: BuildStepsView, phone = false) =>
  render(
    <MemoryRouter>
      <StepsList view={v} phone={phone} announce={vi.fn()} />
    </MemoryRouter>,
  );

describe("a reader's session head", () => {
  it("shows the builder's title as plain text, the app, the date, and no field or menu", () => {
    mount(view(KEYS.slice(0, 2)));
    const head = screen.getAllByTestId("session-head")[0];
    expect(head.getAttribute("aria-label")).toBe("Session 1 · Claude");
    expect(within(head).getByTestId("session-title-text").textContent).toBe("Planning");
    expect(within(head).getByText(/12 Oct/)).toBeTruthy();
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    // CS-05: the head's ··· is the piece menu (Copy here, with no page to give the rest), never the maker's.
    fireEvent.keyDown(within(head).getByRole("button", { name: "Session 1 options" }), { key: "Enter" });
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Copy"]);
    expect(screen.queryByTestId("session-drag-handle")).toBeNull();
    expect(screen.queryByPlaceholderText("Add a title")).toBeNull();
  });

  it("shows nothing where there is no title", () => {
    mount(view(KEYS));
    const heads = screen.getAllByTestId("session-head");
    expect(within(heads[2]).queryByTestId("session-title-text")).toBeNull();
  });

  it("follows the builder's order", () => {
    // The maker moved Session 2 up: its tiles were stacked first, and the order says the same.
    mount(view(["typed-b", "typed-a"], { session_order: ["typed-b", "typed-a"] }));
    expect(screen.getAllByTestId("session-head").map((head) => head.getAttribute("aria-label"))).toEqual(["Session 1 · ChatGPT", "Session 2 · Claude"]);
  });
});

describe("folding", () => {
  // BP-03 (README Decision 2): every session starts folded on the build page, whatever the builder left open; the rest of a
  // folded session's head is in `bp03.sessions.test.tsx`.
  it("starts every session folded, with the steps counted before the date and nothing under the head", () => {
    mount(view(KEYS.slice(0, 2), { sessions_collapsed: ["typed-b"] }));
    const heads = screen.getAllByTestId("session-head");
    for (const head of heads) expect(within(head).getByRole("button", { name: /^Expand Session/ }).getAttribute("aria-expanded")).toBe("false");
    expect(within(heads[1]).getByTestId("session-count").textContent).toBe("2 steps");
    expect(within(heads[1]).getByText(/13 Oct/)).toBeTruthy();
    expect(screen.queryAllByTestId("step-card")).toHaveLength(0);
  });

  it("lets a reader fold and open any session, for this visit", () => {
    mount(view(KEYS.slice(0, 2)));
    fireEvent.click(screen.getByRole("button", { name: "Expand Session 1" }));
    expect(within(document.querySelector('[data-session-key="typed-a"]') as HTMLElement).getAllByTestId("step-card")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Collapse Session 1" }));
    expect(screen.getByRole("button", { name: "Expand Session 1" })).toBeTruthy();
    expect(within(document.querySelector('[data-session-key="typed-a"]') as HTMLElement).queryAllByTestId("step-card")).toHaveLength(0);
  });

  it("draws each session with its steps as the composer's tiles, with none of the builder's controls (CS-02)", () => {
    mount(view(KEYS.slice(0, 2)));
    openSessions();
    expect(screen.queryAllByTestId("session-line")).toHaveLength(0);
    const sessions = Array.from(document.querySelectorAll<HTMLElement>("[data-session-key]"));
    expect(sessions).toHaveLength(2);
    for (const session of sessions) expect(within(session).getAllByTestId("step-card")).toHaveLength(2);
    expect(screen.queryByTestId("drag-handle")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});

describe("the session list", () => {
  it("is not drawn for two sessions, and is for three, whether or not the builder switched anything", () => {
    mount(view(KEYS.slice(0, 2)));
    expect(screen.queryByTestId("session-list")).toBeNull();
    cleanup();
    mount(view(KEYS));
    const nav = screen.getByRole("navigation", { name: "Sessions" });
    expect(within(nav).getAllByRole("button").map((chip) => chip.textContent)).toEqual(["1Planning", "2Router", "3Cursor"]);
  });

  it("is one menu on a phone", () => {
    mount(view(KEYS), true);
    expect(screen.getByTestId("session-list").tagName).toBe("BUTTON");
  });
});

describe("a prompt's name on the build page", () => {
  it("is the tile's number badge and its title, the default title read quietly (CS-02)", () => {
    const tree = [
      { ...prompt("x1", 0, "typed-a"), payload: { text: "ccc", session: "typed-a" } },
      { ...prompt("x2", 1, "typed-a"), title: "ccc", payload: { text: "ccc", session: "typed-a" } },
    ] as unknown as NodeTree[];
    const making = { excluded_models: [], sessions: [], session_tools: {}, sessions_meta: { "typed-a": meta["typed-a"] } };
    const steps = readerSteps(tree, making as never, new Map());
    const groups = sessionGroups(buildSteps(tree), [], {}, making.sessions_meta as never, ["typed-a"]);
    const { title: _t, outcome: _o, ...rest } = buildStepsFixture("list");
    mount({ ...rest, steps, groups, counts: buildCounts(steps) });
    openSessions();
    const [first, second] = screen.getAllByTestId("step-card");
    expect(first.getAttribute("aria-label")).toMatch(/^Step 1:/);
    /* TR-01: an untitled step is titled by its first line, and a one-line prompt has no box saying it again. */
    expect(first.querySelector("h3")?.textContent).toBe("ccc");
    expect(first.querySelector('[data-testid="key-text"]')).toBeNull();
    expect(second.getAttribute("aria-label")).toBe("Step 2: ccc");
    expect(second.querySelector("h3")?.textContent).toBe("ccc");
  });
});

describe("what the build page keeps of builds.making", () => {
  it("keeps the builder's order and the sessions left folded, and nothing else that is not the right shape", async () => {
    const { asMaking } = await import("./buildModel");
    const made = asMaking({ sessions: [], session_order: ["b", "a", 3, "b"], sessions_collapsed: ["a", null], junk: true });
    expect(made.session_order).toEqual(["b", "a"]);
    expect(made.sessions_collapsed).toEqual(["a"]);
    expect(made).not.toHaveProperty("junk");
    const bare = asMaking({});
    expect(bare).not.toHaveProperty("session_order");
    expect(bare).not.toHaveProperty("sessions_collapsed");
  });
});

describe("a session with no tile yet", () => {
  it("is drawn for a reader as its head and No steps in this session (UX-03 P3), so the numbers run on without a gap", async () => {
    const { buildSteps, sessionGroups } = await import("@/lib/build/graph");
    const tree = [prompt("a-1", 0, "typed-a"), prompt("a-2", 1, "typed-a")];
    const emptyMeta = { "typed-c": meta["typed-c"], "typed-a": meta["typed-a"] };
    const making = { excluded_models: [], sessions: [], session_tools: {}, sessions_meta: emptyMeta, session_order: ["typed-c", "typed-a"] };
    const steps = readerSteps(tree, making as never, new Map());
    const groups = sessionGroups(buildSteps(tree), [], {}, emptyMeta as never, ["typed-c", "typed-a"]);
    const { title: _t, outcome: _o, ...rest } = buildStepsFixture("list");
    mount({ ...rest, steps, groups, counts: buildCounts(steps) });
    openSessions();
    expect(screen.getAllByTestId("session-head").map((head) => head.getAttribute("aria-label"))).toEqual(["Session 1 · Cursor", "Session 2 · Claude"]);
    const empty = document.querySelector('[data-session-key="typed-c"]') as HTMLElement;
    expect(within(empty).getByText("No steps yet.")).toBeTruthy();
  });
});
