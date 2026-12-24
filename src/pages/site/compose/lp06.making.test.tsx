// LP-06: a group made by hand in the composer itself, on the build without the sample data (`cli-plain`): from its menu, through its
// questions, into the build, back out with Undo, and taken away again with every piece as it was.

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", async () => (await import("@/lib/build/__audit__/fakeSupabase")).clientModule);

import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";

import { DRAFT, draftRow, harnessAfter, harnessBefore, mountCa20, positions } from "./ca20Harness";

vi.setConfig({ testTimeout: 60_000 });

type Raw = Record<string, unknown>;
const { build, nodes, sessions } = MAP_VISUALISER_BUILDS["cli-plain"];
const seed = (rows: Record<string, Raw[]>) => {
  Object.assign(rows.builds.find((row) => row.id === DRAFT) as Raw, { title: build.title, making: JSON.parse(JSON.stringify(build.making)) });
  rows.build_nodes.push(...nodes.map((node) => ({ ...(JSON.parse(JSON.stringify(node)) as Raw), build_id: DRAFT })));
  rows.build_sessions.push(...((sessions as unknown as Raw[]) ?? []).filter((row) => "session_key" in row).map((row) => ({ ...row, build_id: DRAFT })));
};
const making = () => draftRow()?.making as { links?: Raw[]; sessions_meta: Record<string, { parallelWith?: string[] }> };
const session = (n: number) => `typed-20000005-0000-4000-8000-${String(n).padStart(12, "0")}`;
const steps = () => positions().filter((row) => !row.parent_id && !(row.payload as Raw).made_by);
const step = (n: number) => steps()[n - 1].id as string;
const shape = () => positions().map(({ id, parent_id, position, type, title, payload }) => ({ id, parent_id, position, type, title, payload }));
const undone = async () => {
  await waitFor(() => expect(screen.getByTestId("title-undo").getAttribute("aria-disabled")).not.toBe("true"), { timeout: 15_000 });
  fireEvent.click(screen.getByTestId("title-undo"));
};
const card = (n: number) => document.querySelector<HTMLElement>(`[data-node-id="${step(n)}"]`) as HTMLElement;
const menu = async (trigger: HTMLElement) => {
  fireEvent.keyDown(trigger, { key: "Enter" });
  return within(await screen.findByRole("menu")).getAllByRole("menuitem");
};
const sessionMenu = (n: number) => menu(screen.getByRole("button", { name: `Session ${n} options` }));
const stepMenu = (n: number) => menu(within(card(n)).getAllByRole("button", { name: /options$/ })[0]);
const press = (id: string) => fireEvent.click(screen.getByTestId(id));
const radio = (name: RegExp) => fireEvent.click(screen.getByRole("radio", { name }));

describe("LP-06: making a group by hand", () => {
  beforeEach(harnessBefore);
  afterEach(harnessAfter);

  it("sessions that ran beside each other, with a step added for where they came together; Undo takes both back, and Remove group no piece", async () => {
    await mountCa20(seed);
    const before = shape();
    const rows = await sessionMenu(4);
    expect(rows[0].textContent).toBe("Ran beside other sessions…");
    fireEvent.click(rows[0]);
    const flow = await screen.findByTestId("link-making", undefined, { timeout: 15_000 });
    fireEvent.click(within(flow).getByRole("checkbox", { name: /^Session 5/ }));
    fireEvent.click(within(flow).getByRole("checkbox", { name: /^Session 6/ }));
    press("progression-next");
    radio(/^Add a step for it/);
    press("progression-primary");
    await waitFor(() => expect(making().links).toHaveLength(1), { timeout: 15_000 });
    const [link] = making().links as Raw[];
    const added = positions().find((row) => !before.some((one) => one.id === row.id)) as Raw;
    expect(link).toMatchObject({ kind: "parallel", intent: "recorded", source: "you_said", parts: [4, 5, 6].map((n) => ({ type: "session", key: session(n) })), joined_in: added.id });
    expect(added).toMatchObject({ type: "manual_step", payload: { text: "Brought the work of 3 sessions together", session: session(6) } });
    // This build records no branch, so none is made up.
    expect(added.payload).not.toHaveProperty("uses");
    expect([...(making().sessions_meta[session(5)].parallelWith ?? [])].sort()).toEqual([session(4), session(6)]);
    const group = await screen.findByTestId("link-group", undefined, { timeout: 15_000 });
    expect(within(group).getByTestId("group-name").textContent).toBe("3 sessions ran beside each other");

    await undone();
    await waitFor(() => expect(making().links ?? []).toHaveLength(0), { timeout: 15_000 });
    await waitFor(() => expect(shape()).toEqual(before), { timeout: 15_000 });
    expect(making().sessions_meta[session(5)].parallelWith ?? []).toEqual([]);
    fireEvent.click(screen.getByTestId("title-redo"));
    await waitFor(() => expect(making().links).toHaveLength(1), { timeout: 15_000 });

    // Its window: Remove group takes the link and the sessions' own word of it, and leaves every piece.
    const held = shape();
    fireEvent.click(within(await screen.findByTestId("link-group", undefined, { timeout: 15_000 })).getByRole("button", { name: /^Open group/ }));
    fireEvent.click(await screen.findByTestId("group-window-remove", undefined, { timeout: 15_000 }));
    await waitFor(() => expect(making().links ?? []).toHaveLength(0), { timeout: 15_000 });
    expect(shape()).toEqual(held);
    expect(making().sessions_meta[session(5)].parallelWith ?? []).toEqual([]);
    await waitFor(() => expect(screen.queryByTestId("link-group")).toBeNull(), { timeout: 15_000 });
  });

  it("the selected steps repeat: the file that defines it says so; I asked each time changes nothing", async () => {
    await mountCa20(seed);
    expect((await stepMenu(9)).map((row) => row.textContent)[0]).toBe("Agents this step started…");
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    fireEvent.click(card(9), { ctrlKey: true });
    fireEvent.click(card(10), { ctrlKey: true });
    const before = JSON.stringify([shape(), making()]);
    let rows = await stepMenu(9);
    expect(rows.slice(0, 2).map((row) => row.textContent)).toEqual(["Repeats… · 2 selected", "Agents this step started…"]);
    fireEvent.click(rows[0]);
    await screen.findByTestId("link-making", undefined, { timeout: 15_000 });
    radio(/^I asked each time/);
    press("progression-primary");
    await waitFor(() => expect(screen.queryByTestId("link-making")).toBeNull());
    expect(JSON.stringify([shape(), making()])).toBe(before);

    rows = await stepMenu(9);
    fireEvent.click(rows[0]);
    await screen.findByTestId("link-making", undefined, { timeout: 15_000 });
    radio(/^The harness's own loop/);
    press("progression-next");
    fireEvent.change(screen.getByLabelText("Continue"), { target: { value: "When a test still failed" } });
    press("progression-next");
    // The files a loop is usually written in stand first; every other one is behind Show all.
    fireEvent.click(screen.getByRole("button", { name: /^Show all/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /^test\/build\.test\.ts/ }));
    press("progression-primary");
    await waitFor(() => expect(making().links).toHaveLength(1), { timeout: 15_000 });
    const [link] = making().links as Raw[];
    expect(link).toMatchObject({ kind: "repeats", source: "built_in", intent: "set_up", rule: { continue: "a test still failed" }, parts: [{ type: "step", node: step(9) }, { type: "step", node: step(10) }] });
    const file = positions().find((row) => (row.payload as Raw).filename === "test/build.test.ts") as Raw;
    await waitFor(() => expect((positions().find((row) => row.id === file.id)?.payload as Raw).defines).toEqual([link.id]), { timeout: 15_000 });
    await undone();
    await waitFor(() => expect(JSON.stringify(shape())).toBe(JSON.stringify(JSON.parse(before)[0])), { timeout: 15_000 });
  });

  it("the agents a step started, with nothing but their count", async () => {
    await mountCa20(seed);
    const before = shape();
    fireEvent.click((await stepMenu(3))[0]);
    await screen.findByTestId("link-making", undefined, { timeout: 15_000 });
    fireEvent.change(screen.getByLabelText("Agents: number"), { target: { value: "20" } });
    press("progression-next");
    press("progression-next");
    radio(/^config-issues\.md/);
    press("progression-primary");
    await waitFor(() => expect(making().links).toHaveLength(1), { timeout: 15_000 });
    expect(making().links?.[0]).toMatchObject({ kind: "each", counts: { reported: 20, at_once: "not_recorded" }, parts: [{ type: "step", node: step(3) }] });
    const group = await screen.findByTestId("started-group", undefined, { timeout: 15_000 });
    expect(group.textContent).toContain("20 conversations were not supplied");
    expect(shape()).toEqual(before);
  });
});
