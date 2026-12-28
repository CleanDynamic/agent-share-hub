// OutputViewer: everything a build's steps made, full screen, one at a time (VW-03). It opens on the one pressed.
//
// The comments are those of the step that made it: a piece has no conversation of its own.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { ViewerAction, ViewerContext, ViewerItemDescription } from "@/components/post/media/viewerItem";
import { OUTPUT } from "@/components/post/media/viewerRecipe";
import { pieceAddress } from "@/lib/build/addresses";
import { artifactFrameUrl } from "@/lib/build/artifactFrame";
import { getMediaForBuild } from "@/lib/build/media";
import { outputItemsOf, type OutputItem } from "@/lib/build/outputItems";
import { downloadOutput } from "@/lib/build/outputSource";
import type { BuildComment } from "@/lib/social/types";

import { commentPill, usePieceActs } from "../pieceViewer/pieceActions";
import { PieceViewer } from "../pieceViewer/PieceViewer";
import type { StepViewerSource } from "../stepViewer/stepViewerSource";
import { OutputStage } from "./OutputStage";
import { OUTPUT_VIEWER_COPY as COPY, metaOfOutput, nameOfOutput } from "./outputViewerCopy";
import { OutputViewerGoProvider } from "./outputViewerGo";
import { useOutputWords, wordsQuery } from "./useOutputSource";

export interface OutputViewerProps {
  source: StepViewerSource;
  /** The node of the output pressed, or the comment that carries it. */
  openId: string;
  /** That comment, when it was opened from one. */
  comment?: BuildComment | null;
  returnTo: HTMLElement | null;
  onClose: () => void;
  onClosed?: () => void;
  /** Goes to the step that made one. Absent: its place is plain words. */
  onStep?: (id: string, from: HTMLElement) => void;
}

const ROOM: Record<OutputItem["stage"], { side: number; end: number; phoneSide?: number }> = {
  text: { side: OUTPUT.text.stageSide, end: OUTPUT.text.stageEnd },
  html: { side: OUTPUT.html.stageSide, end: OUTPUT.html.stageEnd },
  picture: { side: OUTPUT.picture.stageSide, end: OUTPUT.html.stageEnd, phoneSide: 0 },
  document: { side: OUTPUT.text.stageSide, end: OUTPUT.document.stageEnd },
  audio: { side: OUTPUT.text.stageSide, end: OUTPUT.text.stageEnd },
  video: { side: OUTPUT.video.stageSide, end: OUTPUT.html.stageEnd, phoneSide: 0 },
  file: { side: OUTPUT.text.stageSide, end: OUTPUT.text.stageEnd },
};

export function OutputViewer({ source, openId, comment: openedFrom = null, returnTo, onClose, onClosed, onStep }: OutputViewerProps) {
  const { build, tree } = source;
  const client = useQueryClient();
  const media = useQuery({ queryKey: ["build", "getMediaForBuild", build.id], queryFn: () => getMediaForBuild(build.id), staleTime: 60_000, refetchOnWindowFocus: false, retry: false });
  const [comment, setComment] = useState(openedFrom);
  const items = useMemo(() => outputItemsOf(tree, media.data ?? [], comment), [tree, media.data, comment]);
  const [id, setId] = useState(openId);
  const last = useRef(0);
  const found = items.findIndex((item) => item.id === id);
  const index = found >= 0 ? found : Math.max(0, Math.min(items.length - 1, last.current));
  last.current = index;
  const now = items[index] as OutputItem | undefined;
  const acts = usePieceActs(build);
  const runs = artifactFrameUrl() !== null;
  // Read with the stage: an artifact that holds a key is neither run nor handed on.
  const words = useOutputWords(runs && now?.stage === "html" ? now.source : null);
  const fenced = (item: OutputItem) => item.id === now?.id && item.stage === "html" && words.data?.secret === true;

  /** An output in the comments beside this one is shown here, in place of a second viewer. */
  const goComment = useCallback(
    (slug: string, next: BuildComment) => {
      if (slug !== build.slug) return false;
      setComment(next);
      setId(next.id);
      return true;
    },
    [build.slug],
  );

  /* Its files could not be read, or it has gone: it says so and opens nothing. */
  const none = media.isError || (!media.isPending && !now);
  useEffect(() => {
    if (!none) return;
    toast(media.isError ? COPY.failed : COPY.gone);
    onClose();
  }, [none, media.isError, onClose]);
  if (!now || !media.data) return null;

  const download = async (item: OutputItem) => {
    if (!item.source) return;
    try {
      if (item.stage === "html" && (await client.fetchQuery(wordsQuery(item.source))).secret) return void toast(COPY.cardSecret);
      await downloadOutput(item.source, item.name ?? `output${item.ending ? `.${item.ending}` : ""}`);
    } catch {
      toast.error(COPY.downloadFailed);
    }
  };
  const actsOf = (item: OutputItem) => {
    const { save, share, copyLink } = acts({ id: item.id, kind: item.from === "comment" ? "comment" : "node", name: nameOfOutput(item) });
    const get: ViewerAction[] = item.source && !fenced(item) ? [{ key: "output-download", label: COPY.download, icon: "download", onPress: () => void download(item) }] : [];
    return { get, save, share, copyLink };
  };
  const contextOf = (item: OutputItem): ViewerContext => {
    const { step } = item;
    const to = step && onStep ? { href: pieceAddress(build.slug, { kind: "node", id: step.id }) ?? "", onGo: (from: HTMLElement) => onStep(step.id, from) } : undefined;
    if (item.from === "comment") return { badge: step?.number ?? null, words: step ? `${COPY.fromComment} · ${COPY.step(step.number)}` : COPY.fromComment };
    if (!step) return { badge: null, words: COPY.noStep };
    if (!item.number) return { badge: null, words: COPY.madeBy(step.number), to };
    return { badge: item.number, words: `${COPY.step(item.number)} · ${COPY.andMadeBy(step.number)}`, to };
  };
  const describe = (at: number): ViewerItemDescription => {
    const item = items[at];
    return { context: contextOf(item), title: nameOfOutput(item), meta: metaOfOutput(item, item.stage === "html" && runs && item.source !== null && !fenced(item)) };
  };
  const mine = actsOf(now);
  return (
    <OutputViewerGoProvider value={goComment}>
      <PieceViewer
        source={source}
        name="output"
        ids={items.map((item) => item.id)}
        index={index}
        onIndex={(next) => setId(items[next]?.id ?? id)}
        onClose={onClose}
        onClosed={onClosed}
        returnTo={returnTo}
        title={nameOfOutput(now)}
        labels={COPY}
        describe={describe}
        stepOf={(at) => items[at].step}
        panelActions={[...mine.get, ...mine.save, ...mine.share, ...mine.copyLink]}
        pills={(at, onComment) => {
          const { get, save, share } = actsOf(items[at]);
          return [...(build.published ? [commentPill(onComment)] : []), ...get, ...share, ...save];
        }}
        roomOf={(at) => ROOM[items[at].stage]}
        stage={(at, how) => <OutputStage item={items[at]} {...how} />}
      />
    </OutputViewerGoProvider>
  );
}

export default OutputViewer;
