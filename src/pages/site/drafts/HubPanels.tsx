/* MC-07: the hub's two panels, each a sheet at the right of Drafts.

   GroupPanel: one group. Its sources in time order, why they belong together (the reasons the database stored, in
   words), what's missing (the sources' known losses), Ask your AI (the request, Open in Claude, Open in ChatGPT, Copy),
   then Compose here and Send raw to a draft. The request names the group, never its contents. "Not one build" dismisses
   a suggestion.

   ManagePanel: one connected tool. Its four switches (MC-09 stores them: until then they show the defaults and cannot
   be changed), its reads this week (once MC-08's log is there), what it sent, and Disconnect, which blocks the tool and
   revokes its grant and leaves what it sent in the builder's Sources. */

import { useState, type CSSProperties, type ReactNode } from "react";

import { Button } from "@/components/brand/Button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useIsPhone } from "@/components/shell/useMinWidth";
import type { DraftListItem } from "@/lib/build/drafts";
import { SWITCHES, type HubData, type HubGroup, type HubTool, type Scope } from "@/lib/build/hub";
import { MENU_ITEM_CLASS, ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";

import { TextButton } from "./DraftsFrame";
import type { ConfirmDialogComponent } from "./DraftsPhone";
import { draftTitle } from "./draftsModel";
import {
  HUB_COPY,
  agoWords,
  askLinks,
  askRequest,
  dayAndClock,
  groupSources,
  groupSubhead,
  manageReadLines,
  manageSubhead,
  missingLines,
  readsWeekHead,
  reasonsLine,
  sentHead,
  sourceHow,
  sourceTitle,
} from "./hubModel";

const sub: CSSProperties = { fontSize: 13, lineHeight: "18px", color: t.label };
/** A connected tool opens in its own tab: the anchor `Button` draws carries these through. */
const NEW_TAB = { target: "_blank", rel: "noopener noreferrer" } as object;
const label: CSSProperties = { margin: 0, fontSize: 13, fontWeight: 600, lineHeight: "18px", color: t.text };
const rule: CSSProperties = { borderTop: `1px solid ${t.control}`, paddingTop: 12 };

/** The sheet both panels sit in: 560 wide on a desktop (as the picture), the whole width on a phone. */
function HubSheet({ open, onClose, title, description, testId, children }: { open: boolean; onClose: () => void; title: string; description: string; testId: string; children: ReactNode }) {
  const phone = useIsPhone();
  return (
    <Sheet open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <SheetContent
        side="right"
        data-testid={testId}
        style={{ width: phone ? "100%" : 560, maxWidth: "100%", padding: "20px 24px", overflowY: "auto", fontFamily: FIGTREE, color: t.text, display: "flex", flexDirection: "column", gap: 16 }}
      >
        <div style={{ paddingRight: 24 }}>
          <SheetTitle style={{ margin: 0, fontFamily: FIGTREE, fontSize: 20, fontWeight: 600, lineHeight: "24px", color: t.text }}>{title}</SheetTitle>
          <SheetDescription style={{ ...sub, marginTop: 4 }}>{description}</SheetDescription>
        </div>
        {children}
      </SheetContent>
    </Sheet>
  );
}

/* ── a group ── */

export function GroupPanel({
  hub,
  group,
  drafts,
  now,
  onClose,
  onCompose,
  onSendRaw,
  onDismiss,
}: {
  hub: HubData;
  group: HubGroup | null;
  drafts: readonly DraftListItem[];
  now: number;
  onClose: () => void;
  onCompose: (group: HubGroup) => void;
  onSendRaw: (group: HubGroup, draft: DraftListItem) => void;
  onDismiss: (group: HubGroup) => void;
}) {
  const [copied, setCopied] = useState(false);
  const phone = useIsPhone();
  if (!group) return null;
  const members = groupSources(group, hub.sources);
  const why = reasonsLine(group.reasons);
  const missing = missingLines(members);
  const request = askRequest(group.name);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(request);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  const size = phone ? 44 : 32;

  return (
    <HubSheet open onClose={onClose} title={group.name} description={groupSubhead(group, hub.sources, now)} testId="hub-group-panel">
      {why ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <h3 style={label}>{HUB_COPY.why}</h3>
          <p style={{ ...sub, margin: 0 }}>{why}</p>
        </div>
      ) : null}

      <ol style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        {members.map((source, index) => (
          <li key={source.id} data-testid="hub-group-source" style={{ listStyle: "none", display: "grid", gridTemplateColumns: "24px minmax(0, 1fr) auto", gap: 12, padding: "10px 12px", borderRadius: r.card, background: t.control }}>
            <span style={sub}>{index + 1}</span>
            <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
              <span style={{ fontSize: 13, lineHeight: "18px", color: t.text2 }}>{source.tool ?? "Another tool"}</span>
              <span style={{ fontSize: 15, fontWeight: 600, lineHeight: "20px", color: t.text, overflowWrap: "anywhere" }}>{sourceTitle(source)}</span>
              <span style={sub}>{sourceHow(source)}</span>
            </span>
            <span style={{ ...sub, whiteSpace: "nowrap" }}>{agoWords(source.createdAt, now)}</span>
          </li>
        ))}
      </ol>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <h3 style={label}>{HUB_COPY.missing}</h3>
        <p style={{ ...sub, margin: 0 }}>{missing.length > 0 ? missing.join(" · ") : HUB_COPY.nothingMissing}</p>
      </div>

      <div style={{ ...rule, display: "flex", flexDirection: "column", gap: 10 }}>
        <h3 style={label}>{HUB_COPY.ask}</h3>
        <p data-testid="hub-ask-request" style={{ margin: 0, padding: "10px 12px", borderRadius: r.control, background: t.control, fontFamily: DM_MONO, fontSize: 13, lineHeight: "18px", color: t.text2, overflowWrap: "anywhere" }}>
          {request}
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {askLinks(request).map((link, index) => (
            <Button key={link.href} variant={index === 0 ? "primary" : "secondary"} size={size} href={link.href} {...NEW_TAB}>
              {link.label}
            </Button>
          ))}
          <Button variant="secondary" size={size} onClick={() => void copy()}>
            {copied ? HUB_COPY.copied : HUB_COPY.copy}
          </Button>
        </div>
      </div>

      <div style={{ ...rule, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <Button variant="secondary" size={size} onClick={() => onCompose(group)}>
          {HUB_COPY.compose}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" size={size} disabled={drafts.length === 0}>
              {HUB_COPY.sendRaw}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" sideOffset={6} style={{ minWidth: 220, maxWidth: 340, padding: 4, borderRadius: r.panel, background: t.window, border: `1px solid ${t.windowBorder}`, boxShadow: t.shadowFloat, color: t.text, zIndex: 60 }}>
            {drafts.slice(0, 12).map((draft) => (
              <DropdownMenuItem key={draft.id} className={MENU_ITEM_CLASS} style={{ minHeight: 32, padding: "0 12px", borderRadius: 10, fontSize: 13, cursor: "pointer" }} onSelect={() => onSendRaw(group, draft)}>
                {`Add to ${draftTitle(draft.title)}`}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {group.origin === "suggested" ? <TextButton onClick={() => onDismiss(group)}>{HUB_COPY.notOneBuild}</TextButton> : null}
      </div>
    </HubSheet>
  );
}

/* ── a connected tool ── */

function SwitchRow({ label: text, on, disabled, onChange }: { label: string; on: boolean; disabled: boolean; onChange: (on: boolean) => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <li style={{ listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 52, padding: "0 16px", borderRadius: r.card, background: t.control }}>
      <span style={{ fontSize: 15, fontWeight: 600, lineHeight: "20px", color: t.text }}>{text}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={text}
        disabled={disabled}
        onClick={() => onChange(!on)}
        {...handlers}
        style={{ position: "relative", flexShrink: 0, width: 44, height: 24, padding: 0, borderRadius: r.full, border: `1px solid ${on ? t.action : t.line}`, background: on ? t.action : t.recess, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.7 : 1, ...ring(state.focusVisible) }}
      >
        <span aria-hidden="true" style={{ position: "absolute", top: 3, left: on ? 23 : 3, width: 16, height: 16, borderRadius: r.full, background: on ? t.onAction : t.text2 }} />
      </button>
    </li>
  );
}

export function ManagePanel({
  hub,
  tool,
  now,
  draftTitles,
  onClose,
  onSwitch,
  onDisconnect,
  ConfirmDialog,
}: {
  /** The confirm window is DraftsView's (the one composer piece Drafts imports), handed in as DraftsPhone is. */
  ConfirmDialog: ConfirmDialogComponent;
  hub: HubData;
  tool: HubTool | null;
  now: number;
  /** Titles of the builder's drafts by id, for what a tool composed. */
  draftTitles: ReadonlyMap<string, string>;
  onClose: () => void;
  onSwitch: (tool: HubTool, key: Scope, on: boolean) => void;
  onDisconnect: (tool: HubTool) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [moreReads, setMoreReads] = useState(false);
  const phone = useIsPhone();
  if (!tool) return null;

  const reads = hub.reads.filter((read) => read.clientId === tool.clientId);
  const readsShown = moreReads ? reads : reads.slice(0, 3);
  const sent = [
    ...hub.sources.filter((s) => s.clientId === tool.clientId).map((s) => ({ key: s.id, title: sourceTitle(s), what: "Raw", at: s.createdAt })),
    ...hub.composed.filter((c) => c.clientId === tool.clientId).map((c) => ({ key: c.buildId, title: draftTitle(draftTitles.get(c.buildId) ?? null), what: "Composed draft", at: c.composedAt })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1));
  const sentWhen = (iso: string) => {
    const day = dayAndClock(iso, now);
    return day.startsWith("Today") ? `today ${day.slice(6)}` : agoWords(iso, now);
  };

  return (
    <HubSheet open onClose={onClose} title={tool.name} description={manageSubhead(tool, now)} testId="hub-manage-panel">
      <ul style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        {SWITCHES.map((s) => (
          <SwitchRow key={s.key} label={s.label} on={tool.permissions[s.key]} disabled={!hub.permissionsLive} onChange={(on) => onSwitch(tool, s.key, on)} />
        ))}
      </ul>
      <p style={{ ...sub, margin: 0 }}>{hub.permissionsLive ? HUB_COPY.neverLine : `${HUB_COPY.switchesLater} ${HUB_COPY.neverLine}`}</p>

      {hub.readsLive ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h3 style={label}>{readsWeekHead(reads.length)}</h3>
          {readsShown.map((read, index) => {
            const lines = manageReadLines(read, hub.sources, hub.groups, now);
            return (
              <div key={`${read.at}-${index}`} data-testid="hub-manage-read">
                <div style={{ fontSize: 15, lineHeight: "20px", color: t.text }}>{lines.title}</div>
                <div style={sub}>{lines.line}</div>
              </div>
            );
          })}
          {reads.length > readsShown.length ? (
            <div>
              <TextButton onClick={() => setMoreReads(true)}>{`Show ${reads.length - readsShown.length} more`}</TextButton>
            </div>
          ) : null}
        </div>
      ) : null}

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h3 style={label}>{sentHead(sent.length)}</h3>
        {sent.length === 0 ? <p style={{ ...sub, margin: 0 }}>{HUB_COPY.nothingSent}</p> : null}
        {sent.slice(0, 20).map((item) => (
          <div key={item.key} data-testid="hub-manage-sent">
            <div style={{ fontSize: 15, lineHeight: "20px", color: t.text }}>{item.title}</div>
            <div style={sub}>{`${item.what} · ${sentWhen(item.at)}`}</div>
          </div>
        ))}
      </div>

      <div style={{ ...rule, display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
        <Button variant="secondary" size={phone ? 44 : 34} onClick={() => setConfirming(true)}>
          {`Disconnect ${tool.name}`}
        </Button>
        <p style={{ ...sub, margin: 0 }}>{HUB_COPY.disconnectLine}</p>
        <ConfirmDialog
          open={confirming}
          title={`Disconnect ${tool.name}?`}
          body={HUB_COPY.disconnectLine}
          action="Disconnect"
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            onDisconnect(tool);
          }}
        />
      </div>
    </HubSheet>
  );
}
