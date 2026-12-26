// ST-02: the step viewer on the phone: its numbers come from the recipe; Up, Down and Escape; the sheet's focus; a count of 0 is not drawn; the Result is the build's.
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BLOCK, STEP as RECIPE } from "@/components/post/media/viewerRecipe";

import { N, STEP, counts, mountViewer, namesStep, numberOf, rows, width } from "./testing";

const me = vi.hoisted(() => ({ id: "a-reader" as string | null }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: me.id !== null, user: me.id ? { id: me.id } : null }) }));
vi.mock("@/lib/theme/motion", async (original) => ({ ...(await original<typeof import("@/lib/theme/motion")>()), prefersReducedMotion: () => true }));
vi.mock("@/hooks/useSavedPieces", () => ({ useSavedPieces: () => ({ isSaved: () => false, toggle: () => undefined }) }));
vi.mock("@/hooks/useBuildComments", async (original) => ({
  ...(await original<typeof import("@/hooks/useBuildComments")>()),
  useCommentPages: () => ({ data: { pages: [{ rows, workAvailable: true }] }, isPending: false, isLoading: false, isError: false, hasNextPage: false }),
  usePartCommentCounts: () => ({ data: counts() }),
}));

beforeEach(() => {
  width(390);
  me.id = "a-reader";
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(async () => {
  cleanup();
  // A dialog hands its focus back a moment after it goes.
  await new Promise((done) => setTimeout(done, 0));
  delete (window as { matchMedia?: unknown }).matchMedia;
});

const open = (id?: string, over?: Parameters<typeof mountViewer>[1]) => {
  mountViewer(id, over);
  const card = screen.getByText("the card");
  card.focus();
  fireEvent.click(card);
  return screen.getByTestId("step-viewer");
};
const at = (viewer: HTMLElement) => viewer.querySelector("[data-viewer-current]")!;
/** The item on screen: its neighbours are drawn too, and inert. */
const now = (viewer: HTMLElement) => viewer.querySelector<HTMLElement>("section[data-viewer-index]:not([inert])")!;

describe("the step viewer on the phone", () => {
  it("opens on the step, with the card, the block and the pills at the recipe's sizes", () => {
    const viewer = open();
    expect(viewer.dataset.viewerShape).toBe("phone");
    expect(at(viewer).getAttribute("data-step-id")).toBe(STEP);
    const item = now(viewer);
    expect(item.style.paddingTop).toBe(`${RECIPE.phoneCard.top}px`);
    const card = item.querySelector<HTMLElement>("[data-step-card]")!;
    expect(card.style.padding).toBe(`${RECIPE.phoneCard.padding}px ${RECIPE.phoneCard.padding}px`);
    expect(card.style.borderRadius).toBe(`${RECIPE.phoneCard.radius}px`);
    const words = card.querySelector<HTMLElement>("[data-step-words]")!;
    expect(words.style.fontSize).toBe(`${RECIPE.phoneCard.textSize}px`);
    expect(words.style.lineHeight).toBe(`${RECIPE.phoneCard.textLine}px`);
    const block = item.querySelector<HTMLElement>("[data-viewer-block]")!;
    expect(block.style.marginTop).toBe(`${BLOCK.itemAbove}px`);
    expect(block.style.gap).toBe(`${BLOCK.gap}px`);
    expect(within(block).getByText("Write the engine from the rules table").style.fontSize).toBe(`${BLOCK.titleSize}px`);
    expect(within(item).getByPlaceholderText(`Comment on Step ${numberOf(STEP)}`)).toBeTruthy();
  });

  it("says the step's title once, and never in the card", () => {
    const viewer = open();
    const card = now(viewer).querySelector<HTMLElement>("[data-step-card]")!;
    expect(within(card).queryByText("Write the engine from the rules table")).toBeNull();
    expect(within(now(viewer)).getAllByText("Write the engine from the rules table")).toHaveLength(1);
  });

  it("draws the whole prompt with its Response under it", () => {
    const viewer = open();
    const card = now(viewer).querySelector<HTMLElement>("[data-step-card]")!;
    expect(card.querySelector("[data-step-words]")!.textContent).toMatch(/^In iht-engine, write .*five estates in full\.$/s);
    expect(within(card).getByTestId("step-response").textContent).toMatch(/^Response.*238 estates/s);
  });

  it("moves with Up and Down, and Escape closes with focus back on what was pressed", async () => {
    const viewer = open();
    const from = Number(at(viewer).getAttribute("data-viewer-current"));
    // Where focus is, not where a test would like it: the viewer takes it as it opens.
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(at(viewer).getAttribute("data-viewer-current")).toBe(String(from + 1));
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    expect(at(viewer).getAttribute("data-viewer-current")).toBe(String(from - 1));
    fireEvent.keyDown(viewer, { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("step-viewer")).toBeNull());
    expect(document.activeElement).toBe(screen.getByText("the card"));
  });

  it("says its place, title, day and length, and its pills; what it takes in and gives is the panel's", () => {
    const viewer = open();
    const block = now(viewer).querySelector<HTMLElement>("[data-viewer-block]")!;
    expect(block.querySelector("[data-viewer-context]")!.textContent).toMatch(/Step \d+ of \d+ · Session 3 · Claude Code$/);
    expect(block.querySelector("[data-viewer-meta]")!.textContent).toMatch(/^25 Nov · \d+ words$/);
    expect(within(within(block).getByRole("group", { name: "Actions" })).getAllByRole("button").map((button) => button.dataset.testid)).toEqual(["step-comment", "step-suggest", "step-copy", "step-save"]);
    expect(block.querySelector("[data-step-piece]")).toBeNull();
  });

  it("opened on a piece inside a step, shows its step with the piece's window above", async () => {
    const viewer = open(N[10]);
    expect(at(viewer).getAttribute("data-step-id")).toBe(STEP);
    expect((await screen.findByTestId("part-window")).textContent).toContain("src/engine/iht.ts");
  });

  it("draws a count on its pill, says it in its name, and does not draw a 0", () => {
    const viewer = open();
    const suggest = within(now(viewer)).getByTestId("step-suggest");
    expect(suggest.getAttribute("aria-label")).toBe("Suggest an edit, 1 suggestion");
    expect(suggest.textContent).toBe("1");
    const comment = within(now(viewer)).getByTestId("step-comment");
    expect(comment.getAttribute("aria-label")).toBe("Comment");
    expect(comment.textContent).toBe("");
  });

  it("Comment opens the sheet with its box focused; Escape closes the sheet alone, and focus goes back to the pill", async () => {
    const viewer = open();
    const pill = within(now(viewer)).getByTestId("step-comment");
    fireEvent.click(pill);
    const sheet = await waitFor(() => document.querySelector<HTMLElement>("[data-step-sheet]")!);
    expect(sheet.style.height).toBe(`${RECIPE.sheet.height * 100}%`);
    const conversation = sheet.querySelector<HTMLElement>("[data-step-conversation]")!;
    expect(within(conversation).getByRole("heading").textContent).toBe("1 suggestion");
    expect(conversation.querySelectorAll('[data-testid="comment"]')).toHaveLength(1);
    expect(document.activeElement).toBe(within(conversation).getByLabelText(`Comment on Step ${numberOf(STEP)}`));
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(document.querySelector("[data-step-sheet]")).toBeNull());
    expect(at(screen.getByTestId("step-viewer")).getAttribute("data-step-id")).toBe(STEP);
    expect(document.activeElement).toBe(pill);
  });

  it("gives the builder Edit in the place of Suggest an edit, and it goes to the composer at the step", () => {
    me.id = "the-builder";
    const viewer = open();
    expect(within(now(viewer)).queryByTestId("step-suggest")).toBeNull();
    fireEvent.click(within(now(viewer)).getByTestId("step-edit"));
    expect(screen.getByTestId("where").textContent).toMatch(new RegExp(`^/compose/[^?]+\\?step=${STEP}$`));
    expect(screen.queryByTestId("step-viewer")).toBeNull();
  });

  it("signed out, Rebuild from here asks to sign in and comes back to the step", () => {
    me.id = null;
    const viewer = open();
    // RP-08: it is in the `...` beside the title.
    fireEvent.keyDown(within(now(viewer)).getByTestId("step-menu"), { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitem", { name: /^Rebuild from here/ }));
    expect(decodeURIComponent(screen.getByTestId("where").textContent!)).toMatch(new RegExp(`^/login\\?redirect=/rebuild/.+#node-${STEP}$`));
  });

  it("a draft has no comments, rebuilds or Save: Copy is left", () => {
    const viewer = open(STEP, { published: false });
    const item = now(viewer);
    for (const gone of ["step-comment", "step-repost", "step-suggest", "step-menu", "step-save"]) expect(within(item).queryByTestId(gone)).toBeNull();
    expect(within(item).getByTestId("step-copy")).toBeTruthy();
    expect(within(item).queryByRole("textbox")).toBeNull();
  });

  it("ends on the Result, with the build's title, the end and the build's own pills; nothing follows it", () => {
    const viewer = open();
    for (let i = 0; i < 40 && at(viewer).getAttribute("data-viewer-item") !== "result"; i++) fireEvent.keyDown(now(viewer), { key: "ArrowDown" });
    const last = at(viewer).getAttribute("data-viewer-current");
    const steps = Number(last);
    const item = now(viewer);
    expect(item.textContent).toContain("Inheritance tax desk calculator");
    expect(item.textContent).toContain(`End of the build · ${steps} steps`);
    expect(within(item).getByTestId("viewer-like").getAttribute("aria-label")).toBe("Like, 2 likes");
    expect(within(item).getByPlaceholderText("Add a comment")).toBeTruthy();
    fireEvent.keyDown(item, { key: "ArrowDown" });
    expect(at(viewer).getAttribute("data-viewer-current")).toBe(last);
  });

  it("the Result's Comment opens the build's comments in the sheet", async () => {
    const viewer = open();
    for (let i = 0; i < 40 && at(viewer).getAttribute("data-viewer-item") !== "result"; i++) fireEvent.keyDown(now(viewer), { key: "ArrowDown" });
    fireEvent.click(within(now(viewer)).getByTestId("viewer-comment"));
    const sheet = await waitFor(() => document.querySelector<HTMLElement>("[data-step-sheet]")!);
    const box = within(sheet).getByRole("textbox", { name: "Add a comment" });
    expect(box.compareDocumentPosition(within(sheet).getAllByTestId("comment")[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("an agent says its instructions and when it starts once, then the blocks its window reads (AG-07)", () => {
    const card = now(open(N[22])).querySelector<HTMLElement>("[data-step-card]")!;
    expect(card.querySelectorAll("[data-step-words]")).toHaveLength(1);
    expect(within(card).getAllByTestId("step-runs")).toHaveLength(1);
    expect(within(card).queryByRole("button", { name: "Show the instructions" })).toBeNull();
    expect(card.querySelector('[data-row="Starts"]')).toBeNull();
    expect(within(card).getAllByTestId("agent-block").length).toBeGreaterThan(0);
  });

  it("a swipe that ends over the button it began on is not a press of it", () => {
    const viewer = open();
    const from = Number(at(viewer).getAttribute("data-viewer-current"));
    const pill = within(now(viewer)).getByTestId("step-comment");
    fireEvent.pointerDown(pill, { clientX: 100, clientY: 600, button: 0 });
    fireEvent.pointerMove(pill, { clientX: 100, clientY: 500 });
    fireEvent.pointerUp(pill, { clientX: 100, clientY: 400 });
    fireEvent.click(pill);
    expect(at(viewer).getAttribute("data-viewer-current")).toBe(String(from + 1));
    expect(document.querySelector("[data-step-sheet]")).toBeNull();
  });
});
