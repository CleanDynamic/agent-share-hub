// RT-04: a tool's server and models saved from its window and read back by it.

import { describe, expect, it, vi } from "vitest";

import { saveTool, toolCurrent } from "./tileEdits";

const view = (payload: Record<string, unknown>) =>
  ({ kind: "tool", id: "t1", service: "Higgsfield", scopes: "", usedBy: [], connection: payload.connection ?? null, runsAt: payload.runs_at ?? null, toolsUsed: [], payload }) as unknown as Parameters<typeof toolCurrent>[0];
const handlers = () => ({ onExtras: vi.fn(), onFields: vi.fn(), onToolConnection: vi.fn() }) as unknown as Parameters<typeof saveTool>[2];

describe("editing a tool's server and models", () => {
  it("reads both back, and writes only what changed", () => {
    const before = view({ service: "Higgsfield", connection: "mcp", runs_at: "web", server: { official: true }, models: ["seedance-2-5"] });
    const now = toolCurrent(before);
    expect(now).toMatchObject({ server: { official: true }, models: ["seedance-2-5"] });
    const h = handlers();
    saveTool(before, now, h);
    expect(h.onExtras).not.toHaveBeenCalled();
    saveTool(before, { ...now, models: ["veo-3-1"] }, h);
    expect(h.onExtras).toHaveBeenCalledWith("t1", { models: ["veo-3-1"] });
  });

  it("takes the server off when it is no longer an MCP server", () => {
    const before = view({ service: "Higgsfield", connection: "mcp", server: { official: true } });
    const h = handlers();
    saveTool(before, { ...toolCurrent(before), connection: "cli" }, h);
    expect(h.onExtras).toHaveBeenCalledWith("t1", { server: null });
  });
});

describe("AG-06: editing a connection's four parts", () => {
  it("writes nothing for an old tool saved unchanged", () => {
    for (const payload of [{ connection: "mcp", runs_at: "web" }, { connection: "manual" }, { connection: "automation" }, {}]) {
      const before = view(payload);
      const h = handlers();
      saveTool(before, toolCurrent(before), h);
      expect(h.onToolConnection).not.toHaveBeenCalled();
    }
  });

  it("sends the parts only when they say other than the choice fills, and reads them back", () => {
    const before = view({ connection: "mcp", runs_at: "web" });
    const parts = { called_as: "mcp", ran_at: "remote", signed_in_with: "oauth" } as const;
    const h = handlers();
    saveTool(before, { ...toolCurrent(before), parts }, h);
    expect(h.onToolConnection).toHaveBeenCalledWith("t1", "mcp", "web", parts);
    const after = view({ connection: "mcp", runs_at: "web", ...parts });
    expect(toolCurrent(after).parts).toEqual(parts);
    const again = handlers();
    saveTool(after, toolCurrent(after), again);
    expect(again.onToolConnection).not.toHaveBeenCalled();
  });
});
