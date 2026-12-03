// CS-09b: a rebuild on a profile draws its note and first change; a build that is not a rebuild draws neither.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const stored = vi.hoisted(() => ({ map: new Map<string, unknown>() }));
vi.mock("@/lib/build", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/build")>()),
  readRebuildStored: async () => stored.map,
}));

import { ProfileRebuildNote, type BuildEntry } from "./ProfileFeed";

const entry = (rebuild: BuildEntry["rebuild"]) => ({ kind: "build", rebuild }) as unknown as BuildEntry;
const show = (rebuild: BuildEntry["rebuild"]) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ProfileRebuildNote entry={entry(rebuild)} />
    </QueryClientProvider>,
  );

beforeEach(() => stored.map.clear());

describe("profile rebuild note (CS-09b)", () => {
  it("draws the note and the first change", async () => {
    stored.map.set("b1", { first: { kind: "removed", node_id: "n", source_node_id: "s", title: "Old step", field: null, type_label: "Prompt" }, light: false });
    show({ id: "b1", note: "Dropped the old step." });
    await waitFor(() => expect(screen.getByTestId("profile-rebuild-line").textContent).toBe("Δ Removed the prompt 'Old step'"));
    expect(screen.getByTestId("profile-rebuild-note").textContent).toBe("Dropped the old step.");
  });

  it("draws the note alone on an older rebuild, and nothing on a build that is not one", async () => {
    const { unmount } = show({ id: "b2", note: "Older." });
    expect((await screen.findByTestId("profile-rebuild-note")).textContent).toBe("Older.");
    expect(screen.queryByTestId("profile-rebuild-line")).toBeNull();
    unmount();
    show(null);
    expect(screen.queryByTestId("profile-rebuild")).toBeNull();
  });
});
