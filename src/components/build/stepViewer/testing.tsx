// The step viewer on the example build (`e2e/build-page/build.ts`, the walks' own), for its tests.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";

import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import type { NodeTree } from "@/lib/build/types";
import { countComment, emptyCounts } from "@/lib/social/work";
import type { BuildComment } from "@/lib/social/types";
import { readerViewOf } from "@/pages/site/build/readerView";
import { COMMENTS, N, S, build, making, nodes } from "../../../../e2e/build-page/build";

import { StepViewer } from "./StepViewer";
import type { StepViewerSource } from "./stepViewerSource";

export { N, S };
export const tree = nestNodes(nodes as never) as NodeTree[];
export const view = readerViewOf({ making: making as never }, tree, new Map())!;
/** "Write the engine from the rules table". */
export const STEP = N[9];
/** A step's number as the page gives it: the page numbers the steps, so no test writes one down. */
export const numberOf = (id: string): string => {
  const entry = view.steps.find((one) => one.step.id === id);
  if (!entry) throw new Error(`${id} is no step of the example build`);
  return entry.step.number;
};
/** A chip or number that names a step: "Step 4, Write the engine". */
export const namesStep = (id: string) => new RegExp(`^Step ${numberOf(id)}, `);

export const rows = COMMENTS.map((row) => ({
  id: row.id,
  buildId: row.build_id,
  nodeId: row.node_id,
  parentId: row.parent_id,
  authorId: row.author_id,
  body: row.body,
  workKind: row.work_kind ?? null,
  snapshot: row.snapshot ?? null,
  createdAt: row.created_at,
  editedAt: null,
  deletedAt: null,
  isHidden: false,
  usedAt: null,
  author: { username: "tom", displayName: "Tom Okafor", avatarUrl: null },
})) as unknown as BuildComment[];
export const counts = () => rows.reduce((sum, row) => countComment(sum, row), emptyCounts());

export const source = (over: Partial<StepViewerSource["build"]> = {}): StepViewerSource => ({
  build: { id: build.id, slug: build.slug, title: build.title, builderId: "the-builder", published: true, rebuildCount: 1, ...over },
  tree,
  making: making as unknown as Making,
  pieces: null,
  engagement: { counts: { likes: 2, comments: 3 }, liked: false, saved: false },
});

// jsdom has no PointerEvent: a mouse event carries the coordinates a swipe reads.
if (typeof window.PointerEvent === "undefined") {
  class PointerEventShim extends MouseEvent {
    pointerType: string;
    constructor(type: string, init: MouseEventInit & { pointerType?: string } = {}) {
      super(type, init);
      this.pointerType = init.pointerType ?? "mouse";
    }
  }
  (window as unknown as { PointerEvent: typeof PointerEventShim }).PointerEvent = PointerEventShim;
}

/** A viewport `px` wide, as `matchMedia` answers the page's queries. */
export function width(px: number) {
  window.matchMedia = ((query: string) => {
    const min = /min-width:\s*([\d.]+)px/.exec(query);
    const max = /max-width:\s*([\d.]+)px/.exec(query);
    return { matches: min ? px >= Number(min[1]) : max ? px <= Number(max[1]) : false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined };
  }) as unknown as typeof window.matchMedia;
}

function Where() {
  const { pathname, search, hash } = useLocation();
  return <output data-testid="where">{`${pathname}${search}${hash}`}</output>;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/b2/iht"]}>
        {children}
        <Where />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function Page({ from, over }: { from: string; over?: Partial<StepViewerSource["build"]> }) {
  const [open, setOpen] = useState<HTMLElement | null>(null);
  return (
    <>
      <button type="button" onClick={(event) => setOpen(event.currentTarget)}>
        the card
      </button>
      {open ? <StepViewer source={source(over)} view={view} openId={from} returnTo={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

export const mountViewer = (from: string = STEP, over?: Partial<StepViewerSource["build"]>) =>
  render(
    <Providers>
      <Page from={from} over={over} />
    </Providers>,
  );
