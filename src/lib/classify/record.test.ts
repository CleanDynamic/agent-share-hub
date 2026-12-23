/* CL-04: the record, version 2. */

import { describe, expect, it } from "vitest";

import { REGISTER_ROWS } from "./data/register.generated";
import { computeFacets, shownValues } from "./facets";
import { emptyClassification, keepChooseAgain, readClassification, scopeOf } from "./record";
import { DERIVED_FACETS, FACETS, LISTS, RECORD_LISTS, REGISTER_FACETS, valueOf } from "./taxonomy";
import { CLASSIFICATION_VERSION, DECLARED_LISTS, type Classification } from "./types";

/** A version 1 record as CA-16 wrote it. */
const VERSION_1 = {
  version: 1,
  declared: {
    field: [{ id: "ai-ml.retrieval.hybrid-search" }, { custom: "Bee keeping" }],
    task: [{ id: "create.code", primary: true }],
    setting: [{ id: "education.lecturer" }],
    data: [{ id: "health-data" }],
    age: "18-and-over",
    stack: [{ id: "languages.python" }, { id: "ai-applications.claude-code" }],
  },
  derived: {
    built: { values: ["web-app"], from: ["n1"] },
    stack: { values: ["languages.python", "custom:Acme"], from: ["n2"] },
    skill: { values: ["some-setup"], from: [] },
  },
  disputes: { skill: { values: ["no-coding"], reason: "A friend did it", at: "2026-10-22T10:00:00Z" } },
  questions_dismissed: ["deployed-no-source"],
};

const classification = (over: Partial<Classification> = {}, declared: Partial<Classification["declared"]> = {}): Classification => ({
  ...emptyClassification(),
  ...over,
  declared: { ...emptyClassification().declared, ...declared },
});

describe("the record's lists", () => {
  it("are every register list the 15 lists do not hold", () => {
    const lists = [...new Set(REGISTER_ROWS.map((row) => row.list))].filter((list) => !REGISTER_FACETS.includes(list as never));
    expect([...RECORD_LISTS].sort()).toEqual(lists.sort());
  });

  it("are read from the register, and are not in FACETS", () => {
    for (const list of RECORD_LISTS) {
      expect(LISTS[list].length, list).toBe(REGISTER_ROWS.filter((row) => row.list === list).length);
      expect(FACETS).not.toContain(list);
    }
  });

  it("names a list for every declared answer", () => {
    for (const list of Object.values(DECLARED_LISTS)) expect(LISTS[list].length, list).toBeGreaterThan(0);
  });
});

describe("version 1 upgrades on read", () => {
  const read = readClassification(VERSION_1);

  it("reads as version 2", () => {
    expect(CLASSIFICATION_VERSION).toBe(2);
    expect(read.version).toBe(2);
    expect(emptyClassification().version).toBe(2);
  });

  it("reads the same values", () => {
    expect(read.declared.field).toEqual(VERSION_1.declared.field);
    expect(read.declared.task).toEqual(VERSION_1.declared.task);
    expect(read.declared.setting).toEqual(VERSION_1.declared.setting);
    expect(read.declared.data).toEqual(VERSION_1.declared.data);
    expect(read.declared.age).toBe("18-and-over");
    expect(read.declared.stack).toEqual(VERSION_1.declared.stack);
    for (const [list, derived] of Object.entries(VERSION_1.derived)) {
      expect(read.derived[list as keyof typeof read.derived]?.values).toEqual(derived.values);
      expect(read.derived[list as keyof typeof read.derived]?.from).toEqual(derived.from);
    }
    expect(read.disputes).toEqual(VERSION_1.disputes);
    expect(read.questions_dismissed).toEqual(VERSION_1.questions_dismissed);
  });

  it("gives the same facets as before, less nothing it held", () => {
    // Version 1's keys are all still written: none of its values is a state, a custom entry, a legacy value or a mentioned tool.
    const facets = computeFacets(read);
    for (const key of ["field:ai-ml.retrieval.hybrid-search", "task:create.code", "setting:education.lecturer", "data:health-data", "age:18-and-over", "stack:languages.python", "built:web-app", "skill:no-coding"]) expect(facets).toContain(key);
  });

  it("gives every derived list a scope, and every derived tool `used`", () => {
    expect(read.derived.built?.scope).toBe("result");
    expect(read.derived.stack?.scope).toBe("made_with");
    expect(read.derived.skill?.scope).toBe("to_rebuild");
    expect(read.derived.stack?.relations).toEqual({ "languages.python": "used", "custom:Acme": "used" });
    for (const list of DERIVED_FACETS) expect(["made_with", "result", "to_rebuild"]).toContain(scopeOf(list));
  });

  it("leaves the new answers empty, and never writes anything itself", () => {
    expect(read.declared.use_context).toEqual([]);
    expect(read.declared.cost_estimates).toEqual([]);
    expect(read.declared.states).toEqual({});
    expect(VERSION_1.version).toBe(1);
  });

  it("keeps a Setting, Data or Age value with no single successor as it is", () => {
    // migration.csv gives none of today's Setting, Data or Age values one successor: they wait for the builder (CL-07).
    expect(read.declared.setting).toEqual([{ id: "education.lecturer" }]);
  });

  it("reads a version 2 record as it is", () => {
    const again = readClassification(JSON.parse(JSON.stringify(read)));
    expect(again).toEqual(read);
  });
});

describe("version 2 answers", () => {
  it("reads every declared list, its limits, and drops what is malformed", () => {
    const read = readClassification({
      version: 2,
      declared: {
        use_context: [{ id: "work" }, { id: "research" }, { id: "hobbies" }],
        stage: [{ id: "prototype" }, { id: "trial-use" }],
        payment: [{ id: "paid-subscription-required" }, { id: "usage-charges-apply" }],
        deployment: [{ id: "publicly-accessible", result: "n9" }],
        reuse_terms: [{ id: "reuse-terms-stated", of: "file-1" }],
        based_on: [{ id: "a-paper-s-method", target: "https://arxiv.org/abs/1", changed: "Smaller model", status: "reproduced" }],
        organisation_size: 12.4,
        language: ["en-GB", "cy", "not a tag", 4],
        sensitive_use: [{ custom: "Tenancy disputes" }, "x"],
      },
    });
    expect(read.declared.use_context).toEqual([{ id: "work" }, { id: "research" }]);
    expect(read.declared.stage).toEqual([{ id: "prototype" }]);
    expect(read.declared.payment).toHaveLength(2);
    expect(read.declared.deployment).toEqual([{ id: "publicly-accessible", result: "n9" }]);
    expect(read.declared.reuse_terms).toEqual([{ id: "reuse-terms-stated", of: "file-1" }]);
    expect(read.declared.based_on).toEqual([{ id: "a-paper-s-method", target: "https://arxiv.org/abs/1", changed: "Smaller model" }]);
    expect(read.declared.organisation_size).toBe(12);
    expect(read.declared.language).toEqual(["en-GB", "cy"]);
    expect(read.declared.sensitive_use).toEqual([{ custom: "Tenancy disputes" }]);
  });

  it("holds a state for any answer, and an answer with values is not also a state", () => {
    const read = readClassification({ version: 2, declared: { review: [], states: { review: "unknown", payment: "not_shared", field: "nonsense" }, payment: [{ id: "usage-charges-apply" }] } });
    expect(read.declared.states).toEqual({ review: "unknown" });
  });

  it("reads tools with a role and a relation, and pins two at most", () => {
    const read = readClassification({
      version: 2,
      declared: {
        stack: [
          { id: "data-storage.supabase", role: "authentication", relation: "required", pinned: true },
          { id: "frameworks.react", relation: "made_here", pinned: true },
          { id: "cloud.vercel", relation: "optional", pinned: true },
          { id: "languages.python", relation: "sometimes" },
        ],
      },
    });
    expect(read.declared.stack).toEqual([
      { id: "data-storage.supabase", role: "authentication", relation: "required", pinned: true },
      { id: "frameworks.react", relation: "made_here", pinned: true },
      { id: "cloud.vercel", relation: "optional" },
      { id: "languages.python" },
    ]);
  });
});

describe("facets for the record", () => {
  it("writes a key for every new list a build answers", () => {
    const facets = computeFacets(classification({}, { use_context: [{ id: "work" }], payment: [{ id: "usage-charges-apply" }], sensitive_use: [{ id: "health-or-care-decisions" }], based_on: [{ id: "a-benchmark", target: "MMLU" }] }));
    expect(facets).toEqual(["based-on:a-benchmark", "payment:usage-charges-apply", "sensitive-use:health-or-care-decisions", "use-context:work"]);
  });

  it("never writes a state", () => {
    const facets = computeFacets(classification({}, { states: { review: "not_recorded", payment: "unknown", stack: "not_shared", field: "not_applicable" } }));
    expect(facets).toEqual([]);
    for (const key of computeFacets(readClassification({ declared: { review: [{ id: "not_recorded" }], states: { review: "unknown" } } }))) expect(key).not.toMatch(/not_recorded|unknown|not_applicable|not_shared/);
  });

  it("never writes a mentioned tool, declared or derived", () => {
    const facets = computeFacets(
      classification(
        { derived: { stack: { values: ["languages.rust", "languages.go"], from: [], scope: "made_with", relations: { "languages.rust": "mentioned", "languages.go": "used" } } } },
        { stack: [{ id: "languages.python", relation: "mentioned", role: "backend-platform" }, { id: "data-storage.supabase", relation: "required", role: "authentication" }] },
      ),
    );
    expect(facets.some((key) => key.includes("python"))).toBe(false);
    expect(facets.some((key) => key.includes("rust"))).toBe(false);
    expect(facets).not.toContain("tool-role:backend-platform");
    expect(facets).toContain("stack:languages.go");
    expect(facets).toContain("stack:data-storage.supabase");
  });

  it("writes a tool's role as tool-role:<id>", () => {
    expect(computeFacets(classification({}, { stack: [{ id: "data-storage.supabase", role: "authentication" }] }))).toContain("tool-role:authentication");
  });

  it("never writes a custom entry or a legacy value", () => {
    const legacy = LISTS.technique.find((value) => value.legacy)!;
    expect(legacy).toBeDefined();
    const facets = computeFacets(classification({ derived: { technique: { values: [legacy.id], from: [] } } }, { audience: [{ custom: "Beekeepers" }] }));
    expect(facets).toEqual([]);
  });
});

describe("disputes on any list", () => {
  it("replaces the derived value in shownValues, for every derived list", () => {
    for (const list of [...DERIVED_FACETS, "code-changes", "review"] as const) {
      const derived = LISTS[list].find((value) => value.selectable && !value.legacy)!;
      const other = LISTS[list].find((value) => value.selectable && !value.legacy && value.id !== derived.id)!;
      const c = classification({ derived: { [list]: { values: [derived.id], from: [] } }, disputes: { [list]: { values: [other.id], reason: "Not what it does", at: "2026-12-19" } } });
      expect(shownValues(c, list), list).toEqual({ values: [other.id], provenance: "stated" });
      const facets = computeFacets(c);
      expect(facets, list).toContain(`${list}:${other.id}`);
      expect(facets, list).not.toContain(`${list}:${derived.id}`);
    }
  });

  it("keeps a dispute on a new list when read back", () => {
    const read = readClassification({ version: 2, disputes: { technique: { values: ["x"], reason: "r", at: "" }, nonsense: { values: ["y"] } } });
    expect(Object.keys(read.disputes)).toEqual(["technique"]);
    expect(valueOf("review", "exceptions-reviewed")).not.toBeNull();
  });
});

describe("CL-06: an old Actions without approval guess", () => {
  const old = { version: 2, declared: {}, derived: { autonomy: { values: ["fully-autonomous"], from: ["a"] } } };

  it("reads as choose again, never as the old guess", () => {
    const c = readClassification(old);
    expect(c.derived.autonomy).toEqual({ values: [], from: [], scope: "result", choose_again: true });
    expect(readClassification(JSON.parse(JSON.stringify(c))).derived.autonomy?.choose_again).toBe(true);
    expect(computeFacets(c)).toEqual([]);
  });

  it("stays until the steps give a value or the builder answers", () => {
    const c = readClassification(old);
    expect(keepChooseAgain(c, {}).autonomy?.choose_again).toBe(true);
    const now = { autonomy: { values: ["mixed-controls"], from: [], actions: [] } };
    expect(keepChooseAgain(c, now)).toBe(now);
    const answered = { ...c, disputes: { autonomy: { values: ["mixed-controls"], reason: "", at: "" } } };
    expect(keepChooseAgain(answered, {})).toEqual({});
  });

  it("keeps the action facts, and writes a filter key for each unapproved one until it is corrected", () => {
    const facts = [{ group: "sends-messages", approval: "without", from: ["a"] }, { group: "reads-the-web", approval: "without", from: ["a"] }, { group: "nonsense", approval: "without", from: [] }];
    const c = readClassification({ version: 2, declared: {}, derived: { autonomy: { values: ["fully-autonomous"], from: ["a"], actions: facts } } });
    expect(c.derived.autonomy?.actions).toEqual(facts.slice(0, 2));
    expect(computeFacets(c)).toEqual(["action:sends-messages", "autonomy:fully-autonomous"]);
    expect(computeFacets({ ...c, disputes: { autonomy: { values: ["ai-suggests-and-you-approve"], reason: "", at: "" } } })).toEqual(["autonomy:ai-suggests-and-you-approve"]);
  });
});
