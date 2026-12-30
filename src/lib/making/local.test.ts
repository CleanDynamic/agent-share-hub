/* RE-13: what is kept in the browser, and how it moves when they sign in. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ listMakings: vi.fn(), readMaking: vi.fn(), recordStep: vi.fn(), setMaking: vi.fn(), startMaking: vi.fn() }));
vi.mock("./makings", () => calls);

import { forgetLocalMakings, localMakings, removeLocal, setLocal, startLocal } from "./local";
import { moveLocalMakings } from "./moveLocal";

const of = { buildId: "b1", slug: "desk", what: "build" as const, key: null };

beforeEach(() => {
  window.localStorage.clear();
  forgetLocalMakings();
  Object.values(calls).forEach((call) => call.mockReset().mockResolvedValue({}));
});

describe("kept in this browser", () => {
  it("carries on the same one, and is there after a reload", () => {
    startLocal(of, "one");
    setLocal(of, { step: { id: "one", done: true }, onStep: "two" });
    forgetLocalMakings();
    expect(startLocal(of, "one")).toMatchObject({ onStep: "two", steps: { one: { done: true } } });
    expect(localMakings()).toHaveLength(1);
  });
  it("starts another once it is finished", () => {
    startLocal(of, "one");
    setLocal(of, { step: { id: "one", done: true }, state: "finished" });
    expect(startLocal(of, "one")).toMatchObject({ onStep: "one", steps: {} });
  });
  it("never keeps a key: not one typed into a box, nor a variable named like one", () => {
    const secret = `sk-ant-api03-${"a".repeat(80)}`;
    startLocal(of, "one");
    setLocal(of, { variables: { client: "C-0147", stripe_api_key: "anything", note: secret }, step: { id: "one", outcome: "as_expected", got: `It said ${secret}` } });
    const kept = JSON.stringify(window.localStorage);
    expect(kept).toContain("C-0147");
    expect(kept).not.toContain("anything");
    expect(kept).not.toContain(secret);
  });
  it("reads nothing from storage someone else wrote badly", () => {
    window.localStorage.setItem("making:v1", '[{"buildId":4},null,"x"]');
    expect(localMakings()).toEqual([]);
  });
});

describe("signing in", () => {
  const state = (over = {}) => ({ on_step: 1, variables: {}, steps: [{ at: 1, step_id: "one", done: false }, { at: 2, step_id: "two", done: false }, { at: 3, step_id: "three", done: false }], ...over });
  beforeEach(() => {
    startLocal(of, "one");
    setLocal(of, { variables: { client: "C-0147" }, onStep: "three", step: { id: "one", done: true } });
    setLocal(of, { step: { id: "two", done: true, outcome: "not_as_expected", got: "Off by a pound", wentOn: true } });
    calls.listMakings.mockResolvedValue([]);
    calls.startMaking.mockResolvedValue({ id: "m1", reused: false });
    calls.readMaking.mockResolvedValue(state());
  });
  it("moves all of it, says where they are last, and takes it out of the browser", async () => {
    expect(await moveLocalMakings()).toBe(1);
    expect(calls.setMaking.mock.calls).toEqual([["m1", { variables: { client: "C-0147" } }], ["m1", { onStep: 3 }]]);
    expect(calls.recordStep.mock.calls.map(([, at, said]) => [at, said.done, said.outcome, said.goOn])).toEqual([[1, true, undefined, undefined], [2, undefined, "not_as_expected", true]]);
    expect(localMakings()).toEqual([]);
  });
  it("keeps it here when any of it fails, and when the account can't keep it yet", async () => {
    calls.recordStep.mockRejectedValueOnce(new Error("offline"));
    expect(await moveLocalMakings()).toBe(0);
    expect(localMakings()).toHaveLength(1);
    calls.listMakings.mockResolvedValue(null);
    expect(await moveLocalMakings()).toBe(0);
    expect(localMakings()).toHaveLength(1);
  });
  it("leaves what the account already says alone", async () => {
    calls.startMaking.mockResolvedValue({ id: "m1", reused: true });
    calls.readMaking.mockResolvedValue(state({ on_step: 2, variables: { client: "C-0200" }, steps: state().steps.map((step) => ({ ...step, done: step.at === 1 })) }));
    await moveLocalMakings();
    expect(calls.recordStep.mock.calls.map(([, at]) => at)).toEqual([2]);
    expect(calls.setMaking.mock.calls).toEqual([["m1", { onStep: 2 }]]);
  });
  it("moves nothing when there is nothing", async () => {
    removeLocal(of);
    expect(await moveLocalMakings()).toBe(0);
    expect(calls.listMakings).not.toHaveBeenCalled();
  });
});
