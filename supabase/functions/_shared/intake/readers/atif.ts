// =============================================================================
// buildgallery — the agent trajectory (ATIF) reader (RT-10)
// =============================================================================
// The Agent Trajectory Interchange Format, which Devin CLI's `--export` writes:
// one JSON document with a `schema_version` of "ATIF-v1.0" to "ATIF-v1.8", the
// agent (name, version, model) and its steps, each from the user, the agent or
// the system. A step with no model ran on the agent's. A subagent is a
// trajectory of its own, embedded in the document or named by a step's result.
//
// Other agents write this format too, so the harness is read from the agent's
// name and left unsaid when it isn't one the site lists.
// =============================================================================

import { KNOWN_CLIENTS } from "../../clients.ts";
import type { IntakeFile } from "../reader.ts";
import { noteLoss } from "../reader.ts";
import { SessionDraft } from "./pieces.ts";
import { argsOf, CallLog, firstLine, isRec, jsonOf, recs, sessionFileReader, str, textOf, timeOf } from "./session-file.ts";
import type { Rec, ToolKit } from "./session-file.ts";

const SOURCE = "atif";
type Format = "atif";

const KIT: ToolKit = {
  shell: ["exec", "bash", "Bash", "shell", "run_shell_command", "terminal", "execute_bash"],
  write: ["write", "Write", "write_file", "create_file"],
  edit: ["edit", "Edit", "str_replace", "replace"],
  // Which tools an agent ships isn't in the format, so nothing but a named server is called outside.
  own: () => true,
};

const trajectoryIn = (text: string): Rec | null => {
  const root = jsonOf(text);
  return isRec(root) && /^ATIF-v\d/.test(str(root.schema_version) ?? "") && isRec(root.agent) && Array.isArray(root.steps) ? root : null;
};

/** The site's id for the agent that wrote it. */
function harnessOf(name: string | null): string | null {
  const id = (name ?? "").toLowerCase().trim().replace(/[\s_]+/g, "-");
  if (/^devin(-cli)?$/.test(id)) return "devin-cli";
  return KNOWN_CLIENTS.includes(id) && id !== "unknown" && id !== "web" ? id : null;
}

export const atifReader = sessionFileReader<Format, typeof SOURCE>({
  id: SOURCE,
  label: "agent trajectory",
  version: "1.0.0",
  provenance: [{ format: "atif", source: "The ATIF models, v1.0 to v1.8: Trajectory, Agent, Step, ToolCall, Observation and SubagentTrajectoryRef. Devin CLI's docs name ATIF as what --export writes", identifier: "harbor 0.31.0", read_on: "2026-12-22" }],

  detect(file: IntakeFile) {
    const root = trajectoryIn(file.text);
    return root ? { score: 1, seen: `${str(root.schema_version)} with ${recs(root.steps).length} steps` } : null;
  },

  read(file, options, reading) {
    const root = trajectoryIn(file.text);
    if (!root) return null;
    const agent = root.agent as Rec;
    const name = str(agent.name);
    const draft = new SessionDraft<typeof SOURCE>(SOURCE, options.session_id, name ?? "the agent", reading);
    const calls = new CallLog(draft, KIT);
    const embedded = recs(root.subagent_trajectories);
    const read = new Set<Rec>();

    const child = (ref: Rec): Rec | null => {
      const ids = [str(ref.trajectory_id), str(ref.session_id)].filter((id): id is string => id !== null);
      return embedded.find((t) => ids.some((id) => id === str(t.trajectory_id) || id === str(t.session_id))) ?? null;
    };
    const subagent = (trajectory: Rec | null, id: string, call: Rec | null, returned: string | null, at: string | null, index: number) => {
      const own = trajectory && isRec(trajectory.agent) ? trajectory.agent : {};
      const steps = trajectory ? recs(trajectory.steps).filter((s) => s.source !== "system") : [];
      const args = argsOf(call?.arguments);
      draft.subagent({
        agent_id: id,
        title: str(args.title) ?? str(args.description) ?? str(own.name),
        task: textOf(steps.find((s) => s.source === "user")?.message).text || str(args.prompt) || str(args.task),
        model: str(own.model_name) ?? steps.map((s) => str(s.model_name)).find((m) => m !== null) ?? null,
        returned: firstLine(returned) ?? firstLine(textOf([...steps].reverse().find((s) => s.source === "agent")?.message).text),
        messages: steps.filter((s) => textOf(s.message).text.trim() !== "").length,
        at,
        ref: { record_index: index },
      });
      if (trajectory) {
        read.add(trajectory);
        for (const step of steps) for (const c of recs(step.tool_calls)) calls.call({ name: str(c.function_name) ?? "", args: argsOf(c.arguments), at: timeOf(step.timestamp), ref: { record_index: index }, subagent: id });
      } else noteLoss(reading, "subagent_log_not_supplied");
    };

    recs(root.steps).forEach((step, i) => {
      if (step.is_copied_context === true) {
        noteLoss(reading, "copied_context_not_carried");
        return;
      }
      const at = timeOf(step.timestamp);
      const { text, other } = textOf(step.message);
      const ref = { record_index: i + 1 };
      noteLoss(reading, "unknown_part", other);
      if (step.source === "user") {
        if (text.trim()) draft.prompt(text, at, ref);
      } else if (step.source === "agent") {
        const model = str(step.model_name) ?? str(agent.model_name);
        if (model) draft.session("model", model, at);
        draft.reply(text);
        if (str(step.reasoning_content)) noteLoss(reading, "reasoning_not_carried");
      }
      const made = recs(step.tool_calls);
      const results = isRec(step.observation) ? recs(step.observation.results) : [];
      const agents = new Set(results.filter((r) => recs(r.subagent_trajectory_ref).length > 0).map((r) => str(r.source_call_id)));
      for (const call of made) {
        const id = str(call.tool_call_id);
        const called = str(call.function_name) ?? "";
        if (agents.has(id)) draft.tool(called);
        else calls.call({ name: called, args: argsOf(call.arguments), id, at, ref });
      }
      for (const result of results) {
        const id = str(result.source_call_id);
        const output = textOf(result.content).text || null;
        const call = made.find((c) => str(c.tool_call_id) === id) ?? null;
        const refs = recs(result.subagent_trajectory_ref);
        refs.forEach((r, n) => subagent(child(r), str(r.trajectory_id) ?? str(r.session_id) ?? `${id ?? i + 1}-${n + 1}`, call, output, at, i + 1));
        if (refs.length === 0) calls.result(id, output);
      }
    });
    const loose = embedded.filter((t) => !read.has(t));
    loose.forEach((t, n) => draft.within(null, () => subagent(t, str(t.trajectory_id) ?? `trajectory-${n + 1}`, null, null, null, 0)));
    if (root.continued_trajectory_ref) noteLoss(reading, "continued_session_not_supplied");
    calls.finish();
    return { format: "atif", draft, sessionId: str(root.session_id) ?? str(root.trajectory_id), capture: { harness: harnessOf(name), kind: "export_file", version: str(root.schema_version) }, labels: { user: ["user"], assistant: ["agent"] } };
  },
});
