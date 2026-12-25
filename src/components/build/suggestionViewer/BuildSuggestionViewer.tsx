// BuildSuggestionViewer: the suggestion viewer on a build named by its address (VW-02). It reads the build and its comments through the
// reads the page already shares, so on the build page nothing is asked for twice, and opens once the suggestion pressed is among them.
// One that is not there says so and opens nothing.

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { useBuildReader } from "@/components/build/useBuildReader";
import { useCommentPages } from "@/hooks/useBuildComments";
import { suggestionItemsOf, suggestionOn } from "@/lib/build/suggestionViewer";
import { buildPieceDirectory } from "@/pages/site/build/commentPieces";

import { SuggestionViewer } from "./SuggestionViewer";
import { SUGGESTION_VIEWER_COPY } from "./suggestionViewerCopy";

/** The suggestion pressed, or the steps whose count was. */
export type SuggestionTarget = { comment: string } | { steps: readonly string[] };

export function BuildSuggestionViewer({ slug, target, returnTo, onClose }: { slug: string; target: SuggestionTarget; returnTo: HTMLElement | null; onClose: () => void }) {
  const { state, view, published, build, tree } = useBuildReader(slug);
  const pages = useCommentPages(build?.id ?? "", Boolean(build) && published);
  const { data, hasNextPage, isFetchingNextPage, isError, fetchNextPage } = pages;
  /* The items are the whole build's, and a suggestion may be on any page. */
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && !isError) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, isError, fetchNextPage]);

  const rows = useMemo(() => data?.pages.flatMap((page) => page.rows) ?? [], [data]);
  const items = useMemo(() => (tree ? suggestionItemsOf(rows, tree) : []), [rows, tree]);
  const pieces = useMemo(
    () => (view && build ? buildPieceDirectory({ steps: view.steps, groups: view.map.groups ?? [], making: view.making, build: { id: build.id, title: build.title, slug }, files: view.map.files, outputs: view.map.outputs, made: view.made, built: view.built, setup: view.setup }) : null),
    [view, build, slug],
  );
  const wanted = "comment" in target ? target.comment : suggestionOn(rows, target.steps);
  /* Once found it stays open on what it holds: the first of a step's suggestions may be another after this one is used. */
  const [openId, setOpenId] = useState<string | null>(null);
  if (openId === null && wanted && items.some((item) => item.id === wanted)) setOpenId(wanted);

  const failed = state === "failed" || isError;
  const read = state !== "loading" && (!build || !published || (data !== undefined && !hasNextPage));
  const none = openId === null ? failed || read : items.length === 0;
  useEffect(() => {
    if (!none) return;
    toast(failed ? SUGGESTION_VIEWER_COPY.failed : SUGGESTION_VIEWER_COPY.gone);
    onClose();
  }, [none, failed, onClose]);

  if (!build || openId === null || items.length === 0) return null;
  return <SuggestionViewer build={{ id: build.id, slug, builderId: build.builderId }} items={items} pieces={pieces} openId={openId} returnTo={returnTo} onClose={onClose} />;
}

export default BuildSuggestionViewer;
