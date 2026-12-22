import { describe, expect, it } from "vitest";

import { HARNESS_MAP } from "@/lib/build/harnessMap";

import { HARNESS_MODES } from "./modes";
import { toolFor } from "./registry";

/* AG-05: each harness's own modes, from its own docs. */

describe("harness modes", () => {
  it("are on the registry's entries, each with a source and the month it was read", () => {
    for (const [id, modes] of Object.entries(HARNESS_MODES)) {
      expect(toolFor(id)?.modes, id).toEqual(modes);
      expect(new Set(modes.map((mode) => mode.name)).size, id).toBe(modes.length);
      for (const mode of modes) {
        expect(mode.source, `${id} ${mode.name}`).toMatch(/^https:\/\//);
        expect(mode.checked).toMatch(/^20\d\d-(0[1-9]|1[0-2])$/);
        expect(mode.line).toMatch(/\.$/);
        expect(mode.line).not.toMatch(/risky|verified|—/i);
      }
    }
  });

  it("has Claude Code's six, by name", () => {
    expect(toolFor("claude-code")?.modes?.map((mode) => mode.name)).toEqual(["default", "acceptEdits", "plan", "auto", "dontAsk", "bypassPermissions"]);
  });

  it("leaves a harness whose docs list none without any", () => {
    expect(toolFor("n8n")?.modes).toBeUndefined();
  });

  it("reads as the same one of the four the harness map gives", () => {
    for (const entry of HARNESS_MAP) {
      const modes = HARNESS_MODES[entry.harness];
      if (!modes) continue;
      for (const [reads, name] of Object.entries(entry.approvalModes ?? {})) {
        const own = modes.find((mode) => mode.name === name);
        if (own) expect(own.reads, `${entry.harness} ${name}`).toBe(reads);
      }
    }
  });
});
