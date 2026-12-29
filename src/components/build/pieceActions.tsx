/* CS-05: what a piece menu does, handed down by the page it is on.

   `PieceMenu` draws the one list of items (README, CS-05). What each item does depends on the page: the build page opens its
   comment box and its composer, an OpenBuilds post opens its reply box. The page provides `PieceActions`; an item whose action
   the page does not give is left out, never greyed. A provider inside another one adds to it, so the build page's list can
   add Copy (which it alone can word) to what the page gave. */

import { buildPath, pieceAddress as addressOf } from "@/lib/build/addresses";
import { createContext, useContext, useMemo, type ReactNode } from "react";

import type { MakeSource } from "@/components/build/make/MakeMenu";
import type { PieceItem } from "@/components/build/pieceMenuModel";
import type { PieceToCopy } from "@/lib/openbuilds/addPieceToDraft";
import type { WorkSize } from "@/lib/openbuilds/types";

/** The piece a menu is on. A step has `id`; a session `key` and its first step; a part `key`; a build none. */
export interface PieceRef {
  id?: string;
  key?: string;
  /** What the menu's button is named after: "Step 4", "Session 2", the part's name. */
  name: string;
  /** A session's first step, where a comment on the session is attached until sessions hold their own. */
  firstStep?: string | null;
  /** A part's sessions, in order. */
  keys?: readonly string[];
}

/** The build the piece is in: where its address starts, and who built it. */
export interface PieceBuild {
  id: string;
  slug: string | null;
  title?: string | null;
  builder?: string | null;
}

export interface PieceSave {
  isSaved: (size: WorkSize, piece: PieceRef) => boolean;
  toggle: (size: WorkSize, piece: PieceRef) => void;
}

type Act = (size: WorkSize, piece: PieceRef) => void;

export interface PieceActions {
  build?: PieceBuild;
  viewerIsBuilder?: boolean;
  /** The piece's text, in the order the List draws it. */
  copy?: Act;
  copyLink?: Act;
  comment?: Act;
  suggest?: Act;
  /** The builder's Edit, in place of Suggest an edit. */
  edit?: Act;
  /** CM-04: the builder's "Ask for help with this piece": Start a post with the piece attached. */
  askHelp?: Act;
  /** CN-03 H11: "Discuss in a space": Start a post of the kind Discuss with the piece attached. */
  discuss?: Act;
  /** `answers`: the comment whose quote or suggestion this is, so the rebuild can reply to it (CS-09b). */
  rebuild?: (size: WorkSize, piece: PieceRef, answers?: string) => void;
  /** Null: the page can save, but this reader cannot (signed out): Save asks to sign in. Absent: no Save. */
  save?: PieceSave | null;
  /** RE-13: Use with my AI. Null when the piece is in no step of this build; what it hands over is worked out when the choices open. */
  makeUse?: (size: WorkSize, piece: PieceRef) => (() => MakeSource | null) | null;
  /** What Add to a draft copies, or null when the piece cannot be added. */
  draft?: (size: WorkSize, piece: PieceRef) => PieceToCopy | null;
  /** RP-07: a session opens whole, every step of it in one scroll. */
  openSession?: Act;
  /** Signed out: Save goes to sign in. */
  signIn?: (size?: WorkSize, piece?: PieceRef) => void;
  /** CN-02 H29: the page offers Watch, with its levels, to this (signed-in) reader. The menu reads and writes the watch itself. CN-03: on a step too. */
  watch?: boolean;
  /** CN-02 H24: the build's dated edits. Absent (EDIT_LOG_ENABLED off): no Edits. */
  edits?: Act;
  /** CM-10: "Report this work", on a piece attached to a post; and a moderator's "Hide this work". Absent: not offered. */
  report?: Act;
  hide?: Act;
  /** CN-03 H26: only these items, whatever else is given (a rebuild's step under the step it changed: Add to a draft, Rebuild from here). */
  only?: readonly PieceItem[];
}

const Context = createContext<PieceActions | null>(null);

export function PieceActionsProvider({ value, children }: { value: PieceActions; children: ReactNode }) {
  const parent = useContext(Context);
  const merged = useMemo<PieceActions>(() => ({ ...parent, ...value }), [parent, value]);
  return <Context.Provider value={merged}>{children}</Context.Provider>;
}

/** RP-05: a copy on a card, or opened whole: a step's words can be copied, and nothing the page round it offers is about the copy. */
export const COPY_PIECE_ACTIONS: PieceActions = { only: ["copy"] };

/** The page's actions, or null where there are none (the composer). */
export const usePieceActions = (): PieceActions | null => useContext(Context);

/** A piece's address (CONNECTIVITY.md section 4). CS-06: written by `src/lib/build/addresses.ts`, read by `parseAddress`. */
export function pieceAddress(size: WorkSize, build: Pick<PieceBuild, "slug">, piece: Pick<PieceRef, "id" | "key">): string | null {
  if (!build.slug) return null;
  if (size === "build") return buildPath(build.slug);
  return addressOf(build.slug, { kind: size === "step" ? "node" : size, id: (size === "step" ? piece.id : piece.key) ?? "" });
}
