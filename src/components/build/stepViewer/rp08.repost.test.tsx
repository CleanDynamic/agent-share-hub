// RP-08 Part 1: Repost in the step viewer's row at both sizes, and what moved into the `...` beside the title.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RepostsContext, type Reposts } from "@/components/reposts/repostsContext";
import { forgetReposts, learnReposts } from "@/lib/reposts/live";

import { StepViewer } from "./StepViewer";
import { N, Providers, STEP, counts, numberOf, rows, source, view, width } from "./testing";

const me = vi.hoisted(() => ({ id: "a-reader" as string | null }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: me.id !== null, user: me.id ? { id: me.id } : null }) }));
vi.mock("@/lib/theme/motion", async (original) => ({ ...(await original<typeof import("@/lib/theme/motion")>()), prefersReducedMotion: () => true }));
vi.mock("@/hooks/useSavedPieces", () => ({ useSavedPieces: () => ({ isSaved: () => false, toggle: () => undefined }) }));
vi.mock("@/hooks/useBuildComments", async (original) => ({
  ...(await original<typeof import("@/hooks/useBuildComments")>()),
  useCommentPages: () => ({ data: { pages: [{ rows, workAvailable: true }] }, isPending: false, isLoading: false, isError: false, hasNextPage: false }),
  usePartCommentCounts: () => ({ data: counts() }),
}));
vi.mock("@/lib/reposts/state", () => ({ useRepostStates: (targets: { nodeId: string }[]) => Object.fromEntries(targets.map((target) => [`step:${target.nodeId}`, { on: target.nodeId === N[11], count: target.nodeId === STEP ? 4 : 0 }])) }));

const reposts = { me: "a-reader", open: vi.fn(), undo: vi.fn(), remove: vi.fn(), removeWork: vi.fn(), startPost: vi.fn() } satisfies Reposts;

function Page({ published }: { published: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <RepostsContext.Provider value={reposts}>
      {open ? <StepViewer source={source({ published })} view={view} openId={STEP} returnTo={null} onClose={() => setOpen(false)} /> : null}
    </RepostsContext.Provider>
  );
}
const open = (px: number, published = true) => {
  width(px);
  render(
    <Providers>
      <Page published={published} />
    </Providers>,
  );
  const viewer = screen.getByTestId("step-viewer");
  return () => (px < 768 ? viewer.querySelector<HTMLElement>("section[data-viewer-index]:not([inert])")! : viewer.querySelector<HTMLElement>("[data-viewer-panel]")!);
};
const names = (now: HTMLElement) => within(within(now).getByRole("group", { name: "Actions" })).getAllByRole("button").map((button) => button.getAttribute("aria-label"));

beforeEach(() => {
  me.id = "a-reader";
  learnReposts(true);
  Element.prototype.scrollIntoView = () => undefined;
  for (const one of [reposts.open, reposts.undo, reposts.startPost]) one.mockClear();
  window.sessionStorage.clear();
});
afterEach(async () => {
  cleanup();
  await new Promise((done) => setTimeout(done, 20));
  forgetReposts();
  delete (window as { matchMedia?: unknown }).matchMedia;
});

describe("the step viewer's row", () => {
  it("in the panel: Repost, Suggest an edit, Copy, Save", () => {
    expect(names(open(1440)())).toEqual(["Repost, 4 reposts", "Suggest an edit, 1 suggestion", "Copy", "Save"]);
  });

  it("on a phone: Comment, Repost, Suggest an edit, Copy, Save, in five equal columns", () => {
    const now = open(390)();
    expect(names(now)).toEqual(["Comment", "Repost, 4 reposts", "Suggest an edit, 1 suggestion", "Copy", "Save"]);
    expect(within(now).getByRole("group", { name: "Actions" }).style.gridTemplateColumns).toBe("repeat(5, minmax(0, 1fr))");
  });

  it("gives the builder Edit where others have Suggest an edit", () => {
    me.id = "the-builder";
    expect(names(open(1440)())).toEqual(["Repost, 4 reposts", "Edit, 1 suggestion", "Copy", "Save"]);
  });

  it("without reposts, and on a draft, has no Repost", () => {
    learnReposts(false);
    expect(names(open(1440)())).toEqual(["Suggest an edit, 1 suggestion", "Copy", "Save"]);
    cleanup();
    learnReposts(true);
    me.id = "the-builder";
    const now = open(1440, false)();
    expect(names(now).map((name) => name?.split(",")[0])).toEqual(["Edit", "Copy"]);
    expect(within(now).queryByTestId("step-menu")).toBeNull();
  });

  it("opens the window on the step on the screen, and takes back one already reposted", () => {
    const now = open(1440);
    fireEvent.click(within(now()).getByTestId("step-repost"));
    expect(reposts.open).toHaveBeenCalledWith({ target: { kind: "step", buildId: source().build.id, nodeId: STEP }, slug: source().build.slug });
    // Two steps on is one the reader has reposted.
    for (let at = 0; at < 40 && within(now()).getByTestId("step-repost").getAttribute("aria-pressed") !== "true"; at += 1) fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    const pressed = within(now()).getByTestId("step-repost");
    expect(pressed.getAttribute("aria-label")).toBe("Undo repost");
    fireEvent.click(pressed);
    expect(reposts.undo).toHaveBeenCalledWith({ target: { kind: "step", buildId: source().build.id, nodeId: N[11] }, slug: source().build.slug });
  });
});

describe("the `...` beside the title", () => {
  const menu = (now: () => HTMLElement) => {
    const button = within(now()).getByTestId("step-menu");
    expect(button.getAttribute("aria-label")).toBe(`Step ${numberOf(STEP)} options`);
    fireEvent.keyDown(button, { key: "Enter" });
    return screen.getByRole("menu");
  };
  const items = (one: HTMLElement) => within(one).getAllByRole("menuitem").map((item) => item.textContent);

  for (const px of [1440, 390]) {
    it(`holds the five that left the row, in the piece menu's order, at ${px}`, () => {
      expect(items(menu(open(px)))).toEqual(["Copy link", "Discuss in a space", "Add to a draft", "Watch", "Rebuild from hereCopies the whole build"]);
    });
  }

  it("keeps the arrow keys to itself: the step under it doesn't change", () => {
    const now = open(390);
    const one = menu(now);
    fireEvent.keyDown(one, { key: "ArrowDown" });
    fireEvent.keyDown(one, { key: "ArrowDown" });
    expect(screen.getByTestId("step-viewer").querySelector("[data-viewer-current]")!.getAttribute("data-step-id")).toBe(STEP);
  });

  it("starts a post about the step over the viewer; signed out, keeps it until after signing in", () => {
    const now = open(1440);
    fireEvent.click(within(menu(now)).getByRole("menuitem", { name: "Discuss in a space" }));
    expect(reposts.startPost).toHaveBeenCalledTimes(1);
    expect(reposts.startPost.mock.calls[0][0]).toMatchObject({ kind: "discuss", attachments: [{ input: { kind: "step", buildId: source().build.id, nodeId: STEP } }] });
    expect(screen.getByTestId("step-viewer")).toBeTruthy();
    cleanup();
    me.id = null;
    fireEvent.click(within(menu(open(1440))).getByRole("menuitem", { name: "Discuss in a space" }));
    expect(decodeURIComponent(screen.getByTestId("where").textContent!)).toMatch(new RegExp(`^/login\\?redirect=/b2/.+#node-${STEP}$`));
    expect(JSON.parse(window.sessionStorage.getItem("signin:finish:v1")!)).toMatchObject({ kind: "discuss", on: source().build.id, with: STEP });
  });

  it("rebuilds from the step", () => {
    fireEvent.click(within(menu(open(1440))).getByRole("menuitem", { name: /^Rebuild from here/ }));
    expect(screen.getByTestId("where").textContent).toMatch(new RegExp(`^/rebuild/.+#node-${STEP}$`));
  });
});
