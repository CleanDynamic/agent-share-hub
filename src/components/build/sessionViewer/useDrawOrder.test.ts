// RP-07 Part 3: the step asked for draws first, then its neighbours, then the rest; one chosen later goes to the front.
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useDrawOrder } from "./useDrawOrder";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const sorted = (set: ReadonlySet<number>) => [...set].sort((a, b) => a - b);

describe("useDrawOrder", () => {
  it("draws the one asked for, then the ones either side, then outwards to the last", () => {
    const { result } = renderHook(() => useDrawOrder(80, 40));
    expect(sorted(result.current.drawn)).toEqual([40]);
    act(() => void vi.advanceTimersByTime(20));
    expect(sorted(result.current.drawn)).toEqual([39, 40, 41]);
    act(() => void vi.advanceTimersByTime(20));
    expect(sorted(result.current.drawn)).toEqual([37, 38, 39, 40, 41, 42, 43]);
    for (let at = 0; at < 40; at += 1) act(() => void vi.advanceTimersByTime(20));
    expect(result.current.drawn.size).toBe(80);
  });

  it("puts one the reader chose at the front, and goes on from there", () => {
    const { result } = renderHook(() => useDrawOrder(80, 0));
    act(() => result.current.ask(70));
    expect(result.current.drawn.has(70)).toBe(true);
    act(() => void vi.advanceTimersByTime(20));
    expect(result.current.drawn.has(71) && result.current.drawn.has(69)).toBe(true);
  });
});
