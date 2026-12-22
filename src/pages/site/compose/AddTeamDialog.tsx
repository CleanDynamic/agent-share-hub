/* SW-08 P1: the Team progression (`ProgressionWindow`): one question per screen, then the review.

   1. Which agents are in it? The team's name, then its agents as rows with their numbers (3.1, 3.2), the lead first. Each is
      added through SW-07's Agent progression, opened from here on the team's answers. Two or more when adding.
   2. How do they work together? The orchestration pattern (`pattern`), each with one line on what it means, then the team's
      instructions (`system_prompt`).
   3. Where do they work? The shared workspace (`workspace.kind`), then how it is merged and, for a team that is there, by whom.
   4. When does it start, and when does it finish? The Agent progression's two questions on one screen, with the team's keys
      (`starts`, `finishes`); a stored `at_once` is kept as it was.
   5. What happens when it finishes? `on_finish`: the lead merges the work, each agent's work is kept as it is, or the builder
      chooses, with one optional line.

   AG-04: every answer says where it came from, and every question but which agents are in it can be answered with a state. The
   review lists the answers in four groups.

   What the team is for (`purpose`) and what only the tile's own window has are under More detail. Adding, Back on the
   first question goes to "What are you recording?" (AG-02). Nothing here asks for, shows or stores a secret. */

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { ANSWER_COPY, fromLabel, hidesValue, statedAnswer, type AnswerFrom, type AnswerFroms, type AnswerStates, type TeamAnswer, type TeamStated } from "@/lib/agents/answerSource";
import { AGENT_FINISHES, AGENT_STARTS, PURPOSE_MAX, startLabel, finishLabel, type AgentBehaviour, type AgentFinish, type StartEntry } from "@/lib/build/agentBehaviour";
import { foundOption, foundOptions, foundText, preparedDescription, type Found } from "@/lib/build/describeIt";
import { TITLE_MAX } from "@/lib/build/graph";
import { ANSWER_LINE_MAX, ON_FINISHES, ON_FINISH_LABEL, onFinishLabel, type OnFinish, type OnFinishHow } from "@/lib/build/stepAnswers";
import { MAKER, MERGES, MERGE_LABEL, TEAM_INSTRUCTIONS_COPY, WORKSPACE_COPY, WORKSPACE_KINDS, WORKSPACE_LABEL, WORKSPACE_SHORT, takesMerge, type Merge, type Workspace, type WorkspaceKind } from "@/lib/build/teamFields";
import { AGENT_PATTERNS, AGENT_PATTERN_LABEL, type AgentPattern } from "@/lib/build/tileExtras";

import { AddAgentDialog, AGENT_DIALOG_COPY, FinishesField, StartsField, finishToSave, type AddAgentDialogProps, type AddAgentInput } from "./AddAgentDialog";
import { PASTE_FILE_COPY, wordsIn } from "./AgentFileField";
import { AnswerStateField } from "./AnswerStateField";
import { ChoiceRows } from "./ChoiceRows";
import type { EditMode } from "./ModalFrame";
import { Alert, Block, BlockHead, FieldArea, FieldInput, FileLine, Hint, PANEL_LIST, Row, TextLink } from "./modalRecipes";
import { PickMenu } from "./PickMenu";
import type { ReviewEntry } from "./progressionModel";
import { ProgressionWindow, type ProgressionScreen } from "./ProgressionWindow";

export const TEAM_DIALOG_COPY = {
  title: "Add a team",
  name: "Name",
  questions: {
    agents: "Which agents are in it?",
    together: "How do they work together?",
    where: "Where do they work?",
    when: "When does it start, and when does it finish?",
    finish: "What happens when it finishes?",
  },
  agents: "Its agents",
  leadFirst: "The first is the lead.",
  addAgent: "Add an agent",
  twoOrMore: "A team has two agents or more.",
  remove: (label: string) => `Remove ${label}`,
  pattern: "How they work together",
  /** One line under each pattern, on what it means. */
  patternLine: {
    sequential: "Each agent takes the work in turn",
    lead: "The lead hands work to the others and collects it",
    parallel: "They work at the same time, then the work is put together",
    review: "One writes, another checks and sends it back",
    handoff: "Each passes the work on when its part is done",
    group: "They talk it through in one shared chat",
  } satisfies Record<AgentPattern, string>,
  workspace: WORKSPACE_COPY.label,
  merge: WORKSPACE_COPY.merge,
  mergedBy: WORKSPACE_COPY.mergedBy,
  starts: AGENT_DIALOG_COPY.starts,
  finishes: AGENT_DIALOG_COPY.finishes,
  onFinish: "When it finishes",
  onFinishLine: "Anything to add",
  onFinishPlaceholder: "The lead opens one pull request",
  purpose: AGENT_DIALOG_COPY.purpose,
  purposePlaceholder: "Writes and checks the weekly newsletter",
  moreDetail: "More detail",
  /** AG-04: the review's short labels. */
  rows: { name: "Name", agents: "Agents", instructions: "Instructions", pattern: "Pattern", workspace: "Workspace", starts: "Starts", finishes: "Finishes", onFinish: "At the end" },
  agentsAnswer: (labels: readonly string[]) => labels.join(", "),
} as const;

/** An agent of a team that is there, as its tile row reads: "3.1 · Lead". */
export interface TeamAgentRow {
  id: string;
  label: string;
}

export interface AddTeamInput {
  /** Null when left empty: the default title shows. */
  name: string | null;
  purpose?: string;
  /** SW-09: the builder's description, saved as the team's note once it is added. */
  note?: string;
  /** The team's own instructions (`system_prompt`). */
  instructions?: string;
  /** Adding: every agent, the lead first. A team that is there: the agents added in this window. */
  agents: AddAgentInput[];
  /** A team that is there: the agents taken out in this window. */
  removed?: string[];
  pattern?: AgentPattern | null;
  workspace?: Workspace | null;
  behaviour?: AgentBehaviour | null;
  onFinish?: OnFinish | null;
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
  workspace: Workspace | null;
  behaviour: AgentBehaviour | null;
  onFinish: OnFinish | null;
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
  /** A team that is there: its agents as their tile rows, the lead first. */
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
  added: AddAgentInput[];
  removed: string[];
  pattern: AgentPattern | null;
  workspace: Workspace | null;
  starts: StartEntry[];
  finishes: AgentFinish | null;
  atMost: string;
  onFinish: OnFinish | null;
  states: AnswerStates;
}

const NOT_SAID = "none";

function TeamForm({ nextNumber, onAdd, onClose, phone, current, agents: there = [], edit, inBuild = [], onBack, start, canAddAgents = true }: Omit<AddTeamDialogProps, "open" | "onOpenChange"> & { onClose: () => void; phone: boolean }) {
  const uid = useId();
  const first = current?.behaviour ?? null;
  const [name, setName] = useState(current?.name ?? "");
  const [purpose, setPurpose] = useState(current?.purpose ?? "");
  const [instructions, setInstructions] = useState(current?.instructions ?? "");
  const [added, setAdded] = useState<AddAgentInput[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [pattern, setPattern] = useState<AgentPattern | null>(current?.pattern ?? null);
  const [workspace, setWorkspace] = useState<Workspace | null>(current?.workspace ?? null);
  const [starts, setStarts] = useState<StartEntry[]>(first?.starts ?? []);
  const [finishes, setFinishes] = useState<AgentFinish | null>(first?.finishes ?? null);
  const [atMost, setAtMost] = useState(first?.finishes?.at_most !== undefined ? String(first.finishes.at_most) : "");
  const [onFinish, setOnFinish] = useState<OnFinish | null>(current?.onFinish ?? null);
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
  const rows = [
    ...kept.map((row) => ({ key: row.id, label: row.label, remove: () => setRemoved((now) => [...now, row.id]) })),
    ...added.map((agent, at) => ({ key: `new-${at}`, label: `${nextNumber}.${kept.length + at + 1} · ${agent.name ?? `Agent ${kept.length + at + 1}`}`, remove: () => setAdded((now) => now.filter((_, i) => i !== at)) })),
  ];
  const enough = rows.length >= 2;

  const behaviour = (): AgentBehaviour | null => {
    const said = (off("starts") ? [] : starts).map((entry) => ({ on: entry.on, ...(entry.detail?.trim() ? { detail: entry.detail.trim() } : null) }));
    const finish = off("finishes") ? null : finishToSave(finishes, atMost);
    const atOnce = first?.atOnce ?? null;
    if (said.length === 0 && !finish && atOnce === null) return null;
    return { starts: said, finishes: finish, atOnce };
  };
  const finishSaid = (): OnFinish | null => (onFinish ? { how: onFinish.how, ...(onFinish.detail?.trim() ? { detail: onFinish.detail.trim() } : null) } : null);

  /** What the controls hold for each answer, to tell a changed one from one that was there; null for none. */
  const values = (): Record<TeamAnswer, string | null> => ({
    name: name.trim() || null,
    purpose: purpose.trim() || null,
    instructions: instructions.trim() || null,
    pattern,
    workspace: workspace ? JSON.stringify(workspace) : null,
    starts: starts.length > 0 ? JSON.stringify(starts) : null,
    finishes: finishes ? JSON.stringify([finishes, atMost]) : null,
    on_finish: onFinish ? JSON.stringify(onFinish) : null,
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

  const input = (): AddTeamInput => ({
    name: off("name") ? null : name.trim() || null,
    ...(purpose.trim() ? { purpose: purpose.trim() } : null),
    ...(!off("instructions") && instructions.trim() ? { instructions: instructions.trim() } : null),
    agents: added,
    ...(removed.length > 0 ? { removed } : null),
    pattern: off("pattern") ? null : pattern,
    workspace: off("workspace") ? null : workspace,
    behaviour: behaviour(),
    onFinish: off("on_finish") ? null : finishSaid(),
    ...(Object.keys(states).length > 0 ? { states } : null),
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
    const how = foundOption(found, "pattern", AGENT_PATTERNS);
    if (how) {
      setPattern(how);
      ids.push("together");
    }
    const place = foundOption(found, "workspace", WORKSPACE_KINDS);
    if (place) {
      setWorkspace({ kind: place });
      ids.push("where");
    }
    const on = foundOptions(found, "starts", AGENT_STARTS);
    const ends = foundOption(found, "finishes", AGENT_FINISHES);
    if (on.length > 0) setStarts(on.map((entry) => ({ on: entry })));
    if (ends) setFinishes({ how: ends });
    if (on.length > 0 || ends) ids.push("when");
    const then = foundOption(found, "on_finish", ON_FINISHES);
    if (then) {
      setOnFinish({ how: then });
      ids.push("finish");
    }
    return ids;
  };

  const snapshot = (): Held => ({ name, purpose, instructions, added, removed, pattern, workspace, starts, finishes, atMost, onFinish, states });
  const restore = (held: Held) => {
    setName(held.name);
    setPurpose(held.purpose);
    setInstructions(held.instructions);
    setAdded(held.added);
    setRemoved(held.removed);
    setPattern(held.pattern);
    setWorkspace(held.workspace);
    setStarts(held.starts);
    setFinishes(held.finishes);
    setAtMost(held.atMost);
    setOnFinish(held.onFinish);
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
        inherited={{ team: { label: teamLabel, behaviour: said ?? { starts: [], finishes: null, atOnce: null } } }}
        onAdd={(agent) => setAdded((now) => [...now, { ...agent, kind: "agent" }])}
      />
    );
  }

  const whenAnswer = [starts.length > 0 ? starts.map(startLabel).join(", ") : null, said?.finishes ? finishLabel(said.finishes) : null].filter(Boolean).join(" · ");
  const workspaceAnswer = workspace ? [WORKSPACE_SHORT[workspace.kind], takesMerge(workspace.kind) && workspace.merge ? MERGE_LABEL[workspace.merge] : null].filter(Boolean).join(" · ") : null;
  const finishAnswer = finishSaid();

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
      rows: [line("name", "setup", name.trim() || (edit ? defaultName : null), "name"), line("agents", "setup", rows.length > 0 ? TEAM_DIALOG_COPY.agentsAnswer(rows.map((row) => row.label)) : null)],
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
            <Hint>{TEAM_DIALOG_COPY.leadFirst}</Hint>
            {canAddAgents ? (
              <span>
                <TextLink phone={phone} onClick={() => setAdding(true)}>
                  {TEAM_DIALOG_COPY.addAgent}
                </TextLink>
              </span>
            ) : null}
            {!enough && (edit || rows.length > 0) ? <Alert>{TEAM_DIALOG_COPY.twoOrMore}</Alert> : null}
          </Block>
        </>
      ),
    },
    {
      id: "together",
      title: TEAM_DIALOG_COPY.questions.together,
      answer: pattern ? AGENT_PATTERN_LABEL[pattern] : null,
      rows: [line("pattern", "work", pattern ? AGENT_PATTERN_LABEL[pattern] : null, "pattern"), line("instructions", "setup", instructions.trim() ? PASTE_FILE_COPY.words(wordsIn(instructions)) : null, "instructions")],
      render: () => (
        <>
          {withState("pattern", ROWS.pattern, <Block noRule testId="team-pattern">
            <ChoiceRows<AgentPattern>
              label={TEAM_DIALOG_COPY.pattern}
              name={`${uid}-pattern`}
              phone={phone}
              value={pattern ?? ("" as AgentPattern)}
              onChange={setPattern}
              rows={AGENT_PATTERNS.map((value) => ({ value, label: AGENT_PATTERN_LABEL[value], line: TEAM_DIALOG_COPY.patternLine[value] }))}
            />
          </Block>)}
          {withState("instructions", ROWS.instructions, <Block label={TEAM_INSTRUCTIONS_COPY.label} testId="team-instructions">
            <BlockHead label={TEAM_INSTRUCTIONS_COPY.label} htmlFor={`${uid}-instructions`} />
            <FieldArea phone={phone} id={`${uid}-instructions`} rows={4} value={instructions} placeholder={TEAM_INSTRUCTIONS_COPY.placeholder} onChange={(event) => setInstructions(event.target.value)} />
          </Block>)}
        </>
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
          {workspace && takesMerge(workspace.kind) ? (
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
        </Block>,
      ),
    },
    {
      id: "when",
      title: TEAM_DIALOG_COPY.questions.when,
      answer: whenAnswer || null,
      rows: [line("starts", "work", starts.length > 0 ? starts.map(startLabel).join(", ") : null, "starts"), line("finishes", "work", said?.finishes ? finishLabel(said.finishes) : null, "finishes")],
      render: () => (
        <>
          {withState("starts", ROWS.starts, <Block label={TEAM_DIALOG_COPY.starts} noRule testId="team-starts">
            <BlockHead label={TEAM_DIALOG_COPY.starts} />
            <StartsField starts={starts} onChange={setStarts} phone={phone} />
          </Block>)}
          {withState("finishes", ROWS.finishes, <Block label={TEAM_DIALOG_COPY.finishes} testId="team-finishes">
            <BlockHead label={TEAM_DIALOG_COPY.finishes} />
            <FinishesField name={`${uid}-finishes`} finishes={finishes} onChange={setFinishes} atMost={atMost} onAtMost={setAtMost} phone={phone} />
          </Block>)}
        </>
      ),
    },
    {
      id: "finish",
      title: TEAM_DIALOG_COPY.questions.finish,
      answer: finishAnswer ? onFinishLabel(finishAnswer) : null,
      rows: [line("onFinish", "output", finishAnswer ? onFinishLabel(finishAnswer) : null, "on_finish")],
      render: () => withState("on_finish", ROWS.onFinish,
        <Block noRule testId="team-on-finish">
          <ChoiceRows<OnFinishHow>
            label={TEAM_DIALOG_COPY.onFinish}
            name={`${uid}-on-finish`}
            phone={phone}
            value={onFinish?.how ?? ("" as OnFinishHow)}
            onChange={(how) => setOnFinish((now) => ({ how, ...(now?.detail ? { detail: now.detail } : null) }))}
            rows={ON_FINISHES.map((how) => ({ value: how, label: ON_FINISH_LABEL[how] }))}
          />
          {onFinish ? (
            <FieldInput
              phone={phone}
              aria-label={TEAM_DIALOG_COPY.onFinishLine}
              value={onFinish.detail ?? ""}
              maxLength={ANSWER_LINE_MAX}
              placeholder={TEAM_DIALOG_COPY.onFinishPlaceholder}
              onChange={(event) => setOnFinish((now) => (now ? { ...now, detail: event.target.value } : now))}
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
