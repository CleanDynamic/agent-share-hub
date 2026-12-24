/* LP-05 Part 3: a group's own window: sessions beside each other, a loop, the agents a step started, the tasks a planner delegated.

   It is the window every piece has, over what the group points at: its sessions, setups or turns; how they worked together, as
   sentences with where they were read; where it came together; and the facts, each one that was not recorded saying so. What is a
   group's is worked out (`linkGroups.ts`), and every row goes to the piece itself, which this holds no copy of.

   In the composer Edit sentences opens the sentences where they stand (`BuildSentences`). LP-06: Edit goes back into the questions the
   group was made with, and Remove group takes away the link alone: every step, session and setup it named stays as it was. On the build page the builder's Edit goes to the composer. */

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { CodeLines } from "@/components/code/CodeLines";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { COUNT_COPY } from "@/lib/build/agentCounts";
import { linkSourceLine } from "@/lib/build/buildLinks";
import { chainOf, withRuleFrom } from "@/lib/build/definitionVersions";
import { groupKey, stepLabel, stepTitle, type Step } from "@/lib/build/graph";
import { JOIN_COPY } from "@/lib/build/joins";
import { GROUP_COPY_COPY } from "@/lib/build/groupCopy";
import { manyTasks } from "@/lib/build/groupTasks";
import { conversationFacts, copyTo, groupEyebrow, LINK_GROUP_COPY, sentencesAbout, tasksTo, tasksToggle, turnsLine, type LinkGroup } from "@/lib/build/linkGroups";
import type { LinkPiece, LinkPieces } from "@/lib/build/linkPieces";
import { hasQuestions, type LinkAsk } from "@/lib/build/linkMaking";
import { limitLabel } from "@/lib/build/runLimit";
import { ISOLATION_LABEL } from "@/lib/build/sessionAccess";
import { SUBAGENT_FACT_COPY } from "@/lib/build/stepModels";
import { refTo } from "@/lib/build/thread";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";
import { BuildSentences, ReadSentence } from "@/pages/site/compose/BuildSentences";
import { TaskList } from "@/pages/site/compose/LinkGroupTiles";
import { FactRow, IconSquare, LAYER, MODAL_WIDTH, RecipeButton, scrimAt, stepSheetStyle, TextLink, TITLE, windowColumn, WindowFooter, WindowHeader, windowPlacement } from "@/pages/site/compose/modalRecipes";
import { text } from "@/pages/site/compose/refinedStyles";

import { useLinksHeld } from "./DefinedLinks";
import { landInPlace, type WindowPlace } from "./groupTrail";
import { useStepWindowKit } from "./stepWindowKit";
import { Goes, partBody, PieceRow, QUIET, RULED, WindowSection } from "./windowParts";

export const GROUP_WINDOW_COPY = {
  sessions: "Sessions",
  setups: "Setups",
  tasks: "Tasks",
  turns: "Turns",
  repeats: "How it repeats",
  together: "How they worked together",
  definition: "Definition",
  facts: "Facts",
  edit: "Edit",
  /** LP-06: the sentences keep their own Edit; the group's, in the footer, goes back into its questions. */
  editSentences: "Edit sentences",
  remove: "Remove group",
  editDone: "Done editing",
  readAgain: "Read the lines again",
  done: "Done",
  turn: (n: number) => `Turn ${n}`,
  sameTime: "Ran at the same time",
  isolation: "Isolation",
  isolationOf: (session: number, what: string) => `Session ${session}: ${what}`,
  limit: "Limit",
  source: "Source",
  agents: "Agents reported",
  conversations: "Conversations included",
  atOnce: "How many ran at once",
  model: "Model",
  models: "Models",
  tokens: SUBAGENT_FACT_COPY.tokens,
  madeIn: (number: string) => `made in Step ${number}`,
  openSetup: "Open the setup",
  version: (version: string) => `version ${version}`,
  noTurns: "No turn of it is in this build.",
  noTasks: "No conversation was supplied.",
} as const;

const CODE_LINES = 8;

type Go = (to: string) => void;
const toNode = (id: string) => refTo({ kind: "node", id });
const toSession = (key: string) => refTo({ kind: "session", id: key });

/** A row of label and value whose value goes to its piece, with a quiet line under it. */
function GoRow({ label, words, detail, first, onOpen }: { label: string; words: string; detail?: string; first: boolean; onOpen: () => void }) {
  return (
    <FactRow label={label} first={first}>
      <Goes testId="group-window-row" label={`${label}: ${words}`} onOpen={onOpen}>
        {words}
        {detail ? <span style={{ ...QUIET, display: "block" }}>{detail}</span> : null}
      </Goes>
    </FactRow>
  );
}

type Fact = { label: string; value: ReactNode };

function Facts({ rows }: { rows: readonly Fact[] }) {
  if (rows.length === 0) return null;
  return (
    <WindowSection testId="group-window-facts" title={GROUP_WINDOW_COPY.facts}>
      <dl style={RULED}>
        {rows.map((row, at) => <FactRow key={row.label} label={row.label} first={at === 0}>{row.value}</FactRow>)}
      </dl>
    </WindowSection>
  );
}

const count = (value: number | string | undefined): string => (typeof value === "number" ? value.toLocaleString("en-GB") : value === "chosen_during" ? LINK_GROUP_COPY.chosen : COUNT_COPY.notRecorded);

/** The models the conversations ran on and the tokens they recorded. A parent's own are never added to them. */
function conversationRows(steps: readonly Step[]): Fact[] {
  const facts = conversationFacts(steps);
  if (!facts) return [];
  return [
    ...(facts.models.length > 0 ? [{ label: facts.models.length > 1 ? GROUP_WINDOW_COPY.models : GROUP_WINDOW_COPY.model, value: facts.models.join(", ") }] : []),
    { label: GROUP_WINDOW_COPY.tokens, value: facts.tokens ?? COUNT_COPY.notRecorded },
  ];
}

/**
 * LP-09: which version of its file a loop's lines are from. The builder is told when there is a newer one, and nothing changes until they
 * read it. A loop with nothing stored says where it is set up, as it did.
 */
function LinesFrom({ group: { from, source, link }, onRead }: { group: Extract<LinkGroup, { kind: "loop" }>; onRead?: () => void }) {
  const phone = useIsPhone();
  if (!from) return source ? <p style={QUIET}>{source}</p> : null;
  if (!onRead || !from.newer) return <p data-testid="group-window-lines-from" style={QUIET}>{LINK_GROUP_COPY.linesFrom(from.name, from.version)}</p>;
  return (
    <div data-testid="group-window-newer" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
      <p style={QUIET}>{LINK_GROUP_COPY.newerVersion(from.name, from.newer.version, from.version)}</p>
      {/* The link's own padding hangs outside, so its words start where the line above does. */}
      <span style={{ marginLeft: -4 }}><TextLink phone={phone} data-link={link.id} onClick={onRead}>{GROUP_WINDOW_COPY.readAgain}</TextLink></span>
    </div>
  );
}

/** What the group points at, first: its sessions, its turns with the lines they follow, its setups, or its tasks. */
function Members({ group, pieces, onGo, onRead }: { group: LinkGroup; pieces: LinkPieces; onGo: Go; onRead?: () => void }) {
  if (group.kind === "beside") {
    return (
      <WindowSection testId="group-window-members" title={GROUP_WINDOW_COPY.sessions} count={String(group.members.length)}>
        <dl style={RULED}>
          {group.members.map((member, at) => {
            const { session } = member;
            const isolation = session.extras?.isolation;
            const line = [...member.line.split(" · ").filter((word) => word !== `Session ${session.number}` && word !== session.tool), isolation && isolation !== "none" ? ISOLATION_LABEL[isolation] : null];
            return <GoRow key={member.key} first={at === 0} label={`Session ${session.number}`} words={[member.title, session.title ? session.tool : null].filter(Boolean).join(" · ")} detail={line.filter(Boolean).join(" · ")} onOpen={() => onGo(toSession(member.key))} />;
          })}
        </dl>
      </WindowSection>
    );
  }
  if (group.kind === "loop") {
    return group.lines.length > 0 ? (
      <WindowSection testId="group-window-members" title={GROUP_WINDOW_COPY.repeats}>
        <dl style={RULED}>
          {group.lines.map((line, at) => <FactRow key={line.key} label={line.label} first={at === 0}>{line.words}</FactRow>)}
        </dl>
        <LinesFrom group={group} onRead={onRead} />
      </WindowSection>
    ) : null;
  }
  if (group.kind === "started") {
    return group.setups.length > 0 ? (
      <WindowSection testId="group-window-members" title={GROUP_WINDOW_COPY.setups} count={String(group.setups.length)}>
        <dl style={RULED}>
          {group.setups.map((setup, at) => {
            const home = pieces.piece(setup.id)?.home;
            const said = [setup.count === null ? null : LINK_GROUP_COPY.agentsOf(setup.count), home ? GROUP_WINDOW_COPY.madeIn(home.number) : null].filter(Boolean).join(" · ");
            const words = said || setup.about;
            if (setup.removed || !words) return <FactRow key={setup.id} label={setup.name} first={at === 0}>{words || (setup.removed ? "" : <Goes testId="group-window-row" label={setup.name} onOpen={() => onGo(toNode(setup.id))}>{GROUP_WINDOW_COPY.openSetup}</Goes>)}</FactRow>;
            return <GoRow key={setup.id} first={at === 0} label={setup.name} words={words} detail={said ? setup.about : ""} onOpen={() => onGo(toNode(setup.id))} />;
          })}
        </dl>
      </WindowSection>
    ) : null;
  }
  return <Conversations group={group} steps={group.tasks} count={group.tasks.length} onGo={onGo} />;
}

/** The tasks, each conversation by its number and name; the ones not supplied are counted, never drawn. */
function Conversations({ group, steps, count: n, onGo }: { group: LinkGroup; steps: readonly Step[]; count: number; onGo: Go }) {
  const phone = useIsPhone();
  const many = manyTasks(group);
  const listed = group.kind === "started" ? group.tasks : [];
  const missing = group.kind === "started" && group.reported !== null ? group.reported - (group.link.counts?.included ?? steps.length) : 0;
  return (
    <WindowSection testId="group-window-tasks" title={GROUP_WINDOW_COPY.tasks} count={n > 0 ? n.toLocaleString("en-GB") : null}>
      {many ? (
        // LP-12: more than ten open in their own list, by setup, with a search.
        <span style={{ alignSelf: "flex-start", marginLeft: -4 }}><TextLink phone={phone} onClick={() => onGo(tasksTo(group.id))}>{(group.kind === "started" && tasksToggle(group)?.show) || LINK_GROUP_COPY.showTasks(steps.length)}</TextLink></span>
      ) : listed.length > 0 ? <TaskList tasks={listed} /> : null}
      {many ? null : steps.length > 0 ? (
        <div>
          {steps.map((step) => <PieceRow key={step.id} testId="group-window-row" piece={{ id: step.id, number: step.number, name: stepTitle(step), detail: step.subagent?.returned ?? "" }} onOpen={(id) => onGo(toNode(id))} />)}
        </div>
      ) : listed.length === 0 ? <p style={QUIET}>{GROUP_WINDOW_COPY.noTasks}</p> : null}
      {missing > 0 ? <p data-testid="group-window-coverage" style={QUIET}>{LINK_GROUP_COPY.notSupplied(missing)}</p> : null}
    </WindowSection>
  );
}

/** A loop's turns, every one the build holds, folded on the page or not. */
function Turns({ group, onGo }: { group: Extract<LinkGroup, { kind: "loop" }>; onGo: Go }) {
  return (
    <WindowSection testId="group-window-tasks" title={GROUP_WINDOW_COPY.turns} count={group.turns.length > 0 ? String(group.turns.length) : null}>
      {group.turns.length > 0 ? (
        <dl style={RULED}>
          {group.turns.map((turn, at) => (
            <GoRow
              key={turn.id}
              first={at === 0}
              label={GROUP_WINDOW_COPY.turn(turn.n)}
              words={turn.step ? `${stepLabel(turn.step.number)} · ${stepTitle(turn.step)}` : [`Session ${turn.session?.number}`, turn.session?.title].filter(Boolean).join(" · ")}
              onOpen={() => onGo(turn.session ? toSession(groupKey(turn.session)) : toNode(turn.id))}
            />
          ))}
        </dl>
      ) : <p style={QUIET}>{GROUP_WINDOW_COPY.noTurns}</p>}
      <p data-testid="group-window-coverage" style={QUIET}>{turnsLine(group, group.turns.length)}</p>
      {group.older ? <p data-testid="group-window-older" style={QUIET}>{group.older}</p> : null}
    </WindowSection>
  );
}

/** The files a loop is set up in: the one it names, in its own words, then the others that define it. */
function Definition({ group, pieces: { piece, definers }, onGo }: { group: LinkGroup; pieces: LinkPieces; onGo: Go }) {
  const { definition } = group.link;
  const main = definition ? piece(definition.node) : null;
  const fileOf = (one: LinkPiece) => chainOf(one.step)[0] ?? one.id;
  const pieces = [...(main ? [main] : []), ...definers(group.id).filter((one) => !main || fileOf(one) !== fileOf(main))];
  if (pieces.length === 0) return null;
  const nameOf = (piece: (typeof pieces)[number]) => piece.made?.name ?? piece.step?.filename ?? (piece.step ? stepTitle(piece.step) : piece.number);
  const words = main?.step?.kind === "code" || main?.step?.kind === "file" ? main.step.text : "";
  return (
    <WindowSection testId="group-window-definition" title={GROUP_WINDOW_COPY.definition} count={pieces.length > 1 ? String(pieces.length) : null}>
      {words ? <CodeLines text={words} maxLines={CODE_LINES} label={GROUP_WINDOW_COPY.definition} testId="group-window-code" /> : null}
      <div>
        {pieces.map((piece) => <PieceRow key={piece.id} testId="group-window-row" piece={{ id: piece.id, number: piece.number || null, name: nameOf(piece), detail: piece === main && definition?.version ? GROUP_WINDOW_COPY.version(definition.version) : "" }} onOpen={(id) => onGo(toNode(id))} />)}
      </div>
    </WindowSection>
  );
}

function CameTogether({ group, onGo }: { group: LinkGroup; onGo: Go }) {
  const { joined } = group;
  if (joined === null) return null;
  return (
    <WindowSection testId="group-window-joined" title={JOIN_COPY.where}>
      {typeof joined === "string" ? (
        <p style={{ ...text(textStep.body, 400, t.text), margin: 0 }}>{joined === "separate" ? LINK_GROUP_COPY.separate : JOIN_COPY.notRecorded}</p>
      ) : (
        <dl style={RULED}>
          <GoRow first label={joined.top ? stepLabel(joined.number) : joined.number} words={joined.title} onOpen={() => onGo(toNode(joined.id))} />
        </dl>
      )}
    </WindowSection>
  );
}

function factsOf(group: LinkGroup, builder: boolean): Fact[] {
  const { link } = group;
  const read = linkSourceLine(link, { builder });
  if (group.kind === "beside") {
    const isolations = group.members.map(({ session }) => (session.extras?.isolation ? ISOLATION_LABEL[session.extras.isolation] : COUNT_COPY.notRecorded));
    const same = isolations.every((one) => one === isolations[0]);
    return [
      { label: GROUP_WINDOW_COPY.sameTime, value: read || COUNT_COPY.notRecorded },
      { label: GROUP_WINDOW_COPY.isolation, value: same ? isolations[0] : group.members.map((member, at) => <span key={member.key} style={{ display: "block" }}>{GROUP_WINDOW_COPY.isolationOf(member.session.number, isolations[at])}</span>) },
    ];
  }
  const source: Fact[] = read ? [{ label: GROUP_WINDOW_COPY.source, value: read }] : [];
  if (group.kind === "loop") return [...(link.limit ? [{ label: GROUP_WINDOW_COPY.limit, value: limitLabel(link.limit) }] : []), ...source];
  if (group.kind === "started") {
    return [
      { label: GROUP_WINDOW_COPY.agents, value: count(link.counts?.reported) },
      { label: GROUP_WINDOW_COPY.conversations, value: count(link.counts?.included ?? group.conversations.length) },
      { label: GROUP_WINDOW_COPY.atOnce, value: count(link.counts?.atOnce) },
      ...conversationRows(group.conversations),
    ];
  }
  return conversationRows(group.tasks);
}

export interface GroupWindowProps {
  /** LP-12: where it was left, when a piece opened from it is closed. */
  place?: WindowPlace | null;
  /** The link whose group is open. */
  id: string;
  onClose: () => void;
  onGo: Go;
  /** At the left of the footer: the way back to where the window was opened from. */
  status?: ReactNode;
  onCloseAutoFocus?: (event: Event) => void;
  audience?: "maker" | "reader";
}

export function GroupWindow({ id, place, onClose, onGo, status, onCloseAutoFocus, audience }: GroupWindowProps) {
  const phone = useIsPhone();
  const held = useLinksHeld();
  const group = held.groups?.byId.get(id);
  const kit = useStepWindowKit();
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);
  /** Where it was left, else at its name. The body is in the window: its own dialog is the one that scrolls on a phone. */
  const land = () => {
    if (!landInPlace(body.current?.closest<HTMLElement>('[role="dialog"]') ?? null, place)) heading.current?.focus({ preventScroll: Boolean(place) });
  };
  const [editing, setEditing] = useState(false);
  const shown = Boolean(group);
  useEffect(() => {
    setEditing(false);
    if (shown) land();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, id]);
  if (!group || !held.groups || !held.build) return null;
  const { edits, build, groups } = held;
  const { pieces } = groups;
  const sentences = sentencesAbout(group, held.links, groups);
  /** The build page's builder edits it in the composer, at the first piece it holds. */
  const first = group.kind === "beside" ? group.members[0]?.session.stepNumbers[0] : group.kind === "loop" ? group.turns[0]?.step?.number : group.step?.number;
  const firstId = build.steps.find((step) => step.number === first)?.id;
  const goEdit = !edits && audience !== "maker" && kit?.builder && kit.onEdit && firstId ? () => { leaving.current = true; onClose(); kit.onEdit?.(firstId); } : undefined;
  const ask = (asked: LinkAsk) => { leaving.current = true; onClose(); edits?.ask?.(asked); };
  const edit = edits ? () => setEditing((was) => !was) : goEdit;
  /* A loop's own lines stand above; as a sentence they would be said twice. While it is edited the sentence is where they change. */
  const read = group.kind === "loop" ? sentences.filter((link) => link.id !== group.id) : sentences;
  const line = group.kind === "loop" ? "" : group.source;
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay data-motion="scrim" style={scrimAt(LAYER.promptWindow)} />
        <Dialog.Content
          data-testid="group-window"
          data-group-kind={group.kind}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            land();
          }}
          onCloseAutoFocus={(event) => {
            if (leaving.current) return event.preventDefault();
            onCloseAutoFocus?.(event);
          }}
          data-motion={phone ? "sheet" : undefined}
          style={phone ? stepSheetStyle(0, LAYER.promptWindow) : windowPlacement(MODAL_WIDTH.standard, LAYER.promptWindow)}
        >
          <div style={windowColumn(phone)}>
            <WindowHeader
              phone={phone}
              eyebrow={groupEyebrow(group, build, pieces)}
              eyebrowTestId="group-window-eyebrow"
              title={<Dialog.Title ref={heading} tabIndex={-1} style={{ ...TITLE, outline: "none" }}>{group.name}</Dialog.Title>}
              place={(group.kind === "started" || group.kind === "delegated") && group.step ? `${stepLabel(group.step.number)} · ${stepTitle(group.step)}` : ""}
              close={<Dialog.Close asChild><IconSquare glyph="x" label="Close" phone={phone} /></Dialog.Close>}
            />
            <div ref={body} data-testid="group-window-body" data-window-scroll="" style={partBody(phone)}>
              <Members group={group} pieces={pieces} onGo={onGo} onRead={edits?.ask ? () => ask({ kind: "edit", id: group.id, again: true }) : undefined} />
              {read.length > 0 || edit ? (
                <WindowSection
                  testId="group-window-sentences"
                  title={GROUP_WINDOW_COPY.together}
                  count={!editing && read.length > 1 ? String(read.length) : null}
                  action={edit ? <TextLink phone={phone} aria-expanded={edits ? editing : undefined} onClick={edit}>{editing ? GROUP_WINDOW_COPY.editDone : edits ? GROUP_WINDOW_COPY.editSentences : GROUP_WINDOW_COPY.edit}</TextLink> : null}
                >
                  {editing && edits ? (
                    <BuildSentences links={sentences} from={{ pieces: pieces, sessions: build.groups ?? [], steps: build.steps }} about={group.link.parts} phone={phone} onChange={(next) => edits.save(next.id === group.id ? withRuleFrom(next, group.link, pieces) : next)} onRemove={edits.remove} />
                  ) : (
                    read.map((link) => <ReadSentence key={link.id} link={link} pieces={pieces} where={link.id !== group.id} onOpen={(part) => ("node" in part ? onGo(toNode(part.node)) : "key" in part ? onGo(toSession(part.key)) : undefined)} />)
                  )}
                  {line ? <p data-testid="group-window-source" style={QUIET}>{line}</p> : null}
                </WindowSection>
              ) : null}
              <CameTogether group={group} onGo={onGo} />
              <Definition group={group} pieces={pieces} onGo={onGo} />
              {group.kind === "loop" ? <Turns group={group} onGo={onGo} /> : null}
              {group.kind === "started" ? <Conversations group={group} steps={group.conversations} count={group.tasks.length || group.reported || group.conversations.length} onGo={onGo} /> : null}
              <Facts rows={factsOf(group, Boolean(edits))} />
            </div>
            <WindowFooter phone={phone} statusTestId="group-window-status" status={status}>
              {edits ? <RecipeButton variant="ghost" phone={phone} data-testid="group-window-remove" onClick={() => (onClose(), edits.remove(group.id, "group"))}>{GROUP_WINDOW_COPY.remove}</RecipeButton> : null}
              {edits?.ask && hasQuestions(group.link) ? <RecipeButton phone={phone} data-testid="group-window-edit" onClick={() => ask({ kind: "edit", id: group.id })}>{GROUP_WINDOW_COPY.edit}</RecipeButton> : null}
              {/* The builder's sheet has no room for a fourth: its Close is at the top. */}
              {phone && edits ? null : <RecipeButton phone={phone} data-testid="window-done" onClick={onClose}>{GROUP_WINDOW_COPY.done}</RecipeButton>}
              <RecipeButton variant="primary" phone={phone} data-testid="group-window-copy" onClick={() => onGo(copyTo(group.id))}>{GROUP_COPY_COPY.button[group.kind]}</RecipeButton>
            </WindowFooter>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
