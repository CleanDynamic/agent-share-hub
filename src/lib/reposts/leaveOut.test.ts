// RP-04 Part 6: OpenBuilds' own lists leave reposts out, and read as they always did while the column isn't there.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { withoutReposts } from "./leaveOut";
import { forgetReposts, learnReposts, repostsKnown } from "./live";

type Answer = { data: unknown; error: { code: string } | null };
const MISSING: Answer = { data: null, error: { code: "42703" } };
const ROWS: Answer = { data: [{ id: "p1" }], error: null };

/** A list's read: what it filtered on, call by call. */
function reading(answers: Answer[]) {
  const asked: string[][] = [];
  const run = vi.fn((leave: (query: never) => unknown) => {
    const filters: string[] = [];
    const query = { eq: (column: string, value: boolean) => (filters.push(`${column}=${value}`), query) };
    leave(query as never);
    asked.push(filters);
    return Promise.resolve(answers.shift() ?? ROWS);
  });
  return { asked, read: () => withoutReposts(run as never) as Promise<Answer> };
}

beforeEach(() => forgetReposts());
afterEach(() => forgetReposts());

describe("a list without reposts", () => {
  it("asks for posts that aren't reposts", async () => {
    const list = reading([ROWS]);
    expect(await list.read()).toBe(ROWS);
    expect(list.asked).toEqual([["is_repost=false"]]);
    // A list that answered says nothing about the tables a Repost button needs.
    expect(repostsKnown()).toBeNull();
  });

  it("reads as it always did where the column isn't there, and remembers", async () => {
    const list = reading([MISSING, ROWS, ROWS]);
    expect(await list.read()).toBe(ROWS);
    expect(repostsKnown()).toBe(false);
    await list.read();
    expect(list.asked).toEqual([["is_repost=false"], [], []]);
  });

  it("learns nothing when it is another column that is missing", async () => {
    const list = reading([MISSING, MISSING]);
    expect(await list.read()).toBe(MISSING);
    expect(repostsKnown()).toBeNull();
  });

  it("hands any other failure back as it came", async () => {
    const down: Answer = { data: null, error: { code: "57014" } };
    learnReposts(true);
    const list = reading([down]);
    expect(await list.read()).toBe(down);
    expect(list.asked).toHaveLength(1);
    expect(repostsKnown()).toBe(true);
  });
});
