// SW-09: the call to describe-step, and the session's note.

import { beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));

import { describeStepCall } from "./describeCall";
import { DESCRIBE_IT_COPY } from "./describeIt";
import { SESSION_NOTE_MAX, extrasOf, extrasRefusal } from "./sessionFacts";

/** The error supabase-js gives for a function that answered with an error: the response is its context. */
const failed = (status: number, body: unknown) => ({ data: null, error: { message: "Edge Function returned a non-2xx status code", context: new Response(JSON.stringify(body), { status }) } });

beforeEach(() => invoke.mockReset());

describe("SW-09: describeStepCall", () => {
  it("sends the kind and the text, and drops what is not this kind's", async () => {
    invoke.mockResolvedValue({ data: { answers: { service: "GitHub", connection: "telepathy", approval_mode: "full" }, unread: [] }, error: null });
    expect(await describeStepCall("tool", "GitHub")).toEqual({ ok: true, found: { service: "GitHub" } });
    expect(invoke).toHaveBeenCalledWith("describe-step", { method: "POST", body: { kind: "tool", text: "GitHub" } });
  });

  it("says plainly that it is not set up when there is no key, never the function's words about secrets", async () => {
    invoke.mockResolvedValue(failed(503, { error: "No language model key is configured for this deployment. Set one of …" }));
    expect(await describeStepCall("tool", "GitHub")).toEqual({ ok: false, line: DESCRIBE_IT_COPY.notSetUp });
  });

  it("passes the limit's own line on", async () => {
    invoke.mockResolvedValue(failed(429, { error: "You have described 20 steps this hour. Answer the questions, or try again later." }));
    expect(await describeStepCall("tool", "GitHub")).toEqual({ ok: false, line: "You have described 20 steps this hour. Answer the questions, or try again later." });
  });

  it("anything else, or no answer at all, is one line", async () => {
    invoke.mockResolvedValue(failed(502, { error: "The description could not be read." }));
    expect(await describeStepCall("tool", "GitHub")).toEqual({ ok: false, line: DESCRIBE_IT_COPY.failed });
    // supabase-js answers a network failure as an error with no response, rather than throwing.
    invoke.mockResolvedValue({ data: null, error: { name: "FunctionsFetchError", message: "Failed to send a request to the Edge Function" } });
    expect(await describeStepCall("tool", "GitHub")).toEqual({ ok: false, line: DESCRIBE_IT_COPY.failed });
  });
});

describe("SW-09: a session's note", () => {
  it("is read as the builder's words, trimmed and cut to its maximum, and refused over it", () => {
    expect(extrasOf({ note: "  Claude Code in a worktree  " })).toEqual({ note: "Claude Code in a worktree" });
    expect(extrasOf({ note: "   " })).toEqual({});
    expect(extrasOf({ note: "x".repeat(SESSION_NOTE_MAX + 5) }).note).toHaveLength(SESSION_NOTE_MAX);
    expect(extrasRefusal({ note: "x".repeat(SESSION_NOTE_MAX + 1) })).toBe("Note: 2,000 characters max");
    expect(extrasRefusal({ note: "fine" })).toBeNull();
  });
});
