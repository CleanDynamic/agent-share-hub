// RP-03: the window, the Repost button's two states, and what happens when a repost doesn't go.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { calculator, CALCULATOR_ID, NODES, SESSION, STEP } from "@/dev/fixtures/reposts";
import { nestNodes } from "@/lib/build/nodes";
import type { NodeTree } from "@/lib/build/types";
import { PostError } from "@/lib/openbuilds/types";
import { forgetReposts, learnReposts } from "@/lib/reposts/live";
import { scopesOf } from "@/lib/reposts/scopes";
import type { RepostTarget } from "@/lib/reposts/types";
import { readerViewOf } from "@/pages/site/build/readerView";

const mocks = vi.hoisted(() => ({ toggleRepost: vi.fn(), toast: vi.fn(), repostState: vi.fn(), auth: { user: { id: "kit" } as { id: string } | null, isLoggedIn: true } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => mocks.auth }));
vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));
vi.mock("./repostWrites", async () => ({ toast: mocks.toast, toggleRepost: mocks.toggleRepost, sayOf: (await vi.importActual<typeof import("@/lib/reposts/say")>("@/lib/reposts/say")).sayOf }));
vi.mock("@/lib/reposts/reads", async (original) => ({ ...(await original<object>()), repostState: mocks.repostState }));

const view = readerViewOf(calculator as never, nestNodes(NODES.filter((row) => row.build_id === CALCULATOR_ID) as never) as NodeTree[], new Map());
vi.mock("@/components/build/useBuildReader", () => ({ useBuildReader: (slug: string | null, on = true) => (slug && on ? { state: "found", published: true, view, build: { id: CALCULATOR_ID, slug, title: calculator.title, builderId: "amara", builder: "amara", builderName: "Amara Bennett" } } : { state: "missing", published: false, view: null, build: null }) }));
vi.mock("@/lib/reposts/builds", () => ({ readBuildFacts: async () => ({ build: calculator, sessions: 8, steps: 15 }) }));

import { TopicEngagementRow } from "@/components/social/EngagementRow";

import { RepostProvider } from "./RepostProvider";
import { useRepostActions } from "./useRepostActions";

const step: RepostTarget = { kind: "step", buildId: CALCULATOR_ID, nodeId: STEP[9] };
const THINGS = [{ target: step, slug: calculator.slug }];

function Row() {
  const repost = useRepostActions(THINGS);
  return <TopicEngagementRow replies={0} onReply={() => undefined} copy={() => undefined} repost={repost(step)} />;
}
const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/?tab=following"]}>
        <RepostProvider>
          <Row />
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
  mocks.auth = { user: { id: "kit" }, isLoggedIn: true };
  mocks.repostState.mockResolvedValue(new Map([[`step:${STEP[9]}`, { on: false, count: 4 }]]));
  mocks.toggleRepost.mockResolvedValue(true);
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
    // RP-03 has no text box.
    expect(window.querySelector("textarea")).toBeNull();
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
    await waitFor(() => expect(window.querySelector("[data-repost-send]")).toHaveFocus());
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(pressed).toHaveFocus());
  });

  it("asks a reader who is signed out to sign in", async () => {
    mocks.auth = { user: null, isLoggedIn: false };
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
