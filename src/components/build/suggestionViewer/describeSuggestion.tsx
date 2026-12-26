// describeSuggestion: what the viewer says about a suggestion and what can be done with it, once, for the panel and the phone's block
// (VW-02 Part 3).

import { PIECE_MENU_COPY } from "@/components/build/pieceMenuModel";
import { metaLine } from "@/components/post/media/viewerCopy";
import type { ViewerAction, ViewerItemDescription } from "@/components/post/media/viewerItem";
import { ReferenceText } from "@/components/references/ReferenceText";
import type { PieceDirectory } from "@/components/social/pieces";
import type { SuggestionItem } from "@/lib/build/suggestionViewer";
import { commentTime } from "@/lib/social";
import { WORK_COPY } from "@/lib/social/work";

import type { VersionPlace } from "./SuggestionVersions";
import { SUGGESTION_VIEWER_COPY as COPY } from "./suggestionViewerCopy";

/** The suggester: "Tom Okafor" for the title, "tom" for the lines that say @tom, "@tom" for the box. */
export function whoOf({ comment: { author } }: SuggestionItem): { name: string; handle: string; at: string } {
  const username = author?.username?.trim() || null;
  const display = author?.displayName?.trim() || null;
  const name = display ?? (username ? `@${username}` : COPY.someone);
  return { name, handle: username ?? name, at: username ? `@${username}` : name };
}

/** The step's number and name as the page gives them. */
export function placeOf(item: SuggestionItem, pieces: PieceDirectory | null): VersionPlace {
  const view = item.step ? pieces?.get({ kind: "step", id: item.step.id }) : null;
  return { badge: view?.badge ?? null, name: view?.name ?? COPY.step };
}

export const contextOf = (item: SuggestionItem, place: VersionPlace): string => COPY.context(item.step && place.badge ? place.name : null);

export function describeSuggestion(item: SuggestionItem, place: VersionPlace, open?: { href: string; onGo: (from: HTMLElement) => void } | null): ViewerItemDescription {
  const { comment, versions } = item;
  const note = comment.body?.trim();
  // A step that took the suggestion has changed by it: Used says that.
  const since = comment.usedAt ? WORK_COPY.used : versions?.kind === "three" ? COPY.changedSince(place.name) : null;
  return {
    context: { badge: item.step ? place.badge : null, words: contextOf(item, place), to: open ?? undefined },
    title: whoOf(item).name,
    meta: metaLine([commentTime(comment.createdAt), since]),
    story: note
      ? {
          text: (
            <p style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              <ReferenceText text={note} />
            </p>
          ),
        }
      : undefined,
  };
}

export interface SuggestionActs {
  /** Absent when the step is no longer in the build. */
  onOpenStep?: (from: HTMLElement) => void;
  onCopy: () => void;
  onCopyLink: () => void;
  /** Absent for a reader who is signed out, on their own suggestion, and on a hidden one. */
  onReport?: () => void;
}

const openOf = (place: VersionPlace, acts: SuggestionActs): ViewerAction[] => (acts.onOpenStep ? [{ key: "suggestion-open-step", label: place.badge ? PIECE_MENU_COPY.openStep(place.badge) : PIECE_MENU_COPY.openStep("").trim(), icon: "expand", onPress: acts.onOpenStep }] : []);
const copies = (acts: SuggestionActs): ViewerAction[] => [
  { key: "suggestion-copy", label: PIECE_MENU_COPY.copy, icon: "copy", onPress: acts.onCopy },
  { key: "suggestion-copy-link", label: PIECE_MENU_COPY.copyLink, icon: "link", onPress: acts.onCopyLink },
];

/** The panel's: Open Step 6, Copy, Copy link, Report. */
export const suggestionActions = (place: VersionPlace, acts: SuggestionActs): ViewerAction[] => [...openOf(place, acts), ...copies(acts), ...(acts.onReport ? [{ key: "suggestion-report", label: COPY.report, icon: "flag", onPress: acts.onReport } as const] : [])];

/** The phone's four, where there is no decision to make: the replies first. Report is the comment's own, on the page. */
export const suggestionPills = (item: SuggestionItem, place: VersionPlace, acts: SuggestionActs, onReplies: (from: HTMLElement) => void): ViewerAction[] => [
  { key: "suggestion-replies", label: COPY.replies, icon: "reply", count: item.replies.length, noun: COPY.nouns.reply, onPress: onReplies },
  ...openOf(place, acts),
  ...copies(acts),
];
