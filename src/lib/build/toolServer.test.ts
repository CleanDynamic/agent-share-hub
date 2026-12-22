// RT-04: the server a tool went through and the models it ran, read, cleaned and named.

import { describe, expect, it } from "vitest";

import { cleanExtras } from "./tileExtras";
import { ownServerOf, serverFromLink, serverNameOf, serverOf, toolModelChoices, toolModelsOf } from "./toolServer";

describe("serverOf", () => {
  it("reads the tool's own, a custom server, and nothing else", () => {
    expect(serverOf({ official: true })).toEqual({ official: true });
    expect(serverOf({ custom: true, kind: "server", name: "blender-mcp", link: "github.com/ahujasid/blender-mcp" })).toEqual({ custom: true, kind: "server", name: "blender-mcp", link: "github.com/ahujasid/blender-mcp" });
    for (const raw of [undefined, null, "GitHub", {}, { official: false }, { custom: true, kind: "model", name: "x" }]) expect(serverOf(raw)).toBeNull();
  });
});

describe("a pasted link", () => {
  it("is named by its package, its repo or its host", () => {
    expect(serverNameOf("https://github.com/ahujasid/blender-mcp.git")).toBe("blender-mcp");
    expect(serverNameOf("github.com/ahujasid/blender-mcp")).toBe("blender-mcp");
    expect(serverNameOf("ahujasid/blender-mcp")).toBe("blender-mcp");
    expect(serverNameOf("@modelcontextprotocol/server-github")).toBe("@modelcontextprotocol/server-github");
    expect(serverNameOf("https://www.npmjs.com/package/@scope/server")).toBe("@scope/server");
    expect(serverNameOf("replicate-mcp")).toBe("replicate-mcp");
    expect(serverNameOf("https://mcp.example.com/sse?x=1")).toBe("mcp.example.com");
  });

  it("loses a key it holds, and says so without its value", () => {
    const key = "r8_9fKqXv2LmN0pQrStUvWxYz1234567890abcd";
    const read = serverFromLink(`https://mcp.example.com/sse?token=${key}`);
    expect(JSON.stringify(read)).not.toContain("9fKqXv2");
    expect(read?.server.name).toBe("mcp.example.com");
    expect(read?.dropped.length).toBeGreaterThan(0);
    expect(serverFromLink("  ")).toBeNull();
  });
});

describe("the registry's answers", () => {
  it("knows a tool's own server and its address where the research gives it", () => {
    expect(ownServerOf("higgsfield")?.host).toBe("mcp.higgsfield.ai");
    expect(ownServerOf("replicate")?.host).toBeNull();
    expect(ownServerOf("gmail")?.tool.id).toBe("gmail");
    expect(ownServerOf("midjourney")).toBeNull();
    expect(ownServerOf("My CRM")).toBeNull();
  });

  it("offers models only for a tool that offers or routes to them", () => {
    expect(toolModelChoices("higgsfield")).toHaveLength(15);
    expect(toolModelChoices("replicate")).toEqual([]);
    expect(toolModelChoices("github")).toBeNull();
    expect(toolModelChoices("My CRM")).toBeNull();
  });
});

describe("what is stored", () => {
  it("keeps ids and custom models, each once, and takes an empty answer off", () => {
    const lora = { custom: true, kind: "model", name: "Desk chart style", model_kind: "lora" };
    expect(toolModelsOf(["seedance-2-5", "seedance-2-5", lora, 4, ""])).toEqual(["seedance-2-5", lora]);
    expect(cleanExtras("integration", { server: { official: true, extra: 1 }, models: ["seedance-2-5", lora] })).toEqual({ server: { official: true }, models: ["seedance-2-5", lora] });
    expect(cleanExtras("integration", { server: null, models: [] })).toEqual({ server: null, models: null });
  });
});
