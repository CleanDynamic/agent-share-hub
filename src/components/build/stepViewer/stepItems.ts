// stepItems: what the step viewer says about each of its items, and what can be done with it, for the panel and the phone's block
// (VW-01). A step: its place, its title, its day and length, and what it takes in and gives. The Result is the build's: the end of the
// build, its title, its own actions.

import { STEP_WINDOW_COPY } from "@/components/build/stepWindowKit";
import type { ViewerAction, ViewerItemDescription } from "@/components/post/media/viewerItem";
import type { StepViewerItem, StepViewerStep } from "@/lib/build/stepViewer";

import { stepRowsOf, type StepRowsArgs } from "./StepLinks";
import { STEP_VIEWER_COPY, placeLine, stepMeta } from "./stepViewerCopy";
import type { StepActions } from "./useStepActions";

/** `rows`: with what it takes in and gives, which the phone's block has no room for. */
export function describeStep(item: StepViewerItem, rows?: StepRowsArgs): ViewerItemDescription {
  if (item.kind === "result") return { context: { words: STEP_VIEWER_COPY.endOfBuild(item.steps) }, title: item.buildTitle, meta: null };
  return { context: { badge: item.number, words: placeLine(item.place) }, title: item.title, meta: stepMeta(item), story: rows ? { rows: stepRowsOf(item, rows) } : undefined };
}

export interface StepActionArgs {
  item: StepViewerStep;
  actions: StepActions;
  /** A draft has no comments, suggestions, rebuilds or saves. */
  published: boolean;
  onSuggest: (from: HTMLElement) => void;
}

/** Suggest an edit, or Edit on the builder's own. */
function editOf({ item, actions, published, onSuggest }: StepActionArgs): ViewerAction[] {
  const counted = { icon: "compose", count: actions.counts(item).suggestions, noun: STEP_VIEWER_COPY.nouns.suggestion } as const;
  if (actions.builder) return [{ ...counted, key: "step-edit", label: STEP_WINDOW_COPY.edit, onPress: () => actions.onEdit(item.id) }];
  return published ? [{ ...counted, key: "step-suggest", label: STEP_WINDOW_COPY.suggest, onPress: onSuggest }] : [];
}
const rebuildOf = ({ item, actions, published }: StepActionArgs): ViewerAction[] => (published ? [{ key: "step-rebuild", label: STEP_WINDOW_COPY.rebuild, icon: "rebuild", onPress: () => actions.onRebuild(item.id) }] : []);
const copyOf = ({ item, actions }: StepActionArgs): ViewerAction => ({ key: "step-copy", label: STEP_VIEWER_COPY.copy, icon: "copy", onPress: () => actions.onCopy(item) });
function saveOf({ item, actions, published }: StepActionArgs): ViewerAction[] {
  if (!published) return [];
  const saved = actions.isSaved(item.id);
  return [{ key: "step-save", label: saved ? STEP_VIEWER_COPY.unsave : STEP_VIEWER_COPY.save, icon: saved ? "savef" : "save", pressed: saved, onPress: () => actions.onSave(item.id) }];
}

/** The panel's four: no Comment, because the conversation is right under them. */
export const stepPanelActions = (args: StepActionArgs): ViewerAction[] => [...editOf(args), ...rebuildOf(args), copyOf(args), ...saveOf(args)];
/** The phone's four. A draft has only Edit and Copy. */
export const stepPills = (args: StepActionArgs & { onComment: (from: HTMLElement) => void }): ViewerAction[] =>
  args.published
    ? [{ key: "step-comment", label: STEP_WINDOW_COPY.comment, icon: "reply", count: args.actions.counts(args.item).comments, noun: STEP_VIEWER_COPY.nouns.comment, onPress: args.onComment }, ...editOf(args), ...rebuildOf(args), ...saveOf(args)]
    : [...editOf(args), copyOf(args)];
