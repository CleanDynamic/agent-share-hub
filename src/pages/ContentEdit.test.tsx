// FX-01. Posting an update still writes the changelog entry and flags every
// library copy, and no longer calls the removed version update function.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

const { OWNER, ITEM, calls } = vi.hoisted(() => ({
  OWNER: "11111111-2222-4333-8444-555555555555",
  ITEM: "7b2f1c1e-3b6a-4f77-9d52-0f2c8b1b9a11",
  calls: {
    inserts: [] as { table: string; row: unknown }[],
    updates: [] as { table: string; patch: unknown; eq: [string, unknown] }[],
    invoke: vi.fn(),
  },
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ isLoggedIn: true, loading: false, profile: { id: OWNER }, user: { id: OWNER } }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const item = {
    id: ITEM, creator_id: OWNER, title: "Inbox triage", description: "", difficulty: "beginner",
    content_type: "prompt", ai_tools: [], current_version: "1.0", status: "approved",
    download_count: 0, created_at: "2026-12-01T00:00:00Z", profiles: { id: OWNER, username: "maya" },
  };
  function from(table: string) {
    const chain = {
      select: () => chain,
      eq: () => chain,
      order: async () => ({ data: [], error: null }),
      single: async () => ({ data: item, error: null }),
      insert: async (row: unknown) => {
        calls.inserts.push({ table, row });
        return { error: null };
      },
      update: (patch: unknown) => ({
        eq: async (col: string, val: unknown) => {
          calls.updates.push({ table, patch, eq: [col, val] });
          return { error: null };
        },
      }),
    };
    return chain;
  }
  return { supabase: { from, functions: { invoke: calls.invoke } } };
});

import ContentEditPage from "@/pages/ContentEdit";

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/content/${ITEM}/edit`]}>
        <Routes>
          <Route path="/content/:id/edit" element={<ContentEditPage />} />
          <Route path="/content/:id" element={<p>post page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("FX-01: ContentEdit's save", () => {
  it("writes the changelog and the library flag, and invokes no function", async () => {
    renderPage();
    const note = await screen.findByPlaceholderText("Describe what you changed...");
    fireEvent.change(note, { target: { value: "Shorter prompt" } });
    fireEvent.click(screen.getAllByRole("button", { name: /Post Update/ })[0]);
    fireEvent.click(await screen.findByRole("button", { name: /Confirm & Post/ }));

    await screen.findByText("post page");
    expect(calls.inserts).toEqual([
      { table: "content_changelogs", row: expect.objectContaining({ content_id: ITEM, change_note: "Shorter prompt", created_by: OWNER }) },
    ]);
    await waitFor(() =>
      expect(calls.updates).toContainEqual({ table: "user_library", patch: { has_update: true }, eq: ["content_id", ITEM] }),
    );
    expect(calls.invoke).not.toHaveBeenCalled();
  });
});
