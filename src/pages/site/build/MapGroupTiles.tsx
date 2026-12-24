/* LP-11: the build's groups as the Map draws them (`mapGroups.ts` says what and where).

   A loop, and sessions that ran beside each other, have a label over their first piece and lines drawn over the Map after layout. What
   a step started stands under its tile: a planner's tasks, each at the end of a line, and the agents as one box that opens by setup or
   by task. Everything here is also in the List. A name opens the group's own window, the one the List opens. */

import { useId, useState, type CSSProperties, type ReactNode } from "react";

import { Glyph } from "@/components/brand/Glyph";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { fade } from "@/lib/theme/motion";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, textStep } from "@/lib/theme/type";
import { stepTitle, type Step } from "@/lib/build/graph";
import { LINK_GROUP_COPY, linkTo, type DelegatedGroup, type LinkGroup, type StartedGroup } from "@/lib/build/linkGroups";
import { MAP_GROUP_COPY, MAP_GROUP_LIST, mapGroupWords, pathOf, type MapGroupLine } from "@/lib/build/mapGroups";
import { refTo } from "@/lib/build/thread";

import { MOMENT_MAP as M } from "./momentMapRecipes";

type Go = ((to: string) => void) | undefined;

const WORDS: CSSProperties = { fontFamily: FIGTREE, fontSize: textStep.meta, fontWeight: 400, lineHeight: "20px", color: t.label, minWidth: 0, overflowWrap: "anywhere" };
const NAME: CSSProperties = { ...WORDS, fontWeight: 600, color: t.text };

/** Words that open something, or the words alone where nothing can be opened. */
function Press({ onClick, label, look = NAME, expanded, pressed, controls, children }: { onClick?: () => void; label?: string; look?: CSSProperties; expanded?: boolean; pressed?: boolean; controls?: string; children: ReactNode }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>({}, { disabled: !onClick });
  if (!onClick) return <span style={look}>{children}</span>;
  return (
    <button
      type="button"
      aria-label={label}
      aria-expanded={expanded}
      aria-pressed={pressed}
      aria-controls={controls}
      {...handlers}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      style={{ ...look, display: "inline", padding: 0, border: 0, background: "transparent", cursor: "pointer", textAlign: "left", borderRadius: r.control, textDecoration: "underline", textDecorationColor: state.hovered ? "currentColor" : t.hairline, textUnderlineOffset: 3, ...ring(state.focusVisible) }}
    >
      {children}
    </button>
  );
}

const Name = ({ group, onGo }: { group: LinkGroup; onGo: Go }) => (
  <Press onClick={onGo && (() => onGo(linkTo(group.id)))} label={`${group.kind === "loop" ? LINK_GROUP_COPY.openLoop : LINK_GROUP_COPY.openGroup}: ${group.name}`}>{group.name}</Press>
);

/** Over a loop's first turn, or over the boxes of sessions beside each other: the group's name and what its line stands for. */
export function MapGroupLabel({ group, joined, onGo, hidden, dim, style }: { group: LinkGroup; joined?: string | null; onGo: Go; hidden: boolean; dim: boolean; style?: CSSProperties }) {
  return (
    <div data-map-group={group.id} data-group-kind={group.kind} inert={hidden || undefined} style={{ ...WORDS, opacity: hidden ? 0 : dim ? M.dim : 1, transition: fade(), ...style }}>
      <Name group={group} onGo={onGo} />
      <span data-map-group-words="">{` · ${mapGroupWords(group)}`}</span>
      {joined ? <span data-map-group-join="">{` · ${LINK_GROUP_COPY.cameTogether} ${joined}`}</span> : null}
    </div>
  );
}

/** The groups' lines, over the Map: solid for what was recorded, dashed for what was set up, as each one's label says. */
export function MapGroupLines({ lines, ink, shown, dim }: { lines: readonly MapGroupLine[]; ink: string; shown: (id: string) => boolean; dim: (id: string) => boolean }) {
  const g = M.group;
  return lines.filter((line) => shown(line.id)).map((line) => {
    const [x, y] = line.points[line.points.length - 1];
    const before = line.points[line.points.length - 2] ?? [x - 1, y];
    const way = Math.sign(x - before[0]) || 1;
    return (
      <g key={line.key} data-map-group-line={line.id} data-line={line.dashed ? "dashed" : "solid"} style={{ opacity: dim(line.id) ? M.sameTime.dim : M.sameTime.on, transition: fade() }}>
        <path d={pathOf(line.points, g.radius)} fill="none" stroke={ink} strokeWidth={g.line} strokeLinecap="round" strokeDasharray={line.dashed ? g.dash : undefined} />
        {line.arrow ? <path d={`M ${x - way * g.arrow} ${y - g.arrow} L ${x} ${y} L ${x - way * g.arrow} ${y + g.arrow}`} fill="none" stroke={ink} strokeWidth={g.line} strokeLinecap="round" strokeLinejoin="round" /> : null}
      </g>
    );
  });
}

/** Rows at the ends of a line down from the tile. */
function Branches({ ink, dashed, id, label, children }: { ink: string; dashed: boolean; id?: string; label: string; children: ReactNode[] }) {
  const line = `${M.group.line}px ${dashed ? "dashed" : "solid"} ${ink}`;
  return (
    <ul id={id} aria-label={label} style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", minWidth: 0 }}>
      {children.map((child, at) => (
        <li key={at} data-map-group-row="" style={{ position: "relative", paddingLeft: M.group.branch + 8, minWidth: 0, ...WORDS, lineHeight: "24px" }}>
          <span aria-hidden="true" style={{ position: "absolute", left: 0, top: 0, height: at === children.length - 1 ? 12 : "100%", borderLeft: line }} />
          <span aria-hidden="true" style={{ position: "absolute", left: 0, top: 12, width: M.group.branch, borderTop: line }} />
          {child}
        </li>
      ))}
    </ul>
  );
}

const pieceTo = (id: string) => refTo({ kind: "node", id });
const pieceRow = (step: Step, onGo: Go) => <Press key={step.id} look={{ ...WORDS, color: t.text }} onClick={onGo && (() => onGo(pieceTo(step.id)))}>{stepTitle(step)}</Press>;

/** A planner's tasks: a line from its step to each. */
function Delegated({ group, ink, onGo }: { group: DelegatedGroup; ink: string; onGo: Go }) {
  const few = group.tasks.length <= MAP_GROUP_LIST;
  return (
    <>
      <span style={{ display: "flex", flexWrap: "wrap", columnGap: 5, minWidth: 0 }}>
        <Name group={group} onGo={onGo} />
        <span data-map-group-words="" style={WORDS}>{`· ${mapGroupWords(group)}`}</span>
      </span>
      {few ? <Branches ink={ink} dashed={group.link.intent === "set_up"} label={group.name}>{group.tasks.map((task) => pieceRow(task, onGo))}</Branches> : null}
    </>
  );
}

/** The agents a step started: one box, which opens into its setups, or into the conversations that were included. */
function Started({ group, ink, onGo }: { group: StartedGroup; ink: string; onGo: Go }) {
  const [open, setOpen] = useState(false);
  const [by, setBy] = useState<"setup" | "task">("setup");
  const id = useId();
  const tasks: ReactNode[] = group.conversations.length > 0 ? group.conversations.slice(0, MAP_GROUP_LIST).map((step) => pieceRow(step, onGo)) : group.tasks.slice(0, MAP_GROUP_LIST).map((task, at) => <span key={at} style={{ color: t.text }}>{task}</span>);
  const rest = (group.conversations.length || group.tasks.length) - tasks.length;
  if (rest > 0) tasks.push(<span key="rest">{MAP_GROUP_COPY.more(rest)}</span>);
  const setups = group.setups.map((setup) => (
    <span key={setup.id}>
      <Press look={{ ...WORDS, color: t.text }} onClick={onGo && !setup.removed ? () => onGo(pieceTo(setup.id)) : undefined}>{setup.name}</Press>
      {setup.count === null ? null : ` · ${LINK_GROUP_COPY.agentsOf(setup.count)}`}
    </span>
  ));
  const rows = by === "setup" ? setups : tasks;
  const both = setups.length > 0 && tasks.length > 0;
  return (
    <>
      <span style={{ display: "flex", flexWrap: "wrap", columnGap: 5, alignItems: "center", minWidth: 0 }}>
        <Name group={group} onGo={onGo} />
        <span data-map-group-words="" style={{ ...WORDS, flex: 1 }}>{`· ${mapGroupWords(group)}`}</span>
        {rows.length > 0 || both ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={open ? id : undefined}
            aria-label={`${open ? MAP_GROUP_COPY.hide : MAP_GROUP_COPY.show}: ${group.name}`}
            onClick={(event) => {
              event.stopPropagation();
              setOpen((was) => !was);
            }}
            style={{ width: M.expand.width, height: M.expand.height, border: 0, borderRadius: M.expand.radius, background: "transparent", color: t.label, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
          >
            <span style={{ display: "inline-flex", transform: open ? "rotate(180deg)" : "none" }}><Glyph name="chevd" size={M.expand.glyph} /></span>
          </button>
        ) : null}
      </span>
      {open ? (
        <>
          {both ? (
            <span role="group" aria-label={group.name} style={{ display: "flex", gap: 12 }}>
              {(["setup", "task"] as const).map((one) => (
                <Press key={one} pressed={by === one} look={by === one ? NAME : WORDS} onClick={() => setBy(one)}>{one === "setup" ? MAP_GROUP_COPY.bySetup : MAP_GROUP_COPY.byTask}</Press>
              ))}
            </span>
          ) : null}
          <Branches id={id} ink={ink} dashed={group.link.intent === "set_up"} label={by === "setup" ? MAP_GROUP_COPY.bySetup : MAP_GROUP_COPY.byTask}>{rows}</Branches>
        </>
      ) : null}
    </>
  );
}

/** What a step started, under its tile, at the end of a line down from it. */
export function MapStepGroup({ group, ink, onGo }: { group: StartedGroup | DelegatedGroup; ink: string; onGo: Go }) {
  const g = M.group;
  const line = `${g.line}px ${group.link.intent === "set_up" ? "dashed" : "solid"} ${ink}`;
  return (
    <div style={{ position: "relative", marginLeft: g.stem, paddingTop: g.drop, minWidth: 0 }}>
      <span aria-hidden="true" data-map-group-line={group.id} data-line={group.link.intent === "set_up" ? "dashed" : "solid"} style={{ position: "absolute", left: g.pad + 2, top: 0, height: g.drop, borderLeft: line }} />
      <div data-map-group={group.id} data-group-kind={group.kind} style={{ display: "flex", flexDirection: "column", gap: 4, padding: `6px ${g.pad}px`, borderRadius: M.expand.radius, boxShadow: `inset 0 0 0 1px ${t.hairline}`, minWidth: 0 }}>
        {group.kind === "delegated" ? <Delegated group={group} ink={ink} onGo={onGo} /> : <Started group={group} ink={ink} onGo={onGo} />}
      </div>
    </div>
  );
}
