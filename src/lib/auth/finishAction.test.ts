import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FINISH_WITHIN_MS, finishAfterSignIn, takeFinish, useFinishAction } from "./finishAction";

beforeEach(() => window.sessionStorage.clear());

describe("CN-12: an action begun signed out is finished after signing in", () => {
  it("is finished once, by its own place, when the reader is signed in", () => {
    finishAfterSignIn("like", "b1");
    const other = vi.fn();
    const mine = vi.fn();
    renderHook(() => useFinishAction("like", "b2", true, other));
    const { rerender } = renderHook(({ ready }) => useFinishAction("like", "b1", ready, mine), { initialProps: { ready: false } });
    expect(mine).not.toHaveBeenCalled();
    rerender({ ready: true });
    renderHook(() => useFinishAction("like", "b1", true, mine));
    expect(mine).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
  });

  it("carries what it needs, and is dropped when it is old or unreadable", () => {
    finishAfterSignIn("comment", "b1", { mode: "suggest" });
    expect(takeFinish("comment", "b1")).toEqual({ with: { mode: "suggest" } });
    finishAfterSignIn("save", "b1");
    expect(takeFinish("save", "b1", Date.now() + FINISH_WITHIN_MS)).toBeNull();
    window.sessionStorage.setItem("signin:finish:v1", "{");
    expect(takeFinish("save", "b1")).toBeNull();
  });
});
