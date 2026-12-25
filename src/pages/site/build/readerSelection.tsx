/* CS-02 — the build page's selected step, shared by the List (in the main column) and Details (in the side column).

   `StepsList` reads it when a provider stands above it (`DesktopBuild`, and since BP-06 `PhoneBuild`) and keeps its own state
   otherwise (the tests). `requestOpen` is "Open Step 4" in Details: the List opens the step's window, the way a double click on
   the tile does.

   BP-07 (BP README Decision 13): it also says whether the Map shows (`mapShown`), which `StepsList` reports, so the side column
   holds Details alone beside the Map.

   BP-06 (BP README Decision 11): it also holds the What you need row picked (`pick`, `needKey(row)`). A step and a row never both
   lead: picking one lets go of the other.

   THE POST. It also holds whether the reader hid the post, for this visit only: nothing is stored, and the post is open when the page
   loads. It is a context of its own (`useReaderPost`), so a press draws the post and the build's head again and never the List. The post
   hides whole only while Show post is there to bring it back (`drawsShow`); without it `PostGroup` folds to its bar. `PostMotion`
   plays the change. */

import { createContext, useCallback, useContext, useId, useMemo, useRef, useState, type ReactNode } from "react";

import { motionOn } from "../compose/listMotion";
import { PostMotion, type PostParts } from "./postMotion";

export interface ReaderSelection {
  selectedId: string | null;
  select: (id: string | null) => void;
  /** Details asked for the step's window; `n` changes on every ask. */
  request: { id: string; n: number } | null;
  requestOpen: (id: string) => void;
  /** BP-06: the What you need row picked, by `needKey` ("harness:Claude Code"), or none. */
  pick: string | null;
  setPick: (key: string | null) => void;
  /** BP-07: the Map shows in place of the List. */
  mapShown: boolean;
  setMapShown: (shown: boolean) => void;
}

const Context = createContext<ReaderSelection | null>(null);

export interface ReaderPost {
  /** The reader hid the post. */
  hidden: boolean;
  setHidden: (hidden: boolean) => void;
  /** Show post is drawn on the page, so the post hides whole. */
  whole: boolean;
  /** Hidden, and out of the page: it has finished leaving. */
  gone: boolean;
  /** Called by what draws Show post while it is on the page; answers with the way to say it has gone. */
  drawsShow: () => () => void;
  /** The ids each button's `aria-controls` and the focus need. */
  groupId: string;
  showId: string;
  parts: PostParts;
}

const PostContext = createContext<ReaderPost | null>(null);

/** Whether the post is hidden, and what brings it back; null where the post group stands alone and keeps its own fold. */
export const useReaderPost = (): ReaderPost | null => useContext(PostContext);

export function ReaderSelectionProvider({ children, postHidden = false }: { children: ReactNode; /** The dev shots start with the post hidden (`?post=fold`). The page itself never passes it. */ postHidden?: boolean }) {
  const [selectedId, setSelected] = useState<string | null>(null);
  const [pick, setPicked] = useState<string | null>(null);
  const [mapShown, setMapShown] = useState(false);
  const [request, setRequest] = useState<{ id: string; n: number } | null>(null);
  const requestOpen = useCallback((id: string) => setRequest((before) => ({ id, n: (before?.n ?? 0) + 1 })), []);
  const select = useCallback((id: string | null) => {
    setSelected(id);
    if (id) setPicked(null);
  }, []);
  const setPick = useCallback((key: string | null) => {
    setPicked(key);
    if (key) setSelected(null);
  }, []);
  const value = useMemo(() => ({ selectedId, select, request, requestOpen, pick, setPick, mapShown, setMapShown }), [selectedId, select, request, requestOpen, pick, setPick, mapShown]);

  const [hidden, setHidden] = useState(postHidden);
  const [gone, setGone] = useState(postHidden);
  const [shows, setShows] = useState(0);
  const whole = shows > 0;
  // `gone` says what `hidden` does, at once, except while the post is on its way out: then the motion says when.
  if (gone !== hidden && !(hidden && whole && motionOn())) setGone(hidden);
  const onGone = useCallback(() => setGone(true), []);
  const drawsShow = useCallback(() => {
    setShows((n) => n + 1);
    return () => setShows((n) => n - 1);
  }, []);
  const id = useId();
  const groupId = `${id}post`;
  const showId = `${id}show-post`;
  const place = useRef<HTMLDivElement | null>(null);
  const group = useRef<HTMLElement | null>(null);
  const head = useRef<HTMLButtonElement | null>(null);
  const bar = useRef<HTMLDivElement | null>(null);
  const parts = useMemo<PostParts>(() => ({ place, group, head, bar }), []);
  const post = useMemo<ReaderPost>(() => ({ hidden, setHidden, whole, gone, drawsShow, groupId, showId, parts }), [hidden, whole, gone, drawsShow, groupId, showId, parts]);
  return (
    <Context.Provider value={value}>
      <PostContext.Provider value={post}>
        <PostMotion hidden={hidden} gone={gone} whole={whole} parts={parts} showId={showId} onGone={onGone}>
          {children}
        </PostMotion>
      </PostContext.Provider>
    </Context.Provider>
  );
}

/** The shared selection, or null where the List keeps its own. */
export const useSharedSelection = (): ReaderSelection | null => useContext(Context);

/** BP-06: whether a What you need row is lit: it is the row picked, or it is used by the step selected. */
export function rowLit(selection: Pick<ReaderSelection, "pick" | "selectedId"> | null, key: string, ids: readonly string[] | undefined): boolean {
  if (!selection) return false;
  return selection.pick === key || Boolean(selection.selectedId && ids?.includes(selection.selectedId));
}
