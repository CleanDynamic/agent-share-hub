// CN-02 H29 and H24: Watch, with its four levels, and Edits on the build's menu; each only where the page gives its action.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "me" }, isLoggedIn: true }) }));
vi.mock("@/lib/build/drafts", () => ({ listDraftsWithSessions: async () => [{ id: "d1", title: "Bakery", updatedAt: "", sessionCount: 1 }] }));
vi.mock("@/lib/build/builds", () => ({ createBuild: vi.fn() }));
vi.mock("@/lib/openbuilds/addToDraft", () => ({ addStepToDraft: vi.fn(), stepSnapshotFor: vi.fn() }));
vi.mock("@/lib/openbuilds/addPieceToDraft", () => ({ addSessionsToDraft: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));
const watchStore = vi.hoisted(() => ({ readWatches: vi.fn(async () => [{ address: "/b2/bakery", level: "suggestions" }]), setWatch: vi.fn(async () => undefined) }));
vi.mock("@/lib/watch/watchStore", () => watchStore);
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));

import type { WorkSize } from "@/lib/openbuilds/types";

import { PieceMenu } from "./PieceMenu";
import { PieceActionsProvider, pieceAddress, type PieceActions } from "./pieceActions";
import { PIECE_MENU_COPY, pieceMenuItems } from "./pieceMenuModel";
import { buildLevelOf } from "@/lib/watch/useBuildWatch";
import { EDIT_LOG_ENABLED } from "@/lib/build/editLog";

const noop = vi.fn();
const everything = (over: Partial<PieceActions> = {}): PieceActions => ({
  build: { id: "b1", slug: "bakery", title: "Bakery" },
  copy: noop,
  comment: noop,
  suggest: noop,
  edit: noop,
  rebuild: noop,
  save: { isSaved: () => false, toggle: noop },
  draft: () => ({ kind: "copy", snapshot: {} }),
  ...over,
});

const PIECES: Record<WorkSize, { id?: string; key?: string; name: string; keys?: string[] }> = {
  build: { name: "Bakery" },
  part: { key: "a", name: "Part A", keys: ["s1"] },
  session: { key: "s1", name: "Session 1" },
  step: { id: "n1", name: "Step 4" },
};

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("min-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  noop.mockReset();
});
afterEach(cleanup);

function open(size: WorkSize, { actions = everything(), builder = false, post }: { actions?: PieceActions; builder?: boolean; post?: { onReply: () => void; onShowReplies: () => void } } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PieceActionsProvider value={actions}>
          <PieceMenu size={size} piece={PIECES[size]} viewerIsBuilder={builder} post={post} />
        </PieceActionsProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.keyDown(screen.getByRole("button", { name: `${PIECES[size].name} options` }), { key: "Enter" });
  /* The hint is the item's description, not its label. */
  return screen.getAllByRole("menuitem").map((item) => item.textContent?.replace(PIECE_MENU_COPY.rebuildHint, ""));
}

describe("Watch on the build's menu (H29)", () => {
  it("is on a build and (CN-03) a step, after Save, and only where the page offers it", () => {
    expect(pieceMenuItems("build", false)).toEqual(["copy", "copyLink", "comment", "addToDraft", "save", "watch", "edits", "rebuild"]);
    expect(pieceMenuItems("session", false)).not.toContain("watch");
    expect(open("build")).not.toContain("Watch");
    cleanup();
    expect(open("build", { actions: everything({ watch: true }) })).toEqual(["Copy", "Copy link", "Comment", "Add to a draft", "Save", "Watch", "Rebuild from here"]);
    cleanup();
    expect(open("step", { actions: everything({ watch: true }) })).toEqual(["Copy", "Copy link", "Comment on this step", "Suggest an edit", "Add to a draft", "Save", "Watch", "Rebuild from here"]);
  });

  it("opens the four levels by keyboard, the reader's checked, and a choice writes the build's watch", async () => {
    open("build", { actions: everything({ watch: true }) });
    const trigger = screen.getByRole("menuitem", { name: "Watch" });
    fireEvent.keyDown(trigger, { key: "ArrowRight" });
    const levels = await screen.findAllByRole("menuitemradio");
    expect(levels.map((item) => item.textContent)).toEqual(["Everything", "Suggestions only", "Only when mentioned", "Mute"]);
    await waitFor(() => expect(screen.getByRole("menuitemradio", { name: "Suggestions only" }).getAttribute("aria-checked")).toBe("true"));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Mute" }));
    await waitFor(() => expect(watchStore.setWatch).toHaveBeenCalledWith("/b2/bakery", "muted"));
  });

  it("reads the level at the build's own address, not a piece's", () => {
    expect(buildLevelOf("bakery", [{ address: "/b2/bakery#node-n1", level: "everything" }])).toBeNull();
    expect(buildLevelOf("bakery", [{ address: "/b2/bakery", level: "mentions" }])).toBe("mentions");
  });
});

describe("Edits on the build's menu (H24)", () => {
  it("is off until Decision 6 is answered, and appears only where the page gives it", () => {
    expect(EDIT_LOG_ENABLED).toBe(false);
    expect(open("build")).not.toContain("Edits");
    cleanup();
    expect(open("build", { actions: everything({ edits: noop }) })).toContain("Edits");
  });
});
