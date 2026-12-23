// RT-11 Part 3: the admin's list of names many makers typed.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const answer = vi.fn();
vi.mock("@/lib/social/types", async (original) => {
  const chain: Record<string, unknown> = {};
  for (const step of ["select", "order"]) chain[step] = () => chain;
  chain.limit = () => answer();
  return { ...(await original<object>()), db: { from: () => chain } };
});

import { CustomEntryNames } from "./CustomEntryNames";

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <CustomEntryNames />
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => answer.mockReset());
afterEach(cleanup);

describe("CustomEntryNames", () => {
  it("lists each name with its kind, its makers and a search of the builds", async () => {
    answer.mockResolvedValue({ data: [{ kind: "server", name: "Blender MCP & more", makers: 4 }, { kind: "nonsense", name: "x", makers: 9 }], error: null });
    show();
    const row = await screen.findByTestId("custom-entry-name");
    expect(row.textContent).toContain("MCP server");
    expect(row.textContent).toContain("4");
    expect(within(row).getByRole("link").getAttribute("href")).toBe("/builds?q=Blender%20MCP%20%26%20more");
    expect(screen.getByText("1 name not in the registry")).toBeTruthy();
  });

  it("is left out before its migration, and while there is nothing to review", async () => {
    answer.mockResolvedValueOnce({ data: null, error: { code: "PGRST205" } }).mockResolvedValueOnce({ data: [], error: null });
    for (let i = 0; i < 2; i += 1) {
      const { container } = show();
      await waitFor(() => expect(answer).toHaveBeenCalledTimes(i + 1));
      expect(container.textContent).toBe("");
    }
  });
});
