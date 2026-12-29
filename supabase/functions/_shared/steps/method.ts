// CA-13 Part 15: copy the METHOD, not the EVIDENCE. Pure.
//
// RP-02: here, and not in src/lib/build/forkRules.ts, because two things copy a step now: the browser, for a fork and for your own draft,
// and the edge function copy-step, for a step someone else passes on. forkRules.ts re-exports it, so there is one set of rules.
//
// A fork keeps the source's earned numbers with the source (reproductions, confirmations, completeness, costs, timings, URLs).
// Those are build columns and are never copied. This extends the same rule to the payload fields CA-13 added, which carry the
// original's evidence rather than its method:
//
//   REMOVED   build_cost, run_cost (what it took and what it cost), helpers[].did (what each helper did on the original's run),
//             trace_url (the original's trace): they are the original's, and a copy has run nowhere yet.
//   RENAMED   a Decision's `answer` becomes `expected`, with source "original": in the copy it reads "The original answered billing
//             (92% confidence) on this example; check yours does too", not as the copier's result.
//   KEPT      questions, state_sample, runs_when, called_from, defined_in (the last three are rewritten to the copied tiles by
//             rewritePayload), helpers' settings, output_shape, install, the agent's "Runs in".
//
// FORKING YOUR OWN BUILD STRIPS THEM TOO. fork.ts keeps hidden events for your own build because they are all yours already; these
// are different: the copy is a new build that has not run, so a figure it carried would claim the original's evidence on its first
// day, as an inherited "reproduced 12 times" would. The method is yours to keep; the evidence stays with the build that earned it.

type Payload = Record<string, unknown>;

/** The keys versions are written under (AG-01, `src/lib/build/agentVersions.ts`). A copy starts without them: they are the original's history. */
export const VERSION_KEYS = ["version", "previous", "previous_more", "agent_version"] as const;

/** SV-27 P9: a Result's or Check's measured speed is evidence too: the copy has not run. */
export const EVIDENCE_KEYS = ["build_cost", "run_cost", "trace_url", "measured"] as const;

const isRecord = (value: unknown): value is Payload => Boolean(value) && typeof value === "object" && !Array.isArray(value);

/**
 * CN-02 H22: what a rebuild keeps on its steps about its source (`src/lib/build/sourceChanges.ts`): the source step as it was at the fork, the
 * source version last answered, and the source a change was taken from. They are this rebuild's bookkeeping, so they are not
 * method: a further rebuild starts without them, and they are never a change the rebuilder made.
 */
export const SOURCE_KEYS = ["source_was", "source_seen", "updated_from"] as const;

/** The payload a copy starts with. Idempotent: a payload that is already the method comes back equal. */
export function methodOf<T extends object | null | undefined>(payload: T): T {
  if (!isRecord(payload)) return payload;
  const out: Payload = { ...payload };
  for (const key of EVIDENCE_KEYS) delete out[key];
  for (const key of SOURCE_KEYS) delete out[key];
  // AG-01: an agent's earlier setups are the original's history, not its method: a copy starts at its first version.
  // (A dataset's or a system prompt's own `version` is words, and stays.)
  if (typeof out.version === "number") for (const key of VERSION_KEYS) delete out[key];
  delete out.agent_version;
  if (Array.isArray(out.uses) && out.uses.some((use) => isRecord(use) && "agent_version" in use)) {
    out.uses = out.uses.map((use) => {
      if (!isRecord(use)) return use;
      const { agent_version: _used, ...rest } = use;
      return rest;
    });
  }
  if (Array.isArray(out.helpers)) {
    out.helpers = out.helpers.map((helper) => {
      if (!isRecord(helper)) return helper;
      const { did: _did, ...rest } = helper;
      return rest;
    });
  }
  // SV-27 P6: a context file made into a template travels as its template and variables; the original file (Not shared) does not.
  if (isRecord(out.setup) && out.setup.kind === "instructions" && typeof out.template === "string" && out.template && out.not_shared === true) {
    delete out.media_id;
    delete out.url;
  }
  // SV-29 P2: a Retrieval tile's measured Recall@k is the original's evidence: it stays, labelled as the original's.
  if (Array.isArray(out.recall)) out.recall = out.recall.map((point) => (isRecord(point) ? { ...point, source: "original" } : point));
  // SV-29 P3: a comparison's rows, test set and design are the original's measured results: kept, and labelled as the original's.
  if (Array.isArray(out.rows) && out.rows.length > 0) {
    out.rows = out.rows.map((row) => {
      if (!isRecord(row)) return row;
      return {
        ...row,
        ...(isRecord(row.value) ? { value: { ...row.value, source: "original" } } : null),
        ...(isRecord(row.cost_per_item) ? { cost_per_item: { ...row.cost_per_item, source: "original" } } : null),
      };
    });
    out.from_original = true;
  } else if (isRecord(out.test_set) || isRecord(out.design)) out.from_original = true;
  // SV-29 P4: graders, runs per case, the gate's rule and the test set's source are method and stay. Failure types, each case's
  // stability, the run history and the gate's minutes and cost are the original's results: kept, and labelled as the original's.
  if (Array.isArray(out.failure_types) && out.failure_types.length > 0) out.from_original = true;
  if (Array.isArray(out.cases) && out.cases.some((c) => isRecord(c) && typeof c.stability === "string")) out.from_original = true;
  if (Array.isArray(out.runs) && out.runs.some((run) => isRecord(run) && (run.id || run.compare || run.cost))) {
    out.from_original = true;
    out.runs = out.runs.map((run) => (isRecord(run) && isRecord(run.cost) ? { ...run, cost: { ...run.cost, source: "original" } } : run));
  }
  if (isRecord(out.gate)) {
    const gate = { ...out.gate };
    if (isRecord(gate.minutes)) gate.minutes = { ...gate.minutes, source: "original" };
    if (isRecord(gate.cost_per_run)) gate.cost_per_run = { ...gate.cost_per_run, source: "original" };
    out.gate = gate;
    if (gate.minutes || gate.cost_per_run) out.from_original = true;
  }
  // SV-30 P8: a Check's evidence (a recording, a measurement, a log, a link) is the original's: it stays, labelled as the original's.
  if (isRecord(out.evidence) && (out.evidence.url || out.evidence.media_id || out.evidence.measurement || out.evidence.text)) {
    out.from_original = true;
    // RE-15: what the original's maker saw while making it is the original's in a copy of theirs.
    if ("from_making" in out.evidence) {
      const { from_making: _theirs, ...evidence } = out.evidence;
      out.evidence = evidence;
    }
  }
  // A decision's answer is the original's: it stays, as what the copy is checked against.
  if (isRecord(out.answer) && Array.isArray(out.questions)) {
    out.expected = out.answer;
    out.source = "original";
    delete out.answer;
  } else if (isRecord(out.expected)) {
    out.source = "original";
  }
  return out as T;
}
