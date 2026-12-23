import { describe, expect, it } from "vitest";

import { connectionAfter, connectionLine, connectionOfParts, partsOf, partsOfConnection, runsAtOfParts, storedPartsOf } from "./connectionParts";
import { TOOL_CONNECTIONS, toolConnectionOf } from "./graph";
import type { BuildNode } from "./types";

const node = (payload: Record<string, unknown>) => ({ payload }) as unknown as BuildNode;

describe("the nine choices and the four parts", () => {
  it("fills the four as the table says", () => {
    expect(partsOfConnection("mcp", "web")).toEqual({ called_as: "mcp", ran_at: "remote" });
    expect(partsOfConnection("mcp", "local")).toEqual({ called_as: "mcp", ran_at: "local_process" });
    expect(partsOfConnection("app")).toEqual({ through: "native" });
    expect(partsOfConnection("code")).toEqual({ through: "custom_code" });
    expect(partsOfConnection("extension")).toEqual({ called_as: "browser" });
    expect(partsOfConnection("api_key")).toEqual({ called_as: "api", signed_in_with: "api_key" });
    expect(partsOfConnection("automation")).toEqual({});
    expect(partsOfConnection("automation", null, "Zapier")).toEqual({ through: "zapier" });
    expect(partsOfConnection("plugin")).toEqual({ through: "plugin" });
    expect(partsOfConnection("cli")).toEqual({ called_as: "cli" });
    expect(partsOfConnection("manual")).toEqual({ called_as: "manual" });
  });

  it("comes back to the choice it was filled by", () => {
    for (const connection of TOOL_CONNECTIONS) expect(connectionAfter(partsOfConnection(connection, "web"), connection), connection).toBe(connection);
    expect(runsAtOfParts({ called_as: "mcp", ran_at: "local_http" })).toBe("local");
    expect(runsAtOfParts({ called_as: "mcp", ran_at: "container" })).toBeNull();
  });

  it("keeps an API an API when it is signed in another way, and says no choice for a gateway alone", () => {
    expect(connectionOfParts({ called_as: "api", signed_in_with: "oauth" })).toBe("api_key");
    expect(connectionOfParts({ through: "gateway" })).toBeNull();
    expect(connectionAfter({ through: "gateway" }, "automation")).toBeNull();
  });
});

describe("a tool saved before", () => {
  it("keeps its connection, and reads its parts from it", () => {
    for (const connection of TOOL_CONNECTIONS) {
      expect(toolConnectionOf(node({ service: "GitHub", connection })), connection).toEqual({ connection, runsAt: null });
      expect(storedPartsOf({ connection })).toEqual({});
    }
    expect(partsOf({ connection: "mcp", runs_at: "web" })).toEqual({ called_as: "mcp", ran_at: "remote" });
  });

  it("works its connection out when only the parts were stored", () => {
    expect(toolConnectionOf(node({ called_as: "mcp", ran_at: "managed" }))).toEqual({ connection: "mcp", runsAt: "web" });
    expect(toolConnectionOf(node({ through: "n8n" }))).toEqual({ connection: "automation", runsAt: null });
  });

  it("drops a value it does not know, and keeps a custom entry", () => {
    expect(storedPartsOf({ called_as: "telepathy", ran_at: "remote", through: { custom: true, name: "Our gateway", kind: "tool" } })).toMatchObject({ ran_at: "remote", through: { name: "Our gateway" } });
    expect(storedPartsOf({ called_as: "telepathy" })).toEqual({});
  });
});

it("says the four in one line", () => {
  expect(connectionLine({ called_as: "mcp", ran_at: "remote", signed_in_with: "oauth" })).toBe("MCP · Remote · OAuth");
  expect(connectionLine({})).toBeNull();
});
