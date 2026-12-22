// CN-08 H27: a topic's address, its name and what it filters.

import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { factClause } from "./gallery";
import { galleryHref } from "./galleryParams";
import { inTopic, topicFilters, topicOf } from "./topics";

describe("topicOf", () => {
  it("names a harness, a model and a result kind", () => {
    expect(topicOf("claude-code")).toMatchObject({ slug: "claude-code", name: "Claude Code" });
    expect(topicOf("opus-5-5")).toMatchObject({ name: "Opus 5.5", facts: [{ key: "model:opus-5-5" }] });
    expect(topicOf("web-app")).toMatchObject({ name: "Web app", facts: [{ key: "built:web-app" }] });
  });

  it("names a pair, and gives it one address whichever way round it is written", () => {
    expect(topicOf("claude-code-with-vercel")).toMatchObject({ slug: "claude-code-with-vercel", name: "Claude Code with Vercel" });
    expect(topicOf("vercel-with-claude-code")?.slug).toBe("claude-code-with-vercel");
  });

  it("reads a name that holds the word itself", () => {
    expect(topicOf("made-with-ai")?.name).toBe("Made with AI");
    expect(topicOf("claude-code-with-made-with-ai")?.facts).toHaveLength(2);
  });

  it("knows no other address", () => {
    for (const slug of ["", "nothing-here", "claude-code-with-claude-code", "claude-code-with-", "model-families"]) expect(topicOf(slug), slug).toBeNull();
  });
});

describe("topicFilters", () => {
  it("opens Builds with the same filter", () => {
    expect(galleryHref(topicFilters(topicOf("opus-5-5")!))).toBe("/builds?model=opus-5-5");
    expect(galleryHref(topicFilters(topicOf("web-app")!))).toBe("/builds?f=built%3Aweb-app");
  });

  it("keeps both tools of a pair, which as two values of one list would be either", () => {
    const params = topicFilters(topicOf("claude-code-with-vercel")!);
    expect(params.tool).toBe("claude-code");
    expect(params.facets).toHaveLength(1);
  });
});

describe("the topic's rule", () => {
  const pair = topicOf("claude-code-with-vercel")!;

  it("is the same in the list and in the browser", () => {
    expect(inTopic({ made_with: ["Claude Code", "Vercel"] }, pair)).toBe(true);
    expect(inTopic({ made_with: ["Claude Code"], facets: [pair.facts[1].key] }, pair)).toBe(true);
    expect(inTopic({ made_with: ["Claude Code"] }, pair)).toBe(false);
    expect(factClause(pair.facts[0].key)).toMatch(/^facets\.ov\.\{.*\},made_with\.ov\.\{.*"Claude Code"/);
    expect(factClause("model:opus-5-5")).toMatch(/^models_used\.ov\.\{.*"Opus 5\.5"/);
    expect(factClause("built:web-app")).toBe('facets.ov.{"built:web-app"}');
  });
});
