/* RE-08: one breakdown, open on Drafts. What only the builder can answer first, then every detail with the step that holds it, then
 * what is still open; beside them, what readers will see of the builder's own, each with Keep back.
 *
 * PURE but for what is open on it: props in, markup out. Every word of a breakdown was written by an AI from someone's project, so it
 * is drawn as text. Counts are facts: no bar, no score, no tick. */
import { useId, useState, type CSSProperties, type ReactNode } from "react";

import { FilterChip } from "@/components/brand/FilterChip";
import { Button } from "@/components/brand/Button";
import { useRegisterPageBar } from "@/components/shell/phoneBarRegistry";
import { useIsPhone } from "@/components/shell/useMinWidth";
import type { OpenedBreakdown } from "@/lib/breakdown/breakdowns";
import { PageLink } from "@/lib/routing/PageLink";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { ConfirmDialog } from "@/pages/site/compose/referencePieces";
import { BREAKDOWN_TTL_DAYS, MAX_ANSWER_CHARS } from "../../../../supabase/functions/_shared/breakdown/limits.ts";
import type { Detail, Question, Subject } from "../../../../supabase/functions/_shared/breakdown/types.ts";

import { DraftsLayout, SideHead, TextButton } from "./DraftsFrame";
import { Chip } from "./HubSections";
import { Request } from "./StartFromFinished";
import { BREAKDOWN_COPY as COPY, bySubject, carryOnRequest, goesOn, heldLine, openGroups, placesOf, questionsInOrder, startedAt, yourPieces, type YourPiece } from "./breakdownModel";
import { Field, HubSheet, sub } from "./hubPieces";

/** What each list shows before "Show n more". */
const DETAILS_SHOWN = 8;
const NAMES_SHOWN = 3;

const PAD = "0 16px";
const title: CSSProperties = { margin: 0, fontSize: 15, fontWeight: 600, lineHeight: "20px", color: t.text, overflowWrap: "anywhere", whiteSpace: "pre-wrap" };
const quiet: CSSProperties = { ...sub, margin: 0, overflowWrap: "anywhere", whiteSpace: "pre-wrap" };
const bare: CSSProperties = { listStyle: "none", margin: 0, padding: 0 };

export interface BreakdownViewProps {
  opened: OpenedBreakdown;
  now: number;
  /** Each rejects when it wasn't stored; the page says so, and what was typed stays. */
  onAnswer: (question: string, answer: string) => Promise<void>;
  onKeep: (piece: YourPiece, keep: boolean) => Promise<void>;
  onDelete: () => void;
}

export function BreakdownView({ opened, now, onAnswer, onKeep, onDelete }: BreakdownViewProps) {
  const phone = useIsPhone();
  const [carrying, setCarrying] = useState(false);
  const [deleting, setDeleting] = useState(false);
  useRegisterPageBar({ title: opened.title });
  const { data, draft } = opened;
  const places = placesOf(draft);
  const { count, groups } = openGroups(opened);
  const pieces = yourPieces(data.details, places);
  const size = phone ? 44 : 32;
  const day = goesOn(opened.workedAt, BREAKDOWN_TTL_DAYS);

  return (
    <>
      <DraftsLayout
        label={opened.title}
        sideLabel={COPY.yours}
        sessionsSection={null}
        connectionsSection={null}
        head={
          <header style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
            <PageLink to="/drafts" data-hit="" style={{ alignSelf: "flex-start", ...sub, color: t.text2, minHeight: phone ? 44 : 24, display: "inline-flex", alignItems: "center" }}>
              {COPY.back}
            </PageLink>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
              <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                <h1 className={phone ? "sr-only" : undefined} style={{ margin: 0, fontSize: 20, fontWeight: 600, lineHeight: "24px", letterSpacing: "-0.01em", color: t.text, overflowWrap: "anywhere" }}>{opened.title}</h1>
                <p style={{ ...quiet, marginTop: 4 }}>{opened.posted ? COPY.posted : data.build_id ? COPY.drafted(opened.tool) : COPY.started(opened.tool, startedAt(opened.createdAt, now))}</p>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {data.build_id && !opened.posted ? <Button variant="secondary" size={size} href={`/compose/${data.build_id}`}>{COPY.openDraft}</Button> : null}
                {opened.posted ? null : <Button variant="secondary" size={size} onClick={() => setCarrying(true)}>{COPY.carryOn}</Button>}
              </div>
            </div>
          </header>
        }
        draftsSection={
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            {data.questions.length > 0 ? (
              <section aria-label={COPY.questions(data.questions.length)}>
                <Head title={COPY.questions(data.questions.length)} line={COPY.questionsLine} />
                <ul style={{ ...bare, padding: PAD, display: "flex", flexDirection: "column", gap: 12 }}>
                  {questionsInOrder(data.questions).map((question) => (
                    <QuestionCard key={question.key} question={question} locked={opened.posted} onAnswer={onAnswer} />
                  ))}
                </ul>
              </section>
            ) : null}
            <Details details={data.details} units={new Map(data.units.map((unit) => [unit.key, unit]))} places={places} />
            {count > 0 && !opened.posted ? (
              <section aria-label={COPY.open(count)}>
                <Head title={COPY.open(count)} line={COPY.openLine} />
                <ul style={{ ...bare, padding: PAD, display: "flex", flexDirection: "column", gap: 16 }}>
                  {groups.map((group) => (
                    <li key={group.kind} data-testid="breakdown-open">
                      <p style={title}>{group.title}</p>
                      <Names names={group.names} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        }
        hubSide={
          <>
            <section aria-label={COPY.yours}>
              <Head title={COPY.yours} line={opened.posted ? null : COPY.yoursLine} />
              {pieces.length === 0 ? <p style={{ ...quiet, padding: PAD }}>{COPY.yoursEmpty}</p> : null}
              <ul style={{ ...bare, padding: PAD, display: "flex", flexDirection: "column", gap: 20 }}>
                {pieces.map((piece) => (
                  <PieceRow key={piece.key} piece={piece} drafted={draft !== null} locked={opened.posted} onKeep={onKeep} />
                ))}
              </ul>
            </section>
            <div style={{ padding: PAD, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8 }}>
              <p style={quiet}>{COPY.goes(day)}</p>
              <Button variant="secondary" size={size} onClick={() => setDeleting(true)}>{COPY.delete}</Button>
            </div>
          </>
        }
      />
      <HubSheet open={carrying} onClose={() => setCarrying(false)} title={COPY.carryOn} description={opened.title} testId="breakdown-carry-on">
        <Request head="Ask your AI" line={COPY.carryOnLine} text={carryOnRequest(opened.title, opened.id)} links />
      </HubSheet>
      <ConfirmDialog
        open={deleting}
        title={COPY.deleteTitle}
        body={COPY.deleteBody}
        action={COPY.delete}
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false);
          onDelete();
        }}
      />
    </>
  );
}

function Head({ title: fact, line }: { title: string; line: string | null }) {
  return (
    <>
      <SideHead title={fact} />
      {line ? <p style={{ ...quiet, padding: "0 16px 12px", marginTop: -8 }}>{line}</p> : null}
    </>
  );
}

/** Names under a heading, a few and then the rest. */
function Names({ names }: { names: readonly string[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? names : names.slice(0, NAMES_SHOWN);
  return (
    <>
      <ul style={{ ...bare, marginTop: 4 }}>
        {shown.map((name, index) => <li key={index} style={quiet}>{name}</li>)}
      </ul>
      {names.length > shown.length ? <More count={names.length - shown.length} onClick={() => setAll(true)} /> : null}
    </>
  );
}

function More({ count, onClick }: { count: number; onClick: () => void }) {
  const phone = useIsPhone();
  return <TextButton onClick={onClick} style={{ marginLeft: -4, marginTop: 4, ...(phone ? { height: 44 } : null) }}>{COPY.more(count)}</TextButton>;
}

/* ── a question ── */

function QuestionCard({ question, locked, onAnswer }: { question: Question; locked: boolean; onAnswer: BreakdownViewProps["onAnswer"] }) {
  const id = useId();
  const phone = useIsPhone();
  const [writing, setWriting] = useState(false);
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(false);
  const size = phone ? 44 : 32;
  const answered = Boolean(question.answer);
  const asking = !locked && (!answered || writing);
  const box = asking && (writing || !question.guess);
  const send = (answer: string) => {
    if (busy || !answer.trim()) return;
    setBusy(true);
    onAnswer(question.key, answer.trim())
      .then(() => {
        setWriting(false);
        setWords("");
      }, () => undefined)
      .finally(() => setBusy(false));
  };
  return (
    <li data-testid="breakdown-question" style={{ display: "flex", flexDirection: "column", gap: 10, padding: 16, borderRadius: r.card, background: t.module }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <p id={`${id}-q`} style={title}>{question.text}</p>
          {answered && !writing ? <p style={{ ...quiet, marginTop: 4 }}>{question.answered_by === "builder_in_chat" ? COPY.toldAi(question.answer!) : COPY.said(question.answer!)}</p> : null}
          {asking && question.guess ? <p style={{ ...quiet, marginTop: 4 }}>{COPY.guess(question.guess)}</p> : null}
        </div>
        {answered && !writing && !locked ? (
          <TextButton aria-label={`${COPY.change}: ${question.text}`} style={phone ? { height: 44 } : undefined} onClick={() => { setWords(question.answer!); setWriting(true); }}>
            {COPY.change}
          </TextButton>
        ) : null}
      </div>
      {box ? <Field id={`${id}-a`} label={COPY.answerLabel} value={words} onChange={setWords} max={MAX_ANSWER_CHARS} rows={2} /> : null}
      {asking ? (
        <div role="group" aria-labelledby={`${id}-q`} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {box ? <Button variant="primary" size={size} disabled={busy || !words.trim()} onClick={() => send(words)}>{COPY.save}</Button> : null}
          {question.guess && !box ? <Button variant="primary" size={size} disabled={busy} onClick={() => send(COPY.yesIs(question.guess!).slice(0, MAX_ANSWER_CHARS))}>{COPY.yes}</Button> : null}
          {question.guess && !box ? <Button variant="secondary" size={size} disabled={busy} onClick={() => setWriting(true)}>{COPY.other}</Button> : null}
          {writing ? <Button variant="secondary" size={size} disabled={busy} onClick={() => setWriting(false)}>{COPY.cancel}</Button> : null}
        </div>
      ) : null}
    </li>
  );
}

/* ── the details ── */

type Units = ReadonlyMap<string, OpenedBreakdown["data"]["units"][number]>;

function Details({ details, units, places }: { details: readonly Detail[]; units: Units; places: ReturnType<typeof placesOf> }) {
  const phone = useIsPhone();
  const [subject, setSubject] = useState<Subject | null>(null);
  const [open, setOpen] = useState<ReadonlySet<Subject>>(new Set());
  const groups = bySubject(details);
  const picked = groups.some((group) => group.subject === subject) ? subject : null;
  const tall = phone ? { height: 44, borderRadius: 22 } : undefined;
  return (
    <section aria-label={COPY.details(details.length)}>
      <Head title={COPY.details(details.length)} line={details.length === 0 ? COPY.noDetails : null} />
      {groups.length > 1 ? (
        <div role="group" aria-label="Subject" style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "0 16px 12px" }}>
          <FilterChip label={COPY.allSubjects} on={picked === null} onClick={() => setSubject(null)} style={tall} />
          {groups.map((group) => <FilterChip key={group.subject} label={group.title} count={group.details.length} on={picked === group.subject} onClick={() => setSubject(group.subject)} style={tall} />)}
        </div>
      ) : null}
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {groups.filter((group) => picked === null || group.subject === picked).map((group) => {
          const most = picked === null ? NAMES_SHOWN : DETAILS_SHOWN;
          const shown = open.has(group.subject) ? group.details : group.details.slice(0, most);
          return (
            <div key={group.subject} style={{ padding: PAD }}>
              {picked === null ? <h3 style={{ ...sub, margin: "0 0 4px", fontWeight: 600, color: t.text2 }}>{group.title}</h3> : null}
              <ul style={bare}>
                {shown.map((detail) => <DetailRow key={detail.key} detail={detail} units={units} held={heldLine(detail, places)} phone={phone} />)}
              </ul>
              {group.details.length > shown.length ? <More count={group.details.length - shown.length} onClick={() => setOpen(new Set([...open, group.subject]))} /> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function DetailRow({ detail, units, held, phone }: { detail: Detail; units: Units; held: string | null; phone: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const from = detail.from.map((key) => units.get(key)).filter((unit) => unit !== undefined);
  const files = from.every((unit) => unit.kind === "file");
  return (
    <li data-testid="breakdown-detail" style={{ display: "flex", flexDirection: phone ? "column" : "row", alignItems: "flex-start", justifyContent: "space-between", gap: phone ? 8 : 16, padding: "10px 0", borderBottom: `1px solid ${t.control}` }}>
      <div style={{ minWidth: 0 }}>
        <p style={{ ...title, fontWeight: 500 }}>{detail.text}</p>
        {from.length > 0 ? (
          <button type="button" data-hit="" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} style={{ ...sub, minHeight: phone ? 44 : 24, padding: 0, border: 0, background: "transparent", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 }}>
            {files ? COPY.readFrom(from.length) : COPY.readFromOther(from.length)}
          </button>
        ) : detail.known === "told" ? <p style={quiet}>{COPY.told}</p> : null}
        <ul id={id} hidden={!open} style={bare}>{from.map((unit) => <li key={unit.key} style={quiet}>{unit.name}</li>)}</ul>
      </div>
      {held ? <Held>{held}</Held> : null}
    </li>
  );
}

const Held = ({ children }: { children: ReactNode }) => (
  <span style={{ flexShrink: 0, maxWidth: 280, overflow: "hidden" }}><Chip>{children}</Chip></span>
);

/* ── what readers will see ── */

function PieceRow({ piece, drafted, locked, onKeep }: { piece: YourPiece; drafted: boolean; locked: boolean; onKeep: BreakdownViewProps["onKeep"] }) {
  const phone = useIsPhone();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const keep = (on: boolean) => {
    if (busy) return;
    setBusy(true);
    onKeep(piece, on).catch(() => undefined).finally(() => setBusy(false));
  };
  const size = phone ? 44 : 32;
  return (
    <li data-testid="breakdown-piece" style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
      <div style={{ minWidth: 0 }}>
        <p style={title}>{piece.name}</p>
        <p style={{ ...quiet, marginTop: 2, ...(piece.kept ? null : { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }) }}>{piece.kept ? COPY.keptLine : piece.line}</p>
      </div>
      {locked ? null : (
        <Button variant="secondary" size={size} disabled={busy} aria-label={`${piece.kept ? COPY.show : COPY.keepBack}: ${piece.name}`} onClick={() => (piece.kept ? keep(false) : drafted ? setAsking(true) : keep(true))}>
          {piece.kept ? COPY.show : COPY.keepBack}
        </Button>
      )}
      <ConfirmDialog
        open={asking}
        title={COPY.keepTitle(piece.name)}
        body={COPY.keepBody}
        action={COPY.keepBack}
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          keep(true);
        }}
      />
    </li>
  );
}
