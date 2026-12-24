// LP-12: the way back from a piece to its group, and a group with too many tasks to draw.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import { withTasks } from "../../../../e2e/fixtures/map-visualiser/loops";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import type { BuildNode } from "@/lib/build/types";

import { StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { readerViewOf } from "./readerView";

const cli = MAP_VISUALISER_BUILDS.cli;
const idOf = (title: string): string => cli.nodes.find((row) => row.title === title)?.id as string;
const FAN_OUT = idOf("Find every open issue about config and say what each needs");
const WIRE = idOf("Replace reads in build and serve");
const TURN_1 = idOf("Make every schema error name the file and the line");

let width = 1280;
beforeEach(() => {
  width = 1280;
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    return { matches: (!min || width >= Number(min[1])) && (!max || width <= Number(max[1])), media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false };
  });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const show = (focus: string, phone = false, agents = 0) => {
  const { build, making, nodes } = agents > 0 ? { ...withTasks({ making: cli.build.making as unknown, nodes: cli.nodes as never }, agents), build: cli.build } : { build: cli.build, making: cli.build.making as unknown, nodes: cli.nodes as never };
  const tree = nestNodes(nodes as unknown as BuildNode[]);
  const reader = readerViewOf({ making: making as Making as never }, tree, new Map())!;
  const view = { ...reader, tree, groups: reader.map.groups ?? [], onCopy: async () => true, credit: { build: build.slug, by: "maya" }, focus: { id: focus, n: 1 } } as unknown as BuildStepsView;
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><StepsList view={view} phone={phone} announce={() => undefined} /></MemoryRouter></QueryClientProvider>);
};
const groupWindow = () => screen.findByTestId("group-window");
const press = async (name: string | RegExp) => fireEvent.click((await screen.findAllByRole("button", { name }))[0]);

describe("LP-12: a piece goes back to its group", () => {
  it.each([1440, 390])("a session opened from the group's window says which group, and closing it is back where it was, at %i", async (at) => {
    width = at;
    show(WIRE, at < 768);
    await press("Open group: 3 sessions ran beside each other");
    const dialog = await groupWindow();
    const scroller = at < 768 ? dialog : screen.getByTestId("group-window-body");
    Object.defineProperty(scroller, "scrollTop", { value: 240, writable: true });
    const row = within(dialog).getAllByRole("button", { name: /Tests/ })[0];
    row.focus();
    fireEvent.click(row);
    const crumb = await screen.findByTestId("group-crumb");
    expect(crumb.textContent).toMatch(/^3 sessions ran beside each other›/);
    expect(screen.queryByTestId("group-window")).toBeNull();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    const again = await groupWindow();
    expect((at < 768 ? again : screen.getByTestId("group-window-body")).scrollTop).toBe(240);
    await waitFor(() => expect(document.activeElement?.textContent).toContain("Tests"));
  });

  it("a turn says its number, and its breadcrumb goes back too", async () => {
    show(TURN_1);
    await press("Open loop: Reviews repeat");
    fireEvent.click(within(await groupWindow()).getByRole("button", { name: /Count the lines in YAML from one/ }));
    const crumb = await screen.findByTestId("group-crumb");
    expect(crumb.textContent).toBe("Reviews repeat›Turn 2");
    fireEvent.click(within(crumb).getByRole("button", { name: "Back to Reviews repeat" }));
    await groupWindow();
    // Closing the group itself is the page again, with nothing left to go back to.
    fireEvent.click(screen.getByTestId("window-done"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("a conversation opened in the page names its step, and its breadcrumb opens the group", async () => {
    width = 390;
    show(FAN_OUT, true);
    await press("Show the 20 tasks");
    fireEvent.click(await screen.findByText("Issue 230: a typo in a key is silent"));
    const crumb = await screen.findByTestId("group-crumb");
    expect(crumb.textContent).toBe("Step 3›Issue 230: a typo in a key is silent");
    fireEvent.click(within(crumb).getByRole("button", { name: "Back to Step 3" }));
    expect((await groupWindow()).getAttribute("data-group-kind")).toBe("started");
  });
});

describe("LP-12: 120 tasks", () => {
  it.each([1440, 390])("are never drawn in the page, and open as a list by setup with what is covered at the top, at %i", async (at) => {
    width = at;
    show(FAN_OUT, at < 768, 120);
    await screen.findAllByRole("button", { name: "Show the 120 tasks" });
    expect(screen.queryAllByText(/a config question from the tracker/)).toHaveLength(0);
    await press("Show the 120 tasks");
    const list = await screen.findByTestId("group-tasks-window");
    expect(within(list).getByTestId("group-tasks-coverage").textContent).toContain("120 conversations included");
    expect(within(list).getByTestId("group-tasks-coverage").textContent).toContain("Not recorded");
    expect(within(list).getAllByTestId("group-task-setup")[0].textContent).toBe("Issue reader · v1 · 80");
    const rows = within(list).getAllByTestId("group-task-row");
    expect(rows.length).toBeLessThan(30);
    expect([rows[0].getAttribute("aria-posinset"), rows[0].getAttribute("aria-setsize")]).toEqual(["1", "120"]);
  });

  it("are found by words, and closing one comes back to the words looked for", async () => {
    show(FAN_OUT, false, 120);
    await press("Show the 120 tasks");
    fireEvent.change(await screen.findByRole("searchbox", { name: "Find a task" }), { target: { value: "issue 341" } });
    expect(screen.getByTestId("group-tasks-found").textContent).toBe("1 of 120 tasks");
    fireEvent.click(within(screen.getByTestId("group-task-row")).getByRole("button"));
    expect((await screen.findByTestId("group-crumb")).textContent).toBe("Step 3›Issue 341: a config question from the tracker");
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    await screen.findByTestId("group-tasks-window");
    expect((screen.getByRole("searchbox", { name: "Find a task" }) as HTMLInputElement).value).toBe("issue 341");
  });

  it("the group's window opens the same list, and closing the list is back at the group", async () => {
    show(FAN_OUT, false, 120);
    await press(/^Open group: 120 agents/);
    const dialog = await groupWindow();
    expect(within(dialog).queryAllByTestId("group-window-row").length).toBeLessThan(5);
    fireEvent.click(within(dialog).getByRole("button", { name: "Show the 120 tasks" }));
    const list = await screen.findByTestId("group-tasks-window");
    fireEvent.click(within(list).getByRole("button", { name: "Close" }));
    await groupWindow();
  });
});
