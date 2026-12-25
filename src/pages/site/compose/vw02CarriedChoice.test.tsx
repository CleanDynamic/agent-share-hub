// VW-02: the suggestion viewer's Use this lands in the composer with its choice, and useUseThis makes it once, as if pressed there.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
const social = vi.hoisted(() => ({ getComment: vi.fn(), markSuggestionUsed: vi.fn(async () => undefined) }));
vi.mock("@/lib/social", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/social")>()), getComment: social.getComment, markSuggestionUsed: social.markSuggestionUsed }));

import type { NodeTree } from "@/lib/build";
import { buildSteps } from "@/lib/build/graph";
import { carryChoice, type Choice } from "@/lib/build/useThis";

import { useUseThis } from "./useUseThis";

const WAS = "Write five rows and stop.";
const SUGGESTED = "Write five rows and stop. Then check.";
const step = (text: string) => ({ id: "p1", build_id: "b1", parent_id: null, position: 0, type: "prompt", title: "Rows", note: null, payload: { text }, source_ref: null, event_id: null, is_gap: false, children: [] }) as unknown as NodeTree;
const comment = (over: Record<string, unknown> = {}) => ({ id: "c1", buildId: "b1", nodeId: "p1", parentId: null, authorId: "tom", author: { id: "tom", username: "tom", displayName: "Tom", avatarUrl: null }, body: "", workKind: "suggestion", snapshot: { type: "prompt", title: "Rows", payload: { text: SUGGESTED }, was: { title: "Rows", payload: { text: WAS } } }, createdAt: "2026-12-01T09:00:00Z", usedAt: null, deletedAt: null, ...over });

const track = vi.fn(async (_sentence: string, task: () => Promise<unknown>) => task());
/* The composer's write reports its own failure and resolves either way: only a step that holds the credit was written. */
const take = vi.fn();
let written: NodeTree[] = [];
const writes = async (_id: string, words: object, credit: object) => {
  written = [{ ...step(""), payload: { ...words, credit } } as unknown as NodeTree];
};
let address = "";
function Harness({ live }: { live: string }) {
  const at = useLocation();
  address = `${at.search}|${JSON.stringify(at.state)}`;
  const [tree] = useState(() => [step(live)]);
  return <>{useUseThis({ buildId: "b1", tree, steps: buildSteps(tree), phone: false, track: track as never, take: take as never, takeGroup: async () => undefined, current: () => written })}</>;
}
const show = async (live: string, choice: Choice | null) => {
  await act(async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[{ pathname: "/compose/b1", search: "?use=c1", state: choice ? carryChoice("c1", choice) : null }]}>
          <Harness live={live} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  });
};
const taken = () => JSON.stringify(take.mock.calls[0]);

beforeEach(() => {
  track.mockClear();
  take.mockReset().mockImplementation(writes);
  written = [];
  social.markSuggestionUsed.mockClear();
  social.getComment.mockResolvedValue(comment());
});

describe("a choice the suggestion viewer sent", () => {
  it.each([
    ["both", "Write ten rows and stop.", "Write ten rows and stop. Then check."],
    ["only", "Write ten rows and stop.", SUGGESTED],
    ["use", WAS, SUGGESTED],
  ] as const)("%s is made once, in one history step, with no panel", async (choice, live, words) => {
    await show(live, choice);
    await waitFor(() => expect(social.markSuggestionUsed).toHaveBeenCalledWith("c1"));
    expect([track.mock.calls.length, take.mock.calls.length]).toEqual([1, 1]);
    expect(taken()).toContain(words);
    expect(screen.queryByRole("button", { name: "Keep mine" })).toBeNull();
    await waitFor(() => expect(address).toBe("|null"));
  });

  it("with none sent, or one the step no longer offers, the panel asks as it always did", async () => {
    await show("Write ten rows and stop.", null);
    expect(await screen.findByRole("button", { name: "Keep mine" })).toBeTruthy();
    document.body.innerHTML = "";
    await show("Write ten rows and stop.", "use");
    expect(await screen.findByRole("button", { name: "Keep mine" })).toBeTruthy();
    expect(take).not.toHaveBeenCalled();
  });

  it("one already used is not made again", async () => {
    social.getComment.mockResolvedValue(comment({ usedAt: "2026-12-20T10:00:00Z" }));
    await show(WAS, "use");
    await act(async () => undefined);
    expect(take).not.toHaveBeenCalled();
  });

  it("a write that fails leaves the panel to press again", async () => {
    take.mockResolvedValueOnce(undefined);
    await show(WAS, "use");
    const press = await screen.findByTestId("use-use");
    expect(take).toHaveBeenCalledTimes(1);
    await act(async () => fireEvent.click(press));
    expect(take).toHaveBeenCalledTimes(2);
  });
});
