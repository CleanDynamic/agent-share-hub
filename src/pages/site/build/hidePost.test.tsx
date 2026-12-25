// The build page's post hidden whole: its header hides it, Show post in the build's head brings it back, focus goes from the one to the
// other, and the group folds to its bar only where there is no Show post. The motion: one lift, one drop, and what stands below slid
// from its old place to its new one, never further than the window is tall.

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FOLD, FOLD_RISE } from "@/lib/build/buildMotion";
import { sessionGroups, buildSteps } from "@/lib/build/graph";
import { readerSteps } from "@/lib/build/readerSteps";
import type { Post } from "@/lib/build/thread";
import type { NodeTree } from "@/lib/build/types";
import { __resetMotionMediaCache, STANDARD } from "@/lib/theme/motion";

import { passes, stubAnimations, type Played } from "../compose/motionStub";
import type { BuildStepsView, BuildThreadView } from "./buildModel";
import { SHOW_POST_COPY, StepsList } from "./BuildSteps";
import { PostGroup } from "./PostGroup";
import { travel } from "./postMotion";
import { ReaderSelectionProvider } from "./readerSelection";

const posts: Post[] = [{ content: [{ type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "From a brief to a site" }] }] }, { content: [{ type: "paragraph", content: [{ type: "text", text: "The second post." }] }] }];
const thread: BuildThreadView = { posts, mediaById: new Map(), srcByPath: new Map(), published: null, build: { id: "b1", slug: "s", title: "T", rebuild_count: 0 }, engagement: { counts: { likes: 0, comments: 0 }, liked: false, saved: false } };

const tree = [{ id: "p", build_id: "b1", contributor_id: null, parent_id: null, position: 1, type: "prompt", title: null, note: null, payload: { text: "Build it.", session: "typed-a" }, source_ref: null, event_id: null, is_gap: false, created_at: "", updated_at: "", children: [] } as NodeTree];
const sessions = { "typed-a": { tool: "claude-code", date: "2026-10-12" } } as never;
const steps = { steps: readerSteps(tree, { sessions: [], excluded_models: [], sessions_meta: sessions }), results: [], need: [], counts: "1 session · 1 step", map: { groups: sessionGroups(buildSteps(tree), [], {}, sessions), files: [], tools: [], results: [] }, mapAvailable: true, onCopy: vi.fn(), resolveMedia: () => undefined, otherBody: () => null, focus: null } as unknown as BuildStepsView;

const mount = ({ phone = false, list = true }: { phone?: boolean; list?: boolean } = {}) =>
  render(
    <MemoryRouter>
      <ReaderSelectionProvider>
        <PostGroup thread={thread} phone={phone} />
        {list ? (
          <div data-testid="below">
            <StepsList view={steps} phone={phone} announce={() => undefined} />
          </div>
        ) : null}
      </ReaderSelectionProvider>
    </MemoryRouter>,
  );

const reduceMotion = (reduced: boolean) => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduced && query.includes("reduced-motion"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  __resetMotionMediaCache();
};
/** jsdom has no `DOMRect`. */
const rect = (x: number, y: number, width: number, height: number): DOMRect => ({ x, y, width, height, left: x, top: y, right: x + width, bottom: y + height, toJSON: () => null });
const group = () => screen.getByTestId("build-thread");
const place = () => screen.getByTestId("post-place");
const head = () => screen.getByTestId("post-group-head");
const show = () => screen.getByTestId("show-post");
/** Show post on its way out: a picture of it, not the button. */
const copy = () => document.querySelector<HTMLElement>("[data-show-post-copy]");
const of = (played: readonly Played[], element: Element, name?: string) => played.filter((entry) => entry.element === element && (!name || entry.options.id === `bm:${name}`));

let stub: ReturnType<typeof stubAnimations>;
beforeEach(() => {
  vi.useFakeTimers();
  stub = stubAnimations();
  reduceMotion(false);
});
afterEach(() => {
  cleanup();
  stub.restore();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  __resetMotionMediaCache();
  vi.restoreAllMocks();
});

describe.each([false, true])("the post hidden whole (phone: %s)", (phone) => {
  it("goes with its header, frame and space, and Show post stands before Expand all", async () => {
    mount({ phone });
    expect(screen.queryByTestId("show-post")).toBeNull();
    fireEvent.click(head());
    // From the press it takes no room and is out of reach, still painted while it rises away.
    expect(group().hasAttribute("inert")).toBe(true);
    expect(group().style.display).not.toBe("none");
    expect(place().style.height).toBe("0px");
    expect(place().style.marginBottom).toBe("-24px");
    expect(screen.queryByTestId("post-group-title")).toBeNull();
    expect(show().textContent).toBe(SHOW_POST_COPY);
    expect(show().nextElementSibling).toBe(screen.getByTestId("expand-all"));
    await passes(FOLD);
    expect(group().style.display).toBe("none");
    expect(screen.queryByTestId("post-press-again")).toBeNull();
  });

  it("comes back open, with the posts it left with", async () => {
    mount({ phone });
    const post = screen.getByText("The second post.");
    fireEvent.click(head());
    await passes(FOLD);
    fireEvent.click(show());
    expect(group().style.display).not.toBe("none");
    expect(group().hasAttribute("inert")).toBe(false);
    expect(place().style.height).toBe("");
    expect(head().getAttribute("aria-expanded")).toBe("true");
    expect(screen.queryByTestId("show-post")).toBeNull();
    expect(screen.getByText("The second post.")).toBe(post);
  });

  it("gives focus to Show post, then to the header, without scrolling the page", async () => {
    mount({ phone });
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    fireEvent.click(head());
    expect(document.activeElement).toBe(show());
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
    await passes(FOLD);
    expect(document.activeElement).toBe(show());
    fireEvent.click(show());
    expect(document.activeElement).toBe(head());
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
  });

  it("says what each button opens, and whether it is open", () => {
    mount({ phone });
    expect(head().getAttribute("aria-expanded")).toBe("true");
    expect(head().getAttribute("aria-controls")).toBe(screen.getByTestId("post-group-body").id);
    fireEvent.click(head());
    expect(head().getAttribute("aria-expanded")).toBe("false");
    expect(show().getAttribute("aria-expanded")).toBe("false");
    expect(show().getAttribute("aria-controls")).toBe(group().id);
    expect(show().hasAttribute("aria-pressed")).toBe(false);
  });

  it("changes at once with reduced motion", () => {
    reduceMotion(true);
    mount({ phone });
    fireEvent.click(head());
    expect(group().style.display).toBe("none");
    expect(document.activeElement).toBe(show());
    fireEvent.click(show());
    expect(group().style.display).not.toBe("none");
    expect(document.activeElement).toBe(head());
    expect(copy()).toBeNull();
    expect(stub.played).toEqual([]);
  });
});

describe("with no Show post on the page", () => {
  it("folds to today's bar, and opens from it", () => {
    mount({ list: false });
    fireEvent.click(head());
    expect(head().getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByTestId("post-group-title").textContent).toBe("From a brief to a site");
    expect(group().style.display).not.toBe("none");
    expect(group().hasAttribute("inert")).toBe(false);
    expect(place().style.height).toBe("");
    fireEvent.click(head());
    expect(head().getAttribute("aria-expanded")).toBe("true");
    expect(screen.queryByTestId("post-group-title")).toBeNull();
  });

  it("goes back to the bar when the build's list leaves the page with the post hidden", async () => {
    const page = (list: boolean) => (
      <MemoryRouter>
        <ReaderSelectionProvider>
          <PostGroup thread={thread} phone={false} />
          {list ? <StepsList view={steps} phone={false} announce={() => undefined} /> : null}
        </ReaderSelectionProvider>
      </MemoryRouter>
    );
    const { rerender } = render(page(true));
    fireEvent.click(head());
    await passes(FOLD);
    expect(group().style.display).toBe("none");
    rerender(page(false));
    expect(group().style.display).not.toBe("none");
    expect(screen.getByTestId("post-group-title").textContent).toBe("From a brief to a site");
    rerender(page(true));
    expect(group().style.display).toBe("none");
    expect(screen.getByTestId("show-post")).toBeTruthy();
  });
});

it("lasts for this visit: nothing is stored, and the next one opens with the post", async () => {
  const set = vi.spyOn(Storage.prototype, "setItem");
  const { unmount } = mount();
  fireEvent.click(head());
  await passes(FOLD);
  unmount();
  mount();
  expect(head().getAttribute("aria-expanded")).toBe("true");
  expect(set.mock.calls.filter(([key]) => /post|fold|hidden/i.test(key))).toEqual([]);
});

describe("the motion", () => {
  /** What stands below is drawn at 1000 with the post open and at 100 with it hidden, in a window 768 tall. */
  const layOut = (open: number, hidden: number) =>
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const at = (this as HTMLElement).dataset.testid;
      const shut = document.querySelector<HTMLElement>('[data-testid="post-place"]')?.style.height === "0px";
      if (at === "post-place" || at === "build-thread") return rect(0, 100, 800, shut && at === "post-place" ? 0 : open - 124);
      if (this.closest('[data-testid="below"]')) return rect(0, shut ? hidden : open, 800, 400);
      return rect(0, 0, 0, 0);
    });

  it("hides as one piece while what is below slides up into its place, in the fold's own time and easing", async () => {
    layOut(600, 100);
    mount();
    fireEvent.click(head());
    const [lift, ...more] = of(stub.played, group());
    expect(more).toEqual([]);
    expect(lift.keyframes).toEqual([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateY(-${FOLD_RISE}px)` }]);
    const [slide] = of(stub.played, screen.getByTestId("below"), "post-slide");
    expect(slide.keyframes).toEqual([{ transform: "translate(0px, 500px)" }, { transform: "translate(0px, 0px)" }]);
    const [fade] = of(stub.played, show());
    expect(fade.keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }]);
    // All three over the same 200ms, none of them later than the others.
    for (const { options } of [lift, slide, fade]) expect([options.duration, options.delay ?? 0, options.easing]).toEqual([FOLD, 0, STANDARD]);
    // Transforms and opacity alone; nothing inside the post moves by itself.
    for (const entry of stub.played) for (const frame of entry.keyframes) expect(Object.keys(frame).every((key) => key === "transform" || key === "opacity")).toBe(true);
    expect(stub.played.filter((entry) => group().contains(entry.element) && entry.element !== group())).toEqual([]);
  });

  it("shows as one piece from above, while what is below slides down", async () => {
    layOut(600, 100);
    mount();
    fireEvent.click(head());
    await passes(FOLD);
    stub.played.length = 0;
    fireEvent.click(show());
    const [drop, ...more] = of(stub.played, group());
    expect(more).toEqual([]);
    expect(drop.keyframes).toEqual([{ opacity: 0, transform: `translateY(-${FOLD_RISE}px)` }, { opacity: 1, transform: "none" }]);
    expect(of(stub.played, screen.getByTestId("below"), "post-slide")[0].keyframes[0]).toEqual({ transform: "translate(0px, -500px)" });
    expect(stub.played.filter((entry) => group().contains(entry.element) && entry.element !== group())).toEqual([]);
  });

  it("fades Show post out where it stood, as it faded in, with the button out of the page from the first frame", async () => {
    layOut(600, 100);
    mount();
    const bar = screen.getByTestId("steps-meta").parentElement as HTMLElement;
    fireEvent.click(head());
    await passes(FOLD);
    expect(copy()).toBeNull();
    stub.played.length = 0;
    fireEvent.click(show());
    expect(screen.queryByTestId("show-post")).toBeNull();
    const held = copy() as HTMLElement;
    expect(held.textContent).toBe(SHOW_POST_COPY);
    expect(held.parentElement).toBe(bar);
    expect(held.style.position).toBe("absolute");
    // Out of reach: of the pointer, the keyboard and a screen reader. It answers to no name the button has.
    expect(held.hasAttribute("inert")).toBe(true);
    expect(held.getAttribute("aria-hidden")).toBe("true");
    expect(held.style.pointerEvents).toBe("none");
    expect(held.tabIndex).toBe(-1);
    for (const name of ["id", "aria-controls", "aria-expanded"]) expect(held.hasAttribute(name), name).toBe(false);
    expect(document.activeElement).toBe(head());
    const [fade, ...more] = of(stub.played, held);
    expect(more).toEqual([]);
    expect(fade.keyframes).toEqual([{ opacity: 1 }, { opacity: 0 }]);
    expect([fade.options.duration, fade.options.delay ?? 0, fade.options.easing]).toEqual([FOLD, 0, STANDARD]);
    await passes(FOLD);
    expect(copy()).toBeNull();
    expect(bar.style.position).toBe("");
  });

  it("pressed again halfway, Show post turns round from the opacity it has reached, each way", async () => {
    layOut(600, 100);
    mount();
    // jsdom plays nothing, so what is drawn halfway is said here.
    let reached = "0.4";
    const read = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
      const style = read(element, pseudo);
      const own = (element as HTMLElement).dataset.testid === "show-post" || (element as HTMLElement).hasAttribute("data-show-post-copy");
      return own ? new Proxy(style, { get: (from, key) => (key === "opacity" ? reached : Reflect.get(from, key)) }) : style;
    });
    fireEvent.click(head());
    await passes(FOLD / 2);
    fireEvent.click(show());
    const first = copy() as HTMLElement;
    expect(of(stub.played, first)[0].keyframes).toEqual([{ opacity: 0.4 }, { opacity: 0 }]);
    await passes(FOLD / 2);
    reached = "0.1";
    fireEvent.click(head());
    expect(first.isConnected).toBe(false);
    expect(copy()).toBeNull();
    expect(of(stub.played, show())[0].keyframes).toEqual([{ opacity: 0.1 }, { opacity: 1 }]);
    await passes(FOLD * 2);
    expect(group().style.display).toBe("none");
    expect(stub.played.every((entry) => entry.finished || entry.cancelled || !entry.element.isConnected)).toBe(true);
  });

  it("starts the slide no more than one window away, however long the post", () => {
    layOut(9000, 100);
    mount();
    fireEvent.click(head());
    expect(of(stub.played, screen.getByTestId("below"), "post-slide")[0].keyframes[0]).toEqual({ transform: `translate(0px, ${window.innerHeight}px)` });
  });

  it("pressed again halfway, turns round without waiting, and ends open with nothing held", async () => {
    layOut(600, 100);
    mount();
    fireEvent.click(head());
    await passes(FOLD / 2);
    // The second press can land on the header's own spot, where the build has not come up yet.
    fireEvent.click(screen.getByTestId("post-press-again"));
    expect(head().getAttribute("aria-expanded")).toBe("true");
    expect(of(stub.played, group(), "lift")[0].cancelled).toBe(true);
    expect(of(stub.played, group(), "drop")).toHaveLength(1);
    await passes(FOLD * 2);
    expect(group().style.display).not.toBe("none");
    expect(group().hasAttribute("inert")).toBe(false);
    expect(document.documentElement.style.overflowAnchor).toBeFalsy();
    expect(stub.played.every((entry) => entry.finished || entry.cancelled)).toBe(true);
  });
});

describe("travel: how far a box slides", () => {
  it("goes the whole way within a window's height", () => {
    expect(travel(600, 100, 800)).toEqual({ from: 500, to: 0 });
    expect(travel(100, 600, 800)).toEqual({ from: -500, to: 0 });
  });
  it("comes up from one window away at most, and goes down out of the window from where it was", () => {
    expect(travel(4000, 100, 800)).toEqual({ from: 800, to: 0 });
    const down = travel(100, 4000, 800);
    expect(down.from).toBe(-3900);
    expect(down.to - down.from).toBe(800);
  });
  it("lands from one window above when its place is in view", () => {
    expect(travel(-2000, 100, 800)).toEqual({ from: -800, to: 0 });
  });
});
