/* LP-06: three things a builder says by hand, each on `ProgressionWindow`, one question a screen.

   RAN BESIDE OTHER SESSIONS, from a session's menu: 2 questions. Which sessions ran at the same time, and where their work came together.
   REPEATS, from the menu of a step with steps selected: 3 questions, and 1 when the builder asked each time, which makes nothing.
   AGENTS THIS STEP STARTED, from a step's menu: 3 questions. How many, the setups and their tasks, and where the replies were combined.

   The last question's button is Done, which saves. What is there already, and Edit in a group's window, open on the review. The words are
   text: a picked file is read for its lines (`loopFiles.ts`), and nothing in it is run. Counts never need the conversations. */

import { useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { useLinksHeld } from "@/components/build/DefinedLinks";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { RULE_LINES, type LinkRule } from "@/lib/build/buildLinks";
import { LINK_LINE_MAX, LINK_TASKS_MAX } from "@/lib/build/buildLinkWrites";
import { groupKey, KIND_NAME, stepLabel, stepTitle, type SessionGroup, type Step } from "@/lib/build/graph";
import { joinOf } from "@/lib/build/joins";
import { LINK_GROUP_COPY, type LinkBuild } from "@/lib/build/linkGroups";
import { besideLink, definersKept, definitionChoices, linkFlowOf, repeatsBy, repeatsLink, ruleWords, startedAnswers, startedLink, tasksIn, whereOf, type BesideAnswers, type CameTogetherAnswer, type LinkAsk, type LinkFlow, type MadeLink, type RepeatsBy, type SetupAnswer, type StartedAnswers } from "@/lib/build/linkMaking";
import { linkPiecesOf, stepWord, type LinkPiece, type LinkPieces } from "@/lib/build/linkPieces";
import { linesFromOf, linesReadOf, newestOf, saysAny } from "@/lib/build/definitionVersions";
import { ruleOfWords } from "@/lib/build/loopFiles";
import { branchNamesOf, branchOf, branchUse } from "@/lib/build/sessionBranches";
import type { EdgeContext } from "@/lib/build/stepEdges";
import type { LinkCount } from "@/lib/build/teamLinks";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import { CheckRows, type CheckRow } from "./CheckRows";
import { ChoiceRows } from "./ChoiceRows";
import { LINK_MAKING_COPY } from "./linkMakingCopy";
import { Alert, Block, BlockHead, FieldArea, FieldInput, Hint, Inline, LabelText, NARROW, Row, TextLink } from "./modalRecipes";
import { PickMenu } from "./PickMenu";
import { text } from "./refinedStyles";
import { ProgressionWindow, type ProgressionScreen } from "./ProgressionWindow";
import { shortDate } from "./sourcesModel";
import { CountField } from "./TeamTogether";

/** Before "Show all". */
const FILES_FIRST = 6;
const SESSIONS_FIRST = 8;
const PIECES_FIRST = 5;

/** The page's own windows a flow can open over itself, for a piece the build does not have yet. */
export interface LinkMakingAdds {
  file?: () => void;
  setup?: () => void;
}

interface FlowProps<F extends LinkFlow> {
  flow: F;
  build: LinkBuild;
  pieces: LinkPieces;
  phone: boolean;
  adds: LinkMakingAdds;
  onSave: (made: MadeLink) => void;
  onClose: () => void;
  start?: string | null;
}

const dotted = (words: readonly (string | null | undefined | false)[]): string => words.filter(Boolean).join(" · ");
const sessionLine = (session: SessionGroup): string => dotted([LINK_MAKING_COPY.session(session.number), session.tool, session.title]);
/** A new link's id, kept while its window is open. */
const useLinkId = (was: { id: string } | null): string => useState(() => was?.id ?? crypto.randomUUID())[0];

/** The pieces the build gained while a window over this one was adding one. */
function useAdded(ids: readonly string[]): { wait: () => void; added: string | null; taken: () => void } {
  const [before, setBefore] = useState<readonly string[] | null>(null);
  return { wait: () => setBefore(ids), added: before ? (ids.find((id) => !before.includes(id)) ?? null) : null, taken: () => setBefore(null) };
}

/** "Another step": any step of the build, in the picker the forms use. */
function StepPick({ steps, value, onChange, phone }: { steps: readonly Step[]; value: string | null; onChange: (id: string) => void; phone: boolean }) {
  return <PickMenu field label={LINK_MAKING_COPY.pickStep} placeholder={LINK_MAKING_COPY.choose} phone={phone} value={value} onChange={onChange} options={steps.map((step) => ({ value: step.id, label: `${stepLabel(step.number)} · ${stepTitle(step)}` }))} />;
}

/* ── ran beside ── */

function Beside({ flow, build, phone, onSave, onClose, start }: FlowProps<Extract<LinkFlow, { kind: "beside" }>>) {
  const COPY = LINK_MAKING_COPY.beside;
  const uid = useId();
  const id = useLinkId(flow.link);
  const sessions = useMemo(() => (build.groups ?? []).filter((group) => !group.implicit), [build.groups]);
  const self = sessions.find((session) => groupKey(session) === flow.self);
  const order = sessions.map(groupKey);
  const at = order.indexOf(flow.self);
  /** The sessions with a branch of their own first, then the nearest: the ones after it, then the ones before. */
  const others = [...sessions].filter((session) => session !== self).sort((a, b) => Number(!branchOf(a)) - Number(!branchOf(b)) || Math.abs(order.indexOf(groupKey(a)) - at) - Math.abs(order.indexOf(groupKey(b)) - at) || order.indexOf(groupKey(b)) - order.indexOf(groupKey(a)));
  const [chosen, setChosen] = useState<string[]>(() => (flow.link?.parts ?? []).flatMap((part) => (part.type === "session" && part.key !== flow.self ? [part.key] : [])));
  const members = [flow.self, ...chosen];
  const ctx: EdgeContext = { steps: build.steps, outputs: build.outputs, groups: build.groups, names: build.names ?? branchNamesOf(build.groups ?? []) };
  /** The steps that already take in the work of two or more of them: worked out from their inputs, never from their words. */
  const joins = build.steps.filter((step) => (joinOf(step, ctx, [])?.filter((session) => members.includes(groupKey(session))).length ?? 0) > 1);
  const [said, setSaid] = useState<Pick<BesideAnswers, "where" | "step"> | null>(() => (flow.link?.joinedIn ? whereOf(flow.link, joins.map((step) => step.id)) : null));
  const { where, step } = said ?? (joins[0] ? { where: "step" as const, step: joins[0].id } : { where: null, step: null });
  const opened = useRef(JSON.stringify([chosen, said]));

  const sessionOf = (one: Step): SessionGroup | undefined => sessions.find((session) => session.stepNumbers.includes(one.number));
  const nameOf = (session: SessionGroup): string => sessionLine(session);
  const save = () => {
    const link = besideLink(id, flow.self, { others: chosen, where, step }, order, flow.link);
    const held = sessions.filter((session) => members.includes(groupKey(session)));
    const last = held[held.length - 1];
    const after = [...build.steps].reverse().find((one) => last?.stepNumbers.includes(one.number));
    onSave({ link, ...(where === "add" ? { addStep: { uses: held.filter((session) => branchOf(session)).map(branchUse), afterId: after?.id ?? null, session: last ? groupKey(last) : null, sessions: held.length } } : null) });
  };
  const named = step ? build.steps.find((one) => one.id === step) : undefined;
  const whereAnswer = where === "separate" ? COPY.separateLine : where === "not_recorded" ? LINK_MAKING_COPY.notRecorded : where === "add" ? COPY.add : named ? `${stepLabel(named.number)} · ${stepTitle(named)}` : null;

  const questions: ProgressionScreen<null>[] = [
    {
      id: "which",
      title: COPY.which,
      help: COPY.branches,
      required: true,
      answered: chosen.length > 0,
      answer: sessions.filter((session) => chosen.includes(groupKey(session))).map((session) => LINK_MAKING_COPY.session(session.number)).join(", ") || null,
      render: () => (
        <Block noRule testId="link-sessions">
          <CheckRows
            label={COPY.which}
            phone={phone}
            chosen={chosen}
            onChange={setChosen}
            first={SESSIONS_FIRST}
            showAll={COPY.all}
            rows={others.map((session): CheckRow => {
              const part = build.partOf?.get(groupKey(session));
              const elsewhere = part && part !== build.partOf?.get(flow.self) ? LINK_GROUP_COPY.inPart(part) : null;
              const branch = branchOf(session);
              return { id: groupKey(session), name: nameOf(session), line: dotted([branch, branch && elsewhere ? null : shortDate(session.startedAt), elsewhere]) };
            })}
          />
        </Block>
      ),
    },
    {
      id: "where",
      title: COPY.where,
      answer: whereAnswer,
      ...(flow.link ? null : { primary: { label: LINK_MAKING_COPY.done, onClick: save, saves: true, disabled: where === "other" && !step } }),
      render: () => (
        <Block noRule testId="link-where">
          <ChoiceRows<string>
            label={COPY.where}
            name={`${uid}-where`}
            phone={phone}
            value={where === "step" ? `step:${step}` : (where ?? "")}
            onChange={(value) => setSaid(value.startsWith("step:") ? { where: "step", step: value.slice(5) } : { where: value as CameTogetherAnswer, step: value === "other" && where === "other" ? step : null })}
            rows={[
              ...joins.slice(0, PIECES_FIRST).map((one) => ({ value: `step:${one.id}`, label: `${stepLabel(one.number)} · ${stepTitle(one)}`, line: dotted([one.kind === "manual" ? KIND_NAME.manual : null, LINK_MAKING_COPY.session(sessionOf(one)?.number)]) || undefined })),
              { value: "other", label: LINK_MAKING_COPY.another, line: LINK_MAKING_COPY.anotherLine },
              { value: "add", label: COPY.add, line: COPY.addLine(members.length, sessions.filter((session) => members.includes(groupKey(session)) && branchOf(session)).length) },
              { value: "separate", label: COPY.separate, line: COPY.separateLine },
              { value: "not_recorded", label: LINK_MAKING_COPY.notRecorded },
            ]}
          />
          {where === "other" ? <StepPick steps={build.steps} value={step} onChange={(next) => setSaid({ where: "other", step: next })} phone={phone} /> : null}
        </Block>
      ),
    },
  ];

  return (
    <ProgressionWindow<null, [string[], typeof said]>
      testId="link-making"
      where={COPY.title}
      eyebrow={COPY.title}
      place={self ? sessionLine(self) : undefined}
      questions={questions}
      answers={null}
      held={flow.link !== null}
      start={start}
      snapshot={() => [chosen, said]}
      restore={([sessionsWere, whereWas]) => (setChosen(sessionsWere), setSaid(whereWas))}
      isDirty={() => JSON.stringify([chosen, said]) !== opened.current}
      onSave={save}
      onClose={onClose}
    />
  );
}

/* ── repeats ── */

const asTyped = (rule: LinkRule): LinkRule => Object.fromEntries(Object.entries(rule).map(([key, line]) => [key, line.charAt(0).toUpperCase() + line.slice(1)]));

/** LP-09: a line as the loop has it now, beside the field that holds the newer version's. On a phone one stands over the other. */
function ReadAgainLine({ label, now, given, version, value, onChange, phone, first }: { label: string; now: string | undefined; given: boolean; version: string; value: string; onChange: (value: string) => void; phone: boolean; first: boolean }) {
  const COPY = LINK_MAKING_COPY.repeats;
  const side: CSSProperties = { display: "flex", flexDirection: "column", gap: space[1], minWidth: 0 };
  return (
    <Block label={label} noRule={first} testId="read-again-line">
      <BlockHead label={label} />
      <div style={{ display: "grid", gridTemplateColumns: phone ? "minmax(0, 1fr)" : "minmax(0, 1fr) minmax(0, 1fr)", columnGap: space[4], rowGap: space[3], alignItems: "start" }}>
        <div data-testid="line-now" style={side}>
          <Hint>{COPY.now}</Hint>
          <span style={{ ...text(textStep.body, 400, now ? t.text : t.label), overflowWrap: "anywhere" }}>{now || COPY.empty}</span>
        </div>
        <div style={side}>
          <Hint>{COPY.newVersion(version)}</Hint>
          <FieldArea phone={phone} rows={2} titled={false} aria-label={COPY.newLine(label, version)} value={value} maxLength={LINK_LINE_MAX} onChange={(event) => onChange(event.target.value)} />
          {!given && now ? <Hint testId="line-kept">{COPY.keptLine(version)}</Hint> : null}
        </div>
      </div>
    </Block>
  );
}

function Repeats({ flow, build, pieces, phone, adds, onSave, onClose, start }: FlowProps<Extract<LinkFlow, { kind: "repeats" }>>) {
  const COPY = LINK_MAKING_COPY.repeats;
  const uid = useId();
  const id = useLinkId(flow.link);
  const files = useMemo(() => definitionChoices(pieces.all), [pieces]);
  const fileOf = (node: string | null) => files.find((one) => one.id === node);
  const [by, setBy] = useState<RepeatsBy | null>(() => repeatsBy(flow.link));
  /** The row that offers a file is its newest version's, whichever one the loop names. */
  const rowOf = (node: string) => newestOf(node, pieces)?.id ?? node;
  const named = flow.link?.definition ? rowOf(flow.link.definition.node) : null;
  const [picked, setPicked] = useState<string | null>(named);
  const [words, setWords] = useState("");
  /** LP-09: the lines of the file's newer version, when the builder asked to read them again. They stand beside the ones the loop has. */
  const [again] = useState(() => {
    const from = flow.again && flow.link ? linesFromOf(flow.link, pieces) : null;
    const read = from?.newer ? linesReadOf(from.newer.node, pieces) : null;
    return from && read ? { name: from.name, read, some: saysAny(read.rule) } : null;
  });
  const now = ruleWords(flow.link);
  /** Only what the builder typed or kept: a line they left is the one the file they pick says, whichever file that is. */
  const [typed, setTyped] = useState<LinkRule>(() => ({ ...ruleWords(flow.link), ...(again ? asTyped(again.read.rule) : null) }));
  const [what, setWhat] = useState(flow.link?.what ?? "");
  const [ticked, setTicked] = useState<string[] | null>(() => (flow.link ? [...new Set([...(named ? [named] : []), ...pieces.definers(flow.link.id).map((piece) => rowOf(piece.id))])] : null));
  const adding = useAdded(files.map((one) => one.id));
  if (adding.added) {
    setBy("file");
    setPicked(adding.added);
    if (ticked) setTicked([...ticked, adding.added]);
    adding.taken();
  }
  const file = by === "file" ? picked : null;
  /** The file the loop already names: its lines may be the builder's by now, and nothing is read into them again by itself. */
  const kept = by === "file" && repeatsBy(flow.link) === "file" && picked === named;
  const fromFile = useMemo(() => (by === "file" && !kept && picked ? linesReadOf(picked, pieces) : null), [kept, by, picked, pieces]);
  const read = useMemo((): LinkRule => asTyped(fromFile ? fromFile.rule : by === "words" ? ruleOfWords(words) : {}), [fromFile, by, words]);
  const rule: LinkRule = { ...read, ...typed };
  const defines = ticked ?? (file ? [file] : []);
  const held = () => ({ by, picked, words, typed, what, ticked });
  type Held = ReturnType<typeof held>;
  const opened = useRef(JSON.stringify(held()));

  const save = () => {
    const link = by && repeatsLink(id, flow.steps, { by, rule, what, file, defines, ...(again?.some ? { read: again.read, again: true } : { read: fromFile }) }, pieces, flow.link);
    if (link) onSave({ link, defines: definersKept(id, defines, pieces.all) });
  };
  const steps = flow.steps.flatMap((node) => pieces.piece(node)?.step ?? []);
  const numbers = [...new Set(steps.flatMap((step) => pieces.sessionOf(step.id)?.number ?? []))].sort((a, b) => a - b);
  const said = RULE_LINES.flatMap((key) => (rule[key]?.trim() ? [`${COPY.lines[key]}: ${rule[key]?.trim()}`] : []));
  const fileName = fileOf(file)?.name;

  const questions: ProgressionScreen<{ by: RepeatsBy | null }>[] = [
    {
      id: "made",
      title: COPY.made,
      required: true,
      answered: by === "file" ? Boolean(file) : by === "words" ? Boolean(words.trim()) || flow.link !== null : by !== null,
      answer: by ? dotted([COPY.by[by].label, by === "file" ? fileName : null]) : null,
      ...(by === "asked" ? { primary: { label: LINK_MAKING_COPY.done, onClick: onClose } } : null),
      render: () => (
        <Block noRule testId="link-made">
          <ChoiceRows<RepeatsBy>
            label={COPY.made}
            name={`${uid}-by`}
            phone={phone}
            value={by ?? ("" as RepeatsBy)}
            onChange={setBy}
            // A loop that is there is taken away by Remove group, never by an answer.
            rows={(["file", "harness", "asked", "words"] as const).filter((value) => value !== "asked" || !flow.link).map((value) => ({ value, ...COPY.by[value] }))}
          />
          {by === "file" ? (
            <Row id={`${uid}-file`} label={COPY.file} phone={phone} noRule group>
              {files.length > 0 ? <PickMenu field label={COPY.file} placeholder={COPY.chooseFile} phone={phone} value={picked} onChange={setPicked} options={files.map((one) => ({ value: one.id, label: dotted([one.name, one.number]) }))} /> : <Hint>{COPY.noFiles}</Hint>}
              {adds.file ? <TextLink phone={phone} onClick={() => (adding.wait(), adds.file?.())}>{COPY.addFile}</TextLink> : null}
            </Row>
          ) : null}
          {by === "words" ? <FieldArea phone={phone} rows={3} titled={false} aria-label={COPY.describe} placeholder={COPY.describePlaceholder} value={words} maxLength={LINK_LINE_MAX * 4} onChange={(event) => setWords(event.target.value)} /> : null}
        </Block>
      ),
    },
    {
      id: "when",
      title: COPY.when,
      ...(again?.some ? { primary: { label: COPY.saveLines, onClick: save, saves: true } } : null),
      help: again ? (again.some ? COPY.readAgain : COPY.noneRead)(again.name, again.read.version) : Object.keys(read).length === 0 ? undefined : by === "words" ? COPY.filledFromWords : fileName ? COPY.filled(fileName) : undefined,
      shownWhen: (answers) => answers.by !== "asked",
      answerLines: true,
      answer: [...said, ...(what.trim() ? [`${COPY.what} ${what.trim()}`] : [])].join("\n") || null,
      render: () => (
        <div data-testid="link-rule">
          {RULE_LINES.map((key, at) => again?.some ? (
            <ReadAgainLine key={key} first={at === 0} label={COPY.lines[key]} now={now[key]} given={Boolean(again.read.rule[key])} version={again.read.version} phone={phone} value={rule[key] ?? ""} onChange={(line) => setTyped((was) => ({ ...was, [key]: line }))} />
          ) : (
            <Row key={key} id={`${uid}-${key}`} label={COPY.lines[key]} phone={phone} noRule={at === 0}>
              <FieldInput phone={phone} id={`${uid}-${key}`} value={rule[key] ?? ""} maxLength={LINK_LINE_MAX} onChange={(event) => setTyped((now) => ({ ...now, [key]: event.target.value }))} />
            </Row>
          ))}
          <Row id={`${uid}-what`} label={COPY.what} hint={COPY.whatHint} phone={phone}>
            <FieldInput phone={phone} id={`${uid}-what`} value={what} maxLength={LINK_LINE_MAX} placeholder={COPY.whatPlaceholder} onChange={(event) => setWhat(event.target.value)} />
          </Row>
        </div>
      ),
    },
    {
      id: "files",
      title: COPY.files,
      shownWhen: (answers) => answers.by !== "asked",
      answer: files.filter((one) => defines.includes(one.id)).map((one) => one.name).join(", ") || (ticked ? COPY.nothing : null),
      ...(flow.link ? null : { primary: { label: LINK_MAKING_COPY.done, onClick: save, saves: true } }),
      render: () => (
        <Block noRule testId="link-files">
          {files.length > 0 ? <CheckRows label={COPY.files} phone={phone} chosen={defines} onChange={setTicked} first={FILES_FIRST} showAll={COPY.allFiles} rows={files.map((one) => ({ id: one.id, name: one.name, line: dotted([kindWord(pieces.piece(one.id)), one.number, one.version ? COPY.version(one.version) : null]) }))} /> : <Hint>{COPY.noFiles}</Hint>}
        </Block>
      ),
    },
  ];

  return (
    <ProgressionWindow<{ by: RepeatsBy | null }, Held>
      testId="link-making"
      where={COPY.title}
      eyebrow={COPY.title}
      place={dotted([flow.link ? COPY.turns(flow.steps.length) : COPY.selected(flow.steps.length), COPY.sessions(numbers)])}
      questions={questions}
      answers={{ by }}
      held={flow.link !== null}
      start={start ?? (again ? "when" : null)}
      snapshot={held}
      restore={(was) => {
        setBy(was.by);
        setPicked(was.picked);
        setWords(was.words);
        setTyped(was.typed);
        setWhat(was.what);
        setTicked(was.ticked);
      }}
      isDirty={() => JSON.stringify(held()) !== opened.current}
      onSave={save}
      onClose={onClose}
    />
  );
}

const kindWord = (piece: LinkPiece | null): string | null => (piece?.step ? KIND_NAME[piece.step.kind] : null);

/* ── agents this step started ── */

const toCount = (value: StartedAnswers["agents"]): LinkCount | null => (value === "chosen_during" ? "run" : typeof value === "number" ? value : null);

function Started({ flow, build, pieces, phone, adds, onSave, onClose, start }: FlowProps<Extract<LinkFlow, { kind: "started" }>>) {
  const COPY = LINK_MAKING_COPY.started;
  const uid = useId();
  const id = useLinkId(flow.link);
  const step = pieces.piece(flow.step)?.home;
  const made = (step ? (build.outputs?.[step.id] ?? []) : []).filter((output) => !output.step?.subagent);
  const offered = [...made.map((output) => output.id), flow.step];
  const [answers, setAnswers] = useState<StartedAnswers>(() => startedAnswers(flow.link, offered));
  const put = (next: Partial<StartedAnswers>) => setAnswers((now) => ({ ...now, ...next }));
  const opened = useRef(JSON.stringify(answers));
  const setups = pieces.setups;
  const adding = useAdded(setups.map((setup) => setup.id));
  if (adding.added) {
    put({ setups: [...answers.setups, { node: adding.added, count: null }] });
    adding.taken();
  }
  const setupTitle = (node: string): string => {
    const found = pieces.piece(node);
    return found?.step ? `${stepTitle(found.step)} · v${found.step.version ?? 1}` : node;
  };
  const setCount = (node: string, count: number | null) => put({ setups: answers.setups.map((one): SetupAnswer => (one.node === node ? { node, count } : one)) });
  const named = answers.piece ? pieces.piece(answers.piece) : null;
  const agents = answers.agents ?? "not_recorded";
  const sum = answers.setups.reduce((all, { count }) => all + (count ?? 0), 0);

  const save = () => onSave({ link: startedLink(id, flow.step, { ...answers, agents, atOnce: answers.atOnce ?? "not_recorded" }, (node) => String(pieces.piece(node)?.step?.version ?? 1), flow.link) });

  const countWords = (value: StartedAnswers["agents"]): string => (typeof value === "number" ? value.toLocaleString("en-GB") : value === "chosen_during" ? LINK_MAKING_COPY.chosen : LINK_MAKING_COPY.notRecorded);
  const tasksAnswer = answers.tasks === "chosen_during" ? `${COPY.tasks}: ${LINK_MAKING_COPY.chosen.toLowerCase()}` : answers.tasks === "list" && tasksIn(answers.list).length > 0 ? COPY.taskCount(tasksIn(answers.list).length) : null;

  const questions: ProgressionScreen<null>[] = [
    {
      id: "many",
      title: COPY.many,
      help: COPY.later,
      answer: answers.agents === undefined && answers.atOnce === undefined ? null : dotted([countWords(answers.agents), `${COPY.atOnce}: ${countWords(answers.atOnce).toLowerCase()}`]),
      render: () => (
        <div data-testid="link-counts">
          <CountField label={COPY.agents} phone={phone} chosen={LINK_MAKING_COPY.chosen} value={toCount(answers.agents)} onChange={(value) => put({ agents: value === "run" ? "chosen_during" : (value ?? "not_recorded") })} />
          {/* How many did run at once is a count or was not recorded: nobody chooses it. */}
          <CountField label={COPY.atOnce} phone={phone} chosen={false} value={toCount(answers.atOnce)} onChange={(value) => put({ atOnce: typeof value === "number" ? value : "not_recorded" })} />
        </div>
      ),
    },
    {
      id: "setups",
      title: COPY.setups,
      answer: [answers.setups.map(({ node, count }) => dotted([setupTitle(node), count ? COPY.count(count) : null])).join(", "), tasksAnswer].filter(Boolean).join(". ") || null,
      render: () => (
        <>
          <Block noRule testId="link-setups">
            {setups.length > 0 ? (
              <CheckRows
                label={COPY.setups}
                phone={phone}
                first={FILES_FIRST}
                showAll={COPY.allSetups}
                chosen={answers.setups.map((setup) => setup.node)}
                onChange={(ids) => put({ setups: ids.map((node) => answers.setups.find((one) => one.node === node) ?? { node, count: null }) })}
                rows={setups.map((setup): CheckRow => {
                  const home = pieces.piece(setup.id)?.home;
                  const count = answers.setups.find((one) => one.node === setup.id)?.count ?? null;
                  return {
                    id: setup.id,
                    name: setupTitle(setup.id),
                    line: home ? (home.id === setup.id ? COPY.own(home.number) : COPY.madeIn(home.number)) : undefined,
                    asks: (
                      <Inline>
                        <LabelText>{COPY.startedFrom}</LabelText>
                        <FieldInput phone={phone} width={NARROW.count} inputMode="numeric" maxLength={9} aria-label={COPY.startedOf(stepTitle(setup))} value={count ?? ""} onChange={(event) => setCount(setup.id, Number(event.target.value.replace(/[^0-9]/g, "")) || null)} />
                      </Inline>
                    ),
                  };
                })}
              />
            ) : <Hint>{COPY.noSetups}</Hint>}
            {typeof answers.agents === "number" && sum > answers.agents ? <Alert>{COPY.tooMany(sum, answers.agents)}</Alert> : null}
            {adds.setup ? <TextLink phone={phone} onClick={() => (adding.wait(), adds.setup?.())}>{COPY.addSetup}</TextLink> : null}
          </Block>
          <Block label={COPY.tasks} testId="link-tasks">
            <LabelText>{COPY.tasks}</LabelText>
            <ChoiceRows<"chosen_during" | "list"> label={COPY.tasks} name={`${uid}-tasks`} phone={phone} value={answers.tasks ?? ("" as "list")} onChange={(tasks) => put({ tasks })} rows={[{ value: "chosen_during", label: LINK_MAKING_COPY.chosen }, { value: "list", label: COPY.paste, line: COPY.pasteLine }]} />
            {answers.tasks === "list" ? <FieldArea phone={phone} rows={5} capped titled={false} aria-label={COPY.paste} value={answers.list} maxLength={LINK_TASKS_MAX * LINK_LINE_MAX} onChange={(event) => put({ list: event.target.value })} /> : null}
          </Block>
        </>
      ),
    },
    {
      id: "where",
      title: COPY.where,
      answer: answers.where === "not_recorded" ? LINK_MAKING_COPY.notRecorded : named ? dotted([named.made?.name ?? (named.step ? stepTitle(named.step) : null), named.number]) : null,
      ...(flow.link ? null : { primary: { label: LINK_MAKING_COPY.done, onClick: save, saves: true, disabled: answers.where === "other" && !answers.piece } }),
      render: () => (
        <Block noRule testId="link-combined">
          <ChoiceRows<string>
            label={COPY.where}
            name={`${uid}-where`}
            phone={phone}
            value={answers.where === "step" ? `step:${answers.piece}` : (answers.where ?? "")}
            onChange={(value) => put(value.startsWith("step:") ? { where: "step", piece: value.slice(5) } : { where: value as "other" | "not_recorded", piece: null })}
            rows={[
              ...made.slice(0, PIECES_FIRST).map((output) => ({ value: `step:${output.id}`, label: output.name, line: dotted([COPY.inStep, output.number]) })),
              ...(step ? [{ value: `step:${step.id}`, label: COPY.itself, line: `${stepWord(step.number)} · ${stepTitle(step)}` }] : []),
              { value: "other", label: LINK_MAKING_COPY.another, line: LINK_MAKING_COPY.anotherLine },
              { value: "not_recorded", label: LINK_MAKING_COPY.notRecorded },
            ]}
          />
          {answers.where === "other" ? <StepPick steps={build.steps.filter((one) => one.id !== step?.id)} value={answers.piece} onChange={(piece) => put({ piece })} phone={phone} /> : null}
        </Block>
      ),
    },
  ];

  return (
    <ProgressionWindow<null, StartedAnswers>
      testId="link-making"
      where={COPY.title}
      eyebrow={COPY.title}
      place={step ? `${stepLabel(step.number)} · ${stepTitle(step)}` : undefined}
      questions={questions}
      answers={null}
      held={flow.link !== null}
      start={start}
      snapshot={() => answers}
      restore={setAnswers}
      isDirty={() => JSON.stringify(answers) !== opened.current}
      onSave={save}
      onClose={onClose}
    />
  );
}

export interface LinkMakingProps {
  /** What was asked for; null draws nothing. */
  ask: LinkAsk | null;
  onSave: (made: MadeLink) => void;
  onClose: () => void;
  adds?: LinkMakingAdds;
  /** A dev page's screen to open on. */
  start?: string | null;
}

/** The open flow, over the build and the links `BuildLinksProvider` holds. */
export function LinkMaking({ ask, onSave, onClose, adds = {}, start }: LinkMakingProps): ReactNode {
  const phone = useIsPhone();
  const { build, links } = useLinksHeld();
  const pieces = useMemo(() => (build ? linkPiecesOf(build) : null), [build]);
  // The link as it stood when the window opened: another tab's change is not typed over while it is open.
  const [held, setHeld] = useState<{ ask: LinkAsk; flow: LinkFlow | null } | null>(null);
  if (ask && held?.ask !== ask) setHeld({ ask, flow: linkFlowOf(ask, links) });
  if (!ask && held) setHeld(null);
  const flow = ask && held?.ask === ask ? held.flow : null;
  if (!flow || !build || !pieces) return null;
  const common = { build, pieces, phone, adds, onClose, start, onSave: (made: MadeLink) => (onClose(), onSave(made)) };
  if (flow.kind === "beside") return <Beside flow={flow} {...common} />;
  if (flow.kind === "repeats") return <Repeats flow={flow} {...common} />;
  return <Started flow={flow} {...common} />;
}

export default LinkMaking;
