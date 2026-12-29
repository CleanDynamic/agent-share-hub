// CS-05: the piece menu. The same items in the same order on every size; items that do not apply to a size are left out, never greyed;
// a builder sees Edit in place of Suggest an edit; an item the page gives no action for is left out.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "me" }, isLoggedIn: true }) }));
vi.mock("@/lib/build/drafts", () => ({ listDraftsWithSessions: async () => [{ id: "d1", title: "Bakery", updatedAt: "", sessionCount: 1 }] }));
vi.mock("@/lib/build/builds", () => ({ createBuild: vi.fn() }));
vi.mock("@/lib/openbuilds/addToDraft", () => ({ addStepToDraft: vi.fn(), stepSnapshotFor: vi.fn() }));
vi.mock("@/lib/openbuilds/addPieceToDraft", () => ({ addSessionsToDraft: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));

import type { WorkSize } from "@/lib/openbuilds/types";

import { PieceMenu } from "./PieceMenu";
import { PieceActionsProvider, pieceAddress, type PieceActions } from "./pieceActions";
import { PIECE_MENU_COPY, pieceMenuItems } from "./pieceMenuModel";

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

describe("the piece menu's items", () => {
  it("says Rebuild from here copies the whole build, without changing the item's name (CS-09)", () => {
    open("step");
    const item = screen.getByRole("menuitem", { name: "Rebuild from here" });
    expect(item.textContent).toContain(PIECE_MENU_COPY.rebuildHint);
    expect(item.getAttribute("aria-description")).toBe("Copies the whole build");
  });

  it("lists the spec's items in the spec's order on a step and on a session", () => {
    const all = ["Copy", "Copy link", "Comment on this step", "Suggest an edit", "Add to a draft", "Save", "Rebuild from here"];
    /* CN-03: Discuss in a space and Watch on a step, each only where the page gives its action. */
    expect(pieceMenuItems("step", false)).toEqual(["copy", "copyLink", "makeUse", "comment", "suggest", "discuss", "addToDraft", "save", "watch", "rebuild"]);
    expect(open("step")).toEqual(all);
    cleanup();
    expect(open("session")).toEqual(all.map((label) => label.replace("step", "session")));
  });

  it("leaves out what does not apply to a size, never greying it", () => {
    expect(pieceMenuItems("part", false)).toEqual(["copy", "copyLink", "makeUse", "comment", "suggest", "addToDraft", "rebuild"]);
    expect(open("part")).toEqual(["Copy", "Copy link", "Comment on this part", "Suggest an edit", "Add to a draft", "Rebuild from here"]);
    expect(screen.queryAllByRole("menuitem").filter((item) => item.getAttribute("aria-disabled") === "true")).toEqual([]);
    cleanup();
    expect(open("build")).toEqual(["Copy", "Copy link", "Comment", "Add to a draft", "Save", "Rebuild from here"]);
  });

  it("shows the builder Edit in place of Suggest an edit, in the same place", () => {
    expect(pieceMenuItems("step", true)).toEqual(["copy", "copyLink", "makeUse", "comment", "edit", "discuss", "askHelp", "addToDraft", "save", "watch", "rebuild"]);
    expect(open("step", { builder: true })).toEqual(["Copy", "Copy link", "Comment on this step", "Edit", "Add to a draft", "Save", "Rebuild from here"]);
    cleanup();
    expect(open("build", { builder: true })).toEqual(["Copy", "Copy link", "Comment", "Edit", "Add to a draft", "Save", "Rebuild from here"]);
  });

  it("leaves out an item whose action the page does not give", () => {
    expect(open("step", { actions: everything({ suggest: undefined, rebuild: undefined, save: undefined, draft: undefined }) })).toEqual(["Copy", "Copy link", "Comment on this step"]);
  });

  it("says Unsave on a piece that is saved, and Save asks a signed-out reader to sign in", () => {
    expect(open("step", { actions: everything({ save: { isSaved: () => true, toggle: noop } }) })).toContain("Unsave");
    cleanup();
    const signIn = vi.fn();
    expect(open("step", { actions: everything({ save: null, signIn }) })).toContain("Save");
    fireEvent.click(screen.getByRole("menuitem", { name: "Save" }));
    expect(signIn).toHaveBeenCalledTimes(1);
  });

  it("in an OpenBuilds post, item 3 is Reply on this step and Show replies follows a separator", () => {
    const onReply = vi.fn();
    const onShowReplies = vi.fn();
    const items = open("step", { post: { onReply, onShowReplies } });
    expect(items).toEqual(["Copy", "Copy link", "Reply on this step", "Suggest an edit", "Add to a draft", "Save", "Rebuild from here", "Show replies on this step"]);
    expect(screen.getAllByRole("separator").length).toBe(1);
    fireEvent.click(screen.getByRole("menuitem", { name: "Reply on this step" }));
    expect(onReply).toHaveBeenCalledTimes(1);
  });

  it("runs the action with the size and the piece", () => {
    open("session");
    fireEvent.click(screen.getByRole("menuitem", { name: "Comment on this session" }));
    expect(noop).toHaveBeenCalledWith("session", PIECES.session);
  });

  it("offers the reader's drafts under Add to a draft", async () => {
    open("step");
    fireEvent.keyDown(screen.getByRole("menuitem", { name: "Add to a draft" }), { key: "ArrowRight" });
    expect(await screen.findByRole("menuitem", { name: "Bakery" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "New draft" })).toBeTruthy();
  });

  it("draws nothing where the page gives no actions", () => {
    const { container } = render(<MemoryRouter><PieceMenu size="step" piece={PIECES.step} /></MemoryRouter>);
    expect(container.textContent).toBe("");
  });
});

describe("a piece's address", () => {
  it("is the build, #node-, #session- or #part- (CONNECTIVITY.md section 4)", () => {
    const build = { slug: "bakery" };
    expect(pieceAddress("build", build, {})).toBe("/b2/bakery");
    expect(pieceAddress("step", build, { id: "n1" })).toBe("/b2/bakery#node-n1");
    expect(pieceAddress("session", build, { key: "s1" })).toBe("/b2/bakery#session-s1");
    expect(pieceAddress("part", build, { key: "a" })).toBe("/b2/bakery#part-a");
    expect(pieceAddress("step", { slug: null }, { id: "n1" })).toBeNull();
  });
});

describe("CM-04 · Ask for help with this piece", () => {
  const strip = (items: (string | undefined)[], size: WorkSize) => items.map((item) => item?.replace(PIECE_MENU_COPY.askHelpHint(size), ""));
  it("follows Edit for the builder, with its line, and asks for help with the piece", () => {
    const askHelp = vi.fn();
    const items = strip(open("step", { builder: true, actions: everything({ askHelp }) }), "step");
    expect(items).toEqual(["Copy", "Copy link", "Comment on this step", "Edit", "Ask for help with this piece", "Add to a draft", "Save", "Rebuild from here"]);
    const item = screen.getByRole("menuitem", { name: "Ask for help with this piece" });
    expect(item.getAttribute("aria-description")).toBe("Opens a post with this step attached.");
    fireEvent.click(item);
    expect(askHelp).toHaveBeenCalledWith("step", PIECES.step);
  });
  it("is never shown to anyone but the builder", () => {
    expect(pieceMenuItems("step", false)).not.toContain("askHelp");
    expect(strip(open("session", { actions: everything({ askHelp: vi.fn() }) }), "session")).not.toContain("Ask for help with this piece");
  });
  it("is on a step, a session and a part, never a whole build or a setup item", () => {
    expect(pieceMenuItems("session", true)).toContain("askHelp");
    expect(pieceMenuItems("part", true)).toContain("askHelp");
    expect(pieceMenuItems("build", true)).not.toContain("askHelp");
    expect(pieceMenuItems("session", true, true)).not.toContain("askHelp");
  });
});

describe("RP-07 · Open session", () => {
  it("is in a session's own menu where the page opens one, for the builder too, and in no other menu", () => {
    const openSession = vi.fn();
    expect(open("session", { actions: everything({ openSession }) })).toContain("Open session");
    fireEvent.click(screen.getByRole("menuitem", { name: "Open session" }));
    expect(openSession).toHaveBeenCalledWith("session", PIECES.session);
    cleanup();
    expect(open("session", { actions: everything({ openSession }), builder: true })).toContain("Open session");
    for (const size of ["build", "part", "step"] as const) {
      cleanup();
      expect(open(size, { actions: everything({ openSession }) }), size).not.toContain("Open session");
    }
  });
  it("is left out where nothing opens one", () => {
    expect(open("session")).not.toContain("Open session");
  });
});
