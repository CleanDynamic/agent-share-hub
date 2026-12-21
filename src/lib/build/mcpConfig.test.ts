// RT-03 Part 3: a pasted MCP config keeps names, links and commands, drops every env and headers value, and says which by name.

import { describe, expect, it } from "vitest";

import { commandLine, maskSecrets, readMcpConfig } from "./mcpConfig";

// Built from pieces so no key-shaped literal sits in the repository.
const STRIPE_SHAPED = ["sk", "live", "51HabcdefghijklmnopqrstuvWXYZ"].join("_");

/** The config in `05-proposed-pasted-config.jpg`, with a made-up token in the shape Replicate's take. */
const PICTURE = `{ "mcpServers": {
  "higgsfield": {
    "url": "https://mcp.higgsfield.ai" },
  "blender": {
    "command": "uvx", "args": ["blender-mcp"] },
  "replicate": {
    "command": "npx", "args": ["-y", "replicate-mcp"],
    "env": { "REPLICATE_API_TOKEN": "r8_9fKqXv2LmN0pQrStUvWxYz1234567890abcd" } }
} }`;

describe("readMcpConfig", () => {
  it("keeps each server's name, url or command and args, and where it ran", () => {
    const read = readMcpConfig(PICTURE);
    expect(read.problem).toBeNull();
    expect(read.servers.map(({ key, runsAt, url, command, args, link }) => ({ key, runsAt, url, command, args, link }))).toEqual([
      { key: "higgsfield", runsAt: "web", url: "https://mcp.higgsfield.ai", command: undefined, args: undefined, link: "https://mcp.higgsfield.ai" },
      { key: "blender", runsAt: "local", url: undefined, command: "uvx", args: ["blender-mcp"], link: "blender-mcp" },
      { key: "replicate", runsAt: "local", url: undefined, command: "npx", args: ["-y", "replicate-mcp"], link: "replicate-mcp" },
    ]);
    expect(read.servers[0].tool?.id).toBe("higgsfield");
    expect(read.servers[1].tool).toBeNull();
    // RT-03 brought Replicate forward from RT-09, so it is listed, as the picture shows.
    expect(read.servers[2].tool?.id).toBe("replicate");
    expect(commandLine(read.servers[1])).toBe("uvx blender-mcp");
    expect(commandLine(read.servers[2])).toBe("npx replicate-mcp");
  });

  it("drops every env and headers value and reports each by name, never the value", () => {
    const read = readMcpConfig(
      JSON.stringify({
        mcpServers: {
          github: { url: "https://api.githubcopilot.com/mcp/", headers: { Authorization: "Bearer ghp_abcdefghijklmnopqrstuvwxyz0123456789", "X-Team": "core" } },
          replicate: { command: "npx", args: ["-y", "replicate-mcp"], env: { REPLICATE_API_TOKEN: "r8_secret", LOG_LEVEL: "debug" } },
        },
      }),
    );
    expect(read.dropped).toEqual([
      { name: "Authorization", server: "github" },
      { name: "X-Team", server: "github" },
      { name: "REPLICATE_API_TOKEN", server: "replicate" },
      { name: "LOG_LEVEL", server: "replicate" },
    ]);
    const kept = JSON.stringify(read.servers);
    expect(kept).not.toContain("ghp_");
    expect(kept).not.toContain("r8_secret");
    expect(kept).not.toContain("debug");
  });

  it("drops an argument that is a key, by its flag, and a link's secret query", () => {
    const read = readMcpConfig(
      JSON.stringify({
        mcpServers: {
          stripe: { command: "npx", args: ["-y", "@stripe/mcp", "--tools=all", "--api-key", STRIPE_SHAPED] },
          other: { command: "node", args: ["server.js", "--token=abc123secretvalue"] },
          remote: { url: "https://mcp.example.com/sse?api_key=abc123&team=x" },
        },
      }),
    );
    expect(read.servers[0].args).toEqual(["-y", "@stripe/mcp", "--tools=all", "--api-key"]);
    expect(read.servers[1].args).toEqual(["server.js", "--token"]);
    expect(read.servers[2].url).toBe("https://mcp.example.com/sse");
    expect(read.dropped.map((one) => one.name)).toEqual(["--api-key", "--token", "api_key", "team"]);
    expect(JSON.stringify(read)).not.toMatch(/sk_live|abc123/);
  });

  it("reads VS Code's servers with comments, Zed's context_servers and OpenCode's mcp", () => {
    const vscode = readMcpConfig(`{
      // the team's servers
      "servers": { "playwright": { "type": "stdio", "command": "npx", "args": ["@playwright/mcp@latest"], }, },
    }`);
    expect(vscode.servers.map((server) => [server.key, server.runsAt, server.link])).toEqual([["playwright", "local", "@playwright/mcp@latest"]]);

    const zed = readMcpConfig(JSON.stringify({ context_servers: { postgres: { command: { path: "postgres-mcp", args: ["--read-only"], env: { DATABASE_URL: "postgres://u:p@h/db" } } } } }));
    expect(zed.servers[0]).toMatchObject({ key: "postgres", command: "postgres-mcp", args: ["--read-only"], runsAt: "local" });
    expect(zed.dropped).toEqual([{ name: "DATABASE_URL", server: "postgres" }]);

    const opencode = readMcpConfig(JSON.stringify({ mcp: { notion: { type: "remote", url: "https://mcp.notion.com/mcp" }, local: { type: "local", command: ["bun", "x", "my-mcp"], environment: { KEY: "v" } } } }));
    expect(opencode.servers.map((server) => [server.key, server.runsAt])).toEqual([["notion", "web"], ["local", "local"]]);
    expect(opencode.servers[1]).toMatchObject({ command: "bun", args: ["x", "my-mcp"] });
    expect(opencode.dropped).toEqual([{ name: "KEY", server: "local" }]);
  });

  it("reads a bare map of servers, and says when it can't read a config or finds none", () => {
    expect(readMcpConfig(`"blender": { "command": "uvx", "args": ["blender-mcp"] }`).servers.map((server) => server.key)).toEqual(["blender"]);
    expect(readMcpConfig("not json at all").problem).toBe("unreadable");
    expect(readMcpConfig(`{ "theme": "dark" }`).problem).toBe("none");
    expect(readMcpConfig("   ")).toEqual({ servers: [], dropped: [], problem: null });
  });

  it("masks a key in the box to its prefix, and drops an argument that held one", () => {
    const masked = maskSecrets(PICTURE);
    expect(masked).toContain('"REPLICATE_API_TOKEN": "r8_\u2026"');
    expect(masked).not.toContain("9fKqXv2");
    const args = maskSecrets(JSON.stringify({ mcpServers: { stripe: { command: "npx", args: ["-y", "@stripe/mcp", STRIPE_SHAPED] } } }));
    expect(readMcpConfig(args).servers[0].args).toEqual(["-y", "@stripe/mcp"]);
    expect(readMcpConfig(args).dropped).toEqual([{ name: "argument 3 of stripe", server: "stripe" }]);
  });
});
