// CS-03: the post group on its own, with no Show post on the page: open by default at every width, folds to its bar with the keyboard,
// reads "Post · <first heading>" folded, keeps its references' colours and links. Hidden whole: `hidePost.test.tsx`.

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LINKS_S2, linksBuild, linksPost } from "@/dev/fixtures/postLinks";
import { refGroups, refLookup } from "@/lib/build/postRefs";
import { splitThread, type Post } from "@/lib/build/thread";

import type { BuildThreadView } from "./buildModel";
import { PostGroup, postTitleOf } from "./PostGroup";

const word = (text: string) => ({ type: "text" as const, text });
const posts: Post[] = [
  { content: [{ type: "paragraph", content: [word("A line before any heading.")] }, { type: "heading", attrs: { level: 1 }, content: [word("From a brief to a site")] }] },
  { content: [{ type: "paragraph", content: [word("The second post.")] }] },
];

const view = (over: Partial<BuildThreadView> = {}): BuildThreadView => ({
  posts,
  mediaById: new Map(),
  srcByPath: new Map(),
  published: null,
  build: { id: "b1", slug: "s", title: "T", rebuild_count: 0 },
  engagement: { counts: { likes: 0, comments: 0 }, liked: false, saved: false },
  ...over,
});

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(() => cleanup());

describe("the post group", () => {
  it("opens by default with every post and no Show more row, and says '2 posts'", () => {
    render(<PostGroup thread={view()} phone={false} />);
    const head = screen.getByTestId("post-group-head");
    expect(head.getAttribute("aria-expanded")).toBe("true");
    expect(head.getAttribute("aria-controls")).toBe(screen.getByTestId("post-group-body").id);
    expect(screen.getByTestId("post-group-label").textContent).toBe("Post");
    expect(screen.getByTestId("post-group-count").textContent).toBe("2 posts");
    expect(screen.getByText("The second post.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /show more|show less/i })).toBeNull();
    expect(screen.getByTestId("build-thread").querySelector('[data-thread-mode="open"]')).not.toBeNull();
  });

  it("folds on a click, reads 'Post · <first heading>' and hides the body from the page", () => {
    render(<PostGroup thread={view()} phone={false} />);
    const head = screen.getByTestId("post-group-head");
    fireEvent.click(head);
    expect(head.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByTestId("post-group-label").textContent).toBe("Post ·");
    expect(screen.getByTestId("post-group-title").textContent).toBe("From a brief to a site");
    expect((screen.getByTestId("post-group-body").firstElementChild as HTMLElement).style.visibility).toBe("hidden"); // out of the tab order and the reading order
    expect(screen.getByTestId("post-group-body").style.gridTemplateRows).toBe("0fr");
    fireEvent.click(head);
    expect(head.getAttribute("aria-expanded")).toBe("true");
    expect(screen.queryByTestId("post-group-title")).toBeNull();
  });

  it("is a native button, so Enter and Space fold it", () => {
    render(<PostGroup thread={view()} phone={false} />);
    const head = screen.getByTestId("post-group-head");
    expect(head.tagName).toBe("BUTTON");
    expect(head.getAttribute("type")).toBe("button");
  });

  it("opens with the page at every width, and keeps nothing in storage", () => {
    const set = vi.spyOn(Storage.prototype, "setItem");
    const get = vi.spyOn(Storage.prototype, "getItem");
    for (const phone of [false, true]) {
      const { unmount } = render(<PostGroup thread={view()} phone={phone} />);
      const head = screen.getByTestId("post-group-head");
      expect(head.getAttribute("aria-expanded")).toBe("true");
      fireEvent.click(head);
      expect(head.getAttribute("aria-expanded")).toBe("false");
      unmount();
      // A fold lasts for this visit: the next one opens again.
      render(<PostGroup thread={view()} phone={phone} />);
      expect(screen.getByTestId("post-group-head").getAttribute("aria-expanded")).toBe("true");
      cleanup();
    }
    expect(set).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
    set.mockRestore();
    get.mockRestore();
  });

  it("draws nothing for a build with no posts", () => {
    const { container } = render(<PostGroup thread={view({ posts: [] })} phone={false} />);
    expect(container.firstChild).toBeNull();
  });

  it("takes its title from the first heading, else the first line", () => {
    expect(postTitleOf(posts)).toBe("From a brief to a site");
    expect(postTitleOf([posts[1]])).toBe("The second post.");
    expect(postTitleOf([])).toBe("");
  });

  it("keeps a reference's link to the piece it names", () => {
    const build = linksBuild();
    const lookup = refLookup(refGroups({ steps: build.steps, groups: build.groups }));
    const onGo = vi.fn();
    render(<PostGroup thread={view({ posts: splitThread(linksPost), refs: { lookup, onGo } })} phone={false} />);
    const group = screen.getByTestId("build-thread");
    const link = group.querySelector(`[data-ref="session:${LINKS_S2}"]`) as HTMLElement;
    expect(link).not.toBeNull();
    fireEvent.click(link);
    expect(onGo).toHaveBeenCalledWith(`session:${LINKS_S2}`, expect.any(HTMLElement));
  });
});
