// CS-06: `#session-<key>` and `#part-<key>` on the build page's List. The BuildPage turns an address into `view.focus` with a `head`;
// here the List is given that focus: a folded session or part opens, its head takes focus, and nothing is rung as a step is.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { groupKey, shownGroups } from "@/lib/build/graph";

import type { BuildStepsView } from "./buildModel";
import { StepsList } from "./BuildSteps";

beforeEach(() => {
  window.matchMedia = ((query: string) => ({ matches: query.includes("min-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(cleanup);

function base(): BuildStepsView {
  const { title, outcome, ...steps } = buildStepsFixture("list");
  void title;
  void outcome;
  const keys = shownGroups(steps.groups ?? []).map((group) => groupKey(group));
  const meta = Object.fromEntries(keys.map((key, at) => [key, { tool: null, date: "", ...(at > 0 ? { workstream: "ws-b" } : null) }]));
  return { ...steps, making: { part_labels: "letters", workstreams: [{ key: "ws-a", name: "Tenant portal" }, { key: "ws-b", name: "Support agent" }], sessions_meta: meta } };
}

function mount(view: BuildStepsView) {
  const tree = (v: BuildStepsView) => (
    <MemoryRouter>
      <StepsList view={v} phone={false} announce={vi.fn()} />
    </MemoryRouter>
  );
  const out = render(tree(view));
  return { view, at: (focus: BuildStepsView["focus"]) => out.rerender(tree({ ...view, focus })) };
}

describe("an address that names a session or a part", () => {
  it("opens a part that is folded, and focuses its head", async () => {
    const m = mount(base());
    const group = screen.getAllByTestId("workstream-group")[0];
    fireEvent.click(within(group).getByRole("button", { name: "Collapse Part A" }));
    expect(within(group).queryAllByTestId("session-head")).toHaveLength(0);
    m.at({ id: "ws-a", n: 1, head: "part" });
    await waitFor(() => expect(within(screen.getAllByTestId("workstream-group")[0]).getAllByTestId("session-head")).toHaveLength(1));
    await waitFor(() => expect(document.activeElement).toBe(within(screen.getAllByTestId("workstream-group")[0]).getByTestId("workstream-head")));
  });

  it("opens a session that is folded, with the part that holds it, and focuses its head", async () => {
    const v = base();
    const key = groupKey(shownGroups(v.groups ?? [])[1]);
    const m = mount(v);
    const second = () => screen.getAllByTestId("workstream-group")[1];
    fireEvent.click(within(second()).getByRole("button", { name: "Collapse Part B" }));
    expect(within(second()).queryAllByTestId("session-head")).toHaveLength(0);
    m.at({ id: "first-step", n: 1, head: "session", key });
    await waitFor(() => expect(document.querySelector(`[data-session-key="${key}"] [data-testid="session-head"]`)).not.toBeNull());
    const head = document.querySelector(`[data-session-key="${key}"] [data-testid="session-head"]`);
    await waitFor(() => expect(document.activeElement).toBe(head));
  });
});
