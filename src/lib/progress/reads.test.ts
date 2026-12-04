// RC-P27 — the progress page's reads ask for what they need and fail honestly.
//
// Each read is recorded through a stand-in for supabase-js: the table, the
// columns (named, never *), the filters and the cap (CONTRACT §2.8). A failed
// read throws a ProgressReadError carrying identifiers only, and a refusal is
// one isPermissionError recognises (STATES.md row 21). The badge order is
// earned first, catalogue order kept.

import { beforeEach, describe, expect, it, vi } from "vitest";

type Call = [string, ...unknown[]];

const stand = vi.hoisted(() => ({
  calls: [] as Array<{ table: string; chain: Call[] }>,
  answer: { data: null as unknown, error: null as unknown, status: 200 },
}));

vi.mock("@/integrations/supabase/client", () => {
  const builder = (record: { table: string; chain: Call[] }): unknown =>
    new Proxy(
      {},
      {
        get(_target, prop: string) {
          if (prop === "then") {
            return (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
              Promise.resolve(stand.answer).then(resolve, reject);
          }
          return (...args: unknown[]) => {
            record.chain.push([prop, ...args]);
            return builder(record);
          };
        },
      },
    );
  return {
    supabase: {
      from: (table: string) => {
        const record = { table, chain: [] as Call[] };
        stand.calls.push(record);
        return builder(record);
      },
    },
  };
});

import { isPermissionError } from "@/lib/errors/permission";
import { ProgressReadError } from "./errors";
import { WEEK_EVENTS_LIMIT, getMyWeekEvents } from "./weekly";

const USER = "reader-1";
const SLUGS = ["first-build", "runner", "solver", "proven", "rebuilt", "keeper", "founder", "well-proven", "family", "fixer"];

beforeEach(() => {
  stand.calls = [];
  stand.answer = { data: null, error: null, status: 200 };
});

const only = () => {
  expect(stand.calls).toHaveLength(1);
  return stand.calls[0];
};
const method = (chain: Call[], name: string) => chain.filter(([prop]) => prop === name).map(([, ...args]) => args);

describe("getMyWeekEvents", () => {
  it("reads this week's rows of the three challenge reasons from the ledger, capped", async () => {
    stand.answer = { data: [], error: null, status: 200 };

    await getMyWeekEvents(USER, new Date("2026-09-30T12:00:00Z"));
    const { table, chain } = only();
    expect(table).toBe("xp_events");
    expect(method(chain, "select")).toEqual([["reason, source_id, created_at"]]);
    expect(method(chain, "eq")).toEqual([["user_id", USER]]);
    expect(method(chain, "in")).toEqual([["reason", ["run_reported", "solution_accepted", "build_reconfirmed"]]]);
    expect(method(chain, "gte")).toEqual([["created_at", "2026-09-28T00:00:00.000Z"]]);
    expect(method(chain, "order")).toEqual([["created_at", { ascending: false }]]);
    expect(method(chain, "limit")).toEqual([[WEEK_EVENTS_LIMIT]]);
  });

  it("throws with the code and status only", async () => {
    stand.answer = { data: null, error: { code: "XX000", message: "internal" }, status: 500 };

    const error = (await getMyWeekEvents(USER).catch((caught: unknown) => caught)) as ProgressReadError;
    expect(error.operation).toBe("getMyWeekEvents");
    expect([error.code, error.status]).toEqual(["XX000", 500]);
    expect(isPermissionError(error)).toBe(false);
  });
});
