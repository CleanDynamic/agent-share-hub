// RP-07: a session read whole: the bar, the steps, moving about, the end, and the session's own row. What needs a real scroll is in
// e2e/reposts/rp-07.spec.ts.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { learnReposts, forgetReposts } from "@/lib/reposts/live";

import { Providers, S, source, view, width } from "../stepViewer/testing";
import { BuildViewers, type ViewerStart } from "./BuildViewers";

const me = vi.hoisted(() => ({ id: "a-reader" as string | null }));
const saved = vi.hoisted(() => ({ toggle: vi.fn() }));
const copied = vi.hoisted(() => ({ text: "" }));
const repost = vi.hoisted(() => ({ open: vi.fn() }));
const talk = vi.hoisted(() => ({ rows: [] as unknown[], counts: {} as Record<string, { comments: number; suggestions: number }> }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: me.id !== null, user: me.id ? { id: me.id } : null }) }));
vi.mock("@/lib/theme/motion", async (original) => ({ ...(await original<typeof import("@/lib/theme/motion")>()), prefersReducedMotion: () => true }));
vi.mock("@/hooks/useSavedPieces", () => ({ useSavedPieces: () => (me.id ? { isSaved: () => false, toggle: saved.toggle } : null) }));
vi.mock("@/lib/connect/copyText", () => ({ copyText: async (text: string) => ((copied.text = text), true) }));
vi.mock("@/components/reposts/useRepostActions", () => ({ useRepostActions: () => (target: unknown) => ({ on: false, count: 2, known: true, onPress: () => repost.open(target) }) }));
vi.mock("@/hooks/useBuildComments", async (original) => ({
  ...(await original<typeof import("@/hooks/useBuildComments")>()),
  useCommentPages: () => ({ data: { pages: [{ rows: talk.rows, workAvailable: true }] }, isPending: false, isLoading: false, isError: false, hasNextPage: false }),
  usePartCommentCounts: () => ({ data: { node: talk.counts, session: { [S.engine]: { comments: 3, suggestions: 0 } }, part: {} } }),
}));

function Page({ start }: { start: ViewerStart }) {
  const [open, setOpen] = useState<HTMLElement | null>(null);
  return (
    <>
      <button type="button" onClick={(event) => setOpen(event.currentTarget)}>
        the card
      </button>
      {open ? <BuildViewers source={source({ builder: { id: "the-builder", handle: "amara", name: "Amara Bennett", avatarUrl: null } })} view={view} start={start} returnTo={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
const open = async (key: string = S.engine, step?: string) => {
  render(
    <Providers>
      <Page start={{ kind: "session", key, step }} />
    </Providers>,
  );
  const card = screen.getByText("the card");
  card.focus();
  fireEvent.click(card);
  const viewer = screen.getByTestId("session-viewer");
  await waitFor(() => expect(viewer.querySelectorAll('[data-testid="session-step"]').length).toBe(viewer.querySelectorAll("[data-read]").length));
  return viewer;
};
/** jsdom lays nothing out: each step starts 500 under the last, so the first is the one being read. */
const place = (el: HTMLElement) => (el.hasAttribute("data-read") ? 20 + 500 * [...el.parentElement!.querySelectorAll("[data-read]")].indexOf(el) : 0);
const steps = (viewer: HTMLElement) => within(viewer).getAllByRole("region").filter((region) => region.hasAttribute("data-read"));
const bar = () => screen.getByTestId("session-bar");

beforeEach(() => {
  width(1440);
  me.id = "a-reader";
  learnReposts(true);
  saved.toggle.mockClear();
  repost.open.mockClear();
  Element.prototype.scrollIntoView = () => undefined;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return { top: place(this), bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => null } as DOMRect;
  });
});
afterEach(async () => {
  cleanup();
  await new Promise((done) => setTimeout(done, 20));
  vi.restoreAllMocks();
  forgetReposts();
  delete (window as { matchMedia?: unknown }).matchMedia;
});

describe("the session viewer", () => {
  it("is a dialog named for the session, with each step a region named by its number and title", async () => {
    const viewer = await open();
    expect(screen.getByRole("dialog", { name: "Session 3, The engine" })).toBe(viewer);
    expect(steps(viewer).map((region) => region.getAttribute("aria-label"))).toEqual(["Step 4, Write the engine from the rules table", "Step 5, Engine matches 40 worked cases", "Step 6, Property tests for the taper"]);
    const head = within(viewer).getByTestId("session-about");
    expect(head.textContent).toBe("The engineClaude Code · Opus 5.5 · 3 steps");
    expect(bar().textContent).toContain("Session 3 of 8");
    expect(within(bar()).getByTestId("session-reading").textContent).toBe("Step 4 · 1 of 3");
  });

  it("opens at the step that was asked for", async () => {
    const id = view.steps.find((entry) => entry.step.number === "6")!.step.id;
    await open(S.engine, id);
    expect(within(bar()).getByTestId("session-reading").textContent).toBe("Step 6 · 3 of 3");
  });

  it("lists its steps, the current one marked, and goes to the one chosen", async () => {
    const viewer = await open();
    fireEvent.click(within(bar()).getByTestId("session-reading"));
    const list = await screen.findByRole("dialog", { name: "Steps in this session" });
    expect(within(list).queryByRole("searchbox")).toBeNull();
    const rows = within(list).getAllByRole("button");
    expect(rows.map((row) => row.getAttribute("aria-current"))).toEqual(["step", null, null]);
    fireEvent.click(within(list).getByRole("button", { name: /Property tests/ }));
    expect(screen.queryByRole("dialog", { name: "Steps in this session" })).toBeNull();
    expect(within(bar()).getByTestId("session-reading").textContent).toBe("Step 6 · 3 of 3");
    await waitFor(() => expect(document.activeElement).toBe(steps(viewer)[2]));
  });

  it("closes the list on Escape first, then itself, and gives the focus back", async () => {
    await open();
    fireEvent.click(within(bar()).getByTestId("session-reading"));
    await screen.findByRole("dialog", { name: "Steps in this session" });
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("session-steps")).toBeNull());
    expect(screen.getByTestId("session-viewer")).toBeTruthy();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("session-viewer")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("the card")));
  });

  it("goes to the next session at its top, and back to where the reader was", async () => {
    const id = view.steps.find((entry) => entry.step.number === "5")!.step.id;
    const viewer = await open(S.engine, id);
    fireEvent.click(within(bar()).getByRole("button", { name: "Next session" }));
    expect(viewer.dataset.sessionKey).not.toBe(S.engine);
    expect(bar().textContent).toContain("Session 4 of 8");
    expect(within(bar()).getByTestId("session-reading").textContent).toMatch(/1 of/);
    fireEvent.click(within(bar()).getByRole("button", { name: "Previous session" }));
    expect(bar().textContent).toContain("Session 3 of 8");
    expect(within(bar()).getByTestId("session-reading").textContent).toBe("Step 5 · 2 of 3");
  });

  it("ends with End of session and its two buttons; the last has Result in place of Next, over it", async () => {
    const last = view.map.groups!.find((group) => group.number === 8)!;
    const viewer = await open(last.key ?? "");
    const end = within(viewer).getByTestId("session-end");
    expect(end.textContent).toContain("End of session");
    expect(within(end).getAllByRole("button").map((button) => button.textContent)).toEqual(["Previous session", "Result"]);
    expect(within(bar()).queryByRole("button", { name: "Next session" })).toBeNull();
    fireEvent.click(within(end).getByRole("button", { name: "Result" }));
    const result = screen.getByTestId("step-viewer");
    expect(result.querySelector('[data-viewer-item="result"]')).toBeTruthy();
    fireEvent.click(within(result).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByTestId("step-viewer")).toBeNull());
    expect(screen.getByTestId("session-viewer")).toBe(viewer);
  });

  it("Back closes what is on top, one at a time", async () => {
    const viewer = await open(view.map.groups!.find((group) => group.number === 8)!.key ?? "");
    fireEvent.click(within(viewer).getByRole("button", { name: "Result" }));
    await new Promise((done) => setTimeout(done, 30));
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByTestId("step-viewer")).toBeNull());
    expect(screen.getByTestId("session-viewer")).toBeTruthy();
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByTestId("session-viewer")).toBeNull());
  });
});

describe("between a step and its session", () => {
  const id = (number: string) => view.steps.find((entry) => entry.step.number === number)!.step.id;
  const stepOf = () => screen.getByTestId("step-viewer");
  const onStep = () => stepOf().querySelector("[data-viewer-current]")!.getAttribute("data-step-id");
  const placeLink = () => within(stepOf()).getByRole("link", { name: "Session 3" });
  const openOnStep = () => {
    render(
      <Providers>
        <Page start={{ kind: "step", id: id("5") }} />
      </Providers>,
    );
    const card = screen.getByText("the card");
    card.focus();
    fireEvent.click(card);
  };
  const reading = () => within(bar()).getByTestId("session-reading").textContent;

  it("a step's number opens it over the session, and closing it comes back to the number", async () => {
    const viewer = await open();
    const numbers = within(viewer).getAllByTestId("open-step");
    // One to a step, and none on a piece inside one.
    expect(numbers.map((button) => button.getAttribute("aria-label"))).toEqual(["Open Step 4", "Open Step 5", "Open Step 6"]);
    numbers[1].focus();
    fireEvent.click(numbers[1]);
    expect(onStep()).toBe(id("5"));
    expect(screen.getByTestId("session-viewer")).toBe(viewer);
    fireEvent.keyDown(stepOf(), { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("step-viewer")).toBeNull());
    expect(screen.getByTestId("session-viewer")).toBe(viewer);
    await waitFor(() => expect(document.activeElement).toBe(numbers[1]));
  });

  it("a press on the rest of a step's tile opens nothing", async () => {
    const viewer = await open();
    fireEvent.click(within(viewer).getAllByText("Write the engine from the rules table")[0]);
    expect(screen.queryByTestId("step-viewer")).toBeNull();
  });

  it("the session named in a step's place is a link that opens it at that step, over the step", async () => {
    openOnStep();
    expect(placeLink().getAttribute("href")).toMatch(new RegExp(`#session-${S.engine}$`));
    expect(placeLink().closest("[data-viewer-context]")!.textContent).toBe("5Step 5 of 15 · Session 3 · Claude Code");
    fireEvent.click(placeLink());
    expect(screen.getByTestId("session-viewer").dataset.sessionKey).toBe(S.engine);
    expect(reading()).toBe("Step 5 · 2 of 3");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("session-viewer")).toBeNull());
    expect(onStep()).toBe(id("5"));
  });

  it("keeps two layers at most, and goes back to the session a step was opened in", async () => {
    openOnStep();
    fireEvent.click(placeLink());
    const session = screen.getByTestId("session-viewer");
    fireEvent.click(await within(session).findByRole("button", { name: "Open Step 6" }));
    // The step it started from is gone: the session, and Step 6 over it.
    expect(screen.getAllByTestId("step-viewer")).toHaveLength(1);
    expect(onStep()).toBe(id("6"));
    fireEvent.click(placeLink());
    await waitFor(() => expect(screen.queryByTestId("step-viewer")).toBeNull());
    expect(screen.getByTestId("session-viewer")).toBe(session);
    expect(reading()).toBe("Step 6 · 3 of 3");
    await waitFor(() => expect(document.activeElement?.getAttribute("aria-label")).toBe("Step 6, Property tests for the taper"));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("session-viewer")).toBeNull());
    expect(screen.queryByTestId("step-viewer")).toBeNull();
  });

  it("with a modifier key the link is the browser's own", async () => {
    openOnStep();
    fireEvent.click(placeLink(), { metaKey: true });
    expect(screen.queryByTestId("session-viewer")).toBeNull();
  });
});

describe("Comment and Repost under each step", () => {
  const four = view.steps.find((entry) => entry.step.number === "4")!.step.id;
  const foot = (viewer: HTMLElement, at: number) => within(viewer).getAllByTestId("step-foot")[at];
  const names = (at: HTMLElement) => within(at).getAllByRole("button").map((button) => button.getAttribute("aria-label"));
  const conversation = () => document.getElementById("session-viewer-comments")!;
  const heading = () => within(conversation()).getByRole("heading").textContent;
  const box = () => within(conversation()).getByRole<HTMLTextAreaElement>("textbox");
  beforeEach(() => {
    talk.rows = [1, 2, 3].map((n) => ({ id: `c${n}`, buildId: source().build.id, nodeId: four, parentId: null, authorId: "tom", author: { id: "tom", username: "tom", displayName: "Tom", avatarUrl: null }, body: `Said ${n}`, isHidden: false, createdAt: `2026-12-0${n}T10:00:00Z`, editedAt: null }));
    talk.counts = { [four]: { comments: 3, suggestions: 0 } };
  });
  afterEach(() => {
    talk.rows = [];
    talk.counts = {};
  });

  it("says each step's own counts, nothing at nought, and names the step", async () => {
    const viewer = await open();
    expect(foot(viewer, 0).textContent).toBe("Comment3Repost2");
    expect(names(foot(viewer, 0))).toEqual(["Comment on Step 4, 3 comments", "Repost Step 4, 2 reposts"]);
    expect(foot(viewer, 1).textContent).toBe("CommentRepost2");
    fireEvent.click(within(foot(viewer, 1)).getByRole("button", { name: /^Repost Step 5/ }));
    expect(repost.open).toHaveBeenCalledWith({ kind: "step", buildId: source().build.id, nodeId: view.steps.find((entry) => entry.step.number === "5")!.step.id });
  });

  it("has Comment alone until reposts are live", async () => {
    learnReposts(false);
    const viewer = await open();
    expect(names(foot(viewer, 0))).toEqual(["Comment on Step 4, 3 comments"]);
  });

  it("puts the step's conversation where the session's was, keeps what is typed in each, and goes back", async () => {
    const viewer = await open();
    expect(heading()).toBe("No comments on this session");
    expect(within(conversation()).queryByRole("button", { name: "Back to the session" })).toBeNull();
    fireEvent.change(box(), { target: { value: "About all of it" } });
    fireEvent.click(within(foot(viewer, 0)).getByRole("button", { name: /^Comment/ }));
    expect(heading()).toBe("3 comments on Step 4");
    expect(box().getAttribute("aria-label")).toBe("Comment on Step 4");
    expect(box().value).toBe("");
    expect(document.activeElement).toBe(box());
    fireEvent.change(box(), { target: { value: "About the engine" } });
    fireEvent.click(within(conversation()).getAllByRole("button", { name: "Reply" })[1]);
    fireEvent.change(within(conversation()).getByRole("textbox", { name: "Reply to Tom" }), { target: { value: "Half a reply" } });
    // Scrolling never switches it.
    fireEvent.scroll(within(viewer).getByTestId("session-scroll"));
    expect(heading()).toBe("3 comments on Step 4");
    fireEvent.click(within(conversation()).getByRole("button", { name: "Back to the session" }));
    expect(heading()).toBe("No comments on this session");
    expect(document.activeElement).toBe(within(conversation()).getByRole("heading"));
    expect(box().value).toBe("About all of it");
    fireEvent.click(within(foot(viewer, 0)).getByRole("button", { name: /^Comment/ }));
    expect(within(conversation()).getAllByRole<HTMLTextAreaElement>("textbox").map((one) => one.value)).toEqual(["About the engine", "Half a reply"]);
  });

  it("goes back to the session's conversation with another session", async () => {
    const viewer = await open();
    fireEvent.click(within(foot(viewer, 0)).getByRole("button", { name: /^Comment/ }));
    fireEvent.click(within(bar()).getByRole("button", { name: "Next session" }));
    expect(heading()).toBe("No comments on this session");
    fireEvent.click(within(bar()).getByRole("button", { name: "Previous session" }));
    expect(heading()).toBe("No comments on this session");
  });

  it("opens as a sheet on a phone, and closing it gives the focus back to the step's Comment", async () => {
    width(390);
    const viewer = await open();
    const press = within(foot(viewer, 0)).getByRole("button", { name: /^Comment/ });
    fireEvent.click(press);
    expect(await screen.findByRole("dialog", { name: "Step 4, Write the engine from the rules table" })).toBeTruthy();
    expect(heading()).toBe("3 comments on Step 4");
    fireEvent.click(within(conversation()).getByRole("button", { name: "Back to the session" }));
    expect(heading()).toBe("No comments on this session");
    // The sheet is the session's again, as what is under it is.
    expect(screen.getAllByRole("dialog", { name: "Session 3, The engine" })).toHaveLength(2);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(document.getElementById("session-viewer-comments")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(press));
  });
});

describe("the session's own row", () => {
  it("in the panel: what it is, who built it, Repost, Copy and Save, and the box for a comment on the session", async () => {
    const viewer = await open();
    const panel = within(viewer).getByRole("complementary", { name: "The session" });
    expect(panel.textContent).toContain("Session 3 of 8 · Claude Code");
    expect(within(panel).getByText("Amara Bennett")).toBeTruthy();
    expect(within(panel).getByTestId("session-build").getAttribute("href")).toMatch(/#session-/);
    const actions = within(panel).getByRole("group", { name: "Actions" });
    expect(within(actions).getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Repost Session 3, 2 reposts", "Copy", "Save"]);
    expect(within(panel).getByText("No comments on this session")).toBeTruthy();
    expect(within(panel).getByPlaceholderText("Comment on Session 3")).toBeTruthy();
    fireEvent.click(within(actions).getByRole("button", { name: "Save" }));
    expect(saved.toggle).toHaveBeenCalledWith("session", S.engine);
    fireEvent.click(within(actions).getByRole("button", { name: /^Repost/ }));
    expect(repost.open).toHaveBeenCalledWith({ kind: "session", buildId: source().build.id, sessionKey: S.engine });
    fireEvent.click(within(actions).getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(copied.text).toMatch(/^In iht-engine, write [\s\S]*Add property-based tests/));
  });

  it("has no Repost until reposts are live", async () => {
    learnReposts(false);
    const viewer = await open();
    const actions = within(viewer).getByRole("group", { name: "Actions" });
    expect(within(actions).getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Copy", "Save"]);
  });

  it("at the foot of the phone: its name and four buttons, and its comments in a sheet that Back closes first", async () => {
    width(390);
    const viewer = await open();
    const foot = within(viewer).getByTestId("session-foot");
    expect(foot.textContent).toContain("Session 3 · The engine");
    expect(within(foot).getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Comment on Session 3, 3 comments", "Repost Session 3, 2 reposts", "Copy", "Save"]);
    expect(within(viewer).queryByRole("complementary")).toBeNull();
    fireEvent.click(within(foot).getByRole("button", { name: /^Comment/ }));
    expect(await screen.findByPlaceholderText("Comment on Session 3")).toBeTruthy();
    await new Promise((done) => setTimeout(done, 30));
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByPlaceholderText("Comment on Session 3")).toBeNull());
    expect(screen.getByTestId("session-viewer")).toBeTruthy();
  });
});
