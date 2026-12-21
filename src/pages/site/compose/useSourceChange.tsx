/* CN-02 H22: the composer's side of "Source changed Step 4" (`/compose/<rebuild id>?step=<node>&source=<node>&from=<source node>`).

   The byline's link opens the rebuild here, on the step (`?step=` selects it), with CS-08's three-way choice in the strips at the
   top of the Build column: the same `UseThisPanel`, with `SOURCE_CHANGE_COPY`'s words. The versions are `sourceVersionsOf`'s: as it
   was when you rebuilt, the source now, yours. Take it (and Take it, keep my edit) write the words and the answer as ONE history step,
   so Undo puts them back; posting then shows "Updated from <source>" in the step's credit. Keep mine writes the answer alone, so the
   byline stays quiet until the source changes the step again. Only the rebuild's builder gets here: it is their composer. */

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

import type { Build, NodeTree } from "@/lib/build";
import type { Step } from "@/lib/build/graph";
import { answerPayload, seenOf, sourceVersionsOf } from "@/lib/build/sourceChanges";
import { readSourceStep } from "@/lib/build/sourceChangesRead";
import { SOURCE_CHANGE_COPY, resultOf, type Choice } from "@/lib/build/useThis";

import { UseThisPanel, type UseThisWords } from "./UseThisPanel";

type Taken = { text?: string; model?: string | null; tool?: string | null };

export interface SourceChangeInput {
  build: Pick<Build, "id" | "parent_build_id" | "source_title_at_fork" | "created_at"> | null | undefined;
  tree: NodeTree[];
  steps: readonly Step[];
  phone: boolean;
  track: <T>(sentence: string, task: () => Promise<T>) => Promise<T>;
  take: (id: string, words: Taken | null, answer: Record<string, unknown>) => Promise<void>;
  current: () => NodeTree[];
}

const flatSteps = (steps: readonly Step[]): Step[] => steps.flatMap((step) => [step, ...flatSteps(step.children)]);
const flatTree = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flatTree(node.children ?? [])]);

/** The source's words for the panel. */
export function sourceChangeWords(source: string, place: string): UseThisWords {
  return {
    line: SOURCE_CHANGE_COPY.line(source, place),
    was: SOURCE_CHANGE_COPY.was,
    incoming: SOURCE_CHANGE_COPY.now(source),
    now: SOURCE_CHANGE_COPY.yours,
    labels: { use: SOURCE_CHANGE_COPY.only, both: SOURCE_CHANGE_COPY.both, only: SOURCE_CHANGE_COPY.only, mine: SOURCE_CHANGE_COPY.keepMine },
    keepMine: SOURCE_CHANGE_COPY.keepMine,
    after: null,
    gone: SOURCE_CHANGE_COPY.gone,
  };
}

export function useSourceChange({ build, tree, steps, phone, track, take, current }: SourceChangeInput): ReactNode {
  const [params, setParams] = useSearchParams();
  const wanted = params.get("source");
  const from = params.get("from");
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const rebuilt = Boolean(build?.parent_build_id);
  const sourceStep = useQuery({ queryKey: ["build", "readSourceStep", from], queryFn: () => readSourceStep(from as string), enabled: Boolean(wanted && from && rebuilt), staleTime: 0 });

  const close = useCallback(() => {
    const next = new URLSearchParams(params);
    next.delete("source");
    next.delete("from");
    setParams(next, { replace: true });
  }, [params, setParams]);

  const yours = wanted ? (flatTree(tree).find((node) => node.id === wanted) ?? null) : null;
  const now = sourceStep.data && sourceStep.data.build_id === build?.parent_build_id ? sourceStep.data : null;
  const versions = yours && now ? sourceVersionsOf(now, yours) : null;
  const step = yours ? flatSteps(steps).find((candidate) => candidate.id === yours.id) : null;
  const place = step ? `Step ${step.number}` : null;
  const source = build?.source_title_at_fork?.trim() || "The source";

  const choose = useCallback(
    async (choice: Choice) => {
      if (!yours || !now || !place) return;
      /* Nothing to remember without the source's version: the answer would not keep the link quiet. Close as Keep mine does. */
      const version = now.version;
      const words = versions ? resultOf(versions, choice) : null;
      setBusy(true);
      setFailed(null);
      try {
        const answer = version ? answerPayload(version, words ? { source, at: new Date().toISOString() } : null) : {};
        if (words) await track(SOURCE_CHANGE_COPY.took(source, place), () => take(yours.id, words, answer));
        else if (version) await take(yours.id, null, answer);
        const written = flatTree(current()).find((node) => node.id === yours.id);
        if (version && (!written || seenOf(written) !== version)) {
          setFailed(SOURCE_CHANGE_COPY.failed);
          return;
        }
        await queryClient.invalidateQueries({ queryKey: ["build"] });
        close();
      } finally {
        setBusy(false);
      }
    },
    [yours, now, place, versions, source, track, take, current, queryClient, close],
  );

  if (!wanted || !rebuilt || sourceStep.isPending) return null;
  return (
    <UseThisPanel
      versions={versions}
      place={versions ? place : null}
      badge={step ? String(step.number) : "·"}
      who=""
      suggestedAt={build?.created_at ?? undefined}
      note={failed}
      busy={busy}
      phone={phone}
      words={sourceChangeWords(source, place ?? "")}
      onChoose={(choice) => void choose(choice)}
      onClose={() => (versions ? void choose("mine") : close())}
    />
  );
}
