// BP-03: on the build page every session starts folded to one row (README Decisions 2, 3 and 5). Whatever names a step or a
// session still opens it: an address, the session jump. The row, the part heads on a phone, and Expand all.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { openSessions } from "@/test/openSessions";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { buildSteps, groupKey, sessionGroups, shownGroups } from "@/lib/build/graph";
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

describe("Part 2: one row", () => {
  it("leads with the harness mark, then the name, the title and one line of facts, then the menu and the chevron", () => {
    mount(view(KEYS));
    const head = screen.getAllByTestId("session-head")[0];
    expect(head.hasAttribute("data-reader-row")).toBe(true);
    expect(within(head).getByTestId("session-mark").style.width).toBe("44px");
    /* CN-03 H16: the harness is a link to Builds beside the button, which keeps the whole name for a screen reader. */
    expect(within(head).getByTestId("session-open").getAttribute("aria-label")).toMatch(/Session\s*1\s*·\s*Claude/);
    expect(within(head).getByTestId("session-harness").getAttribute("href")).toMatch(/^\/builds\?tool=/);
    expect(within(head).getByTestId("session-title-text").textContent).toBe("Planning");
    const facts = within(head).getByTestId("session-facts");
    expect(within(facts).getByTestId("session-date").textContent).toBe("12 Oct");
    expect(within(facts).getByTestId("session-count").textContent).toBe("2 steps");
    expect(facts.textContent).toMatch(/12 Oct · 2 steps$/);
    expect(within(head).getByRole("button", { name: "Session 1 options" })).toBeTruthy();
    const chevron = within(head).getByRole("button", { name: "Expand Session 1" });
    expect(chevron.getAttribute("aria-expanded")).toBe("false");
    // The chevron is the row's last control, and the name, title and facts come before the menu.
    const buttons = within(head).getAllByRole("button");
    expect(buttons[buttons.length - 1]).toBe(chevron);
  });

  it("is the same row open, the chevron turned", () => {
    mount(view(KEYS));
    fireEvent.click(screen.getByRole("button", { name: "Expand Session 2" }));
    const head = screen.getAllByTestId("session-head")[1];
    expect(head.hasAttribute("data-reader-row")).toBe(true);
    const chevron = within(head).getByRole("button", { name: "Collapse Session 2" });
    expect(chevron.getAttribute("aria-expanded")).toBe("true");
    expect(chevron.style.transform).toBe("rotate(180deg)");
    expect(within(head).getByTestId("session-count").textContent).toBe("2 steps");
  });

  it("is 40 for the mark on a phone, where the piece menu waits while the row is folded", () => {
    mount(view(KEYS), true);
    const head = () => screen.getAllByTestId("session-head")[0];
    expect(within(head()).getByTestId("session-mark").style.width).toBe("40px");
    expect(within(head()).queryByRole("button", { name: "Session 1 options" })).toBeNull();
    fireEvent.click(within(head()).getByRole("button", { name: "Expand Session 1" }));
    expect(within(head()).getByRole("button", { name: "Session 1 options" })).toBeTruthy();
  });

  it("keeps the piece menu on a folded row on a computer", () => {
    mount(view(KEYS));
    expect(within(screen.getAllByTestId("session-head")[0]).getByRole("button", { name: "Session 1 options" })).toBeTruthy();
  });

  it("folds or opens on a click on its own space, and opens the session's window from its name", () => {
    mount(view(KEYS));
    const head = () => screen.getAllByTestId("session-head")[0];
    fireEvent.click(within(head()).getByTestId("session-title-text"));
    expect(cards("typed-a")).toHaveLength(2);
    fireEvent.click(head());
    expect(cards("typed-a")).toHaveLength(0);
    fireEvent.click(within(head()).getByTestId("session-open"));
    expect(cards("typed-a")).toHaveLength(0);
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("folds and opens from the chevron by keyboard", () => {
    mount(view(KEYS));
    const chevron = screen.getByRole("button", { name: "Expand Session 1" });
    chevron.focus();
    // A native button turns Enter and Space into a click.
    fireEvent.click(chevron);
    expect(cards("typed-a")).toHaveLength(2);
  });
});

/** The list fixture in two parts, as `readerAddresses.test.tsx` builds it. */
function inParts(): BuildStepsView {
  const { title: _t, outcome: _o, ...steps } = buildStepsFixture("list");
  const keys = shownGroups(steps.groups ?? []).map((group) => groupKey(group));
  const sessionsMeta = Object.fromEntries(keys.map((key, at) => [key, { tool: null, date: "", ...(at > 0 ? { workstream: "ws-b" } : null) }]));
  return { ...steps, focus: null, making: { part_labels: "numbers", workstreams: [{ key: "ws-a", name: "Tenant portal" }, { key: "ws-b", name: "Support agent" }], sessions_meta: sessionsMeta } };
}

describe("Part 3: parts on a phone", () => {
  it("draws a part's head as a plain label, its body 8 in, and key text at the tile's own padding", () => {
    mount(inParts(), true);
    const head = screen.getAllByTestId("workstream-head")[0];
    expect(head.style.background).toBe("");
    expect(within(head).getByTestId("workstream-label").textContent).toBe("Part 1 ·");
    expect(within(head).getByTestId("workstream-name-text").textContent).toBe("Tenant portal");
    expect(within(head).getByRole("button", { name: /^(Collapse|Expand) Part 1/ })).toBeTruthy();
    expect(within(head).getByRole("button", { name: /Part 1 · Tenant portal options/ })).toBeTruthy();
    const body = screen.getAllByTestId("workstream-body")[0];
    expect(body.style.padding).toBe("0px 8px 8px");
    openSessions();
    const keyText = screen.getAllByTestId("key-text")[0];
    expect(keyText.style.marginLeft).toBe("0px");
  });

  it("keeps the parts as they were on a computer", () => {
    mount(inParts());
    expect(screen.getAllByTestId("workstream-body")[0].style.padding).toBe("");
    openSessions();
    expect(screen.getAllByTestId("key-text")[0].style.marginLeft).toBe("24px");
  });
});

describe("Part 4: Expand all", () => {
  it("opens every part and session, then reads Collapse all, which folds every session", () => {
    mount(inParts());
    const toggle = () => screen.getByTestId("expand-all");
    // A folded part opens with it.
    fireEvent.click(screen.getAllByRole("button", { name: /^Collapse Part 2/ })[0]);
    expect(toggle().textContent).toBe("Expand all");
    expect(toggle().getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle());
    expect(toggle().textContent).toBe("Collapse all");
    expect(toggle().getAttribute("aria-pressed")).toBe("true");
    for (const head of screen.getAllByTestId("session-head")) expect(head.hasAttribute("data-collapsed")).toBe(false);
    expect(screen.getAllByTestId("workstream-head").every((head) => !head.hasAttribute("data-collapsed"))).toBe(true);
    expect(screen.getAllByTestId("step-card").length).toBeGreaterThan(0);
    fireEvent.click(toggle());
    expect(toggle().textContent).toBe("Expand all");
    for (const head of screen.getAllByTestId("session-head")) expect(head.getAttribute("data-collapsed")).toBe("true");
    expect(screen.queryAllByTestId("step-card")).toHaveLength(0);
  });

  it("stands before List and Map, and leaves while the Map shows", () => {
    const v = { ...view(KEYS), mapAvailable: true };
    mount(v);
    const toggle = screen.getByTestId("expand-all");
    const lens = screen.getByRole("group", { name: "How to look at the build" });
    expect(toggle.compareDocumentPosition(lens) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(toggle.parentElement).toBe(lens.parentElement);
    fireEvent.click(within(lens).getByRole("button", { name: "Map" }));
    expect(screen.queryByTestId("expand-all")).toBeNull();
  });

  it("stands at the right of the pill row on a phone", () => {
    mount({ ...view(KEYS), mapAvailable: true }, true);
    const toggle = screen.getByTestId("expand-all");
    const pills = screen.getByRole("group", { name: "How to look at the build" });
    expect(toggle.compareDocumentPosition(pills) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(toggle.style.marginRight).toBe("16px");
    fireEvent.click(toggle);
    expect(toggle.textContent).toBe("Collapse all");
  });
});
