// SW-06 Part 4: the build page's session window: every filled fact as a section, in the Session progression's order, and nothing
// about questions, Skip or Not recorded.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { buildSteps, groupKey, type SessionGroup } from "@/lib/build/graph";
import { sessionReaderSections } from "@/lib/build/sessionReader";
import type { NodeTree } from "@/lib/build/types";

import { PartWindow } from "./PartWindow";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => cleanup());

const tree = [{ id: "p1", build_id: "b1", contributor_id: null, updated_at: "", parent_id: null, position: 1, type: "prompt", title: null, note: null, payload: { text: "Plan it", session: "typed-s1" }, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] } as NodeTree];

const group = (over: Partial<SessionGroup> = {}): SessionGroup => ({ key: "typed-s1", kind: "typed", sessionId: null, number: 1, tool: "Claude Code", model: "Sonnet 5.5", startedAt: "2026-10-08", stepNumbers: ["1"], ...over });

function open(g: SessionGroup) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PartWindow steps={buildSteps(tree)} groups={[g]} open={`session:${groupKey(g)}`} onClose={vi.fn()} onGo={vi.fn()} audience="reader" />
    </QueryClientProvider>,
  );
  return screen.getByTestId("part-window");
}

const FULL = group({
  extras: { effort: "high", environment: "cloud_sandbox", isolation: "worktree", ownCopy: "feat/wire-commands", approval_mode: "risky", ms: 1_800_000, tokens: 4000, cost: 1.2, currency: "GBP", showCost: true },
  goal: { condition: "the tests pass", atMost: 40 },
});

describe("the session window on the build page (SW-06 Part 4)", () => {
  it("draws every filled fact as a section, in the progression's order", () => {
    const window = open(FULL);
    const labels = within(window).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(labels.slice(0, 7)).toEqual(["Reasoning effort", "Where it worked", "Own copy of the code", "Isolation", "Approvals", "Worked until", "Time, tokens and cost"]);
    expect(within(window).getByTestId("session-where").textContent).toBe("Cloud sandbox");
    expect(within(window).getByTestId("session-own-copy").textContent).toBe("feat/wire-commands");
    expect(within(window).getByTestId("session-isolation").textContent).toBe("Git worktree");
    expect(within(window).getByTestId("session-approvals").textContent).toBe("Asks before risky actions · acceptEdits");
    expect(within(window).getByTestId("session-goal").textContent).toBe("the tests pass · at most 40 turns");
    expect(within(window).getByTestId("session-cost").textContent).toBe("30 minutes · 4,000 tokens · Cost about £1.20");
  });

  it.each([["worktree", "Git worktree"], ["container", "Container"], ["vm", "Virtual machine"], ["none", "No isolation"]] as const)("says how it was kept apart with no branch stored: %s", (isolation, said) => {
    const window = open(group({ extras: { isolation } }));
    expect(within(window).getByTestId("session-isolation").textContent).toBe(said);
    expect(within(window).queryByTestId("session-own-copy")).toBeNull();
    expect(within(window).queryByTestId("session-where")).toBeNull();
  });

  it("leaves out a fact not recorded, and says nothing of questions, Skip or Not recorded", () => {
    const window = open(group({ extras: { approval_mode: "every" } }));
    expect(within(window).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).not.toContain("Where it worked");
    expect(window.textContent).not.toMatch(/Not recorded|Question \d|Skip|Which harness\?/);
  });

  it("SW-06a P3: shows what the session could reach after its approvals, only when something is filled in", () => {
    const window = open(group({ extras: { approval_mode: "risky", access: [{ system: "code", scope: "write" }, { system: "prod_logs", scope: "read" }] } }));
    const labels = within(window).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(labels.indexOf("Access")).toBe(labels.indexOf("Approvals") + 1);
    expect(within(window).getByTestId("session-access").textContent).toBe("Code (write) · Production logs (read)");
    cleanup();
    const empty = open(group({ extras: { approval_mode: "risky" } }));
    expect(within(empty).queryByTestId("session-access")).toBeNull();
    expect(sessionReaderSections({ tool: null, extras: { access: [] } })).toEqual([]);
  });

  it("keeps tokens and cost from readers until the builder shows them; the time stays", () => {
    expect(sessionReaderSections({ tool: null, extras: { ms: 60_000, tokens: 10, cost: 2 } })).toEqual([{ key: "cost", label: "Time, tokens and cost", value: "1 minute" }]);
    expect(sessionReaderSections({ tool: null, extras: { tokens: 10, cost: 2 } })).toEqual([]);
  });
});
