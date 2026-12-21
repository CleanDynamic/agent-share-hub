// CN-03 H16: a harness's or a model's name opens Builds filtered by it; a name the registries do not know stays plain words.

import { describe, expect, it } from "vitest";

import { BUILDS_LINK_COPY, harnessHref, modelHref } from "./buildsLinks";

describe("harnessHref", () => {
  it("opens Builds filtered by the tool", () => {
    expect(harnessHref("claude-code")).toMatch(/^\/builds\?tool=/);
  });

  it("is null for a name the registry does not know", () => {
    expect(harnessHref("a tool nobody has heard of")).toBeNull();
    expect(harnessHref(null)).toBeNull();
  });
});

describe("modelHref", () => {
  it("opens Builds filtered by the version", () => {
    expect(modelHref("claude-opus-5-5")).toBe("/builds?model=opus-5-5");
  });

  it("is null for a name the registry does not know", () => {
    expect(modelHref("not a model")).toBeNull();
    expect(modelHref(undefined)).toBeNull();
  });
});

describe("BUILDS_LINK_COPY", () => {
  it("says what the link opens", () => {
    expect(BUILDS_LINK_COPY.harness("Claude Code")).toBe("Builds made with Claude Code");
    expect(BUILDS_LINK_COPY.model("Opus 5.5")).toBe("Builds that use Opus 5.5");
  });
});
