// LP-07: a proposed group in the composer itself, on the CLI build before anyone said how it fits together.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", async () => (await import("@/lib/build/__audit__/fakeSupabase")).clientModule);

import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import { beforeProposal } from "../../../../e2e/fixtures/map-visualiser/loops";

import { DRAFT, draftRow, harnessAfter, harnessBefore, mountCa20, positions, stubWidth } from "./ca20Harness";
import { PROPOSAL_PANEL_COPY } from "./ProposalPanel";

vi.setConfig({ testTimeout: 60_000 });

type Raw = Record<string, unknown>;
const { build, nodes, sessions } = MAP_VISUALISER_BUILDS.cli;
const seed = (rows: Record<string, Raw[]>) => {
  Object.assign(rows.builds.find((row) => row.id === DRAFT) as Raw, { title: build.title, making: JSON.parse(JSON.stringify(beforeProposal(build.making as Raw))) });
  rows.build_nodes.push(...nodes.map((node) => ({ ...(JSON.parse(JSON.stringify(node)) as Raw), build_id: DRAFT })));
  rows.build_sessions.push(...((sessions as unknown as Raw[]) ?? []).filter((row) => "session_key" in row).map((row) => ({ ...row, build_id: DRAFT })));
};
const making = () => draftRow()?.making as { links?: Raw[]; links_answered?: string[]; sessions_meta: Record<string, Raw> };
const keys = build.making.session_order as string[];
const shape = () => JSON.stringify([positions().map(({ id, parent_id, position, type, title, payload }) => ({ id, parent_id, position, type, title, payload })), making().links ?? [], making().sessions_meta]);
const panel = () => screen.findByTestId("proposal-panel", undefined, { timeout: 15_000 });
const gone = () => waitFor(() => expect(screen.queryByTestId("proposal-panel")).toBeNull(), { timeout: 15_000 });
const undo = async () => {
  await waitFor(() => expect(screen.getByTestId("title-undo").getAttribute("aria-disabled")).not.toBe("true"), { timeout: 15_000 });
  fireEvent.click(screen.getByTestId("title-undo"));
};

describe("LP-07: a proposed group", () => {
  beforeEach(harnessBefore);
  afterEach(harnessAfter);

  it("Not now leaves the draft as it was and is not asked again; Undo asks again, and Group them stores what was left ticked", async () => {
    await mountCa20(seed, { wide: true });
    const before = shape();
    let found = await panel();
    expect(within(found).getAllByRole("checkbox")).toHaveLength(3);
    fireEvent.click(within(found).getByRole("button", { name: PROPOSAL_PANEL_COPY.notNow }));
    await gone();
    await waitFor(() => expect(making().links_answered).toHaveLength(1), { timeout: 15_000 });
    expect(shape()).toBe(before);
    expect(screen.queryByTestId("link-group")).toBeNull();

    await undo();
    found = await panel();
    fireEvent.click(within(found).getByRole("checkbox", { name: /^Session 6/ }));
    expect(within(found).getByTestId("proposal-sentences").textContent).not.toContain("Session 6");
    fireEvent.click(within(found).getByRole("button", { name: PROPOSAL_PANEL_COPY.group }));
    await waitFor(() => expect(making().links).toHaveLength(1), { timeout: 15_000 });
    const [link] = making().links as Raw[];
    const join = positions().find((row) => row.title === "Merge the three branches") as Raw;
    expect(link).toMatchObject({ kind: "parallel", source: "session", intent: "recorded", joined_in: join.id, parts: [4, 5].map((n) => ({ type: "session", key: keys[n - 1] })) });
    expect(link.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(making().sessions_meta[keys[3]].parallelWith).toEqual([keys[4]]);
    await gone();

    // Taken back whole, the proposal with it.
    await undo();
    await panel();
    expect(shape()).toBe(before);
  });

  it("one session on its own cannot be grouped, and where the work came together can be changed", async () => {
    await mountCa20(seed, { wide: true });
    const found = await panel();
    const group = () => within(found).getByRole("button", { name: PROPOSAL_PANEL_COPY.group }) as HTMLButtonElement;
    for (const n of [5, 6]) fireEvent.click(within(found).getByRole("checkbox", { name: new RegExp(`^Session ${n}`) }));
    expect(group().disabled).toBe(true);
    // Nothing brought one session's work together.
    expect(within(found).getByTestId("proposal-where").textContent).toContain(PROPOSAL_PANEL_COPY.notRecorded);
    fireEvent.click(within(found).getByRole("checkbox", { name: /^Session 5/ }));
    expect(group().disabled).toBe(false);
    fireEvent.click(within(found).getByRole("button", { name: /^Change/ }));
    fireEvent.keyDown(within(found).getByTestId("proposal-where").querySelector("button") as HTMLElement, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitemradio", { name: PROPOSAL_PANEL_COPY.separate }));
    fireEvent.click(group());
    await waitFor(() => expect(making().links?.[0]).toMatchObject({ joined_in: "not_applicable" }), { timeout: 15_000 });
  });

  it("where Details is not beside the steps, a line above them opens it", async () => {
    stubWidth(1000);
    await mountCa20(seed);
    fireEvent.click(await screen.findByTestId("proposal-show", undefined, { timeout: 15_000 }));
    expect(within(await screen.findByTestId("proposal-dialog")).getByTestId("proposal-panel")).toBeTruthy();
  });
});
