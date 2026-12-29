// RE-16: who can suggest an edit of a step, in Build details. No row until the column is there; anyone by default; saved with the
// build's other fields.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const read = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: (columns: string) => ({ eq: () => ({ limit: () => ({ maybeSingle: () => read(columns) }) }) }) }) },
}));

import { sandboxViewProps } from "@/dev/fixtures/sandbox";
import type { SuggestionsFrom } from "@/lib/build/suggestionsFrom";
import type { Build } from "@/lib/build/types";

import { SandboxCard, type SandboxCardProps } from "./SandboxCard";
import { useComposeDetails } from "./useComposeDetails";
import type { ComposeNodes } from "./useComposeNodes";

beforeEach(() => {
  read.mockReset();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const card = () => screen.getByTestId("sandbox-card");
const mount = (from: SuggestionsFrom | null, onSuggestionsFrom = vi.fn()) => {
  const base = sandboxViewProps("bakery");
  const props = { ...base, title: "Bakery homepage", description: "", onTitle: vi.fn(), onDescription: vi.fn(), onFiles: vi.fn(), open: true, onOpenChange: vi.fn(), phone: false, onSuggestionsFrom, details: { ...base.details, suggestionsFrom: from } } as SandboxCardProps;
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><SandboxCard {...props} /></MemoryRouter></QueryClientProvider>);
  const back = within(card()).queryByRole("button", { name: "Bring back Build details" });
  if (back) fireEvent.click(back);
  return onSuggestionsFrom;
};

describe("RE-16: Suggestions in Build details", () => {
  it("offers anyone, people you follow, or paused", () => {
    const chosen = mount("anyone");
    fireEvent.click(within(card()).getByRole("button", { name: /^Suggestions/ }));
    expect(within(card()).getByRole("radio", { name: "Anyone" })).toBeChecked();
    fireEvent.click(within(card()).getByRole("radio", { name: "Paused" }));
    expect(chosen).toHaveBeenCalledWith("paused");
  });

  it("has no row until the column is there", () => {
    mount(null);
    expect(within(card()).queryByRole("button", { name: /^Suggestions/ })).toBeNull();
  });

  it("reads what is kept, and writes a choice with the build's other fields", async () => {
    read.mockImplementation(async (columns: string) => ({ data: columns === "suggestions_from" ? { suggestions_from: "following" } : null, error: null }));
    const edit = vi.fn();
    const build = { id: "b1" } as unknown as Build;
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
    const { result } = renderHook(() => useComposeDetails({ build, hydrate: true, nodes: { tree: [] } as unknown as ComposeNodes, edit } as unknown as Parameters<typeof useComposeDetails>[0]), { wrapper });
    await waitFor(() => expect(result.current.details.suggestionsFrom).toBe("following"));
    act(() => result.current.setSuggestionsFrom("paused"));
    expect(edit).toHaveBeenCalledWith({ suggestions_from: "paused" });
    expect(result.current.details.suggestionsFrom).toBe("paused");
  });

  it("a missing column is no setting, not a failure", async () => {
    read.mockImplementation(async (columns: string) => (columns === "suggestions_from" ? { data: null, error: { code: "42703" } } : { data: null, error: null }));
    const { getSuggestionsFrom } = await import("@/lib/build/suggestionsFrom");
    expect(await getSuggestionsFrom("b1")).toBeNull();
  });
});
