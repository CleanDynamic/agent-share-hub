// CodeCard: the build's files as tabs, and the one that is open in full (VW-05 Part 1). A file that changed an earlier version says which
// step did and against which, and marks the lines it added and took out beside their numbers.

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { toast } from "sonner";

import { MobileIcon } from "@/components/brand/MobileIcon";
import { CODE, STEP } from "@/components/post/media/viewerRecipe";
import { codeRowsOf, type CodeFile } from "@/lib/build/codeFiles";
import { CODE_INSIDE_COPY, resultingCodeOf } from "@/lib/build/codeInside";
import { CODE_READER_COPY } from "@/lib/build/codeReader";
import { diffCounts } from "@/lib/build/lineDiff";
import { copyText } from "@/lib/connect/copyText";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t, tokenAlpha } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";

import type { StageHow } from "../pieceViewer/PieceViewer";
import { CODE_VIEWER_COPY as COPY } from "./codeViewerCopy";

/** How long Copy says Copied. */
const COPIED_MS = 1600;

/** The one line over the file: what changed it, or how long it is. */
export const headLineOf = (file: CodeFile): string =>
  file.change ? COPY.changed(file.changedBy?.number ?? null, file.change.from?.number ?? null, diffCounts(file.change.diff)) : file.changesOnly ? CODE_INSIDE_COPY.changesOnly : COPY.lines(file.lines);

function FileTab({ file, chosen, phone, id, panel, onChoose, onKeyDown }: { file: CodeFile; chosen: boolean; phone: boolean; id: string; panel: string; onChoose: () => void; onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const el = useRef<HTMLButtonElement | null>(null);
  // The open file's tab is in view among many. Only the row of tabs moves.
  useEffect(() => {
    const tab = el.current;
    const row = tab?.parentElement;
    if (!chosen || !tab || !row) return;
    if (tab.offsetLeft < row.scrollLeft) row.scrollLeft = tab.offsetLeft;
    else if (tab.offsetLeft + tab.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollLeft = tab.offsetLeft + tab.offsetWidth - row.clientWidth;
  }, [chosen]);
  return (
    <button
      ref={el}
      type="button"
      role="tab"
      id={id}
      aria-label={file.name}
      title={file.name}
      aria-selected={chosen}
      aria-controls={chosen ? panel : undefined}
      tabIndex={chosen ? 0 : -1}
      data-hit=""
      onClick={onChoose}
      onKeyDown={onKeyDown}
      {...handlers}
      style={{ appearance: "none", border: 0, borderBottom: `2px solid ${chosen ? t.text : "transparent"}`, margin: "0 0 -1px", padding: phone ? "6px 10px 8px" : "8px 12px 10px", flexShrink: 0, background: "transparent", color: chosen ? t.text : t.text2, fontFamily: DM_MONO, fontSize: (phone ? CODE.phone : CODE.desktop).tabSize, lineHeight: "20px", whiteSpace: "nowrap", cursor: "pointer", ...ring(state.focusVisible) }}
    >
      {phone ? (file.name.split("/").pop() ?? file.name) : file.name}
    </button>
  );
}

function CopyButton({ source }: { source: string }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const wait = window.setTimeout(() => setCopied(false), COPIED_MS);
    return () => window.clearTimeout(wait);
  }, [copied]);
  return (
    <button
      type="button"
      data-hit=""
      onClick={() => void copyText(resultingCodeOf(source)).then((done) => (done ? setCopied(true) : toast.error(COPY.copyFailed)))}
      {...handlers}
      style={{ appearance: "none", border: 0, margin: 0, padding: "0 12px", height: CODE.copy.height, flexShrink: 0, borderRadius: r.full, background: t.control, color: t.text, display: "inline-flex", alignItems: "center", gap: 6, fontFamily: FIGTREE, fontSize: 13, fontWeight: 600, cursor: "pointer", ...ring(state.focusVisible) }}
    >
      <MobileIcon name={copied ? "check" : "copy"} size={CODE.copy.icon} />
      <span aria-live="polite">{copied ? CODE_INSIDE_COPY.copied : COPY.copy}</span>
    </button>
  );
}

const MARK = { same: "", add: "+", remove: "−" } as const;
/** The marks are not letters, so a line that has one is said to be added or removed too. */
const SAID = { same: null, add: COPY.added, remove: COPY.removed } as const;
const UNSEEN: CSSProperties = { position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" };
const LOOK: Record<keyof typeof MARK, CSSProperties> = { same: {}, add: { background: t.evidenceFill, color: t.evidence }, remove: { background: tokenAlpha("danger-text", 0.18), color: t.dangerText } };

function Rows({ file, phone }: { file: CodeFile; phone: boolean }) {
  const S = phone ? CODE.phone : CODE.desktop;
  return (
    <div style={{ width: "max-content", minWidth: "100%", padding: "4px 0 12px", fontFamily: DM_MONO, fontSize: S.size, lineHeight: `${S.line}px`, whiteSpace: "pre", tabSize: 2 }}>
      {codeRowsOf(file).map((row, at) => (
        <div key={at} data-code-row={row.kind} style={{ position: "relative", display: "flex", minHeight: S.line, ...LOOK[row.kind] }}>
          <span aria-hidden="true" style={{ width: S.numbers, boxSizing: "border-box", paddingRight: 8, flexShrink: 0, textAlign: "right", color: t.label, userSelect: "none" }}>{row.number}</span>
          <span aria-hidden="true" style={{ width: S.marks, flexShrink: 0, userSelect: "none" }}>{MARK[row.kind]}</span>
          {SAID[row.kind] ? <span style={UNSEEN}>{`${SAID[row.kind]}: `}</span> : null}
          <span style={{ paddingRight: 16 }}>{row.text}</span>
        </div>
      ))}
    </div>
  );
}

export function CodeCard({ files, index, onIndex, base, phone, live }: StageHow & { files: readonly CodeFile[]; index: number; onIndex: (next: number, byTab: boolean) => void; /** The start of the tabs' ids. */ base: string }) {
  const S = phone ? CODE.phone : CODE.desktop;
  const file = files[index];
  const panel = `${base}-${file.id}`;
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = event.key === "ArrowRight" ? index + 1 : event.key === "ArrowLeft" ? index - 1 : event.key === "Home" ? 0 : event.key === "End" ? files.length - 1 : null;
    if (next === null) return;
    // The tabs' own keys, so the viewer does not move a second time.
    event.preventDefault();
    event.stopPropagation();
    if (next >= 0 && next < files.length) onIndex(next, true);
  };
  return (
    <div data-viewer-media="" style={{ width: "100%", maxWidth: CODE.maxWidth, height: "100%", minHeight: 0, boxSizing: "border-box", display: "flex", flexDirection: "column", overflow: "hidden", borderRadius: (phone ? STEP.phoneCard : STEP.desktopCard).radius, background: t.surface, color: t.text }}>
      <div role="tablist" aria-label={COPY.files} style={{ position: "relative", flexShrink: 0, display: "flex", gap: 2, padding: phone ? "8px 8px 0" : "10px 12px 0", overflowX: "auto", overflowY: "hidden", scrollbarWidth: "none", touchAction: "pan-x", boxShadow: `inset 0 -1px 0 ${t.hairline}` }}>
        {files.map((one, at) => (
          <FileTab key={one.id} file={one} chosen={at === index} phone={phone} id={`${panel}-${at}`} panel={panel} onChoose={() => onIndex(at, true)} onKeyDown={onKeyDown} />
        ))}
      </div>
      <div role="tabpanel" id={panel} aria-labelledby={`${panel}-${index}`} style={{ flex: "1 1 0", minHeight: 0, display: "flex", flexDirection: "column" }}>
        {file.notShared ? (
          <div style={{ padding: `${S.headPaddingY}px ${S.headPaddingX}px`, display: "flex", flexDirection: "column", gap: 8, fontFamily: FIGTREE, fontSize: 14, lineHeight: "20px", overflowWrap: "anywhere" }}>
            <p style={{ margin: 0, color: t.text2 }}>{[CODE_READER_COPY.notShared, file.notShared.reason].filter(Boolean).join(" · ")}</p>
            {file.notShared.purpose ? <p style={{ margin: 0 }}>{file.notShared.purpose}</p> : null}
          </div>
        ) : (
          <>
            <div style={{ flexShrink: 0, minHeight: CODE.copy.height, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: `${S.headPaddingY}px ${S.headPaddingX}px` }}>
              <span data-code-head="" style={{ minWidth: 0, fontFamily: DM_MONO, fontSize: S.tabSize, lineHeight: "18px", color: t.label, overflowWrap: "anywhere" }}>{headLineOf(file)}</span>
              <CopyButton key={file.id} source={file.source} />
            </div>
            <div data-viewer-scroll="edge" {...(live ? { "data-viewer-item-scroll": "" } : null)} tabIndex={live ? 0 : undefined} role="group" aria-label={file.name} style={{ flex: "1 1 0", minHeight: 0, overflow: "auto", overscrollBehavior: "contain", touchAction: "pan-x pan-y", outlineOffset: -2 }}>
              <Rows file={file} phone={phone} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
