// MC-09: the consent screen lists the four switches, with "It can never post, publish or read anyone else's drafts." The
// builder sets them here; they are stored for the requesting tool before Allow is sent. Until the switches can be stored
// they are shown as information and Allow works as it did.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/shell/useMinWidth", async (original) => ({
  ...(await original<typeof import("@/components/shell/useMinWidth")>()),
  useIsPhone: () => false,
}));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "u1", email: "ada@example.com" }, profile: { username: "ada" }, isLoggedIn: true, loading: false }),
}));
const approve = vi.fn();
vi.mock("@/lib/auth/oauthConsent", () => ({
  readAuthorizationRequest: vi.fn(async () => ({
    kind: "consent",
    request: { authorizationId: "a1", clientId: "client-claude", applicationName: "Claude", applicationUri: "", scopes: ["openid"], redirectUri: "https://claude.ai/cb" },
  })),
  approveAuthorizationRequest: (...args: unknown[]) => approve(...args),
  denyAuthorizationRequest: vi.fn(),
}));
const stored = vi.hoisted(() => ({ live: true, permissions: { sources_write: true, drafts_write: true, sources_read: false, proposals_write: false } }));
const save = vi.fn();
vi.mock("@/lib/build/hub", async (original) => ({
  ...(await original<typeof import("@/lib/build/hub")>()),
  readToolPermissions: vi.fn(async () => stored),
  saveToolPermissions: (...args: unknown[]) => save(...args),
}));

import OAuthConsent from "./OAuthConsent";

function mount() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/oauth/consent?authorization_id=a1"]}>
        <OAuthConsent />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const assign = vi.fn();

beforeEach(() => {
  stored.live = true;
  approve.mockReset().mockResolvedValue("https://claude.ai/cb?code=1");
  save.mockReset().mockResolvedValue(undefined);
  assign.mockReset();
  Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, assign } });
});

describe("the consent screen's switches", () => {
  it("lists the four switches, each with what it means, then the never line", async () => {
    mount();
    await screen.findAllByRole("switch");
    const list = screen.getByRole("list", { name: "What it may do" });
    const names = within(list).getAllByRole("switch").map((s) => s.getAttribute("aria-label"));
    expect(names).toEqual(["Send to your Sources", "Compose drafts", "Read your Sources", "Prepare posts and replies"]);
    expect(within(list).getAllByRole("switch").map((s) => s.getAttribute("aria-checked"))).toEqual(["true", "true", "false", "false"]);
    expect(screen.getByText("Lets it read what other tools sent, your collections, and what's new from people you follow. Every read is logged")).toBeTruthy();
    expect(screen.getByTestId("consent-switches")).toHaveTextContent("It can never post, publish or read anyone else's drafts.");
  });

  it("stores the builder's choice for this tool, then allows", async () => {
    mount();
    fireEvent.click(await screen.findByRole("switch", { name: "Read your Sources" }));
    fireEvent.click(screen.getByRole("switch", { name: "Compose drafts" }));
    fireEvent.click(screen.getByRole("button", { name: "Allow" }));
    await waitFor(() => expect(approve).toHaveBeenCalledWith("a1"));
    expect(save).toHaveBeenCalledWith("u1", "client-claude", { sources_write: true, drafts_write: false, sources_read: true, proposals_write: false });
    expect(save.mock.invocationCallOrder[0]).toBeLessThan(approve.mock.invocationCallOrder[0]);
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://claude.ai/cb?code=1"));
  });

  it("allows nothing when the choice cannot be stored, and says so", async () => {
    save.mockRejectedValue(new Error("boom"));
    mount();
    await screen.findAllByRole("switch");
    fireEvent.click(screen.getByRole("button", { name: "Allow" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Your choices could not be saved, so nothing was allowed. Try again.");
    expect(approve).not.toHaveBeenCalled();
  });

  it("until the switches can be stored, shows them as information and allows as before", async () => {
    stored.live = false;
    mount();
    await screen.findByTestId("consent-application");
    await waitFor(() => expect(screen.getAllByTestId("permission-shown")).toHaveLength(4));
    expect(screen.queryByRole("switch")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Allow" }));
    await waitFor(() => expect(approve).toHaveBeenCalledWith("a1"));
    expect(save).not.toHaveBeenCalled();
  });
});
