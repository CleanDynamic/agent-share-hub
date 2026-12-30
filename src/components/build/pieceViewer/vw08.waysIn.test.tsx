// VW-08 Part 1: a piece pressed anywhere but the build page's List (a post, a comment, a profile, Library, or a viewer that names it)
// opens in the viewer it has, and what was pressed has the focus back.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { emptyCounts } from "@/lib/social/work";
import { N } from "../../../../e2e/build-page/build";
import { ENGINE_NOW, OUTPUTS } from "../../../../e2e/viewers/fixture-viewers";

import { BuildViewers, type ViewerStart } from "../sessionViewer/BuildViewers";
import { Providers, source, width } from "../stepViewer/testing";
import { current, mediaRows, treeOf, viewOf, type Change } from "./testing";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: true, user: { id: "a-reader" } }) }));
vi.mock("@/lib/theme/motion", async (original) => ({ ...(await original<typeof import("@/lib/theme/motion")>()), prefersReducedMotion: () => true }));
vi.mock("@/hooks/useSavedPieces", () => ({ useSavedPieces: () => ({ isSaved: () => false, toggle: () => undefined }) }));
vi.mock("@/hooks/useBuildComments", async (original) => ({
  ...(await original<typeof import("@/hooks/useBuildComments")>()),
  useCommentPages: () => ({ data: { pages: [{ rows: [], workAvailable: true }] }, isPending: false, isLoading: false, isError: false, hasNextPage: false }),
  usePartCommentCounts: () => ({ data: emptyCounts() }),
}));
vi.mock("@/lib/build/media", async (original) => ({ ...(await original<typeof import("@/lib/build/media")>()), getMediaForBuild: async () => mediaRows }));

beforeEach(() => {
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(async () => {
  cleanup();
  await new Promise((done) => setTimeout(done, 0));
  delete (window as { matchMedia?: unknown }).matchMedia;
});

function openOn(start: ViewerStart, change?: Change) {
  width(1440);
  const tree = treeOf(change);
  const onClose = vi.fn();
  const pressed = document.createElement("button");
  document.body.append(pressed);
  render(
    <Providers>
      <BuildViewers source={{ ...source(), tree }} view={viewOf(tree) as never} start={start} returnTo={pressed} onClose={onClose} />
    </Providers>,
  );
  return { onClose, pressed };
}

describe("a piece pressed off the build page", () => {
  it.each([
    ["code", ENGINE_NOW, "code-viewer"],
    ["an output", OUTPUTS.html.node, "output-viewer"],
    ["a dataset", N[4], "dataset-viewer"],
    ["a step", N[9], "step-viewer"],
  ])("%s opens in its viewer", async (_name, id, viewer) => {
    openOn({ kind: "step", id });
    expect(await screen.findByTestId(viewer)).toBeTruthy();
    expect(screen.queryAllByTestId("part-window")).toHaveLength(0);
  });
  it("the Result opens live, and in the step viewer when it has no link", async () => {
    openOn({ kind: "result" });
    expect(await screen.findByTestId("result-viewer")).toBeTruthy();
    cleanup();
    openOn({ kind: "result" }, { [N[26]]: { url: null } });
    expect(await screen.findByTestId("step-viewer")).toBeTruthy();
    expect(screen.queryByTestId("result-viewer")).toBeNull();
  });
  it("closing gives focus back to what was pressed", async () => {
    const { onClose, pressed } = openOn({ kind: "step", id: N[4] });
    fireEvent.keyDown(await screen.findByTestId("dataset-viewer"), { key: "Escape" });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(document.activeElement).toBe(pressed);
  });
});

describe("a piece named in the step viewer", () => {
  it.each([
    [N[6], N[4], "dataset-viewer"],
    [N[9], N[10], "code-viewer"],
  ])("opens over the step, and closing goes back to it", async (step, piece, viewer) => {
    const { onClose } = openOn({ kind: "step", id: step });
    const under = await screen.findByTestId("step-viewer");
    const chip = under.querySelector<HTMLElement>(`[data-viewer-panel] [data-step-piece="${piece}"]`)!;
    chip.focus();
    fireEvent.click(chip);
    const over = await screen.findByTestId(viewer);
    expect(current(over).dataset.itemId).toBe(piece);
    fireEvent.keyDown(over, { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId(viewer)).toBeNull());
    expect(screen.getByTestId("step-viewer")).toBe(under);
    expect(document.activeElement).toBe(chip);
    expect(onClose).not.toHaveBeenCalled();
  });
});
