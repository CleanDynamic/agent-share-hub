// CS-16: a freshly attached step reads live. While the build is on its way the saved copy is drawn, whole (a code step's lines
// included), and it never says "No longer in the build": that line waits until the build is read and the step is not in it.

import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { BuildReading } from "./useBuildReader";

const reading: { current: BuildReading } = { current: { state: "loading", view: null, published: false, build: null } };
vi.mock("./useBuildReader", () => ({ useBuildReader: () => reading.current }));
vi.mock("@/lib/build/nodes", () => ({ upsertNode: vi.fn(), getNodeTree: vi.fn(), reorderNodes: vi.fn(), deleteNode: vi.fn() }));
vi.mock("@/lib/build/nodeTypes", () => ({ getNodeType: vi.fn() }));

import { PieceView } from "./PieceView";

const build = { id: "b1", slug: "resume-screener", title: "Resume screener" };
const saved = { type: "code", title: "Rubric", payload: { source: "score = 0", session: "k1" } };
const draw = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PieceView piece={{ kind: "step", id: "n2" }} build={build} saved={saved} badge="2" />
      </MemoryRouter>
    </QueryClientProvider>,
  );

afterEach(() => cleanup());

describe("PieceView while the build is read", () => {
  it("draws the saved copy whole, with a code step's mono line (WD-14: never its code), and does not say it is gone", () => {
    reading.current = { state: "loading", view: null, published: false, build: null };
    draw();
    expect(screen.getByTestId("piece-view").textContent).toContain("1 line");
    expect(screen.getByTestId("piece-view").textContent).not.toContain("score = 0");
    expect(screen.queryByTestId("piece-view-gone")).toBeNull();
  });

  it("says nothing of the kind for a draft's copy either", () => {
    reading.current = { state: "found", view: null, published: false, build: null };
    draw();
    expect(screen.queryByTestId("piece-view-gone")).toBeNull();
  });

  it("says No longer in the build once the build is gone", () => {
    reading.current = { state: "missing", view: null, published: false, build: null };
    draw();
    expect(screen.getByTestId("piece-view-gone").textContent).toBe("No longer in the build");
  });
});
