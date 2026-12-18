// SW-02 P4: a step's window lists what was sent with it, and a tile's window says which step it is part of.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const listComments = vi.fn();
vi.mock("@/lib/social", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/social")>()), listComments: (...args: unknown[]) => listComments(...args) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { buildSteps } from "@/lib/build/graph";
import { refTo } from "@/lib/build/thread";
import type { NodeTree } from "@/lib/build/types";

import { PartWindow } from "./PartWindow";

const node = (id: string, type: string, payload: Record<string, unknown>, position: number, parent: string | null = null, children: NodeTree[] = [], title: string | null = null): NodeTree =>
  ({ id, build_id: "b1", parent_id: parent, position, type, title, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children }) as NodeTree;

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  listComments.mockResolvedValue({ comments: [], rows: [], nextAfter: null });
});
afterEach(() => cleanup());

/** Step 1: code holding a dataset and a repository. */
const tree = (): NodeTree[] => [
  node("c1", "code", { source: "run()" }, 1, null, [node("d1", "dataset", { step: true, description: "Tickets" }, 1, "c1", [], "tickets.csv"), node("r1", "repo", { step: true, url: "https://github.com/a/b" }, 2, "c1", [], "a/b")], "Router"),
];

function open(id: string, nodes: NodeTree[] = tree()) {
  const onGo = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PartWindow steps={buildSteps(nodes)} groups={[]} open={refTo({ kind: "node", id })} onClose={vi.fn()} onGo={onGo} audience="maker" />
    </QueryClientProvider>,
  );
  return onGo;
}

describe("the windows of a group (SW-02 P4)", () => {
  it("lists the tiles sent with a step, each opening its own window", () => {
    const onGo = open("c1");
    const rows = within(screen.getByTestId("edge-inputs")).getAllByTestId("edge-row");
    expect(rows.map((row) => row.textContent)).toEqual([expect.stringContaining("1.2"), expect.stringContaining("1.3")]);
    expect(screen.queryByText("Sent with it")).toBeNull();
    fireEvent.click(rows[1]);
    expect(onGo).toHaveBeenCalledWith(refTo({ kind: "node", id: "r1" }));
  });

  it("names a tile inside a step by its number and the step it is part of, with a row that opens that step", () => {
    const onGo = open("d1");
    expect(screen.getByRole("dialog").textContent).toContain("Step 1.2 · Dataset · Part of Step 1");
    fireEvent.click(within(screen.getByTestId("part-of-row")).getByTestId("part-row"));
    expect(onGo).toHaveBeenCalledWith(refTo({ kind: "node", id: "c1" }));
  });

  it("calls a check's files its test cases, numbered inside it", () => {
    open("k1", [node("k1", "eval_run", { tested: "Routes right", passing: "38 of 40" }, 1, null, [node("f1", "document", { step: true, title: "cases.csv" }, 1, "k1")], "Accuracy")]);
    expect(within(screen.getByTestId("edge-inputs")).getByTestId("edge-row").textContent).toContain("test case");
    expect(screen.queryByText("Sent with it")).toBeNull();
    expect(within(screen.getByTestId("edge-inputs")).getByTestId("edge-row").textContent).toContain("1.2");
  });
});
