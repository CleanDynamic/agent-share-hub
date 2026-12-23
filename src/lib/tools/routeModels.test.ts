// RT-07: the models a step's route offers, one group per link.

import { describe, expect, it } from "vitest";

import { MODEL_VERSIONS, isSuggestedModel } from "@/lib/models/registry";

import { startingModel } from "./modelRules";
import { TOOLS, toolFor } from "./registry";
import { linksFor, modelsOnRoute, type ModelLink } from "./routeModels";

const link = (role: ModelLink["role"], name: string): ModelLink => ({ role, name });
const groupsOf = (links: ModelLink[]) => {
  const menu = modelsOnRoute(links);
  return menu.state === "options" ? menu.groups : [];
};
const heads = (links: ModelLink[]) => groupsOf(links).map((group) => `${group.kind} ${group.name}`);

describe("modelsOnRoute", () => {
  it("has a group for the harness and one for each tool that offers or routes models, in the route's order", () => {
    expect(heads([link("harness", "Claude Code"), link("tool", "GitHub"), link("tool", "Higgsfield")])).toEqual(["runs Claude Code", "through Higgsfield"]);
  });

  it("gives each link's own list: a model two links offer is in both", () => {
    const [code, chat] = groupsOf([link("harness", "Claude Code"), link("harness", "Claude")]);
    expect(code.models.map((model) => model.value)).toContain("Opus 5.5");
    expect(chat.models.map((model) => model.value)).toContain("Opus 5.5");
  });

  it("keeps the registry's order, and puts every retired model after the ones that work, dated", () => {
    for (const tool of TOOLS.filter((candidate) => candidate.models.mode === "fixed" || candidate.models.mode === "any")) {
      for (const group of groupsOf([link("harness", tool.name)])) {
        const works = group.models.map((model) => model.version === null || isSuggestedModel(model.version));
        expect(works, tool.id).toEqual([...works].sort((a, b) => Number(b) - Number(a)));
      }
    }
    const ids = toolFor("Claude Code")?.models;
    const listed = ids?.mode === "fixed" ? ids.ids : [];
    const shown = groupsOf([link("harness", "Claude Code")])[0].models.flatMap((model) => (model.version && isSuggestedModel(model.version) ? [model.version.id] : []));
    expect(shown).toEqual(listed.filter((id) => shown.includes(id)));
    expect(MODEL_VERSIONS.filter((version) => version.status === "retired" && !version.retired)).toEqual([]);
  });

  it("offers every text model by lab where the registry does not know the harness, and nothing more where it knows one on the route", () => {
    expect(groupsOf([link("harness", "Our bot")]).every((group) => group.kind === "lab")).toBe(true);
    expect(heads([link("harness", "Our bot"), link("harness", "Claude Code")])).toEqual(["runs Claude Code"]);
  });

  it("asks for a tool, keeps a hidden tool's note, and still offers what a tool on its route offers", () => {
    expect(modelsOnRoute([]).state).toBe("pick-tool");
    expect(modelsOnRoute([], true).state).toBe("options");
    expect(modelsOnRoute([link("harness", "Manus")]).state).toBe("hidden");
    expect(heads([link("harness", "Manus"), link("tool", "Higgsfield")])).toEqual(["through Higgsfield"]);
  });

  it("follows the harness a window holds now", () => {
    const route = [link("harness", "Claude Code"), link("tool", "GitHub")];
    expect(linksFor("claude-code", route)).toEqual(route);
    expect(linksFor("Cursor", route)).toEqual([link("harness", "Cursor"), link("tool", "GitHub")]);
    expect(linksFor(null, undefined)).toEqual([]);
  });
});

it("a new agent never starts on a retired model", () => {
  for (const tool of TOOLS) {
    const model = startingModel(tool.id, "a model nobody lists");
    const version = MODEL_VERSIONS.find((candidate) => candidate.name === model);
    if (version) expect(isSuggestedModel(version), tool.id).toBe(true);
  }
});
