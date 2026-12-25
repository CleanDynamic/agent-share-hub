// ST-03: the step viewer on desktop: the stage card and the panel at the recipe's numbers, in the panel's order; Left and Right;
// Escape; the counter's words; no Comment button.
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { STEP as RECIPE, VIEWER_DESKTOP } from "@/components/post/media/viewerRecipe";

import { N, STEP, counts, mountViewer, namesStep, numberOf, rows, width } from "./testing";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: true, user: { id: "a-reader" } }) }));
vi.mock("@/lib/theme/motion", async (original) => ({ ...(await original<typeof import("@/lib/theme/motion")>()), prefersReducedMotion: () => true }));
vi.mock("@/hooks/useSavedPieces", () => ({ useSavedPieces: () => ({ isSaved: () => false, toggle: () => undefined }) }));
vi.mock("@/hooks/useBuildComments", async (original) => ({
  ...(await original<typeof import("@/hooks/useBuildComments")>()),
  useCommentPages: () => ({ data: { pages: [{ rows, workAvailable: true }] }, isPending: false, isLoading: false, isError: false, hasNextPage: false }),
  usePartCommentCounts: () => ({ data: counts() }),
}));

beforeEach(() => {
  width(1440);
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(() => {
  cleanup();
  delete (window as { matchMedia?: unknown }).matchMedia;
});

const open = () => {
  mountViewer();
  const card = screen.getByText("the card");
  card.focus();
  fireEvent.click(card);
  return screen.getByTestId("step-viewer");
};
const at = (viewer: HTMLElement) => viewer.querySelector("[data-viewer-current]")!;
const panel = (viewer: HTMLElement) => viewer.querySelector<HTMLElement>("[data-viewer-panel]")!;
const toResult = (viewer: HTMLElement) => {
  for (let i = 0; i < 40 && at(viewer).getAttribute("data-viewer-item") !== "result"; i++) fireEvent.keyDown(viewer.querySelector("[data-viewer-layout-desktop]")!, { key: "ArrowRight" });
};

describe("the step viewer on desktop", () => {
  it("stands the card on the stage, at most 720 wide, 104 in at the sides and 64 at the top and the bottom", () => {
    const viewer = open();
    expect(viewer.dataset.viewerShape).toBe("desktop");
    const { desktopCard: card } = RECIPE;
    expect([card.maxWidth, card.stageSide, card.stageEnd]).toEqual([720, 104, 64]);
    const box = viewer.querySelector<HTMLElement>("[data-step-stage]")!;
    expect(box.style.maxWidth).toBe(`${card.maxWidth}px`);
    expect(box.parentElement!.style.inset).toBe(`${card.stageEnd}px ${card.stageSide}px`);
    expect(box.querySelector<HTMLElement>("[data-step-card]")!.style.padding).toBe(`${card.paddingY}px ${card.paddingX}px`);
    expect(box.querySelector<HTMLElement>("[data-step-words]")!.style.fontSize).toBe(`${card.textSize}px`);
    expect(panel(viewer).style.width).toBe(`${VIEWER_DESKTOP.panelWidth}px`);
  });

  it("reads down the panel: place, title, the day and its length, what it takes in and gives, the bar, the fact, the box, the rows", () => {
    const viewer = open();
    const text = panel(viewer).textContent!;
    const order = ["Session 3 · Claude Code", "Write the engine from the rules table", "25 Nov · ", "Sent with it", "Made", "Used in", "1 suggestion", "Tom Okafor"].map((words) => text.indexOf(words));
    expect(order.every((place) => place >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const bar = within(panel(viewer)).getByRole("group", { name: "Actions" });
    expect(within(bar).getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Suggest an edit, 1 suggestion", "Rebuild from here", "Copy", "Save"]);
    const box = within(panel(viewer)).getByLabelText(`Comment on Step ${numberOf(STEP)}`);
    const row = within(panel(viewer)).getByTestId("comment");
    expect(box.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("has no Comment button: the conversation is under the bar", () => {
    const viewer = open();
    expect(within(viewer).queryByRole("button", { name: /^Comment/ })).toBeNull();
    toResult(viewer);
    expect(within(viewer).queryByRole("button", { name: /^Comment/ })).toBeNull();
  });

  it("moves with Left and Right, and not while typing", () => {
    const viewer = open();
    const from = Number(at(viewer).getAttribute("data-viewer-current"));
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(at(viewer).getAttribute("data-viewer-current")).toBe(String(from + 1));
    expect(panel(viewer).textContent).toContain("No comments");
    fireEvent.keyDown(within(viewer).getByRole("button", { name: "Next step" }), { key: "ArrowLeft" });
    expect(at(viewer).getAttribute("data-viewer-current")).toBe(String(from));
    fireEvent.keyDown(within(viewer).getByLabelText(`Comment on Step ${numberOf(STEP)}`), { key: "ArrowRight" });
    expect(at(viewer).getAttribute("data-viewer-current")).toBe(String(from));
  });

  it("counts the build's steps, then says End, where Next is gone", () => {
    const viewer = open();
    const steps = Number(/ of (\d+)/.exec(panel(viewer).textContent!)![1]);
    const counter = () => viewer.querySelector("[data-viewer-count]")!.textContent;
    expect(counter()).toBe(`${numberOf(STEP)} / ${steps}`);
    toResult(viewer);
    expect(counter()).toBe("End");
    expect(within(viewer).queryByRole("button", { name: "Next step" })).toBeNull();
    expect(within(viewer).getByRole("button", { name: "Previous step" })).toBeTruthy();
    expect(panel(viewer).textContent).toContain(`End of the build · ${steps} steps`);
    const bar = within(panel(viewer)).getByRole("group", { name: "Actions" });
    expect(within(bar).getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Rebuild, 1 rebuild", "Like, 2 likes", "Save", "Share"]);
  });

  it("a number moves the viewer, and the arrows still do after the number has gone with its step", async () => {
    const viewer = open();
    const number = within(panel(viewer)).getByRole("button", { name: namesStep(N[11]) });
    number.focus();
    fireEvent.click(number);
    expect(at(viewer).getAttribute("data-step-id")).toBe(N[11]);
    await waitFor(() => expect(viewer.contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
    expect(at(viewer).getAttribute("data-step-id")).toBe(STEP);
  });

  it("a piece inside the step opens its window above, and closing it stays on the step", async () => {
    const viewer = open();
    fireEvent.click(panel(viewer).querySelector(`[data-step-piece="${N[10]}"]`)!);
    const above = await screen.findByTestId("part-window");
    expect(above.textContent).toContain("src/engine/iht.ts");
    fireEvent.keyDown(above, { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("part-window")).toBeNull());
    expect(at(screen.getByTestId("step-viewer")).getAttribute("data-step-id")).toBe(STEP);
  });

  it("Escape closes it, with focus back on what was pressed", async () => {
    const viewer = open();
    expect(at(viewer).getAttribute("data-step-id")).toBe(STEP);
    fireEvent.keyDown(viewer, { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("step-viewer")).toBeNull());
    expect(document.activeElement).toBe(screen.getByText("the card"));
  });
});
