/* CA-12 P7 to P12 — what each tile shows of the thing itself, drawn once for the composer, the build page, Preview and the
   windows. A prompt shows what came back, an agent its instructions, a tool its app and how it was connected, a file its
   type and a preview, a manual step where it was done and its steps.

   PURE. Every body takes the `Step` the graph already makes (`buildSteps`), so the maker sees what readers see. */

import { repeats, saidProps, useSaidAbove } from "@/lib/build/saidAbove";
import { replyLabelOf, type ReplyKind } from "@/lib/build/replyKind";
import { File as FileIcon, FileCode, FileImage, FileSpreadsheet, FileText } from "lucide-react";
import { type CSSProperties, type ReactNode, useState } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { CodeLines } from "@/components/code/CodeLines";
import { countSaid } from "@/lib/build/agentCounts";
import { CONNECTION_LABEL, MESSAGE_CHANNEL_LABEL, RESULT_THUMBS, resultHolds, stepRunsLabel, type FileKind, type ResultFacts, type Step } from "@/lib/build/graph";
import { manualLinesOf, manualWhereLabel, siteNameOf } from "@/lib/build/graph";
import { decisionHeadline, decisionLines, expectedLine } from "@/lib/build/decision";
import { decisionPipelineLines } from "@/lib/build/pipelineFields";
import { recallSource, retrievalDetails, retrievalLine } from "@/lib/build/retrieval";
import { formatSize } from "@/lib/build/readerSteps";
import { fileSize } from "@/pages/site/compose/detailsModel";
import { REPO_USAGE_LABEL, datasetAccessLine, datasetStructureLine } from "@/lib/build/sourceTiles";
import { splitVariables } from "@/lib/build/tileExtras";
import type { ReaderFact } from "@/lib/build/readerFacts";
import { typeLineOf } from "@/lib/build/tileLines";
import { CONTROL } from "@/lib/theme/refinedControl";
import { t } from "@/lib/theme/tokens";
import { TextButton } from "@/pages/site/compose/composeControls";
import { r } from "@/lib/theme/radius";
import { ManualThumb } from "@/pages/site/compose/ManualThumb";
import { Quiet, ToolMark } from "@/pages/site/compose/refinedPieces";
import { FindHit } from "./FindHit";
import { ellipsis, text, tnum } from "@/pages/site/compose/refinedStyles";
import { DM_MONO, measure, textStep, FIGTREE } from "@/lib/theme/type";
import { BODY_LINE, DATA_LINE, FOOT_FACTS, FOOT_LINK as FOOT_LINK_STYLE, TEXT_LINK_BOX, LINK_ADDRESS, LINK_CARD, MORE_COUNT, PICTURE, PICTURES, RESPONSE_LINE, RESPONSE_WORD, STEPS, TILE_FOOT, VARIABLE } from "@/pages/site/compose/tileRecipes";
import { Link } from "react-router-dom";
import { inOtherBuildsText, useBuildConnections } from "./BuildConnections";
import { size, space } from "@/lib/theme/space";
import { EMPTY } from "@/lib/copy/copy";
import { wholeIf } from "@/lib/theme/truncate";
import { useTileFull } from "@/pages/site/compose/stepFull";

export const TILE_COPY = {
  deployed: "Deployed app",
  pastedCsv: "Pasted CSV",
  noInstructions: "No instructions yet.",
  readAll: "Read all",
  nothingAdded: EMPTY.nothingAdded,
} as const;

/** 83 seconds is "1:23". */
export const durationOf = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;

const clamp = (lines: number): CSSProperties => ({ display: "-webkit-box", WebkitLineClamp: lines, WebkitBoxOrient: "vertical", overflow: "hidden" });

/* ── a tool ── */

/** The app's mark and name, how it was connected, and what it did. Absent parts are not drawn. */
export function ToolTileBody({ step, indent = 0, lean = false }: { step: Step; indent?: number; lean?: boolean }) {
  const name = step.tool ?? step.title ?? "Tool";
  /* LC-04: the connection is left out when the kind line above already says it ("Tool · MCP server"); in a window it stays (R2). */
  const said = useSaidAbove();
  const label = step.app?.connection ? CONNECTION_LABEL[step.app.connection] : null;
  const connection = label && !repeats(said, { kind: "kindLabel", label }) ? label : null;
  const where = step.app?.connection === "mcp" && step.app.runsAt ? (step.app.runsAt === "web" ? "Remote (HTTP)" : "Local (stdio)") : null;
  const how = [connection, where].filter(Boolean).join(" · ");
  /* BP-04: a step shown in full also says how it was connected, and its scopes uncut. */
  const full = useTileFull();
  if (lean && !step.app?.scopes && !(full && how)) return null;
  return (
    <div data-testid="tool-tile" style={{ display: "flex", flexDirection: "column", gap: space[2], paddingLeft: indent, minWidth: 0 }}>
      {lean ? null : (
        <div style={{ display: "flex", alignItems: "center", gap: space[2], minWidth: 0 }}>
          <ToolMark tool={name} size={20} />
          <span style={{ ...text(textStep.body, 500, t.text), ...ellipsis }}>{name}</span>
        </div>
      )}
      {how && (!lean || full) ? <span data-testid="tool-how" style={text(textStep.meta, 400, t.text2)}>{how}</span> : null}
      {step.app?.scopes ? <span data-testid="tool-scopes" style={{ ...BODY_LINE, ...(lean && !full ? clamp(1) : null) }}>{step.app.scopes}</span> : null}
    </div>
  );
}

/* ── a decision (CA-13 P2) ── */

/**
 * "Decision · Jev 1.13" with the provider's mark, then one line per question: "team → billing · 92% confidence", "tone → Annoyed
 * (2 of 3) · 71% confidence", "escalation → no · 0.18". With no answer recorded each line shows the question and its options in
 * `--label`. On a copied build the original's answer reads as the original's, never as the copier's result.
 */
export function DecisionTileBody({ step, indent = 0, lean = false }: { step: Step; indent?: number; lean?: boolean }) {
  const facts = step.decision;
  /* BP-04: a step shown in full has every line; the headline stays the tile's own title. */
  const full = useTileFull();
  if (!facts) return null;
  const cut = lean && !full;
  const lines = cut ? decisionLines(facts).slice(0, 2) : decisionLines(facts);
  const expected = !cut && facts.expected && !facts.answer ? facts.questions.flatMap((q) => (facts.expected?.[q.id] ? [expectedLine(q, facts.expected[q.id])] : [])) : [];
  return (
    <div data-testid="decision-tile" style={{ display: "flex", flexDirection: "column", gap: space[2], paddingLeft: indent, minWidth: 0 }}>
      {lean ? null : (
        <div style={{ display: "flex", alignItems: "center", gap: space[2], minWidth: 0 }}>
          <ToolMark tool={facts.provider} size={20} />
          <span data-testid="decision-headline" style={{ ...text(textStep.body, 500, t.text), ...ellipsis }}>{decisionHeadline(facts)}</span>
        </div>
      )}
      {lines.map((line, index) => (
        <span key={index} data-testid="decision-line" data-answered={line.answered || undefined} style={wholeIf(full, { ...DATA_LINE, ...(line.answered ? null : { color: t.label }) })}>
          {line.text}
        </span>
      ))}
      {(cut ? decisionPipelineLines(facts).slice(0, 2) : decisionPipelineLines(facts)).map((line, index) => (
        <span key={`p${index}`} data-testid={line.kind === "limit" ? "decision-limit" : "decision-pipeline"} style={{ ...text(textStep.meta, 400, t.text2), overflowWrap: "anywhere" }}>
          {line.text}
        </span>
      ))}
      {expected.map((line, index) => (
        <span key={`e${index}`} data-testid="decision-expected" style={{ ...text(textStep.meta, 400, t.text2), overflowWrap: "anywhere" }}>
          {line}
        </span>
      ))}
    </div>
  );
}

/* ── a retrieval (SV-29 P2) ── */

/**
 * "Retrieval · text-embedding-3-small · 6,000 categories · top 30 · Recall@1 38%, Recall@30 99.2%", then the index, the query and
 * keyword search when said, and where the recall figures came from ("From the run", "Maker's figure", or on a copy "The original
 * measured"). Drawn once for the composer's List and the build page.
 */
export function RetrievalTileBody({ step, indent = 0, lean = false }: { step: Step; indent?: number; lean?: boolean }) {
  const facts = step.retrieval;
  /* BP-04: a step shown in full has its index, query and keyword search too. */
  const full = useTileFull();
  if (!facts) return null;
  const source = recallSource(facts.recall);
  return (
    <div data-testid="retrieval-tile" style={{ display: "flex", flexDirection: "column", gap: space[2], paddingLeft: indent, minWidth: 0 }}>
      <span data-testid="retrieval-line" style={{ ...DATA_LINE, overflowWrap: "anywhere" }}>{retrievalLine(facts)}</span>
      {lean && !full ? null : retrievalDetails(facts).map((line) => (
        <span key={line} data-testid="retrieval-detail" style={{ ...text(textStep.meta, 400, t.text2), overflowWrap: "anywhere" }}>{line}</span>
      ))}
      {source ? <span data-testid="retrieval-source" style={text(textStep.meta, 400, t.label)}>{source}</span> : null}
    </div>
  );
}

/* ── a file ── */

const FILE_ICON: Record<FileKind, typeof FileIcon> = { text: FileText, code: FileCode, pdf: FileText, picture: FileImage, spreadsheet: FileSpreadsheet, other: FileIcon };
const FILE_WORD: Record<FileKind, string> = { text: "Text", code: "Code", pdf: "PDF", picture: "Picture", spreadsheet: "Spreadsheet", other: "File" };

/** A file's type mark: a 32px square with the type's glyph. */
export function FileMark({ kind, size = 32 }: { kind: FileKind; size?: number }) {
  const Icon = FILE_ICON[kind];
  return (
    <span
      data-testid="file-mark"
      data-kind={kind}
      aria-label={FILE_WORD[kind]}
      role="img"
      style={{ width: size, height: size, flexShrink: 0, borderRadius: r.control, background: t.cell, border: `1px solid ${t.line}`, color: t.text2, display: "inline-flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}
    >
      <Icon size={Math.round(size / 2)} strokeWidth={1.5} aria-hidden="true" />
    </span>
  );
}

/** The type mark, the file's name and size, and a preview: 4 lines of a text or code file, a thumbnail of a picture, the PDF mark for a PDF. */
export function FileTileBody({ step, indent = 0, lean = false, plain = false, onPreview }: { step: Step; indent?: number; lean?: boolean; /** UX-03 follow-up P14: the file's name once (Geist Mono 12.5), or its thumbnail and name for a picture, then the paste line; no type mark, type word or preview. */ plain?: boolean; /** F8: where the file's thumbnail is a button, what it opens: the preview. Absent: the thumbnail is a picture only. */ onPreview?: () => void }) {
  const facts = step.fileFacts;
  /* BP-04: a step shown in full has its whole preview and its note uncut. */
  const full = useTileFull();
  if (!facts) return null;
  const thumb = (mediaId: string, size: number) =>
    onPreview ? (
      <button
        type="button"
        aria-label={`Preview ${facts.name}`}
        onClick={(event) => {
          event.stopPropagation();
          onPreview();
        }}
        style={{ appearance: "none", background: "none", border: 0, padding: 0, margin: 0, cursor: "pointer", display: "inline-flex", flexShrink: 0, borderRadius: r.control, alignSelf: "flex-start" }}
      >
        <ManualThumb mediaId={mediaId} size={size} />
      </button>
    ) : (
      <ManualThumb mediaId={mediaId} size={size} />
    );
  if (plain) {
    return (
      <div data-testid="file-tile" style={{ display: "flex", flexDirection: "column", gap: space[2], paddingLeft: indent, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: space[2], minWidth: 0 }}>
          {facts.kind === "picture" && facts.mediaId ? thumb(facts.mediaId, 48) : null}
          <span data-testid="file-name" style={{ cursor: "default", fontFamily: FIGTREE, fontSize: textStep.meta, fontWeight: 500, lineHeight: "normal", color: t.text, ...ellipsis }}>{facts.name}</span>
        </div>
        {step.text ? <span style={{ ...text(textStep.meta, 400, t.label), overflowWrap: "anywhere" }}>{step.text}</span> : null}
      </div>
    );
  }
  const size = fileSize(facts.size);
  const shows = facts.kind === "picture" ? Boolean(facts.mediaId) : (facts.kind === "text" || facts.kind === "code" || facts.kind === "spreadsheet") && facts.preview.length > 0;
  // F43: a list tile with no preview and no note has no body: its title and type line say it all.
  if (lean && !shows && !step.text) return null;
  return (
    <div data-testid="file-tile" style={{ display: "flex", flexDirection: "column", gap: space[2], paddingLeft: indent, minWidth: 0 }}>
      {/* F43: in a list tile (`lean`) the name is the tile's title and its type and size are its type line: not printed again. */}
      {lean ? null : (
        <div style={{ display: "flex", alignItems: "center", gap: space[2], minWidth: 0 }}>
          <FileMark kind={facts.kind} />
          <span style={{ display: "flex", flexDirection: "column", gap: space[1], minWidth: 0 }}>
            <span style={{ cursor: "default", ...text(textStep.body, 500, t.text), ...ellipsis }}>{facts.name}</span>
            <Quiet>{[FILE_WORD[facts.kind], size].filter(Boolean).join(" · ")}</Quiet>
          </span>
        </div>
      )}
      {facts.kind === "picture" && facts.mediaId ? (
        thumb(facts.mediaId, 96)
      ) : (facts.kind === "text" || facts.kind === "code" || facts.kind === "spreadsheet") && facts.preview.length > 0 ? (
        <CodeLines text={facts.preview.join("\n")} maxLines={full ? facts.preview.length : lean ? 2 : 4} hideToggle={lean} testId="file-preview" label={`${facts.name} preview`} />
      ) : null}
      {step.text ? <span style={{ ...text(textStep.meta, 400, t.text2), overflowWrap: "anywhere", ...(lean && !full ? clamp(1) : null) }}>{step.text}</span> : null}
    </div>
  );
}

/* ── a manual step ── */

/** How many of a manual step's steps a list tile shows before "Show all steps". */
export const MANUAL_LEAN_LINES = 2;

/** Where it was done (the app's or site's mark and name), then its steps as a numbered list, then its picture. */
export function ManualTileBody({ step, indent = 0, picture = true, lean = false, all = false }: { step: Step; indent?: number; picture?: boolean; lean?: boolean; all?: boolean }) {
  const where = step.where ?? (step.tool ? ({ kind: "app", name: step.tool, url: null } as const) : null);
  const label = manualWhereLabel(where);
  const markName = where?.kind === "app" || where?.kind === "site" ? label : step.tool;
  const site = where?.kind === "site" ? siteNameOf(where.url) : null;
  const every = step.lines ?? manualLinesOf(step.text);
  /* In a list tile (`lean`) the type line already says where, and the steps show two at a time until asked. */
  /* BP-04: a step shown in full has every one of its steps. */
  const full = useTileFull();
  const lines = lean && !all && !full ? every.slice(0, MANUAL_LEAN_LINES) : every;
  return (
    <div data-testid="manual-tile" style={{ display: "flex", flexDirection: "column", gap: space[2], paddingLeft: indent, minWidth: 0 }}>
      {lean ? null : (
        <div data-testid="manual-where" style={{ display: "flex", alignItems: "center", gap: space[2], minWidth: 0 }}>
          {where?.kind === "app" ? <ToolMark tool={markName} size={size.icon} /> : null}
          <span style={{ ...text(textStep.meta, 500, t.text2), ...ellipsis }}>{label}</span>
          {site && site !== label ? <Quiet>{site}</Quiet> : null}
        </div>
      )}
      {every.length > 1 ? (
        <ol data-testid="manual-lines" style={STEPS}>
          {lines.map((line, at) => (
            <li key={at} style={{ overflowWrap: "anywhere" }}>
              {line}
            </li>
          ))}
        </ol>
      ) : (
        <p data-testid="manual-lines" style={{ ...text(textStep.body, 400, t.text), margin: 0, lineHeight: "23px", overflowWrap: "anywhere", ...measure }}>
          {lines[0] ?? ""}
        </p>
      )}
      {picture && step.mediaId ? <ManualThumb mediaId={step.mediaId} size={48} /> : null}
    </div>
  );
}

/* ── an agent ── */

/** An agent's trigger, in the words the agent modal asks it: Manual, Scheduled or Event, then what it was given; any other way it ran, as its line says it. */
export function triggerLine({ atOnceLimit, ...step }: Pick<Step, "runs" | "changesEachRound" | "behaviour" | "atOnceLimit">): string {
  const runs = step.runs;
  const detail = runs?.detail ? ` · ${runs.detail}` : "";
  const trigger = runs?.how === "schedule" ? `Scheduled${detail}` : runs?.how === "event" ? `Event${detail}` : stepRunsLabel(step) || "Manual";
  return [trigger, countSaid("limit", atOnceLimit)].filter(Boolean).join(" · ");
}

/* ── a prompt's reply ── */

/**
 * What came back. In a list tile (`lean`) it is one line: "Response" in `--label`, then the start of the reply. Elsewhere its
 * first 2 lines, indented under a 2px hairline, with "Read all" when there is more.
 */
export function ReplyBlock({ reply, kind = null, onRead, indent = 0, lean = false, ink, usedIn, prose }: { reply: string; /** WD-05: the label says "Response summary" for a summary. */ kind?: ReplyKind | null; onRead?: () => void; indent?: number; lean?: boolean; /** LC-03: the Response is an output a later step uses: its label is in that colour, and "Used in Step 2" sits beside it. */ ink?: string; usedIn?: string; /** LC-03: the reply's own words, with the files a later step uses drawn as chips. */ prose?: (text: string) => ReactNode }): ReactNode {
  /* BP-04: in a step shown in full the response line holds the whole reply, with its line breaks. */
  const full = useTileFull();
  if (lean) {
    return (
      <p data-testid="prompt-reply" style={wholeIf(full, { ...RESPONSE_LINE, marginLeft: indent, ...measure })}>
        <span data-response-word="" style={ink ? { ...RESPONSE_WORD, color: ink } : RESPONSE_WORD}>{replyLabelOf(kind)} </span>
        {usedIn ? <span data-used-in="" style={{ ...RESPONSE_WORD, color: ink }}>{`${usedIn} · `}</span> : null}
        {(() => {
          const words = full ? reply.trim() : reply.replace(/\s+/g, " ").trim();
          return prose ? prose(words) : words;
        })()}
      </p>
    );
  }
  const more = reply.split(/\r?\n/).length > 2 || reply.length > 180;
  return (
    <div data-testid="prompt-reply" style={{ marginLeft: indent, borderLeft: `2px solid ${t.hairline}`, paddingLeft: space[3], display: "flex", flexDirection: "column", gap: space[1], minWidth: 0 }}>
      <p style={{ ...text(textStep.body, 400, t.text2), margin: 0, lineHeight: "22px", overflowWrap: "anywhere", whiteSpace: "pre-wrap", ...(full ? null : clamp(2)), ...measure }}>{reply}</p>
      {more && onRead && !full ? (
        <div>
          <TextButton underline onClick={onRead} style={{ ...TEXT_LINK_BOX, ...text(textStep.meta, 500, t.text2) }}>
            {TILE_COPY.readAll}
          </TextButton>
        </div>
      ) : null}
    </div>
  );
}

/* ── a result ── */

/** The site's icon from the favicon service the article blocks already use; a link glyph when it does not load. The page itself is never fetched. */
function SiteIcon({ host, size = 20 }: { host: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const box: CSSProperties = { width: size, height: size, flexShrink: 0, borderRadius: r.chip, display: "inline-flex", alignItems: "center", justifyContent: "center", overflow: "hidden", color: t.text2 };
  return failed ? (
    <span data-testid="site-icon" data-fallback="" style={box}>
      <Glyph name="link" size={Math.round(size * 0.8)} />
    </span>
  ) : (
    <span data-testid="site-icon" style={box}>
      <img src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`} alt={`Icon for ${host}`} width={size} height={size} onError={() => setFailed(true)} style={{ display: "block", width: "100%", height: "100%" }} />
    </span>
  );
}

/** What a result holds, the thing itself: a link as a card, up to 4 thumbnails, a file, or a model. Nothing yet reads "Nothing added yet". */
export function ResultTileBody({ facts, indent = 0, titled = false }: { facts: ResultFacts; indent?: number; /** LC-06 (R1): the title above is the result itself (`resultTitleSaysIt`), so its address or name is not drawn again. */ titled?: boolean }) {
  const wrap: CSSProperties = { display: "flex", flexDirection: "column", gap: space[2], paddingLeft: indent, minWidth: 0 };
  if (!resultHolds(facts)) {
    return (
      <div data-testid="result-tile" style={wrap}>
        <span data-testid="result-empty" style={text(textStep.body, 400, t.label)}>{TILE_COPY.nothingAdded}</span>
      </div>
    );
  }
  const detail = facts.detail;
  if (detail && detail.kind !== "deployed") {
    const first = (value: string) => value.split(/\r?\n/).find((line) => line.trim()) ?? "";
    return (
      <div data-testid="result-tile" data-kind={detail.kind} style={{ ...wrap, gap: space[1] }}>
        {detail.kind === "text" ? (
          <span data-testid="result-text" style={{ ...text(textStep.body, 400, t.text), overflowWrap: "anywhere", whiteSpace: "pre-wrap", ...clamp(2), ...measure }}>
            {detail.text}
          </span>
        ) : null}
        {detail.kind === "audio" ? (
          <div data-testid="result-audio" style={{ display: "flex", alignItems: "baseline", gap: space[2], minWidth: 0 }}>
            {titled ? null : <span style={{ ...text(textStep.body, 500, t.text), ...ellipsis }}>{detail.name}</span>}
            {detail.seconds ? <span style={{ ...text(textStep.meta, 400, t.label), fontFamily: DM_MONO, ...tnum }}>{durationOf(detail.seconds)}</span> : null}
          </div>
        ) : null}
        {detail.kind === "table" ? (
          <div data-testid="result-table" style={{ display: "flex", alignItems: "baseline", gap: space[2], minWidth: 0 }}>
            {titled ? null : <span style={{ ...text(textStep.body, 500, t.text), ...ellipsis }}>{detail.name ?? TILE_COPY.pastedCsv}</span>}
            {detail.columns ? <Quiet>{`${detail.columns} columns`}</Quiet> : null}
          </div>
        ) : null}
        {detail.kind === "message" ? (
          <>
            <Quiet>{MESSAGE_CHANNEL_LABEL[detail.channel]}</Quiet>
            <span data-testid="result-message" style={{ ...text(textStep.body, 400, t.text), ...ellipsis }}>
              {first(detail.text)}
            </span>
          </>
        ) : null}
        {detail.kind === "external_change" ? (
          <>
            <div data-testid="result-app" style={{ display: "flex", alignItems: "center", gap: space[2], minWidth: 0 }}>
              <ToolMark tool={detail.application} size={20} />
              <span style={{ ...text(textStep.body, 500, t.text), ...ellipsis }}>{detail.application}</span>
            </div>
            <span data-testid="result-change" style={{ ...text(textStep.body, 400, t.text), overflowWrap: "anywhere", ...clamp(2) }}>
              {detail.change}
            </span>
          </>
        ) : null}
        {detail.kind === "metric" ? (
          <>
            <span data-testid="result-metric" style={{ fontFamily: DM_MONO, fontSize: textStep.headline, lineHeight: "27px", color: t.text, ...tnum }}>
              {[detail.value, detail.unit].filter(Boolean).join(" ")}
            </span>
            {detail.label ? <span style={text(textStep.body, 400, t.text2)}>{detail.label}</span> : null}
            {detail.before ? <Quiet>{`from ${detail.before}`}</Quiet> : null}
          </>
        ) : null}
        {detail.kind === "offline" ? (
          <div style={{ display: "flex", alignItems: "center", gap: space[2], minWidth: 0 }}>
            <span data-testid="result-offline" style={{ ...text(textStep.body, 400, t.text), ...ellipsis, flexGrow: 1 }}>
              {first(detail.description)}
            </span>
            {detail.mediaId ? <ManualThumb mediaId={detail.mediaId} size={48} /> : null}
          </div>
        ) : null}
      </div>
    );
  }
  if (facts.link) {
    /* LC-06 (R1): the title is the address and the eyebrow the kind ("Result · Deployed app"), so the link row would say both again. */
    if (titled) return null;
    const { link } = facts;
    return (
      <div data-testid="result-tile" style={wrap}>
        <a
          data-testid="result-link"
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => event.stopPropagation()}
          style={LINK_CARD}
        >
          <SiteIcon host={link.host} />
          <span style={{ ...LINK_ADDRESS, flexGrow: 1 }}>{detail?.kind === "deployed" ? link.host : [link.host, link.path].filter(Boolean).join("")}</span>
          <span style={{ ...text(textStep.meta, 400, t.text2), flexShrink: 0 }}>{detail?.kind === "deployed" ? TILE_COPY.deployed : link.site}</span>
        </a>
      </div>
    );
  }
  if (facts.mediaIds.length > 0) {
    const shown = facts.mediaIds.slice(0, RESULT_THUMBS);
    const more = facts.mediaIds.length - shown.length;
    return (
      <div data-testid="result-tile" style={wrap}>
        <div data-testid="result-thumbs" style={PICTURES}>
          {shown.map((id) => (
            <span key={id} style={PICTURE}>
              <ManualThumb mediaId={id} size={56} />
            </span>
          ))}
          {more > 0 ? <span style={MORE_COUNT}>{`+${more}`}</span> : null}
        </div>
      </div>
    );
  }
  if (facts.file) {
    const { file } = facts;
    const size = formatSize(file.size);
    return (
      <div data-testid="result-tile" style={wrap}>
        <div data-testid="result-file" style={{ display: "flex", alignItems: "center", gap: space[2], minWidth: 0 }}>
          <FileMark kind={file.kind} />
          <span style={{ display: "flex", flexDirection: "column", gap: space[1], minWidth: 0 }}>
            {titled ? null : <span style={{ ...text(textStep.body, 500, t.text), ...ellipsis }}>{file.name}</span>}
            <Quiet>{[FILE_WORD[file.kind], size].filter(Boolean).join(" · ")}</Quiet>
          </span>
        </div>
      </div>
    );
  }
  const model = facts.model;
  return (
    <div data-testid="result-tile" style={wrap}>
      <span data-testid="result-model" style={{ ...text(textStep.body, 500, t.text), overflowWrap: "anywhere" }}>{model?.baseModel ? `Based on ${model.baseModel}` : "A trained model"}</span>
      {model?.method ? <span style={{ ...text(textStep.meta, 400, t.text2), overflowWrap: "anywhere" }}>{model.method}</span> : null}
    </div>
  );
}

/* ── the footer every tile ends with (CA-15 P10) ── */

/**
 * One mono line (11.5, `--label`) of at most three facts, and at most one text link on its right. Nothing at all when it has
 * neither: a fact that does not exist is left out by its caller, and this draws no empty row.
 */
export function TileFooter({ facts, lead, first, link, extra, indent = 0, last, plain = false }: { /** LP-02: "Defines Reviews repeat", a link, before everything else on the line. */ lead?: ReactNode; /** TR-04: drawn before the facts, on the same line: "Used in 5 and 7". */ first?: ReactNode; facts: readonly (string | null | undefined | false)[]; link?: ReactNode; /** A control that shares the line, drawn before the link (the hover-only "Send with Step n"). */ extra?: ReactNode; indent?: number; /** CN-03: drawn in place of the last fact, in the same span: the count row with its links. */ last?: ReactNode; /** TR-05: a command's facts are read as words, not as data: in the text face, on a second line where a phone has no room. */ plain?: boolean }) {
  /* BP-04: a step shown in full has every fact, on as many lines as they take. */
  const full = useTileFull();
  const every = facts.filter((fact): fact is string => Boolean(fact));
  const shown = full ? every : every.slice(0, 3);
  /* LC-00: the dev check outlines a "Last used" fact under a "since" line the tile already draws. Nothing is left out yet. */
  const said = useSaidAbove();
  const lastUsed = shown.some((fact) => fact.startsWith("Last used")) ? saidProps(said, { kind: "lastUsed" }) : {};
  if (shown.length === 0 && !lead && !first && !link && !extra) return null;
  return (
    <div data-testid="tile-footer" style={{ ...TILE_FOOT, paddingLeft: indent }}>
      {shown.length > 0 || first || lead ? (
        /* CN-03: a row with the count row's links is never cut, or a link would be cut with it: where it does not fit (a phone) it
           takes a second line of the same height, as a step shown in full does. */
        <span data-testid="tile-footer-facts" {...lastUsed} style={wholeIf(full || Boolean(last) || Boolean(lead) || plain, plain ? { ...FOOT_FACTS, fontFamily: FIGTREE, ...tnum } : FOOT_FACTS)}>
          {lead}
          {lead && (first || shown.length > 0) ? " · " : null}
          {first}
          {first && shown.length > 0 ? " · " : null}
          {last ? (
            <>
              {shown.slice(0, -1).map((fact) => `${fact} · `)}
              {last}
            </>
          ) : (
            shown.join(" · ")
          )}
        </span>
      ) : null}
      {/* LC-04 (R6): "Open code", "Open check" and "Open tool" keep to the right of the row whether or not a fact is on its left. */}
      {extra ? <span style={{ flexShrink: 0, marginLeft: "auto" }}>{extra}</span> : null}
      {link ? <span style={{ flexShrink: 0, marginLeft: extra ? undefined : "auto" }}>{link}</span> : null}
    </div>
  );
}

/* ── a system prompt (CA-15 P9) ── */

/** Its text clamped to two lines, each `{variable}` drawn as a small mono chip (12, the control fill). */
export function SystemPromptTileBody({ step, indent = 0, full: whole = false }: { step: Step; indent?: number; full?: boolean }) {
  /* BP-04: a step shown in full on the build page draws its text whole, as the window does. */
  const full = useTileFull() || whole;
  const parts = splitVariables(step.text);
  return (
    <div data-testid="system-prompt-tile" style={{ paddingLeft: indent, minWidth: 0 }}>
      <p data-testid="system-prompt-text" style={{ ...text(textStep.body, 400, t.text), margin: 0, lineHeight: "22px", overflowWrap: "anywhere", whiteSpace: "pre-wrap", ...(full ? null : clamp(2)), ...measure }}>
        {parts.map((part, at) =>
          part.variable ? (
            <span key={at} data-testid="variable-chip" style={VARIABLE}>
              {part.text}
            </span>
          ) : (
            <span key={at}>{part.text}</span>
          ),
        )}
      </p>
    </div>
  );
}

/* ── a dataset (CA-15 P9) ── */

/** WD-09: the description on one line, then in mono the structure ("CSV · 240 rows · 4 fields") with the access on the right. */
export function DatasetTileBody({ step, indent = 0, sample }: { step: Step; indent?: number; /** RP-07: its sample rows, where the step is read whole. */ sample?: ReactNode }) {
  const facts = step.dataset;
  const used = useBuildConnections()?.datasetIn?.get(step.id);
  /* BP-04: a step shown in full has its description and its structure uncut. */
  const full = useTileFull();
  if (!facts) return null;
  const structure = datasetStructureLine(facts);
  const access = datasetAccessLine(facts);
  /* CN-07: the other builds that hold it, in the same line, to Builds filtered by it. */
  const elsewhere = used ? (
    <>
      {structure ? " · " : ""}
      <Link to={used.to} data-testid="dataset-in-builds" onClick={(event) => event.stopPropagation()} style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}>
        {inOtherBuildsText(used.count)}
      </Link>
    </>
  ) : null;
  return (
    <div data-testid="dataset-tile" style={{ display: "flex", flexDirection: "column", gap: space[1], paddingLeft: indent, minWidth: 0 }}>
      {facts.description ? (
        <span data-testid="dataset-description" style={wholeIf(full, { ...text(textStep.body, 400, t.text), ...ellipsis })}>
          {facts.description}
        </span>
      ) : null}
      {structure || access || elsewhere ? (
        /* CN-07: where the line is too narrow for the count, it wraps rather than hide it, and the access goes under it. */
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: space[2], minWidth: 0, ...(elsewhere ? { flexWrap: "wrap", rowGap: 0 } : null) }}>
          <span data-testid="dataset-structure" style={wholeIf(full || elsewhere !== null, { ...DATA_LINE, minWidth: 0, flex: "1 1 auto" })}>
            {structure}
            {elsewhere}
          </span>
          {access ? (
            <span data-testid="dataset-access" style={{ ...text(textStep.meta, 400, t.label), flex: "0 0 auto", whiteSpace: "nowrap" }}>
              {access}
            </span>
          ) : null}
        </div>
      ) : null}
      {sample}
    </div>
  );
}

/* ── a GitHub repository (CA-15 P9) ── */

/** Its description clamped to two lines, then how it was used on one line in `--text2`. */
export function RepoTileBody({ step, indent = 0 }: { step: Step; indent?: number }) {
  const repo = step.repo;
  /* BP-04: a step shown in full has its description and its use uncut. */
  const full = useTileFull();
  if (!repo) return null;
  const usage = repo.usage.map((use) => REPO_USAGE_LABEL[use]).join(" · ");
  if (!repo.description && !usage) return null;
  return (
    <div data-testid="repo-tile" style={{ display: "flex", flexDirection: "column", gap: space[1], paddingLeft: indent, minWidth: 0 }}>
      {repo.description ? (
        <p data-testid="repo-description" style={{ ...text(textStep.body, 400, t.text), margin: 0, lineHeight: "22px", overflowWrap: "anywhere", ...(full ? null : clamp(2)), ...measure }}>
          {repo.description}
        </p>
      ) : null}
      {usage ? (
        <span data-testid="repo-usage" style={wholeIf(full, { ...text(textStep.meta, 400, t.text2), ...ellipsis })}>
          {usage}
        </span>
      ) : null}
    </div>
  );
}

/**
 * A prompt's name: its identifier, its position in the build ("Step 3"), in `--text2`, and, when the maker gave one, their title
 * next to it in `--text`. One line, an ellipsis. Draw it inside the heading.
 */
export function PromptName({ place, title, size = 14 }: { place: string; title: string | null; size?: number }) {
  return (
    <span data-testid="prompt-name" style={{ display: "flex", alignItems: "baseline", gap: space[2], minWidth: 0, ...text(size, 500, t.text2) }}>
      <span data-testid="prompt-place" style={{ flexShrink: 0, whiteSpace: "nowrap" }}>
        {place}
      </span>
      {title ? (
        <span data-testid="prompt-own-title" style={{ color: t.text, minWidth: 0, ...ellipsis }}>
          <FindHit text={title} />
        </span>
      ) : null}
    </span>
  );
}

/** The type line a reader sees under a tile's title: the same words the composer draws above it. */
export function TypeLine({ step, indent = 0 }: { step: Pick<Step, "kind"> & Parameters<typeof typeLineOf>[0]; indent?: number }) {
  return (
    <div data-testid={`${step.kind}-eyebrow`} style={{ ...text(textStep.meta, 400, t.label), paddingLeft: indent, overflowWrap: "anywhere" }}>
      {typeLineOf(step)}
    </div>
  );
}

/** What the maker gave beyond a tile's body, as label over value. Nothing at all when there is nothing: a reader never meets an empty row. */
export function ReaderFacts({ facts, indent = 0 }: { facts: readonly ReaderFact[]; indent?: number }) {
  if (facts.length === 0) return null;
  return (
    <dl data-testid="reader-facts" style={{ margin: 0, paddingLeft: indent, display: "flex", flexDirection: "column", gap: space[2], minWidth: 0 }}>
      {facts.map((fact) => (
        <div key={fact.label} data-testid="reader-fact" style={{ display: "flex", flexDirection: "column", gap: space[1], minWidth: 0 }}>
          <dt style={text(textStep.meta, 400, t.text2)}>{fact.label}</dt>
          <dd style={{ ...text(textStep.body, 400, t.text), margin: 0, overflowWrap: "anywhere", whiteSpace: "pre-wrap", ...(fact.mono ? { fontFamily: DM_MONO, fontSize: textStep.meta } : null) }}>
            {fact.lines ? (
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: space[1] }}>
                {fact.lines.map((line, at) => (
                  <li key={at}>{line}</li>
                ))}
              </ul>
            ) : (
              fact.text
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** "Open on GitHub", the one link of a repository's footer. It opens in a new tab and never selects the tile. */
export function OpenOnGitHub({ url }: { url: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} style={{ ...TEXT_LINK_BOX, ...FOOT_LINK_STYLE }}>
      Open on GitHub
    </a>
  );
}
