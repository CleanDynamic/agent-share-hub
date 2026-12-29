/* RE-13: making a build from its own page. `useMaking` is the page's: what they are part way through here, and how it starts. While it
   is open, `MakingProvider` holds the step they are on, so moving from step to step draws the viewer and never the page under it.

   Signed in it is kept in builds you're making (RE-12). Signed out, or while the account can't keep it yet, in this browser, and
   signing in moves it across. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { toast } from "sonner";

import { keptVariables, localMakings, onLocalMakings, setLocal, startLocal, type LocalMaking } from "@/lib/making/local";
import { MAKINGS_KEY, isMissingFunction, listMakings, readMaking, readStepCopies, recordStep, setMaking, startMaking, type MakingState, type MakingWhat, type Outcome } from "@/lib/making/makings";
import { moveLocalMakings } from "@/lib/making/moveLocal";
import { asksOf, nextUndone, pageMaking } from "@/lib/making/pageSteps";
import type { NodeTree } from "@/lib/build/types";

import { FollowContext, type Follow, type FollowStep } from "./followContext";
import { MAKE_COPY } from "./makeModel";

export interface MakingBuild {
  id: string;
  slug: string;
}

export interface MakingOpen {
  /** The one in their account; null, the one in this browser. */
  id: string | null;
  what: MakingWhat;
  key: string | null;
  /** The step it opens on. */
  stepId: string;
  /** Goes up each time it is opened. */
  n: number;
}

/** What they are part way through here, for the page's own line. */
export interface MakingNow {
  id: string | null;
  what: MakingWhat;
  key: string | null;
  /** Its number on the page. */
  number: number;
  stepId: string;
  name: string | null;
}

export interface MakingPage {
  build: MakingBuild | null;
  tree: readonly NodeTree[];
  making: unknown;
  userId: string | null;
  /** A posted build: a draft can't be made from. */
  ready: boolean;
}

export interface MakingOnPage {
  now: MakingNow | null;
  open: MakingOpen | null;
  start: (what?: MakingWhat, key?: string | null) => Promise<void>;
  /** The one Library's Carry on named. */
  resume: (id: string) => Promise<void>;
  close: () => void;
}

const NONE: readonly LocalMaking[] = [];
const codeOf = (error: unknown): string | undefined => ((error as { cause?: { code?: string } } | null)?.cause ?? (error as { code?: string } | null))?.code;

export function useMaking({ build, tree, making, userId, ready }: MakingPage): MakingOnPage {
  const qc = useQueryClient();
  const [open, setOpen] = useState<MakingOpen | null>(null);
  const opened = useRef(0);
  const buildId = build?.id ?? null;

  /* What is in this browser. While one is open the page keeps what it had: only the viewer moves. */
  const seen = useRef<readonly LocalMaking[]>(NONE);
  const isOpen = useRef(false);
  isOpen.current = open !== null;
  const here = useSyncExternalStore(onLocalMakings, () => (isOpen.current ? seen.current : (seen.current = localMakings())), () => NONE);

  const key = useMemo(() => [MAKINGS_KEY, userId] as const, [userId]);
  const list = useQuery({ queryKey: key, queryFn: listMakings, enabled: Boolean(userId && ready), staleTime: 60_000, refetchOnWindowFocus: false, notifyOnChangeProps: ["data"] });

  useEffect(() => {
    if (!userId || !ready || localMakings().length === 0) return;
    void moveLocalMakings().then((moved) => {
      if (moved === 0) return;
      void qc.invalidateQueries({ queryKey: [MAKINGS_KEY] });
      toast(MAKE_COPY.moved);
    });
  }, [userId, ready, qc]);

  const now = useMemo<MakingNow | null>(() => {
    if (!ready || !buildId) return null;
    const row = userId ? list.data?.find((one) => one.build_id === buildId && one.state === "making") : undefined;
    const local = row ? undefined : here.find((one) => one.buildId === buildId && one.state === "making");
    const it = row ? { id: row.id, what: row.what, key: row.what_key } : local ? { id: null, what: local.what, key: local.key } : null;
    const page = it && pageMaking(tree, making, it.what, it.key);
    if (!it || !page) return null;
    const step = (row ? page.steps[row.on_step - 1] : page.steps.find((one) => one.stepId === local?.onStep)) ?? page.steps[0];
    return { ...it, number: step.number, stepId: step.stepId, name: page.name };
  }, [ready, buildId, userId, list.data, here, tree, making]);

  const show = useCallback((it: Pick<MakingOpen, "id" | "what" | "key" | "stepId">) => {
    opened.current += 1;
    setOpen({ ...it, n: opened.current });
  }, []);
  const showState = useCallback((state: MakingState) => {
    qc.setQueryData([MAKINGS_KEY, userId, state.id], state);
    show({ id: state.id, what: state.what, key: state.what_key, stepId: state.steps[state.on_step - 1]?.step_id ?? state.steps[0]?.step_id ?? "" });
  }, [qc, userId, show]);

  const start = useCallback(async (what: MakingWhat = "build", asked: string | null = null) => {
    if (!build) return;
    const page = pageMaking(tree, making, what, asked);
    if (!page) return void toast.error(MAKE_COPY.couldntStart);
    if (userId) {
      try {
        // Known already on most pages. Null: its functions aren't there yet.
        if ((await qc.fetchQuery({ queryKey: key, queryFn: listMakings, staleTime: 60_000 })) !== null) {
          const row = await startMaking(build.id, page.what, page.key);
          return showState(await readMaking(row.id));
        }
      } catch (error) {
        if (!isMissingFunction((error as { cause?: unknown }).cause)) return void toast.error(codeOf(error) === "BGOPN" ? MAKE_COPY.fifty : MAKE_COPY.couldntStart);
      }
    }
    const local = startLocal({ buildId: build.id, slug: build.slug, what: page.what, key: page.key }, page.steps[0].stepId);
    show({ id: null, what: page.what, key: page.key, stepId: page.steps.some((step) => step.stepId === local.onStep) ? (local.onStep as string) : page.steps[0].stepId });
  }, [build, tree, making, userId, qc, key, show, showState]);

  const resume = useCallback(async (id: string) => {
    try {
      const state = await readMaking(id);
      if (state.build_id === buildId) showState(state);
    } catch {
      toast.error(MAKE_COPY.couldntOpen);
    }
  }, [buildId, showState]);

  const close = useCallback(() => {
    setOpen(null);
    if (userId) void qc.invalidateQueries({ queryKey: [MAKINGS_KEY, userId] });
  }, [qc, userId]);

  return { now, open, start, resume, close };
}

export interface MakingProviderProps {
  page: MakingPage;
  open: MakingOpen | null;
  onHelp: (stepId: string) => void;
  onSignIn: () => void;
  /** The making's id, or null for one kept in this browser. */
  onPost: (id: string | null) => void;
  children: ReactNode;
}

/** Always the same element round the page, open or not, so opening one draws nothing again. */
export function MakingProvider({ children, ...props }: MakingProviderProps) {
  return <FollowContext.Provider value={useFollowing(props)}>{children}</FollowContext.Provider>;
}

function useFollowing({ page, open, onHelp, onSignIn, onPost }: Omit<MakingProviderProps, "children">): Follow | null {
  const { build, tree, making, userId } = page;
  const qc = useQueryClient();
  const id = open?.id ?? null;
  const stateKey = useMemo(() => [MAKINGS_KEY, userId, id] as const, [userId, id]);
  const state = useQuery({ queryKey: stateKey, queryFn: () => readMaking(id as string), enabled: id !== null, staleTime: Infinity, refetchOnWindowFocus: false }).data;
  const locals = useSyncExternalStore(onLocalMakings, () => (open && id === null ? localMakings() : NONE), () => NONE);
  const local = open && id === null ? locals.find((one) => one.buildId === build?.id && one.what === open.what && one.key === open.key) : undefined;
  /* What the page holds of it: the words in a browser's own, and what the variables are for in either. */
  const live = useMemo(() => (open ? pageMaking(tree, making, open.what, open.key) : null), [open, tree, making]);
  const asks = useMemo(() => (live ? asksOf(live.steps) : []), [live]);

  const steps = useMemo<FollowStep[]>(() => {
    if (id !== null) return (state?.steps ?? []).map((step) => ({ at: step.at, number: step.number, stepId: step.step_id, type: step.type, title: step.title ?? "", done: step.done, outcome: step.outcome, got: step.got, wentOn: step.went_on }));
    return (live?.steps ?? []).map((step) => {
      const said = local?.steps[step.stepId];
      return { at: step.at, number: step.number, stepId: step.stepId, type: step.type, title: step.title, done: said?.done === true, outcome: said?.outcome ?? null, got: said?.got ?? null, wentOn: said?.wentOn === true };
    });
  }, [id, state, live, local]);

  const [at, setAt] = useState(1);
  const [moves, setMoves] = useState(0);
  const [away, setAway] = useState(false);
  const [finished, setFinished] = useState(false);
  const [asked, setAsked] = useState(false);
  /** What they typed, with what is never kept. */
  const [typed, setTyped] = useState<Record<string, string>>({});
  const shown = useRef(0);
  if (open && shown.current !== open.n && steps.length > 0) {
    // Another was opened: where it opens is where they are.
    shown.current = open.n;
    setAt(steps.find((step) => step.stepId === open.stepId)?.at ?? 1);
    setAway(false);
    setFinished(false);
    setAsked(false);
  }

  const step = steps.find((one) => one.at === at) ?? steps[0];
  const copy = useQuery({
    queryKey: [MAKINGS_KEY, userId, id, "copy", at],
    queryFn: async () => (await readStepCopies(id as string, [at]))[0]?.step ?? null,
    enabled: id !== null && !away && steps.length > 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const onPage = live?.steps.find((one) => one.stepId === step?.stepId)?.step;

  /* Read by the actions, which stay the same from draw to draw. */
  const now = useRef({ steps, at, build, open });
  now.current = { steps, at, build, open };

  const goTo = useCallback((to: number) => {
    setAt(to);
    setAway(false);
    setMoves((n) => n + 1);
  }, []);

  const write = useCallback(async (patch: Partial<FollowStep>, call: (id: string, at: number) => Promise<unknown>) => {
    const { steps: all, at: on, build: of, open: it } = now.current;
    const mine = all.find((one) => one.at === on);
    if (!mine || !it || !of) return;
    const after = all.map((one) => (one.at === on ? { ...one, ...patch } : one));
    const next = after[on - 1]?.done ? nextUndone(after, on) : on;
    const over = next === null;
    if (it.id === null) {
      setLocal({ buildId: of.id, what: it.what, key: it.key }, {
        step: { id: mine.stepId, done: patch.done, outcome: patch.outcome ?? undefined, got: patch.got ?? undefined, wentOn: patch.wentOn },
        onStep: all.find((one) => one.at === (next ?? on))?.stepId ?? mine.stepId,
        state: over ? "finished" : "making",
      });
    } else {
      qc.setQueryData<MakingState>(stateKey, (was) => was && {
        ...was,
        state: over ? "finished" : "making",
        on_step: next ?? on,
        steps: was.steps.map((one) => (one.at === on ? { ...one, done: after[on - 1].done, outcome: after[on - 1].outcome, got: after[on - 1].got, went_on: after[on - 1].wentOn } : one)),
      });
    }
    if (over) setFinished(true);
    else if (next !== on) goTo(next);
    if (it.id !== null) {
      try {
        await call(it.id, on);
      } catch {
        // Nothing is said to be kept that isn't: back to the step, as the account has it.
        toast.error(MAKE_COPY.couldntSave);
        await qc.invalidateQueries({ queryKey: stateKey, exact: true });
        setFinished(false);
        goTo(on);
      }
    }
  }, [qc, stateKey, goTo]);

  const kept = id !== null ? (state?.variables ?? null) : (local?.variables ?? null);
  const values = useMemo(() => ({ ...(kept ?? {}), ...typed }), [kept, typed]);
  const fill = useCallback((next: Record<string, string>) => {
    const { build: of, open: it } = now.current;
    setTyped(next);
    setAsked(true);
    if (!of || !it) return;
    if (it.id === null) return setLocal({ buildId: of.id, what: it.what, key: it.key }, { variables: next });
    // An emptied one is sent empty, which takes it out.
    const saved = { ...Object.fromEntries(Object.keys(next).map((name) => [name, ""])), ...keptVariables(next) };
    void setMaking(it.id, { variables: saved }).then(
      (row) => qc.setQueryData<MakingState>(stateKey, (was) => was && { ...was, variables: row.variables }),
      () => toast.error(MAKE_COPY.couldntSave),
    );
  }, [qc, stateKey]);

  const done = useCallback(() => void write({ done: true }, (making_, on) => recordStep(making_, on, { done: true })), [write]);
  const said = useCallback((outcome: Outcome, got: string) => void write({ done: outcome !== "not_as_expected", outcome, got: got.trim() || null, wentOn: false }, (making_, on) => recordStep(making_, on, { outcome, got })), [write]);
  const goOn = useCallback(() => void write({ done: true, wentOn: true }, (making_, on) => recordStep(making_, on, { goOn: true })), [write]);
  const look = useCallback((stepId: string | null) => {
    const found = now.current.steps.find((one) => one.stepId === stepId);
    setAway(!found);
    if (found) setAt(found.at);
  }, []);
  const help = useCallback(() => {
    const on = now.current.steps.find((one) => one.at === now.current.at);
    if (on) onHelp(on.stepId);
  }, [onHelp]);

  return useMemo<Follow | null>(() => {
    if (!open || !build || !step) return null;
    return {
      whole: open.what === "build",
      of: steps.length,
      step,
      away,
      copy: id === null ? onPage : (copy.data ?? (copy.isPending ? undefined : onPage)),
      asks,
      values,
      asksFirst: !asked && asks.length > 0 && Object.keys(values).length === 0 && !steps.some((one) => one.done || one.outcome),
      finished,
      moves,
      kept: id === null ? "browser" : "account",
      slug: build.slug,
      fill, done, said, goOn, goTo, look, help,
      signIn: onSignIn,
      post: () => onPost(id),
    };
  }, [open, build, step, steps, away, id, onPage, copy.data, copy.isPending, asks, values, asked, finished, moves, fill, done, said, goOn, goTo, look, help, onSignIn, onPost]);
}
