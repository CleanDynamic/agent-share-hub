/* VW-02: what the suggestion viewer walks through: a build's suggested edits of its steps, in the order they were made.

   Pure: no reads, no writes, no DOM. Each item is the comment, its replies, the step it is for as it stands now, and the step's two
   versions, each marked against the step as it was when it was suggested (`versionsOf`). What the builder can do with one is
   `choicesOf`'s, and nothing here decides it again. */

import { modelLabel } from "@/lib/models/registry";
import { nestComments } from "@/lib/social/comments";
import type { BuildComment } from "@/lib/social/types";
import { isDeleted, markChanges, readSnapshot, type MarkedWord, type PieceSnapshot } from "@/lib/social/work";

import type { GroupChange } from "./groupSnapshot";
import { suggestionChanges } from "./groupSnapshot";
import type { BuildNode, NodeTree } from "./types";
import { choicesOf, pairSuggestion, versionsOf, type Choice, type Versions } from "./useThis";

/** One version of the step, marked: its words, and its model and tool where any version has another. */
export interface StepVersion {
  type: string;
  words: readonly MarkedWord[];
  facts: readonly MarkedWord[] | null;
}

export interface SuggestionItem {
  /** The comment's id. */
  id: string;
  comment: BuildComment;
  /** The replies that are there to read, oldest first. */
  replies: readonly BuildComment[];
  /** The step it is for, as it is now; null when it is no longer in the build. */
  step: Pick<BuildNode, "id" | "type"> | null;
  versions: Versions | null;
  /** The step now; null when it is no longer in the build. */
  current: StepVersion | null;
  suggested: StepVersion;
  /** The suggestion as it was kept, for the tiles it changes. */
  snapshot: PieceSnapshot;
  /** The tiles it adds to the step or takes out of it. Taking those is the composer's panel's, tile by tile. */
  tiles: readonly GroupChange[];
}

/** Between two words that stayed, what went and then what came in its place: "five", then "ten", and the words after read on from it. */
function outThenIn(words: readonly MarkedWord[]): MarkedWord[] {
  const read: MarkedWord[] = [];
  let changed: MarkedWord[] = [];
  const settle = () => {
    for (const mark of ["removed", "added"] as const) {
      const text = changed.filter((word) => word.mark === mark).map((word) => word.text).join("");
      if (text) read.push({ text, mark });
    }
    changed = [];
  };
  for (const word of words) {
    if (word.mark !== "same") changed.push(word);
    else {
      settle();
      read.push(word);
    }
  }
  settle();
  return read;
}

const factsLine = (payload: PieceSnapshot["payload"]): string => [payload.model ? modelLabel(payload.model) : null, payload.tool].filter(Boolean).join(" · ");

/** One suggestion with the step it is for. RE-16 reads one that is prepared, and not a comment yet, the same way. */
export function suggestionItemOf(comment: BuildComment, replies: readonly BuildComment[], tree: NodeTree[]): SuggestionItem | null {
  const snapshot = readSnapshot(comment.snapshot);
  if (!snapshot) return null;
  const step = pairSuggestion(comment, tree);
  const versions = step ? versionsOf(comment, step) : null;
  const was = versions?.was.payload ?? snapshot.was?.payload ?? snapshot.payload;
  const suggestion = versions?.suggestion.payload ?? snapshot.payload;
  const now = versions?.now.payload ?? null;
  const base = factsLine(was);
  const others = [suggestion, now].flatMap((payload) => (payload ? [factsLine(payload)] : []));
  const facts = (payload: PieceSnapshot["payload"]) => (others.some((line) => line !== base) ? markChanges(base, factsLine(payload)) : null);
  const type = step?.type ?? snapshot.type;
  return {
    id: comment.id,
    comment,
    replies,
    step,
    versions,
    current: versions && now ? { type, words: outThenIn(versions.markedNow ?? markChanges(now.text ?? "", now.text ?? "")), facts: facts(now) } : null,
    suggested: { type, words: outThenIn(versions?.marked ?? markChanges(was.text ?? "", suggestion.text ?? "")), facts: facts(suggestion) },
    snapshot,
    tiles: suggestionChanges(snapshot).filter((change) => change.role !== "instruction"),
  };
}

/** The build's suggestions in time order. One the author deleted, or one about no step, is not an item. */
export function suggestionItemsOf(rows: readonly BuildComment[], tree: readonly NodeTree[]): SuggestionItem[] {
  return nestComments(rows)
    .filter((thread) => thread.workKind === "suggestion" && thread.nodeId !== null && !isDeleted(thread))
    .flatMap((thread) => suggestionItemOf(thread, thread.replies.filter((reply) => !isDeleted(reply) && !reply.isHidden), tree as NodeTree[]) ?? []);
}

/** The suggestion a step's count opens: the first still open on these steps, else the first. */
export function suggestionOn(rows: readonly BuildComment[], steps: readonly string[]): string | null {
  const own = nestComments(rows).filter((row) => row.workKind === "suggestion" && !isDeleted(row) && row.nodeId !== null && steps.includes(row.nodeId));
  return (own.find((row) => !row.usedAt) ?? own[0])?.id ?? null;
}

/** What the builder can still choose: nothing once it is used, hidden, or its step has gone. */
export const openChoices = (item: SuggestionItem): Choice[] => (item.versions && !item.comment.usedAt && !item.comment.isHidden ? choicesOf(item.versions) : []);

/** The choice Use this makes: the merge while Keep my later edit is offered and on, else the suggestion's own words. */
export function choiceOf(choices: readonly Choice[], keepLater: boolean): Choice {
  if (choices.includes("use")) return "use";
  return keepLater && choices.includes("both") ? "both" : "only";
}
