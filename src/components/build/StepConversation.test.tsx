// CS-04 P2: credit under the place line, the step's conversation, and the footer's Suggest an edit or Edit.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const listComments = vi.fn();
vi.mock("@/lib/social", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/social")>()), listComments: (...args: unknown[]) => listComments(...args) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { buildSteps } from "@/lib/build/graph";
import { conversationHead, StepWindowKitProvider, type StepWindowKit } from "./stepWindowKit";
import { creditLine } from "@/lib/build/credit";
import { nestComments, type BuildComment } from "@/lib/social";
import type { NodeTree } from "@/lib/build/types";

import { FullPromptWindow } from "./FullPromptWindow";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  listComments.mockReset();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const node = (payload: Record<string, unknown>, source_ref: unknown = null): NodeTree =>
  ({ id: "p1", build_id: "b1", parent_id: null, position: 1, type: "prompt", title: null, note: null, payload, source_ref, event_id: null, is_gap: false, created_at: "", children: [] }) as NodeTree;

const row = (id: string, nodeId: string | null, body: string, at: string, handle = "sam"): BuildComment => ({ id, buildId: "b1", nodeId, parentId: null, authorId: handle, author: { id: handle, username: handle, displayName: handle, avatarUrl: null }, body, isHidden: false, createdAt: at, editedAt: null });

function show(payload: Record<string, unknown>, kitOver: Partial<StepWindowKit> = {}, rows: BuildComment[] = [], source_ref: unknown = null) {
  listComments.mockResolvedValue({ comments: nestComments(rows), rows, nextAfter: null });
  const kit: StepWindowKit = { buildId: "b1", builder: false, onComment: vi.fn(), onSuggest: vi.fn(), onEdit: vi.fn(), ...kitOver };
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <StepWindowKitProvider kit={kit}>
          <FullPromptWindow steps={buildSteps([node({ text: "Build it.", ...payload }, source_ref)])} openId="p1" mode="reader" onClose={onClose} />
        </StepWindowKitProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { kit, onClose };
}

describe("the credit line", () => {
  it("reads a used suggestion and a copied step", () => {
    expect(creditLine({ kind: "suggested", by: "kofi", at: "2026-12-02" })).toBe("Suggested by @kofi · used 2 Dec");
    expect(creditLine({ kind: "from", by: "ana", build: "Tailwind 4 starter" })).toBe("From Tailwind 4 starter by @ana");
    expect(creditLine(null)).toBeNull();
  });

  it("is drawn under the place line from payload.credit, else from source_ref", async () => {
    show({ credit: { kind: "suggested", by: "kofi", at: "2026-12-02" } });
    expect(screen.getByTestId("window-credit").textContent).toBe("Suggested by @kofi · used 2 Dec");
    cleanup();
    show({}, {}, [], { build: "Tailwind 4 starter", by: "ana" });
    expect(screen.getByTestId("window-credit").textContent).toBe("From Tailwind 4 starter by @ana");
    cleanup();
    show({});
    expect(screen.queryByTestId("window-credit")).toBeNull();
  });
});

describe("the step's conversation", () => {
  it("is headed by its counts, lists this step's comments in time order, and not another step's", async () => {
    show({}, {}, [row("c2", "p1", "It does now.", "2026-12-01T10:00:00Z", "maya"), row("c1", "p1", "Does this work?", "2026-12-01T09:00:00Z"), row("c3", "other", "Elsewhere", "2026-12-01T11:00:00Z")]);
    await waitFor(() => expect(screen.getByTestId("step-conversation").querySelector("h3")?.textContent).toBe("2 comments"));
    const items = screen.getAllByTestId("step-comment").map((el) => el.textContent ?? "");
    expect(items[0]).toContain("@sam");
    expect(items[0]).toContain("Does this work?");
    expect(items[1]).toContain("@maya");
    expect(screen.queryByText(/Elsewhere/)).toBeNull();
  });

  it("shows a used suggestion as '1 suggestion · Used' with the reason and the line it replaced", async () => {
    show({ credit: { kind: "suggested", by: "kofi", at: "2026-12-02", reason: "Tailwind 4 has no config file.", was: "Put the palette in tailwind.config.js." } });
    await waitFor(() => expect(screen.getByTestId("step-conversation").querySelector("h3")?.textContent).toBe("1 suggestion · Used"));
    const used = screen.getByTestId("used-suggestion");
    expect(used.textContent).toContain("@kofi");
    expect(used.textContent).toContain("Tailwind 4 has no config file.");
    expect(used.textContent).toContain("Was");
    expect(used.textContent).toContain("Put the palette in tailwind.config.js.");
  });

  it("counts comments and a suggestion together", () => {
    expect(conversationHead(3, { kind: "suggested", by: "k" })).toBe("3 comments · 1 suggestion · Used");
    expect(conversationHead(1, null)).toBe("1 comment");
    expect(conversationHead(0, null)).toBe("No comments");
  });

  it("Comment on Step 1 sets the comment box to this step and closes the window", async () => {
    const { kit, onClose } = show({});
    fireEvent.click(await screen.findByRole("button", { name: "Comment on Step 1" }));
    expect(kit.onComment).toHaveBeenCalledWith({ kind: "step", id: "p1" });
    expect(onClose).toHaveBeenCalled();
  });
});

describe("the footer", () => {
  it("offers a reader Suggest an edit as its one button (WD-01: Escape and the close square close it)", async () => {
    const { kit, onClose } = show({});
    const footer = screen.getByTestId("modal-footer");
    expect(within(footer).getAllByRole("button")).toHaveLength(1);
    expect(within(footer).queryByRole("button", { name: "Edit" })).toBeNull();
    fireEvent.click(within(footer).getByRole("button", { name: "Suggest an edit" }));
    expect(kit.onSuggest).toHaveBeenCalledWith("p1");
    expect(onClose).toHaveBeenCalled();
  });

  it("offers the builder Edit instead, which opens the composer at this step", async () => {
    const { kit } = show({}, { builder: true });
    const footer = screen.getByTestId("modal-footer");
    expect(within(footer).queryByRole("button", { name: "Suggest an edit" })).toBeNull();
    fireEvent.click(within(footer).getByRole("button", { name: "Edit" }));
    expect(kit.onEdit).toHaveBeenCalledWith("p1");
  });

  it("draws none of it without a kit (the composer's window)", () => {
    render(
      <MemoryRouter>
        <FullPromptWindow steps={buildSteps([node({ text: "Build it." })])} openId="p1" mode="reader" onClose={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId("step-conversation")).toBeNull();
    expect(screen.queryByRole("button", { name: "Suggest an edit" })).toBeNull();
  });
});
