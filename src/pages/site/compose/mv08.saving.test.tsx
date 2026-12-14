// MV-08: the Map editor's changes saved to the draft (SandboxPage behind supabase-js, only the network faked). Each action
// changes `making` as expected and nothing else; Undo restores the previous `making` exactly; reloading the composer shows the
// saved Map; the build page's view of the saved draft draws the same Map.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", async () => (await import("@/lib/build/__audit__/fakeSupabase")).clientModule);

import { ConnectorDialogProvider } from "@/components/connect/ConnectorDialog";
import { AuthProvider } from "@/contexts/AuthContext";
import { REPO_SCHEMA, startAuditBackend, tableRows } from "@/lib/build/__audit__/fakeSupabase";
import { mapBoxesOf, mapMomentsOf } from "@/lib/build/mapMoments";
import { nestNodes } from "@/lib/build/nodes";
import { Toaster } from "sonner";

import { MomentMap } from "@/pages/site/build/MomentMap";
import { stepsViewOf } from "@/pages/site/build/stepsViewOf";
import { SandboxPage } from "./SandboxPage";

const DRAFT = "0d0d0d0d-0000-4000-8000-000000000003";
const WAITING = "0e0e0e0e-0000-4000-8000-000000000001";
const LONG = "0e0e0e0e-0000-4000-8000-000000000003";

vi.setConfig({ testTimeout: 60_000 });

beforeEach(() => {
  window.localStorage.clear();
  Element.prototype.scrollIntoView = () => undefined;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    const matches = min ? 1280 >= Number(min[1]) : max ? 1280 <= Number(max[1]) : false;
    return { matches, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined };
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function mount({ keep = false }: { keep?: boolean } = {}) {
  if (!keep) startAuditBackend({ schema: REPO_SCHEMA });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  return render(
    <MemoryRouter initialEntries={[`/compose/${DRAFT}`]}>
      <QueryClientProvider client={client}>
        <HelmetProvider>
          <AuthProvider>
            <ConnectorDialogProvider>
              <Toaster />
              <Routes>
                <Route path="/compose/:buildId" element={<SandboxPage />} />
              </Routes>
            </ConnectorDialogProvider>
          </AuthProvider>
        </HelmetProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

const draftRow = () => tableRows("builds").find((row) => row.id === DRAFT);
const making = () => JSON.parse(JSON.stringify(draftRow()?.making ?? {})) as Record<string, unknown>;
const without = (value: Record<string, unknown>, key: string) => Object.fromEntries(Object.entries(value).filter(([k]) => k !== key));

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

/** The draft with two sessions (one prompt, then 66), and its Map made and opened. `beside`: Session 2 ran alongside Session 1
    (`withAbove`, written as the composer's Ran alongside writes it), so their steps share rows and a step can move. */
async function mapOfTwoSessions({ beside = false }: { beside?: boolean } = {}) {
  mount();
  await screen.findByTestId("sandbox-build-head-row", undefined, { timeout: 10_000 });
  fireEvent.click(within(await openRow()).getByRole("listitem", { name: / 1 prompt$/ }));
  await screen.findByRole("group", { name: /^Session 1 · / }, { timeout: 10_000 });
  fireEvent.click(within(await openRow()).getByRole("listitem", { name: /66 prompts$/ }));
  await screen.findByRole("group", { name: /^Session 2 · / }, { timeout: 15_000 });
  fireEvent.click(screen.getByRole("button", { name: "Map" }));
  fireEvent.click(await screen.findByRole("button", { name: "Create a map" }));
  await waitFor(() => expect(making().map).toBeTruthy(), { timeout: 15_000 });
  if (beside) {
    const row = draftRow() as { making: Record<string, unknown> };
    const meta = (row.making.sessions_meta ?? {}) as Record<string, Record<string, unknown>>;
    row.making = { ...row.making, sessions_meta: { ...meta, [LONG]: { ...(meta[LONG] ?? { tool: null, date: "" }), withAbove: true } } };
    cleanup();
    mount({ keep: true });
    await screen.findByTestId("sandbox-build-head-row", undefined, { timeout: 10_000 });
    fireEvent.click(screen.getByRole("button", { name: "Map" }));
  }
  return screen.findByRole("region", { name: "Map of the build" }, { timeout: 15_000 });
}

const undo = async (sentence: string) => {
  const button = await screen.findByRole("button", { name: `Undo: ${sentence}` }, { timeout: 15_000 }).catch((cause) => {
    if (process.env.DBG) process.stdout.write(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent).filter((n) => /undo/i.test(n ?? "")).join(" | ") + "\n");
    throw cause;
  });
  fireEvent.click(button);
};

describe("MV-08 the Map's edits are saved to the draft", () => {
  it("a fill writes map_boxes and nothing else; Undo puts making back exactly", async () => {
    const map = await mapOfTwoSessions();
    const before = making();
    fireEvent.click(map.querySelector(`[data-box-head="${WAITING}"]`) as HTMLElement);
    const more = within(screen.getByTestId("moment-floating-bar")).getByTestId("moment-more");
    fireEvent.pointerDown(more, { button: 0, ctrlKey: false });
    fireEvent.keyDown(more, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Green fill" }));
    await waitFor(() => expect(mapBoxesOf(making())[WAITING]?.fill).toBe("green"), { timeout: 15_000 });
    expect(without(making(), "map_boxes")).toEqual(without(before, "map_boxes"));
    await undo("Changed Session 1's fill");
    await waitFor(() => expect(making()).toEqual(before), { timeout: 15_000 });
  });

  it("a move writes map_moments, a background map_canvas; Undo takes each back in turn", async () => {
    const map = await mapOfTwoSessions({ beside: true });
    const before = making();
    // Session 1's one step shares the first row with Session 2's first: Later puts it on a row of its own.
    const second = map.querySelectorAll<HTMLElement>("[data-tile-wrap]")[0];
    const id = second.dataset.tileWrap as string;
    const was = Number(second.dataset.moment);
    fireEvent.click(second.querySelector(`[data-node-id="${id}"]`) as HTMLElement);
    fireEvent.click(screen.getByTestId("moment-later"));
    await waitFor(() => expect(Object.keys(mapMomentsOf(making())).length).toBeGreaterThan(0), { timeout: 15_000 });
    expect(without(making(), "map_moments")).toEqual(without(before, "map_moments"));
    const moved = making();

    fireEvent.click(screen.getByTestId("moment-background"));
    fireEvent.click(within(await screen.findByTestId("moment-background-menu")).getByRole("radio", { name: "Slate" }));
    await waitFor(() => expect(making().map_canvas).toBe("slate"), { timeout: 15_000 });
    expect(without(making(), "map_canvas")).toEqual(without(moved, "map_canvas"));

    await undo("Changed the Map's background");
    await waitFor(() => expect(making()).toEqual(moved), { timeout: 15_000 });
    await undo(`Moved Step ${was} later`);
    await waitFor(() => expect(making()).toEqual(before), { timeout: 15_000 });
  });

  it("reloading the composer shows the saved Map, and the build page's view draws the same rows", async () => {
    const map = await mapOfTwoSessions({ beside: true });
    const second = map.querySelectorAll<HTMLElement>("[data-tile-wrap]")[0];
    const id = second.dataset.tileWrap as string;
    fireEvent.click(second.querySelector(`[data-node-id="${id}"]`) as HTMLElement);
    fireEvent.click(screen.getByTestId("moment-later"));
    await waitFor(() => expect(Object.keys(mapMomentsOf(making())).length).toBeGreaterThan(0), { timeout: 15_000 });
    const rows = (root: ParentNode) => Object.fromEntries([...root.querySelectorAll<HTMLElement>("[data-tile-wrap]")].map((el) => [el.dataset.tileWrap, el.dataset.moment]));
    await waitFor(() => expect(rows(screen.getByRole("region", { name: "Map of the build" }))[id]).toBe(String(Number(second.dataset.moment))), { timeout: 15_000 });
    const drawn = rows(screen.getByRole("region", { name: "Map of the build" }));

    cleanup();
    mount({ keep: true });
    await screen.findByTestId("sandbox-build-head-row", undefined, { timeout: 10_000 });
    fireEvent.click(screen.getByRole("button", { name: "Map" }));
    const again = await screen.findByRole("region", { name: "Map of the build" }, { timeout: 15_000 });
    await waitFor(() => expect(rows(again)).toEqual(drawn), { timeout: 15_000 });

    // The build page draws its Map from the same stored draft (`readerViewOf`, which `stepsViewOf` is).
    const nodes = tableRows("build_nodes").filter((row) => row.build_id === DRAFT);
    const view = stepsViewOf(nestNodes(nodes as never), draftRow()?.making);
    cleanup();
    const page = render(<MomentMap view={view as NonNullable<typeof view>} phone={false} onRead={() => undefined} />);
    expect(rows(page.container)).toEqual(drawn);
  });
});
