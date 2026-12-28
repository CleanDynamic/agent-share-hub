// CodeViewer: the build's code, full screen, one file at a time (VW-05). The files are the tabs over the card, and a tab, an arrow key and a
// swipe all move between the same items.

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { metaLine } from "@/components/post/media/viewerCopy";
import type { ViewerAction, ViewerItemDescription } from "@/components/post/media/viewerItem";
import { CODE } from "@/components/post/media/viewerRecipe";
import { codeFilesOf, type CodeFile, type StepRef } from "@/lib/build/codeFiles";
import { diffCounts } from "@/lib/build/lineDiff";
import { stepViewerItemsOf, type StepViewerPlace } from "@/lib/build/stepViewer";
import { copyText } from "@/lib/connect/copyText";
import { DONE } from "@/lib/copy/copy";
import { saveText } from "@/lib/saveText";
import { toast } from "sonner";

import { commentPill, usePieceActs } from "../pieceViewer/pieceActions";
import { PieceViewer } from "../pieceViewer/PieceViewer";
import { StepPiece } from "../stepViewer/StepLinks";
import { STEP_VIEWER_COPY } from "../stepViewer/stepViewerCopy";
import type { StepViewerSource } from "../stepViewer/stepViewerSource";
import { CodeCard } from "./CodeCard";
import { CODE_VIEWER_COPY as COPY } from "./codeViewerCopy";

export interface CodeViewerProps {
  source: StepViewerSource;
  /** The node of the code pressed. */
  openId: string;
  returnTo: HTMLElement | null;
  onClose: () => void;
  onClosed?: () => void;
  onStep: (id: string, from: HTMLElement | null) => void;
}

const ROOM = { side: CODE.stageSide, end: CODE.stageEnd };

export function CodeViewer({ source, openId, returnTo, onClose, onClosed, onStep }: CodeViewerProps) {
  const { build, tree, making } = source;
  const files = useMemo(() => codeFilesOf(tree, openId), [tree, openId]);
  const steps = useMemo(() => new Map(stepViewerItemsOf(tree, { title: build.title, making }, []).flatMap((item) => (item.kind === "step" ? [[item.id, item] as const] : []))), [tree, build.title, making]);
  const base = useId();
  const [index, setIndex] = useState(() => Math.max(0, files.findIndex((file) => file.id === openId)));
  const now = files[index] as CodeFile | undefined;
  const acts = usePieceActs(build);
  const none = !now;
  useEffect(() => {
    if (none) onClose();
  }, [none, onClose]);

  /* A tab that was pressed is drawn again in the next file's card, and the focus goes with it. */
  const byTab = useRef(false);
  useEffect(() => {
    if (!byTab.current || !now) return;
    byTab.current = false;
    document.getElementById(`${base}-${now.id}-${index}`)?.focus({ preventScroll: true });
  }, [base, now, index]);

  if (!now) return null;
  const placeOf = (file: CodeFile): StepViewerPlace | null => (file.step ? (steps.get(file.step.id)?.place ?? null) : null);
  const describe = (at: number): ViewerItemDescription => {
    const file = files[at];
    const place = placeOf(file);
    const links = (refs: readonly (StepRef | null)[]) => refs.flatMap((ref) => (ref ? [<StepPiece key={ref.id} link={{ id: ref.id, number: ref.number, name: steps.get(ref.id)?.title ?? "", item: ref.id }} named={false} onGo={() => onStep(ref.id, null)} />] : []));
    const rows = [
      { label: COPY.madeBy, value: links([file.madeBy]) },
      { label: COPY.changedBy, value: links([file.changedBy]) },
      { label: COPY.usedIn, value: links(file.usedIn) },
    ].filter((row) => row.value.length > 0);
    return {
      context: { badge: file.number, words: [file.step ? `Step ${file.step.number}` : null, place?.session ? STEP_VIEWER_COPY.session(place.session) : null, place?.harness].filter(Boolean).join(" · ") },
      title: file.name,
      meta: metaLine([file.language, file.notShared ? null : COPY.lines(file.lines), file.change ? diffCounts(file.change.diff) : null]),
      story: rows.length > 0 ? { rows } : undefined,
    };
  };
  const actsOf = (file: CodeFile) => {
    const { save, share } = acts({ id: file.id, kind: "node", name: file.name });
    const get: ViewerAction[] = file.notShared
      ? []
      : [
          { key: "code-copy", label: COPY.copy, icon: "copy", onPress: () => void copyText(file.source).then((done) => (done ? toast(DONE.copied) : toast.error(COPY.copyFailed))) },
          { key: "code-download", label: COPY.download, icon: "download", onPress: () => saveText(file.source, file.name.split("/").pop() || "code.txt", "application/octet-stream") },
        ];
    return { get, save, share };
  };
  const mine = actsOf(now);
  return (
    <PieceViewer
      source={source}
      name="code"
      ids={files.map((file) => file.id)}
      index={index}
      onIndex={setIndex}
      onClose={onClose}
      onClosed={onClosed}
      returnTo={returnTo}
      title={now.name}
      labels={COPY}
      describe={describe}
      stepOf={(at) => files[at].step}
      panelActions={[...mine.get, ...mine.save, ...mine.share]}
      pills={(at, onComment) => {
        const { get, save } = actsOf(files[at]);
        return [...(build.published ? [commentPill(onComment)] : []), ...get, ...save];
      }}
      roomOf={() => ROOM}
      stage={(at, how) => (
        <CodeCard
          {...how}
          files={files}
          index={at}
          base={base}
          onIndex={(next, tab) => {
            byTab.current = tab;
            setIndex(next);
          }}
        />
      )}
    />
  );
}

export default CodeViewer;
