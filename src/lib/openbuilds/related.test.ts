// CM-03: the related posts the Start a post window shows. Pure matching: an exact error line, two title words, or a tool and a title word.

import { describe, expect, it } from "vitest";

import { errorLinesOf, relatedPosts, titleWords, type RelatedCandidate } from "./related";

const post = (id: string, title: string, body = "", over: Partial<RelatedCandidate> = {}): RelatedCandidate => ({ id, title, body, kind: "ask_for_help", createdAt: "2026-11-01T00:00:00Z", ...over });

describe("related posts", () => {
  it("finds the error lines of a text, once each", () => {
    expect(errorLinesOf("Hi\nError: redirect_uri_mismatch for the client\nerror: redirect_uri_mismatch for the client\nshort error")).toEqual(["error: redirect_uri_mismatch for the client"]);
  });

  it("takes the words worth matching on from a title", () => {
    expect(titleWords("What is the Supabase sign-in problem with Vercel?")).toEqual(["supabase", "sign-in", "problem", "vercel"]);
  });

  it("matches on an exact error line, saying which", () => {
    const found = relatedPosts([post("a", "Unrelated title", "Tried it.\nError: redirect_uri_mismatch for the client")], { title: "Login", text: "Error: redirect_uri_mismatch for the client", tools: [] });
    expect(found).toHaveLength(1);
    expect(found[0].matched).toEqual(["“error: redirect_uri_mismatch for the client”"]);
  });

  it("matches on two title words, or on a tool and one title word, and not on one word alone", () => {
    const candidates = [post("two", "Supabase sign-in fails on Vercel"), post("tool", "Deploy trouble", "Using Lovable here."), post("one", "Vercel pricing")];
    const found = relatedPosts(candidates, { title: "Supabase sign-in fails after Vercel deploy", text: "", tools: ["Lovable"] });
    expect(found.map((match) => match.id).sort()).toEqual(["tool", "two"]);
    expect(found.find((match) => match.id === "two")?.matched).toEqual(expect.arrayContaining(["supabase", "vercel"]));
    expect(found.find((match) => match.id === "tool")?.matched).toEqual(["Lovable", "deploy"]);
  });

  it("shows at most three, the most matched first and then the newest, and nothing for a title with nothing to match", () => {
    const many = ["a", "b", "c", "d"].map((id, index) => post(id, "Supabase sign-in fails on Vercel", "", { createdAt: `2026-11-0${index + 1}T00:00:00Z` }));
    expect(relatedPosts(many, { title: "Supabase sign-in fails on Vercel", text: "", tools: [] }).map((match) => match.id)).toEqual(["d", "c", "b"]);
    expect(relatedPosts(many, { title: "Hi", text: "", tools: [] })).toEqual([]);
  });

  it("reads an older post's first line as its title", () => {
    const old = post("old", null as unknown as string, "Supabase sign-in fails on Vercel\nmore words");
    expect(relatedPosts([{ ...old, title: null }], { title: "Supabase sign-in fails", text: "", tools: [] })[0]?.heading).toBe("Supabase sign-in fails on Vercel");
  });
});

describe("the read behind them", () => {
  it("asks for root posts that are not hidden, and for the title and kind only while they are there", async () => {
    const calls: [string, ...unknown[]][] = [];
    const answers = [{ data: null, error: { code: "42703", message: "column does not exist" } }, { data: [{ id: "r", body: "Words", created_at: "2026-11-01T00:00:00Z" }], error: null }];
    const builder: Record<string, unknown> = {};
    for (const name of ["select", "is", "eq", "order", "limit"]) builder[name] = (...args: unknown[]) => (calls.push([name, ...args]), name === "limit" ? Promise.resolve(answers.shift()) : builder);
    const { vi } = await import("vitest");
    vi.resetModules();
    vi.doMock("@/integrations/supabase/client", () => ({ supabase: { from: () => builder } }));
    const { listRelatedCandidates } = await import("./related");
    const { forgetKindTitle } = await import("./postColumns");
    forgetKindTitle();
    // RP-04: reposts are left out by a column of their own (src/lib/reposts/leaveOut.test.ts); here it isn't there.
    (await import("@/lib/reposts/live")).learnReposts(false);
    const found = await listRelatedCandidates();
    expect(found).toEqual([{ id: "r", title: null, body: "Words", kind: null, createdAt: "2026-11-01T00:00:00Z" }]);
    expect(calls.filter(([name]) => name === "is").slice(0, 2)).toEqual([["is", "parent_id", null], ["is", "hidden_by", null]]);
    const selects = calls.filter(([name]) => name === "select").map(([, columns]) => columns);
    expect(selects).toEqual(["id, body, created_at, title, kind", "id, body, created_at"]);
    vi.doUnmock("@/integrations/supabase/client");
  });
});
