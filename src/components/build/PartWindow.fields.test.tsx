// CS-04 P3: the part window shows every field the builder filled in, a credit line, Comment on this step, Suggest an edit or Edit;
// the session window has Comment on this session, Rebuild from here and its comment count.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const listComments = vi.fn();
vi.mock("@/lib/social", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/social")>()), listComments: (...args: unknown[]) => listComments(...args) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { buildSteps, groupKey, sessionGroups } from "@/lib/build/graph";
import { refTo } from "@/lib/build/thread";
import { nestComments, type BuildComment } from "@/lib/social";
import type { NodeTree } from "@/lib/build/types";

import { PartWindow } from "./PartWindow";
import { partFieldsOf } from "./partFields";
import { StepWindowKitProvider, type StepWindowKit } from "./stepWindowKit";

const node = (over: Partial<NodeTree>): NodeTree =>
  ({ id: "n", build_id: "b1", parent_id: null, position: 1, type: "prompt", title: null, note: null, payload: { text: "x" }, source_ref: null, event_id: null, is_gap: false, created_at: "2026-10-07T09:00:00.000Z", children: [], ...over }) as NodeTree;

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  listComments.mockReset();
  listComments.mockResolvedValue({ comments: [], rows: [], nextAfter: null });
});
afterEach(() => cleanup());

const comment = (id: string, nodeId: string): BuildComment => ({ id, buildId: "b1", nodeId, parentId: null, authorId: "a", author: { id: "a", username: "sam", displayName: "Sam", avatarUrl: null }, body: "Hi", isHidden: false, createdAt: "2026-12-01T09:00:00Z", editedAt: null });

function open(nodes: NodeTree[], id: string, over: Partial<StepWindowKit> | null = {}, rows: BuildComment[] = []) {
  listComments.mockResolvedValue({ comments: nestComments(rows), rows, nextAfter: null });
  const kit: StepWindowKit | null = over === null ? null : { buildId: "b1", builder: false, onComment: vi.fn(), onSuggest: vi.fn(), onEdit: vi.fn(), onRebuild: vi.fn(), ...over };
  const onClose = vi.fn();
  const steps = buildSteps(nodes);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <StepWindowKitProvider kit={kit}>
        <PartWindow steps={steps} groups={sessionGroups(steps, [], {}, { "typed-a": { tool: "claude-code", date: "2026-10-12" } })} open={refTo({ kind: "node", id })} onClose={onClose} onGo={vi.fn()} />
      </StepWindowKitProvider>
    </QueryClientProvider>,
  );
  return { kit, onClose };
}

describe("the fields each kind's window shows", () => {
  it("a check: method, reviewer, scoring and model tested, beside its existing body", () => {
    const check = node({ id: "c", type: "eval_run", payload: { tested: "It loads", passing: "Lighthouse 90", method: "automated", reviewer: "client", scoring: { how: "metric", target: "90 or more" }, model_tested: { model: "claude-sonnet-5-5", version: "2026-10" } } });
    const rows = partFieldsOf(buildSteps([check])[0]);
    expect(rows.map((row) => row.label)).toEqual(["How it was tested", "Who judged it", "Scored by", "Model tested"]);
    expect(rows.find((row) => row.key === "scoring")?.value).toBe("Metric against a target · 90 or more");
    open([check], "c", null);
    expect(screen.getAllByText("It loads").length).toBeTruthy();
    expect(screen.getAllByTestId("part-field")).toHaveLength(4);
  });

  it("holds nothing for a field not filled", () => {
    expect(partFieldsOf(buildSteps([node({ id: "c", type: "eval_run", payload: { tested: "It loads", passing: "ok" } })])[0])).toEqual([]);
  });

  it("an agent: role, memory, limits and where its output goes", () => {
    const agent = node({ id: "a", type: "agent_config", payload: { system_prompt: "Run it.", role: "Cook", memory: "Orders", limits: ["No refunds"], output: "The kitchen sheet" } });
    const keys = partFieldsOf(buildSteps([agent])[0]).map((row) => row.key);
    expect(keys).toEqual(expect.arrayContaining(["role", "memory", "limits", "output"]));
  });

  it("a code step keeps its Copy code button", () => {
    open([node({ id: "k", type: "code", payload: { source: "x = 1", language: "python", filename: "a.py", part_of: "app" } })], "k", null);
    expect(screen.getByRole("button", { name: "Copy code" })).toBeTruthy();
    expect(screen.getByText("Part of the app")).toBeTruthy();
  });
});

describe("the credit and the footer", () => {
  const tool = node({ id: "t", type: "manual_step", payload: { text: "Deploy it", credit: { kind: "from", by: "ana", build: "Starter" } } });

  it("draws the credit line, Comment on Step n, and Suggest an edit as the footer's one button", () => {
    const { kit, onClose } = open([tool], "t");
    expect(screen.getByTestId("window-credit").textContent).toBe("From Starter by @ana");
    fireEvent.click(screen.getByRole("button", { name: /^Comment on Step/ }));
    expect(kit?.onComment).toHaveBeenCalledWith({ kind: "step", id: "t" });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Suggest an edit" }));
    expect(kit?.onSuggest).toHaveBeenCalledWith("t");
    expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
  });

  it("gives the builder Edit in place of Suggest an edit", () => {
    open([tool], "t", { builder: true });
    expect(screen.queryByRole("button", { name: "Suggest an edit" })).toBeNull();
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
  });

  it("draws none of it without a kit", () => {
    open([tool], "t", null);
    expect(screen.queryByTestId("window-credit")).toBeNull();
    expect(screen.queryByRole("button", { name: "Comment on this step" })).toBeNull();
  });
});

describe("the session window", () => {
  const nodes = [node({ id: "p1", position: 1, payload: { text: "One", session: "typed-a" } }), node({ id: "p2", position: 2, payload: { text: "Two", session: "typed-a" } })];

  it("has Comment on this session, Rebuild from here and the comment count, once, in its footer (LC-06)", async () => {
    const steps = buildSteps(nodes);
    const groups = sessionGroups(steps, [], {}, { "typed-a": { tool: "claude-code", date: "2026-10-12" } });
    listComments.mockResolvedValue({ comments: [], rows: [comment("c1", "p1"), comment("c2", "p2")], nextAfter: null });
    const kit: StepWindowKit = { buildId: "b1", builder: false, onComment: vi.fn(), onSuggest: vi.fn(), onRebuild: vi.fn() };
    const key = groupKey(groups[0]);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <StepWindowKitProvider kit={kit}>
          <PartWindow steps={steps} groups={groups} open={refTo({ kind: "session", id: key })} onClose={vi.fn()} onGo={vi.fn()} />
        </StepWindowKitProvider>
      </QueryClientProvider>,
    );
    const footer = screen.getByTestId("modal-footer");
    await waitFor(() => expect(within(footer).getByTestId("window-comment-count").textContent).toBe("2 comments"));
    expect(screen.queryByTestId("session-comment-count")).toBeNull();
    fireEvent.click(within(footer).getByRole("button", { name: "Rebuild from here" }));
    expect(kit.onRebuild).toHaveBeenCalledWith(key);
    expect(within(footer).queryByRole("button", { name: "Suggest an edit" })).toBeNull();
  });
});
