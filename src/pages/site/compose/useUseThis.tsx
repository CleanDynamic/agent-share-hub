/* CS-08: the composer's side of Use this (`/compose/<build id>?use=<comment id>`).

   Reads the suggestion, pairs it with the builder's step (`pairSuggestion`), draws `UseThisPanel` in the strips at the top of the
   Build column, and writes the choice as ONE history step through `track`: the words, model and tool, and `payload.credit`, so Undo
   puts them back like any other edit. Only then is the comment marked used (`markSuggestionUsed`, the builder's own function, a no-op
   until the migration is applied; the credit on the step stands either way). Keep mine writes nothing and leaves the suggestion open.

   VW-02: the suggestion viewer has asked already, so it sends the choice along (`carriedChoice`, in the history entry's state and never
   in the address). It is made once, as if pressed here, and the panel is not drawn. When the step changed on the way and the choice is no
   longer one of `choicesOf`'s, or the write fails, the panel is drawn as it always was. */

import { plainWords } from "@/lib/references/references";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useSearchParams } from "react-router-dom";

import { COMMENTS_KEY } from "@/hooks/useBuildComments";
import type { NodeTree } from "@/lib/build";
import type { Step } from "@/lib/build/graph";
import { creditOf } from "@/lib/build/credit";
import { USE_THIS_COPY, attachedIdsOf, carriedChoice, choicesOf, creditPayload, liveGroupOf, pairSuggestion, planOf, resultOf, tileVersionsOf, versionsOf, type Choice, type GroupPlan, type Takes } from "@/lib/build/useThis";
import { STEP_USE_COPY, parseStepUseId, readStepToUse, stepUseCredit, stepUseWords } from "@/lib/build/stepUse";
import { parseReplyUseId, markReplySuggestionUsed, replySuggestionAsComment } from "@/lib/openbuilds/pieceState";
import { getComment, markSuggestionUsed } from "@/lib/social";

import { UseThisPanel } from "./UseThisPanel";

export interface UseThisInput {
  buildId: string | undefined;
  tree: NodeTree[];
  steps: readonly Step[];
  phone: boolean;
  /** The composer's history step: the write and its Undo sentence. */
  track: <T>(sentence: string, task: () => Promise<T>) => Promise<T>;
  take: (id: string, words: { text?: string; model?: string | null; tool?: string | null }, credit: Record<string, unknown>) => Promise<void>;
  /** SW-03a P2: what was taken of a suggestion to a group, in one write the history step wraps. */
  takeGroup: (id: string, plan: GroupPlan, credit: Record<string, unknown>) => Promise<void>;
  /** The step's number as the list shows it, found in `steps`. */
  current: () => NodeTree[];
}

const flatSteps = (steps: readonly Step[]): Step[] => steps.flatMap((step) => [step, ...flatSteps(step.children)]);

export function useUseThis({ buildId, tree, steps, phone, track, take, takeGroup, current }: UseThisInput): ReactNode {
  const [params, setParams] = useSearchParams();
  const wanted = params.get("use");
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState<string | null>(null);
  /* SW-03a P2: Take or Leave for each change to the group; Take by default. */
  const [takes, setTakes] = useState<Takes>({});
  /* CN-12: Use this on Compare names a step of another build, in a suggestion's shape. */
  const ofStep = parseStepUseId(wanted) !== null;
  const other = useQuery({ queryKey: ["use-this-step", wanted], queryFn: () => readStepToUse(wanted as string, buildId as string, tree), enabled: Boolean(ofStep && buildId && tree.length > 0), staleTime: Infinity });
  const suggested = useQuery({ queryKey: ["use-this-comment", wanted], queryFn: () => (parseReplyUseId(wanted) ? replySuggestionAsComment(wanted as string) : getComment(wanted as string)), enabled: Boolean(wanted && buildId && !ofStep), staleTime: 0 });
  const comment = ofStep ? { data: other.data?.comment ?? null, isPending: other.isPending } : suggested;

  const close = useCallback(() => {
    const next = new URLSearchParams(params);
    next.delete("use");
    setParams(next, { replace: true });
  }, [params, setParams]);

  const row = comment.data && comment.data.buildId === buildId && comment.data.workKind === "suggestion" && !comment.data.deletedAt ? comment.data : null;
  const node = row ? pairSuggestion(row, tree) : null;
  const versions = row && node ? versionsOf(row, node) : null;
  const step = node ? flatSteps(steps).find((candidate) => candidate.id === node.id) : null;
  const place = step ? `Step ${step.number}` : null;
  const who = row?.author?.username || row?.author?.displayName || "someone";
  const inTree = node ? tree.flatMap(function walk(n): NodeTree[] { return [n, ...n.children.flatMap(walk)]; }).find((n) => n.id === node.id) : undefined;
  const live = inTree && step ? liveGroupOf(inTree, tree, String(step.number)) : null;
  const tiles = useMemo(() => (row && live ? tileVersionsOf(row, live) : []), [row, live]);

  /* SW-03a P2: only what was taken, as one history step; the suggestion reads Used once anything was taken. */
  const takeChosen = useCallback(async () => {
    if (!row || !node || !live || !place) return;
    const plan = planOf(versions, tiles, takes, attachedIdsOf(node));
    if (!plan) {
      setGone(USE_THIS_COPY.leftAll);
      return;
    }
    setBusy(true);
    try {
      const credit = creditPayload(row, new Date().toISOString());
      await track(`Used @${who}'s suggestion on ${place}`, () => takeGroup(node.id, plan, credit));
      const after = current().flatMap(function walk(n): NodeTree[] { return [n, ...n.children.flatMap(walk)]; });
      const credited = after.some((n) => creditOf((n.payload ?? {}) as Record<string, unknown>, null)?.commentId === row.id);
      const removed = plan.remove.length > 0 && plan.remove.every((out) => !after.some((n) => n.id === out.id));
      if (!credited && !removed) {
        setGone(USE_THIS_COPY.failed);
        return;
      }
      await (parseReplyUseId(row.id) ? markReplySuggestionUsed(row.id) : markSuggestionUsed(row.id)).catch(() => null);
      await queryClient.invalidateQueries({ queryKey: [COMMENTS_KEY, buildId] });
      await queryClient.invalidateQueries({ queryKey: ["posts", "pieceState"] });
      close();
    } finally {
      setBusy(false);
    }
  }, [row, node, live, place, versions, tiles, takes, who, track, takeGroup, current, close, queryClient, buildId]);

  const choose = useCallback(
    async (choice: Choice) => {
      if (!row || !node || !versions || !place) return;
      const words = resultOf(versions, choice);
      if (!words) return close();
      setBusy(true);
      try {
        const from = ofStep ? other.data : null;
        if (from) {
          await track(STEP_USE_COPY.took(place, from.build), () => take(node.id, words, stepUseCredit(from)));
          return close();
        }
        const usedAt = new Date().toISOString();
        await track(`Used @${who}'s suggestion on ${place}`, () => take(node.id, words, creditPayload(row, usedAt)));
        // The write reports its own failure and resolves either way: only a step that holds this credit is marked used.
        const written = current().flatMap(function walk(n): NodeTree[] { return [n, ...n.children.flatMap(walk)]; }).find((n) => n.id === node.id);
        const kept = written ? creditOf((written.payload ?? {}) as Record<string, unknown>, null) : null;
        if (kept?.commentId !== row.id) {
          setGone(USE_THIS_COPY.failed);
          return;
        }
        await (parseReplyUseId(row.id) ? markReplySuggestionUsed(row.id) : markSuggestionUsed(row.id)).catch(() => null);
        await queryClient.invalidateQueries({ queryKey: [COMMENTS_KEY, buildId] });
        await queryClient.invalidateQueries({ queryKey: ["posts", "pieceState"] });
        close();
      } finally {
        setBusy(false);
      }
    },
    [row, node, versions, place, who, ofStep, other.data, track, take, current, close, queryClient, buildId],
  );

  /* VW-02: the choice the suggestion viewer sent. Read once for this suggestion, and dropped from the entry before it is made, so neither
     Back nor a reload makes it again. */
  const { state } = useLocation();
  const [sent, setSent] = useState<{ comment: string | null; choice: Choice | null }>(() => ({ comment: wanted, choice: carriedChoice(state, wanted) }));
  if (sent.comment !== wanted) setSent({ comment: wanted, choice: carriedChoice(state, wanted) });
  const made = useRef<string | null>(null);
  const [making, setMaking] = useState<string | null>(null);
  const offered = Boolean(sent.choice && versions && tiles.length === 0 && !row?.usedAt && choicesOf(versions).includes(sent.choice));
  useEffect(() => {
    if (!sent.choice || !offered || !place || !wanted || made.current === wanted) return;
    made.current = wanted;
    setMaking(wanted);
    setParams(params, { replace: true });
    void choose(sent.choice);
  }, [sent.choice, offered, place, wanted, params, setParams, choose]);

  if (!wanted || comment.isPending) return null;
  // On its way: the steps are still being read, or the write is.
  if ((offered || making === wanted) && gone === null) return null;
  return (
    <UseThisPanel
      versions={versions}
      tiles={tiles}
      takes={takes}
      onTake={(key, choice) => setTakes((before) => ({ ...before, [key]: choice }))}
      onUseTaken={() => void takeChosen()}
      place={place}
      badge={step ? String(step.number) : "·"}
      who={who}
      suggestedAt={row?.createdAt}
      note={gone ?? (row?.body ? plainWords(row.body) : null)}
      busy={busy}
      phone={phone}
      words={other.data && place ? stepUseWords(place, other.data.build) : undefined}
      onChoose={(choice) => void choose(choice)}
      onClose={close}
    />
  );
}
