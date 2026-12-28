// ResultViewer: the build's Result, running, full screen (VW-04). There is one item, so there is no counter and nothing to move to.
//
// It is the build's: its title, its Rebuild and Save, and its comments.

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";

import { LINK_COPIED, LINK_FAILED } from "@/components/build/PieceMenu";
import { PIECE_MENU_COPY } from "@/components/build/pieceMenuModel";
import { buildPanelActions, buildPills } from "@/components/post/media/useViewerActions";
import { metaLine } from "@/components/post/media/viewerCopy";
import type { ViewerAction } from "@/components/post/media/viewerItem";
import { LIVE_RESULT } from "@/components/post/media/viewerRecipe";
import { pieceAddress } from "@/lib/build/addresses";
import { resultTitleSaysIt } from "@/lib/build/graph";
import { liveLinkOf } from "@/lib/build/liveResult";
import { getMediaForBuild } from "@/lib/build/media";
import type { ReaderResult } from "@/lib/build/readerSteps";
import { copyText } from "@/lib/connect/copyText";

import { PieceViewer } from "../pieceViewer/PieceViewer";
import { useBuildActs } from "../pieceViewer/useBuildActs";
import type { StepViewerSource, StepViewerView } from "../stepViewer/stepViewerSource";
import { LiveStage } from "./LiveStage";
import { RESULT_VIEWER_COPY as COPY } from "./resultViewerCopy";

export interface ResultViewerProps {
  source: StepViewerSource;
  view: Pick<StepViewerView, "steps" | "results">;
  /** The result pressed. */
  openId: string;
  returnTo: HTMLElement | null;
  onClose: () => void;
  onClosed?: () => void;
  onStep?: (id: string, from: HTMLElement) => void;
}

const NO_STEP = () => null;

export function ResultViewer({ source, view, openId, returnTo, onClose, onClosed, onStep }: ResultViewerProps) {
  const { build } = source;
  const result: ReaderResult | undefined = view.results.find((one) => one.id === openId);
  const link = liveLinkOf(result);
  const pictureId = result?.facts.mediaIds[0] ?? null;
  const media = useQuery({ queryKey: ["build", "getMediaForBuild", build.id], queryFn: () => getMediaForBuild(build.id), staleTime: 60_000, refetchOnWindowFocus: false, retry: false, enabled: pictureId !== null });
  const acts = useBuildActs(source, returnTo);
  const none = !link;
  useEffect(() => {
    if (none) onClose();
  }, [none, onClose]);
  if (!result || !link) return null;

  const row = media.data?.find((one) => one.id === pictureId);
  const picture = row ? (row.kind === "video" ? (row.poster_path ? ({ bucket: row.bucket, path: row.poster_path, kind: "image" } as const) : null) : { bucket: row.bucket, path: row.path, kind: row.kind }) : null;
  const step = result.from ? view.steps.find((entry) => entry.step.number === result.from)?.step.id : undefined;
  const title = build.title?.trim() || link.host;
  const words = result.title === "Result" || resultTitleSaysIt(result.title, result.facts) ? null : result.title;
  const open: ViewerAction = { key: "result-open", label: COPY.open, icon: "expand", onPress: () => void window.open(link.url, "_blank", "noopener,noreferrer") };
  const copyLink: ViewerAction = {
    key: "result-copy-link",
    label: PIECE_MENU_COPY.copyLink,
    icon: "link",
    onPress: () => void copyText(`${window.location.origin}${pieceAddress(build.slug, { kind: "node", id: result.id })}`).then((done) => (done ? toast(LINK_COPIED) : toast.error(LINK_FAILED))),
  };
  const only = (list: readonly ViewerAction[], key: string) => list.filter((action) => action.key === key);
  const panel = buildPanelActions(acts);
  return (
    <PieceViewer
      source={source}
      name="result"
      ids={[result.id]}
      index={0}
      onIndex={() => undefined}
      onClose={onClose}
      onClosed={onClosed}
      returnTo={returnTo}
      title={title}
      labels={COPY}
      describe={() => ({
        context: { badge: result.from, words: COPY.context(result.from), to: step && onStep ? { href: pieceAddress(build.slug, { kind: "node", id: step }) ?? "", onGo: (from) => onStep(step, from) } : undefined },
        title,
        meta: metaLine([COPY.live, link.host]),
        story: words ? { text: <p style={{ margin: 0, overflowWrap: "anywhere" }}>{words}</p> } : undefined,
      })}
      stepOf={NO_STEP}
      panelActions={[open, ...(build.published ? [copyLink] : []), ...only(panel, "viewer-rebuild"), ...only(panel, "viewer-save")]}
      pills={(_at, onComment) => {
        const pills = buildPills(acts, onComment);
        return [...only(pills, "viewer-comment"), ...only(pills, "viewer-rebuild"), open, ...only(pills, "viewer-save")];
      }}
      roomOf={() => ({ side: LIVE_RESULT.stageSide, end: LIVE_RESULT.stageEnd, phoneSide: 0 })}
      stage={(_at, { phone }) => <LiveStage key={link.url} url={link.url} name={title} picture={picture} phone={phone} />}
    />
  );
}

export default ResultViewer;
