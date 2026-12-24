/* LP-05: the build's links drawn as groups in the List, the composer's and the build page's. What each says is `linkGroups.ts`'s.

   ONE GROUP. A heading that states its fact, one line of where it was read, what it holds, and where the work came together, with
   "Open group" to its window. It holds references only: a session, a step or a conversation keeps its own number, place and address.

   Sessions beside each other and a loop stand in a box above their first session or turn. The agents a step started, and the tasks a
   planner delegated, stand inside the step, in place of their count. Folding is how a page draws them, and is never stored. */

import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { ModelMark } from "@/components/brand/ModelMark";
import { useLinksHeld } from "@/components/build/DefinedLinks";
import { useFindView } from "@/components/build/FindHit";
import { stepLabel, type Step } from "@/lib/build/graph";
import { JOIN_COPY } from "@/lib/build/joins";
import { GROUP_COPY_COPY } from "@/lib/build/groupCopy";
import { manyTasks } from "@/lib/build/groupTasks";
import { copyTo, LINK_GROUP_COPY, linkTo, sentencesAbout, tasksTo, tasksToggle, turnsLine, type BesideGroup, type Joined, type LinkGroup, type LoopGroup, type MemberRow, type StartedGroup } from "@/lib/build/linkGroups";
import { stepsWords } from "@/lib/build/stepAndOutputCounts";
import { refTo } from "@/lib/build/thread";
import { markFor } from "@/lib/models/marks";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { hoverFill } from "@/lib/theme/refinedControl";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import { ReadSentence } from "./BuildSentences";
import { TextButton } from "./composeControls";
import { SLIDE_ATTR } from "./flip";
import { text, tnum } from "./refinedStyles";
import { useTileFull } from "./stepFull";
import { FOOT_LINK, LIST_BOX, listRow, textLinkBox, TILE_TITLE } from "./tileRecipes";

type Go = ((to: string) => void) | undefined;

const COLUMN: CSSProperties = { display: "flex", flexDirection: "column", minWidth: 0 };
const BOX: CSSProperties = { ...COLUMN, gap: space[3], padding: space[4], boxSizing: "border-box", background: t.surface, border: `1px solid ${t.hairlineModule}`, borderRadius: r.panel };
const CARD: CSSProperties = { background: t.module, border: `1px solid ${t.moduleBorder}`, borderRadius: r.card, boxSizing: "border-box", minWidth: 0 };
const NAME: CSSProperties = { ...TILE_TITLE, whiteSpace: "normal", overflowWrap: "anywhere" };
const LINE: CSSProperties = { ...text(textStep.meta, 400, t.text2), lineHeight: "19px", margin: 0, overflowWrap: "anywhere" };
const QUIET: CSSProperties = { ...LINE, color: t.label };
const MARK = 28;

/** A group's words link: "Open group", "Show the 20 tasks", "Show". It does not reach the click of the step it stands in. */
function GroupLink({ phone, onClick, expanded, controls, label, children }: { phone: boolean; onClick: () => void; expanded?: boolean; controls?: string; label?: string; children: ReactNode }) {
  return (
    <TextButton
      target={phone}
      aria-expanded={expanded}
      aria-controls={controls}
      aria-label={label}
      style={{ ...FOOT_LINK, ...textLinkBox(phone), flexShrink: 0, userSelect: "none" }}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      {children}
    </TextButton>
  );
}

/** The heading every group has: its fact, one line under it, and the way to its window. */
function GroupHead({ group, line, phone, onGo }: { group: LinkGroup; line: string; phone: boolean; onGo: Go }) {
  const open = group.kind === "loop" ? LINK_GROUP_COPY.openLoop : LINK_GROUP_COPY.openGroup;
  return (
    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: space[3], minWidth: 0 }}>
      <div style={{ ...COLUMN, gap: 2 }}>
        <h3 data-testid="group-name" style={group.kind === "beside" || group.kind === "loop" ? { ...NAME, fontSize: textStep.section, lineHeight: "22px" } : NAME}>{group.name}</h3>
        {line ? <p data-testid="group-line" style={LINE}>{line}</p> : null}
      </div>
      {onGo ? <GroupLink phone={phone} label={`${open}: ${group.name}`} onClick={() => onGo(linkTo(group.id))}>{open}</GroupLink> : null}
    </div>
  );
}

/** A group's last line, with Copy at its end: the definition and what it needs, in its own window (LP-10). */
function GroupFoot({ group, phone, onGo, children }: { group: LinkGroup; phone: boolean; onGo: Go; children?: ReactNode }) {
  const copy = GROUP_COPY_COPY.button[group.kind];
  if (!children && !onGo) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: space[3], minWidth: 0 }}>
      <div style={{ flex: "1 1 200px", minWidth: 0 }}>{children}</div>
      {onGo ? <GroupLink phone={phone} label={`${copy}: ${group.name}`} onClick={() => onGo(copyTo(group.id))}>{copy}</GroupLink> : null}
    </div>
  );
}

function GroupBox({ group, line, phone, onGo, children }: { group: BesideGroup | LoopGroup; line: string; phone: boolean; onGo: Go; children: ReactNode }) {
  return (
    <section data-testid="link-group" data-link-group={group.id} data-group-kind={group.kind} aria-label={group.name} {...{ [SLIDE_ATTR]: `group:${group.id}` }} style={{ ...BOX, ...(phone ? { padding: `${space[3]}px 14px` } : null) }}>
      <GroupHead group={group} line={line} phone={phone} onGo={onGo} />
      {children}
    </section>
  );
}

/** "Their changes were brought together in Step 14 · Merge the three branches"; or that they were not, or that nobody said. */
export function joinWords(joined: Joined, lead: string): { words: string; link?: { to: string; name: string } } | null {
  if (joined === null) return null;
  if (joined === "separate") return { words: LINK_GROUP_COPY.separate };
  if (joined === "not_recorded") return { words: `${JOIN_COPY.where}: ${JOIN_COPY.notRecorded}` };
  return { words: lead, link: { to: refTo({ kind: "node", id: joined.id }), name: `${joined.top ? stepLabel(joined.number) : joined.number} · ${joined.title}` } };
}

function JoinLine({ joined, lead, phone, onGo }: { joined: Joined; lead: string; phone: boolean; onGo: Go }) {
  const said = joinWords(joined, lead);
  if (!said) return null;
  return (
    <p data-testid="group-join" style={{ ...LINE, display: "flex", alignItems: "center", gap: space[2] }}>
      {said.link ? <span aria-hidden="true" style={{ display: "inline-flex", color: t.label, flexShrink: 0, transform: "rotate(90deg)" }}><Glyph name="rarr" size={size.icon} /></span> : null}
      <span style={{ minWidth: 0 }}>
        {said.words}
        {said.link ? " " : null}
        {said.link && onGo ? (
          <TextButton target={phone} underline style={{ ...text(textStep.meta, 500, t.text), ...(phone ? null : { minHeight: 0, display: "inline" }), textAlign: "left" }} onClick={(event) => (event.stopPropagation(), onGo(said.link?.to as string))}>{said.link.name}</TextButton>
        ) : said.link?.name}
      </span>
    </p>
  );
}

/** One session of a group: a reference to it, which goes to it. `turn` where whole sessions are a loop's turns. */
function SessionRow({ member, turn, onGo }: { member: Pick<MemberRow, "key" | "session" | "title" | "line" | "steps" | "near">; turn?: number; onGo: Go }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({}, { disabled: !onGo });
  const { tool } = member.session;
  return (
    <button
      type="button"
      data-testid="group-session"
      data-near={member.near ? "true" : undefined}
      disabled={!onGo}
      {...handlers}
      onClick={() => onGo?.(refTo({ kind: "session", id: member.key }))}
      style={{ ...CARD, display: "flex", alignItems: "center", gap: space[3], width: "100%", minHeight: 52, padding: `${space[2]}px ${space[3]}px`, textAlign: "left", cursor: onGo ? "pointer" : "default", ...(state.hovered ? { background: hoverFill() } : null), ...ring(state.focusVisible) }}
    >
      <span aria-hidden="true" style={{ width: MARK, height: MARK, flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", color: t.label }}>
        {tool && markFor({ tool }) ? <ModelMark tool={tool} size={MARK} /> : <Glyph name="layers" size={size.icon} />}
      </span>
      <span style={{ ...COLUMN, flexGrow: 1 }}>
        <span style={{ ...text(textStep.body, 500, t.text), lineHeight: "20px", overflowWrap: "anywhere" }}>{member.title}</span>
        <span style={LINE}>{turn ? `${LINK_GROUP_COPY.turn(turn).replace(/^./, (c) => c.toUpperCase())} · ${member.line}` : member.line}</span>
      </span>
      <span style={{ ...QUIET, ...tnum, flexShrink: 0 }}>{member.near ? stepsWords(member.steps) : LINK_GROUP_COPY.linked}</span>
    </button>
  );
}

/** Sessions that ran beside each other, above the first of them. */
function BesideTile({ group, phone, onGo }: { group: BesideGroup; phone: boolean; onGo: Go }) {
  const { links, groups } = useLinksHeld();
  return (
    <GroupBox group={group} line={group.source} phone={phone} onGo={onGo}>
      <div style={{ ...COLUMN, gap: space[2] }}>
        {group.members.map((member) => <SessionRow key={member.key} member={member} onGo={onGo} />)}
      </div>
      {groups ? (
        <div style={{ ...COLUMN, gap: space[2] }}>
          {sentencesAbout(group, links, groups).map((link) => (
            <ReadSentence key={link.id} link={link} pieces={groups.pieces} where={link.id !== group.id} onOpen={onGo && ((part) => ("node" in part ? onGo(refTo({ kind: "node", id: part.node })) : "key" in part ? onGo(refTo({ kind: "session", id: part.key })) : undefined))} />
          ))}
        </div>
      ) : null}
      <GroupFoot group={group} phone={phone} onGo={onGo}><JoinLine joined={group.joined} lead={LINK_GROUP_COPY.cameTogether} phone={phone} onGo={onGo} /></GroupFoot>
    </GroupBox>
  );
}

/** A loop, above its first turn: its four lines, and how many turns there were. */
function LoopTile({ group, shown, phone, onGo }: { group: LoopGroup; shown: number; phone: boolean; onGo: Go }) {
  const whole = group.turns.filter((turn) => turn.session);
  return (
    <GroupBox group={group} line={group.source} phone={phone} onGo={onGo}>
      {group.lines.length > 0 ? (
        <dl data-testid="loop-lines" style={{ ...CARD, margin: 0, padding: space[3], display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: space[3], rowGap: space[1] }}>
          {group.lines.map((line) => (
            <div key={line.key} style={{ display: "contents" }}>
              <dt style={{ ...QUIET, lineHeight: "22px" }}>{line.label}</dt>
              <dd style={{ ...text(textStep.body, 400, t.text), lineHeight: "22px", margin: 0, overflowWrap: "anywhere" }}>{line.words}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {whole.length > 0 ? (
        <div style={{ ...COLUMN, gap: space[2] }}>
          {whole.map(({ session, id, n }) => (session ? <SessionRow key={id} turn={n} member={{ key: id, session, title: session.title ?? session.tool ?? `Session ${session.number}`, line: [`Session ${session.number}`, session.title ? session.tool : null].filter(Boolean).join(" · "), steps: session.stepNumbers.length, near: true }} onGo={onGo} /> : null))}
        </div>
      ) : null}
      <GroupFoot group={group} phone={phone} onGo={onGo}><p data-testid="loop-turns" style={{ ...LINE, ...tnum }}>{turnsLine(group, shown)}</p></GroupFoot>
    </GroupBox>
  );
}

/** The box of a group that stands above a session or a step. */
export function LinkGroupTile({ group, shown, phone, onGo }: { group: BesideGroup | LoopGroup; /** How many of a loop's turns are drawn. */ shown: number; phone: boolean; onGo: Go }) {
  return group.kind === "beside" ? <BesideTile group={group} phone={phone} onGo={onGo} /> : <LoopTile group={group} shown={shown} phone={phone} onGo={onGo} />;
}

/** The turns between the first and the last, folded, where they stand: "2 turns folded here", Show. */
export function FoldedTurns({ group, count, open, phone, onToggle }: { group: LoopGroup; count: number; open: boolean; phone: boolean; onToggle: () => void }) {
  const words = open ? LINK_GROUP_COPY.hideTurns(count) : LINK_GROUP_COPY.folded(count);
  return (
    <div data-testid="folded-turns" data-open={open ? "true" : "false"} {...{ [SLIDE_ATTR]: `turns:${group.id}` }} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: space[3], padding: `0 ${space[3]}px`, minWidth: 0 }}>
      <span style={{ ...LINE, ...tnum }}>{words}</span>
      <GroupLink phone={phone} expanded={open} label={`${open ? LINK_GROUP_COPY.hide : LINK_GROUP_COPY.show}: ${words}, ${group.name}`} onClick={onToggle}>{open ? LINK_GROUP_COPY.hide : LINK_GROUP_COPY.show}</GroupLink>
    </div>
  );
}

/** Whether a fold in a step is open: up to `few` start open; a link to one inside, a find that lands on it or picking it opens it; a step shown in full has no fold. */
export function useFold(ids: readonly string[], picked: readonly (string | null | undefined)[], openAtFirst: boolean): { shown: boolean; full: boolean; /** The one a link, a find or a pick asks for. */ wanted: string | null; toggle: () => void } {
  const full = useTileFull();
  const { current } = useFindView();
  const wanted = ids.find((id) => id === current || picked.includes(id)) ?? null;
  const [open, setOpen] = useState(openAtFirst || wanted !== null);
  useEffect(() => {
    if (wanted) setOpen(true);
  }, [wanted]);
  return { shown: open || full, full, wanted, toggle: () => setOpen((was) => !was) };
}

/** The pieces of a step next to each other under one line, "3 commands" or "3 delegated tasks", which folds them. */
export function RunFold({ testId, words, fold, phone, action, children }: { testId: string; words: string; fold: ReturnType<typeof useFold>; phone: boolean; action?: ReactNode; children: ReactNode }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const id = useId();
  const { shown, full } = fold;
  const toggle = full ? null : (
    <button
      type="button"
      data-testid={`${testId}-toggle`}
      aria-expanded={shown}
      aria-controls={shown ? id : undefined}
      {...handlers}
      onClick={(event) => {
        event.stopPropagation();
        fold.toggle();
      }}
      onKeyDown={(event) => event.stopPropagation()}
      style={{ display: "inline-flex", alignItems: "center", gap: space[2], alignSelf: "flex-start", minHeight: phone ? 44 : 24, padding: `0 ${space[2]}px 0 0`, border: 0, background: "none", cursor: "pointer", borderRadius: r.control, ...text(textStep.meta, 500, state.hovered ? t.text : t.text2), ...tnum, ...ring(state.focusVisible) }}
    >
      <Glyph name={shown ? "chevd" : "chev"} size={16} color={t.label} />
      {words}
    </button>
  );
  return (
    <div data-testid={`${testId}-run`} data-open={shown ? "true" : "false"} style={{ ...COLUMN, gap: space[2] }}>
      {action ? <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: space[3], minWidth: 0 }}>{toggle ?? <span style={LINE}>{words}</span>}{action}</div> : toggle}
      {shown ? <div id={id} role="group" aria-label={words} style={{ ...COLUMN, gap: space[2] }}>{children}</div> : null}
    </div>
  );
}

/** LP-12: the way to a list of more than ten tasks, in place of folding them open. */
export const ShowTasks = ({ group, n, phone, onGo }: { group: LinkGroup; n: number; phone: boolean; onGo: Go }) =>
  onGo ? <GroupLink phone={phone} onClick={() => onGo(tasksTo(group.id))}>{LINK_GROUP_COPY.showTasks(n)}</GroupLink> : null;

/** The way to a group's window from inside a step. */
export const OpenGroup = ({ group, phone, onGo }: { group: LinkGroup; phone: boolean; onGo: Go }) =>
  onGo ? <GroupLink phone={phone} label={`${LINK_GROUP_COPY.openGroup}: ${group.name}`} onClick={() => onGo(linkTo(group.id))}>{LINK_GROUP_COPY.openGroup}</GroupLink> : null;

/** One setup, once, however many agents started from it. */
function SetupTile({ setup, onOpen }: { setup: StartedGroup["setups"][number]; onOpen?: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({}, { disabled: !onOpen });
  return (
    <button
      type="button"
      data-testid="group-setup"
      disabled={!onOpen}
      {...handlers}
      onClick={(event) => {
        event.stopPropagation();
        onOpen?.();
      }}
      style={{ ...CARD, ...COLUMN, background: t.control, justifyContent: "flex-start", minHeight: 44, padding: `${space[2]}px ${space[3]}px`, textAlign: "left", cursor: onOpen ? "pointer" : "default", ...(state.hovered ? { background: hoverFill(t.control) } : null), ...ring(state.focusVisible) }}
    >
      <span style={{ ...text(textStep.body, 500, t.text), lineHeight: "20px", overflowWrap: "anywhere" }}>{setup.name}</span>
      {setup.about ? <span style={{ ...LINE, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden" }}>{setup.about}</span> : null}
    </button>
  );
}

/** The agents a step started, inside the step: each setup once, the tasks when asked for, and what was not recorded or not supplied. */
export function StartedTile({ group, phone, picked, onGo, onOpenPiece, draw }: { group: StartedGroup; phone: boolean; picked: readonly (string | null | undefined)[]; onGo: Go; onOpenPiece?: (id: string) => void; draw: (step: Step) => ReactNode }) {
  const fold = useFold(group.conversations.map((step) => step.id), picked, false);
  const words = tasksToggle(group);
  const id = useId();
  // LP-12: more than ten are never drawn in the page: they open in their own list, and only the one asked for stands here.
  const many = manyTasks(group);
  const wanted = many ? group.conversations.find((step) => step.id === fold.wanted) : undefined;
  return (
    <section data-testid="started-group" data-link-group={group.id} aria-label={group.name} style={{ ...COLUMN, gap: space[2] }}>
      <GroupHead group={group} line={group.about} phone={phone} onGo={onGo} />
      {group.setups.length > 0 ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))", gap: space[2] }}>
          {group.setups.map((setup) => <SetupTile key={setup.id} setup={setup} onOpen={onOpenPiece && !setup.removed ? () => onOpenPiece(setup.id) : undefined} />)}
        </div>
      ) : null}
      {group.shares || (words && (many || !fold.full)) ? (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: space[3], minWidth: 0 }}>
          <span data-testid="group-shares" style={{ ...LINE, ...tnum }}>{group.shares}</span>
          {many && words ? (onGo ? <GroupLink phone={phone} onClick={() => onGo(tasksTo(group.id))}>{words.show}</GroupLink> : null) : words && !fold.full ? <GroupLink phone={phone} expanded={fold.shown} controls={fold.shown ? id : undefined} onClick={fold.toggle}>{fold.shown ? words.hide : words.show}</GroupLink> : null}
        </div>
      ) : null}
      <GroupFoot group={group} phone={phone} onGo={onGo}>{group.coverage ? <p data-testid="group-coverage" style={{ ...QUIET, ...tnum }}>{group.coverage}</p> : null}</GroupFoot>
      <JoinLine joined={group.joined && typeof group.joined === "object" && group.joined.inside ? null : group.joined} lead={LINK_GROUP_COPY.replies} phone={phone} onGo={onGo} />
      {wanted ? draw(wanted) : null}
      {words && fold.shown && !many ? (
        <div id={id} role="group" aria-label={words.show} style={{ ...COLUMN, gap: space[2] }}>
          {group.tasks.length > 0 ? <TaskList tasks={group.tasks} /> : null}
          {group.conversations.map(draw)}
        </div>
      ) : null}
    </section>
  );
}

/** The tasks the builder listed: text, one a row. */
export const TaskList = ({ tasks }: { tasks: readonly string[] }) => (
  <ol data-testid="group-tasks" style={LIST_BOX}>
    {tasks.map((task, at) => (
      <li key={`${at}-${task}`} style={{ ...listRow(at === 0), justifyContent: "flex-start", ...text(textStep.meta, 400, t.text), lineHeight: "19px" }}>
        <span style={{ ...tnum, color: t.label, flexShrink: 0 }}>{at + 1}</span>
        <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{task}</span>
      </li>
    ))}
  </ol>
);

