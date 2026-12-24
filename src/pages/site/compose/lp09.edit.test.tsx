// LP-09 Part 1: a file a loop's turns used, edited in the composer itself: new text is a version of its own, and Undo takes it back.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", async () => (await import("@/lib/build/__audit__/fakeSupabase")).clientModule);

import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import { CLI_LINKS } from "../../../../e2e/fixtures/map-visualiser/loops";

import { DRAFT, draftRow, harnessAfter, harnessBefore, mountCa20, nodeRow, positions } from "./ca20Harness";

vi.setConfig({ testTimeout: 60_000 });

type Raw = Record<string, unknown>;
const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const loopOf = (making: unknown) => ((making as Raw).links as Raw[]).find((link) => link.id === CLI_LINKS.reviews) as Raw & { definition: { node: string; version: string } };
const settings = loopOf(build.making).definition.node;
const seed = (rows: Record<string, Raw[]>) => {
  Object.assign(rows.builds.find((row) => row.id === DRAFT) as Raw, { title: build.title, making: JSON.parse(JSON.stringify(build.making)) });
  rows.build_nodes.push(...nodes.map((node) => ({ ...(JSON.parse(JSON.stringify(node)) as Raw), build_id: DRAFT })));
};
const NEXT = '{ "hooks": { "SubagentStop": [{ "hooks": [{ "type": "agent", "agent": "reviewer" }] }] } }';
const payload = (id: string) => nodeRow(id)?.payload as Raw;
const edit = async (id: string, source: string) => {
  const tile = document.querySelector<HTMLElement>(`[data-skel-id="${id}"]`) as HTMLElement;
  fireEvent.keyDown(within(tile).getAllByRole("button", { name: /options$/ })[0], { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: /^Edit/ }));
  const button = await screen.findByRole("button", { name: /^(Done|Save)$/ }, { timeout: 15_000 });
  // A later version a step made opens on its changes; the lines themselves are beside them.
  const resulting = screen.queryByRole("radio", { name: "Resulting code" });
  if (resulting) fireEvent.click(resulting);
  fireEvent.change(screen.getByTestId("edit-code"), { target: { value: source } });
  fireEvent.click(button);
};

const undone = async () => {
  await waitFor(() => expect(screen.getByTestId("title-undo").getAttribute("aria-disabled")).not.toBe("true"), { timeout: 15_000 });
  fireEvent.click(screen.getByTestId("title-undo"));
};

describe("LP-09: editing a file a loop used", () => {
  beforeEach(harnessBefore);
  afterEach(harnessAfter);

  it("keeps the version the turns used and adds one after it, which the next edit writes over", async () => {
    await mountCa20(seed);
    const before = JSON.stringify([payload(settings), loopOf(draftRow()?.making)]);
    const ids = positions().map((row) => row.id);
    // It was changed in Turn 3, which the list folds away.
    fireEvent.click(within(screen.getByTestId("folded-turns")).getByRole("button"));
    await waitFor(() => expect(document.querySelector(`[data-skel-id="${settings}"]`)).not.toBeNull(), { timeout: 15_000 });
    await edit(settings, NEXT);
    await waitFor(() => expect(positions()).toHaveLength(ids.length + 1), { timeout: 15_000 });
    const added = positions().find((row) => !ids.includes(row.id)) as Raw & { id: string };
    expect(added).toMatchObject({ type: "code", parent_id: null, title: ".claude/settings.json", payload: { source: NEXT, based_on: settings, unplaced: true, defines: [CLI_LINKS.reviews], filename: ".claude/settings.json" } });
    expect(added.payload).not.toHaveProperty("made_by");
    expect(JSON.stringify([payload(settings), loopOf(draftRow()?.making)])).toBe(before);
    // No turn has used the new one, so it is still being written.
    await waitFor(() => expect(document.querySelector(`[data-skel-id="${added.id}"]`)).not.toBeNull(), { timeout: 15_000 });
    await edit(added.id, `${NEXT}\n`);
    await waitFor(() => expect(payload(added.id).source).toBe(`${NEXT}\n`), { timeout: 15_000 });
    expect(positions()).toHaveLength(ids.length + 1);
    // Undo, twice: the lines first, then the version itself.
    await undone();
    await waitFor(() => expect(payload(added.id).source).toBe(NEXT), { timeout: 15_000 });
    await undone();
    await waitFor(() => expect(positions().map((row) => row.id)).toEqual(ids), { timeout: 15_000 });
    expect(JSON.stringify([payload(settings), loopOf(draftRow()?.making)])).toBe(before);
  });
});
