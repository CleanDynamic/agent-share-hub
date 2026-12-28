// The example build with the viewers' own pieces (`e2e/viewers/fixture-viewers.ts`, the walks' own), for the three viewers' tests.
import { fireEvent, render, screen, within } from "@testing-library/react";

import { PieceCountsProvider } from "@/components/social/pieceCounts";
import { StepReachProvider } from "@/components/build/StepReach";
import type { BuildMedia, NodeTree } from "@/lib/build/types";
import { nestNodes } from "@/lib/build/nodes";
import { emptyCounts } from "@/lib/social/work";
import { StepsList } from "@/pages/site/build/BuildSteps";
import type { BuildStepsView } from "@/pages/site/build/buildModel";
import { ReaderSelectionProvider } from "@/pages/site/build/readerSelection";
import { readerViewOf } from "@/pages/site/build/readerView";
import { making } from "../../../../e2e/build-page/build";
import { viewerMedia, viewerNodes } from "../../../../e2e/viewers/fixture-viewers";

// Read here, so the first press of a file's tests does not wait for it.
import "./PieceViewers";
import { Providers, source, width } from "../stepViewer/testing";
import type { StepViewerSource } from "../stepViewer/stepViewerSource";

export type Change = Record<string, Record<string, unknown>>;
export const treeOf = (change: Change = {}) => nestNodes(viewerNodes.map((node) => (change[node.id] ? { ...node, payload: { ...node.payload, ...change[node.id] } } : node)) as never) as NodeTree[];
export const viewOf = (tree: NodeTree[]) => readerViewOf({ making: making as never }, tree, new Map())!;
export const mediaRows = viewerMedia as unknown as BuildMedia[];

/** The build page's List, which every one of the three is opened from. */
export function openList({ px = 1440, change, over }: { px?: number; change?: Change; over?: Partial<StepViewerSource["build"]> } = {}) {
  width(px);
  const tree = treeOf(change);
  const view = { ...viewOf(tree), viewer: { ...source(over), tree } } as unknown as BuildStepsView;
  const drawn = render(
    <Providers>
      <ReaderSelectionProvider>
        <StepReachProvider value={null}>
          <PieceCountsProvider counts={emptyCounts()}>
            <StepsList view={view} phone={px < 768} announce={() => undefined} />
          </PieceCountsProvider>
        </StepReachProvider>
      </ReaderSelectionProvider>
    </Providers>,
  );
  return { ...drawn, view };
}
export const openSessions = () => fireEvent.click(screen.getByTestId("expand-all"));
export const cardOf = (id: string) => document.querySelector<HTMLElement>(`[data-node-id="${id}"], [data-tile-id="${id}"]`)!;

export const current = (viewer: HTMLElement) => viewer.querySelector<HTMLElement>("[data-viewer-current]")!;
/** The item on screen: on the phone its section, since the ones either side are drawn, inert. */
export const itemIn = (viewer: HTMLElement) => viewer.querySelector<HTMLElement>("section[data-viewer-index]:not([inert])") ?? current(viewer);
export const keys = (viewer: HTMLElement, key: string) => fireEvent.keyDown(viewer.querySelector("[data-viewer-keys]")!, { key });
export const actionsIn = (el: HTMLElement) => within(el).getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent);
