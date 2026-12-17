// CM-10: Find spaces. Search over name and purpose, A to Z or Newest, Join, Run by, and never a count.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { FoundSpace, SpaceProposal } from "@/lib/openbuilds";

const space = (id: string, name: string, description: string, createdAt: string, whoCanPost = "anyone") => ({ id, slug: id, name, description, rules: "", creatorId: "sam", whoCanPost, postOrder: "newest", defaultView: "thread", createdAt });
const found: FoundSpace[] = [
  { space: space("evals", "Evals", "Scoring and grading work", "2026-10-01T00:00:00Z"), about: { examples: ["How do I score a CV?"], notFor: "", info: [] }, runners: [{ id: "kit", handle: "kit", name: null, avatarUrl: null }] },
  { space: space("apps", "Apps and coding", "Building apps with agents", "2026-12-01T00:00:00Z"), about: null, runners: [{ id: "ana", handle: "ana", name: null, avatarUrl: null }, { id: "maya", handle: "maya", name: null, avatarUrl: null }] },
  { space: space("quiet", "Quiet room", "Invite only", "2026-11-01T00:00:00Z", "invite"), about: null, runners: [] },
] as unknown as FoundSpace[];

let proposals: SpaceProposal[] | null = [];
const joinSpace = vi.fn();
let user: { id: string } | null = { id: "me" };

vi.mock("@/lib/openbuilds", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/openbuilds")>()),
  listFoundSpaces: async () => found,
  listMySpaces: async () => [found[0].space],
  listMyProposals: async () => proposals,
  joinSpace: (id: string) => joinSpace(id),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));

// jsdom has no ResizeObserver, and Radix's checkbox measures itself with one.
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

import { FindSpacesWindow } from "./FindSpacesWindow";

const mount = (onSignIn = vi.fn()) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <FindSpacesWindow onClose={vi.fn()} onSignIn={onSignIn} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const names = () => screen.getAllByTestId("found-space").map((row) => row.querySelector("a")?.textContent);

beforeEach(() => {
  proposals = [];
  user = { id: "me" };
  joinSpace.mockReset().mockResolvedValue(undefined);
});

describe("Find spaces", () => {
  it("lists every space A to Z, with Run by, and never a count", async () => {
    mount();
    await waitFor(() => expect(screen.getAllByTestId("found-space")).toHaveLength(3));
    expect(names()).toEqual(["Apps and coding", "Evals", "Quiet room"]);
    expect(screen.getByText("Run by @ana and @maya")).toBeInTheDocument();
    const text = screen.getByTestId("find-spaces-window").textContent ?? "";
    expect(text).not.toMatch(/\d+\s+(spaces?|members?|posts?|people)/i);
    expect(text).not.toMatch(/\bmembers?\b/i);
  });

  it("orders by Newest, and searches name, purpose and examples", async () => {
    mount();
    await waitFor(() => expect(screen.getAllByTestId("found-space")).toHaveLength(3));
    fireEvent.click(screen.getByRole("button", { name: "Newest" }));
    expect(names()).toEqual(["Apps and coding", "Quiet room", "Evals"]);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search by name or purpose" }), { target: { value: "score cv" } });
    expect(names()).toEqual(["Evals"]);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search by name or purpose" }), { target: { value: "nothing like this" } });
    expect(screen.getByText("No space matches. Try other words, or propose one.")).toBeInTheDocument();
  });

  it("joins, says Member for a space you are in, and offers no Join where it is by invite", async () => {
    mount();
    await waitFor(() => expect(screen.getAllByTestId("found-space")).toHaveLength(3));
    const evals = screen.getAllByTestId("found-space").find((row) => row.textContent?.includes("Evals")) as HTMLElement;
    expect(within(evals).getByText("Member")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Join Quiet room" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Join Apps and coding" }));
    await waitFor(() => expect(joinSpace).toHaveBeenCalledWith("apps"));
  });

  it("puts Propose a space in the footer, which opens the proposal", async () => {
    mount();
    expect(await screen.findByRole("button", { name: "Propose a space" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Propose a space" }));
    expect(await screen.findByTestId("propose-space-window")).toBeInTheDocument();
  });

  it("before the migration, says nothing of proposals", async () => {
    proposals = null;
    mount();
    await waitFor(() => expect(screen.getAllByTestId("found-space")).toHaveLength(3));
    await waitFor(() => expect(screen.getByRole("button", { name: "Propose a space" })).toBeDisabled());
    expect(screen.queryByText(/Say what it's for/)).toBeNull();
  });
});
