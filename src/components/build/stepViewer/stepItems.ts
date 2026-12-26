// stepItems: what the step viewer says about each of its items, and what can be done with it, for the panel and the phone's block
// (VW-01). A step: its place, its title, its day and length, and what it takes in and gives. The Result is the build's: the end of the
// build, its title, its own actions.

import type { ReactNode } from "react";

import { STEP_WINDOW_COPY } from "@/components/build/stepWindowKit";
import type { ViewerAction, ViewerContext, ViewerItemDescription } from "@/components/post/media/viewerItem";
import type { StepViewerItem, StepViewerStep } from "@/lib/build/stepViewer";
import { REPOST_COPY } from "@/lib/reposts/copy";

import { stepRowsOf, type StepRowsArgs } from "./StepLinks";
import { STEP_VIEWER_COPY, placeLine, stepMeta } from "./stepViewerCopy";
import type { StepActions } from "./useStepActions";

export interface StepWords {
  /** With what it takes in and gives, which the phone's block has no room for. */
  rows?: StepRowsArgs;
  /** RP-08: the `...` beside a step's title. */
  menu?: (item: StepViewerStep) => ReactNode;
  /** RP-08: "Session 3" in its place is a link, where that session can be opened. */
  session?: (item: StepViewerStep) => Omit<NonNullable<ViewerContext["link"]>, "words"> | undefined;
}

export function describeStep(item: StepViewerItem, { rows, menu, session }: StepWords = {}): ViewerItemDescription {
  if (item.kind === "result") return { context: { words: STEP_VIEWER_COPY.endOfBuild(item.steps) }, title: item.buildTitle, meta: null };
  const to = item.place.session === null ? undefined : session?.(item);
  return { context: { badge: item.number, words: placeLine(item.place), link: to && { words: STEP_VIEWER_COPY.session(item.place.session as number), ...to } }, title: item.title, menu: menu?.(item), meta: stepMeta(item), story: rows ? { rows: stepRowsOf(item, rows) } : undefined };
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
/** RP-08: while reposts are live. A press opens the window on this step, over the viewer; on a step already reposted, it takes it back. */
function repostOf({ item, actions }: StepActionArgs): ViewerAction[] {
  const repost = actions.repost(item.id);
  return repost ? [{ key: "step-repost", label: repost.on ? REPOST_COPY.undo : REPOST_COPY.repost, icon: "repost", count: repost.count, noun: REPOST_COPY.noun, pressed: repost.on, onPress: repost.onPress }] : [];
}
const copyOf = ({ item, actions }: StepActionArgs): ViewerAction => ({ key: "step-copy", label: STEP_VIEWER_COPY.copy, icon: "copy", onPress: () => actions.onCopy(item) });
function saveOf({ item, actions, published }: StepActionArgs): ViewerAction[] {
  if (!published) return [];
  const saved = actions.isSaved(item.id);
  return [{ key: "step-save", label: saved ? STEP_VIEWER_COPY.unsave : STEP_VIEWER_COPY.save, icon: saved ? "savef" : "save", pressed: saved, onPress: () => actions.onSave(item.id) }];
}

/** The panel's: no Comment, because the conversation is right under them. RP-08: Rebuild from here is in the `...` beside the title. */
export const stepPanelActions = (args: StepActionArgs): ViewerAction[] => [...repostOf(args), ...editOf(args), copyOf(args), ...saveOf(args)];
/** The phone's. A draft has only Edit and Copy. */
export const stepPills = (args: StepActionArgs & { onComment: (from: HTMLElement) => void }): ViewerAction[] =>
  args.published
    ? [{ key: "step-comment", label: STEP_WINDOW_COPY.comment, icon: "reply", count: args.actions.counts(args.item).comments, noun: STEP_VIEWER_COPY.nouns.comment, onPress: args.onComment }, ...repostOf(args), ...editOf(args), copyOf(args), ...saveOf(args)]
    : [...editOf(args), copyOf(args)];
