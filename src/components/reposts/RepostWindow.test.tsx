// RP-03: the window, the Repost button's two states, and what happens when a repost doesn't go.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { calculator, CALCULATOR_ID, NODES, SESSION, STEP } from "@/dev/fixtures/reposts";
import { nestNodes } from "@/lib/build/nodes";
import type { NodeTree } from "@/lib/build/types";
import { PostCheckError } from "@/lib/openbuilds/postCheck";
import { PostError } from "@/lib/openbuilds/types";
import { readDraft } from "@/lib/reposts/draft";
import { forgetReposts, learnReposts } from "@/lib/reposts/live";
import { scopesOf } from "@/lib/reposts/scopes";
import { useSendingReposts } from "@/lib/reposts/sending";
import type { OwnWork } from "@/lib/reposts/ownWork";
import type { RepostTarget } from "@/lib/reposts/types";
import { readerViewOf } from "@/pages/site/build/readerView";
import type { AttachWorkMenuProps, AttachWorkOpener } from "@/pages/site/openbuilds/AttachWorkMenu";
import type { ReplyPiece } from "@/pages/site/openbuilds/sendReply";

const mocks = vi.hoisted(() => ({
  toggleRepost: vi.fn(),
  toast: vi.fn(),
  repostState: vi.fn(),
  postWords: vi.fn(),
  deleteOwnPost: vi.fn(),
  readPressed: vi.fn(),
  listMySpaces: vi.fn(),
  allowed: vi.fn(),
  posting: vi.fn(),
  readOwn: vi.fn(),
  auth: { user: { id: "kit" } as { id: string } | null, profile: null as { username: string; display_name: string; avatar_url: null } | null, isLoggedIn: true },
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => mocks.auth }));
vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));
vi.mock("./repostWrites", async (original) => ({ ...(await original<object>()), toast: mocks.toast, toggleRepost: mocks.toggleRepost, postWords: mocks.postWords, deleteOwnPost: mocks.deleteOwnPost }));
vi.mock("@/lib/reposts/posts", () => ({ readPressed: mocks.readPressed }));
vi.mock("@/lib/openbuilds/spaces", async (original) => ({ ...(await original<object>()), listMySpaces: mocks.listMySpaces }));
vi.mock("@/lib/build/topicSource", async (original) => ({ ...(await original<object>()), getTopicSourceSetting: mocks.allowed }));
vi.mock("@/pages/site/openbuilds/PostingWindows", () => ({ default: (props: { window: unknown; onSent: () => void }) => (mocks.posting(props.window), (<button onClick={props.onSent}>Post it</button>)) }));
vi.mock("@/lib/reposts/readOwnWork", () => ({ readOwnWork: mocks.readOwn }));
vi.mock("@/pages/site/openbuilds/AttachWorkMenu", async (original) => ({ ...(await original<object>()), AttachWorkMenu: ({ trigger, chosen, onToggle, onAdd }: AttachWorkMenuProps & AttachWorkOpener) => (
  <>
    {trigger}
    <button onClick={() => onToggle(ENGINE)}>{`Session 2 ${chosen.has("session:d1:s2") ? "on" : "off"}`}</button>
    <button onClick={() => onAdd(POSTED)}>Posted step</button>
  </>
) }));
vi.mock("@/lib/reposts/reads", async (original) => ({ ...(await original<object>()), repostState: mocks.repostState }));

const ROWS = NODES.filter((row) => row.build_id === CALCULATOR_ID);
/** The build as the page has read it. RP-09 reads it again. */
const readOf = (rows: readonly unknown[]) => {
  const tree = nestNodes(rows as never) as NodeTree[];
  return { tree, view: readerViewOf(calculator as never, tree, new Map()) };
};
const { view } = readOf(ROWS);
let read = readOf(ROWS);
vi.mock("@/components/build/useBuildReader", () => ({ useBuildReader: (slug: string | null, on = true) => (slug && on ? { state: "found", published: true, ...read, build: { id: CALCULATOR_ID, slug, title: calculator.title, builderId: "amara", builder: "amara", builderName: "Amara Bennett" } } : { state: "missing", published: false, view: null, build: null }) }));
vi.mock("@/lib/reposts/stepVersion", () => ({ readStepVersion: async () => "1" }));
vi.mock("@/lib/reposts/builds", () => ({ readBuildFacts: async () => ({ build: calculator, sessions: 8, steps: 15 }) }));

import { TopicEngagementRow } from "@/components/social/EngagementRow";

import { RepostProvider } from "./RepostProvider";
import { useReposts } from "./repostsContext";
import { useRepostActions } from "./useRepostActions";

const ENGINE: ReplyPiece = { input: { kind: "session", buildId: "d1", sessionKey: "s2" }, tag: "Session 2 · The engine", fromDraft: true };
const POSTED: ReplyPiece = { input: { kind: "step", buildId: CALCULATOR_ID, nodeId: STEP[11] }, tag: "Step 6 · Check it" };
const OWN: Record<string, OwnWork> = {
  session: { key: "session:d1:s2", of: "session", ref: "s2", buildId: "d1", slug: null, title: "Payroll engine", day: "24 Dec", copy: { title: "The engine", number: 2, prompts: [{ text: "Write it" }], nodes: [{ id: "n1", type: "prompt", title: "Write the payslip engine", number: "2", note: null, payload: { text: "Write it" }, children: [] }], source: { tool: "claude-code" } } },
  step: { key: "step", of: "step", ref: STEP[11], buildId: CALCULATOR_ID, slug: calculator.slug, title: calculator.title, copy: null, day: null },
};
const step: RepostTarget = { kind: "step", buildId: CALCULATOR_ID, nodeId: STEP[9] };
const THINGS = [{ target: step, slug: calculator.slug }];

function Row() {
  const repost = useRepostActions(THINGS);
  return <TopicEngagementRow replies={0} onReply={() => undefined} copy={() => undefined} repost={repost(step)} />;
}
const mount = (more?: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/?tab=following"]}>
        <RepostProvider>
          <Row />
          {more}
        </RepostProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
const button = (name: RegExp) => screen.findByRole("button", { name });
const openWindow = async () => {
  fireEvent.click(await button(/^Repost, 4 reposts$/));
  return screen.findByTestId("repost-window");
};
const send = (within: HTMLElement) => fireEvent.click(within.querySelector("[data-repost-send]")!);

// The provider loads the window on the first press; loaded here, no test waits for it.
beforeAll(() => import("./RepostWindow"), 30_000);
beforeEach(() => {
  learnReposts(true);
  read = readOf(ROWS);
  mocks.auth = { user: { id: "kit" }, profile: { username: "kit", display_name: "Kit Ward", avatar_url: null }, isLoggedIn: true };
  mocks.postWords.mockResolvedValue("post-1");
  mocks.deleteOwnPost.mockResolvedValue("deleted");
  mocks.listMySpaces.mockResolvedValue([{ id: "s1", slug: "apps", name: "Apps and coding" }]);
  mocks.allowed.mockResolvedValue(true);
  window.localStorage.clear();
  mocks.repostState.mockResolvedValue(new Map([[`step:${STEP[9]}`, { on: false, count: 4 }]]));
  mocks.toggleRepost.mockResolvedValue(true);
  mocks.readOwn.mockImplementation(async (input: { kind: string }) => OWN[input.kind]);
});
afterEach(() => {
  cleanup();
  forgetReposts();
  vi.clearAllMocks();
});

describe("reposting", () => {
  it("opens the window on the thing, with its tile and what else could be reposted", async () => {
    mount();
    const window = await openWindow();
    expect(window).toHaveAccessibleName("Repost");
    expect(window.querySelector('[data-window-preview="step"]')).toHaveTextContent(calculator.title);
    expect(window.querySelector('[data-window-preview] [inert]')).not.toBeNull();
    expect(screen.getByTestId("repost-what")).toHaveAccessibleName("What to repost: This step");
    expect(within(window).getByRole("textbox", { name: "Add your words" })).toHaveValue("");
  });

  it("turns the arrows on and counts one more before the database answers, then says so with Undo", async () => {
    let answer: (on: boolean) => void = () => undefined;
    mocks.toggleRepost.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    mount();
    send(await openWindow());
    expect(await button(/^Undo repost, 5 reposts$/)).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByTestId("repost-window")).toBeNull();
    expect(mocks.toast).not.toHaveBeenCalled();
    await waitFor(() => expect(mocks.toggleRepost).toHaveBeenCalledWith(step, true));
    answer(true);
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith("Reposted", { action: { label: "Undo", onClick: expect.any(Function) } }));
    mocks.toggleRepost.mockResolvedValue(false);
    mocks.toast.mock.calls[0][1].action.onClick();
    expect(await button(/^Repost, 4 reposts$/)).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => expect(mocks.toast).toHaveBeenLastCalledWith("Repost undone.", undefined));
  });

  it("puts both back when it doesn't go, and says so in the window", async () => {
    mocks.toggleRepost.mockRejectedValue(new Error("offline"));
    mount();
    send(await openWindow());
    expect(await screen.findByTestId("repost-notice")).toHaveTextContent("Couldn't repost. Try again.");
    // The page is out of reach under the window; the button is as it was.
    const row = document.querySelector('[data-engagement-action="repost"]')!;
    expect(row).toHaveAttribute("aria-label", "Repost, 4 reposts");
    expect(row).toHaveAttribute("aria-pressed", "false");
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it("says the database's own words when it refuses", async () => {
    mocks.toggleRepost.mockRejectedValue(new PostError("toggleRepost", "That step is hidden, so it can't be reposted.", "P0001"));
    mount();
    send(await openWindow());
    expect(await screen.findByTestId("repost-notice")).toHaveTextContent("That step is hidden, so it can't be reposted.");
  });

  it("takes an active repost back at once, with no window", async () => {
    mocks.repostState.mockResolvedValue(new Map([[`step:${STEP[9]}`, { on: true, count: 4 }]]));
    mocks.toggleRepost.mockResolvedValue(false);
    mount();
    fireEvent.click(await button(/^Undo repost, 4 reposts$/));
    expect(await button(/^Repost, 3 reposts$/)).toBeInTheDocument();
    await waitFor(() => expect(mocks.toggleRepost).toHaveBeenCalledWith(step, false));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith("Repost undone.", undefined));
  });

  it("gives the focus back to the button when it closes", async () => {
    mount();
    const pressed = await button(/^Repost, 4 reposts$/);
    pressed.focus();
    fireEvent.click(pressed);
    const window = await screen.findByTestId("repost-window");
    await waitFor(() => expect(within(window).getByRole("textbox")).toHaveFocus());
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(pressed).toHaveFocus());
  });

  it("asks a reader who is signed out to sign in", async () => {
    mocks.auth = { user: null, profile: null, isLoggedIn: false };
    mount();
    const window = await openWindow();
    expect(window.querySelector("[data-repost-send]")).toHaveTextContent("Sign in to repost");
    send(window);
    await waitFor(() => expect(screen.queryByTestId("repost-window")).toBeNull());
    expect(mocks.toggleRepost).not.toHaveBeenCalled();
  });

  it("is not there while reposts aren't live", () => {
    forgetReposts();
    mocks.repostState.mockResolvedValue(null);
    mount();
    expect(screen.queryByRole("button", { name: /repost/i })).toBeNull();
  });
});

/** What the reader's own cards in the page are, as Home reads them. */
function Mine() {
  const sending = useSendingReposts();
  return <ul aria-label="Mine">{sending.map((one) => <li key={one.clientId} data-id={one.id} data-original={one.under.original?.of}>{one.words}</li>)}</ul>;
}
const write = (within_: HTMLElement, words: string) => fireEvent.change(within(within_).getByRole("textbox"), { target: { value: words } });
const mine = () => [...document.querySelectorAll('[aria-label="Mine"] li')].map((row) => [row.getAttribute("data-id"), row.textContent]);
const pick = async (menu: string, name: string) => {
  fireEvent.keyDown(screen.getByTestId(menu), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitemradio", { name: new RegExp(`^${name}`) }));
};

describe("words", () => {
  it("makes a post of them, shown to its writer as Checking until it is in, then says Posted with Undo", async () => {
    let answer: (id: string) => void = () => undefined;
    mocks.postWords.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    mount(<Mine />);
    const window_ = await openWindow();
    write(window_, "Adding this to our payroll engine.");
    send(window_);
    await waitFor(() => expect(screen.queryByTestId("repost-window")).toBeNull());
    expect(mine()).toEqual([[expect.stringMatching(/^pending-/), "Adding this to our payroll engine."]]);
    expect(await button(/^Repost, 5 reposts$/)).toHaveAttribute("aria-pressed", "false");
    expect(mocks.toggleRepost).not.toHaveBeenCalled();
    await waitFor(() => expect(mocks.postWords).toHaveBeenCalledWith({ clientId: expect.any(String), target: step, words: "Adding this to our payroll engine.", own: [], later: [] }, null));
    answer("post-1");
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith("Posted", { action: { label: "Undo", onClick: expect.any(Function) } }));
    expect(mine()).toEqual([["post-1", "Adding this to our payroll engine."]]);
  });

  it("deletes it on Undo and opens the window with everything back in it, as a new post", async () => {
    mount(<Mine />);
    const window_ = await openWindow();
    write(window_, "Two things to copy.");
    await pick("repost-what", "This session");
    send(window_);
    await waitFor(() => expect(mocks.toast).toHaveBeenCalled());
    const first = mocks.postWords.mock.calls[0];
    expect(first[0].target).toEqual({ kind: "session", buildId: CALCULATOR_ID, sessionKey: SESSION.engine });
    expect(first[1]).toBe(3);
    mocks.toast.mock.calls[0][1].action.onClick();
    const again = await screen.findByTestId("repost-window");
    expect(mocks.deleteOwnPost).toHaveBeenCalledWith("post-1");
    expect(mine()).toEqual([]);
    expect(within(again).getByRole("textbox")).toHaveValue("Two things to copy.");
    expect(screen.getByTestId("repost-what")).toHaveAccessibleName("What to repost: This session");
    send(again);
    await waitFor(() => expect(mocks.postWords).toHaveBeenCalledTimes(2));
    expect(mocks.postWords.mock.calls[1][0].clientId).not.toBe(first[0].clientId);
  });

  it("puts the words back when it doesn't go, and tries again as the same post", async () => {
    mocks.postWords.mockRejectedValueOnce(new Error("offline"));
    mount(<Mine />);
    const window_ = await openWindow();
    write(window_, "Worth copying.");
    send(window_);
    expect(await screen.findByTestId("repost-notice")).toHaveTextContent("Couldn't repost. Your words are still here.");
    const again = screen.getByTestId("repost-window");
    expect(within(again).getByRole("textbox")).toHaveValue("Worth copying.");
    expect(mine()).toEqual([]);
    send(again);
    await waitFor(() => expect(mocks.postWords).toHaveBeenCalledTimes(2));
    expect(mocks.postWords.mock.calls[1][0]).toEqual(mocks.postWords.mock.calls[0][0]);
  });

  it("says what the check found, and nothing is posted", async () => {
    mocks.postWords.mockRejectedValue(new PostCheckError("createRepost", ["Your post has an API key in it.", "Take it out, then post."], false));
    mount(<Mine />);
    const window_ = await openWindow();
    write(window_, "My key is in here");
    send(window_);
    const notice = await screen.findByTestId("repost-notice");
    expect(notice.textContent).toBe("Your post has an API key in it.\nTake it out, then post.");
    expect(within(screen.getByTestId("repost-window")).getByRole("textbox")).toHaveValue("My key is in here");
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it("asks before leaving, keeps a draft for the next time, and forgets it when it is discarded", async () => {
    mount();
    const window_ = await openWindow();
    write(window_, "Half a thought");
    fireEvent.click(within(window_).getByRole("button", { name: "Close" }));
    let asked = await screen.findByRole("alertdialog", { name: "Keep these words?" });
    expect(within(asked).getAllByRole("button").map((one) => one.textContent)).toEqual(["Keep draft", "Discard", "Continue writing"]);
    fireEvent.click(within(asked).getByRole("button", { name: "Continue writing" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    fireEvent.click(within(window_).getByRole("button", { name: "Close" }));
    asked = await screen.findByRole("alertdialog");
    fireEvent.click(within(asked).getByRole("button", { name: "Keep draft" }));
    await waitFor(() => expect(screen.queryByTestId("repost-window")).toBeNull());

    const back = await openWindow();
    expect(within(back).getByRole("textbox")).toHaveValue("Half a thought");
    // Nothing has changed since it was kept, so leaving asks nothing.
    fireEvent.click(within(back).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByTestId("repost-window")).toBeNull());

    const third = await openWindow();
    write(third, "Half a thought, changed");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Discard" }));
    expect(within(await openWindow()).getByRole("textbox")).toHaveValue("");
  });

  it("goes to a space through Start a post, with the words and the piece in it and nothing posted", async () => {
    mount();
    const window_ = await openWindow();
    write(window_, "How we do it\nAnd why");
    fireEvent.click(screen.getByText("Session 2 off"));
    await waitFor(() => expect(mocks.allowed).toHaveBeenCalled());
    fireEvent.keyDown(screen.getByTestId("repost-who"), { key: "Enter" });
    expect(await screen.findByRole("menuitemradio", { name: /^Apps and coding/ })).toHaveTextContent("Opens Start a post with this in it");
    fireEvent.click(screen.getByRole("menuitemradio", { name: /^Apps and coding/ }));
    await screen.findByText("Post it");
    expect(screen.queryByTestId("repost-window")).toBeNull();
    expect(mocks.posting.mock.calls[0][0]).toMatchObject({ kind: "post", draft: { kind: "discuss", body: "How we do it\nAnd why", spaceIds: ["s1"], attachments: [{ input: { kind: "step", buildId: CALCULATOR_ID, nodeId: STEP[9] } }, { input: ENGINE.input }] } });
    expect(mocks.postWords).not.toHaveBeenCalled();
    expect(readDraft("kit", step)).toMatchObject({ words: "How we do it\nAnd why", own: [{ input: ENGINE.input }] });
    fireEvent.click(screen.getByText("Post it"));
    expect(readDraft("kit", step)).toBeNull();
  });

  it("RP-05: work with no words is a post: each piece as readers will see it, where it is from over it, and once what stays private", async () => {
    mount(<Mine />);
    const window_ = await openWindow();
    expect(within(window_).getByRole("button", { name: "Attach work" })).toBe(screen.getByTestId("repost-attach"));
    fireEvent.click(screen.getByText("Session 2 off"));
    const piece = await screen.findByTestId("own-in-box");
    expect(await within(piece).findByTestId("own-session")).toHaveTextContent("Session 2Claude CodeThe engine");
    expect(piece).toHaveTextContent("From your draft Payroll engine · Snapshot of 24 Dec");
    expect(piece.querySelector("[inert]")).not.toBeNull();
    expect(screen.getByTestId("draft-stays-private")).toHaveTextContent("Readers get a copy. The rest of your draft stays private.");
    // It comes after what is reposted, and ticking it again takes it out.
    expect(window_.querySelector("[data-window-preview]")!.compareDocumentPosition(piece)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    fireEvent.click(screen.getByText("Session 2 on"));
    expect(screen.queryByTestId("own-in-box")).toBeNull();
    expect(screen.queryByTestId("draft-stays-private")).toBeNull();
    fireEvent.click(screen.getByText("Session 2 off"));
    await screen.findByTestId("own-session");
    send(window_);
    await waitFor(() => expect(mocks.postWords).toHaveBeenCalledWith({ clientId: expect.any(String), target: step, words: "", own: [{ input: ENGINE.input, name: "Session 2 · The engine" }], later: [] }, null));
    expect(mocks.toggleRepost).not.toHaveBeenCalled();
  });

  it("RP-05: posted work says its build and nothing of a draft; Remove takes it out and goes back to the words", async () => {
    mount();
    const window_ = await openWindow();
    fireEvent.click(screen.getByText("Posted step"));
    const piece = await screen.findByTestId("own-in-box");
    await waitFor(() => expect(piece).toHaveTextContent(`From your build ${calculator.title}`));
    expect(screen.queryByTestId("draft-stays-private")).toBeNull();
    fireEvent.click(within(piece).getByRole("button", { name: "Remove Step 6 · Check it" }));
    expect(screen.queryByTestId("own-in-box")).toBeNull();
    expect(document.activeElement).toBe(within(window_).getByRole("textbox"));
  });

  it("RP-05: leaving with work in it asks, a kept draft has it back, and Undo brings it back too", async () => {
    mount();
    fireEvent.click(await openWindow().then(() => screen.getByText("Session 2 off")));
    await screen.findByTestId("own-session");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(within(await screen.findByRole("alertdialog", { name: "Keep these words?" })).getByRole("button", { name: "Keep draft" }));
    await waitFor(() => expect(screen.queryByTestId("repost-window")).toBeNull());
    // What is kept names the piece. What is in it stays in the draft.
    expect(JSON.stringify({ ...window.localStorage })).not.toContain("Write it");
    send(await openWindow().then(async (back) => (await within(back).findByTestId("own-session"), back)));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalled());
    mocks.toast.mock.calls[0][1].action.onClick();
    expect(await within(await screen.findByTestId("repost-window")).findByTestId("own-session")).toBeInTheDocument();
  });

  it("RP-05: a piece that can't be copied says why where its tile would be, and what the database says is over the words", async () => {
    mocks.readOwn.mockRejectedValue(new PostError("attachmentPayload", "That session is too long to attach.", "BGWORK"));
    mount();
    await openWindow();
    fireEvent.click(screen.getByText("Session 2 off"));
    expect(await screen.findByText("That session is too long to attach.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove Session 2 · The engine" })).toBeInTheDocument();
  });

  it("offers no space for a build whose builder doesn't let others start posts from it", async () => {
    mocks.allowed.mockResolvedValue(false);
    mount();
    await openWindow();
    await waitFor(() => expect(mocks.allowed).toHaveBeenCalled());
    fireEvent.keyDown(screen.getByTestId("repost-who"), { key: "Enter" });
    expect((await screen.findAllByRole("menuitemradio")).map((one) => one.textContent)).toEqual(["FollowersIn Following and on your profile"]);
  });
});

describe("someone's words", () => {
  const priya = { id: "priya", handle: "priya", name: "Priya Shah", avatarUrl: null };
  const words = { state: "ok" as const, id: "p1", rootId: "p1", title: null, kind: null, body: "Constants with the tax year beside them.", createdAt: "2026-12-24T10:00:00Z", replyCount: 0, isRepost: true, author: priya };
  const original = { of: "step" as const, state: "ok" as const, buildId: CALCULATOR_ID, buildSlug: calculator.slug, buildTitle: calculator.title, postedAt: null, nodeId: STEP[9], sessionKey: null, seenSteps: null, snapshot: null, builder: { id: "amara", handle: "amara", name: "Amara Bennett", avatarUrl: null } };
  const post = { id: "p1", authorId: "priya", parentId: null, rootId: "p1", title: null, kind: null, body: words.body, createdAt: words.createdAt, updatedAt: words.createdAt, author: priya, attachments: [], spaces: [], tags: [], likeCount: 3, replyCount: 0, stillOpen: false, hiddenBy: null, hiddenReason: null, pinnedBy: null, pinnedAt: null, aboutBuildId: null, aboutNodeId: null };
  const pressedPost: RepostTarget = { kind: "post", postId: "p1" };

  function Open() {
    const reposts = useReposts();
    return <button onClick={() => reposts?.open({ target: pressedPost })}>Open it</button>;
  }

  it("shows their card, offers the step under it too, and stores theirs as the earlier post", async () => {
    mocks.readPressed.mockResolvedValue({ post, words, card: { earlier: [], original } });
    mount(<><Open /><Mine /></>);
    fireEvent.click(screen.getByText("Open it"));
    const window_ = await screen.findByTestId("repost-window");
    expect(await within(window_).findByTestId("words-card")).toHaveAccessibleName(/^Priya Shah: Constants/);
    expect(screen.getByTestId("repost-what")).toHaveAccessibleName("What to repost: Their post");
    write(window_, "Same here.");
    send(window_);
    await waitFor(() => expect(mocks.postWords).toHaveBeenCalledWith(expect.objectContaining({ target: pressedPost }), null));
    expect(document.querySelector('[aria-label="Mine"] li')).toHaveAttribute("data-original", "step");
  });

  it("keeps the words when what is reposted changes", async () => {
    mocks.readPressed.mockResolvedValue({ post, words, card: { earlier: [], original } });
    mount(<Open />);
    fireEvent.click(screen.getByText("Open it"));
    const window_ = await screen.findByTestId("repost-window");
    write(window_, "Only the step, please.");
    await within(window_).findByTestId("words-card");
    await pick("repost-what", "This step");
    expect(within(window_).queryByTestId("words-card")).toBeNull();
    expect(window_.querySelector('[data-window-preview="step"]')).toHaveTextContent(calculator.title);
    expect(within(window_).getByRole("textbox")).toHaveValue("Only the step, please.");
    send(window_);
    await waitFor(() => expect(mocks.postWords).toHaveBeenCalledWith(expect.objectContaining({ target: step }), null));
  });

  it("has nothing to choose for a post on its own", async () => {
    mocks.readPressed.mockResolvedValue({ post: { ...post, title: "Which rule comes first?", kind: "ask_for_help" }, words: { ...words, title: "Which rule comes first?", kind: "ask_for_help", isRepost: false }, card: null });
    mount(<Open />);
    fireEvent.click(screen.getByText("Open it"));
    const window_ = await screen.findByTestId("repost-window");
    expect(await within(window_).findByTestId("original-post")).toHaveTextContent("Which rule comes first?");
    expect(screen.queryByTestId("repost-what")).toBeNull();
    expect(mocks.listMySpaces).not.toHaveBeenCalled();
  });
});

describe("what a press can repost", () => {
  it("offers a step, its session and its build, each with what it is", () => {
    expect(scopesOf(step, view).map(({ name, line }) => [name, line])).toEqual([
      ["This step", expect.stringMatching(/^Step 4, /)],
      ["This session", expect.stringMatching(/^Session 3, \d+ steps$/)],
      ["Whole build", expect.stringMatching(/^\d+ sessions, \d+ steps$/)],
    ]);
  });
  it("offers a session its build, and a build only itself", () => {
    expect(scopesOf({ kind: "session", buildId: CALCULATOR_ID, sessionKey: SESSION.engine }, view).map((one) => one.name)).toEqual(["This session", "Whole build"]);
    expect(scopesOf({ kind: "build", buildId: CALCULATOR_ID }, view)).toHaveLength(1);
  });
  it("offers a post with words over a step all of them, and a post with none only itself", () => {
    expect(scopesOf({ kind: "post", postId: "p" }, view, step as never).map((one) => one.name)).toEqual(["Their post", "This step", "This session", "Whole build"]);
    expect(scopesOf({ kind: "post", postId: "p" }, view)).toEqual([{ target: { kind: "post", postId: "p" }, name: "This post", line: null }]);
  });
});

describe("a step edited while the window is open (RP-09)", () => {
  const words = () => screen.getByRole("textbox", { name: "Add your words" });
  const editTo = (rows: readonly unknown[]) => (read = readOf(rows));

  it("draws it again, says so, and keeps the words", async () => {
    mount();
    const window = await openWindow();
    fireEvent.change(words(), { target: { value: "Adding this to ours" } });
    expect(within(window).queryByTestId("repost-notice")).toBeNull();
    // A new place is not a change.
    editTo(ROWS.map((row) => (row.parent_id === null ? { ...row, position: row.position * 2 } : row)));
    fireEvent.change(words(), { target: { value: "Adding this to ours today" } });
    expect(within(window).queryByTestId("repost-notice")).toBeNull();
    editTo(ROWS.map((row) => (row.id === STEP[9] ? { ...row, title: "Write the engine again" } : row)));
    fireEvent.change(words(), { target: { value: "Adding this to ours today." } });
    expect(await within(window).findByTestId("repost-notice")).toHaveTextContent(/^This step changed\.$/);
    expect(window.querySelector('[data-window-preview="step"]')).toHaveTextContent("Write the engine again");
    expect(words()).toHaveValue("Adding this to ours today.");
    send(window);
    await waitFor(() => expect(mocks.postWords).toHaveBeenCalledTimes(1));
    expect(mocks.postWords.mock.calls[0][0].words).toBe("Adding this to ours today.");
  });

  it("can't be reposted once it has gone, and what holds it can", async () => {
    mount();
    const window = await openWindow();
    editTo(ROWS.filter((row) => row.id !== STEP[9]));
    fireEvent.change(words(), { target: { value: "x" } });
    expect(await within(window).findByTestId("original-gone")).toHaveTextContent("Step removed");
    const button = window.querySelector("[data-repost-send]")!;
    expect(button).toBeDisabled();
    fireEvent.keyDown(screen.getByTestId("repost-what"), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitemradio", { name: /^Whole build/ }));
    await waitFor(() => expect(button).not.toBeDisabled());
    expect(words()).toHaveValue("x");
  });
});
