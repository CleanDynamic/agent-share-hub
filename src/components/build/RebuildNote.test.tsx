// CS-09b: the note and the first change, drawn one way; the note alone for a rebuild from before the migration.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const stored = vi.hoisted(() => ({ map: new Map<string, unknown>() }));
vi.mock("@/lib/build", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/build")>()),
  readRebuildStored: async () => stored.map,
}));

import type { NodeTree } from "@/lib/build";
import { RebuildNote, useRebuildLine } from "./RebuildNote";

const tree = [{ id: "a", children: [{ id: "d4", children: [] }] }] as unknown as NodeTree[];

function Probe({ id, fallback }: { id: string; fallback?: string | null }) {
  const line = useRebuildLine(id, tree, fallback ?? null);
  return <RebuildNote note="Swapped the model." line={line} />;
}

const renderProbe = (props: { id: string; fallback?: string | null }) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Probe {...props} />
    </QueryClientProvider>,
  );

beforeEach(() => stored.map.clear());

describe("RebuildNote (CS-09b)", () => {
  it("draws the note and the first change together", async () => {
    stored.map.set("b1", { first: { kind: "changed", node_id: "d4", source_node_id: "s4", title: "Build the homepage", field: "text", type_label: "Prompt" }, light: false });
    renderProbe({ id: "b1" });
    await waitFor(() => expect(screen.getByTestId("rebuild-note-line-line").textContent).toBe("Δ Changed the prompt of Step 2 'Build the homepage'"));
    expect(screen.getByTestId("rebuild-note-line-note").textContent).toBe("Swapped the model.");
  });

  it("draws the note alone for a rebuild with nothing stored, or keeps the line CS-09 worked out", async () => {
    renderProbe({ id: "old" });
    expect(await screen.findByTestId("rebuild-note-line-note")).toBeTruthy();
    expect(screen.queryByTestId("rebuild-note-line-line")).toBeNull();
  });

  it("falls back to the computed line until the migration is applied", async () => {
    renderProbe({ id: "old", fallback: "Δ changed the prompt" });
    expect((await screen.findByTestId("rebuild-note-line-line")).textContent).toBe("Δ changed the prompt");
  });

  it("draws nothing when there is neither", () => {
    const { container } = render(<RebuildNote note={null} line={null} />);
    expect(container.firstChild).toBeNull();
  });
});
