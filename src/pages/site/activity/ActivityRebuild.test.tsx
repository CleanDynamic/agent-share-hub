// CS-09b: a rebuilt row draws the builder's note and the rebuild's first change; a rebuild with nothing stored draws the note alone.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const stored = vi.hoisted(() => ({ map: new Map<string, unknown>() }));
vi.mock("@/lib/build", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/build")>()),
  readRebuildStored: async () => stored.map,
}));

import { activityFixture } from "@/dev/fixtures/activity";
import { ActivityView } from "./ActivityView";
import { activityRowOf } from "./activityModel";

const rebuilt = (buildId: string, body: string) =>
  activityRowOf(
    {
      id: "n1",
      kind: "rebuilt",
      body,
      is_read: false,
      created_at: new Date().toISOString(),
      actor: { id: "u2", username: "sam", display_name: "Sam", avatar_url: null },
      actor_id: "u2",
      build: { id: buildId, slug: "x", title: "Inbox triage" },
    } as never,
    null,
  );

function show(row: ReturnType<typeof rebuilt>) {
  const fixture = activityFixture();
  const list = { ...fixture.list, status: "ready" as const, groups: [{ day: "Today", rows: [row] }] };
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ActivityView fit="content" {...fixture} list={list} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => stored.map.clear());

describe("Activity, a rebuilt row (CS-09b)", () => {
  it("carries the rebuild's id on a rebuilt row only", () => {
    expect(rebuilt("b9", "Swapped the model.").rebuildId).toBe("b9");
  });

  it("draws the note and the first change", async () => {
    stored.map.set("b9", { first: { kind: "added", node_id: "n", source_node_id: null, title: "Retry step", field: null, type_label: "Prompt" }, light: false });
    show(rebuilt("b9", "Added a retry."));
    await waitFor(() => expect(screen.getByTestId("activity-rebuild-line").textContent).toMatch(/^Δ Added a prompt/));
    expect(screen.getByTestId("activity-rebuild-note").textContent).toBe("Added a retry.");
  });

  it("draws the note alone for a rebuild with nothing stored", async () => {
    show(rebuilt("b8", "Older rebuild."));
    expect((await screen.findByTestId("activity-rebuild-note")).textContent).toBe("Older rebuild.");
    expect(screen.queryByTestId("activity-rebuild-line")).toBeNull();
  });
});
