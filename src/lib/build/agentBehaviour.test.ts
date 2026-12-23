import { describe, expect, it } from "vitest";

import { RUN_ENDS, SCHEDULE_ENDS, agentBehaviourOf, asksScheduleEnd, behaviourChanges, finishLabel, finishesOf, scheduleEndLabel, scheduleEndOf, startsOnItsOwn, behaviourFromRuns, behaviourLabel, behaviourPatch, purposeOf, runsFromBehaviour, type AgentBehaviour, type AgentFinish, runBeside, thisTimeLine } from "./agentBehaviour";
import { buildSteps, runsLabel, stepRunsLabel, type Runs, type RunsHow } from "./graph";
import { cleanExtras } from "./tileExtras";
import type { NodeTree } from "./types";

const asked = [{ on: "asked" as const }];
const once: AgentFinish = { ends: ["returns"] };
const goalReached: AgentFinish = { ends: ["condition"], condition: "A goal was reached" };

describe("agentBehaviour (SW-07 P2): the old runs mapped to starts and finishes", () => {
  const cases: [RunsHow | null, Runs | null, AgentBehaviour][] = [
    [null, null, { starts: asked, finishes: null, atOnce: null }],
    ["once", { how: "once" }, { starts: asked, finishes: once, atOnce: null }],
    ["schedule", { how: "schedule", detail: "Weekdays 07:30" }, { starts: [{ on: "schedule", detail: "Weekdays 07:30" }], finishes: once, atOnce: null }],
    ["event", { how: "event", detail: "A new ticket" }, { starts: [{ on: "event", detail: "A new ticket" }], finishes: once, atOnce: null }],
    ["script", { how: "script", detail: "npm run agent" }, { starts: [{ on: "script", detail: "npm run agent" }], finishes: once, atOnce: null }],
    ["until", { how: "until", detail: "the tests pass · at most 3 times" }, { starts: asked, finishes: { ends: ["condition", "limit"], condition: "the tests pass", limits: [{ n: 3, of: "times" }] }, atOnce: null }],
    ["goal", { how: "goal" }, { starts: asked, finishes: goalReached, atOnce: null }],
    ["parallel", { how: "parallel", count: 4 }, { starts: asked, finishes: once, atOnce: 4 }],
    ["background", { how: "background", detail: "the support inbox" }, { starts: [{ on: "background", detail: "the support inbox" }], finishes: { ends: ["ongoing"] }, atOnce: null }],
    ["ongoing", { how: "ongoing", detail: "keep the docs current" }, { starts: asked, finishes: { ends: ["ongoing"], goal: "keep the docs current" }, atOnce: null }],
  ];

  it.each(cases)("maps %s", (_, runs, expected) => {
    expect(behaviourFromRuns(runs)).toEqual(expected);
  });

  it.each(cases.filter(([how]) => how !== null && how !== "once"))("maps %s back to the same way it ran, for the readers of runs.how", (how, runs) => {
    expect(runsFromBehaviour(behaviourFromRuns(runs))?.how).toBe(how);
  });

  it("an old agent reads its runs; one with the new keys reads them, and its runs is never what it says", () => {
    expect(agentBehaviourOf({ runs: { how: "schedule", detail: "Mondays" } }).starts).toEqual([{ on: "schedule", detail: "Mondays" }]);
    const both = agentBehaviourOf({ runs: { how: "schedule", detail: "Mondays" }, starts: [{ on: "event", detail: "A new order" }, { on: "asked" }], finishes: { how: "once" } });
    expect(both.starts).toEqual([{ on: "asked" }, { on: "event", detail: "A new order" }]);
  });

  it("says the new keys in one line; the normal case says nothing", () => {
    expect(behaviourLabel({ starts: asked, finishes: once, atOnce: null })).toBe("");
    expect(behaviourLabel({ starts: [{ on: "schedule", detail: "Mondays" }, { on: "event", detail: "A new order" }], finishes: { ends: ["condition", "limit"], condition: "the menu is full", limits: [{ n: 3, of: "times" }] }, atOnce: 2 })).toBe(
      "On a schedule · Mondays or when something happened · A new order · Until the menu is full, at most 3 times · Several at the same time · 2",
    );
    expect(behaviourLabel({ starts: [{ on: "background" }], finishes: { ends: ["ongoing"] }, atOnce: null })).toBe("All the time, in the background");
  });

  it("runsLabel reads the new keys when they exist, and the old runs as before when not", () => {
    expect(runsLabel({ how: "schedule", detail: "Mondays" })).toBe("On a schedule · Mondays");
    expect(runsLabel({ how: "schedule", detail: "Mondays" }, { starts: [{ on: "event", detail: "A new order" }], finishes: once, atOnce: null })).toBe("When something happened · A new order");
  });

  it("a step reads its behaviour, purpose and the nearest runs from the stored keys", () => {
    const tree = [{ id: "a", build_id: "b", parent_id: null, type: "agent_config", title: "Ticket router", position: 1, payload: { runs: { how: "schedule", detail: "Mondays" }, starts: [{ on: "event", detail: "A new ticket" }], finishes: { how: "once" }, purpose: "Sends each ticket to its team" }, children: [] }] as unknown as NodeTree[];
    const [step] = buildSteps(tree);
    expect(step.runs).toEqual({ how: "event", detail: "A new ticket" });
    expect(step.purpose).toBe("Sends each ticket to its team");
    expect(stepRunsLabel(step)).toBe("When something happened · A new ticket");
  });

  it("stores through the extras writer, and the patch takes empty answers off", () => {
    expect(cleanExtras("agent_config", { starts: [{ on: "schedule", detail: " Mondays " }, { on: "nonsense" }], finishes: { how: "goal", at_most: 5 }, at_once: 3, purpose: "Writes the menu" })).toEqual({
      starts: [{ on: "schedule", detail: "Mondays" }],
      finishes: { ends: ["condition", "limit"], condition: "A goal was reached", limits: [{ n: 5, of: "times" }] },
      at_once: 3,
      purpose: "Writes the menu",
    });
    // AG-08: any whole number; the limit is its own, and may be chosen during the run.
    expect(cleanExtras("team", { at_once: 50, at_once_limit: 200 })).toEqual({ at_once: 50, at_once_limit: 200 });
    expect(cleanExtras("team", { at_once: 2.5, at_once_limit: "run" })).toEqual({ at_once: null, at_once_limit: "run" });
    expect(behaviourPatch({ starts: [], finishes: null, atOnce: null })).toEqual({ starts: null, schedule_ends: null, finishes: null, at_once: null });
    expect(purposeOf({ purpose: "  " })).toBeNull();
  });
});

describe("a run beside the agent it is of (AG-02)", () => {
  const none = { starts: [], finishes: null, atOnce: null };
  const agent = { starts: [{ on: "schedule" as const, detail: "Mondays" }], finishes: once, atOnce: null };

  it("fills in what the agent did not say, and leaves what is the same or not given", () => {
    expect(runBeside(none, agent)).toEqual({ behaviour: agent, filled: ["starts", "finishes"], differs: [] });
    expect(runBeside(agent, agent)).toEqual({ behaviour: agent, filled: [], differs: [] });
    expect(runBeside(agent, none)).toEqual({ behaviour: agent, filled: [], differs: [] });
  });

  it("an answer that differs leaves the agent's, and is said in words", () => {
    const run = { starts: [{ on: "event" as const, detail: "A new order" }], finishes: { ends: ["condition", "limit"], condition: "the tests pass", limits: [{ n: 3, of: "times" }] } satisfies AgentFinish, atOnce: null };
    expect(runBeside(agent, run)).toEqual({ behaviour: agent, filled: [], differs: ["starts", "finishes"] });
    expect(thisTimeLine(run, ["starts", "finishes"])).toBe("Started this time: When something happened · A new order\nEnded this time: Until the tests pass, at most 3 times");
    expect(thisTimeLine(run, [])).toBe("");
  });
});

describe("what ends each run, and when the schedule ends (AG-09)", () => {
  it("reads the earlier answer by AG-00's table, and never as a new one it did not say", () => {
    expect(finishesOf({ how: "once" })).toEqual({ ends: ["returns"] });
    expect(finishesOf({ how: "condition", detail: "the tests pass", at_most: 3 })).toEqual({ ends: ["condition", "limit"], condition: "the tests pass", limits: [{ n: 3, of: "times" }] });
    expect(finishesOf({ how: "ongoing", detail: "keep the docs current" })).toEqual({ ends: ["ongoing"], goal: "keep the docs current" });
    expect(finishesOf({ how: "nonsense" })).toBeNull();
    expect(finishesOf(null)).toBeNull();
  });

  it("a condition and a limit read as one line; every kind of limit in its own words", () => {
    expect(finishLabel({ ends: ["condition", "limit"], condition: "the tests pass", limits: [{ n: 3, of: "times" }] })).toBe("Until the tests pass, at most 3 times");
    expect(finishLabel({ ends: ["limit"], limits: [{ n: 40, of: "turns" }, { n: 5, of: "usd" }] })).toMatch(/^At most 40 model turns.*\$5/i);
    for (const end of RUN_ENDS) expect(finishLabel({ ends: [end] })).not.toBe("");
  });

  it("a stored answer is cleaned: unknown ends, a detail with no end, a limit with no number", () => {
    expect(finishesOf({ ends: ["limit", "nope"], condition: "x", limits: [{ n: 0, of: "times" }, { n: 2, of: "cycles" }, { n: 9, of: "cycles" }] })).toEqual({ ends: ["limit"], limits: [{ n: 2, of: "cycles" }] });
    expect(finishesOf({ ends: [] })).toBeNull();
  });

  it("asks for the schedule's end only of what starts on a schedule or all the time", () => {
    const on = (...starts: AgentBehaviour["starts"][number]["on"][]) => starts.map((start) => ({ on: start }));
    expect([on("schedule"), on("background"), on("asked", "schedule")].map(asksScheduleEnd)).toEqual([true, true, true]);
    expect([on("asked"), on("event"), on("script"), []].map(asksScheduleEnd)).toEqual([false, false, false, false]);
    expect([on("event"), on("schedule"), on("background")].map(startsOnItsOwn)).toEqual([true, true, true]);
    expect([on("asked"), []].map(startsOnItsOwn)).toEqual([false, false]);
  });

  it("the schedule's end reads in words and is stored apart", () => {
    expect(scheduleEndLabel({ how: "date", detail: "31 January 2027" })).toBe("On 31 January 2027");
    expect(scheduleEndLabel({ how: "runs", runs: 1 })).toBe("After 1 run");
    for (const how of SCHEDULE_ENDS) expect(scheduleEndOf({ how })).toEqual({ how });
    expect(cleanExtras("agent_config", { schedule_ends: { how: "runs", runs: 12, detail: "dropped" } })).toEqual({ schedule_ends: { how: "runs", runs: 12 } });
  });

  it("saving an old agent unchanged leaves its stored answer as it was", () => {
    const payload = { starts: [{ on: "asked" }], finishes: { how: "condition", detail: "the tests pass", at_most: 3 } };
    const read = agentBehaviourOf(payload);
    expect(behaviourChanges(payload, read) ?? {}).toEqual({});
    expect(behaviourChanges(payload, { ...read, finishes: { ends: ["stopped"] } })).toEqual({ finishes: { ends: ["stopped"] } });
  });
});
