// StepCard: the step in full, in the picture's place (ST-02 Part 1, ST-03 Part 1).
//
// The head is the tile's number badge and "kind · model"; under it the step's own words in the tile's prompt box (a prompt) or a
// hairline frame (every other kind), then what came of it: the Response, a check's result, when an agent runs, a decision's answer.
// Under that, whatever else the builder filled in, as the step's window reads it. The title is not in the card: it stands under the
// card on the phone and in the panel on desktop, so it is said once.
//
// The card is as tall as its content up to its space. Taller, it scrolls inside and its last 40 fade until the end is reached.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { ReaderAttachmentStrip, MessageMetaLine } from "@/components/build/AttachmentStrip";
import { Certainty } from "@/components/build/Certainty";
import { ChangedText } from "@/components/build/ChangedText";
import { MakingText } from "@/components/build/make/MakingText";
import { CodeReader } from "@/components/build/CodeReader";
import { PieceRecord } from "@/components/build/windowParts";
import { TileCostLines } from "@/components/build/CostLines";
import { GapsLine, PromptFacts, RebuildsRead, ShapeRead, replyGapsOf } from "@/components/build/FullPromptWindow";
import { LinkLines } from "@/components/build/LinkLines";
import { AgentBody as AgentWindowBody, DecisionBody, FieldRows, Facts, PART_WINDOW_COPY, Section, TileBody, type PartWindowProps } from "@/components/build/PartWindow";
import { RecordedIn, useDefined } from "@/components/build/DefinedLinks";
import { GroupCrumb } from "@/components/build/groupTrail";
import { PromptReaderSections, readerSectionsOf } from "@/components/build/readerSections";
import { CreditLine } from "@/components/build/stepWindowKit";
import { ResultTileBody } from "@/components/build/tileBodies";
import { Button } from "@/components/brand/Button";
import { numberedLines } from "@/components/code/lineModel";
import { STEP } from "@/components/post/media/viewerRecipe";
import { answerWord, decisionLines, runsWhenLabel, sourceNote, sureOf } from "@/lib/build/decision";
import { callsOf } from "@/lib/build/decisionCopy";
import { definesOf } from "@/lib/build/agentCode";
import { changesLine } from "@/lib/build/changes";
import { effectiveSettings } from "@/lib/build/effectiveSettings";
import { TriedSection } from "@/components/build/TriedSection";
import { subagentFactsIn } from "@/lib/build/stepModels";
import { commandsOf } from "@/lib/build/triedWith";
import { manualWhereLabel, metLine, resultHolds, type Step } from "@/lib/build/graph";
import { metaLine } from "@/lib/build/attachments";
import { isMessage } from "@/lib/build/copyTogether";
import { REPLY_KIND_COPY, replyLabelOf } from "@/lib/build/replyKind";
import type { ReaderResult } from "@/lib/build/readerSteps";
import type { StepViewerResult, StepViewerStep } from "@/lib/build/stepViewer";
import { refTo } from "@/lib/build/thread";
import { formatSize } from "@/lib/build/readerSteps";
import { modelLabel } from "@/lib/models/registry";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";
import { VALUE_SOURCE_COPY } from "@/lib/build/valueSource";
import { ManualThumb } from "@/pages/site/compose/ManualThumb";
import { NumberBadge } from "@/pages/site/compose/tileRecipes";
import { OutputChip } from "@/pages/site/build/EdgeTabs";

import { STEP_VIEWER_COPY } from "./stepViewerCopy";

const F = STEP.frame;

/** The card's measures, in either layout. */
interface Sizes {
  radius: number;
  padY: number;
  padX: number;
  gap: number;
  headSize: number;
  headGap: number;
  text: number;
  line: number;
  boxY: number;
  boxX: number;
  answerLabel: number;
  answer: number;
  answerLine: number;
  answerGap: number;
  code: number;
  codeLine: number;
  numbers: number;
  numbersGap: number;
  file: number;
}

const sizesOf = (phone: boolean): Sizes => {
  const c = phone ? STEP.phoneCard : STEP.desktopCard;
  return {
    radius: c.radius,
    padY: "padding" in c ? c.padding : c.paddingY,
    padX: "padding" in c ? c.padding : c.paddingX,
    gap: c.gap,
    headSize: c.headSize,
    headGap: c.headGap,
    text: c.textSize,
    line: c.textLine,
    boxY: c.boxPaddingY,
    boxX: c.boxPaddingX,
    answerLabel: c.responseLabel,
    answer: c.responseSize,
    answerLine: c.responseLine,
    answerGap: c.responseGap,
    code: c.codeSize,
    codeLine: c.codeLine,
    numbers: c.codeNumbers,
    numbersGap: c.codeNumbersGap,
    file: c.filePadding,
  };
};

export interface StepCardContext {
  phone: boolean;
  /** The build's steps, sessions, names and outputs, as its windows read them. */
  parts: Pick<PartWindowProps, "steps" | "groups" | "names" | "outputs" | "tree">;
  /** A row inside the card that names a step: a link's `to`. */
  onGo: (to: string) => void;
  say: (words: string) => void;
}

/* ── the shell ── */

/** Whether the scroller holds more than it shows, and whether its end is in view. */
export function useOverflow() {
  const el = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState({ over: false, end: true });
  const read = useCallback(() => {
    const box = el.current;
    if (!box) return;
    const over = box.scrollHeight > box.clientHeight + 1;
    const end = !over || box.scrollTop + box.clientHeight >= box.scrollHeight - 1;
    setState((was) => (was.over === over && was.end === end ? was : { over, end }));
  }, []);
  useLayoutEffect(read);
  useEffect(() => {
    const box = el.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    const seen = new ResizeObserver(read);
    seen.observe(box);
    for (const child of box.children) seen.observe(child);
    return () => seen.disconnect();
  }, [read]);
  return { el, ...state, read };
}

/** The card: the head, then what scrolls. `live`: it is the item on screen, so the walks can find what scrolls. */
function CardShell({ phone, live, head, children, padding }: { phone: boolean; live: boolean; head: ReactNode; children: ReactNode; padding?: number }) {
  const s = sizesOf(phone);
  const { el, over, end, read } = useOverflow();
  const fade = over && !end ? `linear-gradient(to bottom, black calc(100% - ${STEP.cardFade}px), transparent)` : undefined;
  return (
    <div
      data-viewer-media=""
      data-step-card=""
      style={{ display: "flex", flexDirection: "column", gap: s.gap, boxSizing: "border-box", width: "100%", maxHeight: "100%", minHeight: 0, padding: padding ?? `${s.padY}px ${s.padX}px`, borderRadius: s.radius, background: t.surface, color: t.text, overflow: "hidden" }}
    >
      <div data-viewer-rest="" style={{ display: "flex", alignItems: "center", gap: s.headGap, flexShrink: 0, minWidth: 0, fontFamily: FIGTREE, fontSize: s.headSize, lineHeight: "20px", color: t.text2 }}>
        {head}
      </div>
      <div
        ref={el}
        data-viewer-rest=""
        data-viewer-scroll="edge"
        {...(live ? { "data-step-card-scroll": "" } : null)}
        data-fade={fade ? "" : undefined}
        tabIndex={over ? 0 : undefined}
        onScroll={read}
        style={{ flex: "0 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", display: "flex", flexDirection: "column", gap: s.gap, touchAction: over ? "pan-y" : "none", outlineOffset: 2, maskImage: fade, WebkitMaskImage: fade }}
      >
        {children}
      </div>
    </div>
  );
}

/* ── the parts ── */

const words = (s: Sizes, color = t.text): CSSProperties => ({ fontFamily: FIGTREE, fontSize: s.text, lineHeight: `${s.line}px`, color, margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" });

/** What the step says: the tile's prompt box, or a hairline frame for every other kind. */
function WordsBox({ s, prompt = false, children }: { s: Sizes; prompt?: boolean; children: ReactNode }) {
  return (
    <div data-step-words="" style={{ flexShrink: 0, boxSizing: "border-box", padding: `${s.boxY}px ${s.boxX}px`, borderRadius: F.radius, background: prompt ? t.notepad : undefined, boxShadow: `inset 0 0 0 ${F.rule}px ${prompt ? t.notepadEdge : t.hairline}`, ...words(s) }}>
      {children}
    </div>
  );
}

/** What came of it, in the tile's response colours: the label, then the words. */
function Came({ s, label, testId, note, children }: { s: Sizes; label: string; testId: string; note?: string | null; children: ReactNode }) {
  return (
    <div data-testid={testId} style={{ flexShrink: 0, display: "flex", flexDirection: "column", gap: s.answerGap, fontFamily: FIGTREE }}>
      <span style={{ fontSize: s.answerLabel, lineHeight: "20px", color: t.label }}>{label}</span>
      <div style={{ fontSize: s.answer, lineHeight: `${s.answerLine}px`, color: t.text2, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{children}</div>
      {note ? <span style={{ fontSize: s.answerLabel, lineHeight: "20px", color: t.label }}>{note}</span> : null}
    </div>
  );
}

/** Every line, numbered, in a hairline frame. A long line scrolls sideways; the numbers are never copied. */
function CodeFrame({ s, text, label = STEP_VIEWER_COPY.code }: { s: Sizes; text: string; label?: string }) {
  const count = numberedLines(text);
  const mono: CSSProperties = { fontFamily: DM_MONO, fontSize: s.code, lineHeight: `${s.codeLine}px`, tabSize: 2 };
  return (
    <div data-step-code="" style={{ ...mono, flexShrink: 0, display: "flex", gap: s.numbersGap, boxSizing: "border-box", padding: `${F.codePaddingY}px ${s.numbersGap}px ${F.codePaddingY}px 0`, borderRadius: F.radius, boxShadow: `inset 0 0 0 ${F.rule}px ${t.hairline}`, minWidth: 0 }}>
      <pre aria-hidden="true" style={{ ...mono, margin: 0, width: s.numbers, flexShrink: 0, textAlign: "right", color: t.label, userSelect: "none", fontVariantNumeric: "tabular-nums" }}>
        {Array.from({ length: count }, (_, at) => at + 1).join("\n")}
      </pre>
      <pre tabIndex={0} aria-label={label} style={{ ...mono, margin: 0, flex: "1 1 0", minWidth: 0, overflowX: "auto", overflowY: "hidden", touchAction: "pan-x pan-y", color: t.text }}>
        <code style={{ font: "inherit" }}>{text}</code>
      </pre>
    </div>
  );
}

/** A file: its chip, its one line, its size, and Download where the file can be had. */
function FileFrame({ s, step, item }: { s: Sizes; step: Step; item: StepViewerStep }) {
  const file = item.entry.file ?? item.entry.makes.find((one) => one.id === step.id) ?? null;
  const name = step.fileFacts?.name || step.filename || file?.name || item.title;
  const line = step.text.trim();
  const size = file?.size ?? (step.fileFacts?.size ? formatSize(step.fileFacts.size) : null);
  return (
    <div data-step-file="" style={{ flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: F.fileGap, boxSizing: "border-box", padding: s.file, borderRadius: F.radius, boxShadow: `inset 0 0 0 ${F.rule}px ${t.hairline}`, minWidth: 0 }}>
      <OutputChip name={name} ink={t.text2} edge={t.line} cut />
      {line ? <p style={words(s)}>{line}</p> : null}
      {size || step.rows ? <span style={{ fontFamily: DM_MONO, fontSize: F.fileSize, lineHeight: "18px", color: t.label }}>{[size, step.rows ? `${step.rows} cases` : null].filter(Boolean).join(" · ")}</span> : null}
      {file?.download ? (
        <Button variant="secondary" size={32} href={file.download} aria-label={`${PART_WINDOW_COPY.download} ${name}`} {...{ download: name }}>
          {PART_WINDOW_COPY.download}
        </Button>
      ) : null}
    </div>
  );
}

/** What a file's window shows besides: its picture, or its first lines. */
function FilePreview({ s, step }: { s: Sizes; step: Step }) {
  const facts = step.fileFacts;
  if (!facts) return null;
  if (facts.kind === "picture") return facts.mediaId ? <ManualThumb mediaId={facts.mediaId} size={160} /> : null;
  return facts.preview.length > 0 ? <CodeFrame s={s} text={facts.preview.join("\n")} /> : null;
}

/* ── each kind ── */

function PromptBody({ s, step, ctx }: { s: Sizes; step: Step; ctx: StepCardContext }) {
  const defined = useDefined(step, { steps: ctx.parts.steps, outputs: ctx.parts.outputs, onGo: ctx.onGo });
  const settings = effectiveSettings({ steps: ctx.parts.steps, groups: ctx.parts.groups }, step.id);
  const tool = settings?.tool ?? step.tool;
  const strip = step.attachments?.length ? <ReaderAttachmentStrip attachments={step.attachments} phone={ctx.phone} /> : null;
  const sections = readerSectionsOf(step, tool, null, settings?.effort).length > 0;
  return (
    <>
      {step.attachmentsAt === "after" ? null : strip}
      <WordsBox s={s} prompt>
        <MakingText id={step.id} text={step.text}>
          <ChangedText text={step.text} changes={step.changes} />
        </MakingText>
      </WordsBox>
      {step.attachmentsAt === "after" ? strip : null}
      {defined}
      {step.reply ? (
        <Came s={s} label={replyLabelOf(step.replyKind)} testId="step-response" note={step.replyKind === "summary" ? REPLY_KIND_COPY.writtenByBuilderNoFile : null}>
          {step.reply}
        </Came>
      ) : null}
      <GapsLine gaps={replyGapsOf(step)} />
      {step.fromOutput && !subagentFactsIn(step) ? <p data-testid="step-from-output" style={{ fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", color: t.label, margin: 0 }}>{VALUE_SOURCE_COPY.fromOutput}</p> : null}
      {subagentFactsIn(step) ? <PromptFacts step={step} model={settings?.model || step.model} /> : null}
      {step.outputShape ? <ShapeRead shape={step.outputShape} /> : null}
      {step.changes?.length ? <p style={{ fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", color: t.label, margin: 0 }}>{changesLine(step.changes.length)}</p> : null}
      {isMessage(step) && !sections ? <MessageMetaLine line={metaLine(null, step.settings, step.context)} /> : null}
      {sections ? <PromptReaderSections step={step} tool={tool} model={null} effort={settings?.effort} phone={ctx.phone} context={step.title ?? step.defaultTitle} variablesSaid={Boolean(defined)} /> : null}
      <RebuildsRead stepId={step.id} />
    </>
  );
}

function CodeBody({ s, step, ctx, parts }: { s: Sizes; step: Step; ctx: StepCardContext; parts: PartWindowProps }) {
  const view = step.codeView;
  const defined = useDefined(step, { steps: parts.steps, outputs: parts.outputs, onGo: ctx.onGo });
  const goTo = (id: string) => ctx.onGo(refTo({ kind: "node", id }));
  // Changes, or code that was not shared, has no lines of its own to number: the window's own reading of it, whole.
  if (view && (view.notShared || view.changes)) return <CodeReader step={step} defined={defined} groups={parts.groups} say={ctx.say} onGo={goTo} />;
  return (
    <>
      <CodeFrame s={s} text={step.text} />
      {view ? (
        <CodeReader step={step} defined={defined} groups={parts.groups} say={ctx.say} onGo={goTo} codeShown />
      ) : (
        <>
          <Facts facts={[step.filename, step.language, step.entrypoint ? "start reading here" : null].filter((fact): fact is string => Boolean(fact))} />
          <LinkLines lines={[...callsOf(step.id, parts.steps), ...definesOf(step.id, parts.steps)]} onOpen={goTo} />
          {defined}
          <PieceRecord step={step} groups={parts.groups} />
        </>
      )}
    </>
  );
}

function FileBody({ s, step, item, parts }: { s: Sizes; step: Step; item: StepViewerStep; parts: PartWindowProps }) {
  const defined = useDefined(step, parts);
  return (
    <>
      <FileFrame s={s} step={step} item={item} />
      <FilePreview s={s} step={step} />
      {defined}
      <PieceRecord step={step} groups={parts.groups} />
    </>
  );
}

function CheckBody({ s, step, ctx }: { s: Sizes; step: Step; ctx: StepCardContext }) {
  const { steps, outputs, groups } = ctx.parts;
  const commands = useMemo(() => commandsOf(steps, outputs, groups), [steps, outputs, groups]);
  const check = step.check;
  const last = check?.runs?.length ? check.runs[0] : check && check.passed !== null && check.total !== null ? { passed: check.passed, total: check.total } : null;
  const earlier = (check?.runs ?? []).slice(1);
  return (
    <>
      <WordsBox s={s}>{[check?.tested, check?.passing].map((line) => line?.trim()).filter(Boolean).join("\n") || step.text.trim() || PART_WINDOW_COPY.nothing}</WordsBox>
      {last ? (
        <Came s={s} label={STEP_VIEWER_COPY.checkResult} testId="step-check-result">
          {STEP_VIEWER_COPY.passed(last.passed, last.total)}
        </Came>
      ) : null}
      {check?.onFail ? (
        <Section label={PART_WINDOW_COPY.onFail}>
          <p style={{ ...words(s), fontSize: s.answer, lineHeight: `${s.answerLine}px` }}>{check.onFail}</p>
        </Section>
      ) : null}
      {earlier.length > 0 ? <Facts facts={earlier.map((run) => metLine(run.passed, run.total))} /> : null}
      {/* TR-08: the commands it was tried with, each going to its own window. */}
      <TriedSection tried={check?.tried} commands={commands} maker={false} onOpen={(id) => ctx.onGo(refTo({ kind: "node", id }))} />
    </>
  );
}

/** An agent or a team: its instructions and when it starts, then the four blocks its window reads (AG-07), without saying those two again. */
function AgentBody({ s, step, ctx, parts }: { s: Sizes; step: Step; ctx: StepCardContext; parts: PartWindowProps }) {
  return (
    <AgentWindowBody
      step={step}
      props={parts}
      say={ctx.say}
      more={[]}
      lead={(work) => {
        const starts = work.rows.find((row) => row.key === "starts");
        const instructions = work.instructions || work.rows.find((row) => row.key === "instructions")?.value;
        return (
          <>
            {instructions ? <WordsBox s={s}><MakingText id={step.id} text={instructions}>{instructions}</MakingText></WordsBox> : null}
            {starts ? (
              <Came s={s} label={STEP_VIEWER_COPY.trigger} testId="step-runs" note={starts.source}>
                {starts.value}
              </Came>
            ) : null}
          </>
        );
      }}
    />
  );
}

function DecisionCard({ s, step, ctx, parts }: { s: Sizes; step: Step; ctx: StepCardContext; parts: PartWindowProps }) {
  const facts = step.decision;
  if (!facts) return <WordsBox s={s}>{step.text.trim() || PART_WINDOW_COPY.nothing}</WordsBox>;
  const asked = decisionLines({ questions: facts.questions, answer: null });
  const answers = facts.questions.flatMap((q) => {
    const a = facts.answer?.[q.id] ?? facts.expected?.[q.id];
    return a ? [{ q, a, sure: sureOf(q, a) }] : [];
  });
  const note = facts.answer && !answers.some((one) => one.sure !== undefined) ? sourceNote(facts.source) : null;
  return (
    <>
      <WordsBox s={s}>{facts.questions.map((q, at) => [asked[at].text, q.instructions?.trim()].filter(Boolean).join("\n")).join("\n\n")}</WordsBox>
      {answers.length > 0 ? (
        <Came s={s} label={STEP_VIEWER_COPY.answer} testId="step-answer" note={note}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {answers.map(({ q, a, sure }) =>
              sure !== undefined ? <Certainty key={q.id} answer={answerWord(q, a)} share={sure} probabilities={a.probabilities} source={facts.answer?.[q.id] ? facts.source : "original"} /> : <span key={q.id}>{answerWord(q, a)}</span>,
            )}
          </div>
        </Came>
      ) : null}
      <DecisionBody step={step} props={parts} say={ctx.say} answered />
    </>
  );
}

function ManualBody({ s, step }: { s: Sizes; step: Step }) {
  const lines = step.lines?.length ? step.lines : step.text.split("\n").filter((line) => line.trim());
  const where = step.where ?? (step.tool ? ({ kind: "app", name: step.tool, url: null } as const) : null);
  return (
    <>
      <WordsBox s={s}>
        {lines.length > 1 ? (
          <ol style={{ margin: 0, paddingLeft: 20 }}>
            {lines.map((line, at) => (
              <li key={at}>{line}</li>
            ))}
          </ol>
        ) : (
          lines[0] || PART_WINDOW_COPY.nothing
        )}
      </WordsBox>
      {where ? <Facts facts={[manualWhereLabel(where)]} /> : null}
      {step.mediaId ? <ManualThumb mediaId={step.mediaId} size={48} /> : null}
    </>
  );
}

/* ── the step ── */

export function StepCard({ item, ctx, live }: { item: StepViewerStep; ctx: StepCardContext; live: boolean }) {
  const { step } = item.entry;
  const s = sizesOf(ctx.phone);
  const parts: PartWindowProps = { ...ctx.parts, open: null, onClose: () => undefined, onGo: ctx.onGo };
  const model = item.model ? modelLabel(item.model) || item.model : null;
  const asks = step.runsWhen ? runsWhenLabel(step.runsWhen, ctx.parts.steps.find((one) => one.id === step.runsWhen?.decision)?.decision?.questions.find((q) => q.id === step.runsWhen?.question)) : null;
  let body: ReactNode;
  /** The kinds whose window draws the fields itself: a prompt's are sections of their own. */
  let fields = true;
  switch (step.kind) {
    case "prompt":
    case "system_prompt":
      body = <PromptBody s={s} step={step} ctx={ctx} />;
      fields = step.kind !== "prompt";
      break;
    case "code":
      body = <CodeBody s={s} step={step} ctx={ctx} parts={parts} />;
      break;
    case "file":
      body = <FileBody s={s} step={step} item={item} parts={parts} />;
      break;
    case "check":
      body = <CheckBody key={step.id} s={s} step={step} ctx={ctx} />;
      break;
    case "agent":
    case "team":
      body = <AgentBody key={step.id} s={s} step={step} ctx={ctx} parts={parts} />;
      fields = false;
      break;
    case "decision":
      body = <DecisionCard s={s} step={step} ctx={ctx} parts={parts} />;
      break;
    case "manual":
      body = <ManualBody s={s} step={step} />;
      break;
    default:
      // A tool, a dataset, a repository, a retrieval: as its window reads it, in the hairline frame.
      body = (
        <WordsBox s={s}>
          <div style={{ display: "flex", flexDirection: "column", gap: s.gap, whiteSpace: "normal" }}>
            <TileBody step={step} props={parts} say={ctx.say} />
          </div>
        </WordsBox>
      );
  }
  return (
    <CardShell
      phone={ctx.phone}
      live={live}
      head={
        <>
          <NumberBadge>{item.number}</NumberBadge>
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{[item.kindWord, model].filter(Boolean).join(" · ")}</span>
        </>
      }
    >
      <GroupCrumb id={step.id} title={item.title} onGo={ctx.onGo} />
      {body}
      {asks ? <Facts facts={[asks]} /> : null}
      <TileCostLines step={step} audience="reader" groups={ctx.parts.groups} />
      {fields ? <FieldRows step={step} names={ctx.parts.names ?? {}} /> : null}
      <CreditLine credit={step.credit} />
      <RecordedIn id={step.id} onGo={ctx.onGo} />
    </CardShell>
  );
}

/* ── the Result ── */

export function ResultCard({ item, result, phone, live }: { item: StepViewerResult; result: ReaderResult | null; phone: boolean; live: boolean }) {
  const R = STEP.result;
  return (
    <CardShell phone={phone} live={live} padding={phone ? R.phonePadding : R.desktopPadding} head={STEP_VIEWER_COPY.result}>
      <p style={{ fontFamily: FIGTREE, fontSize: phone ? R.phoneSize : R.desktopSize, lineHeight: `${phone ? R.phoneLine : R.desktopLine}px`, fontWeight: R.weight, color: t.text, margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.text ?? STEP_VIEWER_COPY.noResult}</p>
      {result && resultHolds(result.facts) ? <ResultTileBody facts={result.facts} /> : null}
    </CardShell>
  );
}
