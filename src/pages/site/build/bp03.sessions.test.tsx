// BP-03: on the build page every session starts folded to one row (README Decisions 2, 3 and 5). Whatever names a step or a
// session still opens it: an address, the session jump. The row, the part heads on a phone, and Expand all.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { buildSteps, sessionGroups } from "@/lib/build/graph";
import { buildCounts, readerSteps } from "@/lib/build/readerSteps";
import type { NodeTree } from "@/lib/build/types";

import type { BuildStepsView } from "./buildModel";
import { StepsList } from "./BuildSteps";

let scrolled: string[] = [];
beforeEach(() => {
  scrolled = [];
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled.push(this.id);
  };
});
afterEach(cleanup);

const prompt = (id: string, position: number, session: string): NodeTree =>
  ({ id, build_id: "b", parent_id: null, position, type: "prompt", title: null, note: null, payload: { text: `Prompt ${id} text`, session }, source_ref: null, event_id: null, is_gap: false, created_at: "2026-10-07T09:00:00.000Z", children: [] }) as unknown as NodeTree;

const KEYS = ["typed-a", "typed-b", "typed-c"];
const meta = {
  "typed-a": { tool: "claude", date: "2026-10-12", title: "Planning", model: "claude-opus-4" },
  "typed-b": { tool: "chatgpt", date: "2026-10-13", title: "Router" },
  "typed-c": { tool: "cursor", date: "2026-10-14" },
};

function view(keys: string[], extra: Record<string, unknown> = {}): BuildStepsView {
  const tree = keys.flatMap((key, at) => [prompt(`${key}-1`, at * 2, key), prompt(`${key}-2`, at * 2 + 1, key)]);
  const making = { excluded_models: [], sessions: [], session_tools: {}, sessions_meta: Object.fromEntries(keys.map((key) => [key, meta[key as keyof typeof meta]])), ...extra };
  const steps = readerSteps(tree, making as never, new Map());
  const { title: _t, outcome: _o, ...rest } = buildStepsFixture("list");
  const groups = sessionGroups(buildSteps(tree), [], {}, making.sessions_meta as never, (extra.session_order as string[] | undefined) ?? keys);
  return { ...rest, steps, groups, counts: buildCounts(steps), focus: null };
}

const tree = (v: BuildStepsView, phone: boolean) => (
  <MemoryRouter>
    <StepsList view={v} phone={phone} announce={vi.fn()} />
  </MemoryRouter>
);
const mount = (v: BuildStepsView, phone = false) => {
  const out = render(tree(v, phone));
  return { at: (focus: BuildStepsView["focus"]) => out.rerender(tree({ ...v, focus }, phone)) };
};
const session = (key: string) => document.querySelector(`[data-session-key="${key}"]`) as HTMLElement;
const cards = (key: string) => within(session(key)).queryAllByTestId("step-card");

describe("Part 1: folded by default", () => {
  it("starts every session folded, whatever the builder left open", () => {
    mount(view(KEYS, { sessions_collapsed: ["typed-b"] }));
    for (const key of KEYS) expect(cards(key)).toHaveLength(0);
    expect(screen.getAllByRole("button", { name: /^Expand Session \d$/ }).map((button) => button.getAttribute("aria-expanded"))).toEqual(["false", "false", "false"]);
  });

  it("starts a build with one session folded", () => {
    mount(view(KEYS.slice(0, 1)));
    expect(cards("typed-a")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Expand Session 1" })).toBeTruthy();
  });

  it("opens the session that holds a step an address names, and rings the step", async () => {
    const m = mount(view(KEYS));
    expect(cards("typed-b")).toHaveLength(0);
    m.at({ id: "typed-b-2", n: 1 });
    await waitFor(() => expect(cards("typed-b")).toHaveLength(2));
    expect(cards("typed-a")).toHaveLength(0);
    await waitFor(() => expect(scrolled).toContain("step-typed-b-2"));
  });

  it("opens a session an address names", async () => {
    const m = mount(view(KEYS));
    m.at({ id: "typed-c-1", n: 1, head: "session", key: "typed-c" });
    await waitFor(() => expect(cards("typed-c")).toHaveLength(2));
  });

  it("opens the session the session jump goes to", async () => {
    mount(view(KEYS));
    const nav = screen.getByRole("navigation", { name: "Sessions" });
    fireEvent.click(within(nav).getAllByRole("button")[1]);
    await waitFor(() => expect(cards("typed-b")).toHaveLength(2));
    expect(cards("typed-a")).toHaveLength(0);
  });

  it("opens and folds a session for this visit only", () => {
    mount(view(KEYS));
    fireEvent.click(screen.getByRole("button", { name: "Expand Session 1" }));
    expect(cards("typed-a")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Collapse Session 1" }));
    expect(cards("typed-a")).toHaveLength(0);
    cleanup();
    mount(view(KEYS));
    expect(cards("typed-a")).toHaveLength(0);
  });
});
