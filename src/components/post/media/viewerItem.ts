// viewerItem: what a viewer says about the item on screen, once, for both layouts (VW-01). `ViewerPanel` draws it from 768 and
// `ViewerBlock` below it; no viewer draws its own panel.

import type { ReactNode } from "react";

import type { MobileIconName } from "@/components/brand/mobileIcons";

import { actionName } from "./viewerCopy";

/** What it is: the line over the title. A number badge where there is one, then the place. */
export interface ViewerContext {
  badge?: string | null;
  words: string;
  /** The place is somewhere to go: a link's address, and what a press does. */
  to?: { href: string; onGo: (from: HTMLElement) => void };
  /** RP-08: one part of the place is somewhere to go ("Session 3" in a step's), and the rest is plain. `words` is that part, as it stands in the line. */
  link?: { words: string; href: string; onGo: (from: HTMLElement) => void };
}

/** One line of the story: "Sent with it", then the pieces, or plain words. */
export interface ViewerRow {
  label: string;
  value: ReactNode;
}

/** One line of a list of changes. */
export interface ViewerListItem {
  key: string;
  badge: string | null;
  words: string;
  /** The one on the stage. */
  current: boolean;
  onPress?: () => void;
}

/** One thing to do: an icon, its name kept off screen, and a count beside it when there is one. */
export interface ViewerAction {
  key: string;
  label: string;
  icon: MobileIconName;
  count?: number | null;
  noun?: readonly [string, string];
  pressed?: boolean;
  onPress: (from: HTMLElement) => void;
}

export interface ViewerItemDescription {
  context: ViewerContext | null;
  /** The only title in the panel. */
  title: string | null;
  /** RP-08: beside the title: a step's `...` menu. */
  menu?: ReactNode;
  meta: string | null;
  story?: {
    /** The item's own words, drawn in the type they are given. */
    text?: ReactNode;
    rows?: readonly ViewerRow[];
    list?: readonly ViewerListItem[];
  };
}

/** The accessible name and the tooltip of an action: "Like, 2 likes". */
export const nameOf = (action: ViewerAction): string => actionName(action.label, action.count, action.noun);
/** The count drawn beside the icon; 0 is not drawn. */
export const countOf = (action: ViewerAction): number | null => (typeof action.count === "number" && action.count > 0 ? action.count : null);
