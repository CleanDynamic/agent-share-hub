/* CA-18 P2: a tile's window in edit mode: what it starts with, its title, and what Save writes.

   PURE (no React). `…Current` reads a tile's view into the dialog's own starting values, so the dialog opens filled in.
   `save…` turns what the dialog holds into calls on `DetailsHandlers`: the handlers Details used, with the arguments Details
   used, and only for what changed. A check's test description, pass criteria, failure notes and last run date, and a code tile's
   lines and language, are written by `onCheckText` and `onCodeSource` (an update of the tile's own payload, the keys Add wrote). */

import { answerFromsOf, answerStatesOf, hidesValue, withoutNotShared } from "@/lib/agents/answerSource";
import { agentFileOf, builtInToolsOf } from "@/lib/agents/agentSource";
import { placeNameOf } from "@/lib/build/stepGroups";
import type { AgentSetupValue } from "./AgentSetupFields";
import { WriteBuffer } from "./editBuffer";
import { bufferedHandlers } from "./editHandlers";
import type { AddAgentInput, AgentCurrent } from "./AddAgentDialog";
import { CHECK_DIALOG_COPY, type AddCheckInput, type CheckSeed } from "./AddCheckDialog";
import { EMPTY_EVIDENCE, evidenceDraftFromJson } from "@/lib/build/evidenceKinds";
import { draftOf, type DatasetDraft, type DatasetPatch } from "./datasetDraft";
import type { AddManualStepInput, ManualSeed } from "./AddManualStepDialog";
import { REPO_DIALOG_COPY, type AddRepoInput, type RepoCurrent } from "./AddRepoDialog";
import type { AddRetrievalInput, RetrievalCurrent } from "./AddRetrievalDialog";
import { retrievalOf } from "@/lib/build/retrieval";
import type { AddResultInput, ResultCurrent } from "./AddResultDialog";
import type { AddSystemPromptInput, SystemPromptCurrent } from "./AddSystemPromptDialog";
import { modelDraftOf } from "@/lib/build/customEntry";
import { partsOf, partsOfConnection, sameParts } from "@/lib/build/connectionParts";
import type { AddToolInput } from "./AddToolDialog";
import type { CodeSeed, AddCodeInput } from "./AddCodeDialog";
import type { CodeInsideInput, CodeInsideSeed } from "./CodeInsideDialog";
import { codeFactsOf } from "@/lib/build/codeFields";
import type { DetailsHandlers, DetailsView } from "./DetailsPanel";
import { agentRows, checkRows, codeRows, repoRows, resultRows, systemPromptRows, toolRows, type ExtraRow } from "./detailsOptional";
import { keptCases } from "./CheckCasesField";
import { isCodeLanguage } from "./codeModel";
import type { CodeLanguage, CodeSourcePatch } from "@/lib/build/graph";
import { completenessOf, type PastedPart } from "@/lib/build/completeness";
import type { ValueSourceFacts } from "@/lib/build/valueSource";
import { toolName } from "@/lib/tools/registry";
import { scopeOf, scopeValue, repoOf, systemPromptOf, type SystemPromptScope } from "@/lib/build/sourceTiles";
import { variableNamesIn, variablesOf } from "@/lib/build/tileExtras";
import { accessPatch, toolAccessOf } from "@/lib/build/toolAccess";
import { serverOf, toolModelsOf } from "@/lib/build/toolServer";
import { agentVersionsOf, previousOf } from "@/lib/build/agentVersions";
import { agentBehaviourOf, atOnceLimitOf, atOnceOf, behaviourChanges, behaviourPatch, finishesOf, hasBehaviourKeys, ownedOf, purposeOf, runsFromBehaviour, sameBehaviour, scheduleEndOf, startsOf, type AgentBehaviour, type BehaviourOwned, type RunAnswer } from "@/lib/build/agentBehaviour";
import { agentFieldsOf, approvalsPatch } from "@/lib/build/agentFields";
import { runsTakeChannels } from "@/lib/build/graph";
import { teamWorkOf, workNames, type TeamWork } from "@/lib/build/teamLinks";
import { outcomeOf, testsValue, whoOf } from "@/lib/build/stepAnswers";
import { teamInstructionsOf, workspaceOf } from "@/lib/build/teamFields";
import { TOGETHER_LABEL, patternOf } from "@/lib/build/tileExtras";
import type { AddTeamInput, TeamCurrent } from "./AddTeamDialog";

type Raw = Record<string, unknown>;
/** The view of one kind of tile, with the `payload` and `runtime` every view can carry. */
type V<K extends DetailsView["kind"]> = Extract<DetailsView, { kind: K }>;
export const payloadOf = (view: { payload?: Raw }): Raw => view.payload ?? {};
const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
/** A list as the Optional rows hold it: one entry a line. */
const listText = (value: string | readonly string[] | undefined): string => (typeof value === "string" ? value : (value ?? []).join("\n"));

/* ── the title and eyebrow ── */

/** WD-01: a tile's kind, number and name, as its window's header says them. */
export function editParts(view: DetailsView): { kind: string; number: string | null; name: string } {
  const named = (kind: string, number: string | null | undefined, name: string) => ({ kind, number: number || null, name });
  switch (view.kind) {
    case "prompt":
      return named("Prompt", view.number, view.title ?? view.defaultTitle);
    case "manual":
      return named("Manual step", view.number, view.title ?? view.defaultTitle);
    case "code":
      return named("Code", view.number, view.title ?? view.filename ?? view.defaultTitle);
    case "check":
      return named("Check", view.number, view.title ?? view.defaultTitle);
    case "decision":
      return named("Decision", view.number, view.title ?? view.defaultTitle);
    case "tool":
      return named("Tool", view.number, view.service);
    case "file":
      return named("File", view.number, view.name);
    case "agent":
      return named("Agent", view.number, view.name ?? view.defaultName);
    case "team":
      return named("Team", view.number, view.name ?? view.defaultName);
    case "result":
      return named("Result", view.number, view.summary || view.url || "");
    case "system_prompt":
      return named("System prompt", view.number, view.title ?? view.defaultTitle);
    case "dataset":
      return named("Dataset", view.number, view.title ?? view.defaultTitle);
    case "retrieval":
      return named("Retrieval", view.number, view.title ?? view.defaultTitle);
    case "repo":
      return named("GitHub repository", view.number, view.title ?? repoOf(view.payload)?.name ?? view.defaultTitle);
    case "session":
      return named("Session", String(view.number), view.tool);
  }
}

/** A tile's own line: its kind and number, then its name ("Tool 11 · Gmail"), as the build's history names a save. */
export function editTitle(view: DetailsView): string {
  const { kind, number, name } = editParts(view);
  // SW-07: a piece with only its default name ("Agent 5") is said once, not "Agent 5 · Agent 5".
  const head = number ? `${kind} ${number}` : kind;
  return [head, name === head ? null : name].filter(Boolean).join(" · ");
}

/** WD-01: the window's title, the tile's name; its kind and number when it has no other. */
export function editName(view: DetailsView): string {
  const { kind, number, name } = editParts(view);
  return name || (number ? `${kind} ${number}` : kind);
}

/** WD-01: line 1 of its window, "1.1 · Dataset · Step 1". */
export function editEyebrow(view: DetailsView): string {
  const { kind, number } = editParts(view);
  if (view.kind === "session") return editTitle(view);
  return number ? placeNameOf(number, kind) : kind;
}

/* ── what each dialog starts with ── */

/** A tool's four parts, stored or read from its choice. */
const partsOfView = (view: V<"tool">) => partsOf({ service: view.service, connection: view.connection, runs_at: view.runsAt, ...payloadOf(view) });

export function toolCurrent(view: V<"tool">): AddToolInput {
  const rows = toolRows(payloadOf(view));
  const value = (name: string, key: string): string => rows.find((row) => row.name === name)?.values[key] ?? "";
  return {
    service: view.service,
    connection: view.connection ?? null,
    scopes: view.scopes,
    // SW-07 P1: what it could do and whose account, read through the one mapping (a stored `delegated` is write with own).
    permissions: toolAccessOf(payloadOf(view)).access,
    account: toolAccessOf(payloadOf(view)).account,
    runsAt: view.connection === "mcp" ? (view.runsAt ?? null) : null,
    plan: value("Required plan", "plan"),
    setup: value("Setup steps", "setup").split("\n").filter(Boolean),
    alternatives: value("Alternatives", "alternatives").split("\n").filter(Boolean),
    // RT-04: its server and the models it ran.
    server: view.connection === "mcp" ? serverOf(payloadOf(view).server) : null,
    models: toolModelsOf(payloadOf(view).models),
    // AG-06: its four parts, when they say other than its choice fills.
    ...(sameParts(partsOfView(view), partsOfConnection(view.connection, view.runsAt, view.service)) ? null : { parts: partsOfView(view) }),
  };
}

export function manualCurrent(view: V<"manual">): ManualSeed {
  return {
    where: view.where ?? (view.tool ? { kind: "app", name: view.tool, url: null } : null),
    lines: view.text.split(/\r?\n/).filter((line) => line.trim()),
    picture: view.picture?.name ?? null,
    // SW-08 P2: who did it and what came of it, read defensively.
    who: whoOf(payloadOf(view)),
    outcome: outcomeOf(payloadOf(view)),
  };
}

export function codeCurrent(view: V<"code">): CodeSeed {
  // File path, tool and model are read as their Optional rows read them (the stored values), so Save compares like with like.
  const rows = codeRows(payloadOf(view));
  const value = (name: string, key: string): string => rows.find((row) => row.name === name)?.values[key] ?? "";
  return {
    source: view.source,
    language: view.language && isCodeLanguage(view.language) ? (view.language as CodeLanguage) : null,
    filename: value("File path", "filename") || null,
    tool: value("Generated with", "tool") || null,
    model: value("Generated with", "model") || null,
    part: completenessOf(payloadOf(view)).cut,
    from: view.cameFrom,
  };
}

/** TR-09: the part and the tick, only when the window's answer is not what is stored. */
const partPatch = (payload: Record<string, unknown>, from: ValueSourceFacts | null | undefined, input: { part?: PastedPart; keepOriginal?: boolean }, changed: boolean): CodeSourcePatch => ({
  ...(input.part !== undefined && !same(completenessOf(payload).cut, input.part) ? { part: input.part } : null),
  ...(from && input.keepOriginal === false && (changed || from.original.length > 0) ? { keepOriginal: false } : null),
});

/** WD-13: what the window for code inside a step starts with: the lines, the language as the builder picked it, and the facts read defensively. */
export function codeInsideCurrent(view: V<"code">): CodeInsideSeed {
  const payload = payloadOf(view);
  const line = (key: string): string | null => (typeof payload[key] === "string" && (payload[key] as string).trim() ? (payload[key] as string) : null);
  return {
    source: view.source,
    language: view.language && isCodeLanguage(view.language) ? (view.language as CodeLanguage) : null,
    languageSet: payload.language_set === true,
    filename: view.filename,
    facts: codeFactsOf(payload),
    fromNode: line("from_node"),
    partNote: line("part_note"),
    part: completenessOf(payload).cut,
    from: view.cameFrom,
  };
}

/** WD-13: write what changed (the lines and language through `onCodeSource`, every other key through `onExtras`, a key left empty goes off). */
export function saveCodeInside(view: V<"code">, input: CodeInsideInput, h: H): void {
  const patch: CodeSourcePatch = partPatch(payloadOf(view), view.cameFrom, input, input.source !== view.source);
  if (input.source !== view.source) patch.source = input.source;
  if (input.language !== (view.language ?? null)) patch.language = input.language;
  const payload = payloadOf(view);
  const all: Record<string, unknown> = { ...input.extras, filename: input.filename };
  const changed = Object.fromEntries(Object.entries(all).filter(([key, value]) => !same(payload[key] ?? null, value ?? null)));
  if (Object.keys(changed).length > 0) h.onExtras?.(view.id, changed);
  // LP-09: after the rest, so that lines saved as a new version take what else was changed with them.
  if (Object.keys(patch).length > 0) h.onCodeSource?.(view.id, patch);
}

export function checkCurrent(view: V<"check">): CheckSeed {
  const check = view.check;
  // The Optional rows' own values: the stored ones, so Save compares like with like.
  const rows = checkRows(payloadOf(view));
  const value = (name: string, key: string): string => rows.find((row) => row.name === name)?.values[key] ?? "";
  const evidence = rows.find((row) => row.name === CHECK_DIALOG_COPY.evidence);
  return {
    tested: check.tested,
    passing: check.passing,
    failed: check.onFail ?? "",
    passed: check.passed,
    total: check.total,
    runAt: check.runAt ?? "",
    cases: check.caseList ?? [],
    method: (value("Test method", "method") || null) as CheckSeed["method"],
    reviewer: (value("Reviewer", "reviewer") || null) as CheckSeed["reviewer"],
    scoring: (value("Scoring method", "how") || null) as CheckSeed["scoring"],
    target: value("Scoring method", "target"),
    model: value("Model tested", "model"),
    version: value("Model tested", "version"),
    evidence: evidenceDraftFromJson(evidence?.values.evidence),
    extras: extrasOf(payloadOf(view)),
    // SW-08 P3: what it tested, as stored (`tests`, else the step whose output it uses).
    tests: check.tests ? testsValue(check.tests) : null,
  };
}

/** SV-29: the Check's comparison and eval harness keys, as stored; the window edits these and Save writes what changed. */
const EVAL_KEYS = ["test_set", "metric", "rows", "design", "failure_types", "graders", "judge_model", "framework", "runs_per_case", "gate", "reviewer_model"] as const;
const extrasOf = (payload: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(EVAL_KEYS.flatMap((key) => (payload[key] !== undefined && payload[key] !== null ? [[key, payload[key]]] : [])));

export function agentCurrent(view: V<"agent" | "team">): AgentCurrent {
  const states = answerStatesOf(payloadOf(view));
  // AG-04: with a state in its place, an agent that stores nothing on when it starts is not one that starts when asked.
  const behaviour = ownsBehaviour(view) ? agentBehaviourOf(payloadOf(view)) : null;
  const extras = Object.fromEntries(agentRows(payloadOf(view), view.kind === "team").map((row) => [row.name, row.values]));
  const setup: AgentSetupValue = view.setup ?? { harness: null, models: [{ model: view.model ?? "", role: "main" }], tools: [] };
  const flat = Object.assign({}, ...Object.values(extras)) as Record<string, string>;
  return {
    kind: view.kind,
    name: view.name ?? "",
    setup,
    instructions: view.instructions,
    limits: (flat.limits ?? "").split("\n").filter(Boolean),
    output: flat.output ?? "",
    trace: view.runtime?.agent?.traceUrl ?? "",
    transcript: flat.sample ?? "",
    pattern: (flat.pattern || null) as AgentCurrent["pattern"],
    helpers: view.runtime?.agent?.helpers ?? [],
    // SW-07 P2: what it is for, its own behaviour (the new keys, or its old `runs` mapped), its own approvals and its channels.
    purpose: purposeOf(payloadOf(view)) ?? "",
    behaviour: behaviour && { starts: hidesValue(states.starts) ? [] : behaviour.starts, finishes: hidesValue(states.finishes) ? null : behaviour.finishes, atOnce: hidesValue(states.at_once) ? null : behaviour.atOnce, ...(behaviour.scheduleEnds && !hidesValue(states.schedule_ends) && !hidesValue(states.starts) ? { scheduleEnds: behaviour.scheduleEnds } : null) },
    counts: { limit: atOnceLimitOf(payloadOf(view).at_once_limit), one: payloadOf(view).at_once === 1 },
    // SW-07a P1: inside a team, which of the three answers are its own; the others follow the team.
    ...(view.kind === "agent" && view.teamBehaviour ? { owned: ownedOf(payloadOf(view)) } : null),
    approval: agentFieldsOf(payloadOf(view)).approvalMode ?? null,
    ownMode: agentFieldsOf(payloadOf(view)).ownMode ?? null,
    channels: view.runs?.channels ?? [],
    builtInTools: builtInToolsOf(payloadOf(view)),
    file: agentFileOf(payloadOf(view)),
    from: answerFromsOf(payloadOf(view)),
    states,
  };
}

/**
 * SW-07 P2: whether an agent says when it starts of its own: it holds the new keys or a `runs`, or it is not inside a team (an agent
 * of its own with nothing stored is "When I asked", once). An agent inside a team with neither follows its team.
 */
export const ownsBehaviour = (view: V<"agent" | "team">): boolean => hasBehaviourKeys(payloadOf(view)) || payloadOf(view).runs !== undefined || !view.parent;

export function resultCurrent(view: V<"result">): ResultCurrent {
  const what = view.what ?? (view.pictures.length > 0 ? "picture" : "link");
  return {
    kind: what === "trained-model" ? "model" : what === "picture" ? "pictures" : what === "file" ? "file" : "link",
    url: view.url,
    baseModel: view.trained?.baseModel ?? "",
    method: view.trained?.method ?? "",
    caption: text(payloadOf(view).caption),
  };
}

export function systemPromptCurrent(view: V<"system_prompt">): SystemPromptCurrent {
  const facts = systemPromptOf(view.payload);
  const scope = scopeOf(view.payload.scope);
  const saved = variablesOf(view.payload.variables);
  return {
    name: view.title ?? view.defaultTitle,
    text: facts.text,
    applies: scope.kind,
    picked: scope.kind === "prompts" ? scope.ids : [],
    model: modelDraftOf(view.payload.model),
    version: facts.version ?? "",
    described: Object.fromEntries(variableNamesIn(facts.text).map((name) => [name, saved.find((entry) => entry.name === name)?.description ?? ""])),
  };
}

export function retrievalCurrent(view: V<"retrieval">): RetrievalCurrent {
  const facts = retrievalOf(view.payload);
  return {
    name: view.title ?? "",
    embeddingModel: facts.embeddingModel ?? "",
    index: toolName(facts.index ?? "") ?? facts.index ?? "",
    corpus: facts.corpus ?? "",
    corpusSize: facts.corpusSize === undefined ? "" : String(facts.corpusSize),
    query: facts.query ?? "",
    k: facts.k === undefined ? "" : String(facts.k),
    recall: facts.recall.map((point) => ({ k: String(point.k), percent: String(Math.round(point.value * 1000) / 10), source: point.source })),
    hybrid: facts.hybrid === true,
  };
}

/** WD-07: what the dataset window holds for this tile. */
export const datasetDraftOf = (view: V<"dataset">): DatasetDraft => draftOf(view.payload, view.title ?? view.defaultTitle);

export function repoCurrent(view: V<"repo">): RepoCurrent | null {
  const facts = repoOf(view.payload);
  if (!facts) return null;
  return {
    url: facts.url,
    ownership: facts.ownership,
    description: facts.description ?? "",
    author: facts.author ?? "",
    usage: facts.usage,
    visibility: facts.visibility,
    generated: facts.generatedWith,
    deployed: facts.deployedUrl ?? "",
    pinKind: facts.pin?.kind ?? null,
    pinValue: facts.pin?.value ?? "",
    path: facts.path ?? "",
    modifications: facts.modifications ?? "",
    keyFiles: facts.keyFiles,
    run: facts.run,
    fetched: facts.fetched.fetchedAt ? (facts.fetched as NonNullable<RepoCurrent["fetched"]>) : null,
  };
}

/* ── what Save writes ── */

type H = DetailsHandlers;

/** Each Optional row whose fields changed: `onExtras(id, row.toPatch(next))`, as Details wrote it. */
function saveRows(h: H, id: string, rows: readonly ExtraRow[], next: Record<string, Record<string, string>>): void {
  for (const row of rows) {
    const values = next[row.name];
    if (!values) continue;
    const merged = { ...row.values, ...values };
    if (!same(row.toPatch(merged), row.toPatch(row.values))) h.onExtras?.(id, row.toPatch(merged));
  }
}

export function saveTool(view: V<"tool">, input: AddToolInput, h: H): void {
  const id = view.id;
  if (input.service !== view.service) h.onFields(id, { service: input.service });
  if (input.scopes !== view.scopes) h.onFields(id, { scopes: input.scopes });
  const at = input.connection === "mcp" ? (input.runsAt ?? null) : null;
  // AG-06: the four parts go with it only when they say other than the choice fills; else it is filled where it is written.
  const parts = input.parts ?? partsOfConnection(input.connection, at, view.service);
  if (input.connection !== (view.connection ?? null) || at !== (view.runsAt ?? null) || !sameParts(parts, partsOfView(view))) {
    if (input.parts) h.onToolConnection?.(id, input.connection, at, input.parts);
    else h.onToolConnection?.(id, input.connection, at);
  }
  // SW-07 P1: only what changed; a `delegated` tool saved unchanged keeps `delegated`.
  const access = accessPatch(payloadOf(view), { access: input.permissions === "delegated" ? "write" : (input.permissions ?? null), account: input.account ?? null });
  if (Object.keys(access).length > 0) h.onExtras?.(id, access);
  // RT-04: each only when it changed.
  const before = toolCurrent(view);
  const server = input.connection === "mcp" ? (input.server ?? null) : null;
  const answers = {
    ...(!same(server, before.server ?? null) ? { server } : null),
    ...(!same(input.models ?? [], before.models ?? []) ? { models: input.models ?? [] } : null),
  };
  if (Object.keys(answers).length > 0) h.onExtras?.(id, answers);
  saveRows(h, id, toolRows(payloadOf(view)), {
    "Required plan": { plan: input.plan },
    "Setup steps": { setup: input.setup.join("\n") },
    Alternatives: { alternatives: input.alternatives.join("\n") },
  });
}

export function saveManual(view: V<"manual">, input: AddManualStepInput, h: H): void {
  const id = view.id;
  // SV-28 P4: an Approval step's window writes its gate, and nothing else.
  if (input.gate) return void (JSON.stringify(input.gate) !== JSON.stringify(view.gate) && h.onExtras?.(id, { gate: input.gate }));
  const before = manualCurrent(view);
  const text_ = input.lines.join("\n");
  const sameWhere = input.where.kind === "app" && (before.where === null || before.where.kind === "app");
  if (sameWhere) {
    if ((input.where.name ?? "") !== view.tool) h.onManual?.(id, { tool: input.where.name ?? "" });
  } else if (!same(input.where, before.where)) h.onManual?.(id, { where: input.where });
  if (text_ !== view.text) h.onManual?.(id, { text: text_ });
  if (input.file) h.onManualPicture?.(id, input.file);
  else if (input.pictureRemoved) h.onManual?.(id, { media_id: null });
  // SW-08 P2: each new key only when it changed; a key taken off goes off.
  const answers = { ...(!same(input.who ?? null, before.who ?? null) ? { who: input.who ?? null } : null), ...(!same(input.outcome ?? null, before.outcome ?? null) ? { outcome: input.outcome ?? null } : null) };
  if (Object.keys(answers).length > 0) h.onExtras?.(id, answers);
}

export function saveCode(view: V<"code">, input: AddCodeInput, h: H): void {
  const step = input.steps[0];
  const before = codeCurrent(view);
  const patch: CodeSourcePatch = partPatch(payloadOf(view), view.cameFrom, input, step?.source !== before.source);
  if (step && step.source !== before.source) patch.source = step.source;
  if (step && step.language !== (view.language ?? null)) patch.language = step.language;
  if (Object.keys(patch).length > 0) h.onCodeSource?.(view.id, patch);
  saveRows(h, view.id, codeRows(payloadOf(view)), {
    "File path": { filename: step?.filename ?? "" },
    "Generated with": { tool: input.tool ?? "", model: input.model ?? "" },
  });
}

export function saveCheck(view: V<"check">, input: AddCheckInput, h: H): void {
  const id = view.id;
  const before = checkCurrent(view);
  const cases = keptCases(input.cases ?? []);
  const text_ = {
    ...(input.tested !== before.tested ? { tested: input.tested } : null),
    ...(input.passing !== before.passing ? { passing: input.passing } : null),
    ...((input.onFail ?? "") !== before.failed ? { onFail: input.onFail ?? "" } : null),
    ...((input.runAt ?? "") !== before.runAt ? { runAt: input.runAt ?? "" } : null),
  };
  if (Object.keys(text_).length > 0) h.onCheckText?.(id, text_);
  if (!same(cases, keptCases(before.cases))) h.onCheckCases?.(id, cases);
  // SV-29: the keys of the comparison and the eval harness that changed, written through the extras writer; a key taken out goes off.
  const was = before.extras ?? {};
  const now = input.extras ?? {};
  const changed = Object.fromEntries(EVAL_KEYS.flatMap((key) => (same(was[key] ?? null, now[key] ?? null) ? [] : [[key, now[key] ?? null]])));
  if (Object.keys(changed).length > 0) h.onExtras?.(id, changed);
  saveRows(h, id, checkRows(payloadOf(view)), {
    "Test method": { method: input.method ?? "" },
    Reviewer: { reviewer: input.reviewer ?? "" },
    "Scoring method": { how: input.scoring?.how ?? "", target: input.scoring?.target ?? "" },
    "Model tested": { model: modelDraftOf(input.modelTested?.model), version: input.modelTested?.version ?? "" },
    [CHECK_DIALOG_COPY.evidence]: { evidence: JSON.stringify(input.evidenceDraft ?? EMPTY_EVIDENCE) },
  });
  // SW-08 P3: what it tested, only when the answer changed; its `uses` stays as it was (the Uses block edits that).
  if ((input.tests ?? null) !== (before.tests ?? null)) h.onExtras?.(id, { tests: input.tests ?? null });
}

/**
 * SW-07a P1: the keys of an agent inside a team that change, each on its own, as a session's approvals do: an answer that went
 * from following the team to its own (or back), or an own answer that changed. The others are left as stored, so an agent SW-07
 * saved with all three its own is never rewritten until one changes. `at_once` also moves with its marker (`ownedOf`).
 */
export function teamAgentChanges(payload: Record<string, unknown>, next: AgentBehaviour, owned: BehaviourOwned): Record<string, unknown> | null {
  const wasOwned = ownedOf(payload);
  const was = agentBehaviourOf(payload);
  const patch = behaviourPatch(next, owned);
  const same = {
    starts: JSON.stringify(startsOf(next.starts)) === JSON.stringify(startsOf(was.starts)),
    finishes: JSON.stringify(finishesOf(next.finishes)) === JSON.stringify(finishesOf(was.finishes)),
    atOnce: atOnceOf(next.atOnce) === atOnceOf(was.atOnce),
  };
  const out: Record<string, unknown> = {};
  if (owned.starts !== wasOwned.starts || (owned.starts && !same.starts)) out.starts = patch.starts;
  // AG-09: a schedule's end goes with its start.
  if (JSON.stringify(scheduleEndOf(payload.schedule_ends)) !== JSON.stringify(patch.schedule_ends)) out.schedule_ends = patch.schedule_ends;
  if (owned.finishes !== wasOwned.finishes || (owned.finishes && !same.finishes)) out.finishes = patch.finishes;
  const marker = (payload.at_once ?? null) === patch.at_once;
  if (owned.atOnce !== wasOwned.atOnce || (owned.atOnce && !same.atOnce) || (!owned.atOnce && !marker)) out.at_once = patch.at_once;
  return Object.keys(out).length > 0 ? out : null;
}

/** AG-04: where each answer came from, and its states, each only when it changed. */
function saveAnswers(view: V<"agent" | "team">, input: Pick<AddAgentInput, "from" | "states">, h: H): void {
  const payload = payloadOf(view);
  const sorted = (value: object) => Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1));
  const from = input.from ?? answerFromsOf(payload);
  const states = input.states ?? {};
  const patch = { ...(!same(sorted(from), sorted(answerFromsOf(payload))) ? { answer_from: from } : null), ...(!same(sorted(states), sorted(answerStatesOf(payload))) ? { answer_state: states } : null) };
  if (Object.keys(patch).length > 0) h.onExtras?.(view.id, patch);
}

/** AG-04: the setup an agent had before a save, as a version may keep it: without what the save made Not shared. */
export const setupBefore = (view: V<"agent" | "team">, input: AddAgentInput): Record<string, unknown> => withoutNotShared(payloadOf(view), input.states ?? {});

export function saveAgent(view: V<"agent" | "team">, input: AddAgentInput, h: H): void {
  const id = view.id;
  const now = agentCurrent(view);
  if (input.name !== (view.name ?? null) && (input.name ?? "") !== (view.name ?? "")) h.onRename(id, input.name ?? "");
  if (view.kind === "agent") {
    const next = { model: input.model, harness: input.harness, builtInCode: !input.harness && input.builtInCode === true, ...(input.models ? { models: input.models } : null), tools: input.tools, ...(input.memory !== undefined ? { memory: input.memory } : view.setup?.memory ? { memory: "" } : null) };
    const had = view.setup ? { harness: view.setup.harness, builtInCode: view.setup.builtInCode === true, models: view.setup.models, tools: view.setup.tools, memory: view.setup.memory ?? undefined } : null;
    const changed = !had || had.harness !== input.harness || had.builtInCode !== (!input.harness && input.builtInCode === true) || !same(had.models.map((row) => [row.model, row.role]), (input.models ?? [{ model: input.model, role: "main" }]).map((row) => [row.model, row.role])) || !same(had.tools, input.tools) || (had.memory ?? "") !== (input.memory ?? "");
    if (changed) h.onAgentSetup?.(id, next);
    if ((input.instructions ?? "") !== view.instructions) h.onInstructions?.(id, input.instructions ?? "");
  } else if ((input.instructions ?? "").trim() !== view.instructions) h.onExtras?.(id, { system_prompt: input.instructions?.trim() || null });
  // SW-07 P2: the new keys, each only when it changed; `runs` is kept as it was (only its channels move with the answer).
  const was = agentCurrent(view);
  const purpose = input.purpose ?? "";
  if (purpose !== (was.purpose ?? "")) h.onExtras?.(id, { purpose: purpose || null });
  const next = input.behaviour ?? null;
  const before = was.behaviour ?? null;
  const none = { starts: [], finishes: null, atOnce: null };
  if (input.owned) {
    const changed = teamAgentChanges(payloadOf(view), next ?? none, input.owned);
    if (changed) h.onExtras?.(id, changed);
  } else if (!sameBehaviour(next ?? none, before ?? none)) h.onExtras?.(id, { ...behaviourChanges(payloadOf(view), next ?? none), ...(input.counts?.one ? { at_once: 1 } : null) });
  else if (Boolean(input.counts?.one) !== Boolean(was.counts?.one)) h.onExtras?.(id, { ...behaviourChanges(payloadOf(view), next ?? none), at_once: input.counts?.one ? 1 : (next?.atOnce ?? null) });
  if ((input.counts?.limit ?? null) !== (was.counts?.limit ?? null)) h.onExtras?.(id, { at_once_limit: input.counts?.limit ?? null });
  // AG-05: with the mode's own name; an old agent's one of the four is left alone until it is answered again.
  if ((input.approval ?? null) !== (was.approval ?? null) || !same(input.ownMode ?? null, was.ownMode ?? null)) h.onExtras?.(id, approvalsPatch(input.approval ?? null, agentFieldsOf(payloadOf(view)).reviewerModel, input.ownMode ?? null));
  // AG-03: the file it was read from, and its harness's own tools.
  if (view.kind === "agent") {
    const kept = { ...(!same(input.file ?? null, was.file ?? null) ? { agent_file: input.file ?? null } : null), ...(!same(input.builtInTools ?? [], was.builtInTools ?? []) ? { built_in_tools: input.builtInTools ?? null } : null) };
    if (Object.keys(kept).length > 0) h.onExtras?.(id, kept);
    saveAnswers(view, input, h);
    // What is Not shared goes from what the agent stored before `starts`, and from its earlier versions, which are public too.
    if (hidesValue(input.states?.starts) && payloadOf(view).runs) h.onRuns(id, null);
    const { previous } = agentVersionsOf(payloadOf(view));
    const shared = previous.map((entry) => ({ ...entry, setup: withoutNotShared(entry.setup, input.states ?? {}) }));
    if (!same(shared, previous)) h.onExtras?.(id, { previous: previousOf(shared) });
  }
  const channels = input.channels ?? [];
  if (!same(channels, was.channels ?? []) && next) {
    const runs = runsFromBehaviour(next, view.runs);
    if (runs && runsTakeChannels(runs.how)) h.onRuns(id, { ...runs, ...(channels.length > 0 ? { channels } : { channels: undefined }) });
  }
  const rows = agentRows(payloadOf(view), view.kind === "team");
  saveRows(
    h,
    id,
    rows,
    view.kind === "team"
      ? { [TOGETHER_LABEL]: { pattern: input.pattern ?? "" } }
      : { "Other limits": { limits: listText(input.limits) }, "Output and destination": { output: input.output ?? "" }, "Sample transcript": { sample: input.sample ?? "" } },
  );
  void now;
}

/**
 * AG-02: a change recorded in Add an agent, as the agent's own window saves it: the same writes, then the setup before them kept as
 * a version when it matters. None when nothing changed. Run in order, as one step of the history. `filled` are the answers a
 * recorded run gave an agent that had none: they are read as always there, so filling them in is no change to the agent.
 */
export function agentChangeWrites(view: V<"agent" | "team">, input: AddAgentInput, changedIn: string | null, handlers: H, filled: readonly (RunAnswer | "memory")[] = []): (() => void)[] {
  const buffer = new WriteBuffer();
  const h = bufferedHandlers(handlers, buffer);
  saveAgent(view, input, h);
  if (buffer.size > 0) {
    const said = behaviourPatch(input.behaviour ?? { starts: [], finishes: null, atOnce: null });
    h.onAgentVersion?.(view.id, { ...setupBefore(view, input), ...Object.fromEntries(filled.map((key) => (key === "memory" ? ["memory", input.memory ?? ""] : key === "scheduleEnds" ? ["schedule_ends", said.schedule_ends] : [key, said[key]]))) }, changedIn);
  }
  return buffer.drain();
}

/** SW-08 P1: what the Team progression starts with on a team that is there. */
export function teamCurrent(view: V<"agent" | "team">): TeamCurrent {
  const payload = payloadOf(view);
  return {
    name: view.name ?? "",
    purpose: purposeOf(payload) ?? "",
    instructions: teamInstructionsOf(payload),
    pattern: patternOf(payload.pattern),
    workspace: workspaceOf(payload),
    behaviour: hasBehaviourKeys(payload) || payload.runs !== undefined ? agentBehaviourOf(payload) : null,
    work: teamWorkOf(payload, view.insideRows.map((row) => row.id)),
    from: answerFromsOf(payload),
    states: answerStatesOf(payload),
  };
}

/** SW-08 P1: each answer of the Team progression that changed, through the extras writer; agents taken out and added last. */
export function saveTeam(view: V<"agent" | "team">, input: AddTeamInput, h: H): void {
  const id = view.id;
  const was = teamCurrent(view);
  if ((input.name ?? "") !== (view.name ?? "")) h.onRename(id, input.name ?? "");
  const patch: Record<string, unknown> = {};
  if ((input.instructions ?? "") !== was.instructions) patch.system_prompt = input.instructions || null;
  if ((input.purpose ?? "") !== was.purpose) patch.purpose = input.purpose || null;
  const work = input.work ?? was.work;
  const raw = payloadOf(view);
  if ((input.pattern ?? null) !== was.pattern) patch.pattern = input.pattern ?? null;
  if (!same(work.links, was.work.links)) patch.links = work.links;
  if (!same(work.decides, was.work.decides)) patch.decides = work.decides;
  if (work.lead !== was.work.lead) patch.lead = work.lead;
  // The new answer stands in place of the earlier one.
  if (!same(work.output, was.work.output)) Object.assign(patch, { output: work.output, ...(raw.on_finish ? { on_finish: null } : null) });
  if (!same(input.workspace ?? null, was.workspace)) patch.workspace = input.workspace ?? null;
  const none = { starts: [], finishes: null, atOnce: null };
  if (!sameBehaviour(input.behaviour ?? none, was.behaviour ?? none)) Object.assign(patch, behaviourChanges(raw, input.behaviour ?? none));
  // AG-08: an earlier team's pattern becomes its sentences on the first edit, and its lead with them.
  const edited = Object.keys(patch).length > 0 || input.agents.length > 0 || (input.removed ?? []).length > 0;
  if (edited && !Array.isArray(raw.links) && work.links.length > 0) Object.assign(patch, { links: work.links, ...(work.lead ? { lead: work.lead } : null) });
  // What names an agent added here waits for it to be there.
  const added = input.agents.flatMap((agent) => (agent.key ? [agent.key] : []));
  const waits: Partial<TeamWork> = {};
  for (const key of ["links", "decides", "lead", "output"] as const) {
    if (patch[key] === undefined || patch[key] === null || !workNames({ [key]: patch[key] } as Partial<TeamWork>, added)) continue;
    Object.assign(waits, { [key]: patch[key] });
    delete patch[key];
  }
  if (Object.keys(patch).length > 0) h.onExtras?.(id, patch);
  saveAnswers(view, input, h);
  if (hidesValue(input.states?.starts) && payloadOf(view).runs) h.onRuns(id, null);
  for (const agent of input.removed ?? []) h.onRemoveInside(agent);
  if (input.agents.length > 0) h.onAddTeamAgents?.(id, input.agents, Object.keys(waits).length > 0 ? waits : null);
}

export function saveResult(view: V<"result">, input: AddResultInput, h: H): void {
  const id = view.id;
  const now = resultCurrent(view);
  const trained = input.kind === "model";
  if (trained !== (now.kind === "model")) h.onFields(id, { kind: trained ? "trained-model" : null });
  if (input.kind === "link" && input.url !== view.url) h.onFields(id, { url: input.url });
  if (input.kind === "model") {
    if (input.baseModel !== now.baseModel) h.onFields(id, { base_model: input.baseModel || null });
    if (input.method !== now.method) h.onFields(id, { method: input.method });
  }
  saveRows(h, id, resultRows(payloadOf(view)), { Caption: { caption: input.caption } });
}

export function saveSystemPrompt(view: V<"system_prompt">, input: AddSystemPromptInput, h: H): void {
  const id = view.id;
  const now = systemPromptCurrent(view);
  if (input.name !== now.name && input.name !== (view.title ?? "")) h.onRename(id, input.name);
  if (input.text !== now.text) h.onExtras?.(id, { text: input.text });
  const scope: SystemPromptScope = input.scope;
  if (!same(scope, scopeOf(view.payload.scope))) h.onExtras?.(id, { scope: scopeValue(scope) });
  const names = variableNamesIn(input.text);
  saveRows(h, id, systemPromptRows({ ...view.payload, text: input.text }), {
    Model: { model: modelDraftOf(input.model) },
    Version: { version: input.version ?? "" },
    Variables: Object.fromEntries(names.map((name) => [name, input.variables?.find((entry) => entry.name === name)?.description ?? ""])),
  });
}

/** Save a Retrieval tile: the name through the rename writer, every other key through the extras writer; only what changed is written. */
export function saveRetrieval(view: V<"retrieval">, input: AddRetrievalInput, h: H): void {
  const id = view.id;
  if ((input.name ?? "") !== (view.title ?? "") && (input.name ?? "") !== "") h.onRename(id, input.name ?? "");
  const was = payloadOf(view);
  const next: Raw = {
    embedding_model: input.embeddingModel ?? null,
    index: input.index ?? null,
    corpus: input.corpus ?? null,
    corpus_size: input.corpusSize ?? null,
    query: input.query ?? null,
    k: input.k ?? null,
    recall: input.recall && input.recall.length > 0 ? input.recall.map((point) => ({ k: point.k, value: point.value, source: point.source })) : null,
    hybrid: input.hybrid ? true : null,
  };
  const changed = Object.fromEntries(Object.entries(next).filter(([key, value]) => !same(was[key] ?? null, value)));
  if (Object.keys(changed).length > 0) h.onExtras?.(id, changed);
}

/** WD-07: one patch of the dataset window, as it saves while the builder types: the new name, and the payload keys that changed. */
export function saveDatasetPatch(view: V<"dataset">, patch: DatasetPatch, h: H): void {
  if (patch.rename !== null) h.onRename(view.id, patch.rename);
  if (Object.keys(patch.extras).length > 0) h.onExtras?.(view.id, patch.extras);
}

export function saveRepo(view: V<"repo">, input: AddRepoInput, h: H): void {
  const id = view.id;
  const now = repoCurrent(view);
  if (!now) return;
  const save = (patch: Record<string, unknown>) => h.onExtras?.(id, patch);
  if (input.url !== now.url) save({ url: input.url });
  if (input.ownership !== now.ownership) save({ ownership: input.ownership });
  if ((input.description ?? "") !== now.description) save({ description: input.description ?? "" });
  if (input.ownership === "third_party") {
    if ((input.author ?? "") !== now.author) save({ author: input.author ?? "" });
    if (!same(input.usage ?? [], now.usage)) save({ usage: input.usage ?? [] });
  }
  if (input.ownership === "created" || input.ownership === "owned") {
    if ((input.visibility ?? null) !== now.visibility) save({ visibility: input.visibility ?? null });
    if ((input.generatedWith ?? null) !== now.generated) save({ generated_with: input.generatedWith ?? null });
    if ((input.deployedUrl ?? "") !== now.deployed) save({ deployed_url: input.deployedUrl ?? "" });
  }
  saveRows(h, id, repoRows(view.payload), {
    "Pinned version": { kind: input.pin?.kind ?? "", value: input.pin?.value ?? "" },
    Path: { path: input.path ?? "" },
    Modifications: { modifications: input.modifications ?? "" },
    "Key files": { keyFiles: listText(input.keyFiles) },
    [REPO_DIALOG_COPY.run]: { run: listText(input.run) },
  });
}

/** A tool's own name for the eyebrow of a tool-less tile; kept here so the title line has one place. */
export const toolLine = (tool: string | null | undefined): string => (tool ? (toolName(tool) ?? tool) : "");
