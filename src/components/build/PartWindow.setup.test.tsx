// SW-05a Part 4: what a setup name opens: the item's read-only window, with its sections and "Session 2 setup" in its place line.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const listComments = vi.fn();
vi.mock("@/lib/social", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/social")>()), listComments: (...args: unknown[]) => listComments(...args) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { buildSteps } from "@/lib/build/graph";
import { setupItemViews } from "@/lib/build/setupWindow";
import { refTo } from "@/lib/build/thread";
import type { NodeTree } from "@/lib/build/types";

import { PartWindow, type PartWindowProps } from "./PartWindow";

const node = (id: string, type: string, payload: Record<string, unknown>, position: number, title: string | null = null): NodeTree =>
  ({ id, build_id: "b1", parent_id: null, position, type, title, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] }) as NodeTree;

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  listComments.mockResolvedValue({ comments: [], rows: [], nextAfter: null });
});
afterEach(() => cleanup());

const S = "typed-s2";
const tree: NodeTree[] = [
  node("p1", "prompt", { text: "Plan it", session: S }, 1),
  node("i1", "document", { title: "CLAUDE.md", text: "Answer in plain words.", path: "CLAUDE.md", setup: { session: S, kind: "instructions" } }, 2),
  node("k1", "document", { skill: { name: "review-kit", description: "Reviews a diff" }, setup: { session: S, kind: "skill" } }, 3),
  node("v1", "tool", { service: "Linear", server: { type: "http", url: "https://mcp.linear.app/sse" }, setup: { session: S, kind: "server" } }, 4),
  node("h1", "document", { source: "npm test", rule: { when: "Stop" }, setup: { session: S, kind: "rule" } }, 5),
];
const views = setupItemViews(tree, (key) => (key === S ? 2 : null));

function open(id: string, over: Partial<PartWindowProps> = {}) {
  const props: PartWindowProps = { steps: buildSteps(tree), groups: [], open: refTo({ kind: "node", id }), onClose: vi.fn(), onGo: vi.fn(), setupItems: views, ...over };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PartWindow {...props} />
    </QueryClientProvider>,
  );
  return props;
}

describe("a setup item's window (SW-05a Part 4)", () => {
  it.each([
    ["i1", "Instructions", "CLAUDE.md", ["Kind", "Read", "Where it sat", "Contents"]],
    ["k1", "Skill", "review-kit", ["Kind", "Read", "Description"]],
    ["v1", "MCP server", "Linear", ["Kind", "Read", "Connection", "Address"]],
    ["h1", "Hook", "npm test", ["Kind", "Read", "When it starts", "Command"]],
  ])("%s, a %s, opens its own window with its sections and Session 2 setup in its place line", (id, kind, name, labels) => {
    open(id, { audience: "maker", onEditSetup: vi.fn() });
    const window = screen.getByTestId("part-window");
    expect(within(window).getByRole("heading", { name })).toBeTruthy();
    expect(window.textContent).toContain(`${kind} · Session 2 setup`);
    const sections = within(window).getByTestId("setup-window-sections");
    expect(within(sections).getAllByRole("term").map((term) => term.textContent)).toEqual(labels);
  });

  it("Back returns to the session", () => {
    const props = open("i1", { audience: "maker" });
    fireEvent.click(screen.getByRole("button", { name: "Back to Session 2" }));
    expect(props.onGo).toHaveBeenCalledWith(`session:${S}`);
  });

  it("in the composer, Edit setup opens the session's whole Setup", () => {
    const onEditSetup = vi.fn();
    open("k1", { audience: "maker", onEditSetup });
    fireEvent.click(screen.getByRole("button", { name: "Edit setup" }));
    expect(onEditSetup).toHaveBeenCalledWith(S);
  });

  it("on the build page a reader gets no Edit", () => {
    open("v1", { audience: "reader" });
    expect(screen.getByTestId("part-window").textContent).toContain("MCP server · Session 2 setup");
    expect(screen.queryByRole("button", { name: "Edit setup" })).toBeNull();
  });

  it("a repository placed with the setup opens the same window, labelled by its Usage", () => {
    const withRepo = [...tree, node("r1", "repo", { step: true, session: S, url: "https://github.com/owner/shop-docs", usage: ["context"] }, 6, "owner/shop-docs")];
    const repo = setupItemViews(withRepo, () => 2).find((view) => view.id === "r1");
    expect(repo?.place).toBe("GitHub repository · Session 2 setup");
    expect(repo?.sections).toEqual([
      { label: "Kind", value: "GitHub repository" },
      { label: "Usage", value: "Provided as model context" },
      { label: "Link", value: "https://github.com/owner/shop-docs" },
    ]);
  });
});
