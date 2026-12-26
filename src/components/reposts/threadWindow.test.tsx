// RP-06 Parts 1 and 5: a thread written in the window, and deleting one's own.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { forgetReposts, learnReposts } from "@/lib/reposts/live";
import type { RepostTarget } from "@/lib/reposts/types";

const mocks = vi.hoisted(() => ({ toast: vi.fn(), postWords: vi.fn(), deleteOwnPost: vi.fn(), removeMyWork: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "kit" }, profile: { username: "kit", display_name: "Kit Ward", avatar_url: null }, isLoggedIn: true }) }));
vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));
vi.mock("./repostWrites", async (original) => ({ ...(await original<object>()), toast: mocks.toast, postWords: mocks.postWords, deleteOwnPost: mocks.deleteOwnPost, removeMyWork: mocks.removeMyWork }));
vi.mock("@/lib/reposts/posts", () => ({ readPressed: vi.fn(async () => null) }));
vi.mock("@/lib/openbuilds/spaces", async (original) => ({ ...(await original<object>()), listMySpaces: vi.fn(async () => []) }));
vi.mock("@/lib/reposts/reads", async (original) => ({ ...(await original<object>()), repostState: vi.fn(async () => new Map()) }));
vi.mock("@/components/build/useBuildReader", () => ({ useBuildReader: () => ({ state: "loading", published: false, view: null, build: null }) }));

import { RepostProvider } from "./RepostProvider";
import { useReposts, type OwnPost } from "./repostsContext";

const step: RepostTarget = { kind: "step", buildId: "b1", nodeId: "n4" };
function Page({ own }: { own: OwnPost }) {
  const { open, remove, removeWork } = useReposts();
  return (
    <>
      <button onClick={() => open({ target: step })}>Open</button>
      <button onClick={() => remove(own)}>Remove it</button>
      <button onClick={() => removeWork({ id: "p9", positions: [0, 2] })}>Take it out</button>
    </>
  );
}
const mount = (own: OwnPost = { id: "p2", thread: false, about: null }) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <RepostProvider>
          <Page own={own} />
        </RepostProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
const open = async () => {
  mount();
  fireEvent.click(screen.getByText("Open"));
  return screen.findByTestId("repost-window");
};
const box = (window: HTMLElement, name: string) => within(window).getByRole("textbox", { name });
const type = (node: HTMLElement, value: string) => fireEvent.change(node, { target: { value } });

beforeAll(() => Promise.all([import("./RepostWindow"), import("./AskOnce")]), 30_000);
beforeEach(() => {
  learnReposts(true);
  window.localStorage.clear();
  mocks.postWords.mockResolvedValue("post-1");
  mocks.deleteOwnPost.mockResolvedValue("deleted");
});
afterEach(() => (cleanup(), forgetReposts(), vi.clearAllMocks()));

describe("a thread in the window", () => {
  it("offers another post once the last has something in it, moves to it, and sends them all as one", async () => {
    const window = await open();
    expect(within(window).queryByTestId("add-post")).toBeNull();
    type(box(window, "Add your words"), "One");
    fireEvent.click(within(window).getByTestId("add-post"));
    await waitFor(() => expect(box(window, "Post 2")).toHaveFocus());
    expect(within(window).queryByTestId("add-post")).toBeNull();
    type(box(window, "Post 2"), "Two");
    fireEvent.click(within(window).getByTestId("add-post"));
    // The third is left empty: it isn't sent.
    fireEvent.click(window.querySelector("[data-repost-send]")!);
    await waitFor(() => expect(mocks.postWords).toHaveBeenCalledOnce());
    const sent = mocks.postWords.mock.calls[0][0];
    expect([sent.words, ...sent.later.map((one: { words: string }) => one.words)].filter(Boolean)).toEqual(["One", "Two"]);
  });

  it("takes a later post out by its number, and the first has no way out", async () => {
    const window = await open();
    type(box(window, "Add your words"), "One");
    for (const [n, words] of [[2, "Two"], [3, "Three"]] as const) {
      fireEvent.click(within(window).getByTestId("add-post"));
      type(await within(window).findByRole("textbox", { name: `Post ${n}` }), words);
    }
    expect(within(window).queryByRole("button", { name: "Remove post 1" })).toBeNull();
    fireEvent.click(within(window).getByRole("button", { name: "Remove post 2" }));
    expect(box(window, "Post 2")).toHaveValue("Three");
    expect(within(window).queryByRole("textbox", { name: "Post 3" })).toBeNull();
  });

  it("stops at ten", async () => {
    const window = await open();
    type(box(window, "Add your words"), "1");
    for (let n = 2; n <= 10; n++) {
      fireEvent.click(within(window).getByTestId("add-post"));
      type(await within(window).findByRole("textbox", { name: `Post ${n}` }), String(n));
    }
    expect(within(window).queryByTestId("add-post")).toBeNull();
  });
});

describe("deleting", () => {
  it("asks once and says what stays; Cancel changes nothing", async () => {
    mount({ id: "p1", thread: true, about: step });
    fireEvent.click(screen.getByText("Remove it"));
    const ask = await screen.findByRole("alertdialog");
    expect(ask).toHaveTextContent("Delete this thread?");
    expect(ask).toHaveTextContent("Other people's replies stay.");
    fireEvent.click(within(ask).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(mocks.deleteOwnPost).not.toHaveBeenCalled();
  });

  it("deletes the one post and says so; a failure says that", async () => {
    mount();
    fireEvent.click(screen.getByText("Remove it"));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith("Post deleted.", undefined));
    expect(mocks.deleteOwnPost).toHaveBeenCalledWith("p2");
    mocks.deleteOwnPost.mockRejectedValue(new Error("offline"));
    fireEvent.click(screen.getByText("Remove it"));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(mocks.toast).toHaveBeenLastCalledWith("Couldn't delete. Try again.", undefined));
  });
});

describe("taking the reader's work out of a post (RP-09)", () => {
  const press = async (name: string) => {
    fireEvent.click(screen.getByText("Take it out"));
    const ask = await screen.findByRole("alertdialog");
    expect(ask).toHaveTextContent("Remove your work from this post?");
    expect(ask).toHaveTextContent("The words stay. You can't put it back in this post.");
    fireEvent.click(within(ask).getByRole("button", { name }));
  };

  it("asks once, and takes out every piece of theirs, one after another", async () => {
    mocks.removeMyWork.mockResolvedValue(undefined);
    mount();
    await press("Cancel");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(mocks.removeMyWork).not.toHaveBeenCalled();
    await press("Remove");
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith("Your work is out of that post.", undefined));
    expect(mocks.removeMyWork.mock.calls).toEqual([["p9", 0], ["p9", 2]]);
  });

  it("says so when it doesn't go", async () => {
    mocks.removeMyWork.mockRejectedValue(new Error("offline"));
    mount();
    await press("Remove");
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith("Couldn't remove your work. Try again.", undefined));
  });
});
