// CM-06 Part 3: a reply owns its step, stored as its snapshot alone; Part 2: Paste a work link; Part 4: Build a reply's address.

import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { attachmentPayload } from "./attach";
import { buildReplyHref, replyTargetOf } from "./buildReply";
import { isReplyStepRefusal, isReplyStepSnapshot, replyStepInput, replyStepsLive, resetReplyStepsLive } from "./replySteps";
import { PostError } from "./types";
import { parseWorkLink } from "./workLink";

afterEach(() => resetReplyStepsLive());

describe("a reply's own step", () => {
  it("is a step attachment with no build: the snapshot is the step, marked reply_step, and no draft is named", async () => {
    const input = replyStepInput({ kind: "code", text: "vercel env pull", tool: "claude-code", model: "claude-opus-4" }, "me");
    const payload = await attachmentPayload(input);
    expect(payload).toEqual({ kind: "step", snapshot: expect.objectContaining({ type: "code", payload: { source: "vercel env pull", tool: "claude-code", model: "claude-opus-4" }, reply_step: true }) });
    expect(payload).not.toHaveProperty("build_id");
    expect(isReplyStepSnapshot((payload as { snapshot: unknown }).snapshot)).toBe(true);
    expect(isReplyStepSnapshot({ suggestion: true })).toBe(false);
  });

  it("is refused before the migration (the step columns' check, 23514), and the refusal is remembered for the visit", () => {
    expect(replyStepsLive()).toBe(true);
    expect(isReplyStepRefusal(new PostError("createReply", "x", "P0001"))).toBe(false);
    expect(replyStepsLive()).toBe(true);
    expect(isReplyStepRefusal(new PostError("createReply", "createReply failed (23514)", "23514"))).toBe(true);
    expect(replyStepsLive()).toBe(false);
  });
});

describe("Paste a work link", () => {
  it("reads a build, a session, a step and a part address, whole or as a path", () => {
    expect(parseWorkLink("https://openbuilds.ai/b2/booking-widget")).toEqual({ slug: "booking-widget", piece: { kind: "build" } });
    expect(parseWorkLink("/b2/booking-widget#node-n4")).toEqual({ slug: "booking-widget", piece: { kind: "step", nodeId: "n4" } });
    expect(parseWorkLink("/b2/booking-widget#session-s%201")).toEqual({ slug: "booking-widget", piece: { kind: "session", key: "s 1" } });
    expect(parseWorkLink("/b2/booking-widget#part-p2")).toEqual({ slug: "booking-widget", piece: { kind: "part", key: "p2" } });
  });

  it("is not a work address otherwise", () => {
    expect(parseWorkLink("")).toBeNull();
    expect(parseWorkLink("/openbuilds/topics/abc")).toBeNull();
    expect(parseWorkLink("/b2/booking-widget#comments")).toBeNull();
    expect(parseWorkLink("/b2/a/b")).toBeNull();
  });
});

describe("Build a reply", () => {
  it("opens the composer replying to the post, and the composer reads it back", () => {
    const id = "6f1b8c1e-0000-4000-8000-00000000abcd";
    expect(buildReplyHref(id)).toBe(`/compose/new?reply=${id}`);
    expect(replyTargetOf(`?reply=${id}`)).toBe(id);
    expect(replyTargetOf("?reply=nope")).toBeNull();
    expect(replyTargetOf("")).toBeNull();
  });
});
