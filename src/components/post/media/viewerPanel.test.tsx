// VW-01 Part 2: the one panel and the one phone block: the four zones in order, the comment box above the comments, every action an
// icon with its name, and a decision in place of the pills.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { rows } from "@/components/build/stepViewer/testing";
import { Comments } from "@/components/social/Comments";

import { ViewerBlock } from "./ViewerBlock";
import { ViewerPanel } from "./ViewerPanel";
import type { ViewerAction, ViewerItemDescription } from "./viewerItem";
import { BLOCK, PANEL } from "./viewerRecipe";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: true, user: { id: "a-reader" } }) }));
vi.mock("@/hooks/useBuildComments", async (original) => ({
  ...(await original<typeof import("@/hooks/useBuildComments")>()),
  useCommentPages: () => ({ data: { pages: [{ rows, workAvailable: true }] }, isPending: false, isLoading: false, isError: false, hasNextPage: false }),
}));
afterEach(cleanup);

const build = { id: "a-build", slug: "a-build" };
const go = vi.fn();
const item: ViewerItemDescription = {
  context: { badge: "14", words: "From Step 14 · Build the desk", to: { href: "#node-14", onGo: go } },
  title: "Inheritance tax desk calculator",
  meta: "Amara Bennett · 2 Dec · picture 1 of 4",
  story: {
    text: <p>A desk calculator.</p>,
    rows: [{ label: "Made", value: "src/engine/iht.ts" }],
    list: [
      { key: "a", badge: "6", words: "Changed the taper", current: true },
      { key: "b", badge: null, words: "Added a check", current: false, onPress: go },
    ],
  },
};
const press = vi.fn();
const actions: ViewerAction[] = [
  { key: "one", label: "Rebuild", icon: "rebuild", count: 1, noun: ["rebuild", "rebuilds"], onPress: press },
  { key: "two", label: "Unlike", icon: "heartf", count: 2, noun: ["like", "likes"], pressed: true, onPress: press },
  { key: "three", label: "Save", icon: "save", count: 0, onPress: press },
  { key: "four", label: "Share", icon: "share", onPress: press },
];
const NAMES = ["Rebuild, 1 rebuild", "Unlike, 2 likes", "Save", "Share"];

const draw = (ui: ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  ).container;
const inOrder = (parts: readonly Element[]) => parts.slice(1).every((part, at) => Boolean(parts[at].compareDocumentPosition(part) & Node.DOCUMENT_POSITION_FOLLOWING));
const expectIcons = (group: HTMLElement) => {
  const buttons = within(group).getAllByRole("button");
  expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual(NAMES);
  expect(buttons.map((button) => button.title)).toEqual(NAMES);
  // An icon, and a count when there is one: never a word.
  expect(buttons.map((button) => button.textContent)).toEqual(["1", "2", "", ""]);
  expect(buttons[1].getAttribute("aria-pressed")).toBe("true");
};

describe("ViewerPanel", () => {
  const panel = () => draw(<ViewerPanel index={0} count={1} describe={() => item} actions={actions} conversation={<Comments id="c" build={build} request={null} inViewer />} />);

  it("draws the four zones in order: what it is, its story, what you can do, the conversation", () => {
    const at = panel();
    expect([...at.querySelectorAll("[data-viewer-zone]")].map((zone) => zone.getAttribute("data-viewer-zone"))).toEqual(["identity", "story", "actions", "conversation"]);
    const identity = at.querySelector<HTMLElement>('[data-viewer-zone="identity"]')!;
    const title = within(identity).getByRole("heading", { name: item.title! });
    expect(inOrder([identity.querySelector("[data-viewer-context]")!, title, identity.querySelector("[data-viewer-meta]")!])).toBe(true);
    expect(title.style.fontSize).toBe(`${PANEL.identity.titleSize}px`);
    expect(inOrder([at.querySelector("[data-viewer-caption]")!, at.querySelector("[data-viewer-rows]")!, at.querySelector("[data-viewer-list]")!])).toBe(true);
  });

  it("puts the comment box under the count and above the comments", () => {
    const zone = panel().querySelector<HTMLElement>('[data-viewer-zone="conversation"]')!;
    const rows = within(zone).getAllByTestId("comment");
    const heading = within(zone).getAllByRole("heading")[0];
    expect(heading.textContent).toMatch(/^\d+ comments$/);
    expect(heading.style.fontSize).toBe(`${PANEL.conversation.headingSize}px`);
    expect(inOrder([heading, zone.querySelector("[data-comment-box]")!, rows[0]])).toBe(true);
  });

  it("names every action, in its label and its tooltip, and draws only its icon and count", () => {
    const group = within(panel()).getByRole("group", { name: "Actions" });
    expectIcons(group);
    expect(group.style.gridTemplateColumns).toBe("repeat(4, minmax(0, 1fr))");
    fireEvent.click(within(group).getByRole("button", { name: "Share" }));
    expect(press).toHaveBeenCalledTimes(1);
  });

  it("goes where the context line names, and marks the current line of a list", () => {
    const at = panel();
    fireEvent.click(within(at).getByRole("link", { name: "From Step 14 · Build the desk" }));
    expect(go).toHaveBeenCalledTimes(1);
    expect(at.querySelector("[aria-current]")!.textContent).toContain("Changed the taper");
    expect(within(at).getByRole("button", { name: "Added a check" })).toBeTruthy();
  });

  it("draws no zone with nothing in it", () => {
    const at = draw(<ViewerPanel index={0} count={1} describe={() => ({ context: null, title: "Only a title", meta: null })} actions={[]} />);
    expect([...at.querySelectorAll("[data-viewer-zone]")].map((zone) => zone.getAttribute("data-viewer-zone"))).toEqual(["identity"]);
  });
});

describe("ViewerBlock", () => {
  it("reads down: the context, the title, the meta line, two lines of words, the pills; the box is at the foot", () => {
    const at = draw(<ViewerBlock item={item} pills={actions} box={{ build }} current />);
    const block = at.querySelector<HTMLElement>("[data-viewer-block]")!;
    const pills = within(block).getByRole("group", { name: "Actions" });
    expect(inOrder([block.querySelector("[data-viewer-context]")!, within(block).getByRole("heading"), block.querySelector("[data-viewer-meta]")!, block.querySelector("[data-viewer-caption]")!, pills, at.querySelector("[data-viewer-foot]")!])).toBe(true);
    expectIcons(pills);
    expect(within(pills).getAllByRole("button")[0].style.height).toBe(`${BLOCK.pills.height}px`);
    // The rows and the list are the panel's.
    expect(block.querySelector("[data-viewer-rows], [data-viewer-list]")).toBeNull();
    expect(within(at.querySelector<HTMLElement>("[data-viewer-foot]")!).getByRole("textbox", { name: "Add a comment" })).toBeTruthy();
  });

  it("takes a decision in place of the pills", () => {
    const at = draw(<ViewerBlock item={item} pills={actions} decision={<button type="button">Use this</button>} current />);
    expect(screen.getByRole("button", { name: "Use this" })).toBeTruthy();
    expect(within(at).queryByRole("group", { name: "Actions" })).toBeNull();
    expect(at.querySelector("[data-viewer-foot]")).toBeNull();
  });
});
