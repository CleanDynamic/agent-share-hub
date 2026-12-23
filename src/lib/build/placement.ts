/**
 * SW-05 (README Decisions 3, 13, 16, 17): where each tile sits, worked out from the stored nodes when the List is drawn. No node moves,
 * no id changes and nothing here is stored. The one stored move is grouping (Send with Step n), through the nesting the List has.
 *
 *   Prompt, trigger                                  a step, the group's instruction
 *   File, image, dataset, pasted code, link sent     sent with that step (nested, or a prompt's attachment)
 *   File, code, command or text a step made          an output of that step (TR-02, `makersOf`: `payload.made_by`, or its nesting)
 *   Repository                                       by its Usage (`isSetupRepoNode`): setup, else a step or sent with one
 *   Agent or team set up and used                    a step, numbered
 *   Agent, team, retrieval, decision with made_by    Made in this session, unnumbered, below the session's steps
 *   Manual step, check                               a step of its own
 *   Setup item (`payload.setup`)                     the session's setup
 *   Result                                           the build's result
 */

import { VERSION_COPY, agentVersionsOf, isVersioned } from "./agentVersions";
import { attachmentOwners, builtSteps, buildSteps, madeSteps, isMakerUnknown, groupKey, stepLabel, stepTitle, type SessionGroup, sessionGroups, FILE_TYPE, CODE_TYPE, makersOf, OUTPUT_TYPES, isBuiltNode, isContextRepoNode, isSetupRepoNode, kindOfNode, madeByOf, REPO_TYPE, RESULT_TYPE, repoUsagesOf, type Step } from "./graph";
import { setupItemsOf, setupOfNode, SETUP_KIND_LABEL } from "./setup";
import { groupOutputs, groupPlaces, shownNumberOf, stepGroupsOf, type GroupOutput, type StepGroup } from "./stepGroups";
import { REPO_USAGE_LABEL } from "./sourceTiles";
import { STEP_ANSWERS_COPY, testsLabel, type Tested } from "./stepAnswers";
import { planLinksOf } from "./textFacts";
import type { NodeTree } from "./types";
import { sessionOrderOf, sessionsMetaOf, storedWorkstreamsOf, type Making } from "./making";

export type Placement =
  | { sits: "step" }
  | { sits: "sent"; step: string }
  | { sits: "output"; step: string }
  | { sits: "setup"; session: string }
  | { sits: "built"; session: string | null; madeBy: string | null }
  | { sits: "result" }
  /** A repository with no Usage: it stays where it is (a step, or sent with the step it is nested in). TR-09: a piece whose producing step was not recorded: it stands at its session's end. */
  | { sits: "unplaced" };

export const PLACEMENT_COPY = {
  setup: "Setup",
  builtHeading: "Made in this session",
  madeBy: (number: string) => `Made by Step ${number}`,
  /** AG-01: after a made piece's name: "Ticket router · v1, made in Step 2". A piece with no versions says only the step. */
  madeIn: (number: string) => `made in Step ${number}`,
  builtIn: (session: number) => `Made in Session ${session}`,
  /** WD-00 follow-up: a built piece's place line in its window. */
  builtInSetup: (session: number) => `Made in Session ${session} setup`,
  setupOf: (session: number) => `Session ${session} setup`,
  more: (n: number) => `and ${n} more`,
  repository: "GitHub repository",
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const flat = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flat(node.children ?? [])]);
const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

/** A repository's name to show: its title, else its address without the host. */
export const repoName = (node: Pick<NodeTree, "title" | "payload">): string => {
  const payload = isRecord(node.payload) ? node.payload : {};
  return str(node.title) ?? str(payload.title) ?? str(payload.url)?.replace(/^https?:\/\/(www\.)?github\.com\//i, "") ?? PLACEMENT_COPY.repository;
};

/** Where every node of a tree sits. Nodes inside an agent or a team keep their place in it and are not listed. */
export function placementOf(tree: readonly NodeTree[], steps: readonly Step[] = buildSteps(tree)): Map<string, Placement> {
  const out = new Map<string, Placement>();
  const owners = attachmentOwners(tree);
  const numbered = new Set<string>();
  const walk = (list: readonly Step[]) => list.forEach((step) => (numbered.add(step.id), walk(step.children), walk(step.sentWith ?? [])));
  walk(steps);
  const makers = makersOf(tree);
  for (const node of flat(tree)) {
    if (setupOfNode(node)) {
      const setup = setupOfNode(node);
      if (setup?.session) out.set(node.id, { sits: "setup", session: setup.session });
      continue;
    }
    if (node.type === RESULT_TYPE) {
      out.set(node.id, { sits: "result" });
      continue;
    }
    if (isBuiltNode(node)) {
      const made = madeByOf(node);
      const payload = isRecord(node.payload) ? node.payload : {};
      out.set(node.id, { sits: "built", session: str(payload.session), madeBy: made && numbered.has(made) ? made : null });
      continue;
    }
    if (isSetupRepoNode(node) || isContextRepoNode(node)) {
      out.set(node.id, { sits: "setup", session: str((node.payload as Record<string, unknown>).session) ?? "" });
      continue;
    }
    if (isMakerUnknown(node, makers) || (node.type === REPO_TYPE && repoUsagesOf(node).length === 0 && kindOfNode(node) === "repo")) {
      out.set(node.id, { sits: "unplaced" });
      continue;
    }
    const maker = OUTPUT_TYPES.has(node.type) ? makers.get(node.id) : undefined;
    if (maker) {
      out.set(node.id, { sits: "output", step: maker });
      continue;
    }
    if ((node.type === FILE_TYPE || node.type === CODE_TYPE) && node.parent_id === null) {
      if (owners.has(node.id)) out.set(node.id, { sits: "sent", step: owners.get(node.id) as string });
      else if (numbered.has(node.id)) out.set(node.id, { sits: "step" });
      continue;
    }
    if (!numbered.has(node.id)) continue;
    const parent = node.parent_id ? flat(tree).find((candidate) => candidate.id === node.parent_id) : null;
    const parentKind = parent ? kindOfNode(parent) : undefined;
    if (parent && parentKind !== "agent" && parentKind !== "team") out.set(node.id, { sits: "sent", step: parent.id });
    else if (!parent) out.set(node.id, { sits: "step" });
  }
  return out;
}

/** One entry of a session's Setup row: a setup item, or a repository placed as setup by its Usage. */
export interface SetupEntry {
  id: string;
  name: string;
  /** "Instructions", "Skill", "GitHub repository". */
  kind: string;
  /** Opened as the session's setup (a setup item) or as the tile's own window (a repository). */
  repo: boolean;
  /**
   * SW-05a answer 1: a repository Provided as model context the builder has not sent with a step. The build page lists it with the
   * session's setup, labelled by its Usage; the composer lists it under "Not sent with a step" instead.
   */
  context?: true;
}

/** Each session's setup, in the order of the build: its setup items, then the repositories placed as setup by their Usage. */
export function setupEntriesOf(tree: readonly NodeTree[]): Map<string, SetupEntry[]> {
  const out = new Map<string, SetupEntry[]>();
  const add = (session: string, entry: SetupEntry) => out.set(session, [...(out.get(session) ?? []), entry]);
  for (const item of setupItemsOf(tree)) if (item.session) add(item.session, { id: item.id, name: item.name || SETUP_KIND_LABEL[item.kind], kind: SETUP_KIND_LABEL[item.kind], repo: false });
  const repos = tree.filter((node) => isSetupRepoNode(node) || isContextRepoNode(node)).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  for (const node of repos) {
    const session = str((node.payload as Record<string, unknown>).session) ?? "";
    if (isContextRepoNode(node)) add(session, { id: node.id, name: repoName(node), kind: REPO_USAGE_LABEL.context, repo: true, context: true });
    else add(session, { id: node.id, name: repoName(node), kind: PLACEMENT_COPY.repository, repo: true });
  }
  return out;
}

/** The names a Setup row shows before "and 3 more". */
export const SETUP_ROW_NAMES = 3;

/** "CLAUDE.md, review-kit and owner/support-bot", or "CLAUDE.md, review-kit, Linear and 2 more". */
export function setupRowWords(names: readonly string[], shown = SETUP_ROW_NAMES): string {
  if (names.length <= shown) return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${names.slice(0, shown).join(", ")} ${PLACEMENT_COPY.more(names.length - shown)}`;
}

/** A piece a session built, as the List draws it below the session's steps. */
export interface BuiltPiece {
  step: Step;
  /** The step its `made_by` names, with that step's number; null when it names no step of the build. */
  madeBy: { id: string; number: string } | null;
  /** The session it was built in, by key; null when it says none. */
  session: string | null;
  /** AG-01, an agent only: the version this entry is about: the first where it was made, a later one where it was changed. */
  version?: number;
  /** AG-01: this entry is a change to the agent, not its making; `madeBy` is then the step that changed it. */
  changed?: true;
}

/** What each session built, by the session's key, in stored order. A piece with no session is listed under "". */
export function builtBySession(tree: readonly NodeTree[], steps: readonly Step[] = buildSteps(tree)): Map<string, BuiltPiece[]> {
  const numberOf = new Map<string, { number: string; session: string | null }>();
  const walk = (list: readonly Step[]) => list.forEach((step) => (numberOf.set(step.id, { number: step.number, session: step.session ?? null }), walk(step.children), walk(step.sentWith ?? [])));
  walk(steps);
  const out = new Map<string, BuiltPiece[]>();
  for (const { step, madeBy } of builtSteps(tree)) {
    const maker = madeBy ? numberOf.get(madeBy) : undefined;
    const session = step.session ?? maker?.session ?? null;
    out.set(session ?? "", [...(out.get(session ?? "") ?? []), { step, madeBy: madeBy && maker ? { id: madeBy, number: maker.number } : null, session, ...(step.kind === "agent" ? { version: 1 } : null) }]);
  }
  return out;
}

/**
 * AG-01: each change to an agent, by the session of the step that changed it, in the order the versions came: "v2, changed in
 * Step 7". Worked out from the agent's own node, which holds the only copy. A change whose step is gone, or was never said, is
 * listed nowhere.
 */
export function changedBySession(tree: readonly NodeTree[], steps: readonly Step[] = buildSteps(tree)): Map<string, BuiltPiece[]> {
  const places = new Map<string, { step: Step; session: string }>();
  const walk = (list: readonly Step[], session: string) =>
    list.forEach((step) => {
      const own = step.session ?? session;
      places.set(step.id, { step, session: own });
      walk(step.children, own);
      walk(step.sentWith ?? [], own);
    });
  walk(steps, "");
  const built = new Map(builtSteps(tree).map((entry) => [entry.step.id, entry.step]));
  const out = new Map<string, BuiltPiece[]>();
  for (const node of flat(tree)) {
    if (!isVersioned(node)) continue;
    const step = places.get(node.id)?.step ?? built.get(node.id);
    if (!step) continue;
    for (const entry of [...agentVersionsOf(node.payload).previous].reverse()) {
      const at = entry.changedIn ? places.get(entry.changedIn) : undefined;
      if (!at?.step.number) continue;
      out.set(at.session, [...(out.get(at.session) ?? []), { step, madeBy: { id: at.step.id, number: at.step.number }, session: at.session || null, version: entry.version + 1, changed: true }]);
    }
  }
  return out;
}

/** AG-01: "Made in this session": what a session made, then the agents it changed. */
export function madeInSession(tree: readonly NodeTree[], steps: readonly Step[] = buildSteps(tree)): Map<string, BuiltPiece[]> {
  const out = new Map(builtBySession(tree, steps));
  for (const [session, pieces] of changedBySession(tree, steps)) out.set(session, [...(out.get(session) ?? []), ...pieces]);
  return out;
}

/**
 * WD-14, TR-03: every piece a step brought back, numbered as the List numbers it ("4.2") and knowing the step it sits in: what a menu,
 * a window, a copy and an address of one read. Code whose step is not in the build is here too, with no number; the List draws no such
 * piece, and it still opens.
 */
export function madePieces(tree: readonly NodeTree[], steps: readonly Step[] = buildSteps(tree)): BuiltPiece[] {
  const places = groupPlaces(stepGroupsOf(steps, tree));
  const sessions = new Map(steps.map((step) => [step.id, step.session ?? null]));
  const made = madeSteps(tree);
  // TR-06: a plan and its revisions know each other by number.
  const plans = planLinksOf(
    made.flatMap(({ step }) => {
      const place = places.get(step.id);
      return step.written?.plan && place ? [{ id: step.id, number: place.piece.number, name: place.piece.name, step: place.group.number, plan: step.written.plan }] : [];
    }),
  );
  return made.flatMap(({ step }): BuiltPiece[] => {
    const place = places.get(step.id);
    if (!place || place.piece.role !== "output") return step.kind === "code" || step.makerUnknown ? [{ step, madeBy: null, session: step.session ?? null }] : [];
    const maker = { id: place.group.id, number: place.group.number };
    const planLinks = plans.get(step.id);
    return [{ step: { ...step, number: place.piece.number, madeIn: maker, ...(place.piece.eyebrow ? { madeLine: place.piece.eyebrow } : null), ...(planLinks ? { planLinks } : null) }, madeBy: maker, session: step.session ?? sessions.get(maker.id) ?? null }];
  });
}

/** TR-03: what each step brought back, by the step's id, each with the piece itself: what the List draws inside the step. */
export function madeOutputs(tree: readonly NodeTree[], steps: readonly Step[] = buildSteps(tree)): Record<string, GroupOutput[]> {
  return groupOutputs(stepGroupsOf(steps, tree), new Map(madePieces(tree, steps).map((piece): [string, Step] => [piece.step.id, piece.step])));
}

/** TR-09 Part 3: what no recorded step made, by the session it came in ("" when it names none), in stored order: drawn at that session's end. */
export function unplacedBySession(pieces: readonly BuiltPiece[]): Record<string, GroupOutput[]> {
  const out: Record<string, GroupOutput[]> = {};
  for (const { step, session } of pieces)
    if (step.makerUnknown) out[session ?? ""] = [...(out[session ?? ""] ?? []), { id: step.id, number: "", name: stepTitle(step), ...(step.madeLine ? { eyebrow: step.madeLine } : null), step }];
  return out;
}

/** AG-01: what follows a made piece's name: "v1, made in Step 3", "v2, changed in Step 7", or "Made in Session 2" when no step names it. */
export const builtLine = (piece: Pick<BuiltPiece, "madeBy" | "version" | "changed">, sessionNumber: number | null): string =>
  piece.madeBy
    ? piece.version
      ? (piece.changed ? VERSION_COPY.changedIn : VERSION_COPY.madeIn)(piece.version, piece.madeBy.number)
      : PLACEMENT_COPY.madeIn(piece.madeBy.number)
    : sessionNumber ? PLACEMENT_COPY.builtIn(sessionNumber) : PLACEMENT_COPY.builtHeading;


/**
 * README Decision 17: the one name to point at a piece. A numbered piece is "Step 4" or "Step 4.2"; a piece built in a session is
 * "Ticket router · Made in Session 2"; a setup item is "CLAUDE.md · Session 2 setup"; anything else is its own title.
 * `sessionNumber` gives a session's number by its key (the build's session order).
 */
export function pieceLabel(
  tree: readonly NodeTree[],
  nodeId: string,
  sessionNumber: (key: string) => number | null = sessionNumbersOf(tree, null),
  groups: readonly StepGroup[] = stepGroupsOf(buildSteps(tree), tree),
): string | null {
  const place = groupPlaces(groups).get(nodeId);
  if (place) return `Step ${shownNumberOf(place)}`;
  const node = flat(tree).find((one) => one.id === nodeId);
  if (!node) return null;
  const setup = setupOfNode(node);
  const session = setup?.session ?? (isSetupRepoNode(node) || isContextRepoNode(node) || isBuiltNode(node) ? str((node.payload as Record<string, unknown>).session) : null);
  const number = session ? sessionNumber(session) : null;
  if (setup || isSetupRepoNode(node) || isContextRepoNode(node)) {
    const name = setup ? (setupEntriesOf(tree).get(setup.session)?.find((entry) => entry.id === nodeId)?.name ?? titleOf(node)) : repoName(node);
    return number ? `${name} · ${PLACEMENT_COPY.setupOf(number)}` : name;
  }
  if (isBuiltNode(node)) return number ? `${titleOf(node)} · ${PLACEMENT_COPY.builtIn(number)}` : titleOf(node);
  return titleOf(node);
}

/**
 * SW-05a Part 3: the pieceLabel of every piece that has no step number: what a session built ("Ticket router · Made in Session 2")
 * and each setup item or repository placed as setup ("CLAUDE.md · Session 2 setup"). Δ lines and Line up steps name them by it.
 */
export function offStepLabels(tree: readonly NodeTree[], making?: Making | null): Record<string, string> {
  const steps = buildSteps(tree);
  const numberOf = sessionNumbersOf(tree, making, steps);
  const groups = stepGroupsOf(steps, tree);
  const out: Record<string, string> = {};
  for (const node of flat(tree)) {
    if (!setupOfNode(node) && !isBuiltNode(node) && !isSetupRepoNode(node) && !isContextRepoNode(node)) continue;
    const label = pieceLabel(tree, node.id, numberOf, groups);
    if (label) out[node.id] = label;
  }
  return out;
}

function titleOf(node: NodeTree): string {
  const payload = isRecord(node.payload) ? node.payload : {};
  const named = [node.title, payload.title, payload.name, payload.summary, payload.url].find((value) => typeof value === "string" && value.trim());
  return (named as string | undefined)?.trim() ?? "Untitled";
}

/** Each session's number by its key, as the List numbers sessions (`sessionGroups` over the build's steps and `builds.making`). */
export function sessionNumbersOf(tree: readonly NodeTree[], making: Making | null | undefined, steps: readonly Step[] = buildSteps(tree)): (key: string) => number | null {
  const groups = sessionGroups(steps, making?.sessions ?? [], making?.session_tools ?? {}, sessionsMetaOf(making), sessionOrderOf(making), storedWorkstreamsOf(making));
  const numbers = new Map(groups.map((group) => [groupKey(group), group.number]));
  return (key) => numbers.get(key) ?? null;
}

/** The words for what a notification names (`stepNameOf`): "Step 4" for a step's number, else the piece's name as it is ("4.2 · Code · Step 4" already says its step). */
export const stepPhrase = (name: string): string => (/^\d+(?![\d.])/.test(name) ? `Step ${name}` : name);

/* ── SW-08: what a check tested ── */

/** A session's number among the groups drawn, by its key. */
const numberIn = (groups: readonly SessionGroup[]) => (key: string): number | null => groups.find((group) => groupKey(group) === key)?.number ?? null;

/** One choice of the Check progression's first question: the stored value (`tests`) and how it reads. */
export interface TestsChoice {
  value: string;
  label: string;
}

/**
 * SW-08 P3: what a check can say it tested: every piece of the build with its number ("Step 2 · Plan the router", "Step 3.1 · Lead"),
 * what a session built ("Ticket router · Made in Session 2"), then each session ("Session 2 · Claude Code"). Never another check.
 */
export function testsChoicesOf(tree: readonly NodeTree[], groups: readonly SessionGroup[], steps: readonly Step[] = buildSteps(tree)): TestsChoice[] {
  const numberOf = numberIn(groups);
  const stepGroups = stepGroupsOf(steps, tree);
  const label = (step: Step): string => {
    const named = pieceLabel(tree, step.id, numberOf, stepGroups) ?? stepTitle(step);
    return named.startsWith("Step ") ? `${named} · ${stepTitle(step)}` : named;
  };
  const parts = (list: readonly Step[]): Step[] => list.flatMap((step) => [step, ...parts(step.children.filter((child) => !child.id.endsWith(":instructions"))), ...parts(step.sentWith ?? [])]);
  const pieces = [...parts(steps), ...builtSteps(tree).map((entry) => entry.step)].filter((step) => step.kind !== "check");
  const seen = new Set<string>();
  const out: TestsChoice[] = [];
  for (const step of pieces) {
    if (seen.has(step.id)) continue;
    seen.add(step.id);
    out.push({ value: step.id, label: label(step) });
  }
  for (const group of groups) out.push({ value: `session:${groupKey(group)}`, label: [STEP_ANSWERS_COPY.session(group.number), group.tool].filter(Boolean).join(" · ") });
  return out;
}

/** SW-08 P4: "Step 2", "Ticket router · Made in Session 2" or "Session 2", through `pieceLabel`. */
export function testsLabelIn(tree: readonly NodeTree[], groups: readonly SessionGroup[], tested: Tested | null, steps: readonly Step[] = buildSteps(tree)): string | null {
  const numberOf = numberIn(groups);
  const stepGroups = stepGroupsOf(steps, tree);
  return testsLabel(tested, (id) => pieceLabel(tree, id, numberOf, stepGroups), numberOf);
}

/**
 * SW-08 P4: the same words where only the drawn steps are at hand (a step's window on the build page): a numbered piece is
 * "Step 2", a piece a session built is "Ticket router · Made in Session 2", a session "Session 2".
 */
export function testsLabelOfSteps(tested: Tested | null, steps: readonly Step[], groups: readonly SessionGroup[]): string | null {
  const numberOf = numberIn(groups);
  const parts = (list: readonly Step[]): Step[] => list.flatMap((step) => [step, ...parts(step.children), ...parts(step.sentWith ?? [])]);
  const all = parts(steps);
  return testsLabel(
    tested,
    (id) => {
      const step = all.find((candidate) => candidate.id === id);
      if (!step) return null;
      if (step.number) return stepLabel(step.number);
      const n = step.session ? numberOf(step.session) : null;
      return n ? `${stepTitle(step)} · ${PLACEMENT_COPY.builtIn(n)}` : stepTitle(step);
    },
    numberOf,
  );
}
