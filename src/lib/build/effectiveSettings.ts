// SW-01 P3, P5: what a step ran with, read the one way every reader reads it (README Decision 18).
//
// The session holds the facts every step shares (README Decision 5): its harness, its model and effort, its approvals. A step's
// own model or effort is an override, shown as "Changed for this step", and an override on a prompt carries to the prompts after
// it in the same session until another one. A stored value that equals what would apply without it is no override: an imported
// prompt carries its session's model in `payload.model`, and it ran on the session's model, not a change of it.
//
//   effectiveSettings  a step's model and effort: its own override, else the nearest earlier override in its session, else the
//                      session's. Read from the steps and their sessions (`buildSteps`, `sessionGroups`), because the session's
//                      facts live in `making.sessions_meta`, not in the node tree.
//   sessionApprovals   when the harness asked before acting: the session's approvals, else an agent's own.
//
// PURE.

import { agentFieldsOf, type ApprovalMode } from "./agentFields";
import { groupKind, groupOfStep, stepLabel, type AgentModel, type SessionGroup, type Step } from "./graph";
import { changedAt } from "./modelChanges";
import { extrasOf } from "./sessionFacts";
import { MAIN_ROLE } from "./stepModels";
import { EFFORTS, type Effort } from "./tileExtras";
import { modelLabel } from "@/lib/models/registry";

/** Where a value came from: the step's own override, an earlier step's override in the same session, or the session. */
export type SettingFrom = "step" | "carried" | "session";

export interface EffectiveSettings {
  /** The session's harness, else the step's own. */
  tool: string | null;
  /** The model's label ("Sonnet 5.5"), or null when nothing names one. */
  model: string | null;
  modelFrom: SettingFrom | null;
  /** The effort, or null when it was not given ("default"). */
  effort: Effort | null;
  effortFrom: SettingFrom | null;
  /** The step an override was carried from, "Step 2", for each value that was carried. */
  carriedFrom: { model?: string; effort?: string };
  /** The session's own model and effort, what "Use the session's" puts back. */
  sessionModel: string | null;
  sessionEffort: Effort | null;
  /** The step's session; null for a step in no session (an old build's typed prompts). */
  session: SessionGroup | null;
}

export interface SettingsSource {
  steps: readonly Step[];
  groups: readonly SessionGroup[];
}

const same = (a: string | null, b: string | null): boolean => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/** A step's own model, as stored: `settings.model`, else the older `payload.model`; as a label. */
export const ownModelOf = (step: Pick<Step, "model" | "settings">): string | null => {
  const raw = step.settings?.model || step.model || null;
  return raw ? modelLabel(raw) : null;
};

/** A step's own effort; null when it gave none. */
export const ownEffortOf = (step: Pick<Step, "settings">): Effort | null => {
  const effort = step.settings?.effort;
  return effort && effort !== "default" && EFFORTS.includes(effort) ? effort : null;
};

/** The step and the top-level step it sits in, or null. */
function locate(steps: readonly Step[], id: string): { step: Step; top: Step; path: Step[] } | null {
  const walk = (list: readonly Step[], path: Step[]): { step: Step; path: Step[] } | null => {
    for (const step of list) {
      if (step.id === id) return { step, path };
      const inner = walk([...step.children, ...(step.sentWith ?? []), ...(step.made ?? [])], [...path, step]);
      if (inner) return inner;
    }
    return null;
  };
  const found = walk(steps, []);
  if (!found) return null;
  return { step: found.step, top: found.path[0] ?? found.step, path: found.path };
}

/** The settings a step ran with. Null when no step has that id. */
export function effectiveSettings({ steps, groups }: SettingsSource, nodeId: string): EffectiveSettings | null {
  const found = locate(steps, nodeId);
  if (!found) return null;
  const { step, top, path } = found;
  const group = groupOfStep(groups, top) ?? null;
  // An old build's run of typed prompts is no session: each prompt names its own model.
  const session = group && groupKind(group) !== "legacy" ? group : null;
  const firstModel = session?.model ? modelLabel(session.model) : null;
  let sessionModel = firstModel;
  const sessionEffort = session?.extras?.effort && session.extras.effort !== "default" ? session.extras.effort : null;

  let model = sessionModel;
  let modelFrom: SettingFrom | null = sessionModel ? "session" : null;
  let effort: Effort | null = sessionEffort;
  let effortFrom: SettingFrom | null = sessionEffort ? "session" : null;
  const carriedFrom: EffectiveSettings["carriedFrom"] = {};

  // SW-06a P1: an imported prompt carries the import's model in `payload.model`; once the builder changes the session's, that is
  // still what the session ran on, not the prompt's own change.
  const importModel = session?.importModel ?? null;
  // RT-06: so it is after a recorded change of model, when an imported prompt still carries the model the session began on.
  const changes = session?.extras?.model_changes;
  const began = changes && session && groupKind(session) === "import" ? firstModel : null;
  const switchAt = (from: Step) => {
    const next = changedAt(from, changes);
    if (!next) return;
    model = sessionModel = next;
    modelFrom = "session";
    delete carriedFrom.model;
  };
  const apply = (from: Step, kind: "carried" | "step") => {
    const stored = ownModelOf(from);
    const inherited = [importModel, began].some((name) => name !== null && same(stored, name));
    const own = stored && inherited && !from.settings?.model ? null : stored;
    if (own && !same(own, model)) {
      model = own;
      modelFrom = kind;
      if (kind === "carried") carriedFrom.model = stepLabel(from.number);
      else delete carriedFrom.model;
    }
    const ownEffort = ownEffortOf(from);
    if (ownEffort && ownEffort !== effort) {
      effort = ownEffort;
      effortFrom = kind;
      if (kind === "carried") carriedFrom.effort = stepLabel(from.number);
      else delete carriedFrom.effort;
    }
  };

  // The prompts before it in its session, in order: each override carries on until the next.
  if (session) {
    const byNumber = new Map(steps.map((candidate) => [candidate.number, candidate]));
    for (const number of session.stepNumbers) {
      if (number === top.number) break;
      const earlier = byNumber.get(number);
      if (earlier) switchAt(earlier);
      if (earlier?.kind === "prompt") apply(earlier, "carried");
    }
    switchAt(top);
  }
  // A piece inside a step reads the steps it sits in first; a prompt above it carries.
  // RT-06: and what a subagent holds ran on the subagent's model.
  for (const outer of path) if (outer.kind === "prompt" || outer.subagent) apply(outer, "carried");
  apply(step, "step");

  return {
    tool: session?.tool ?? step.tool ?? null,
    model,
    modelFrom,
    effort,
    effortFrom,
    carriedFrom,
    sessionModel,
    sessionEffort,
    session,
  };
}

/** RT-06: a step's models with their roles, the model it ran on first; one row when it used no other. */
export function modelsOnStep(source: SettingsSource, step: Step): AgentModel[] {
  const others = (step.models ?? []).filter((row) => row.role !== MAIN_ROLE);
  const main = step.models?.find((row) => row.role === MAIN_ROLE)?.model ?? effectiveSettings(source, step.id)?.model ?? ownModelOf(step);
  return main ? [{ model: main, role: MAIN_ROLE }, ...others] : others;
}

/** Every model a build's steps and sessions ran on, as labels, once each, in order: for `models_used`. */
export function modelsRunOn(source: SettingsSource, excluded: readonly string[] = []): string[] {
  const out: string[] = [];
  const add = (model: string | null) => {
    if (!model || excluded.some((name) => same(name, model)) || out.some((name) => same(name, model))) return;
    out.push(model);
  };
  for (const group of source.groups) if (groupKind(group) !== "legacy" && !group.implicit) [group.model, ...(group.models ?? [])].forEach((model) => add(model ? modelLabel(model) : null));
  const walk = (list: readonly Step[]) => {
    for (const step of list) {
      if (step.kind === "prompt" || step.kind === "agent") {
        add(effectiveSettings(source, step.id)?.model ?? null);
        // RT-06: and a prompt's other models. (An agent's others were never counted here.)
        if (step.kind === "prompt") for (const row of step.models ?? []) add(modelLabel(row.model) || row.model);
      }
      walk([...step.children, ...(step.sentWith ?? []), ...(step.made ?? [])]);
    }
  };
  walk(source.steps);
  return out;
}

/* ── approvals ── */

/** A stored node as the approvals read it: its id, its parent and its payload. */
export interface ApprovalNode {
  id: string;
  parent_id?: string | null;
  payload?: unknown;
  source_ref?: unknown;
  children?: readonly ApprovalNode[];
}

export interface SessionApprovals {
  mode: ApprovalMode;
  /** Whose setting it is: the session's, or the agent's own. */
  from: "session" | "agent";
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const flat = (nodes: readonly ApprovalNode[]): ApprovalNode[] => nodes.flatMap((node) => [node, ...flat(node.children ?? [])]);

/** The session a stored node sits in: its own `session` key, else its import's, else its parent's. */
export function sessionKeyOfNode(all: readonly ApprovalNode[], nodeId: string): string | null {
  let node = all.find((candidate) => candidate.id === nodeId);
  const seen = new Set<string>();
  while (node && !seen.has(node.id)) {
    seen.add(node.id);
    const payload = isRecord(node.payload) ? node.payload : {};
    if (typeof payload.session === "string" && payload.session) return payload.session;
    const imported = isRecord(node.source_ref) ? node.source_ref.import_session_id : undefined;
    if (typeof imported === "string" && imported) return imported;
    const parent = node.parent_id;
    node = parent ? all.find((candidate) => candidate.id === parent) : undefined;
  }
  return null;
}

/**
 * When the harness asked before acting, for a step: its session's approvals (`sessions_meta[key].approval_mode`), else the
 * agent's own (`payload.approval_mode`). Null when neither says. `tree` is the stored nodes, nested or flat; `meta` is
 * `making.sessions_meta`.
 */
export function sessionApprovals(tree: readonly ApprovalNode[], meta: Readonly<Record<string, unknown>> | null | undefined, nodeId: string): SessionApprovals | null {
  const all = flat(tree);
  const key = sessionKeyOfNode(all, nodeId);
  const held = key && meta ? extrasOf(meta[key]).approval_mode : undefined;
  if (held) return { mode: held, from: "session" };
  const own = agentFieldsOf(all.find((node) => node.id === nodeId)?.payload).approvalMode;
  return own ? { mode: own, from: "agent" } : null;
}

/** `making.sessions_meta` from a build's making, or from a record that carries one; empty when it has none. */
export function sessionsMetaFrom(source: unknown): Record<string, unknown> {
  const making = isRecord(source) && isRecord(source.build) ? source.build.making : isRecord(source) ? source.making : undefined;
  const meta = isRecord(making) ? making.sessions_meta : undefined;
  return isRecord(meta) ? meta : {};
}

/**
 * SW-01 P5: the one approval mode every session that states one agrees on, for a setup folder that serves the whole build; null
 * when none states one or they differ (then no folder-wide setting is written).
 */
export function sharedApprovalOf(making: unknown): ApprovalMode | null {
  const meta = sessionsMetaFrom({ making });
  const modes = [...new Set(Object.values(meta).flatMap((entry) => (extrasOf(entry).approval_mode ? [extrasOf(entry).approval_mode as ApprovalMode] : [])))];
  return modes.length === 1 ? modes[0] : null;
}
