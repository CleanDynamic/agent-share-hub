// DatasetViewer: a dataset's sample rows, full screen (VW-07). There is one item, so there is no counter and nothing to move to.
//
// The rows are the ones the build keeps; nothing is fetched. Download and Copy give the same rows, as they are stored.

import { useEffect, useMemo } from "react";
import { toast } from "sonner";

import { metaLine } from "@/components/post/media/viewerCopy";
import type { ViewerAction, ViewerContext } from "@/components/post/media/viewerItem";
import { DATASET } from "@/components/post/media/viewerRecipe";
import { pieceAddress } from "@/lib/build/addresses";
import { datasetItemOf, datasetMeta, type DatasetItem } from "@/lib/build/datasetItem";
import { DATASET_USE_LABEL } from "@/lib/build/sourceTiles";
import { STEP_GROUP_COPY } from "@/lib/build/stepGroups";
import { copyText } from "@/lib/connect/copyText";
import { DONE } from "@/lib/copy/copy";
import { saveText } from "@/lib/saveText";

import { commentPill, usePieceActs } from "../pieceViewer/pieceActions";
import { PieceViewer } from "../pieceViewer/PieceViewer";
import type { StepViewerSource } from "../stepViewer/stepViewerSource";
import { DATASET_VIEWER_COPY as COPY } from "./datasetViewerCopy";
import { SampleSheet } from "./SampleSheet";

export interface DatasetViewerProps {
  source: StepViewerSource;
  /** The dataset's node. */
  openId: string;
  returnTo: HTMLElement | null;
  onClose: () => void;
  onClosed?: () => void;
  /** Goes to the step it was sent with. Absent: its place is plain words. */
  onStep?: (id: string, from: HTMLElement | null) => void;
}

const ROOM = { side: DATASET.stageSide, end: DATASET.stageEnd, phoneSide: DATASET.phoneSide };
/** "Client estates (hypothetical)" -> "client-estates-hypothetical-sample.csv". */
const fileNameOf = (name: string): string => `${name.toLowerCase().replace(/\.[a-z0-9]{1,5}$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "dataset"}-sample.csv`;

function placeWords({ role, step }: DatasetItem): string {
  if (!step) return COPY.noStep;
  return role === "sent" ? STEP_GROUP_COPY.nowSentWith(step.number) : role === "output" ? COPY.madeBy(step.number) : COPY.step(step.number);
}

export function DatasetViewer({ source, openId, returnTo, onClose, onClosed, onStep }: DatasetViewerProps) {
  const { build, tree } = source;
  const item = useMemo(() => datasetItemOf(tree, openId), [tree, openId]);
  const acts = usePieceActs(build);
  const none = !item;
  useEffect(() => {
    if (none) onClose();
  }, [none, onClose]);
  if (!item) return null;

  const { facts, step } = item;
  const context: ViewerContext = { badge: item.number, words: placeWords(item), to: step && step.id !== item.id && onStep ? { href: pieceAddress(build.slug, { kind: "node", id: step.id }) ?? "", onGo: (from) => onStep(step.id, from) } : undefined };
  const rows = [
    { label: COPY.source, value: facts.source },
    { label: COPY.terms, value: facts.terms },
    { label: COPY.use, value: facts.use && DATASET_USE_LABEL[facts.use] },
  ].flatMap(({ label, value }) => (value ? [{ label, value }] : []));
  const { save, share } = acts({ id: item.id, kind: "node", name: item.name });
  const get: ViewerAction[] = [
    { key: "dataset-download", label: COPY.download, icon: "download", onPress: () => saveText(item.csv, fileNameOf(item.name), "text/csv") },
    { key: "dataset-copy", label: COPY.copy, icon: "copy", onPress: () => void copyText(item.csv).then((done) => (done ? toast(DONE.copied) : toast.error(COPY.copyFailed))) },
  ];
  return (
    <PieceViewer
      source={source}
      name="dataset"
      ids={[item.id]}
      index={0}
      onIndex={() => undefined}
      onClose={onClose}
      onClosed={onClosed}
      returnTo={returnTo}
      title={item.name}
      labels={COPY}
      describe={() => ({
        context,
        title: item.name,
        meta: metaLine(datasetMeta(item)),
        story:
          facts.description || rows.length > 0
            ? { text: facts.description ? <p style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{facts.description}</p> : undefined, rows }
            : undefined,
      })}
      stepOf={() => step}
      panelActions={[...get, ...save, ...share]}
      pills={(_at, onComment) => [...(build.published ? [commentPill(onComment)] : []), ...get, ...save]}
      roomOf={() => ROOM}
      stage={(_at, { phone, live }) => <SampleSheet item={item} phone={phone} live={live} />}
    />
  );
}

export default DatasetViewer;
