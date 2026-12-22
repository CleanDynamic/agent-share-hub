/* RT-08: how a step's route is drawn on tiles: the line under a step's title, the tools in a session's head, and a subagent's card.

   The words come from `routeView.ts`. The build they are read against comes from the List (`RouteBuildContext`), so nothing is drawn
   where a tile stands on its own, and nothing on the map, whose tiles hold counts only. */

import { createContext, useContext, useId, useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { ModelMark } from "@/components/brand/ModelMark";
import { groupKey, stepTitle, type Step } from "@/lib/build/graph";
import { connectionMarkOf, routeLabel, type RouteBuild, type RouteStop } from "@/lib/build/route";
import { teamLineOf } from "@/lib/build/tileLines";
import { TOOLS_USED_COPY, toolsUsedLine, type ToolsUsedFacts } from "@/lib/build/toolsUsed";
import { INTERNALS_COPY } from "@/lib/build/stepModels";
import { ROUTE_VIEW_COPY, moreModelsOf, routeLineOf } from "@/lib/build/routeView";
import { markFor } from "@/lib/models/marks";
import { modelLabel } from "@/lib/models/registry";
import { r } from "@/lib/theme/radius";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { PREVIEW, TITLE_LINE } from "@/lib/theme/truncate";
import { DM_MONO, textStep } from "@/lib/theme/type";

import { TextButton } from "./composeControls";
import { text } from "./refinedStyles";
import { ConnectionMark, ROUTE, textLinkBox } from "./tileRecipes";

export const RouteBuildContext = createContext<RouteBuild | null>(null);

export const SUBAGENT_CARD_COPY = {
  eyebrow: "Subagent",
  /** AG-01: a nested step whose work another session of the build is: "Teammate · Session 9". */
  teammate: (session: number | null) => (session ? `Teammate · Session ${session}` : "Teammate"),
  /** AG-01, on that session's head. */
  teammateOf: (step: string) => `Teammate of Step ${step}`,
  asked: (line: string) => `Asked ${/[.!?…]$/.test(line) ? line : `${line}.`}`,
} as const;

const LINE_TEXT: CSSProperties = { ...text(textStep.meta, 400, t.text2), lineHeight: `${ROUTE.line.height}px` };

/** One link with the "›" before it: they never break apart, so the line wraps between links. */
function Link({ first, children }: { first: boolean; children: ReactNode }) {
  return (
    <span data-testid="route-stop" style={{ display: "inline-flex", alignItems: "center", gap: ROUTE.line.gap, minWidth: 0, maxWidth: "100%", whiteSpace: "nowrap" }}>
      {first ? null : <span style={{ color: t.label, flexShrink: 0 }}>›</span>}
      {children}
    </span>
  );
}

/** AG-06: the calls an import kept: each tool by its own name and what it acted on, then where they came from. */
function CallsBox({ id, used }: { id: string; used: ToolsUsedFacts }) {
  const row: CSSProperties = { display: "flex", gap: space[3], padding: `${ROUTE.line.gap}px 0`, borderBottom: `1px solid ${t.controlBorder}`, minWidth: 0 };
  return (
    <div id={id} data-testid="calls" style={{ ...LINE_TEXT, marginTop: space[2], padding: `${space[1]}px ${space[3]}px`, border: `1px solid ${t.controlBorder}`, borderRadius: r.control, minWidth: 0 }}>
      <div role="list" aria-label={TOOLS_USED_COPY.label}>
        {used.calls.map((call, at) => (
          <div key={at} role="listitem" data-testid="call-row" style={row}>
            <span style={{ fontFamily: DM_MONO, color: t.text, flex: "0 1 auto", minWidth: ROUTE.call, overflowWrap: "anywhere" }}>{call.name}</span>
            <span style={{ ...TITLE_LINE, flex: "1 1 0" }} title={call.target}>{call.target}</span>
          </div>
        ))}
      </div>
      <div style={{ padding: `${ROUTE.line.gap}px 0`, color: t.label }}>{TOOLS_USED_COPY.fromImport(TOOLS_USED_COPY.calls(used.total))}</div>
    </div>
  );
}

/** The route under a step's title; nothing when its session's head already says it. AG-06: then the harness's own tools it used. */
export function RouteLine({ step }: { step: Step }) {
  const build = useContext(RouteBuildContext);
  const facts = useMemo(() => (build ? routeLineOf(step, build) : null), [build, step]);
  const [open, setOpen] = useState(false);
  const id = useId();
  const phone = useIsPhone();
  const team = build ? teamLineOf(step) : null;
  if (team) return <span data-testid="team-line" style={{ ...LINE_TEXT, marginTop: ROUTE.line.above, minWidth: 0, overflowWrap: "anywhere" }}>{team}</span>;
  if (!facts) return null;
  const used = facts.used;
  const usedWords = used && used.categories.length + used.delegated > 0 ? toolsUsedLine(used) : null;
  const more = moreModelsOf(facts);
  const said = [routeLabel(facts.stops, facts.model), ...more, usedWords].filter(Boolean).join(" ");
  const routed = facts.stops.length > 0 || Boolean(facts.model) || more.length > 0;
  return (
    <>
    <span data-testid="route-line" role="group" aria-label={routed ? `${ROUTE_VIEW_COPY.label}: ${said}` : said} style={{ ...LINE_TEXT, display: "flex", flexWrap: "wrap", alignItems: "center", gap: ROUTE.line.gap, marginTop: ROUTE.line.above, minWidth: 0 }}>
      {facts.stops.map((stop, at) => (
        <Link key={`${at}:${stop.name}`} first={at === 0}>
          {stop.toolId ? <ModelMark tool={stop.name} size={ROUTE.line.logo} /> : null}
          <span style={TITLE_LINE}>{stop.name}</span>
          <ConnectionMark connection={stop.connection} />
        </Link>
      ))}
      {facts.model ? (
        <Link first={facts.stops.length === 0}>
          <ModelMark model={facts.model} size={ROUTE.line.logo} />
          <span style={TITLE_LINE}>{facts.model}</span>
        </Link>
      ) : null}
      {more.map((words, at) => (
        <Link key={words} first={at === 0 && facts.stops.length === 0 && !facts.model}>
          <span style={TITLE_LINE}>{words}</span>
        </Link>
      ))}
      {usedWords ? (
        <span data-testid="tools-used" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
          {routed ? "· " : ""}
          {usedWords}
        </span>
      ) : null}
      {used && used.calls.length > 0 ? (
        <TextButton
          target={phone}
          underline
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          style={{ ...textLinkBox(phone), ...text(textStep.meta, 500, t.text) }}
          onClick={(event) => {
            event.stopPropagation();
            setOpen((now) => !now);
          }}
        >
          {open ? TOOLS_USED_COPY.hide : TOOLS_USED_COPY.show}
        </TextButton>
      ) : null}
    </span>
    {used && open && used.calls.length > 0 ? <CallsBox id={id} used={used} /> : null}
    </>
  );
}

/** The tools a session's steps used, as small logos with how each was connected. A tool with no logo is its name. */
export function SessionTools({ tools }: { tools?: readonly RouteStop[] }) {
  if (!tools?.length) return null;
  return (
    <span data-testid="session-tools" role="list" style={{ ...LINE_TEXT, display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: ROUTE.line.gap, minWidth: 0 }}>
      {tools.map((stop) => {
        const mark = connectionMarkOf(stop.connection);
        const said = mark ? `${stop.name} (${mark})` : stop.name;
        return (
          <span key={said} role="listitem" aria-label={said} title={stop.name} style={{ display: "inline-flex", alignItems: "center", gap: ROUTE.line.gap, whiteSpace: "nowrap" }}>
            {markFor({ tool: stop.name }) ? <ModelMark tool={stop.name} size={ROUTE.line.small} /> : <span>{stop.name}</span>}
            <ConnectionMark connection={stop.connection} />
          </span>
        );
      })}
    </span>
  );
}

/** A subagent's kind line: its model's logo, then "Subagent · Haiku 5.5". */
export function SubagentEyebrow({ step }: { step: Step }) {
  const build = useContext(RouteBuildContext);
  const model = step.model ? modelLabel(step.model) || step.model : null;
  const teammate = step.subagent?.teammate;
  const kind = teammate ? SUBAGENT_CARD_COPY.teammate(build?.groups.find((group) => groupKey(group) === teammate)?.number ?? null) : SUBAGENT_CARD_COPY.eyebrow;
  return (
    <span data-testid="subagent-eyebrow" style={{ ...text(textStep.meta, 400, t.text2), display: "inline-flex", alignItems: "center", gap: ROUTE.line.gap, flexGrow: 1, minWidth: 0 }}>
      {model ? <ModelMark model={model} size={ROUTE.line.small} /> : null}
      <span style={TITLE_LINE}>{[kind, model].filter(Boolean).join(" · ")}</span>
    </span>
  );
}

/** AG-01: on a session's head, the nested steps that name the session as their teammate. Worked out from the steps; nothing when none does. */
export function TeammateOf({ session }: { session: string }) {
  const build = useContext(RouteBuildContext);
  const numbers = useMemo(() => {
    const visit = (list: readonly Step[]): string[] => list.flatMap((step) => [...(step.subagent?.teammate === session && step.number ? [step.number] : []), ...visit(step.children), ...visit(step.sentWith ?? []), ...visit(step.made ?? [])]);
    return visit(build?.steps ?? []);
  }, [build, session]);
  if (numbers.length === 0) return null;
  return (
    <span data-testid="teammate-of" style={{ ...text(textStep.meta, 400, t.text2), whiteSpace: "nowrap", flexShrink: 0 }}>
      {numbers.map(SUBAGENT_CARD_COPY.teammateOf).join(" · ")}
    </span>
  );
}

/** A subagent's title (when it has one: its kind line already says "Subagent"), then its own conversation and what it returned. */
export function SubagentBody({ step, style, full }: { step: Step; style: CSSProperties; full: boolean }) {
  const { messages, returned, sent, notShared } = step.subagent ?? {};
  const line = [sent ? SUBAGENT_CARD_COPY.asked(sent) : null, messages ? ROUTE_VIEW_COPY.conversation(messages) : null, returned ? ROUTE_VIEW_COPY.returned(returned) : null].filter(Boolean).join(" ");
  if (!step.title && !line && !notShared) return null;
  return (
    <div data-testid="subagent-body" style={{ ...style, display: "flex", flexDirection: "column", gap: ROUTE.line.gap }}>
      {step.title ? <span style={{ ...text(textStep.body, 500, t.text), overflowWrap: "anywhere" }}>{stepTitle(step)}</span> : null}
      {line ? <p style={{ ...text(textStep.body, 400, t.text), lineHeight: "23px", margin: 0, overflowWrap: "anywhere", ...(full ? null : PREVIEW) }}>{line}</p> : null}
      {notShared ? <span data-testid="internals-not-shared" style={text(textStep.meta, 400, t.label)}>{INTERNALS_COPY.notShared}</span> : null}
    </div>
  );
}
