/* LP-12: the way back to a group. A piece opened from a group's window, or from its list of tasks, is one of that group's: it says so
   ("Reviews repeat › Turn 2"), and closing it goes back to the window it was opened from, where it was scrolled to, with the words that
   were being looked for. Held only while the page is open; nothing is stored. */

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { groupKey, stepLabel } from "@/lib/build/graph";
import { groupHolding, LINK_GROUP_COPY, linkTo, parseLinkTo, type LinkGroup } from "@/lib/build/linkGroups";
import { parseRefTo } from "@/lib/build/thread";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";
import { TextButton } from "@/pages/site/compose/composeControls";
import { text } from "@/pages/site/compose/refinedStyles";

import { useLinksHeld } from "./DefinedLinks";

/** Where a group's window was: how far down, which of its buttons was pressed, and what was typed in its search. */
export interface WindowPlace {
  top: number;
  nth: number;
  query?: string;
}

interface Left {
  /** The group's window, and the group. */
  to: string;
  group: string;
  member: string | null;
  place: WindowPlace;
  /** What else the page keeps for the way back: the step a viewer stood on. */
  was?: number;
}

const NOWHERE = { left: [] as readonly Left[], place: null };

/** The windows a trail leaves and comes back to. */
const WINDOWS = '[data-testid="group-window"], [data-testid="group-tasks-window"]';
const SCROLLS = "[data-window-scroll]";
const pressable = (dialog: Element) => [...dialog.querySelectorAll<HTMLElement>("button")];
const scrollers = (dialog: HTMLElement) => [dialog, ...dialog.querySelectorAll<HTMLElement>(SCROLLS)];

function placeNow(): WindowPlace {
  const dialog = document.querySelector<HTMLElement>(WINDOWS);
  if (!dialog) return { top: 0, nth: -1 };
  const query = dialog.querySelector<HTMLInputElement>('input[type="search"]')?.value;
  return { top: Math.max(...scrollers(dialog).map((one) => one.scrollTop)), nth: pressable(dialog).indexOf(document.activeElement as HTMLElement), ...(query ? { query } : null) };
}

/** A window opened where it was left: scrolled there, with focus on what was pressed. False when it was not left anywhere. */
export function landInPlace(dialog: HTMLElement | null, place: WindowPlace | null | undefined): boolean {
  if (!dialog || !place) return false;
  for (const one of scrollers(dialog)) one.scrollTop = place.top;
  const at = pressable(dialog)[place.nth];
  if (!at) return false;
  at.focus({ preventScroll: true });
  return true;
}

export interface MemberCrumb {
  member: string;
  group: string;
  onBack: () => void;
}

export interface GroupTrail {
  /** The place the window now open was left at; null for one opened anew. */
  place: WindowPlace | null;
  /** `to` is being opened from the window `open`: remembers a group's window, and forgets the trail from any other. True when remembered. */
  leave: (open: string | null, to: string, was?: number) => boolean;
  /** Goes back to the window the last piece was opened from. False when there is none. */
  back: () => boolean;
  clear: () => void;
  /** Asked once as a window closes: whether another took its place, so focus is not the page's to give back yet. */
  moved: () => boolean;
  /** What the piece now open was opened from. */
  crumb: MemberCrumb | null;
}

/** `show` draws a group's window by its address, in place of whatever is open. Everything returned but `place` and `crumb` stays the same. */
export function useGroupTrail(show: (to: string, was?: number) => void): GroupTrail {
  const [state, setState] = useState<{ left: readonly Left[]; place: WindowPlace | null }>(NOWHERE);
  const now = useRef(state);
  const moving = useRef(false);
  const shows = useRef(show);
  shows.current = show;
  const put = useCallback((next: { left: readonly Left[]; place: WindowPlace | null }) => {
    now.current = next;
    setState(next);
  }, []);
  const clear = useCallback(() => {
    moving.current = false;
    if (now.current !== NOWHERE) put(NOWHERE);
  }, [put]);
  const leave = useCallback(
    (open: string | null, to: string, was?: number) => {
      const from = parseLinkTo(open);
      if (!open || !from) return clear(), false;
      put({ left: [...now.current.left, { to: open, group: from.id, member: parseRefTo(to)?.id ?? null, place: placeNow(), was }], place: null });
      moving.current = true;
      return true;
    },
    [clear, put],
  );
  const back = useCallback(() => {
    const { left } = now.current;
    const last = left[left.length - 1];
    if (!last) return false;
    put({ left: left.slice(0, -1), place: last.place });
    moving.current = true;
    shows.current(last.to, last.was);
    return true;
  }, [put]);
  const moved = useCallback(() => {
    const was = moving.current;
    moving.current = false;
    return was;
  }, []);
  const last = state.left[state.left.length - 1];
  const crumb = useMemo(() => (last?.member ? { member: last.member, group: last.group, onBack: () => void back() } : null), [last, back]);
  return { place: state.place, leave, back, clear, moved, crumb };
}

const CrumbContext = createContext<MemberCrumb | null>(null);
export const MemberCrumbProvider = CrumbContext.Provider;
export const useMemberCrumb = (): MemberCrumb | null => useContext(CrumbContext);

const labelOf = (group: LinkGroup): string => ((group.kind === "started" || group.kind === "delegated") && group.step ? stepLabel(group.step.number) : group.name);

/**
 * "Step 8 › Cart review", over the title of a piece a group holds, or of one opened from a group's window. The first part goes back to
 * the group: to the window it was opened from, where it was, or else to the group's own.
 */
export function GroupCrumb({ id, title, onGo }: { id: string | null | undefined; title: string; onGo?: (to: string) => void }): ReactNode {
  const { groups } = useLinksHeld();
  const phone = useIsPhone();
  const crumb = useContext(CrumbContext);
  const from = id && crumb?.member === id ? crumb : null;
  const group = (from && groups?.byId.get(from.group)) || groupHolding(id, groups);
  if (!group || !id || !(from || onGo)) return null;
  const turn = group.kind === "loop" ? group.turns.find((one) => (one.session ? groupKey(one.session) : one.id) === id) : undefined;
  const label = labelOf(group);
  return (
    <nav aria-label={LINK_GROUP_COPY.partOf} data-testid="group-crumb" style={{ display: "flex", alignItems: "center", gap: space[1], minWidth: 0, ...text(textStep.meta, 400, t.label) }}>
      <TextButton target={phone} underline aria-label={LINK_GROUP_COPY.backTo(label)} style={{ ...text(textStep.meta, 500, t.text2), flexShrink: 0, maxWidth: "60%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} onClick={() => (from ? from.onBack() : onGo?.(linkTo(group.id)))}>
        {label}
      </TextButton>
      <span aria-hidden="true">›</span>
      <span aria-current="page" style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{turn ? LINK_GROUP_COPY.turnHead(turn.n) : title}</span>
    </nav>
  );
}
