/* MC-07: the hub's sections on Drafts. PURE: props in, markup out; `DraftsPage` reads the hub (`readHub`) and runs its
   writes, `DraftsView` places these in the two columns.

   Main column, under the drafts: "3 builds found in your sources" (each group with its reasons, its tools as chips,
   Compose here and Ask your AI) and "14 sources" (tool, title, project or group, how it arrived, when; All tools and Not
   in a build). Side column: "4 connected tools" (Manage, Connect a tool), "2 reads today" (once MC-08's read log is
   there) and "Kept until you delete". Headings are facts. A group opens in `GroupPanel`, a tool in `ManagePanel`.

   Everything shown is metadata and the builder's own titles, rendered as text. */

import { useState, type CSSProperties, type DragEvent, type ReactNode } from "react";

import { Button } from "@/components/brand/Button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { PANEL_PAD } from "@/components/shell/chromeSize";
import type { HubData, HubGroup, HubSource, HubTool } from "@/lib/build/hub";
import { MENU_ITEM_CLASS, ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { SideHead, SideSection, TextButton } from "./DraftsFrame";
import {
  HUB_COPY,
  agoWords,
  groupLine,
  groupOfSource,
  groupsHead,
  notInBuild,
  readLines,
  readsHead,
  readsToday,
  sourceHow,
  sourceTitle,
  sourceTools,
  sourceWhere,
  toolChips,
  toolLine,
  toolsHead,
} from "./hubModel";
import { sourcesMeta } from "./draftsModel";

/** The sources shown before "Show n more". */
export const HUB_SOURCES_SHOWN = 7;

const sub: CSSProperties = { fontSize: 13, lineHeight: "16px", color: t.label };
const titleText: CSSProperties = { fontSize: 15, fontWeight: 600, lineHeight: "20px", color: t.text };
const ellipsis: CSSProperties = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };

/** A tool chip: "Claude Code · 3". */
export function Chip({ children }: { children: ReactNode }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", height: 24, padding: "0 8px", borderRadius: r.chip, background: t.control, color: t.text2, fontSize: 13, lineHeight: "16px", whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

/** A chip that is a control: the sources' filters. */
function ChipButton({ pressed, onClick, children, ...rest }: { pressed?: boolean; onClick?: () => void; children: ReactNode; "aria-haspopup"?: "menu" }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      {...rest}
      {...handlers}
      style={{
        display: "inline-flex",
        alignItems: "center",
        height: 24,
        padding: "0 8px",
        border: 0,
        borderRadius: r.chip,
        background: pressed ? t.text : t.control,
        color: pressed ? t.bg : state.hovered ? t.text : t.text2,
        fontFamily: FIGTREE,
        fontSize: 13,
        lineHeight: "16px",
        whiteSpace: "nowrap",
        cursor: "pointer",
        ...ring(state.focusVisible),
      }}
    >
      {children}
    </button>
  );
}

/* ── Builds found in your sources ── */

function GroupCard({ group, sources, now, first, onCompose, onOpen }: { group: HubGroup; sources: readonly HubSource[]; now: number; first: boolean; onCompose: () => void; onOpen: () => void }) {
  const phone = useIsPhone();
  return (
    <li data-testid="hub-group" style={{ listStyle: "none", margin: `0 ${PANEL_PAD}px 8px`, padding: "14px 16px", borderRadius: r.card, border: `1px solid ${t.control}` }}>
      <div style={{ display: "flex", flexWrap: phone ? "wrap" : "nowrap", justifyContent: "space-between", gap: 16, alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ ...titleText, ...ellipsis }}>{group.name}</div>
          <div style={{ ...sub, marginTop: 2 }}>{groupLine(group, sources, now)}</div>
        </div>
        <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
          <Button variant={first ? "primary" : "secondary"} size={phone ? 44 : 32} onClick={onCompose}>
            {HUB_COPY.compose}
          </Button>
          <Button variant="secondary" size={phone ? 44 : 32} onClick={onOpen} aria-label={`${HUB_COPY.ask}: ${group.name}`}>
            {HUB_COPY.ask}
          </Button>
        </div>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
        {toolChips(group, sources).map((chip) => (
          <Chip key={chip}>{chip}</Chip>
        ))}
      </div>
    </li>
  );
}

export function GroupsSection({ hub, now, onCompose, onOpen }: { hub: HubData; now: number; onCompose: (group: HubGroup) => void; onOpen: (group: HubGroup) => void }) {
  return (
    <section aria-label="Builds found in your sources" data-testid="hub-groups">
      <SideHead title={groupsHead(hub.groups.length)} />
      <p style={{ ...sub, margin: `0 ${PANEL_PAD}px 12px` }}>{hub.groups.length > 0 ? HUB_COPY.groupsLine : HUB_COPY.groupsEmpty}</p>
      {hub.groups.length > 0 ? (
        <ul style={{ margin: 0, padding: 0 }}>
          {hub.groups.map((group, index) => (
            <GroupCard key={group.id} group={group} sources={hub.sources} now={now} first={index === 0} onCompose={() => onCompose(group)} onOpen={() => onOpen(group)} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/* ── Sources ── */

function SourceRow({ source, group, now, add, drag }: { source: HubSource; group: HubGroup | undefined; now: number; add?: ReactNode; drag?: { onStart: (event: DragEvent) => void; onEnd: () => void } }) {
  const phone = useIsPhone();
  const columns = phone ? "minmax(0, 1fr) auto" : "120px minmax(0, 1fr) 120px 96px 28px";
  return (
    <li
      data-testid="hub-source"
      draggable={drag ? true : undefined}
      onDragStart={drag?.onStart}
      onDragEnd={drag?.onEnd}
      style={{ listStyle: "none", padding: "0 8px", cursor: drag ? "grab" : undefined }}
    >
      <div style={{ display: "grid", gridTemplateColumns: columns, columnGap: 16, alignItems: "center", minHeight: 56, padding: "6px 8px", borderRadius: r.card, boxSizing: "border-box" }}>
        {phone ? null : <span style={{ fontSize: 13, fontWeight: 600, lineHeight: "16px", color: t.text, ...ellipsis }}>{source.tool ?? "Another tool"}</span>}
        <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ ...titleText, ...ellipsis }}>{sourceTitle(source)}</span>
          <span style={{ ...sub, ...ellipsis }}>{phone ? [source.tool, sourceWhere(source, group), agoWords(source.updatedAt, now)].filter(Boolean).join(" · ") : sourceWhere(source, group)}</span>
        </span>
        {phone ? null : <span style={{ ...sub, ...ellipsis }}>{sourceHow(source)}</span>}
        {phone ? null : <span style={{ ...sub, textAlign: "right", whiteSpace: "nowrap" }}>{agoWords(source.updatedAt, now)}</span>}
        {add ?? (phone ? null : <span />)}
      </div>
    </li>
  );
}

export function SourcesSection({
  hub,
  now,
  renderAdd,
  dragFor,
}: {
  hub: HubData;
  now: number;
  /** The + menu of a source that can join a draft (it has an import with a proposal). */
  renderAdd?: (source: HubSource) => ReactNode;
  /** On a fine pointer: a source row carries its import as a session does, to be dropped on a draft. */
  dragFor?: (source: HubSource) => { onStart: (event: DragEvent) => void; onEnd: () => void } | undefined;
}) {
  const [tool, setTool] = useState<string | null>(null);
  const [loose, setLoose] = useState(false);
  const [all, setAll] = useState(false);
  const grouped = groupOfSource(hub.groups);
  const looseOnes = new Set(notInBuild(hub.sources, hub.groups).map((s) => s.id));
  const tools = sourceTools(hub.sources);
  const visible = hub.sources.filter((s) => (tool === null || (s.tool ?? "Another tool") === tool) && (!loose || looseOnes.has(s.id)));
  const shown = all ? visible : visible.slice(0, HUB_SOURCES_SHOWN);
  const hidden = visible.length - shown.length;

  const filters = (
    <span style={{ display: "flex", gap: 6 }}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <ChipButton aria-haspopup="menu">{tool ?? HUB_COPY.allTools}</ChipButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} style={{ minWidth: 180, padding: 4, borderRadius: r.panel, background: t.window, border: `1px solid ${t.windowBorder}`, boxShadow: t.shadowFloat, color: t.text, zIndex: 50 }}>
          {[null, ...tools].map((name) => (
            <DropdownMenuItem key={name ?? "all"} className={MENU_ITEM_CLASS} style={{ minHeight: 32, padding: "0 12px", borderRadius: 10, fontSize: 13, cursor: "pointer" }} onSelect={() => setTool(name)}>
              {name ?? HUB_COPY.allTools}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <ChipButton pressed={loose} onClick={() => setLoose((on) => !on)}>{`${HUB_COPY.notInBuild} · ${looseOnes.size}`}</ChipButton>
    </span>
  );

  return (
    <section aria-label="Sources" data-testid="hub-sources">
      <SideHead title={sourcesMeta(hub.sourceCount)} action={hub.sources.length > 0 ? filters : undefined} />
      {hub.sources.length === 0 ? (
        <p style={{ ...sub, margin: `0 ${PANEL_PAD}px` }}>{HUB_COPY.sourcesEmpty}</p>
      ) : (
        <>
          <ul style={{ margin: 0, padding: 0 }}>
            {shown.map((source) => (
              <SourceRow key={source.id} source={source} group={grouped.get(source.id)} now={now} add={source.importId && renderAdd ? renderAdd(source) : undefined} drag={source.importId ? dragFor?.(source) : undefined} />
            ))}
          </ul>
          {hidden > 0 ? (
            <div style={{ margin: `8px ${PANEL_PAD - 4}px 0` }}>
              <TextButton onClick={() => setAll(true)}>{`Show ${hidden} more`}</TextButton>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

/* ── Connected tools, reads, kept ── */

function ToolRow({ tool, now, onManage }: { tool: HubTool; now: number; onManage: () => void }) {
  return (
    <li data-testid="hub-tool" data-blocked={tool.blocked ? "true" : undefined} style={{ listStyle: "none", display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", minHeight: 52, padding: "0 8px" }}>
      <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ ...titleText, ...ellipsis }}>{tool.name}</span>
        <span style={{ ...sub, ...ellipsis }}>{toolLine(tool, now)}</span>
      </span>
      {tool.blocked ? null : (
        <TextButton onClick={onManage} aria-label={`${HUB_COPY.manage} ${tool.name}`} style={{ textDecoration: "none" }}>
          {HUB_COPY.manage}
        </TextButton>
      )}
    </li>
  );
}

export function ToolsSection({ hub, now, onManage, onConnect }: { hub: HubData; now: number; onManage: (tool: HubTool) => void; onConnect: () => void }) {
  const phone = useIsPhone();
  return (
    <SideSection label="Connected tools" head={<SideHead title={toolsHead(hub.tools.length)} />}>
      {hub.tools.length > 0 ? (
        <ul style={{ margin: 0, padding: `0 ${PANEL_PAD - 8}px` }}>
          {hub.tools.map((tool) => (
            <ToolRow key={tool.clientId} tool={tool} now={now} onManage={() => onManage(tool)} />
          ))}
        </ul>
      ) : (
        <p style={{ ...sub, margin: `0 ${PANEL_PAD}px 8px` }}>{HUB_COPY.toolsEmpty}</p>
      )}
      <div style={{ padding: `4px ${PANEL_PAD}px 0` }}>
        <Button variant="secondary" size={phone ? 44 : 32} onClick={onConnect}>
          {HUB_COPY.connect}
        </Button>
      </div>
    </SideSection>
  );
}

export function ReadsSection({ hub, now }: { hub: HubData; now: number }) {
  const today = readsToday(hub.reads, now);
  return (
    <SideSection label="Reads today" head={<SideHead title={readsHead(today.length)} />}>
      {today.length > 0 ? (
        <ul style={{ margin: 0, padding: `0 ${PANEL_PAD}px`, display: "flex", flexDirection: "column", gap: 10 }}>
          {today.map((read, index) => {
            const lines = readLines(read, hub.tools, hub.sources, hub.groups);
            return (
              <li key={`${read.at}-${index}`} data-testid="hub-read" style={{ listStyle: "none" }}>
                <div style={{ fontSize: 13, fontWeight: 600, lineHeight: "16px", color: t.text }}>{lines.title}</div>
                <div style={sub}>{lines.line}</div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </SideSection>
  );
}

export function KeptSection() {
  return (
    <SideSection label="How long sources are kept" head={<SideHead title={HUB_COPY.keptHead} />}>
      <p style={{ ...sub, margin: `0 ${PANEL_PAD}px` }}>{HUB_COPY.keptLine}</p>
    </SideSection>
  );
}
