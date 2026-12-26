/* RP-09: a step that is edited while the window is open on it. The window asks for the step's version, one small read, when the reader comes
   back to the page and every so often while they are on it; a new version reads the build again. The tile then shows the step as it is, and the
   window says so once anything a reader would call the step has changed. Nothing that was written is touched. */

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { BuildReading } from "@/components/build/useBuildReader";
import { readStepVersion } from "@/lib/reposts/stepVersion";

import { copiesDiffer, copyNow, hasStep } from "./changedStep";

const EVERY = 20_000;

export interface StepWatch {
  /** It isn't the step the window first showed. */
  changed: boolean;
  /** The build doesn't have it any more, so there is nothing to repost. */
  gone: boolean;
}

export function useStepWatch(stepId: string | null, slug: string | null, reading: BuildReading): StepWatch {
  const queryClient = useQueryClient();
  const { data: version } = useQuery({ queryKey: ["reposts", "stepVersion", stepId], queryFn: () => readStepVersion(stepId as string), enabled: stepId !== null && slug !== null, refetchInterval: EVERY, refetchIntervalInBackground: false, refetchOnWindowFocus: "always", staleTime: 0, gcTime: 0, retry: false });
  const [changed, setChanged] = useState<string | null>(null);
  const first = useRef<{ id: string; copy: unknown } | null>(null);
  const known = useRef<{ id: string; version: string } | null>(null);

  useEffect(() => {
    if (!stepId || typeof version !== "string") return;
    const was = known.current;
    known.current = { id: stepId, version };
    if (was?.id === stepId && was.version !== version) void queryClient.invalidateQueries({ queryKey: ["build", "getBuildBySlug", slug] });
  }, [stepId, slug, version, queryClient]);

  useEffect(() => {
    const copy = stepId ? copyNow(reading, stepId) : null;
    if (!stepId || !copy) return;
    if (first.current?.id !== stepId) first.current = { id: stepId, copy };
    else if (copiesDiffer(first.current.copy, copy, stepId)) {
      first.current = { id: stepId, copy };
      setChanged(stepId);
    }
  }, [stepId, reading]);

  return { changed: stepId !== null && changed === stepId, gone: stepId !== null && slug !== null && hasStep(reading, stepId) === false };
}
