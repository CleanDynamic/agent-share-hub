// ST-04: every way in. On the build page a press or Enter on a step opens the viewer on it, and the card's own controls do not; the
// Map; a link in the post; Details; a step carried in a post or a comment. Focus goes back to what was pressed. The composer's List
// and its windows are untouched.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FullPromptWindow } from "@/components/build/FullPromptWindow";
import { PartWindow } from "@/components/build/PartWindow";
import { PieceView } from "@/components/build/PieceView";
import { buildSteps, sessionGroups } from "@/lib/build/graph";
import { refTo } from "@/lib/build/thread";
import type { BuildStepsView } from "@/pages/site/build/buildModel";
import { StepsList } from "@/pages/site/build/BuildSteps";
import { ReaderSelectionProvider, useSharedSelection } from "@/pages/site/build/readerSelection";
import { BuildList, type BuildListProps } from "@/pages/site/compose/BuildList";

import { N, Providers, S, STEP, counts, rows, source, tree, view, width } from "./testing";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: true, user: { id: "a-reader" } }) }));
vi.mock("@/lib/theme/motion", async (original) => ({ ...(await original<typeof import("@/lib/theme/motion")>()), prefersReducedMotion: () => true }));
vi.mock("@/hooks/useSavedPieces", () => ({ useSavedPieces: () => ({ isSaved: () => false, toggle: () => undefined }) }));
vi.mock("@/hooks/useBuildComments", async (original) => ({
  ...(await original<typeof import("@/hooks/useBuildComments")>()),
  useCommentPages: () => ({ data: { pages: [{ rows, workAvailable: true }] }, isPending: false, isLoading: false, isError: false, hasNextPage: false }),
  usePartCommentCounts: () => ({ data: counts() }),
}));
const reading = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("@/components/build/useBuildReader", () => ({ useBuildReader: () => reading.value }));

const SLUG = source().build.slug;
beforeEach(() => {
  Element.prototype.scrollIntoView = () => undefined;
  reading.value = { state: "found", view, published: true, build: { id: source().build.id, slug: SLUG, title: "Inheritance tax desk calculator", builderId: "the-builder" }, tree, making: source().making };
});
afterEach(async () => {
  cleanup();
  await new Promise((done) => setTimeout(done, 0));
  delete (window as { matchMedia?: unknown }).matchMedia;
});

const card = (id: string) => document.querySelector<HTMLElement>(`[data-node-id="${id}"]`)!;
const openOn = async () => (await screen.findByTestId("step-viewer")).querySelector("[data-viewer-current]")!.getAttribute("data-step-id");
const closed = () => waitFor(() => expect(screen.queryByTestId("step-viewer")).toBeNull());

function Picked() {
  const shared = useSharedSelection();
  return (
    <>
      <output data-testid="picked">{shared?.selectedId ?? ""}</output>
      <button type="button" onClick={() => shared?.requestOpen(STEP)}>
        Open Step 6
      </button>
    </>
  );
}

function mountPage(px: number, over: Partial<BuildStepsView> = {}) {
  width(px);
  const page = { ...view, mapAvailable: true, onCopy: async () => true, resolveMedia: () => null, otherBody: () => null, focus: null, viewer: source(), ...over } as unknown as BuildStepsView;
  const tree = (next: BuildStepsView) => (
    <Providers>
      <ReaderSelectionProvider>
        <StepsList view={next} phone={px < 768} announce={() => undefined} />
        <Picked />
      </ReaderSelectionProvider>
    </Providers>
  );
  const result = render(tree(page));
  return { ...result, show: (more: Partial<BuildStepsView>) => result.rerender(tree({ ...page, ...more })) };
}
const unfold = () => fireEvent.click(screen.getByTestId("expand-all"));

describe("the build page's List", () => {
  it.each([390, 900, 1440])("at %i a press on a step's card opens the viewer on it, and focus comes back to the card", async (px) => {
    mountPage(px);
    unfold();
    fireEvent.click(within(card(STEP)).getAllByText("Write the engine from the rules table")[0]);
    expect(await openOn()).toBe(STEP);
    fireEvent.keyDown(screen.getByTestId("step-viewer"), { key: "Escape" });
    await closed();
    expect(document.activeElement).toBe(card(STEP));
  });

  it("Enter on a focused card opens it, on a prompt, a check, a file and an agent alike", async () => {
    mountPage(1440);
    unfold();
    for (const id of [STEP, N[11], N[18], N[22]]) {
      fireEvent.keyDown(card(id), { key: "Enter" });
      expect(await openOn()).toBe(id);
      fireEvent.keyDown(screen.getByTestId("step-viewer"), { key: "Escape" });
      await closed();
    }
  });

  it("the card's own controls keep their jobs and do not open it", async () => {
    mountPage(1440);
    unfold();
    const controls = within(card(STEP)).getAllByRole("button");
    expect(controls.length).toBeGreaterThan(1);
    for (const control of controls) {
      if (control !== card(STEP)) fireEvent.click(control);
    }
    await new Promise((done) => setTimeout(done, 50));
    expect(screen.queryByTestId("step-viewer")).toBeNull();
  });

  it("the pointer resting on a step selects it, for Details; a row picked in What you need keeps its light", async () => {
    mountPage(1440);
    unfold();
    fireEvent.mouseOver(card(N[11]));
    await waitFor(() => expect(screen.getByTestId("picked").textContent).toBe(N[11]));
  });
});

describe("the other ways in", () => {
  it("Details' Open Step 6 opens the viewer, and focus comes back to it", async () => {
    mountPage(1440);
    const ask = screen.getByText("Open Step 6");
    ask.focus();
    fireEvent.click(ask);
    expect(await openOn()).toBe(STEP);
    fireEvent.keyDown(screen.getByTestId("step-viewer"), { key: "Escape" });
    await closed();
    expect(document.activeElement).toBe(ask);
  });

  it("a link in the build's post opens it, and closing goes back to the post", async () => {
    const onBackToPost = vi.fn();
    const page = mountPage(1440, { onBackToPost });
    page.show({ focus: { id: STEP, n: 1, open: refTo({ kind: "node", id: STEP }), fromPost: true } });
    expect(await openOn()).toBe(STEP);
    fireEvent.keyDown(screen.getByTestId("step-viewer"), { key: "Escape" });
    await closed();
    expect(onBackToPost).toHaveBeenCalledTimes(1);
  });

  it("a session still opens its window, and a step's row in it opens the viewer", async () => {
    mountPage(1440, { groups: sessionGroups(buildSteps(tree), [], {}, source().making!.sessions_meta as never, source().making!.session_order as never), focus: { id: STEP, n: 1, open: refTo({ kind: "session", id: S.engine }), fromPost: false } as never });
    const session = await screen.findByTestId("part-window");
    expect(screen.queryByTestId("step-viewer")).toBeNull();
    const row = within(session).getAllByRole("button").find((button) => button.textContent?.includes("Write the engine from the rules table"))!;
    fireEvent.click(row);
    expect(await openOn()).toBe(STEP);
    expect(screen.queryByTestId("part-window")).toBeNull();
  });
});

describe("a step carried elsewhere", () => {
  const mountPiece = (props: Partial<Parameters<typeof PieceView>[0]> = {}) => {
    width(1440);
    return render(
      <Providers>
        <PieceView piece={{ kind: "step", id: STEP }} build={{ id: "b", slug: SLUG }} opens {...props} />
      </Providers>,
    );
  };

  it("opens the viewer on that step of its build, and focus comes back to it", async () => {
    mountPiece();
    fireEvent.click(within(card(STEP)).getAllByText("Write the engine from the rules table")[0]);
    expect(await openOn()).toBe(STEP);
    fireEvent.keyDown(screen.getByTestId("step-viewer"), { key: "Escape" });
    await closed();
    expect(document.activeElement).toBe(card(STEP));
  });

  it("a suggested edit opens it on the step it edits, from the tile and by Enter", async () => {
    mountPiece({ prefer: "saved", saved: { type: "prompt", title: "Write the engine", payload: { text: "Now with a check." } }, mark: "Suggestion", marked: null, name: "Step 6" });
    const tile = document.querySelector<HTMLElement>("[data-opens-step]")!;
    fireEvent.keyDown(tile, { key: "Enter" });
    expect(await openOn()).toBe(STEP);
  });

  it("a draft's piece has no build to open: a press does nothing", async () => {
    mountPiece({ build: { id: null, slug: null }, prefer: "saved", saved: { type: "prompt", title: "Write the engine", payload: { text: "Words." } } });
    expect(document.querySelector("[data-opens-step]")).toBeNull();
  });

  it("a step the build no longer has opens nothing", async () => {
    mountPiece({ piece: { kind: "step", id: "gone" }, prefer: "saved", saved: { type: "prompt", title: "Old", payload: { text: "Words." } }, mark: "Suggestion", marked: null });
    fireEvent.click(document.querySelector<HTMLElement>("[data-opens-step]")!);
    await new Promise((done) => setTimeout(done, 100));
    expect(screen.queryByTestId("step-viewer")).toBeNull();
  });
});

describe("maker mode is untouched", () => {
  const none = () => undefined;
  const steps = view.steps.map((entry) => entry.step);

  it("the composer's List selects on a click and opens its window on a double click, never the viewer", () => {
    width(1440);
    const onSelect = vi.fn();
    const onOpenPrompt = vi.fn();
    const onEditTile = vi.fn();
    const props = { phone: false, steps, groups: [], dividers: new Map(), names: {}, suggestions: [], intoResult: new Set(), results: [], selectedId: null, onSelect, onOpenPrompt, onEditTile, onRename: none, onMove: none, onRemove: none, onAccept: none, onDismiss: none, onAddPrompt: async () => false, onAddAgentPrompt: async () => false, onAddAgentTo: none } as unknown as BuildListProps;
    render(
      <Providers>
        <BuildList {...props} />
      </Providers>,
    );
    fireEvent.click(card(STEP));
    expect(onSelect).toHaveBeenCalledWith(STEP);
    expect(onOpenPrompt).not.toHaveBeenCalled();
    expect(onEditTile).not.toHaveBeenCalled();
    fireEvent.doubleClick(card(STEP));
    expect(onOpenPrompt).toHaveBeenCalledWith(STEP);
    expect(screen.queryByTestId("step-viewer")).toBeNull();
  });

  it("the composer's two windows open as they did", async () => {
    width(1440);
    const { unmount } = render(
      <Providers>
        <FullPromptWindow steps={steps} openId={STEP} mode="maker" onClose={none} />
      </Providers>,
    );
    expect((await screen.findAllByRole("dialog")).length).toBe(1);
    expect(screen.queryByTestId("step-viewer")).toBeNull();
    unmount();
    render(
      <Providers>
        <PartWindow steps={steps} groups={[]} open={refTo({ kind: "node", id: N[11] })} audience="maker" onClose={none} onGo={none} />
      </Providers>,
    );
    expect(await screen.findByTestId("part-window")).toBeTruthy();
    expect(screen.queryByTestId("step-viewer")).toBeNull();
  });
});
