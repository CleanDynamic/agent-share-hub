// CS-13b: a session and a part draw every step with live numbers; hiding keeps the head and the count; a removed piece and an old
// copy draw what was kept, with their lines.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/build/nodes", () => ({ upsertNode: vi.fn(), getNodeTree: vi.fn(), reorderNodes: vi.fn(), deleteNode: vi.fn() }));
vi.mock("@/lib/build/nodeTypes", () => ({ getNodeType: vi.fn() }));

import type { NodeTree } from "@/lib/build/types";
import { readerViewOf } from "@/pages/site/build/readerView";

import { PieceView } from "./PieceView";

const node = (id: string, position: number, text: string, session: string, over: Partial<NodeTree> = {}): NodeTree =>
  ({
    id,
    build_id: "b",
    parent_id: null,
    position,
    type: "prompt",
    title: null,
    note: null,
    payload: { text, session },
    source_ref: { source: "transcript", session_id: "x", index: 0, import_session_id: session },
    event_id: null,
    is_gap: false,
    created_at: "2026-10-07T09:00:00.000Z",
    updated_at: "2026-10-07T09:00:00.000Z",
    children: [],
    ...over,
  }) as NodeTree;

const making = {
  sessions_meta: { s1: { tool: "claude-code", date: "2026-10-01", title: "Brief", workstream: "w1" }, s2: { tool: "cursor", date: "2026-10-02", title: "Build", workstream: "w2" } },
  workstreams: [{ key: "w1", name: "Words" }, { key: "w2", name: "Page" }],
};
const tree = [node("n1", 1, "Write the brief", "s1"), node("n2", 2, "Tighten the brief", "s1"), node("n3", 3, "Build the page", "s2"), node("n4", 4, "Add the menu", "s2")];
const view = readerViewOf({ making } as never, tree, new Map());
const build = { id: "b", slug: "bakery", title: "Bakery homepage" };

const draw = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

afterEach(() => cleanup());

const has = (root: HTMLElement, words: string) => within(root).queryAllByText(words).length > 0;

describe("PieceView", () => {
  it("draws a session with its head and every step, numbered as the build numbers them", () => {
    draw(<PieceView piece={{ kind: "session", key: "s2" }} build={build} reader={view} />);
    const piece = screen.getByTestId("piece-view");
    expect(has(piece, "Build the page")).toBe(true);
    expect(has(piece, "Add the menu")).toBe(true);
    expect(has(piece, "Write the brief")).toBe(false);
    expect(piece.textContent).toMatch(/3PromptBuild the page/);
    expect(piece.textContent).toMatch(/4PromptAdd the menu/);
  });

  it("draws a part with its outline, every session and every step", () => {
    draw(<PieceView piece={{ kind: "part", key: "w1" }} build={build} reader={view} />);
    const piece = screen.getByTestId("piece-view");
    expect(piece.querySelector('[data-testid="workstream-head"]')).not.toBeNull();
    expect(has(piece, "Write the brief")).toBe(true);
    expect(has(piece, "Tighten the brief")).toBe(true);
    expect(has(piece, "Build the page")).toBe(false);
  });

  it("hides the steps and keeps the head and the count; opening brings every step back", () => {
    draw(<PieceView piece={{ kind: "session", key: "s1" }} build={build} reader={view} />);
    const toggle = screen.getByTestId("piece-view-toggle");
    expect(toggle.textContent).toBe("Hide steps");
    fireEvent.click(toggle);
    expect(toggle.textContent).toBe("Show 2 steps");
    expect(screen.getByTestId("piece-view").getAttribute("data-collapsed")).toBe("true");
    expect(screen.getByTestId("session-head")).toBeTruthy();
    fireEvent.click(toggle);
    expect(toggle.textContent).toBe("Hide steps");
    expect(has(screen.getByTestId("piece-view"), "Write the brief")).toBe(true);
    expect(has(screen.getByTestId("piece-view"), "Tighten the brief")).toBe(true);
  });

  it("links to the piece's address in one line that does not say the kind again", () => {
    draw(<PieceView piece={{ kind: "session", key: "s2" }} build={build} reader={view} />);
    const link = screen.getByRole("link", { name: "Open in Bakery homepage" });
    expect(link.getAttribute("href")).toBe("/b2/bakery#session-s2");
  });

  it("draws the saved copy of a piece the build no longer has, with 'No longer in the build' beside the link", () => {
    const saved = { title: "Gone", model: null, prompts: [{ text: "First saved words" }], nodes: [{ id: "x1", type: "prompt", title: null, note: null, payload: { text: "First saved words" }, children: [] }, { id: "x2", type: "prompt", title: null, note: null, payload: { text: "Second saved words" }, children: [] }], source: {} };
    draw(<PieceView piece={{ kind: "session", key: "gone" }} build={build} reader={view} saved={saved} />);
    const piece = screen.getByTestId("piece-view");
    expect(piece.getAttribute("data-source")).toBe("saved");
    expect(has(piece, "First saved words")).toBe(true);
    expect(has(piece, "Second saved words")).toBe(true);
    expect(screen.getByTestId("piece-view-gone").textContent).toBe("No longer in the build");
    expect(screen.queryByTestId("piece-view-old")).toBeNull();
  });

  it("draws an old session copy (prompt text only) as prompt tiles, with 'Saved before full copies were kept'", () => {
    const old = { title: "Old", model: null, prompts: [{ text: "Only the words" }, { text: "And these" }], source: {} };
    draw(<PieceView piece={{ kind: "session", key: "gone" }} build={build} reader={view} saved={old} />);
    const piece = screen.getByTestId("piece-view");
    expect(has(piece, "Only the words")).toBe(true);
    expect(has(piece, "And these")).toBe(true);
    expect(screen.getByTestId("piece-view-old").textContent).toBe("Saved before full copies were kept");
  });

  it("draws a quote's saved copy even when the build still has the piece", () => {
    const quoted = { type: "session", title: "As quoted", payload: {}, steps: [], nodes: [{ id: "q1", type: "prompt", title: null, note: null, payload: { text: "As it was when quoted" }, children: [] }], source: {} };
    draw(<PieceView piece={{ kind: "session", key: "s1" }} build={build} reader={view} saved={quoted} prefer="saved" />);
    const piece = screen.getByTestId("piece-view");
    expect(has(piece, "As it was when quoted")).toBe(true);
    expect(has(piece, "Write the brief")).toBe(false);
    expect(screen.queryByTestId("piece-view-gone")).toBeNull();
  });
});
