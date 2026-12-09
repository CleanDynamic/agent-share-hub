// SW-04a P1: a file the reader could not place stands at the end of its session under "Not sent with a step". "Send with
// Step 2" puts it inside Step 2, and Undo takes it back out; "Leave as its own step" takes it off the list and it stays a step.

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", async () => (await import("@/lib/build/__audit__/fakeSupabase")).clientModule);

import { DRAFT, harnessAfter, harnessBefore, mountCa20, nodeRow } from "./ca20Harness";
import { IDS, KEY_A, ca20Id, seedCa20 } from "./ca20Fixture";
import { UNPLACED_COPY } from "./UnplacedFiles";

vi.setConfig({ testTimeout: 40_000 });

const LOOSE = ca20Id(30);

function seedLoose(rows: Record<string, Record<string, unknown>[]>) {
  seedCa20(rows);
  // After Session 1's two prompts: everything at the top level from there on moves down one.
  for (const row of rows.build_nodes) if (row.build_id === DRAFT && row.parent_id === null && Number(row.position) >= 2) row.position = Number(row.position) + 1;
  rows.build_nodes.push({
    id: LOOSE,
    build_id: DRAFT,
    parent_id: null,
    position: 2,
    type: "document",
    title: null,
    note: null,
    payload: { title: "notes.md", size: 120, mime: "text/markdown", step: true, unplaced: true, session: KEY_A },
    source_ref: { content_hash: "a".repeat(64) },
    event_id: null,
    is_gap: false,
    created_at: "2026-10-20T10:00:00Z",
  });
}

const section = () => screen.queryByTestId("unplaced-files");
const undoButton = () => screen.getByTestId("title-undo");
const waitUndo = (sentence: string) => waitFor(() => expect(undoButton().getAttribute("title")?.replace(/ \([^)]*\)$/, "")).toBe(`Undo: ${sentence}`), { timeout: 15_000 });

describe("Not sent with a step, in the composer", () => {
  beforeEach(harnessBefore);
  afterEach(harnessAfter);

  it("stands at the end of the session with the file, a select of its steps and the two actions", async () => {
    await mountCa20(seedLoose);
    const list = section() as HTMLElement;
    expect(list).not.toBeNull();
    expect(within(list).getByRole("heading", { name: UNPLACED_COPY.heading })).toBeTruthy();
    const select = within(list).getByRole("combobox", { name: UNPLACED_COPY.stepPicker("notes.md") }) as HTMLSelectElement;
    expect([...select.options].map((option) => option.textContent?.split(" · ")[0])).toEqual(["Step 1", "Step 2"]);
    // The step just before the file in the session is offered first.
    expect(within(list).getByRole("button", { name: UNPLACED_COPY.sendWith("2") })).toBeTruthy();
    expect(within(list).getByRole("button", { name: UNPLACED_COPY.leave })).toBeTruthy();
    // It is drawn once: under the heading, not among the session's steps as well.
    expect(screen.getAllByText("notes.md").filter((element) => !list.contains(element))).toHaveLength(0);
  });

  it("Send with Step 2 puts it inside Step 2, and Undo takes it back out", async () => {
    await mountCa20(seedLoose);
    fireEvent.click(within(section() as HTMLElement).getByRole("button", { name: UNPLACED_COPY.sendWith("2") }));
    await waitFor(() => expect(nodeRow(LOOSE)?.parent_id).toBe(IDS.p2), { timeout: 15_000 });
    await waitFor(() => expect((nodeRow(LOOSE)?.payload as Record<string, unknown>).unplaced).toBeUndefined(), { timeout: 15_000 });
    await waitFor(() => expect(section()).toBeNull(), { timeout: 15_000 });
    await waitUndo("Sent Step 3 with Step 2");
    fireEvent.click(undoButton());
    await waitFor(() => expect(nodeRow(LOOSE)?.parent_id).toBeNull(), { timeout: 15_000 });
    expect((nodeRow(LOOSE)?.payload as Record<string, unknown>).unplaced).toBe(true);
    await waitFor(() => expect(section()).not.toBeNull(), { timeout: 15_000 });
  });

  it("Leave as its own step takes it off the list, and it stays a step", async () => {
    await mountCa20(seedLoose);
    fireEvent.click(within(section() as HTMLElement).getByRole("button", { name: UNPLACED_COPY.leave }));
    await waitFor(() => expect(section()).toBeNull(), { timeout: 15_000 });
    const row = nodeRow(LOOSE) as Record<string, unknown>;
    expect(row.parent_id).toBeNull();
    expect(row.payload).toMatchObject({ step: true, title: "notes.md" });
    expect((row.payload as Record<string, unknown>).unplaced).toBeUndefined();
    expect(screen.getAllByText("notes.md").length).toBeGreaterThan(0);
  });
});
