// PieceViewers: which viewer opens for a piece of the build pressed on its page: a made file's (VW-03), the live result's (VW-04), the
// code's (VW-05) or a dataset's (VW-07). Read when one is first pressed.

import { CodeViewer } from "../codeViewer/CodeViewer";
import { DatasetViewer } from "../datasetViewer/DatasetViewer";
import { OutputViewer } from "../outputViewer/OutputViewer";
import { ResultViewer } from "../resultViewer/ResultViewer";
import type { StepViewerSource, StepViewerView } from "../stepViewer/stepViewerSource";
import type { PieceViewerName } from "./pieceViewerOf";

export interface PieceViewersProps {
  source: StepViewerSource;
  view: StepViewerView;
  viewer: PieceViewerName;
  openId: string;
  returnTo: HTMLElement | null;
  onClose: () => void;
  onClosed: () => void;
  /** A step the viewer names was pressed. */
  onStep: (id: string, from: HTMLElement | null) => void;
}

export function PieceViewers({ view, viewer, ...shared }: PieceViewersProps) {
  if (viewer === "code") return <CodeViewer {...shared} />;
  if (viewer === "dataset") return <DatasetViewer {...shared} />;
  if (viewer === "result") return <ResultViewer {...shared} view={view} />;
  return <OutputViewer {...shared} />;
}

export default PieceViewers;
