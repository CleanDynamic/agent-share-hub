// RP-10 Part 5: reads made at one moment are one request.
import { describe, expect, it, vi } from "vitest";

import { together } from "./together";

const upper = () => vi.fn(async (ids: string[]) => new Map(ids.filter((id) => id !== "none").map((id) => [id, id.toUpperCase()])));

describe("together", () => {
  it("asks once for everyone who asks at the same moment, and once for each thing", async () => {
    const read = upper();
    const one = together(read);
    expect(await Promise.all([one("a"), one("b"), one("a"), one("none")])).toEqual(["A", "B", "A", undefined]);
    expect(read.mock.calls).toEqual([[["a", "b", "none"]]]);
  });

  it("asks again for whoever comes later", async () => {
    const read = upper();
    const one = together(read);
    await one("a");
    await one("a");
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("asks in turns when there are more than one request takes", async () => {
    const read = upper();
    const one = together(read, 2);
    expect(await Promise.all(["a", "b", "c"].map(one))).toEqual(["A", "B", "C"]);
    expect(read.mock.calls).toEqual([[["a", "b"]], [["c"]]]);
  });

  it("a failure is told to everyone in that request and nobody else", async () => {
    const read = vi.fn(async (ids: string[]) => {
      if (ids.includes("bad")) throw new Error("no answer");
      return new Map(ids.map((id) => [id, id]));
    });
    const one = together(read, 2);
    const settled = await Promise.allSettled([one("bad"), one("b"), one("c")]);
    expect(settled.map((entry) => entry.status)).toEqual(["rejected", "rejected", "fulfilled"]);
  });
});
