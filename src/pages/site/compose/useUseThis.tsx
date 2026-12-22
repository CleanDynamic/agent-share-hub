/* CS-08: the composer's side of Use this (`/compose/<build id>?use=<comment id>`).

   Reads the suggestion, pairs it with the builder's step (`pairSuggestion`), draws `UseThisPanel` in the strips at the top of the
   Build column, and writes the choice as ONE history step through `track`: the words, model and tool, and `payload.credit`, so Undo
   puts them back like any other edit. Only then is the comment marked used (`markSuggestionUsed`, the builder's own function, a no-op
   until the migration is applied; the credit on the step stands either way). Keep mine writes nothing and leaves the suggestion open. */

import { plainWords } from "@/lib/references/references";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

import { COMMENTS_KEY } from "@/hooks/useBuildComments";
import type { NodeTree } from "@/lib/build";
import type { Step } from "@/lib/build/graph";
import { creditOf } from "@/lib/build/credit";
import { USE_THIS_COPY, attachedIdsOf, creditPayload, liveGroupOf, pairSuggestion, planOf, resultOf, tileVersionsOf, versionsOf, type Choice, type GroupPlan, type Takes } from "@/lib/build/useThis";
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
  const comment = useQuery({ queryKey: ["use-this-comment", wanted], queryFn: () => (parseReplyUseId(wanted) ? replySuggestionAsComment(wanted as string) : getComment(wanted as string)), enabled: Boolean(wanted && buildId), staleTime: 0 });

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
    [row, node, versions, place, who, track, take, current, close, queryClient, buildId],
  );

  if (!wanted || comment.isPending) return null;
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
      onChoose={(choice) => void choose(choice)}
      onClose={close}
    />
  );
}
