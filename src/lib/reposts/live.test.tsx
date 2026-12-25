import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { forgetReposts, learnReposts, repostsKnown, repostsLive, useLiveRepost } from "./live";

afterEach(() => act(() => forgetReposts()));

describe("repostsLive", () => {
  it("is false until something has been answered yes", () => {
    expect([repostsLive(), repostsKnown()]).toEqual([false, null]);
    learnReposts(false);
    expect([repostsLive(), repostsKnown()]).toEqual([false, false]);
    learnReposts(true);
    expect(repostsLive()).toBe(true);
  });

  it("turns every reader at once", () => {
    const repost = { on: false, count: 2, onPress: vi.fn() };
    const one = renderHook(() => useLiveRepost(repost));
    const two = renderHook(() => useLiveRepost(repost));
    expect([one.result.current, two.result.current]).toEqual([undefined, undefined]);
    act(() => learnReposts(true));
    expect([one.result.current, two.result.current]).toEqual([repost, repost]);
  });

  it("offers nothing where a page gave the row nothing to press", () => {
    act(() => learnReposts(true));
    expect(renderHook(() => useLiveRepost(undefined)).result.current).toBeUndefined();
  });
});
