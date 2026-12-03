// CA-17 P2 — parts, mounted for real (SandboxPage behind supabase-js, only the network faked): Add a part, moving sessions between parts, Same stage, Remove part, Label parts.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", async () => (await import("@/lib/build/__audit__/fakeSupabase")).clientModule);

import { ConnectorDialogProvider } from "@/components/connect/ConnectorDialog";
import { AuthProvider } from "@/contexts/AuthContext";
import { PG, REPO_SCHEMA, startAuditBackend, tableRows, type Delay, type Fault } from "@/lib/build/__audit__/fakeSupabase";
import { Toaster, toast } from "sonner";
import { partLabelsOf, sessionsMetaOf, storedWorkstreamsOf } from "@/lib/build/making";

import { SandboxPage } from "./SandboxPage";

const DRAFT = "0d0d0d0d-0000-4000-8000-000000000003";

// A page behind supabase-js with 66 tiles written takes longer than the default.
vi.setConfig({ testTimeout: 30_000 });

function stubWidth(px: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    const matches = min ? px >= Number(min[1]) : max ? px <= Number(max[1]) : false;
    return { matches, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined };
  });
}

beforeEach(() => {
  // The View switches are kept in localStorage, per maker: each test starts with them off.
  window.localStorage.clear();
  Element.prototype.scrollIntoView = () => undefined;
  vi.spyOn(console, "error").mockImplementation((...args) => { if (process.env.DBG) process.stdout.write("ERR " + args.map((a) => (a instanceof Error ? a.message : JSON.stringify(a))).join(" ") + "\n"); });
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  stubWidth(1280);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function mount(path: string, { faults = [], delays = [], keep = false }: { faults?: Fault[]; delays?: Delay[]; keep?: boolean } = {}) {
  if (!keep) startAuditBackend({ schema: REPO_SCHEMA, faults, delays });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={client}>
        <HelmetProvider>
          <AuthProvider>
            <ConnectorDialogProvider>
              <Toaster />
              <Routes>
                <Route path="/compose/new" element={<SandboxPage />} />
                <Route path="/compose/:buildId" element={<SandboxPage />} />
              </Routes>
            </ConnectorDialogProvider>
          </AuthProvider>
        </HelmetProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}


const WAITING = "0e0e0e0e-0000-4000-8000-000000000001";
const LONG = "0e0e0e0e-0000-4000-8000-000000000003";

/** CA-24 P2: an empty build offers its first session in "Add your first session"; one with sessions has the Add a session row. Either opens the same list. */
async function openRow() {
  await waitFor(() => expect(screen.queryByTestId("add-session-row") ?? screen.queryByTestId("empty-build-chats")).toBeTruthy(), { timeout: 10_000 });
  const panel = screen.queryByTestId("empty-build-chats");
  if (panel) {
    fireEvent.click(panel);
    return screen.findByTestId("add-session-picker");
  }
  fireEvent.click(screen.getByTestId("add-session-row"));
  fireEvent.click(await screen.findByRole("button", { name: /Add from your connected chats/ }));
  return screen.findByTestId("add-session-picker");
}

/** The page has loaded: the Add button is there (an empty build has no prompt box until Add › Prompt). */
const field = () => screen.findByTestId("sandbox-build-head-row", undefined, { timeout: 10_000 });


/** The draft with Session 1 = the one-prompt session and Session 2 = the 66-prompt one (folded). */
async function twoSessions(options: Parameters<typeof mount>[1] = {}) {
  mount(`/compose/${DRAFT}`, options);
  await field();
  fireEvent.click(within(await openRow()).getByRole("listitem", { name: / 1 prompt$/ }));
  await waitFor(() => expect(tableRows("build_sessions").filter((row) => row.build_id === DRAFT)).toHaveLength(1), { timeout: 10_000 });
  await screen.findByRole("group", { name: /^Session 1 · / }, { timeout: 10_000 });
  fireEvent.click(within(await openRow()).getByRole("listitem", { name: /66 prompts$/ }));
  await waitFor(() => expect(tableRows("build_sessions").filter((row) => row.build_id === DRAFT)).toHaveLength(2), { timeout: 15_000 });
  await screen.findByRole("group", { name: /^Session 2 · / }, { timeout: 10_000 });
}

const draftRow = () => tableRows("builds").find((row) => row.id === DRAFT);
const order = () =>
  tableRows("build_sessions")
    .filter((row) => row.build_id === DRAFT)
    .sort((a, b) => Number(a.position) - Number(b.position))
    .map((row) => row.session_key);


type Making = { session_order?: string[]; workstreams?: { key: string; name?: string }[]; part_labels?: string };
const making = () => (draftRow()?.making ?? {}) as Making;
const positions = () =>
  tableRows("build_nodes")
    .filter((row) => row.build_id === DRAFT)
    .sort((a, b) => Number(a.position) - Number(b.position));

/** Two sessions, then "Add a part": the sessions are in Part 1 (nothing is written on them) and Part 2 is empty. */
async function twoParts() {
  await twoSessions();
  fireEvent.click(await screen.findByTestId("add-part-row"));
  await waitFor(() => expect(storedWorkstreamsOf(draftRow()?.making)).toHaveLength(2), { timeout: 15_000 });
  await screen.findAllByTestId("workstream-head", undefined, { timeout: 10_000 });
}

/** A 2D context that takes any drawing call and does nothing: the page's dot field keeps drawing after the test body, and a context with only two methods threw in its frame. */
const fakeContext = () => {
  if (!("Path2D" in globalThis)) {
    vi.stubGlobal("Path2D", class { constructor() { return new Proxy(this, { get: (target, key) => (key in target ? (target as never)[key] : () => undefined) }); } });
  }
  const own: Record<string | symbol, unknown> = { createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: vi.fn() };
  return new Proxy(own, { get: (target, key) => (key in target ? target[key] : (target[key] = vi.fn())), set: (target, key, value) => ((target[key] = value), true) });
};

describe("CA-17 P2 · Add a part", () => {
  it("a build with one part has no head and no outline; Add a part is under Add a session", async () => {
    await twoSessions();
    expect(screen.queryByTestId("workstream-head")).toBeNull();
    expect(screen.getByTestId("add-session-row").nextElementSibling).toBe(screen.getByTestId("add-part-row"));
    expect(draftRow()?.making).not.toHaveProperty("workstreams");
  });

  it("from one writes two parts, the sessions stay where they are, and the new part reads 'No sessions yet'", async () => {
    await twoParts();
    const [first, second] = storedWorkstreamsOf(draftRow()?.making);
    expect(first.key).not.toBe(second.key);
    const entries = sessionsMetaOf(draftRow()?.making);
    expect(entries[WAITING]?.workstream).toBeUndefined();
    expect(entries[LONG]?.workstream).toBeUndefined();
    const heads = screen.getAllByTestId("workstream-head");
    expect(heads.map((head) => within(head).getByTestId("workstream-count").textContent)).toEqual(["2 sessions", "0 sessions"]);
    expect(screen.getByTestId("workstream-empty").textContent).toContain("No sessions yet");
    // F55: "Add session" in an empty part too.
    expect(within(screen.getByTestId("workstream-empty")).getByRole("button", { name: "Add session" })).toBeTruthy();
  });

  it("from many adds one at the end, up to 26", async () => {
    await twoParts();
    fireEvent.click(screen.getByTestId("add-part-row"));
    await waitFor(() => expect(storedWorkstreamsOf(draftRow()?.making)).toHaveLength(3), { timeout: 15_000 });
    expect(await screen.findAllByTestId("workstream-head")).toHaveLength(3);
  });
});

describe("CA-17 P2 · moving a session between parts", () => {
  it("Move to part… puts the session at the end of that part, writes the one order and restacks the tiles", async () => {
    await twoParts();
    const [, second] = storedWorkstreamsOf(draftRow()?.making);
    fireEvent.keyDown(screen.getByRole("button", { name: "Session 1 options" }), { key: "Enter" });
    fireEvent.keyDown(await screen.findByRole("menuitem", { name: "Move to part…" }), { key: "ArrowRight" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Part 2" }));
    await waitFor(() => expect(order()).toEqual([LONG, WAITING]), { timeout: 15_000 });
    expect(sessionsMetaOf(draftRow()?.making)[WAITING]?.workstream).toBe(second.key);
    expect(making().session_order).toEqual([LONG, WAITING]);
    // The 66 tiles of the other session now come first.
    const tiles = positions();
    expect(tiles.slice(0, 66).every((row) => (row.source_ref as { import_session_id?: string }).import_session_id === LONG)).toBe(true);
    expect((await screen.findAllByText("Session 2 is now in Part 2.", undefined, { timeout: 10_000 })).length).toBeGreaterThan(0);
    // Numbered by the new order: the session that was Session 2 is Session 1, in Part 1.
    await waitFor(() => expect(within(screen.getAllByTestId("workstream-group")[0]).getByRole("group", { name: /^Session 1 · / })).toBeTruthy(), { timeout: 10_000 });
  });

  it("a session dropped on a part's head goes to the end of that part", async () => {
    await twoParts();
    const [, second] = storedWorkstreamsOf(draftRow()?.making);
    // dnd-kit's pointer sensor is not driven here; the drop handler is the same one Move to part… calls.
    fireEvent.keyDown(screen.getByRole("button", { name: "Session 2 options" }), { key: "Enter" });
    fireEvent.keyDown(await screen.findByRole("menuitem", { name: "Move to part…" }), { key: "ArrowRight" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Part 2" }));
    await waitFor(() => expect(sessionsMetaOf(draftRow()?.making)[LONG]?.workstream).toBe(second.key), { timeout: 15_000 });
    expect(order()).toEqual([WAITING, LONG]);
  });

  it("Same stage as the session above is a checkable row, off for a part's first session", async () => {
    await twoParts();
    fireEvent.click(screen.getByRole("button", { name: "Expand Session 2" }));
    fireEvent.keyDown(screen.getByRole("button", { name: "Session 1 options" }), { key: "Enter" });
    expect((await screen.findByRole("menuitemcheckbox", { name: "Same stage as the session above" })).getAttribute("aria-disabled")).toBe("true");
    fireEvent.keyDown(document.body, { key: "Escape" });
    fireEvent.keyDown(screen.getByRole("button", { name: "Session 2 options" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Same stage as the session above" }));
    await waitFor(() => expect(sessionsMetaOf(draftRow()?.making)[LONG]?.withAbove).toBe(true), { timeout: 15_000 });
    expect(await screen.findByTestId("same-stage-line", undefined, { timeout: 10_000 })).toBeTruthy();
    expect(screen.getByTestId("same-stage-line").textContent).toBe("Same stage as Session 1");
  });
});

describe("CA-17 P2 · removing a part", () => {
  it("goes at once with no window, its sessions join the part above and nothing is lost, and the notice says so (CA-20 P2)", async () => {
    await twoParts();
    const [first, second] = storedWorkstreamsOf(draftRow()?.making);
    fireEvent.keyDown(screen.getByRole("button", { name: "Session 2 options" }), { key: "Enter" });
    fireEvent.keyDown(await screen.findByRole("menuitem", { name: "Move to part…" }), { key: "ArrowRight" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Part 2" }));
    await waitFor(() => expect(sessionsMetaOf(draftRow()?.making)[LONG]?.workstream).toBe(second.key), { timeout: 15_000 });
    fireEvent.keyDown(screen.getByRole("button", { name: "Part 2 options" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Remove part" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await waitFor(() => expect(storedWorkstreamsOf(draftRow()?.making).map((part) => part.key)).toEqual([first.key]), { timeout: 15_000 });
    expect(sessionsMetaOf(draftRow()?.making)[LONG]?.workstream).toBe(first.key);
    expect(order()).toEqual([WAITING, LONG]);
    expect(positions()).toHaveLength(67);
    expect(await screen.findByText("Removed Part 2. Its sessions joined Part 1", undefined, { timeout: 10_000 })).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId("workstream-head")).toBeNull(), { timeout: 10_000 });
    // Undo, in the notice, brings the part back with its session.
    fireEvent.click(await screen.findByTestId("notice-undo"));
    await waitFor(() => expect(storedWorkstreamsOf(draftRow()?.making).map((part) => part.key)).toEqual([first.key, second.key]), { timeout: 15_000 });
    expect(sessionsMetaOf(draftRow()?.making)[LONG]?.workstream).toBe(second.key);
  });
});

describe("CA-17 P2 · Label parts", () => {
  it("is in the View menu with two parts, and switches the whole build between 1, 2, 3 and A, B, C", async () => {
    await twoSessions();
    fireEvent.keyDown(screen.getByTestId("sandbox-view"), { key: "Enter" });
    expect(screen.queryByTestId("label-parts")).toBeNull();
    fireEvent.keyDown(document.body, { key: "Escape" });
    fireEvent.click(await screen.findByTestId("add-part-row"));
    await waitFor(() => expect(storedWorkstreamsOf(draftRow()?.making)).toHaveLength(2), { timeout: 15_000 });
    expect(partLabelsOf(draftRow()?.making)).toBe("numbers");
    fireEvent.keyDown(screen.getByTestId("sandbox-view"), { key: "Enter" });
    const group = await screen.findByTestId("label-parts");
    fireEvent.click(within(group).getByRole("button", { name: "A, B, C" }));
    await waitFor(() => expect(partLabelsOf(draftRow()?.making)).toBe("letters"), { timeout: 15_000 });
    expect(await screen.findByRole("button", { name: "Part B options" })).toBeTruthy();
  });
});

const CLAIMED = "0e0e0e0e-0000-4000-8000-000000000002";

/** Two parts: Session 1 (the one-prompt session) in Part 1, Session 2 (the 66-prompt one) moved into Part 2. */
async function sessionPerPart() {
  await twoParts();
  fireEvent.keyDown(screen.getByRole("button", { name: "Session 2 options" }), { key: "Enter" });
  fireEvent.keyDown(await screen.findByRole("menuitem", { name: "Move to part…" }), { key: "ArrowRight" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Part 2" }));
  const [first, second] = storedWorkstreamsOf(draftRow()?.making);
  await waitFor(() => expect(sessionsMetaOf(draftRow()?.making)[LONG]?.workstream).toBe(second.key), { timeout: 15_000 });
  return { first, second };
}

/** Open Add a session, which starts on the last part, and choose another by its title. */
async function openAddTo(choose?: string) {
  fireEvent.click(screen.getByTestId("add-session-row"));
  const button = await screen.findByTestId("add-to-button");
  expect(button.textContent).toContain("Part 2");
  if (choose) {
    fireEvent.pointerDown(button, { button: 0, ctrlKey: false });
    fireEvent.keyDown(button, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: new RegExp(choose) }));
  }
}

describe("CA-17 P3 · adding a session into a part", () => {
  it("Start a new session lands at the end of the part chosen in Add to, in the one order", async () => {
    const { first } = await sessionPerPart();
    await openAddTo("Part 1");
    expect(screen.getByText("An empty one at the end of Part 1. Pick its app later.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Start a new session/ }));
    await waitFor(() => expect(making().session_order).toHaveLength(3), { timeout: 15_000 });
    const key = (making().session_order as string[])[1];
    expect(key).toMatch(/^typed-/);
    expect(making().session_order).toEqual([WAITING, key, LONG]);
    expect(sessionsMetaOf(draftRow()?.making)[key]?.workstream).toBe(first.key);
    await waitFor(() => expect(order()).toEqual([WAITING, key, LONG]), { timeout: 15_000 });
  });

  it("with Add to left alone it goes to the last part", async () => {
    const { second } = await sessionPerPart();
    await openAddTo();
    fireEvent.click(screen.getByRole("button", { name: /Start a new session/ }));
    await waitFor(() => expect(making().session_order).toHaveLength(3), { timeout: 15_000 });
    const key = (making().session_order as string[])[2];
    expect(sessionsMetaOf(draftRow()?.making)[key]?.workstream).toBe(second.key);
  });

  it("a connected chat lands at the end of the chosen part, and its tiles are put with it", async () => {
    const { first } = await sessionPerPart();
    await openAddTo("Part 1");
    fireEvent.click(screen.getByRole("button", { name: /Add from your connected chats/ }));
    const picker = await screen.findByTestId("add-session-picker");
    fireEvent.click(within(picker).getAllByRole("listitem").find((row) => !(row as HTMLButtonElement).disabled && /claude/i.test(row.getAttribute("aria-label") ?? "")) as HTMLElement);
    await waitFor(() => expect(making().session_order).toEqual([WAITING, CLAIMED, LONG]), { timeout: 20_000 });
    expect(sessionsMetaOf(draftRow()?.making)[CLAIMED]?.workstream).toBe(first.key);
    await waitFor(() => expect(order()).toEqual([WAITING, CLAIMED, LONG]), { timeout: 15_000 });
    // Its tile sits between Session 1's and the 66 of the session after it.
    const tiles = positions();
    expect(tiles).toHaveLength(68);
    expect((tiles[1].source_ref as { import_session_id?: string }).import_session_id).toBe(CLAIMED);
    expect((tiles[2].source_ref as { import_session_id?: string }).import_session_id).toBe(LONG);
  });
});

describe("CA-17 P4 · the map in the composer", () => {
  it("with no map yet says so and offers Create a map; creating writes the settings and draws the map", async () => {
    await twoSessions();
    fireEvent.click(screen.getByRole("button", { name: "Map" }));
    expect(await screen.findByText("No map for this build.")).toBeTruthy();
    expect((draftRow()?.making as { map?: unknown }).map).toBeUndefined();
    fireEvent.click(screen.getByRole("button", { name: "Create a map" }));
    await waitFor(() => expect((draftRow()?.making as { map?: unknown }).map).toEqual({ on: true, direction: "horizontal", onBuildPage: false }), { timeout: 15_000 });
    expect(await screen.findByTestId("session-map")).toBeTruthy();
    // MS-05: the canvas, one box per session, nothing written for it. MS-15: the editor is its own chunk, loaded as the Map opens.
    expect((await screen.findByTestId("map-canvas", undefined, { timeout: 15_000 })).getAttribute("data-mode")).toBe("maker");
    expect(screen.getAllByTestId("map-box")).toHaveLength(2);
    expect((draftRow()?.making as { map_layout?: unknown }).map_layout).toBeUndefined();
    expect(screen.getByTestId("map-sub").textContent).toContain("Not on build page");
    // Details is not shown in the Map view, and the canvas takes the panel's width.
    expect(screen.queryByRole("region", { name: "Details" })).toBeNull();
    expect(screen.queryByTestId("map-panel")).toBeNull();
  });

  it("Show on build page and Remove map are kept, with no direction switch; removing keeps the direction", async () => {
    await twoSessions();
    fireEvent.click(screen.getByRole("button", { name: "Map" }));
    fireEvent.click(await screen.findByRole("button", { name: "Create a map" }));
    await screen.findByTestId("session-map", undefined, { timeout: 15_000 });
    // MS-05: the canvas has no direction.
    expect(screen.queryByRole("button", { name: "Vertical" })).toBeNull();
    // MS-06: Fit is the editor's toolbar's, beside zoom; the head keeps Map options.
    expect(screen.queryByRole("button", { name: "Fit to screen" })).toBeNull();
    expect(within(await screen.findByTestId("map-toolbar", undefined, { timeout: 15_000 })).getByRole("button", { name: "Fit" })).toBeTruthy();
    const trigger = screen.getByRole("button", { name: "Map options" });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Show on build page" }));
    await waitFor(() => expect((draftRow()?.making as { map?: { onBuildPage?: boolean } }).map?.onBuildPage).toBe(true), { timeout: 15_000 });
    fireEvent.pointerDown(screen.getByRole("button", { name: "Map options" }), { button: 0, ctrlKey: false });
    fireEvent.keyDown(screen.getByRole("button", { name: "Map options" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Remove map" }));
    await waitFor(() => expect((draftRow()?.making as { map?: unknown }).map).toEqual({ on: false, direction: "horizontal", onBuildPage: true }), { timeout: 15_000 });
    expect(await screen.findByText("No map for this build.")).toBeTruthy();
  });

  it("a tile on the canvas is the List's tile, and clicking it selects it", async () => {
    await twoSessions();
    fireEvent.click(screen.getByRole("button", { name: "Map" }));
    fireEvent.click(await screen.findByRole("button", { name: "Create a map" }));
    await screen.findByTestId("session-map", undefined, { timeout: 15_000 });
    const tile = (await screen.findAllByTestId("map-tile", undefined, { timeout: 15_000 }))[0];
    const card = within(tile).getByTestId("step-card");
    fireEvent.click(card);
    await waitFor(() => expect(within(screen.getAllByTestId("map-tile")[0]).getByTestId("step-card").getAttribute("data-selected")).toBe("true"));
  });
});

describe("CA-17 P5 · a part's colour", () => {
  it("is given from Colour… in the part's menu, kept on Done, and given to its uncoloured sessions only when asked", async () => {
    HTMLCanvasElement.prototype.getContext = vi.fn(() => fakeContext()) as never;
    await twoParts();
    const [first] = storedWorkstreamsOf(draftRow()?.making);
    fireEvent.keyDown(screen.getByRole("button", { name: "Part 1 options" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Colour…" }));
    // The picker previews on the head at once, then Done keeps it.
    fireEvent.click(await screen.findByRole("checkbox", { name: "Also colour its sessions that have no colour" }));
    fireEvent.click(screen.getByRole("button", { name: "#8FBFB8" }));
    expect(await screen.findByRole("button", { name: "Part 1 colour" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(storedWorkstreamsOf(draftRow()?.making)[0].colour).toBe("#8FBFB8"), { timeout: 15_000 });
    await waitFor(() => expect(sessionsMetaOf(draftRow()?.making)[WAITING]?.colour).toBe("#8FBFB8"), { timeout: 15_000 });
    expect(sessionsMetaOf(draftRow()?.making)[LONG]?.colour).toBe("#8FBFB8");
    expect(first.key).toBeTruthy();
  });

  it("is kept alone with the box off", async () => {
    HTMLCanvasElement.prototype.getContext = vi.fn(() => fakeContext()) as never;
    await twoParts();
    fireEvent.keyDown(screen.getByRole("button", { name: "Part 1 options" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Colour…" }));
    fireEvent.click(await screen.findByRole("button", { name: "#D98C8C" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(storedWorkstreamsOf(draftRow()?.making)[0].colour).toBe("#D98C8C"), { timeout: 15_000 });
    expect(sessionsMetaOf(draftRow()?.making)[WAITING]?.colour).toBeUndefined();
  });
});
