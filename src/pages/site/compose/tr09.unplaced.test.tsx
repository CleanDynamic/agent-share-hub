// TR-09 Part 3: a piece whose producing step was not recorded stands at the end of its session. The builder moves it into the step it
// came from, its id unchanged, and Undo takes it back; it goes where its session goes.

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", async () => (await import("@/lib/build/__audit__/fakeSupabase")).clientModule);

import { DRAFT, harnessAfter, harnessBefore, mountCa20, nodeRow, positions } from "./ca20Harness";
import { IDS, KEY_A, KEY_B, ca20Id, seedCa20 } from "./ca20Fixture";
import { MAKER_UNKNOWN_COPY } from "./UnplacedFiles";

vi.setConfig({ testTimeout: 40_000 });

const LOOSE = ca20Id(31);
const SOURCE = { source: "transcript", session_id: KEY_A, index: 1, record_index: 12 };
const seedIn = (session: string) => (rows: Record<string, Record<string, unknown>[]>) => {
  seedCa20(rows);
  rows.build_nodes.push({ id: LOOSE, build_id: DRAFT, parent_id: null, position: 6, type: "code", title: "check.sh", note: null, payload: { source: "echo ok", language: "bash", filename: "check.sh", unplaced: true, session }, source_ref: SOURCE, event_id: null, is_gap: false, created_at: "2026-10-20T10:00:00Z" });
};
const payload = () => nodeRow(LOOSE)?.payload as Record<string, unknown>;
const ids = () => positions().map((row) => row.id as string);
const section = () => screen.queryByTestId("maker-unknown");
const removeSession = async (n: number, answer: RegExp) => {
  fireEvent.keyDown(screen.getByRole("button", { name: `Session ${n} options` }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Remove session" }));
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: answer }));
};

describe("Producing step not recorded, in the composer", () => {
  beforeEach(harnessBefore);
  afterEach(harnessAfter);

  it("stands under its heading with no number, and moves into a step with the same id; Undo takes it back", async () => {
    await mountCa20(seedIn(KEY_A));
    const list = section() as HTMLElement;
    expect(within(list).getByRole("heading", { name: MAKER_UNKNOWN_COPY.heading })).toBeTruthy();
    expect(within(list).getAllByTestId("output-tile")).toHaveLength(1);
    expect(within(list).queryByRole("button", { name: /Leave/ })).toBeNull();
    fireEvent.change(within(list).getByRole("combobox"), { target: { value: IDS.p2 } });
    fireEvent.click(within(list).getByRole("button", { name: MAKER_UNKNOWN_COPY.sendWith("2") }));
    await waitFor(() => expect(payload().made_by).toBe(IDS.p2), { timeout: 15_000 });
    expect(payload()).not.toHaveProperty("unplaced");
    expect(nodeRow(LOOSE)?.source_ref).toEqual(SOURCE);
    await waitFor(() => expect(section()).toBeNull(), { timeout: 15_000 });
    const undo = screen.getByTestId("title-undo");
    await waitFor(() => expect(undo.getAttribute("title")).toMatch(/^Undo: Moved .+ into Step 2/), { timeout: 15_000 });
    fireEvent.click(undo);
    await waitFor(() => expect(payload().unplaced).toBe(true), { timeout: 15_000 });
    expect(payload()).not.toHaveProperty("made_by");
    await waitFor(() => expect(section()).not.toBeNull(), { timeout: 15_000 });
  });

  it("Remove all takes it with its session", async () => {
    await mountCa20(seedIn(KEY_B));
    await removeSession(2, /^Remove all$/);
    await waitFor(() => expect(ids()).not.toContain(LOOSE), { timeout: 15_000 });
    expect(ids()).toContain(IDS.p1);
  });

  it("keeping the steps keeps it, on the session they move to", async () => {
    await mountCa20(seedIn(KEY_B));
    await removeSession(2, /^(Keep|Move)/);
    await waitFor(() => expect(payload().session).toBe(KEY_A), { timeout: 15_000 });
    expect(payload().unplaced).toBe(true);
  });
});
