/**
 * ST-01: what the step viewer shows. One item per numbered step in the page's order, then the build's Result.
 *
 * Nothing here is stored or numbered again. The steps, their numbers, titles and models are `readerSteps`' (the page's own), a
 * piece inside a step has the number its group gives it (`stepGroups`), the links are the node tree's (`Step.uses`,
 * `madeFilesOf`), and the counts are `countComment`'s.
 *
 * PURE.
 */

import { mainResultOf } from "@/lib/classify/results";
import type { BuildComment } from "@/lib/social/types";
import { countComment, emptyCounts, type PieceCount } from "@/lib/social/work";
import { toolName } from "@/lib/tools/registry";
import { groupKey, groupKind, groupOfStep, madeFilesOf, type SessionGroup, type Step } from "./graph";
import type { Making } from "./making";
import { readerMap, readerResults, readerSteps, shortDate, type ReaderStep } from "./readerSteps";
import { branchOf } from "./sessionBranches";
import { groupPlaces, shownNumberOf, stepGroupsOf } from "./stepGroups";
import type { NodeTree } from "./types";
import { windowKindOf, windowOrder } from "./windowPlace";

/** A piece a line names: its number badge and its chip. */
export interface StepViewerLink {
  /** The node. */
  id: string;
  /** "3" for a numbered step, "6.2" for a piece inside one. Null for a tool or a file the page gives no number. */
  number: string | null;
  name: string;
  /** The item a press moves to; null for a piece that is no item (6.2), which opens its own window above the viewer. */
  item: string | null;
  /** LP-03: the session whose branch it is, by number; `id` is then the session's key. */
  session?: number;
}

export interface StepViewerPlace {
  /** The session's number and day ("25 Nov"); null for a step in no session, and for an old build's typed prompts. */
  session: number | null;
  /** RP-08: that session's key, which opens it. */
  sessionKey: string | null;
  harness: string | null;
  day: string | null;
  /** "Step n of N": the build's numbered steps, as the page numbers them. */
  at: number;
  of: number;
}

export interface StepViewerStep {
  kind: "step";
  /** The step's node. */
  id: string;
  number: string;
  /** The step as the page reads it: what the card draws. */
  entry: ReaderStep;
  kindWord: string;
  model: string | null;
  title: string;
  place: StepViewerPlace;
  /** The pieces nested in it, then what it uses. */
  sentWith: StepViewerLink[];
  made: StepViewerLink[];
  /** On a file: the step that made it. */
  madeBy: StepViewerLink | null;
  /** The later steps that use this step or what it made. */
  usedIn: StepViewerLink[];
  /** Its own comments and suggestions. */
  counts: PieceCount;
}

export interface StepViewerResult {
  kind: "result";
  /** The result's node and its words; null when the build has no result. */
  id: string | null;
  text: string | null;
  buildTitle: string | null;
  steps: number;
  /** Every comment on the build, suggestions and replies included. */
  comments: number;
}

export type StepViewerItem = StepViewerStep | StepViewerResult;

/** Each node with a number, or a name the page reads for it, as a link. */
function linksOf(tree: readonly NodeTree[], entries: readonly ReaderStep[], groups: readonly SessionGroup[]): (id: string) => StepViewerLink | null {
  const steps = entries.map((entry) => entry.step);
  const items = new Set(steps.map((step) => step.id));
  const links = new Map<string, StepViewerLink>();
  const add = (id: string, number: string | null, name: string) => {
    if (!links.has(id)) links.set(id, { id, number, name, item: items.has(id) ? id : null });
  };
  // A step's own number is read first. TR-02: what a step made is not a step, so it has one number, inside its maker ("2.1").
  for (const entry of entries) add(entry.step.id, entry.step.number, entry.title);
  for (const [id, place] of groupPlaces(stepGroupsOf(steps, tree))) add(id, shownNumberOf(place), place.piece.name);
  for (const step of windowOrder(steps)) add(step.id, step.number || null, step.title ?? step.defaultTitle);
  for (const entry of entries) for (const named of [...entry.attach, ...entry.makes, ...entry.tools]) add(named.id, null, named.name);
  for (const group of groups) {
    const branch = group.implicit ? null : branchOf(group);
    if (branch) links.set(groupKey(group), { id: groupKey(group), number: null, name: branch, item: null, session: group.number });
  }
  return (id) => links.get(id) ?? null;
}

const present = <T,>(value: T | null): value is T => value !== null;

export function stepViewerItemsOf(
  tree: readonly NodeTree[],
  /** The build's title and its sessions, which live in `builds.making`. */
  build: { title: string | null; making: Making | null | undefined },
  comments: readonly BuildComment[],
): StepViewerItem[] {
  const entries = readerSteps(tree, build.making);
  const { groups } = readerMap(tree, build.making);
  const linkOf = linksOf(tree, entries, groups);
  const linksTo = (ids: readonly string[]) => [...new Set(ids)].map(linkOf).filter(present);
  const nestedIn = new Map(stepGroupsOf(entries.map((entry) => entry.step), tree).map((group) => [group.id, group.pieces.filter((piece) => piece.role === "sent").map((piece) => piece.id)]));

  const makerOf = madeFilesOf(tree);
  const madeOf = (id: string) => [...makerOf].filter(([, maker]) => maker === id).map(([output]) => output);
  const uses = (step: Step, ids: ReadonlySet<string>) => step.uses.some((use) => ids.has(use.node_id));

  const shown = comments.filter((comment) => !comment.isHidden && !comment.deletedAt);
  const counts = shown.reduce((sum, comment) => countComment(sum, comment), emptyCounts());

  const steps = entries.map((entry, index): StepViewerStep => {
    const { step } = entry;
    const group = groupOfStep(groups, step);
    const dated = group && groupKind(group) !== "legacy" ? group : null;
    const harness = group?.tool ?? step.tool ?? null;
    const made = madeOf(step.id);
    const passedOn = new Set([step.id, ...made]);
    const maker = makerOf.get(step.id);
    return {
      kind: "step",
      id: step.id,
      number: step.number,
      entry,
      kindWord: windowKindOf(step),
      model: entry.model ?? step.model ?? null,
      title: entry.title,
      place: { session: dated?.number ?? null, sessionKey: dated ? groupKey(dated) : null, harness: harness ? (toolName(harness) ?? harness) : null, day: shortDate(dated?.startedAt), at: index + 1, of: entries.length },
      sentWith: linksTo([...(nestedIn.get(step.id) ?? []), ...step.uses.map((use) => use.node_id)]),
      made: linksTo(made),
      madeBy: maker ? linkOf(maker) : null,
      usedIn: linksTo(entries.slice(index + 1).filter((later) => uses(later.step, passedOn)).map((later) => later.step.id)),
      counts: counts.node[step.id] ?? { comments: 0, suggestions: 0 },
    };
  });

  const results = readerResults(tree);
  const main = mainResultOf(tree.filter((node) => results.some((result) => result.id === node.id)));
  const result = results.find((one) => one.id === main) ?? results[0] ?? null;
  return [...steps, { kind: "result", id: result?.id ?? null, text: result?.title ?? null, buildTitle: build.title, steps: steps.length, comments: shown.length }];
}
