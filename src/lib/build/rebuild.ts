// Rebuild: a fork that changed something, and the computed diff that says what.
//
// WHAT A REBUILD IS
// -----------------
// A fork is a starting point. A REBUILD is that fork published — and what makes
// it worth publishing, rather than a duplicate of someone else's page, is the
// difference between the two. So the diff is not decoration on a rebuild. The
// diff IS the rebuild's content: it is what the feed shows, what the card
// shows, and what the publish sheet asks the creator to confirm before the
// record goes live. rebuild_note is gloss on top of it and is optional for
// exactly that reason (see publishRebuild).
//
// That is why the gate below exists at all. Nothing stops someone forking a
// build and publishing it untouched; the platform simply declines to call that
// a rebuild, because a rebuild with an empty change set credits a source while
// adding nothing to it.
//
// WHAT SURVIVES A FORK, AND WHAT THAT COSTS THE DIFF
// --------------------------------------------------
// Read fork.ts before changing anything here. What it copies onto each new
// build_nodes row is: position, parent_id (remapped), type, title, note,
// payload (with node references remapped), source_ref and is_gap. What it does
// NOT copy is any pointer back to the node it came from. The three lineage
// columns — parent_build_id, root_build_id, forked_from_event_id — live on
// `builds`, not on `build_nodes`, so at the node level a fork and its source
// share no identifier at all. Every node id is minted fresh.
//
// source_ref is the one carried identity there is, and it is only half an
// identity: it is IMPORT provenance ({ source, session_id, index, local_id },
// written by intake.ts, repo.ts and buildfile.ts), copied through the fork
// verbatim. On a build that arrived from a transcript, a repo read or a Build
// File it is stable, per-node and unique, which makes it the strongest key
// available. On a build authored in compose it is null on every row. So it
// leads the matching, and it can never be the whole of it.
//
// Hence the two-tier strategy in matchNodes, stated once here and enforced
// there:
//
//   1. CARRIED IDENTITY — equal source_ref, when that source_ref is unique on
//      both sides. Survives a rename, a move and a reorder.
//   2. STRUCTURE — descend from each matched parent (the roots being the first
//      matched "parent"), and within one parent pair the remaining children of
//      the same type: first where the title is unique on both sides, then the
//      leftovers in tree order. This is "same type, same path", widened so that
//      inserting or removing one sibling does not shift every sibling below it
//      into a false pairing.
//
// The known limit, written down rather than discovered later: a node whose type
// was changed AND which carries no source_ref reads as one removal plus one
// addition. That is the honest answer for a diff with nothing to match on, and
// it is the right shape of wrong — it over-reports change rather than hiding
// it.
//
// WHY THE DIFF IS PURE
// --------------------
// changeSet takes two BuildRecords and queries nothing, for the same reason
// resolveCover does: the publish sheet, the card and the feed all hold the
// records already, and a diff that fetched would be a diff no card body could
// call and no test could pin down. Only startRebuild and publishRebuild touch
// the database.

import { supabase } from "@/integrations/supabase/client";
import { BUILD_COLUMNS, deleteBuild, getBuildHeader, updateBuild } from "./builds";
import { isSeenWhileMaking } from "./evidenceKinds";
import { forkBuild, type ForkBuildInput } from "./fork";
import { deploymentMethodOf } from "./deployment";
import { methodOf, readyChecks } from "./forkRules";
import { holdsLostLink, sameThroughPairs, type RefPairs } from "./rebuildRefs";
import { writeAnswersComment } from "./rebuildReply";
import { rebuildPairsOf, writeRebuildStored, type RebuildPairs, type RebuildStored } from "./rebuildStored";
import {
  gallerySelect,
  toGalleryBuild,
  withCardEmbeds,
  type GalleryBuild,
  type GalleryRow,
} from "./gallery";
import { canonicalJson } from "./layers";
import { APPROVAL_LABEL } from "./agentFields";
import { sessionOrderOf, sessionsMetaOf, type Making } from "./making";
import { groupPlaces, shownNumberOf, stepGroups } from "./stepGroups";
import { offStepLabels } from "./placement";
import { extrasOf } from "./sessionFacts";
import { SESSION_EFFORT_LABEL } from "./tileExtras";
import { modelLabel } from "@/lib/models/registry";
import {
  publishBuild,
  publishReadiness,
  type PublishReadiness,
  type PublishTarget,
} from "./publish";
import {
  buildLayerError,
  type Build,
  type BuildEvent,
  type BuildNode,
  type BuildRecord,
  type FieldDef,
  type NodeTree,
  type NodeType,
} from "./types";

// =============================================================================
// The shapes
// =============================================================================

/** What a change line is, so a renderer can colour it without parsing it. */
export type ChangeKind = "changed" | "added" | "removed" | "header";

/** One field that differs, with both sides as a reader would see them. */
export interface FieldChange {
  /** A payload field key, or one of "title", "note", "outcome", "cover". */
  key: string;
  /** The registry's label for the field, or a plain word for the rest. */
  label: string;
  /** Absent, empty and whitespace-only all arrive here as null. */
  before: string | null;
  after: string | null;
}

/** A node that exists on both sides and reads differently. */
export interface NodeChange {
  /** The draft's node. This is the one a reader is looking at. */
  node_id: string;
  /** The source node it was matched to, for a renderer that wants both. */
  source_node_id: string;
  type: string;
  /** The registry's label for the type, falling back to the type key. */
  type_label: string;
  /** The draft's title. */
  title: string | null;
  /** Only the fields that differ, in registry order. Never empty. */
  fields: FieldChange[];
}

/** A node on one side only. */
export interface NodeRef {
  node_id: string;
  type: string;
  type_label: string;
  title: string | null;
}

export interface ChangeSet {
  /** In the draft, with no counterpart in the source. Tree order. */
  added: NodeRef[];
  /** In the source, with no counterpart in the draft. Tree order. */
  removed: NodeRef[];
  /** Matched, and differing in payload, title or note. Draft tree order. */
  changed: NodeChange[];
  outcome_changed: boolean;
  title_changed: boolean;
  /**
   * The build's cover pointer moved. See coverChanged for what that means on a
   * fork, which starts with no media rows of its own.
   */
  cover_changed: boolean;
  /** Visible events in the draft that the fork did not bring with it. */
  events_added: number;
  /**
   * The three header booleans above, with their values, for the lines that have
   * to name them. Same order as the booleans: title, outcome, cover.
   */
  header: FieldChange[];
  /**
   * SW-01 P5: a session's own facts that moved (its model, effort or approvals),
   * one entry per fact, in the draft's session order. A change to the session is
   * one change, however many of its steps read it. Absent on a change set made
   * before SW-01; read it as empty.
   */
  sessions?: SessionChange[];
  /**
   * SW-03 P4: where each node stands in its step, so the lines speak in group numbers ("Step 2.3"): the draft's numbers for what
   * is in the draft, the source's for what was taken out, and the tiles that moved from one step's group to another. Absent on a
   * change set made before SW-03; the lines then read as before.
   */
  places?: GroupPlaces;
}

/** SW-03 P4: the group numbers a change set's lines name. */
export interface GroupPlaces {
  /** Draft node id -> the number the page shows it by ("2", "2.3"). */
  draft: Record<string, string>;
  /** Source node id -> its number in the source. */
  source: Record<string, string>;
  /** A tile in a different step's group than its source was: its number there and the step it is in now. */
  moved: { node_id: string; from: string; to: string }[];
  /**
   * SW-05a Part 3: a piece with no step number, by its pieceLabel: built in a session or setup ("CLAUDE.md · Session 2 setup").
   * Draft ids on `draft`, source ids on `source`. Absent on a change set made before SW-05a; its lines then read as before.
   */
  named?: { draft: Record<string, string>; source: Record<string, string> };
}

/** SW-01 P5: one of a session's own facts, before and after. */
export interface SessionChange {
  key: string;
  /** The session's number in the draft. */
  number: number;
  field: "model" | "effort" | "approvals";
  before: string | null;
  after: string | null;
}

/** One rendered line. Stable text, stable order, stable key. */
export interface ChangeLine {
  kind: ChangeKind;
  /** Stable within a change set. A list key, not an id to resolve. */
  key: string;
  text: string;
}

/** A matched pair of nodes. */
export interface NodeMatch {
  source: BuildNode;
  draft: BuildNode;
  /**
   * False where the pair rests on place alone: same parent, same type, same
   * position in the run, with a different title and no carried identity. The
   * composer says so (CS-09) instead of guessing.
   */
  sure: boolean;
}

export interface NodeMatching {
  pairs: NodeMatch[];
  /** Draft nodes with no source counterpart, in draft tree order. */
  addedNodes: BuildNode[];
  /** Source nodes with no draft counterpart, in source tree order. */
  removedNodes: BuildNode[];
  /** source node id -> draft node id, for pointers held on the header. */
  draftBySource: Map<string, string>;
}

/** What the gate says when a fork has been published untouched. */
export const NO_CHANGES_REASON =
  "A rebuild has to change something. Adjust a part, add one, or remove one — then post.";

/** What the gate says when a rebuild has changes but no note (CS-09). */
export const NOTE_REQUIRED_REASON = "Say what you changed and why, in one line.";

/** Longest a value may run inside a change line before it is clipped. */
const LINE_VALUE_MAX = 60;

// =============================================================================
// startRebuild
// =============================================================================

export interface StartRebuildInput {
  sourceBuildId: string;
  /** The moment to fork at. Passed straight through to forkBuild. */
  atEventOrdinal?: number;
  /** CS-09b: the comment this rebuild answers, remembered on the draft. Skipped until the migration is applied. */
  answersCommentId?: string;
  /** RE-15: what its maker did with the pieces. Passed straight through to forkBuild. */
  adapt?: ForkBuildInput["adapt"];
}

/**
 * Fork a build and freeze the credit onto the new draft, in one call.
 *
 * The snapshot columns are the whole reason this exists rather than the compose
 * route calling forkBuild directly. parent_build_id is ON DELETE SET NULL and a
 * source can be renamed at any time, so a credit line resolved live is a credit
 * line the credited party can revoke. source_title_at_fork and
 * source_handle_at_fork are written once, here, and never maintained again —
 * they record what this build was forked FROM, which does not change afterwards
 * however the parent's row does.
 *
 * The title is deliberately NOT touched: forkBuild copies the source's, and the
 * rebuilder renames it in compose. A prefix invented here ("Rebuild of ...")
 * would be a title nobody chose, arriving already in the slug.
 *
 * On any failure after the fork the draft is deleted rather than left holding
 * half a credit — the same cleanup fork.ts does between its own passes, for the
 * same reason. Retrying costs a fork; a published rebuild crediting nobody
 * costs the source their attribution.
 */
export async function startRebuild({
  sourceBuildId,
  atEventOrdinal,
  answersCommentId,
  adapt,
}: StartRebuildInput): Promise<Build> {
  const draft = await forkBuild({ sourceBuildId, atEventOrdinal, adapt });

  try {
    // Read the source rather than trusting the copy: draft.title is the
    // source's title today, but that is forkBuild's business and this column
    // has to stay right if forkBuild ever changes how it names a fork.
    const source = await getBuildHeader(sourceBuildId);
    if (!source) {
      throw buildLayerError("startRebuild", new Error(`no build ${sourceBuildId}`));
    }

    const credited = await updateBuild(draft.id, {
      source_title_at_fork: source.title,
      source_handle_at_fork: await creatorHandle(source.creator_id),
    });
    // The reply is a nicety: a draft that could not remember its comment is still a good draft.
    if (answersCommentId) await writeAnswersComment(draft.id, answersCommentId).catch(() => false);
    return credited;
  } catch (error) {
    await deleteBuild(draft.id).catch(() => undefined);
    throw error;
  }
}

export interface GetRebuildDraftInput {
  /** The build being rebuilt: the draft's parent_build_id. */
  sourceBuildId: string;
  /** The reader, who owns the draft. */
  creatorId: string;
}

/**
 * The reader's own draft rebuild of a build, the one they last worked on, or
 * null (UI-P31).
 *
 * /rebuild/:slug names the SOURCE. Before startRebuild forks another draft of
 * it, the rebuild page asks whether the reader is already in the middle of one:
 * someone who pressed Rebuild yesterday and comes back today should land on the
 * draft they started, not on a second copy beside it carrying the same credit.
 *
 * ONE REQUEST, NAMED COLUMNS, ONE ROW: drafts with this parent and this
 * creator, most recently updated first. The builds read policy already shows a
 * creator their own drafts and nobody else's; the creator filter says so out
 * loud rather than relying on it, and keeps another reader's draft from ever
 * being the answer.
 */
export async function getRebuildDraft({
  sourceBuildId,
  creatorId,
}: GetRebuildDraftInput): Promise<Build | null> {
  const { data, error } = await supabase
    .from("builds")
    .select(BUILD_COLUMNS)
    .eq("parent_build_id", sourceBuildId)
    .eq("creator_id", creatorId)
    .eq("status", "draft")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw buildLayerError("getRebuildDraft", error);
  return (data as unknown as Build | null) ?? null;
}

/**
 * profiles.username for a creator, or null.
 *
 * The handle, not the display name: it is the stable address and the thing a
 * credit line can link to. A profile with no username yet, or none at all,
 * snapshots as null and the renderer falls back to the live parent — which is
 * the NS-P16-era behaviour, so nothing regresses.
 */
async function creatorHandle(creatorId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", creatorId)
    .maybeSingle();

  if (error) throw buildLayerError("startRebuild (handle)", error);
  return (data?.username as string | null | undefined) ?? null;
}

// =============================================================================
// Matching
// =============================================================================

interface FlatNode {
  node: BuildNode;
  parentId: string | null;
}

/** The key a parentId takes in the child index. Roots share one bucket. */
const ROOT = " root";

/**
 * Match the two trees, tier one then tier two. See the file header for why
 * these two tiers and no others.
 *
 * TRAY NODES CANNOT REACH HERE. Both arguments are the PLACED tree; a
 * BuildRecord keeps its tray in a separate field and changeSet never passes it.
 * Unplaced material is the creator's workings, it renders nowhere public, and
 * forkBuild does not copy it — so a tray edit is not a change to the record and
 * must not unlock the publish gate.
 */
export function matchNodes(
  sourceTree: NodeTree[],
  draftTree: NodeTree[],
  /** CS-09b: the builder's decisions, taken as fixed before anything is guessed (draft id -> source id, or null for new). */
  fixed: RebuildPairs = {}
): NodeMatching {
  const sourceFlat = flattenTree(sourceTree);
  const draftFlat = flattenTree(draftTree);
  const sourceKids = childIndex(sourceFlat);
  const draftKids = childIndex(draftFlat);

  const draftBySource = new Map<string, string>();
  const sourceByDraft = new Map<string, string>();
  /** Draft steps the builder kept as new: never paired, so they read as added. */
  const keptNew = new Set<string>();
  const pairs: NodeMatch[] = [];

  // The roots are a pair by definition: two trees always have a top.
  const queue: [string | null, string | null][] = [[null, null]];

  const free = (source: BuildNode, draft: BuildNode) =>
    !draftBySource.has(source.id) && !sourceByDraft.has(draft.id) && !keptNew.has(draft.id);

  const pair = (source: BuildNode, draft: BuildNode, sure = true) => {
    draftBySource.set(source.id, draft.id);
    sourceByDraft.set(draft.id, source.id);
    pairs.push({ source, draft, sure });
    queue.push([source.id, draft.id]);
  };

  // Tier zero: what the builder decided. A pair they made is never guessed over, and a step they kept as new is never paired.
  const sourceById = new Map(nodesOf(sourceFlat).map((node) => [node.id, node]));
  const draftById = new Map(nodesOf(draftFlat).map((node) => [node.id, node]));
  for (const [draftId, sourceId] of Object.entries(fixed)) {
    const draftNode = draftById.get(draftId);
    if (!draftNode) continue;
    if (sourceId === null) keptNew.add(draftId);
    else {
      const sourceNode = sourceById.get(sourceId);
      if (sourceNode && free(sourceNode, draftNode)) pair(sourceNode, draftNode, true);
    }
  }

  // Tier one: carried identity. Only where the key is unique on BOTH sides —
  // two nodes materialised from the same transcript turn identify a turn, not a
  // node, and pairing on that would be a coin toss.
  const sourceByRef = uniqueBy(nodesOf(sourceFlat), identityKey);
  const draftByRef = uniqueBy(nodesOf(draftFlat), identityKey);
  for (const [key, source] of sourceByRef) {
    const draft = draftByRef.get(key);
    if (draft && free(source, draft)) pair(source, draft);
  }

  // Tier two: structure, descending from what is already matched.
  while (queue.length > 0) {
    const [sourceParent, draftParent] = queue.shift() as [string | null, string | null];
    const sourceLeft = unmatched(sourceKids.get(bucket(sourceParent)), draftBySource);
    const draftLeft = unmatched(draftKids.get(bucket(draftParent)), sourceByDraft).filter((node) => !keptNew.has(node.id));
    if (sourceLeft.length === 0 || draftLeft.length === 0) continue;

    // Insertion order, so the walk is the same on every run.
    const types = new Set([
      ...sourceLeft.map((node) => node.type),
      ...draftLeft.map((node) => node.type),
    ]);

    for (const type of types) {
      const ofType = (nodes: BuildNode[]) => nodes.filter((node) => node.type === type);

      // (a) By title, where the title picks out exactly one node on each side.
      // A rename falls through to (b) rather than pairing with a stranger.
      const sourceTitles = uniqueBy(ofType(sourceLeft), titleKey);
      const draftTitles = uniqueBy(ofType(draftLeft), titleKey);
      for (const [key, source] of sourceTitles) {
        const draft = draftTitles.get(key);
        if (draft && free(source, draft)) pair(source, draft);
      }

      // (b) What is left, in tree order. This is where a renamed node pairs:
      // same parent, same type, same place in the run.
      const sourceRun = unmatched(ofType(sourceLeft), draftBySource);
      const draftRun = unmatched(ofType(draftLeft), sourceByDraft).filter((node) => !keptNew.has(node.id));
      const runs = Math.min(sourceRun.length, draftRun.length);
      for (let i = 0; i < runs; i += 1) {
        // A pair by place alone is sure while one cue still agrees: the title
        // (an edited step) or the whole payload (a renamed step, asked below,
        // once every pair is known). With both gone there is nothing but
        // position, and the composer asks.
        const [before, after] = [sourceRun[i], draftRun[i]];
        pair(
          before,
          after,
          sameText(trimToNull(before.title), trimToNull(after.title))
        );
      }
    }
  }

  const refs = refPairsOf(sourceTree, draftTree, draftBySource);
  for (const one of pairs) if (!one.sure) one.sure = sameValue(payloadOf(one.source), payloadOf(one.draft), refs);

  return {
    pairs,
    addedNodes: draftFlat
      .filter(({ node }) => !sourceByDraft.has(node.id))
      .map(({ node }) => node),
    removedNodes: sourceFlat
      .filter(({ node }) => !draftBySource.has(node.id))
      .map(({ node }) => node),
    draftBySource,
  };
}

/** What a source payload's references are read through (rebuildRefs.ts). */
const refPairsOf = (source: NodeTree[], draft: NodeTree[], draftBySource: ReadonlyMap<string, string>): RefPairs => ({
  sourceIds: new Set(flattenTree(source).map(({ node }) => node.id)),
  draftIds: new Set(flattenTree(draft).map(({ node }) => node.id)),
  draftBySource,
});

/** Depth-first, parents before children — the order the tree reads in. */
function flattenTree(
  tree: NodeTree[],
  parentId: string | null = null,
  out: FlatNode[] = []
): FlatNode[] {
  for (const node of tree) {
    out.push({ node, parentId });
    flattenTree(node.children, node.id, out);
  }
  return out;
}

/** Siblings by parent, each list in tree order. */
function childIndex(flat: FlatNode[]): Map<string, BuildNode[]> {
  const index = new Map<string, BuildNode[]>();
  for (const { node, parentId } of flat) {
    const key = bucket(parentId);
    const kids = index.get(key);
    if (kids) kids.push(node);
    else index.set(key, [node]);
  }
  return index;
}

function bucket(parentId: string | null): string {
  return parentId ?? ROOT;
}

function nodesOf(flat: FlatNode[]): BuildNode[] {
  return flat.map(({ node }) => node);
}

function unmatched(
  nodes: BuildNode[] | undefined,
  taken: Map<string, string>
): BuildNode[] {
  return (nodes ?? []).filter((node) => !taken.has(node.id));
}

/**
 * The carried identity of a node, or null when it has none.
 *
 * An empty object is not an identity, and the type is part of the key: two
 * nodes materialised from one turn of a transcript are the same PROVENANCE, and
 * only the type tells them apart.
 */
function identityKey(node: BuildNode): string | null {
  if (!node.source_ref || typeof node.source_ref !== "object") return null;
  const key = canonicalJson(node.source_ref);
  return key === "{}" || key === "[]" || key === "null" ? null : `${node.type} ${key}`;
}

/** Type is already fixed by the caller, so the title alone keys the bucket. */
function titleKey(node: BuildNode): string | null {
  const title = trimToNull(node.title);
  return title === null ? null : title.toLowerCase();
}

/** Keys that name exactly one node. A key on two nodes names neither. */
function uniqueBy(
  nodes: BuildNode[],
  keyOf: (node: BuildNode) => string | null
): Map<string, BuildNode> {
  const seen = new Map<string, BuildNode | null>();
  for (const node of nodes) {
    const key = keyOf(node);
    if (key === null) continue;
    seen.set(key, seen.has(key) ? null : node);
  }

  const unique = new Map<string, BuildNode>();
  for (const [key, node] of seen) if (node) unique.set(key, node);
  return unique;
}

// =============================================================================
// changeSet
// =============================================================================

/**
 * What the draft changed about the source. Pure; queries nothing.
 *
 * Both sides are read as the record, not as the workspace: the placed tree
 * only, and visible events only. Hidden events are the creator's own workings —
 * getEvents already drops them for anyone but the owner, and a diff that
 * counted them would report a change no reader can see.
 */
export function changeSet(source: BuildRecord, draft: BuildRecord): ChangeSet {
  const matching = matchNodes(source.tree, draft.tree, rebuildPairsOf((draft.build as { making?: unknown }).making));
  const types = typeIndex(source.nodeTypes, draft.nodeTypes);
  const order = new Map(
    flattenTree(draft.tree).map(({ node }, index) => [node.id, index])
  );
  const refs = refPairsOf(source.tree, draft.tree, matching.draftBySource);

  const changed: NodeChange[] = [];
  for (const { source: before, draft: after } of matching.pairs) {
    const fields = fieldChanges(before, after, types.get(after.type), refs);
    if (fields.length === 0) continue;
    changed.push({
      node_id: after.id,
      source_node_id: before.id,
      type: after.type,
      type_label: typeLabel(after.type, types),
      title: trimToNull(after.title),
      fields,
    });
  }

  // Match order is deterministic but it is not reading order. The draft's tree
  // is what a reader has in front of them.
  changed.sort((a, b) => (order.get(a.node_id) ?? 0) - (order.get(b.node_id) ?? 0));

  return {
    added: withoutReadyChecks(matching.addedNodes, source.tree, refs).map((node) => nodeRef(node, types)),
    removed: matching.removedNodes.map((node) => nodeRef(node, types)),
    changed,
    outcome_changed: !sameText(source.build.outcome, draft.build.outcome),
    title_changed: !sameText(source.build.title, draft.build.title),
    cover_changed: coverChanged(source, draft, matching.draftBySource),
    events_added: eventsAdded(source, draft),
    header: headerChanges(source, draft, matching.draftBySource),
    sessions: sessionChanges((source.build as { making?: unknown }).making, (draft.build as { making?: unknown }).making),
    places: {
      ...groupPlacesOf(source.tree, draft.tree, matching.draftBySource),
      named: { draft: offStepLabels(draft.tree, makingOf(draft.build)), source: offStepLabels(source.tree, makingOf(source.build)) },
    },
  };
}

/**
 * The steps the rebuilder added: not the check forkBuild adds for each decision that carries the original's answer (`readyChecks`),
 * while it is as the fork made it. Once it is run or edited it is theirs.
 */
function withoutReadyChecks(added: readonly BuildNode[], sourceTree: NodeTree[], refs: RefPairs): BuildNode[] {
  const made = readyChecks(sourceTree.map((node) => ({ ...node, position: node.position ?? 0 })), () => "");
  return added.filter((node) => {
    const at = trimToNull(node.title) || trimToNull(node.note) ? -1 : made.findIndex((check) => check.type === node.type && sameThroughPairs(check.payload, payloadOf(node), refs));
    if (at < 0) return true;
    made.splice(at, 1);
    return false;
  });
}

/**
 * SW-03 P4: each node's number in its step on both sides, and the tiles a rebuild moved from one step's group to another: a pair
 * whose groups' heads are not themselves a pair. A tile that stays in its step but changes place there is not a move between steps.
 */
/** The build's `making`, read as `placement` reads it; anything else is none. */
const makingOf = (build: unknown): Making | null => {
  const making = (build as { making?: unknown } | null)?.making;
  return making && typeof making === "object" && !Array.isArray(making) ? (making as Making) : null;
};

export function groupPlacesOf(sourceTree: NodeTree[], draftTree: NodeTree[], draftBySource: ReadonlyMap<string, string>): GroupPlaces {
  const numbersOf = (tree: NodeTree[]) => {
    const places = groupPlaces(stepGroups(tree));
    const numbers: Record<string, string> = {};
    const heads: Record<string, string> = {};
    for (const [id, place] of places) {
      numbers[id] = shownNumberOf(place);
      heads[id] = place.group.id;
    }
    return { numbers, heads };
  };
  const before = numbersOf(sourceTree);
  const after = numbersOf(draftTree);
  const moved: GroupPlaces["moved"] = [];
  for (const [sourceId, draftId] of draftBySource) {
    const was = before.heads[sourceId];
    const now = after.heads[draftId];
    if (!was || !now || sourceId === was || draftId === now) continue;
    if (draftBySource.get(was) !== now) moved.push({ node_id: draftId, from: before.numbers[sourceId], to: after.numbers[now] });
  }
  return { draft: after.numbers, source: before.numbers, moved };
}

/**
 * SW-01 P5: the session facts that moved between the source and the draft, by
 * session key: a rebuild keeps its sessions' keys. The model is the session's
 * own (`sessions_meta[key].model`, else the import's); a session only one side
 * has is not compared.
 */
export function sessionChanges(sourceMaking: unknown, draftMaking: unknown): SessionChange[] {
  const before = sessionsMetaOf(sourceMaking);
  const after = sessionsMetaOf(draftMaking);
  const importModel = (making: unknown, key: string): string | null => {
    const sessions = making && typeof making === "object" ? (making as { sessions?: unknown }).sessions : null;
    const found = Array.isArray(sessions) ? sessions.find((session) => session && typeof session === "object" && (session as { id?: unknown }).id === key) : null;
    const model = found ? (found as { model?: unknown }).model : null;
    return typeof model === "string" && model ? model : null;
  };
  const order = sessionOrderOf(draftMaking);
  const keys = [...order.filter((key) => key in after), ...Object.keys(after).filter((key) => !order.includes(key))];
  const out: SessionChange[] = [];
  keys.forEach((key, at) => {
    if (!(key in before)) return;
    const was = extrasOf(before[key]);
    const now = extrasOf(after[key]);
    const modelOf = (meta: Record<string, unknown>, making: unknown) => {
      const raw = typeof meta.model === "string" && meta.model ? meta.model : importModel(making, key);
      return raw ? modelLabel(raw) : null;
    };
    const facts: [SessionChange["field"], string | null, string | null][] = [
      ["model", modelOf(before[key] as unknown as Record<string, unknown>, sourceMaking), modelOf(after[key] as unknown as Record<string, unknown>, draftMaking)],
      ["effort", was.effort && was.effort !== "default" ? SESSION_EFFORT_LABEL[was.effort] : null, now.effort && now.effort !== "default" ? SESSION_EFFORT_LABEL[now.effort] : null],
      ["approvals", was.approval_mode ? APPROVAL_LABEL[was.approval_mode] : null, now.approval_mode ? APPROVAL_LABEL[now.approval_mode] : null],
    ];
    for (const [field, from, to] of facts) if ((from ?? "") !== (to ?? "")) out.push({ key, number: at + 1, field, before: from, after: to });
  });
  return out;
}

// =============================================================================
// Marks (CS-09)
// =============================================================================

/** What one step is, against the build it was forked from. */
export type StepMark =
  | { kind: "unchanged" }
  | { kind: "changed" }
  | { kind: "added" }
  /** SW-03a P3: `fromStep` is the group number it had in the source ("3.2") when it moved from one step's group to another. */
  | { kind: "moved"; from: number; fromStep?: string }
  /** Paired by place alone. `sourceTitle` is the source step it was paired with; `fromStep` its group number there, when it moved. */
  | { kind: "unsure"; sourceNodeId: string; sourceTitle: string | null; fromStep?: string };

export interface RebuildMarks {
  /** Draft node id -> its mark. Every draft node has one. */
  marks: Map<string, StepMark>;
  /** Source steps with no draft counterpart: no tile, so they are listed. */
  removed: NodeRef[];
}

/**
 * The mark on every step of a rebuild's draft (CS-09). One model for every
 * place that draws a rebuild, built from the same matching changeSet uses, so
 * a mark and a Δ line can never disagree.
 *
 * Changed wins over Moved: a step that was edited and moved reads as edited,
 * and the Δ line says the rest. Moved is a change of order among the steps that
 * exist on both sides, so adding or removing a neighbour never moves anyone.
 * "Moved from Step 5" counts from the source's own order, steps numbered from 1.
 */
export function rebuildMarks(source: BuildRecord, draft: BuildRecord): RebuildMarks {
  const matching = matchNodes(source.tree, draft.tree, rebuildPairsOf((draft.build as { making?: unknown }).making));
  const changes = changeSet(source, draft);
  const changed = new Set(changes.changed.map((node) => node.node_id));

  const sourceOrder = new Map(flattenTree(source.tree).map(({ node }, index) => [node.id, index]));
  const draftOrder = new Map(flattenTree(draft.tree).map(({ node }, index) => [node.id, index]));
  const bySource = [...matching.pairs].sort((a, b) => (sourceOrder.get(a.source.id) ?? 0) - (sourceOrder.get(b.source.id) ?? 0));
  const byDraft = [...matching.pairs].sort((a, b) => (draftOrder.get(a.draft.id) ?? 0) - (draftOrder.get(b.draft.id) ?? 0));
  const sourceRank = new Map(bySource.map((pair, rank) => [pair.draft.id, rank]));
  // The steps that kept their order are the longest run that still reads in
  // source order; only the others moved, so one step dragged across five does
  // not mark the five it passed.
  const stayed = new Set(
    longestRun(byDraft.map((pair) => sourceRank.get(pair.draft.id) ?? 0)).map((index) => byDraft[index].draft.id)
  );

  // SW-03a P3: a tile that went from one step's group to another is Moved, with the number it had in the source ("From Step 3.2").
  const fromStep = new Map((changes.places?.moved ?? []).map((move) => [move.node_id, move.from]));

  const marks = new Map<string, StepMark>();
  const added = new Set(changes.added.map((node) => node.node_id));
  for (const node of matching.addedNodes) marks.set(node.id, { kind: added.has(node.id) ? "added" : "unchanged" });
  byDraft.forEach((pair) => {
    const id = pair.draft.id;
    const from = fromStep.get(id);
    if (!pair.sure) {
      marks.set(id, { kind: "unsure", sourceNodeId: pair.source.id, sourceTitle: trimToNull(pair.source.title), ...(from ? { fromStep: from } : null) });
    } else if (changed.has(id)) {
      marks.set(id, { kind: "changed" });
    } else if (from) {
      marks.set(id, { kind: "moved", from: (sourceOrder.get(pair.source.id) ?? 0) + 1, fromStep: from });
    } else if (!stayed.has(id)) {
      marks.set(id, { kind: "moved", from: (sourceOrder.get(pair.source.id) ?? 0) + 1 });
    } else {
      marks.set(id, { kind: "unchanged" });
    }
  });

  return { marks, removed: changes.removed };
}

/** Indexes of one longest strictly increasing run of `values`, in order. */
function longestRun(values: number[]): number[] {
  const length: number[] = [];
  const back: number[] = [];
  let best = -1;
  values.forEach((value, i) => {
    length[i] = 1;
    back[i] = -1;
    for (let j = 0; j < i; j += 1) {
      if (values[j] < value && length[j] + 1 > length[i]) {
        length[i] = length[j] + 1;
        back[i] = j;
      }
    }
    if (best < 0 || length[i] > length[best]) best = i;
  });
  const out: number[] = [];
  for (let at = best; at >= 0; at = back[at]) out.unshift(at);
  return out;
}

/** added + removed + changed. The count the gate and the card both want. */
export function changeCount(changes: ChangeSet): number {
  return changes.added.length + changes.removed.length + changes.changed.length + (changes.sessions?.length ?? 0);
}

/**
 * The fields of one matched node that differ, in registry order.
 *
 * Title and note come first because they are what a reader sees before they
 * open anything. Payload keys follow the type's own field order, and any key
 * the schema does not declare — a payload written before a field was renamed,
 * or by an importer — is sorted after them, so the output can never depend on
 * the order the keys happen to sit in the object.
 */
function fieldChanges(
  source: BuildNode,
  draft: BuildNode,
  nodeType: NodeType | undefined,
  refs: RefPairs
): FieldChange[] {
  const changes: FieldChange[] = [];

  if (!sameText(source.title, draft.title)) {
    changes.push(fieldChange("title", "Title", source.title, draft.title));
  }
  if (!sameText(source.note, draft.note)) {
    changes.push(fieldChange("note", "Note", source.note, draft.note));
  }

  // CA-13 P15: the copy starts without the original's evidence, so the evidence is not a change the rebuilder made.
  const before = methodOf(payloadOf(source));
  const after = methodOf(payloadOf(draft));
  // SV-27 P3: nor is a front end's address or screenshot, which the fork leaves behind. One the rebuilder gives is.
  const copied = deploymentMethodOf(source.type, before);
  // TR-08: a Check counts the commands it lost, and stops proposing an empty list, when their steps are removed.
  const lostTried = holdsLostLink(before.tried_with, refs);
  const declared = (nodeType?.schema?.fields ?? []) as FieldDef[];
  const labels = new Map(declared.map((field) => [field.key, field.label]));
  const keys = [
    ...declared.map((field) => field.key).filter((key) => key in before || key in after),
    ...[...new Set([...Object.keys(before), ...Object.keys(after)])]
      .filter((key) => !labels.has(key))
      .sort(),
  ];

  for (const key of keys) {
    if (sameValue(before[key], after[key], refs)) continue;
    if (key in before && !(key in copied) && blankToNull(after[key]) === null) continue;
    // RE-15: what they saw at a Check they made isn't something they changed.
    if ((key === "evidence" || key === "from_original") && isSeenWhileMaking(payloadOf(draft).evidence)) continue;
    if (lostTried && (key === "tried_with_removed" || key === "tried_with_proposed")) continue;
    changes.push(fieldChange(key, labels.get(key) ?? key, before[key], after[key]));
  }

  return changes;
}

function fieldChange(
  key: string,
  label: string,
  before: unknown,
  after: unknown
): FieldChange {
  return { key, label, before: display(before), after: display(after) };
}

function payloadOf(node: BuildNode): Record<string, unknown> {
  const payload = node.payload;
  return payload && typeof payload === "object" && !Array.isArray(payload)
    ? (payload as Record<string, unknown>)
    : {};
}

/**
 * Two payload values that read the same to a reader.
 *
 * Absent, null and empty string are one state — a field cleared to "" and a
 * field never filled in say the same thing on a page, and reporting the
 * difference would put "changed" on a build nobody changed. Everything else
 * compares canonically, so re-saving a payload whose keys came back in another
 * order is not a change either, and a reference compares by the step it names
 * (rebuildRefs.ts), since a copy's steps have ids of their own.
 */
function sameValue(before: unknown, after: unknown, refs: RefPairs): boolean {
  return sameThroughPairs(blankToNull(before), blankToNull(after), refs);
}

function blankToNull(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  return value;
}

function sameText(before: string | null, after: string | null): boolean {
  return trimToNull(before) === trimToNull(after);
}

/** A value as a reader would see it. Structures fall back to canonical JSON. */
function display(value: unknown): string | null {
  const settled = blankToNull(value);
  if (settled === null) return null;
  if (typeof settled === "string") return settled;
  if (typeof settled === "number" || typeof settled === "boolean") return String(settled);
  return canonicalJson(settled);
}

function trimToNull(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? null : trimmed;
}

function typeIndex(...sets: NodeType[][]): Map<string, NodeType> {
  const index = new Map<string, NodeType>();
  for (const set of sets) for (const type of set) index.set(type.key, type);
  return index;
}

function typeLabel(key: string, types: Map<string, NodeType>): string {
  return types.get(key)?.label ?? key;
}

function nodeRef(node: BuildNode, types: Map<string, NodeType>): NodeRef {
  return {
    node_id: node.id,
    type: node.type,
    type_label: typeLabel(node.type, types),
    title: trimToNull(node.title),
  };
}

/**
 * Whether the build's cover pointer moved, in a way the creator caused.
 *
 * Two pointers decide a cover: cover_media_id, which the creator sets outright,
 * and hero_node_id, which forkBuild remaps onto the copied node. The hero is
 * compared THROUGH the matching, since the two builds share no node ids.
 *
 * A draft with no cover_media_id where the source had one is NOT a change:
 * forkBuild copies no build_media rows at all, deliberately, so an empty cover
 * is where every fork starts rather than something its creator did.
 */
function coverChanged(
  source: BuildRecord,
  draft: BuildRecord,
  draftBySource: Map<string, string>
): boolean {
  const heroFromSource = source.build.hero_node_id
    ? (draftBySource.get(source.build.hero_node_id) ?? null)
    : null;
  if ((draft.build.hero_node_id ?? null) !== heroFromSource) return true;

  const cover = draft.build.cover_media_id;
  return cover !== null && cover !== source.build.cover_media_id;
}

/**
 * Visible events in the draft that the fork did not bring with it.
 *
 * forkBuild copies an event's ordinal, occurred_at and kind unchanged, so those
 * three together identify a copied event across the two builds. Counting by
 * that rather than by length means a draft that both deleted an event and added
 * two reports two, not one.
 *
 * The source side is narrowed to the slice the fork actually took, resolved
 * from forked_from_event_id against the source's own sequence. A fork of the
 * whole build, or one whose fork point is not among the events passed in,
 * compares against everything visible — which costs nothing, since an event
 * added after a fork carries an ordinal beyond the slice either way.
 */
function eventsAdded(source: BuildRecord, draft: BuildRecord): number {
  const visibleSource = visibleEvents(source.events);
  const forkedAt = draft.build.forked_from_event_id
    ? (visibleSource.find((event) => event.id === draft.build.forked_from_event_id)
        ?.ordinal ?? null)
    : null;

  const taken =
    forkedAt === null
      ? visibleSource
      : visibleSource.filter((event) => event.ordinal <= forkedAt);

  const remaining = new Map<string, number>();
  for (const event of taken) {
    const key = eventKey(event);
    remaining.set(key, (remaining.get(key) ?? 0) + 1);
  }

  let added = 0;
  for (const event of visibleEvents(draft.events)) {
    const key = eventKey(event);
    const left = remaining.get(key) ?? 0;
    if (left > 0) remaining.set(key, left - 1);
    else added += 1;
  }

  return added;
}

function visibleEvents(events: BuildEvent[]): BuildEvent[] {
  return events.filter((event) => event.visibility !== "hidden");
}

function eventKey(event: BuildEvent): string {
  return `${event.ordinal} ${event.occurred_at} ${event.kind}`;
}

/** The header fields that differ, in the order the booleans are declared. */
function headerChanges(
  source: BuildRecord,
  draft: BuildRecord,
  draftBySource: Map<string, string>
): FieldChange[] {
  const changes: FieldChange[] = [];

  if (!sameText(source.build.title, draft.build.title)) {
    changes.push(fieldChange("title", "Title", source.build.title, draft.build.title));
  }
  if (!sameText(source.build.outcome, draft.build.outcome)) {
    changes.push(
      fieldChange("outcome", "What it does", source.build.outcome, draft.build.outcome)
    );
  }
  if (coverChanged(source, draft, draftBySource)) {
    // The values are media and node ids, which say nothing to a reader. The
    // line names the change; the page shows the picture.
    changes.push({ key: "cover", label: "Cover", before: null, after: null });
  }

  return changes;
}

// =============================================================================
// serialiseChangeSet
// =============================================================================

/**
 * The change set as lines, in one fixed order: what changed, what was added,
 * what was removed, then what moved on the header.
 *
 * ONE LINE PER CHANGE, and a changed node is one change however many of its
 * fields moved — three lines about one prompt is a feed nobody reads. The line
 * is field-aware where that is cheap and worth it: swapping the model is the
 * most common rebuild there is and the most useful thing to be able to read at
 * a glance, so it gets its values named. Everything else says what kind of part
 * changed and which one, and the page shows the rest.
 *
 * Deterministic by construction: the order comes from the change set's arrays,
 * which changeSet has already put in tree order, and nothing here reads a
 * clock, a locale or an id it was not handed.
 */
export function serialiseChangeSet(changes: ChangeSet): ChangeLine[] {
  const lines: ChangeLine[] = [];

  const places = changes.places;
  const inGroup = (number: string | undefined) => Boolean(number && number.includes("."));
  const movedIds = new Set((places?.moved ?? []).map((move) => move.node_id));
  // SW-05a Part 3: a built piece or a setup item is named by pieceLabel, never by a raw title or a path.
  const named = places?.named;
  for (const change of changes.changed) {
    // SW-03 P4: a tile moved between steps is said once, as a move.
    if (movedIds.has(change.node_id)) continue;
    const label = named?.draft[change.node_id];
    // WD-14: code is named by its file and the step it sits in or was made by: "Changed Search.tsx in Step 3".
    const where = change.type === "code" ? codeStepOf(places?.draft[change.node_id]) : null;
    lines.push({
      kind: "changed",
      key: `changed:${change.node_id}`,
      text: label ? (where ? `Changed ${label} in Step ${where}` : `Changed ${label}`) : changedText(change, places?.draft[change.node_id]),
    });
  }

  for (const move of places?.moved ?? []) {
    lines.push({ kind: "changed", key: `moved:${move.node_id}`, text: `Moved Step ${move.from} to Step ${move.to}` });
  }

  // SW-01 P5: a change to a session's model is one line, not one per step that reads it.
  for (const change of changes.sessions ?? []) {
    lines.push({ kind: "changed", key: `session:${change.key}:${change.field}`, text: sessionChangeText(change) });
  }

  for (const node of changes.added) {
    const number = places?.draft[node.node_id];
    const label = named?.draft[node.node_id];
    lines.push({
      kind: "added",
      key: `added:${node.node_id}`,
      text: label ? `Added ${label}` : inGroup(number) ? `Added a tile to Step ${parentOf(number as string)}` : `Added ${article(node.type_label)} ${partName(node)}`,
    });
  }

  for (const node of changes.removed) {
    const number = places?.source[node.node_id];
    const label = named?.source[node.node_id];
    lines.push({
      kind: "removed",
      key: `removed:${node.node_id}`,
      text: label ? `Removed ${label}` : inGroup(number) ? `Took a tile out of Step ${parentOf(number as string)}` : `Removed the ${partName(node)}`,
    });
  }

  for (const field of changes.header) {
    lines.push({ kind: "header", key: `header:${field.key}`, text: headerText(field) });
  }

  if (changes.events_added > 0) {
    const count = changes.events_added;
    lines.push({
      kind: "header",
      key: "header:events",
      text: `Added ${count} step${count === 1 ? "" : "s"} to the sequence`,
    });
  }

  return lines;
}

/** SW-07 P4: the line for a change to one new key alone, by the piece's name. */
const NEW_KEY_TEXT: Readonly<Record<string, (name: string) => string>> = {
  starts: (name) => `Changed when ${name} starts`,
  finishes: (name) => `Changed what ends each run of ${name}`,
  schedule_ends: (name) => `Changed when the schedule of ${name} ends`,
  at_once: (name) => `Changed how many of ${name} at once`,
  purpose: (name) => `Changed what ${name} is for`,
  account: (name) => `Changed whose account ${name} used`,
  // AG-08.
  links: (name) => `Changed how ${name} worked together`,
  decides: (name) => `Changed who chooses what happens next in ${name}`,
  lead: (name) => `Changed who leads ${name}`,
  at_once_limit: (name) => `Changed how many of ${name} may run at once`,
  // SW-08 P4.
  on_finish: (name) => `Changed what happens when ${name} finishes`,
  who: (name) => `Changed who did ${name}`,
  outcome: (name) => `Changed what came of ${name}`,
  tests: (name) => `Changed what ${name} tested`,
  // WD-09: a dataset's new facts. Keys another kind also uses (version, states) fall to the general line.
  source_kind: () => "Changed where the dataset came from",
  access: () => "Changed the dataset's access",
  access_note: () => "Changed the dataset's access",
  terms: () => "Changed the dataset's terms",
  gaps: () => "Changed the dataset's known gaps",
  preparation: () => "Changed how the dataset was prepared",
  sample_public: () => "Changed whether the dataset's sample rows are shown",
};

/** The step a piece of code sits in: "3" for "3.2", the step itself for a code prompt ("4"); null when nobody numbered it. */
const codeStepOf = (number: string | undefined): string | null => (number ? (number.includes(".") ? number.slice(0, number.lastIndexOf(".")) : number) : null);

/** "2" for "2.3". */
const parentOf = (number: string): string => number.slice(0, number.lastIndexOf("."));

function changedText(change: NodeChange, number?: string): string {
  const model = change.fields.find((field) => field.key === "model");

  // Named values only when there are two of them to name. A model set for the
  // first time, or cleared, reads better as an ordinary edit than as a swap.
  if (model && model.before && model.after) {
    const others = change.fields.length - 1;
    const rest = others > 0 ? ` (and ${others} other edit${others === 1 ? "" : "s"})` : "";
    return `Swapped model: ${clip(model.before)} → ${clip(model.after)}${rest}`;
  }

  // SW-07 P4: a change to only one of the progressions' new keys says which: "Changed when Ticket router starts".
  const only = change.fields.length === 1 ? change.fields[0].key : null;
  const name = change.title ? clip(change.title) : `the ${partName(change)}`;
  const said = only ? NEW_KEY_TEXT[only] : undefined;
  if (said) return said(name);

  // SW-03 P4: a tile inside a step is named by its number in the group: "Changed Step 2.3 tickets.csv".
  if (number && number.includes(".")) return `Changed Step ${number}${change.title ? ` ${clip(change.title)}` : ""}`;
  return `Changed the ${partName(change)}`;
}

/** SW-01 P5: "Changed Session 2's model to Opus 5.5"; "Took off Session 2's effort" when it was cleared. */
export function sessionChangeText(change: Pick<SessionChange, "number" | "field" | "after">): string {
  const whose = `Session ${change.number}'s ${change.field}`;
  return change.after ? `Changed ${whose} to ${clip(change.after)}` : `Took off ${whose}`;
}

/** "prompt 'Draft the reply'", or just "prompt" for an untitled node. */
function partName(node: Pick<NodeRef, "type_label" | "title">): string {
  const label = node.type_label.toLowerCase();
  return node.title ? `${label} '${clip(node.title)}'` : label;
}

function headerText(field: FieldChange): string {
  if (field.key === "title") return `Renamed it to '${clip(field.after ?? "")}'`;
  if (field.key === "outcome") {
    return field.before ? "Rewrote what it does" : "Said what it does";
  }
  return "Changed the cover image";
}

function article(label: string): string {
  return /^[aeiou]/i.test(label) ? "an" : "a";
}

/** One line of it, at most. A 4,000-character prompt is not a feed line. */
function clip(value: string): string {
  const flat = value.replace(/\s+/g, " ").trim();
  return flat.length > LINE_VALUE_MAX ? `${flat.slice(0, LINE_VALUE_MAX - 1)}…` : flat;
}

// =============================================================================
// The gate
// =============================================================================

/**
 * Whether this rebuild can be published: everything publishing already asks,
 * and one thing more.
 *
 * The extra rule is the whole point of the mechanic — a fork published
 * untouched is a duplicate of someone else's page carrying their credit, so the
 * platform declines to call it a rebuild. A CHANGE means a node added, removed
 * or edited, or the outcome line rewritten. Deliberately not on that list:
 * renaming the build, changing the cover, and adding steps to the sequence.
 * Those are things you do to a copy, and a rebuild that only did them has not
 * rebuilt anything.
 *
 * `source` is part of the signature because the rule this adds is about the
 * PAIR rather than the draft, and because every caller holds both records; the
 * test itself reads the diff, which is that pair already computed. It is not
 * otherwise read here, and nothing should be inferred from that.
 *
 * The base gate goes first when both are outstanding: a draft missing its
 * outcome line has a more immediate problem than a draft that has not diverged,
 * and the rebuild reason surfaces as soon as the publish one is cleared. The
 * rebuild requirement is NOT added to `blocking`, which is defined as the
 * outstanding MINIMUM PUBLISH requirements and is keyed by RequirementKey —
 * inventing a key for it would put a rule into the completeness table that
 * scores every build on the site, forked or not.
 */
export function rebuildReadiness(
  source: BuildRecord,
  draft: BuildRecord,
  changes: ChangeSet,
  note: string | null | undefined
): PublishReadiness {
  const base = publishReadiness(draft.build, draft.tree);
  if (!base.ready) return base;

  // CS-09: a new title or description counts as a change, so it can be posted
  // (it is then left out of the feed and Builds: see isLightRebuild). The cover
  // and a longer sequence still do not.
  const diverged =
    changeCount(changes) > 0 || changes.outcome_changed || changes.title_changed;
  if (!diverged) return { ready: false, blocking: base.blocking, reason: NO_CHANGES_REASON };

  // CS-09: a rebuild says what it changed and why. One line, required.
  if (!trimToNull(note)) {
    return { ready: false, blocking: base.blocking, reason: NOTE_REQUIRED_REASON };
  }

  return base;
}

/**
 * A rebuild whose only changes are its title or its description (CS-09). It can
 * be posted, but the feed and Builds leave it out: no step differs from its
 * source, so there is nothing new to read.
 */
export function isLightRebuild(changes: ChangeSet): boolean {
  return changeCount(changes) === 0;
}

// =============================================================================
// publishRebuild
// =============================================================================

/**
 * Publish a rebuild, with the rebuilder's note.
 *
 * THE NOTE IS OPTIONAL, and that is a decision rather than an omission: the
 * DIFF is the content of a rebuild. Someone who swapped the model and got a
 * better result has said everything a reader needs by swapping the model, and
 * an empty box between them and publishing would buy prose nobody asked for.
 * The note is gloss — why they did it, what they would try next — and null is a
 * perfectly good answer.
 *
 * The note is written BEFORE the status, in its own statement, so the record is
 * never readable in a state where the rebuild is live and its note is not.
 * publishBuild then does exactly what it does for any other build; the counter
 * on the parent is the database's business, maintained by
 * trg_builds_rebuild_count_status, and is never written from here.
 *
 * The caller is expected to have asked rebuildReadiness first. As with
 * publishBuild, this does not re-check it: the requirements need both records
 * and this takes a header.
 */
export async function publishRebuild(
  draft: PublishTarget,
  note: string | null,
  /** CS-09b: the first change and the light flag, written before the status. Skipped until the migration is applied. */
  stored?: RebuildStored
): Promise<Build> {
  await updateBuild(draft.id, { rebuild_note: trimToNull(note) });
  if (stored) await writeRebuildStored(draft.id, stored);
  return publishBuild(draft);
}

// =============================================================================
// Reading rebuilds
// =============================================================================

/**
 * The children a build has earned, for the Rebuilds tab and the scrubber's
 * divergence markers.
 *
 * PUBLISHED CHILDREN ONLY, and 'gallery' counts as published — it is a curated
 * published build rather than a third state, exactly as the NS-P36 counter
 * treats it. A draft fork of your build is the forker's business and appears
 * nowhere on your page; leaving it out here is the same rule the trigger
 * enforces on rebuild_count, so the tab and the number beside it cannot
 * disagree about what a rebuild is.
 *
 * ONE REQUEST, NAMED COLUMNS, EMBEDDED CREATOR. The tab renders a handle and an
 * avatar per row, and a component that resolved those itself would issue one
 * query per row — the home feed's mistake, at a smaller scale. The !hint is
 * required rather than decorative: builds.creator_id has a foreign key that
 * PostgREST can resolve to either `profiles` or the `profile_stats` view, and
 * naming the constraint tells it which side of the pair this embed means.
 *
 * NEWEST FIRST BY created_at, which is the column the row displays. The
 * alternative, published_at, would sort a long-held draft by the day it went
 * live while its row showed the day it was forked, and a list whose order
 * contradicts its own timestamps is a list a reader cannot trust.
 */
export const REBUILD_LIST_COLUMNS =
  "id, slug, title, rebuild_note, created_at, forked_from_event_id, " +
  "creator:profiles!builds_creator_id_fkey(id, username, display_name, avatar_url)";

/** The statuses that mean "a reader can open this". See above. */
const PUBLISHED_STATUSES = ["published", "gallery"] as const;

/** Enough rows to fill the tab. A build with more has a paging problem worth
 *  solving with a control, not by removing the cap. */
export const REBUILDS_PAGE_SIZE = 20;

/** Who published a rebuild, as the row names them. */
export interface RebuildCreator {
  id: string;
  /** The handle. Null on a profile that has not set one. */
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

/** One published child of a build. */
export interface RebuildSummary {
  id: string;
  slug: string;
  title: string;
  /** Null only if the embed came back empty, which the FK should prevent. */
  creator: RebuildCreator | null;
  rebuild_note: string | null;
  created_at: string;
  /** The event of the SOURCE this was forked at, when the fork named one. */
  forked_from_event_id: string | null;
}

export interface ListRebuildsOptions {
  /** Capped at REBUILDS_PAGE_SIZE. */
  limit?: number;
}

/**
 * The published rebuilds of one build, newest first.
 *
 * Reads through the partial index on builds(parent_build_id) that NS-P36
 * created for exactly this question. Returns an empty array for a build nobody
 * has rebuilt, which is the ordinary case and not an error.
 */
export async function listRebuilds(
  buildId: string,
  options: ListRebuildsOptions = {}
): Promise<RebuildSummary[]> {
  const limit = Math.max(1, Math.min(options.limit ?? REBUILDS_PAGE_SIZE, REBUILDS_PAGE_SIZE));

  const { data, error } = await supabase
    .from("builds")
    .select(REBUILD_LIST_COLUMNS)
    .eq("parent_build_id", buildId)
    .in("status", [...PUBLISHED_STATUSES])
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw buildLayerError("listRebuilds", error);
  return ((data ?? []) as unknown as RebuildRow[]).map(toRebuildSummary);
}

/**
 * How many published rebuilds a build has, without reading any of them.
 *
 * ESTIMATED rather than exact: this decides whether a tab appears, and the
 * planner's estimate is right to the row at the counts this will see for years.
 * An exact count locks the whole matching set to answer a yes/no question.
 *
 * The source's own builds.rebuild_count answers the same question for free
 * wherever the header row is already loaded — the build page and the gallery
 * card both read it rather than calling this. This is for the caller holding an
 * id and nothing else.
 */
export async function countRebuilds(buildId: string): Promise<number> {
  const { count, error } = await supabase
    .from("builds")
    .select("id", { count: "estimated", head: true })
    .eq("parent_build_id", buildId)
    .in("status", [...PUBLISHED_STATUSES]);

  if (error) throw buildLayerError("countRebuilds", error);
  return count ?? 0;
}

/**
 * The published rebuilds of one build, as gallery cards, newest first (UI-P30).
 *
 * THE REBUILDS TAB DRAWS BUILD CARDS, and a card is the gallery's card only
 * when it carries what the gallery's query gives it: the nodes its body reads,
 * its pictures, its open ask (withCardEmbeds). RebuildSummary is a row for a
 * list of names and carries none of that, so this is its own read rather than
 * a widening of listRebuilds, whose rows the replay's divergence markers and
 * the tab's presence already depend on.
 *
 * THE SAME QUESTION AS listRebuilds, asked for a card: published or gallery
 * children of this build, newest first by created_at, at most
 * REBUILDS_PAGE_SIZE. One request, on the card's select.
 */
export async function listRebuildCards(
  buildId: string,
  options: ListRebuildsOptions = {}
): Promise<GalleryBuild[]> {
  const limit = Math.max(1, Math.min(options.limit ?? REBUILDS_PAGE_SIZE, REBUILDS_PAGE_SIZE));

  const { data, error } = await withCardEmbeds(
    supabase
      .from("builds")
      .select(gallerySelect())
      .eq("parent_build_id", buildId)
      .in("status", [...PUBLISHED_STATUSES])
      .order("created_at", { ascending: false })
      .limit(limit)
  );

  if (error) throw buildLayerError("listRebuildCards", error);
  return ((data ?? []) as unknown as GalleryRow[]).map(toGalleryBuild);
}

/** The row as PostgREST returns it: the embed keyed by its alias. */
interface RebuildRow extends Omit<RebuildSummary, "creator"> {
  /** An embedded to-one arrives as an object; some proxies hand back an array
   *  of one. Both are read rather than trusting either. */
  creator: RebuildCreator | RebuildCreator[] | null;
}

function toRebuildSummary(row: RebuildRow): RebuildSummary {
  const creator = Array.isArray(row.creator) ? row.creator[0] ?? null : row.creator;
  return { ...row, creator: creator ?? null };
}
