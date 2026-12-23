// AG-09 Part 4: words and choices that are gone, held gone in what the screen says: the Single or multi-agent choice, "The first is the
// lead.", a 2 to 20 range, and "helper" for a supporting model call.
import { describe, expect, it } from "vitest";

import { RUN_END_LABEL, SCHEDULE_END_LABEL } from "@/lib/build/agentBehaviour";
import { HELPERS_LABEL, helperSavingsLine, helpersRefusal } from "@/lib/build/helpers";
import { TOGETHER_COPY } from "./TeamTogether";

import { AGENT_DIALOG_COPY } from "./AddAgentDialog";
import { TEAM_DIALOG_COPY } from "./AddTeamDialog";
import { ADD_ITEMS } from "./addItems";
import { RECORDING_COPY } from "./AgentPathFields";
import { HELPERS_COPY } from "./HelpersField";
import { RUN_END_COPY } from "./RunEndFields";

/** Every string a copy object says, its functions asked with a count and a name. */
const said = (value: unknown): string[] => {
  if (typeof value === "string") return [value];
  if (typeof value === "function") {
    return [[1], [2], ["Name"]].flatMap((args) => {
      try {
        return said((value as (...given: unknown[]) => unknown)(...args));
      } catch {
        return [];
      }
    });
  }
  return value && typeof value === "object" ? Object.values(value).flatMap(said) : [];
};
const WORDS = [AGENT_DIALOG_COPY, TEAM_DIALOG_COPY, RECORDING_COPY, HELPERS_COPY, RUN_END_COPY, RUN_END_LABEL, SCHEDULE_END_LABEL, TOGETHER_COPY, ADD_ITEMS].flatMap(said);

describe("what AG-09 took away", () => {
  it("says none of the old words", () => {
    expect(WORDS.length).toBeGreaterThan(150);
    for (const gone of [/\bhelpers?\b/i, /single agent/i, /multi-agent/i, /first is the lead/i, /2 to 20/, /goal is reached/i]) expect(WORDS.filter((line) => gone.test(line)), String(gone)).toEqual([]);
  });

  it("says supporting model call where a helper was refused or saved tokens", () => {
    expect(HELPERS_LABEL).toBe("Supporting model calls");
    expect(helpersRefusal([{ provider: "scaledown", job: "extract" }])).toBe("The extract call needs the fields to pull out");
    expect(helperSavingsLine([{ provider: "scaledown", job: "compress", did: { before: 400_000, after: 90_000, unit: "tokens", source: "maker" } }])).toBe("Supporting model calls cut about 310k tokens each time");
  });
});
