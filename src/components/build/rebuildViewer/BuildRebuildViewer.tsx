// BuildRebuildViewer: the rebuild viewer on a rebuild named by its address (VW-06). It reads the two builds through the reads the pages
// already share. A rebuild with nothing to walk (its original is no longer public, or it changed no step) opens nothing: the press goes
// where its link always went.

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";

import { buildRecordQuery, useBuildReader } from "@/components/build/useBuildReader";
import { useNodeTypes } from "@/hooks/useNodeType";
import { getBuild } from "@/lib/build/builds";
import { rebuildReadingOf } from "@/lib/build/rebuildItems";
import type { NodeType } from "@/lib/build/types";
import { buildPieceDirectory } from "@/pages/site/build/commentPieces";

import { RebuildViewer } from "./RebuildViewer";

const NO_TYPES: readonly NodeType[] = [];

export function BuildRebuildViewer({ slug, returnTo, onClose, onNone }: { /** The rebuild's. */ slug: string; returnTo: HTMLElement | null; onClose: () => void; onNone: () => void }) {
  const queryClient = useQueryClient();
  const { state, view } = useBuildReader(slug);
  const read = useQuery(buildRecordQuery(queryClient, slug));
  const rebuild = read.data ?? null;
  const parent = rebuild?.build.parent_build_id ?? null;
  const original = useQuery({ queryKey: ["build", "getBuild", parent], queryFn: () => getBuild(parent as string), enabled: Boolean(parent), staleTime: 300_000, refetchOnWindowFocus: false, retry: false });
  const source = original.data ?? null;
  const known = useNodeTypes(source?.nodeTypes.length ? source.nodeTypes : (rebuild?.nodeTypes ?? NO_TYPES));
  const reading = useMemo(() => (source && rebuild ? rebuildReadingOf({ ...source, nodeTypes: [...known] }, { ...rebuild, nodeTypes: [...known] }) : null), [source, rebuild, known]);
  const pieces = useMemo(
    () => (view && rebuild ? buildPieceDirectory({ steps: view.steps, groups: view.map.groups ?? [], making: view.making, build: { id: rebuild.build.id, title: rebuild.build.title, slug }, files: view.map.files, outputs: view.map.outputs, made: view.made, built: view.built, setup: view.setup }) : null),
    [view, rebuild, slug],
  );
  const settled = state === "missing" || state === "failed" || (state !== "loading" && (!parent || original.isError || (original.isSuccess && !source)));
  const none = settled || reading?.items.length === 0;
  useEffect(() => {
    if (none) onNone();
  }, [none, onNone]);
  if (none || !source || !rebuild || !reading) return null;
  return <RebuildViewer source={source} rebuild={rebuild} reading={reading} pieces={pieces} returnTo={returnTo} onClose={onClose} />;
}

export default BuildRebuildViewer;
