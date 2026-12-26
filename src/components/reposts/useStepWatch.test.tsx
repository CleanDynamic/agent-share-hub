// RP-09: the repost window asks for a step's version while it is open, and reads the build again only when that is another.
import { QueryClient, QueryClientProvider, focusManager } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const ask = vi.hoisted(() => vi.fn());
vi.mock("@/lib/reposts/stepVersion", () => ({ readStepVersion: ask }));

import type { BuildReading } from "@/components/build/useBuildReader";
import { useStepWatch } from "./useStepWatch";

const reading: BuildReading = { state: "loading", published: false, view: null, build: null };
const mount = (id: string | null) => {
  const client = new QueryClient();
  const read = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { read, ...renderHook(() => useStepWatch(id, "iht", reading), { wrapper }) };
};
/** The reader goes away and comes back. */
const comeBack = () => (focusManager.setFocused(false), focusManager.setFocused(true));
afterEach(() => (cleanup(), focusManager.setFocused(undefined), vi.clearAllMocks()));

describe("watching a step", () => {
  it("reads the build again when the version is another, on coming back to the page", async () => {
    ask.mockResolvedValue("1");
    const { read } = mount("n4");
    await waitFor(() => expect(ask).toHaveBeenCalledTimes(1));
    comeBack();
    await waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
    expect(read).not.toHaveBeenCalled();
    ask.mockResolvedValue("2");
    comeBack();
    await waitFor(() => expect(read).toHaveBeenCalledWith({ queryKey: ["build", "getBuildBySlug", "iht"] }));
  });

  it("asks nothing for a session, a build or a post, and says nothing where there are no versions", async () => {
    mount(null);
    comeBack();
    expect(ask).not.toHaveBeenCalled();
    ask.mockResolvedValue(null);
    const { read, result } = mount("n4");
    await waitFor(() => expect(ask).toHaveBeenCalled());
    comeBack();
    expect(read).not.toHaveBeenCalled();
    expect(result.current).toEqual({ changed: false, gone: false });
  });
});
