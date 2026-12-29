// RE-17: Mark as caught up. One press, one time kept; nothing is drawn before its migration, and reading never moves it.

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const server = vi.hoisted(() => ({ rows: null as unknown, error: null as unknown, rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => {
  const chain: Record<string, unknown> = {};
  for (const step of ["select", "eq", "limit"]) chain[step] = () => chain;
  chain.maybeSingle = async () => ({ data: server.rows, error: server.error });
  return { supabase: { from: (table: string) => { server.from(table); return chain; }, rpc: (...args: unknown[]) => server.rpc(...args) } };
});

import { activityFixture } from "@/dev/fixtures/activity";
import { getCaughtUp, markCaughtUp } from "@/lib/notifications/caughtUp";
import { ActivityView, type ActivityViewProps } from "./ActivityView";

const show = (caughtUp?: ActivityViewProps["caughtUp"]) => render(<MemoryRouter><ActivityView fit="content" {...activityFixture()} caughtUp={caughtUp} /></MemoryRouter>);

beforeEach(() => {
  server.rows = null;
  server.error = null;
  server.rpc.mockReset();
});

describe("Mark as caught up (RE-17)", () => {
  it("isn't drawn before its migration", async () => {
    server.error = { code: "PGRST205" };
    expect(await getCaughtUp("me")).toEqual({ live: false, at: null });
    show();
    expect(screen.queryByTestId("activity-caught-up")).toBeNull();
  });

  it("says where their AI starts, and one press keeps the time", async () => {
    const onMark = vi.fn();
    show({ at: null, saving: false, onMark });
    expect(screen.getByTestId("activity-caught-up").textContent).toContain("Ask your AI what's new from people you follow");
    fireEvent.click(screen.getByRole("button", { name: "Mark as caught up" }));
    expect(onMark).toHaveBeenCalledTimes(1);
    server.rpc.mockResolvedValue({ data: "2026-12-21T12:00:00Z", error: null });
    expect(await markCaughtUp()).toEqual({ live: true, at: "2026-12-21T12:00:00Z" });
    expect(server.rpc).toHaveBeenCalledWith("mark_caught_up", {});
  });

  it("reading the time writes nothing", async () => {
    server.rows = { caught_up_at: "2026-12-14T09:00:00Z" };
    expect(await getCaughtUp("me")).toEqual({ live: true, at: "2026-12-14T09:00:00Z" });
    expect(server.rpc).not.toHaveBeenCalled();
    show({ at: new Date(activityFixture().now - 2 * 86_400_000).toISOString(), saving: false, onMark: vi.fn() });
    await waitFor(() => expect(screen.getByTestId("activity-caught-up").textContent).toContain("You caught up 2d ago."));
  });
});
