/* CA-28 P0: /dev/kit/pages/sandbox?build=ca28&window=<key>: one window, open as it opens in the build, on its own.

   `window=` takes agent, check, code, dataset, decision, manual, repo, result, system-prompt, tool, prompt (the prompt's window),
   session, or edit-<kind> for a saved tile of that kind in the edit window (tool, code, check, agent, decision, result, ...).
   SW-06: `&question=<id>` opens the Session progression on one question (harness, model, where, approvals, setup, goal, cost)
   or on `review`; without it the session opens on its review, as a session that holds answers does.
   SW-07: `window=tool` and `window=agent` take `&question=<id>` too (tool: app, connection, did, account, needs; agent: name,
   starts, finishes, atOnce, uses, approvals, produced; or `review`). `edit-tool` and `edit-agent` open on their review.
   SW-08: `window=team`, `window=manual` and `window=check` take `&question=<id>` too (team: agents, together, where, when,
   finish; manual: who, where, what, came; check: tests, how, happened, where, model). `edit-team`, `edit-manual` and
   `edit-check` open on their review.
   SW-06a: `&fresh=1` is a new build's session (nothing said but its harness); `&approvals=<mode>` chooses its approvals.
   SW-07a: `window=team-agent` is Agent 3.1 inside Team 3 in the edit window, with only when it starts made its own: its finish
   and how many at once follow the team.
   SW-06b: `&access=1` fills its access.
   SW-09: `window=session&describe=1` is a session being added, with Describe it first (when the site is built with
   VITE_DESCRIBE_IT=on) and a fake function that finds answers; `&describe=fail` answers as a deployment with no key.
   SW-10: `window=retrieval` is the retrieval window, and `window=repo` looks a repository up with a fake that answers as GitHub
   would (with a description and a default branch), so what is worked out from the link shows. `edit-<kind>` opens the list
   windows' saved tiles too: code, system_prompt, dataset, retrieval, repo, result, decision, prompt.
   Nothing is written anywhere. */

import { useSearchParams } from "react-router-dom";

import { APPROVAL_MODES, type ApprovalMode } from "@/lib/build/agentFields";

import { FullPromptWindow } from "@/components/build/FullPromptWindow";
import { fakeDescribe } from "@/dev/fixtures/describeIt";
import { sandboxListProps } from "@/dev/fixtures/sandbox";
import { tileView } from "@/dev/fixtures/detailsKinds";
import { AddAgentDialog } from "@/pages/site/compose/AddAgentDialog";
import { AddCheckDialog } from "@/pages/site/compose/AddCheckDialog";
import { AddCodeDialog } from "@/pages/site/compose/AddCodeDialog";
import { AddDatasetDialog } from "@/pages/site/compose/AddDatasetDialog";
import { AddDecisionDialog } from "@/pages/site/compose/AddDecisionDialog";
import { AddManualStepDialog } from "@/pages/site/compose/AddManualStepDialog";
import { AddTeamDialog } from "@/pages/site/compose/AddTeamDialog";
import { AddRepoDialog } from "@/pages/site/compose/AddRepoDialog";
import { AddResultDialog } from "@/pages/site/compose/AddResultDialog";
import { AddRetrievalDialog } from "@/pages/site/compose/AddRetrievalDialog";
import { AddSystemPromptDialog } from "@/pages/site/compose/AddSystemPromptDialog";
import { AddToolDialog } from "@/pages/site/compose/AddToolDialog";
import type { AgentView, DetailsHandlers, SessionView } from "@/pages/site/compose/DetailsPanel";
import { SessionDialog } from "@/pages/site/compose/SessionDialog";
import { TileEditDialog } from "@/pages/site/compose/TileEditDialog";

import type { DesignPageProps } from "./KitPages";

const noop = () => undefined;
const handlers = new Proxy({}, { get: () => noop }) as unknown as DetailsHandlers;
const CODE_TILES = [{ id: "c1", label: "Code 2 · classify.ts", source: "export const classify = () => 'refund';" }];
/** SW-08: the pieces a check can test, as the composer numbers them. */
const TESTS_CHOICES = [
  { value: "p1", label: "Step 1 · Read the ticket" },
  { value: "a2", label: "Step 2 · Ticket router" },
  { value: "session:s1", label: "Session 1 · Claude Code" },
];
/** SW-10: what GitHub answers for a repository, so the window shows what it worked out from the link. */
const fakeRepo = async () => ({ stars: 128, defaultBranch: "main", language: "TypeScript", licenceSpdx: "MIT", licenceName: "MIT License", pushedAt: "2026-11-02T00:00:00Z", fetchedAt: "2026-12-01T09:00:00Z", description: "A small storefront for a local bakery" });
const STEP_CHOICES = [
  { id: "p1", label: "Prompt 1" },
  { id: "p2", label: "Prompt 2" },
];

/** The session the dev page opens: the full fixture, or (SW-06a) a new build's, with the approvals asked for. */
function sessionView(params: URLSearchParams): SessionView {
  const full = tileView("session", "full") as SessionView;
  // SW-09: a session being added holds nothing yet, not even its harness.
  if (params.get("describe")) return { ...full, model: "", extras: undefined, goal: undefined, setup: undefined, editable: { tool: null, date: "2026-10-08" } };
  const fresh = params.get("fresh") === "1";
  const base: SessionView = fresh ? { ...full, model: "", extras: undefined, goal: undefined, setup: undefined } : full;
  const mode = params.get("approvals") as ApprovalMode | null;
  const chosen = mode && (APPROVAL_MODES as readonly string[]).includes(mode) ? { ...base.extras, approval_mode: mode } : base.extras;
  // SW-06b: `&access=1` fills what it could reach.
  const extras = params.get("access") === "1" ? { ...chosen, access: [{ system: "code" as const, scope: "write" as const }, { system: "prod_logs" as const, scope: "read" as const }] } : chosen;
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
    teamBehaviour: { label: "Team 3", behaviour: { starts: [{ on: "schedule", detail: "Weekdays 07:30" }], finishes: { ends: ["condition", "limit"], condition: "every order is packed", limits: [{ n: 5, of: "times" }] }, atOnce: 3 } },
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
      {which === "agent" ? <AddAgentDialog {...common} nextNumber={5} onAdd={noop} onTeam={noop} start={params.get("question")} /> : null}
      {which === "check" ? <AddCheckDialog {...common} onAdd={noop} start={params.get("question")} testsChoices={TESTS_CHOICES} testsFirst={TESTS_CHOICES[1].value} /> : null}
      {which === "team" ? <AddTeamDialog {...common} nextNumber={3} onAdd={noop} start={params.get("question")} /> : null}
      {which === "code" ? <AddCodeDialog {...common} onAdd={noop} /> : null}
      {which === "dataset" ? <AddDatasetDialog {...common} onAdd={noop} /> : null}
      {which === "decision" ? <AddDecisionDialog {...common} codeTiles={CODE_TILES} stepChoices={STEP_CHOICES} onAdd={noop} /> : null}
      {which === "manual" ? <AddManualStepDialog {...common} after={null} available onAdd={noop} start={params.get("question")} /> : null}
      {which === "repo" ? <AddRepoDialog {...common} onAdd={noop} fetchRepo={fakeRepo} /> : null}
      {which === "retrieval" ? <AddRetrievalDialog {...common} onAdd={noop} /> : null}
      {which === "result" ? <AddResultDialog {...common} onAdd={noop} /> : null}
      {which === "system-prompt" ? <AddSystemPromptDialog {...common} prompts={STEP_CHOICES} session="s1" onAdd={noop} /> : null}
      {which === "tool" ? <AddToolDialog {...common} onAdd={noop} start={params.get("question")} /> : null}
      {which === "prompt" ? <FullPromptWindow steps={list.steps} names={list.names} openId="p3" mode="maker" onTitle={noop} onChanges={noop} onNavigate={noop} onClose={noop} onExtras={noop} /> : null}
      {which === "session" ? <SessionDialog view={sessionView(params)} handlers={handlers} inBuild={[]} onClose={noop} start={params.get("question")} describeCall={params.get("describe") ? fakeDescribe(params.get("describe") === "fail" ? "fail" : "found") : undefined} /> : null}
      {edit ? <TileEditDialog view={edit} handlers={handlers} inBuild={[]} onClose={noop} /> : null}
    </div>
  );
}
