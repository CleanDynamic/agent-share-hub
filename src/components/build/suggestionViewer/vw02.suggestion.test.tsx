// VW-02: the suggestion viewer on the example build. Its items, the two versions beside each other and in tabs, the bar for the builder
// alone and the choice each button makes, the panel, the replies and their box, and the ways in.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PieceCountsProvider } from "@/components/social/pieceCounts";
import { StepReachProvider } from "@/components/build/StepReach";
import { suggestionItemsOf } from "@/lib/build/suggestionViewer";
import { carriedChoice } from "@/lib/build/useThis";
import { ReaderSelectionProvider } from "@/pages/site/build/readerSelection";
import { StepsList } from "@/pages/site/build/BuildSteps";
import type { BuildStepsView } from "@/pages/site/build/buildModel";

import { nestNodes } from "@/lib/build/nodes";
import type { NodeTree } from "@/lib/build/types";
import { countComment, emptyCounts } from "@/lib/social/work";
import type { BuildComment } from "@/lib/social/types";
import { readerViewOf } from "@/pages/site/build/readerView";
import { making } from "../../../../e2e/build-page/build";
import { PRIYAS as PRIYAS_ID, TOMS as TOMS_ID, sgComments, sgNodes } from "../../../../e2e/viewers/fixture-suggestions";

import { N, Providers, source, width } from "../stepViewer/testing";
import { BuildSuggestionViewer, type SuggestionTarget } from "./BuildSuggestionViewer";

const who = vi.hoisted(() => ({ id: "a-reader" as string | null }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: who.id !== null, user: who.id ? { id: who.id } : null }) }));
vi.mock("@/lib/theme/motion", async (original) => ({ ...(await original<typeof import("@/lib/theme/motion")>()), prefersReducedMotion: () => true }));
vi.mock("@/hooks/useSavedPieces", () => ({ useSavedPieces: () => ({ isSaved: () => false, toggle: () => undefined }) }));
const comments = vi.hoisted(() => ({ rows: [] as unknown[] }));
vi.mock("@/hooks/useBuildComments", async (original) => ({
  ...(await original<typeof import("@/hooks/useBuildComments")>()),
  useCommentPages: () => ({ data: { pages: [{ rows: comments.rows, workAvailable: true }] }, isPending: false, isLoading: false, isError: false, hasNextPage: false }),
  usePartCommentCounts: () => ({ data: counts() }),
}));
const reading = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("@/components/build/useBuildReader", () => ({ useBuildReader: () => reading.value }));
const social = vi.hoisted(() => ({ addComment: vi.fn(async (input: Record<string, unknown>) => ({ id: "new", buildId: input.buildId, parentId: input.parentId ?? null })) }));
vi.mock("@/lib/social", async (original) => ({ ...(await original<typeof import("@/lib/social")>()), addComment: social.addComment }));
const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast, Toaster: () => null }));

/* The films' own fixture: Tom's suggestion on a step the builder has edited since, and Priya's on one that is as it was. */
const tree = nestNodes(sgNodes as never) as NodeTree[];
const view = readerViewOf({ making: making as never }, tree, new Map())!;
const numberOf = (id: string) => view.steps.find((one) => one.step.id === id)!.step.number;
const rows = sgComments.map((row) => ({
  id: row.id, buildId: row.build_id, nodeId: row.node_id, parentId: row.parent_id, authorId: row.author_id, body: row.body, workKind: row.work_kind ?? null, snapshot: row.snapshot ?? null,
  createdAt: row.created_at, editedAt: null, deletedAt: null, isHidden: false, usedAt: null, author: { id: row.author.id, username: row.author.username, displayName: row.author.display_name, avatarUrl: null },
})) as unknown as BuildComment[];
const counts = () => rows.reduce((sum, row) => countComment(sum, row), emptyCounts());
const TOMS = rows.find((row) => row.id === TOMS_ID)!;
const PRIYAS = rows.find((row) => row.id === PRIYAS_ID)!;
const BUILD = source().build;
const seeded = () => rows.map((row) => ({ ...row }));

beforeEach(() => {
  who.id = "a-reader";
  comments.rows = seeded();
  Element.prototype.scrollIntoView = () => undefined;
  social.addComment.mockClear();
  toast.mockClear();
  reading.value = { state: "found", view, published: true, build: { id: BUILD.id, slug: BUILD.slug, title: "Inheritance tax desk calculator", builderId: "the-builder" }, tree, making: source().making };
});
afterEach(async () => {
  cleanup();
  await new Promise((done) => setTimeout(done, 0));
  delete (window as { matchMedia?: unknown }).matchMedia;
});

let entry: { state: unknown; search: string; pathname: string };
function Entry() {
  entry = useLocation();
  return null;
}
function Page({ target }: { target: SuggestionTarget }) {
  const [open, setOpen] = useState<HTMLElement | null>(null);
  return (
    <>
      <Entry />
      <button type="button" onClick={(event) => setOpen(event.currentTarget)}>the tile</button>
      {open ? <BuildSuggestionViewer slug={BUILD.slug} target={target} returnTo={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
async function open(px: number, target: SuggestionTarget = { comment: TOMS.id }, as = "a-reader") {
  who.id = as;
  width(px);
  render(<Providers><Page target={target} /></Providers>);
  const from = screen.getByRole("button", { name: "the tile" });
  from.focus();
  fireEvent.click(from);
  return screen.findByTestId("suggestion-viewer");
}
const current = (viewer: HTMLElement) => viewer.querySelector<HTMLElement>("[data-viewer-current]")!;
/** The item on screen: on the phone its section, since the ones either side are drawn, inert. */
const item = (viewer: HTMLElement) => viewer.querySelector<HTMLElement>("section[data-viewer-index]:not([inert])") ?? current(viewer);
const closed = () => waitFor(() => expect(screen.queryByTestId("suggestion-viewer")).toBeNull());
const version = (viewer: HTMLElement, name: "current" | "suggested") => current(viewer).querySelector<HTMLElement>(`[data-version="${name}"]`)!;
const marks = (el: HTMLElement) => el.querySelector("[data-testid=marked-text]")!.textContent;

describe("the items and the stage", () => {
  it("opens on the one pressed, and the arrows go through the build's suggestions in time order", async () => {
    const items = suggestionItemsOf(seeded() as never, tree);
    expect(items.map((item) => item.id)).toEqual([TOMS.id, PRIYAS.id]);
    const viewer = await open(1440, { comment: items[0].id });
    expect(current(viewer).dataset.itemId).toBe(items[0].id);
    expect(within(viewer).getByText("1 / 2")).toBeTruthy();
    fireEvent.keyDown(viewer.querySelector("[data-viewer-keys]")!, { key: "ArrowRight" });
    await waitFor(() => expect(current(viewer).dataset.itemId).toBe(items[1].id));
  });

  it("the desktop holds Current and Suggested beside each other, each with its marks", async () => {
    const viewer = await open(1440);
    expect(within(viewer).queryByRole("tablist")).toBeNull();
    expect(marks(version(viewer, "current"))).toBeTruthy();
    expect(marks(version(viewer, "current"))).not.toBe(marks(version(viewer, "suggested")));
  });

  it("the phone has them in tabs, opening on Suggested; the tabs' keys and a sideways swipe change it", async () => {
    const viewer = await open(390);
    const here = within(item(viewer));
    const tab = (name: string) => here.getByRole("tab", { name });
    expect([tab("Suggested").getAttribute("aria-selected"), tab("Current").getAttribute("aria-selected")]).toEqual(["true", "false"]);
    fireEvent.keyDown(tab("Suggested"), { key: "ArrowLeft" });
    expect(tab("Current").getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tab("Current"));
    const stage = item(viewer).querySelector("[data-suggestion-stage]")!;
    fireEvent.pointerDown(stage, { clientX: 300, clientY: 400 });
    fireEvent.pointerMove(stage, { clientX: 180, clientY: 404 });
    fireEvent.pointerUp(stage, { clientX: 80, clientY: 404 });
    expect(tab("Suggested").getAttribute("aria-selected")).toBe("true");
    expect(current(viewer).dataset.itemId).toBe(TOMS.id);
  });

  it("Escape closes it and focus goes back to the tile; a suggestion that is not there says so", async () => {
    const viewer = await open(1440);
    fireEvent.keyDown(viewer, { key: "Escape" });
    await closed();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "the tile" }));
    cleanup();
    render(<Providers><Page target={{ comment: "nothing" }} /></Providers>);
    fireEvent.click(screen.getByRole("button", { name: "the tile" }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith("This suggestion is no longer there."));
    expect(screen.queryByTestId("suggestion-viewer")).toBeNull();
  });
});

describe("the bar", () => {
  it.each([390, 1440])("at %i a reader sees none of it", async (px) => {
    const viewer = await open(px);
    expect(viewer.querySelector("[data-use-this]")).toBeNull();
    expect(within(viewer).queryByRole("button", { name: "Use this" })).toBeNull();
    expect(within(viewer).queryByRole("checkbox")).toBeNull();
  });

  it.each([390, 1440])("at %i Use this goes to the composer with both; with Keep my later edit off, only", async (px) => {
    for (const [off, choice] of [[false, "both"], [true, "only"]] as const) {
      const viewer = await open(px, { comment: TOMS.id }, "the-builder");
      const here = within(item(viewer));
      const tick = here.getByRole("checkbox", { name: "Keep my later edit" });
      expect(tick.getAttribute("aria-checked")).toBe("true");
      if (off) fireEvent.click(tick);
      fireEvent.click(here.getByRole("button", { name: "Use this" }));
      expect([entry.pathname, entry.search]).toEqual([`/compose/${BUILD.id}`, `?use=${TOMS.id}`]);
      expect(carriedChoice(entry.state, TOMS.id)).toBe(choice);
      await closed();
      cleanup();
    }
  });

  it.each([390, 1440])("at %i Keep mine writes nothing, goes nowhere and closes", async (px) => {
    const viewer = await open(px, { comment: TOMS.id }, "the-builder");
    if (px === 1440) expect(within(item(viewer)).getByText(`Step ${numberOf(N[9])} changed after @tom suggested this.`)).toBeTruthy();
    fireEvent.click(within(item(viewer)).getByRole("button", { name: "Keep mine" }));
    await closed();
    expect(entry.pathname).toBe("/b2/iht");
    expect(social.addComment).not.toHaveBeenCalled();
  });

  it("an unchanged step has Use this alone, and its choice is use", async () => {
    const viewer = await open(1440, { comment: PRIYAS.id }, "the-builder");
    const here = within(item(viewer));
    expect([here.queryByRole("checkbox"), here.queryByRole("button", { name: "Keep mine" })]).toEqual([null, null]);
    expect(within(viewer).queryByText(/changed since/)).toBeNull();
    fireEvent.click(here.getByRole("button", { name: "Use this" }));
    expect(carriedChoice(entry.state, PRIYAS.id)).toBe("use");
  });

  it("one already used, and one on a step that is gone, have no bar", async () => {
    comments.rows = seeded().map((row) => (row.id === TOMS.id ? { ...row, usedAt: "2026-12-20T10:00:00Z" } : row.id === PRIYAS.id ? { ...row, nodeId: "gone" } : row));
    const used = await open(1440, { comment: TOMS.id }, "the-builder");
    expect(used.querySelector("[data-use-this]")).toBeNull();
    expect(within(used).getByText(/Used/)).toBeTruthy();
    cleanup();
    const gone = await open(1440, { comment: PRIYAS.id }, "the-builder");
    expect(gone.querySelector("[data-use-this]")).toBeNull();
    expect(within(gone).queryByRole("button", { name: /^Open Step/ })).toBeNull();
  });
});

describe("the panel", () => {
  it("says what it is on, who, when and that the step changed, with the note, the actions and the replies", async () => {
    const viewer = await open(1440);
    const n = numberOf(N[9]);
    const here = within(viewer);
    expect(here.getByRole("heading", { name: "Tom Okafor" })).toBeTruthy();
    expect(here.getByText(`Suggestion on Step ${n}`)).toBeTruthy();
    expect(here.getByText(new RegExp(`· Step ${n} changed since$`))).toBeTruthy();
    expect(here.getByText(TOMS.body!.slice(0, 20), { exact: false })).toBeTruthy();
    for (const name of [`Open Step ${n}`, "Copy", "Copy link"]) expect(here.getByRole("button", { name })).toBeTruthy();
    // Its own, then each reply's.
    expect(here.getAllByRole("button", { name: "Report" }).length).toBeGreaterThan(1);
    expect(here.getByPlaceholderText("Reply to @tom")).toBeTruthy();
    expect(here.getByText("That works.", { exact: false })).toBeTruthy();
  });

  it("a reply is posted to the suggestion and names no step", async () => {
    const viewer = await open(1440);
    const box = within(viewer).getByPlaceholderText("Reply to @tom");
    fireEvent.change(box, { target: { value: "Makes sense." } });
    fireEvent.keyDown(box, { key: "Enter", ctrlKey: true });
    if (social.addComment.mock.calls.length === 0) fireEvent.click(within(viewer).getByRole("button", { name: /^(Post|Send|Reply|Comment)/ }));
    await waitFor(() => expect(social.addComment).toHaveBeenCalledTimes(1));
    expect(social.addComment.mock.calls[0][0]).toEqual({ buildId: BUILD.id, parentId: TOMS.id, body: "Makes sense." });
  });

  it("Open Step opens the step viewer above it, and closing that comes back", async () => {
    const viewer = await open(1440);
    fireEvent.click(within(viewer).getByRole("button", { name: `Open Step ${numberOf(N[9])}` }));
    const step = await screen.findByTestId("step-viewer");
    expect(step.querySelector("[data-viewer-current]")!.getAttribute("data-step-id")).toBe(N[9]);
    fireEvent.keyDown(step, { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("step-viewer")).toBeNull());
    expect(screen.getByTestId("suggestion-viewer")).toBeTruthy();
  });
});

describe("the ways in", () => {
  it("a step's 1 suggestion is a button that names the steps it counts", async () => {
    width(1440);
    const onOpenSuggestions = vi.fn();
    const page = { ...view, mapAvailable: true, onCopy: async () => true, resolveMedia: () => null, otherBody: () => null, focus: null, viewer: source() } as unknown as BuildStepsView;
    render(
      <Providers>
        <StepReachProvider value={{ slug: BUILD.slug, onOpenSuggestions } as never}>
          <PieceCountsProvider counts={counts()}>
            <ReaderSelectionProvider>
              <StepsList view={page} phone={false} announce={() => undefined} />
            </ReaderSelectionProvider>
          </PieceCountsProvider>
        </StepReachProvider>
      </Providers>,
    );
    fireEvent.click(screen.getByTestId("expand-all"));
    const press = screen.getAllByTestId("step-reach-suggestions")[0];
    expect(press.textContent).toBe("1 suggestion");
    fireEvent.click(press);
    expect(onOpenSuggestions.mock.calls[0][0]).toContain(N[9]);
    expect(screen.queryByTestId("step-viewer")).toBeNull();
  });

  it("the steps a count names open their suggestion", async () => {
    const viewer = await open(1440, { steps: [N[17]] });
    expect(current(viewer).dataset.itemId).toBe(PRIYAS.id);
  });
});
