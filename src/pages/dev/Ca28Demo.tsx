/* CA-28 P0: /dev/kit/pages/sandbox?build=ca28&window=<key>: one window, open as it opens in the build, on its own.

   `window=` takes agent, check, code, dataset, decision, manual, repo, result, system-prompt, tool, prompt (the prompt's window),
   session, or edit-<kind> for a saved tile of that kind in the edit window (tool, code, check, agent, decision, result, ...).
   SW-06: `&question=<id>` opens the Session progression on one question (harness, model, where, approvals, setup, goal, cost)
   or on `review`; without it the session opens on its review, as a session that holds answers does.
   SW-07: `window=tool` and `window=agent` take `&question=<id>` too (tool: app, connection, did, account, needs; agent: name,
   starts, finishes, atOnce, uses, approvals, produced; or `review`). `edit-tool` and `edit-agent` open on their review.
   SW-06a: `&fresh=1` is a new build's session (nothing said but its harness); `&approvals=<mode>` chooses its approvals.
   SW-07a: `window=team-agent` is Agent 3.1 inside Team 3 in the edit window, with only when it starts made its own: its finish
   and how many at once follow the team.
   Nothing is written anywhere. */

import { useSearchParams } from "react-router-dom";

import { APPROVAL_MODES, type ApprovalMode } from "@/lib/build/agentFields";

import { FullPromptWindow } from "@/components/build/FullPromptWindow";
import { sandboxListProps } from "@/dev/fixtures/sandbox";
import { tileView } from "@/dev/fixtures/detailsKinds";
import { AddAgentDialog } from "@/pages/site/compose/AddAgentDialog";
import { AddCheckDialog } from "@/pages/site/compose/AddCheckDialog";
import { AddCodeDialog } from "@/pages/site/compose/AddCodeDialog";
import { AddDatasetDialog } from "@/pages/site/compose/AddDatasetDialog";
import { AddDecisionDialog } from "@/pages/site/compose/AddDecisionDialog";
import { AddManualStepDialog } from "@/pages/site/compose/AddManualStepDialog";
import { AddRepoDialog } from "@/pages/site/compose/AddRepoDialog";
import { AddResultDialog } from "@/pages/site/compose/AddResultDialog";
import { AddSystemPromptDialog } from "@/pages/site/compose/AddSystemPromptDialog";
import { AddToolDialog } from "@/pages/site/compose/AddToolDialog";
import type { AgentView, DetailsHandlers, SessionView } from "@/pages/site/compose/DetailsPanel";
import { SessionDialog } from "@/pages/site/compose/SessionDialog";
import { TileEditDialog } from "@/pages/site/compose/TileEditDialog";

import type { DesignPageProps } from "./KitPages";

const noop = () => undefined;
const handlers = new Proxy({}, { get: () => noop }) as unknown as DetailsHandlers;
const CODE_TILES = [{ id: "c1", label: "Code 2 · classify.ts", source: "export const classify = () => 'refund';" }];
const STEP_CHOICES = [
  { id: "p1", label: "Prompt 1" },
  { id: "p2", label: "Prompt 2" },
];

/** The session the dev page opens: the full fixture, or (SW-06a) a new build's, with the approvals asked for. */
function sessionView(params: URLSearchParams): SessionView {
  const full = tileView("session", "full") as SessionView;
  const fresh = params.get("fresh") === "1";
  const base: SessionView = fresh ? { ...full, model: "", extras: undefined, goal: undefined, setup: undefined } : full;
  const mode = params.get("approvals") as ApprovalMode | null;
  const extras = mode && (APPROVAL_MODES as readonly string[]).includes(mode) ? { ...base.extras, approval_mode: mode } : base.extras;
  return { ...base, editable: { tool: "claude-code", date: "2026-10-08" }, ...(extras ? { extras } : null) };
}

/** SW-07a: an agent inside Team 3 that changed only when it starts; the team starts on a schedule, works to a goal, three at once. */
function teamAgentView(): AgentView & { payload: Record<string, unknown> } {
  const agent = tileView("agent", "full") as AgentView & { payload: Record<string, unknown> };
  return {
    ...agent,
    id: "a3-1",
    number: "3.1",
    name: "Ticket triage",
    runs: null,
    parent: "Team 3",
    teamBehaviour: { label: "Team 3", behaviour: { starts: [{ on: "schedule", detail: "Weekdays 07:30" }], finishes: { how: "goal", at_most: 5 }, atOnce: 3 } },
    payload: { ...agent.payload, starts: [{ on: "event", detail: "A new ticket" }] },
  };
}

export default function Ca28Demo(_props: DesignPageProps) {
  const [params] = useSearchParams();
  const which = params.get("window") ?? "tool";
  const common = { open: true, onOpenChange: noop };
  const list = sandboxListProps("bakery");
  const edit = which === "team-agent" ? teamAgentView() : which.startsWith("edit-") ? tileView(which.slice(5) as Parameters<typeof tileView>[0], "full") : null;
  return (
    <div style={{ minHeight: "100dvh" }}>
      {which === "agent" ? <AddAgentDialog {...common} nextNumber={5} teamsAvailable onAdd={noop} start={params.get("question")} /> : null}
      {which === "check" ? <AddCheckDialog {...common} onAdd={noop} /> : null}
      {which === "code" ? <AddCodeDialog {...common} onAdd={noop} /> : null}
      {which === "dataset" ? <AddDatasetDialog {...common} onAdd={noop} /> : null}
      {which === "decision" ? <AddDecisionDialog {...common} codeTiles={CODE_TILES} stepChoices={STEP_CHOICES} onAdd={noop} /> : null}
      {which === "manual" ? <AddManualStepDialog {...common} after={null} available onAdd={noop} /> : null}
      {which === "repo" ? <AddRepoDialog {...common} onAdd={noop} fetchRepo={async () => null} /> : null}
      {which === "result" ? <AddResultDialog {...common} onAdd={noop} /> : null}
      {which === "system-prompt" ? <AddSystemPromptDialog {...common} prompts={STEP_CHOICES} session="s1" onAdd={noop} /> : null}
      {which === "tool" ? <AddToolDialog {...common} onAdd={noop} start={params.get("question")} /> : null}
      {which === "prompt" ? <FullPromptWindow steps={list.steps} names={list.names} openId="p3" mode="maker" onTitle={noop} onChanges={noop} onNavigate={noop} onClose={noop} onExtras={noop} /> : null}
      {which === "session" ? <SessionDialog view={sessionView(params)} handlers={handlers} inBuild={[]} onClose={noop} start={params.get("question")} /> : null}
      {edit ? <TileEditDialog view={edit} handlers={handlers} inBuild={[]} onClose={noop} /> : null}
    </div>
  );
}
