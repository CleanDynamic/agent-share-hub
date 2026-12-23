/* SW-08 P1: the Team progression (`ProgressionWindow`): one question per screen, then the review.

   1. Which agents are in it? The team's name, then its agents as rows with their numbers (3.1, 3.2), then the team's instructions
      (`system_prompt`). Each is added through SW-07's Agent progression, opened from here on the team's answers. One is enough to
      save; a note says so when it is the only one.
   2. How did they work together? (AG-08, `TeamTogether`): a layout writes sentences (`links`), which the builder edits; the lead
      and who chooses what happens next are sentences too, both optional.
   3. Where do they work? The shared workspace (`workspace.kind`).
   4. When does it start, and what ends it? The Agent progression's questions on one screen, with the team's keys (`starts`,
      `schedule_ends`, `finishes`); a stored `at_once` is kept as it was.
   5. How is the output put together? `output`, with one optional line; merging branches (`workspace.merge`) sits under Combined
      by code. An earlier `on_finish` shows as the nearest answer and is replaced once this one changes.

   AG-04: every answer says where it came from, and every question but which agents are in it can be answered with a state. The
   review lists the answers in four groups.

   What the team is for (`purpose`) and what only the tile's own window has are under More detail. Adding, Back on the
   first question goes to "What are you recording?" (AG-02). Nothing here asks for, shows or stores a secret. */

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { ANSWER_COPY, fromLabel, hidesValue, statedAnswer, type AnswerFrom, type AnswerFroms, type AnswerStates, type TeamAnswer, type TeamStated } from "@/lib/agents/answerSource";
import { AGENT_STARTS, PURPOSE_MAX, RUN_ENDS, asksScheduleEnd, finishLabel, finishesOf, scheduleEndLabel, scheduleEndOf, startLabel, type AgentBehaviour, type AgentFinish, type ScheduleEnd, type StartEntry } from "@/lib/build/agentBehaviour";
import { foundLines, foundOption, foundOptions, foundText, preparedDescription, type Found } from "@/lib/build/describeIt";
import { TITLE_MAX } from "@/lib/build/graph";
import { MAKER, MERGES, MERGE_LABEL, TEAM_INSTRUCTIONS_COPY, WORKSPACE_COPY, WORKSPACE_KINDS, WORKSPACE_LABEL, WORKSPACE_SHORT, takesMerge, type Merge, type Workspace, type WorkspaceKind } from "@/lib/build/teamFields";
import {
  LINK_WORDS_MAX,
  OUTPUT_WAYS,
  TEAM_LAYOUTS,
  TEAM_WORK_COPY,
  layoutLinks,
  layoutStill,
  linksFromLines,
  linksIn,
  outputLine,
  outputOf,
  sendsWorkBack,
  teamSentences,
  withoutGone,
  type NamedAgent,
  type OutputWay,
  type TeamLayout,
  type TeamOutput,
  type TeamWork,
} from "@/lib/build/teamLinks";
import { AGENT_PATTERN_LABEL, TOGETHER_LABEL, type AgentPattern } from "@/lib/build/tileExtras";

import { AddAgentDialog, AGENT_DIALOG_COPY, StartsField, type AddAgentDialogProps, type AddAgentInput } from "./AddAgentDialog";
import { PASTE_FILE_COPY, wordsIn } from "./AgentFileField";
import { AnswerStateField } from "./AnswerStateField";
import { ChoiceRows } from "./ChoiceRows";
import type { EditMode } from "./ModalFrame";
import { Block, BlockHead, FieldArea, FieldInput, FileLine, Hint, PANEL_LIST, Row, TextLink } from "./modalRecipes";
import { PickMenu } from "./PickMenu";
import type { ReviewEntry } from "./progressionModel";
import { FinishesField, ScheduleEndField } from "./RunEndFields";
import { TeamTogether } from "./TeamTogether";
import { ProgressionWindow, type ProgressionScreen } from "./ProgressionWindow";

export const TEAM_DIALOG_COPY = {
  title: "Add a team",
  name: "Name",
  questions: {
    agents: "Which agents are in it?",
    together: TEAM_WORK_COPY.question,
    where: "Where do they work?",
    when: "When does it start, and what ends it?",
    finish: TEAM_WORK_COPY.output,
  },
  agents: "Its agents",
  addAgent: "Add an agent",
  /** AG-08: a note, never a block. */
  onlyOne: "Only one agent is recorded. Add the others, or record it as one agent.",
  remove: (label: string) => `Remove ${label}`,
  workspace: WORKSPACE_COPY.label,
  merge: WORKSPACE_COPY.merge,
  mergedBy: WORKSPACE_COPY.mergedBy,
  starts: AGENT_DIALOG_COPY.starts,
  scheduleEnds: AGENT_DIALOG_COPY.questions.scheduleEnds,
  finishes: AGENT_DIALOG_COPY.questions.finishes,
  onFinishLine: "Anything to add",
  onFinishPlaceholder: "One letter for each estate",
  whose: "Whose output",
  pickAgent: "Select an agent",
  purpose: AGENT_DIALOG_COPY.purpose,
  purposePlaceholder: "Writes and checks the weekly newsletter",
  moreDetail: "More detail",
  /** AG-04: the review's short labels. */
  rows: { name: "Name", agents: "Agents", instructions: "Instructions", pattern: TOGETHER_LABEL, workspace: "Workspace", starts: "Starts", scheduleEnds: AGENT_DIALOG_COPY.rows.scheduleEnds, finishes: AGENT_DIALOG_COPY.rows.finishes, onFinish: "How it was put together" },
  sentences: (n: number) => (n === 1 ? "1 sentence" : `${n} sentences`),
  agentsAnswer: (labels: readonly string[]) => labels.join(", "),
} as const;

/** An agent of a team that is there, as its tile row reads: "3.1 · Lead". */
export interface TeamAgentRow {
  id: string;
  label: string;
}

/** An agent added in the Team window, with the key its team's sentences name it by. */
export type TeamAgentInput = AddAgentInput & { key?: string };

export interface AddTeamInput {
  /** Null when left empty: the default title shows. */
  name: string | null;
  purpose?: string;
  /** SW-09: the builder's description, saved as the team's note once it is added. */
  note?: string;
  /** The team's own instructions (`system_prompt`). */
  instructions?: string;
  /** Adding: every agent, in order. A team that is there: the agents added in this window. Each has the key its sentences name it by. */
  agents: TeamAgentInput[];
  /** A team that is there: the agents taken out in this window. */
  removed?: string[];
  /** The layout the sentences started from. */
  pattern?: AgentPattern | null;
  /** AG-08: how they worked together. A new agent is named by its `key` until it is added. */
  work?: TeamWork;
  workspace?: Workspace | null;
  behaviour?: AgentBehaviour | null;
  /** AG-04: where each stored answer came from, and the questions answered with a state. */
  from?: AnswerFroms;
  states?: AnswerStates;
}

/** What the window starts with on a team that is there. */
export interface TeamCurrent {
  name: string;
  purpose: string;
  instructions: string;
  pattern: AgentPattern | null;
  work: TeamWork;
  workspace: Workspace | null;
  behaviour: AgentBehaviour | null;
  /** AG-04. */
  from?: AnswerFroms;
  states?: AnswerStates;
}

export interface AddTeamDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The number the team takes (adding) or has: its agents are numbered under it ("3.1"). */
  nextNumber: number;
  onAdd?: (input: AddTeamInput) => void;
  current?: TeamCurrent | null;
  /** A team that is there: its agents as their tile rows, in order. */
  agents?: readonly TeamAgentRow[];
  edit?: EditMode<AddTeamInput>;
  inBuild?: readonly string[];
  /** False: Add an agent is not offered (no writer for it). */
  canAddAgents?: boolean;
  /** AG-02: Back on its first question, to "What are you recording?", while nothing is answered here: Back never drops an answer. */
  onBack?: () => void;
  /** A dev page's screen to open on: a question's id or "review". */
  start?: string | null;
}

interface Held {
  name: string;
  purpose: string;
  instructions: string;
  added: TeamAgentInput[];
  removed: string[];
  pattern: AgentPattern | null;
  work: TeamWork;
  workspace: Workspace | null;
  starts: StartEntry[];
  scheduleEnds: ScheduleEnd | null;
  finishes: AgentFinish | null;
  states: AnswerStates;
}

const NOT_SAID = "none";
const NO_WORK: TeamWork = { links: [], decides: null, lead: null, output: null };

function TeamForm({ nextNumber, onAdd, onClose, phone, current, agents: there = [], edit, inBuild = [], onBack, start, canAddAgents = true }: Omit<AddTeamDialogProps, "open" | "onOpenChange"> & { onClose: () => void; phone: boolean }) {
  const uid = useId();
  const first = current?.behaviour ?? null;
  const [name, setName] = useState(current?.name ?? "");
  const [purpose, setPurpose] = useState(current?.purpose ?? "");
  const [instructions, setInstructions] = useState(current?.instructions ?? "");
  const [added, setAdded] = useState<TeamAgentInput[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [pattern, setPattern] = useState<AgentPattern | null>(current?.pattern ?? null);
  const [work, setWork] = useState<TeamWork>(current?.work ?? NO_WORK);
  /** Each agent added here takes the next key, never used again in this window. */
  const keys = useRef(0);
  const [workspace, setWorkspace] = useState<Workspace | null>(current?.workspace ?? null);
  const [starts, setStarts] = useState<StartEntry[]>(first?.starts ?? []);
  const [finishes, setFinishes] = useState<AgentFinish | null>(first?.finishes ?? null);
  const [scheduleEnds, setScheduleEnds] = useState<ScheduleEnd | null>(first?.scheduleEnds ?? null);
  const [states, setStates] = useState<AnswerStates>(current?.states ?? {});
  const [given, setGiven] = useState<Record<TeamAnswer, string | null> | null>(null);
  const off = (key: TeamStated): boolean => hidesValue(states[key]);
  /** SW-09: the builder's description, kept while the Agent progression is open over the team's. */
  const [description, setDescription] = useState("");
  /** The Agent progression, open over the team's while an agent is added; the team's opens again on its first question. */
  const [adding, setAdding] = useState(false);
  const [back, setBack] = useState<string | null>(start ?? null);

  const defaultName = `Team ${nextNumber}`;
  const kept = there.filter((row) => !removed.includes(row.id));
  /** Its agents, by the id its sentences name them by. */
  const members: NamedAgent[] = [
    ...kept.map((row) => ({ id: row.id, name: row.label.split(" · ").slice(1).join(" · ") || row.label })),
    ...added.map((agent, at) => ({ id: agent.key ?? `new-${at}`, name: agent.name ?? `Agent ${kept.length + at + 1}` })),
  ];
  /** The agents changed: sentences a layout wrote are written again for them; edited ones only lose whoever left. */
  const agentsBecame = (ids: readonly string[]) => {
    const was = members.map((member) => member.id);
    const own = pattern && work.links.length > 0 && JSON.stringify(work.links) === JSON.stringify(layoutLinks(pattern, was));
    const left = withoutGone({ ...work }, ids) as unknown as Partial<TeamWork>;
    const links = own && pattern ? layoutLinks(pattern, ids) : (left.links ?? []);
    setWork({ links, decides: left.decides ?? null, lead: left.lead ?? null, output: left.output ?? null });
    setPattern(layoutStill(pattern, links));
    setWorkspace((now) => {
      if (!now?.merged_by || now.merged_by === MAKER || ids.includes(now.merged_by)) return now;
      const { merged_by: _gone, ...rest } = now;
      return rest;
    });
  };
  const without = (id: string) => agentsBecame(members.map((member) => member.id).filter((member) => member !== id));
  const rows = [
    ...kept.map((row) => ({ key: row.id, label: row.label, remove: () => (setRemoved((now) => [...now, row.id]), without(row.id)) })),
    ...added.map((agent, at) => ({ key: agent.key ?? `new-${at}`, label: `${nextNumber}.${kept.length + at + 1} · ${agent.name ?? `Agent ${kept.length + at + 1}`}`, remove: () => (setAdded((now) => now.filter((_, i) => i !== at)), without(agent.key ?? `new-${at}`)) })),
  ];
  const enough = rows.length >= 1;

  const behaviour = (): AgentBehaviour | null => {
    const said = (off("starts") ? [] : starts).map((entry) => ({ on: entry.on, ...(entry.detail?.trim() ? { detail: entry.detail.trim() } : null) }));
    const finish = off("finishes") ? null : finishesOf(finishes);
    const atOnce = first?.atOnce ?? null;
    if (said.length === 0 && !finish && atOnce === null) return null;
    const ends = asksScheduleEnd(said) && !off("schedule_ends") ? scheduleEndOf(scheduleEnds) : null;
    return { starts: said, finishes: finish, atOnce, ...(ends ? { scheduleEnds: ends } : null) };
  };
  const nameOf = (id: string): string | null => members.find((member) => member.id === id)?.name ?? null;
  /** Sentences left with no words are not kept. */
  const workSaid = (): TeamWork => ({ links: off("pattern") ? [] : linksIn(work.links), decides: off("pattern") ? null : work.decides, lead: off("pattern") ? null : work.lead, output: off("on_finish") ? null : outputOf(work.output) });

  /** What the controls hold for each answer, to tell a changed one from one that was there; null for none. */
  const values = (): Record<TeamAnswer, string | null> => ({
    name: name.trim() || null,
    purpose: purpose.trim() || null,
    instructions: instructions.trim() || null,
    pattern: work.links.length > 0 || work.decides || work.lead ? JSON.stringify([work.links, work.decides, work.lead]) : null,
    workspace: workspace ? JSON.stringify(workspace) : null,
    starts: starts.length > 0 ? JSON.stringify(starts) : null,
    schedule_ends: scheduleEnds && asksScheduleEnd(starts) ? JSON.stringify(scheduleEnds) : null,
    finishes: finishes ? JSON.stringify(finishes) : null,
    on_finish: work.output ? JSON.stringify(work.output) : null,
  });
  /** AG-04: a team has no file and no session of its own: an answer is the builder's, or was there before this was recorded. */
  const froms = (): AnswerFroms => {
    const now = values();
    return Object.fromEntries(
      (Object.keys(now) as TeamAnswer[]).flatMap((key): [string, AnswerFrom][] => {
        if (key !== "purpose" && off(key)) return [[key, { from: "you" }]];
        if (now[key] === null) return [];
        if (current && (!given || given[key] === now[key])) return current.from?.[key] ? [[key, current.from[key]]] : [];
        return [[key, { from: "you" }]];
      }),
    );
  };
  useLayoutEffect(() => {
    setGiven(values());
    // What the window opened with, once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** An answer to a question that no longer applies goes with it. */
  const statesSaid = (): AnswerStates => {
    const { schedule_ends: ending, ...others } = states;
    return ending && asksScheduleEnd(starts) ? { ...others, schedule_ends: ending } : others;
  };
  const input = (): AddTeamInput => ({
    name: off("name") ? null : name.trim() || null,
    ...(purpose.trim() ? { purpose: purpose.trim() } : null),
    ...(!off("instructions") && instructions.trim() ? { instructions: instructions.trim() } : null),
    agents: added,
    ...(removed.length > 0 ? { removed } : null),
    pattern: off("pattern") ? null : pattern,
    work: workSaid(),
    workspace: off("workspace") ? null : workspace,
    behaviour: behaviour(),
    ...(Object.keys(statesSaid()).length > 0 ? { states: statesSaid() } : null),
  });
  const saved = (): AddTeamInput => ({ ...input(), from: froms() });
  const opened = useRef(JSON.stringify(input()));

  /** SW-09: found answers into the controls; the questions they answered. A team's agents are never found: each is added. */
  const applyFound = (found: Found): string[] => {
    const ids: string[] = [];
    const named = foundText(found, "name");
    if (named) {
      setName(named.slice(0, TITLE_MAX));
      ids.push("agents");
    }
    const how = foundOption(found, "pattern", TEAM_LAYOUTS);
    const happens = linksFromLines(foundLines(found, "happens"), members);
    const put = foundOption(found, "output", OUTPUT_WAYS);
    if (how || happens.length > 0) {
      const links = happens.length > 0 ? happens : layoutLinks(how as TeamLayout, members.map((member) => member.id));
      setPattern(layoutStill(how, links));
      setWork((now) => ({ ...now, links, ...(put ? { output: { how: put } } : null) }));
      ids.push("together");
    } else if (put) setWork((now) => ({ ...now, output: { how: put } }));
    const place = foundOption(found, "workspace", WORKSPACE_KINDS);
    if (place) {
      setWorkspace({ kind: place });
      ids.push("where");
    }
    const on = foundOptions(found, "starts", AGENT_STARTS);
    const ends = foundOption(found, "finishes", RUN_ENDS);
    if (on.length > 0) setStarts(on.map((entry) => ({ on: entry })));
    if (ends) setFinishes({ ends: [ends] });
    if (on.length > 0 || ends) ids.push("when");
    if (put) ids.push("finish");
    return ids;
  };

  const snapshot = (): Held => ({ name, purpose, instructions, added, removed, pattern, work, workspace, starts, scheduleEnds, finishes, states });
  const restore = (held: Held) => {
    setName(held.name);
    setPurpose(held.purpose);
    setInstructions(held.instructions);
    setAdded(held.added);
    setRemoved(held.removed);
    setPattern(held.pattern);
    setWork(held.work);
    setWorkspace(held.workspace);
    setStarts(held.starts);
    setFinishes(held.finishes);
    setScheduleEnds(held.scheduleEnds);
    setStates(held.states);
  };

  const teamLabel = name.trim() || defaultName;
  const said = behaviour();

  if (adding) {
    return (
      <AddAgentDialog
        open
        onOpenChange={(open) => {
          if (open) return;
          setAdding(false);
          setBack("agents");
        }}
        nextNumber={rows.length + 1}
        kindFixed
        inBuild={inBuild}
        inherited={{ team: { label: teamLabel, behaviour: said ?? { starts: [], finishes: null, atOnce: null }, reviews: sendsWorkBack(work.links) } }}
        onAdd={(agent) => {
          const key = `new-${(keys.current += 1)}`;
          setAdded((now) => [...now, { ...agent, kind: "agent", key }]);
          agentsBecame([...members.map((member) => member.id), key]);
        }}
      />
    );
  }

  const whenAnswer = [starts.length > 0 ? starts.map(startLabel).join(", ") : null, said?.scheduleEnds ? scheduleEndLabel(said.scheduleEnds) : null, said?.finishes ? finishLabel(said.finishes) : null].filter(Boolean).join(" · ");
  const workspaceAnswer = workspace ? WORKSPACE_SHORT[workspace.kind] : null;
  const happened = teamSentences({ ...workSaid(), output: null }, members.map((member) => member.id), nameOf);
  const togetherAnswer = [pattern ? AGENT_PATTERN_LABEL[pattern] : null, happened.length > 0 ? TEAM_DIALOG_COPY.sentences(happened.length) : null].filter(Boolean).join(" · ") || null;
  const finishAnswer = work.output ? [outputLine({ output: work.output }, nameOf), takesMerge(workspace?.kind) && workspace?.merge ? MERGE_LABEL[workspace.merge] : null].filter(Boolean).join(" · ") : null;
  const setOutput = (output: TeamOutput) => setWork((now) => ({ ...now, output }));

  const ROWS = TEAM_DIALOG_COPY.rows;
  /** AG-04: a question's controls, with Not shared and the other states under them. */
  const withState = (key: TeamStated, label: string, controls: ReactNode): ReactNode => (
    <AnswerStateField
      label={label}
      state={states[key] ?? null}
      phone={phone}
      onChange={(next) =>
        setStates((now) => {
          const { [key]: _was, ...others } = now;
          return next ? { ...others, [key]: next } : others;
        })
      }
    >
      {controls}
    </AnswerStateField>
  );
  const came = froms();
  const line = (id: keyof typeof ROWS, group: ReviewEntry["group"], answer: string | null, key?: TeamStated): ReviewEntry => {
    const from = key ? came[key] : { from: "you" as const };
    return { id, group, label: ROWS[id], answer: statedAnswer(answer, key ? states[key] : null), source: from ? fromLabel(from) : null };
  };

  const questions: ProgressionScreen<null>[] = [
    {
      id: "agents",
      title: TEAM_DIALOG_COPY.questions.agents,
      ...(onBack && JSON.stringify(input()) === opened.current ? { back: onBack } : null),
      required: !edit,
      answered: enough,
      answer: [name.trim() || (edit ? defaultName : null), rows.length > 0 ? TEAM_DIALOG_COPY.agentsAnswer(rows.map((row) => row.label)) : null].filter(Boolean).join(": ") || null,
      rows: [line("name", "setup", name.trim() || (edit ? defaultName : null), "name"), line("agents", "setup", rows.length > 0 ? TEAM_DIALOG_COPY.agentsAnswer(rows.map((row) => row.label)) : null), line("instructions", "setup", instructions.trim() ? PASTE_FILE_COPY.words(wordsIn(instructions)) : null, "instructions")],
      render: () => (
        <>
          {withState(
            "name",
            ROWS.name,
            <Row id={`${uid}-name`} label={TEAM_DIALOG_COPY.name} phone={phone} noRule>
              <FieldInput phone={phone} id={`${uid}-name`} value={name} maxLength={TITLE_MAX} placeholder={defaultName} onChange={(event) => setName(event.target.value)} />
            </Row>,
          )}
          <Block label={TEAM_DIALOG_COPY.agents} testId="team-agents">
            <BlockHead label={TEAM_DIALOG_COPY.agents} count={String(rows.length)} />
            {rows.length > 0 ? (
              <div style={PANEL_LIST}>
                {rows.map((row) => (
                  <FileLine key={row.key} name={row.label} removeLabel={TEAM_DIALOG_COPY.remove(row.label)} phone={phone} onRemove={row.remove} />
                ))}
              </div>
            ) : null}
            {canAddAgents ? (
              <span>
                <TextLink phone={phone} onClick={() => setAdding(true)}>
                  {TEAM_DIALOG_COPY.addAgent}
                </TextLink>
              </span>
            ) : null}
            {rows.length === 1 ? <Hint testId="team-only-one">{TEAM_DIALOG_COPY.onlyOne}</Hint> : null}
          </Block>
          {withState("instructions", ROWS.instructions, <Block label={TEAM_INSTRUCTIONS_COPY.label} testId="team-instructions">
            <BlockHead label={TEAM_INSTRUCTIONS_COPY.label} htmlFor={`${uid}-instructions`} />
            <FieldArea phone={phone} id={`${uid}-instructions`} rows={4} value={instructions} placeholder={TEAM_INSTRUCTIONS_COPY.placeholder} onChange={(event) => setInstructions(event.target.value)} />
          </Block>)}
        </>
      ),
    },
    {
      id: "together",
      title: TEAM_DIALOG_COPY.questions.together,
      answer: togetherAnswer,
      rows: [line("pattern", "work", togetherAnswer, "pattern")],
      render: () =>
        withState(
          "pattern",
          ROWS.pattern,
          <TeamTogether
            work={work}
            layout={pattern}
            agents={members}
            phone={phone}
            onChange={(next, layout) => {
              setWork(next);
              setPattern(layout);
            }}
          />,
        ),
    },
    {
      id: "where",
      title: TEAM_DIALOG_COPY.questions.where,
      answer: workspaceAnswer,
      rows: [line("workspace", "work", workspaceAnswer, "workspace")],
      render: () => withState("workspace", ROWS.workspace,
        <Block noRule testId="team-workspace">
          <ChoiceRows<WorkspaceKind>
            label={TEAM_DIALOG_COPY.workspace}
            name={`${uid}-workspace`}
            phone={phone}
            value={workspace?.kind ?? ("" as WorkspaceKind)}
            onChange={(kind) => setWorkspace((now) => (takesMerge(kind) ? { ...now, kind } : { kind }))}
            rows={WORKSPACE_KINDS.map((kind) => ({ value: kind, label: WORKSPACE_LABEL[kind] }))}
          />
        </Block>,
      ),
    },
    {
      id: "when",
      title: TEAM_DIALOG_COPY.questions.when,
      answer: whenAnswer || null,
      rows: [line("starts", "work", starts.length > 0 ? starts.map(startLabel).join(", ") : null, "starts"), ...(asksScheduleEnd(starts) ? [line("scheduleEnds", "work", said?.scheduleEnds ? scheduleEndLabel(said.scheduleEnds) : null, "schedule_ends")] : []), line("finishes", "work", said?.finishes ? finishLabel(said.finishes) : null, "finishes")],
      render: () => (
        <>
          {withState("starts", ROWS.starts, <Block label={TEAM_DIALOG_COPY.starts} noRule testId="team-starts">
            <BlockHead label={TEAM_DIALOG_COPY.starts} />
            <StartsField starts={starts} onChange={setStarts} phone={phone} />
          </Block>)}
          {asksScheduleEnd(starts) ? withState("schedule_ends", ROWS.scheduleEnds, <Block label={TEAM_DIALOG_COPY.scheduleEnds} testId="team-schedule-ends">
            <BlockHead label={TEAM_DIALOG_COPY.scheduleEnds} />
            <ScheduleEndField name={`${uid}-schedule-ends`} value={scheduleEnds} onChange={setScheduleEnds} phone={phone} />
          </Block>) : null}
          {withState("finishes", ROWS.finishes, <Block label={TEAM_DIALOG_COPY.finishes} testId="team-finishes">
            <BlockHead label={TEAM_DIALOG_COPY.finishes} />
            <FinishesField finishes={finishes} onChange={setFinishes} reviews={sendsWorkBack(work.links)} phone={phone} />
          </Block>)}
        </>
      ),
    },
    {
      id: "finish",
      title: TEAM_DIALOG_COPY.questions.finish,
      answer: finishAnswer,
      rows: [line("onFinish", "output", finishAnswer, "on_finish")],
      render: () => withState("on_finish", ROWS.onFinish,
        <Block noRule testId="team-on-finish">
          <ChoiceRows<OutputWay>
            label={TEAM_DIALOG_COPY.questions.finish}
            name={`${uid}-on-finish`}
            phone={phone}
            value={work.output?.how ?? ("" as OutputWay)}
            onChange={(how) => setOutput({ how, ...(work.output?.detail ? { detail: work.output.detail } : null) })}
            rows={OUTPUT_WAYS.map((how) => ({ value: how, label: TEAM_WORK_COPY.way[how] }))}
          />
          {work.output?.how === "agent" && members.length > 0 ? (
            <Row id={`${uid}-whose`} label={TEAM_DIALOG_COPY.whose} phone={phone} group>
              <PickMenu<string>
                id={`${uid}-whose`}
                label={TEAM_DIALOG_COPY.whose}
                options={members.map((member) => ({ value: member.id, label: member.name }))}
                value={work.output.agent ?? null}
                placeholder={TEAM_DIALOG_COPY.pickAgent}
                phone={phone}
                field
                onChange={(agent) => setOutput({ ...(work.output as TeamOutput), agent })}
              />
            </Row>
          ) : null}
          {/* AG-08: merging branches is a detail of combining by code; one already recorded stays in sight. */}
          {workspace && takesMerge(workspace.kind) && (work.output?.how === "code" || workspace.merge) ? (
            <>
              <ChoiceRows<Merge>
                label={TEAM_DIALOG_COPY.merge}
                name={`${uid}-merge`}
                phone={phone}
                value={workspace.merge ?? ("" as Merge)}
                onChange={(merge) => setWorkspace((now) => (now ? { ...now, merge } : now))}
                rows={MERGES.map((merge) => ({ value: merge, label: MERGE_LABEL[merge] }))}
              />
              {edit && kept.length > 0 ? (
                <Row id={`${uid}-merged-by`} label={TEAM_DIALOG_COPY.mergedBy} phone={phone} group>
                  <PickMenu<string>
                    id={`${uid}-merged-by`}
                    label={TEAM_DIALOG_COPY.mergedBy}
                    options={[{ value: MAKER, label: WORKSPACE_COPY.maker }, ...kept.map((row) => ({ value: row.id, label: row.label })), { value: NOT_SAID, label: "Not said" }]}
                    value={workspace.merged_by ?? NOT_SAID}
                    placeholder={WORKSPACE_COPY.pick}
                    phone={phone}
                    field
                    onChange={(by) =>
                      setWorkspace((now) => {
                        if (!now) return now;
                        const { merged_by: _was, ...rest } = now;
                        return by === NOT_SAID ? rest : { ...rest, merged_by: by };
                      })
                    }
                  />
                </Row>
              ) : null}
            </>
          ) : null}
          {work.output ? (
            <FieldInput
              phone={phone}
              aria-label={TEAM_DIALOG_COPY.onFinishLine}
              value={work.output.detail ?? ""}
              maxLength={LINK_WORDS_MAX}
              placeholder={TEAM_DIALOG_COPY.onFinishPlaceholder}
              onChange={(event) => setOutput({ ...(work.output as TeamOutput), detail: event.target.value })}
            />
          ) : null}
        </Block>,
      ),
    },
  ];

  const more: ReactNode[] = [
    <Row key="purpose" id={`${uid}-purpose`} label={TEAM_DIALOG_COPY.purpose} phone={phone} noRule>
      <FieldInput phone={phone} id={`${uid}-purpose`} value={purpose} maxLength={PURPOSE_MAX} placeholder={TEAM_DIALOG_COPY.purposePlaceholder} onChange={(event) => setPurpose(event.target.value)} />
    </Row>,
    ...(edit?.after ? [<Block key="after">{edit.after(input())}</Block>] : []),
  ];

  return (
    <ProgressionWindow<null, Held>
      where={edit ? edit.title : TEAM_DIALOG_COPY.title}
      eyebrow={edit?.eyebrow}
      place={edit?.place}
      nav={edit?.nav}
      scopeKey={edit?.id}
      questions={questions}
      answers={null}
      held={Boolean(edit)}
      start={back}
      more={more}
      moreLabel={TEAM_DIALOG_COPY.moreDetail}
      grouped
      note={states.instructions === "not_shared" ? ANSWER_COPY.notEnough : null}
      snapshot={snapshot}
      restore={restore}
      isDirty={() => JSON.stringify(input()) !== opened.current}
      onSave={() => {
        if (!edit && !enough) return;
        const note = preparedDescription(description).text;
        if (edit) edit.onSave(saved());
        else onAdd?.({ ...saved(), ...(note ? { note } : null) });
        onClose();
      }}
      onClose={onClose}
      testId={edit ? "edit-team-dialog" : "add-team-dialog"}
      describe={edit ? undefined : { kind: "team", text: description, onText: setDescription, apply: applyFound }}
    />
  );
}

export function AddTeamDialog({ open, onOpenChange, ...rest }: AddTeamDialogProps) {
  const phone = useIsPhone();
  // Each opening starts clean: the form mounts only while open.
  if (!open) return null;
  return <TeamForm {...rest} phone={phone} onClose={() => onOpenChange(false)} />;
}

/** SW-08 P1: Add › Agent: the Agent progression, or the Team progression once Multi-agent team is chosen. */
export function AddAgentOrTeamDialog({ onAddTeam, ...props }: AddAgentDialogProps & { onAddTeam?: (input: AddTeamInput) => void }) {
  const [team, setTeam] = useState(false);
  const close = (open: boolean) => {
    if (!open) setTeam(false);
    props.onOpenChange(open);
  };
  if (team && props.open) {
    return <AddTeamDialog open onOpenChange={close} nextNumber={props.nextNumber} inBuild={props.inBuild} onAdd={onAddTeam} onBack={() => setTeam(false)} />;
  }
  return <AddAgentDialog {...props} onOpenChange={close} onTeam={onAddTeam ? () => setTeam(true) : undefined} />;
}

export default AddTeamDialog;
