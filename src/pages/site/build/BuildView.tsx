/* UI-P90 — the Build page's first screen and The build in the refined look, as
   `design/reference/refined/{dusk,noon}/build-list.html` draws them.

   UI-P99: THIS WAS THE REFINED FORK. The current view it forked is deleted and this took its name; what follows was written when both existed, so "the current look" below means the look that has been retired. `BuildView` stays the current look; this takes its props (`BuildViewProps`, imported, not
   copied) and keeps its data, handlers, copy, accessible names and order of parts. `BuildPage` and the dev pages
   choose between the two with `useLook()`.

   DESKTOP. The frame draws the breadcrumb. Then a wrapping row, gap 48: the hero module (`flex: 999 1 640px`) and the
   reproduction column (`flex: 1 1 300px`, max 340, gap 20). Then, with the steps, a second wrapping row, gap 48: The
   build (`flex: 999 1 640px`, gap 16) and What you need (`flex: 1 1 300px`, max 340, a hairline on its left). Without
   the steps the page's lower row is the current anatomy, part viewer and timeline, on their module paint.

   THE HERO. A 280-high media well with the dot grid; the picture light; the result window centred 64 from the top with
   the build's own cover in it; the shape tag top-left; the action dock top-right, text only. Under the well the
   build's mark in a 44 control tile, the title, the outcome and the credit. The picture light is the plaque's lamp, so
   it is lit, dimmed or absent from `plaqueState()` (data), never as decoration.

   PHONE (prompt 22) is its own view, `PhoneBuild.tsx`: the head, the actions, the post, the sections as pills, the chosen
   section, then What you need and the lower sections, on the Page shade. */

import { RebuildNote } from "@/components/build/RebuildNote";
import { mappedHarnesses } from "@/lib/build/harnessMap";
import { useRef, useState, type CSSProperties, type ReactNode, useCallback, useEffect } from "react";
import { Link } from "react-router-dom";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { useRegisterPageBar } from "@/components/shell/phoneBarRegistry";

import { Avatar } from "@/components/brand/Avatar";
import { Button } from "@/components/brand/Button";
import { ResultWindow } from "@/components/brand/FramedWork";
import { UnderlineTabs } from "@/components/brand/UnderlineTabs";
import { space } from "@/lib/theme/space";
import {
  BETWEEN,
  useIsPhone,
  useMinWidth,
  useWidthTier,
} from "@/components/shell/useMinWidth";
import { useSaveAndShare } from "@/components/social/useSaveAndShare";
import { CRUMB_BAND, CRUMB_GAP, HEADER_COMPACT_HEIGHT, HEADER_HEIGHT, PANEL_PAD } from "@/components/shell/chromeSize";
import { useHeaderCompact } from "@/components/shell/useHeaderCompact";
import { TitleFold } from "./TitleFold";
import { BylineLinks } from "./BylineLinks";
import { ring, touchArea } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { scrollBehavior } from "@/lib/theme/motion";
import { PRIMARY, controlPaint } from "@/lib/theme/refinedControl";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, DM_MONO } from "@/lib/theme/type";

import type {
  BuildActionsView,
  BuildHeroView,
  BuildProofView,
  BuildStepsView,
  BuildThreadView,
  BuildViewerView,
} from "./buildModel";
import type { ComposedLine, ReuseSource } from "@/lib/build/composedLine";
import { BeforeYouSendPanel } from "./BeforeYouSend";
import { PhoneBuild } from "./PhoneBuild";
import { PostGroup } from "./PostGroup";
import { POST_PANEL } from "./postMotion";
import { DetailsGroup, NeedPanel, StepsList, stepDomId } from "./BuildSteps";
import { ReaderDetails } from "./ReaderDetails";
import { ReaderSelectionProvider, useSharedSelection } from "./readerSelection";
import { menuItem, menuSurface } from "../compose/refinedStyles";
import { buildSummary } from "@/lib/build/buildSummary";
import { buildPatterns, patternsLine } from "@/lib/build/patterns";
import * as Dialog from "@radix-ui/react-dialog";
import { Maximize2, Play, X } from "lucide-react";
import { VISUALLY_HIDDEN } from "@/components/brand/VisuallyHidden";
import { PageEmpty, PageState } from "@/components/pagestate/PageState";
import type { ReadLike } from "@/components/pagestate/pageStateModel";
import { WAY_OUT, DONE } from "@/lib/copy/copy";
import { IconButton } from "@/components/brand/IconButton";
import { Panel, PanelHead } from "@/components/brand/Panel";
import { PartViewer } from "@/components/brand/PartViewer";
import { Timeline } from "@/components/brand/Timeline";
import { type PageFit } from "@/components/shell/siteFrameFit";
import { categoryColour } from "@/lib/theme/category";
import { r } from "@/lib/theme/radius";
import {
  anatomySubtitle,
  tabReadsPart,
  timelineSubtitle,
  type BuildAnatomyView,
  type BuildTabKey,
  type BuildTimelineView,
  type PartRowView,
} from "./buildModel";

export interface BuildViewProps {
  fit?: PageFit;
  /** The clock the plaque reads. The compare page freezes it. */
  now?: number;
  hero: BuildHeroView;
  actions: BuildActionsView;
  proof: BuildProofView;
  anatomy: BuildAnatomyView;
  viewer: BuildViewerView;
  timeline: BuildTimelineView;
  /**
   * UI-P73 — the steps. Given, the second row is The build and What you need,
   * and the anatomy, the part viewer and the timeline are not drawn. Absent,
   * the page is exactly as it was.
   */
  steps?: BuildStepsView;
  /** CA-16 P7: the Classification section, drawn under the hero. Absent: nothing, and the page is exactly as it was. */
  classification?: ReactNode;
  /** UX-07 P2: Discussed in OpenBuilds, drawn after the classification. Absent: nothing. */
  discussed?: ReactNode;
  /** Prompt 19: what the phone's More sheet adds to the build's actions: the maker's Edit, and Report for everyone else. */
  bar?: { editHref?: string; onReport?: () => void };
}

export { BOTTOM_ROW, BuildViewSkeleton, dropped, HERO_ROW, heroRow, bottomRow, MOCK_ROWS, ProofSkeleton } from "./BuildViewSkeleton";
import { MakeThis } from "@/components/build/make/MakeThis";
import { creditLine } from "@/lib/build/contributors";
import { dropped, bottomRow, wide } from "./BuildViewSkeleton";
import { PAGE_TITLE, WORK_TITLE } from "@/components/shell/PageHeader";
import { PANEL_GUTTER, PANEL_RADIUS } from "@/components/shell/chromeSize";
import { useColumnPanels } from "@/components/shell/frameChrome";
import { pageColumns, panelColumns } from "@/components/shell/pageGrid";

/** The phone shows this many parts before "Show n more parts". */
export const PHONE_PARTS = 6;

/** The viewer's body, which the tabs control. */
export const VIEWER_PANEL = "build-viewer-panel";

export const tabId = (tab: BuildTabKey) => `build-viewer-tab-${tab}`;

/** How long a tile or a button says it worked. */
export const CONFIRMED_MS = 1500;

/** One live region for the page's two copy controls. Saying the same word twice re-announces it. */
export function useAnnouncer() {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const announce = useCallback((text: string) => {
    clearTimeout(timer.current);
    setMessage("");
    timer.current = setTimeout(() => {
      setMessage(text);
      timer.current = setTimeout(() => setMessage(""), CONFIRMED_MS * 2);
    }, 50);
  }, []);

  const region = (
    <div data-testid="build-live" role="status" aria-live="polite" style={VISUALLY_HIDDEN}>
      {message}
    </div>
  );
  return { announce, region };
}

/** True for CONFIRMED_MS after `confirm()` is called. */
export function useConfirmed(): [boolean, () => void] {
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const confirm = useCallback(() => {
    setOn(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOn(false), CONFIRMED_MS);
  }, []);
  return [on, confirm];
}

export function PartRow({
  part,
  selected,
  phone,
  onSelect,
}: {
  part: PartRowView;
  selected: boolean;
  phone: boolean;
  onSelect: (id: string) => void;
}) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const meta = part.gap ? "left open" : part.meta;

  return (
    <button
      type="button"
      data-testid="build-part-row"
      data-part-id={part.id}
      data-gap={part.gap ? "" : undefined}
      aria-current={selected ? "true" : undefined}
      onClick={() => onSelect(part.id)}
      {...handlers}
      style={{
        display: "grid",
        gridTemplateColumns: phone ? "30px minmax(0, 1fr) auto" : "28px minmax(0, 1fr) auto",
        gap: 6,
        alignItems: "center",
        /* The reference sizes the row's content box, so a gap's dashed edge adds
           to it rather than eating into it. The row stretches across the list as
           a flex item, so no width is needed. */
        boxSizing: "content-box",
        /* A part is a control: 46 drawn on a phone, held at the 44px touch floor; a one-line row's 32 above it. */
        ...(part.gap ? (phone ? { minHeight: 44 } : { height: 32 }) : phone ? { minHeight: 42 } : { height: 30 }),
        padding: "0 8px",
        borderRadius: r.control,
        /* Longhands: a shorthand holding a var() is one declaration some engines drop whole. */
        borderWidth: part.gap ? 1.5 : 1,
        borderStyle: part.gap ? "dashed" : "solid",
        borderColor: selected ? t.selectedEdge : part.gap ? t.catBreakage : "transparent",
        background: "transparent",
        color: t.text,
        textAlign: "left",
        cursor: "pointer",
        ...ring(state.focusVisible),
      }}
    >
      <span style={{ fontFamily: FIGTREE, fontSize: 15, fontWeight: 500, lineHeight: 1.05, letterSpacing: "-0.02em", color: t.label }}>{String(part.number).padStart(2, "0")}</span>
      <span style={{ display: "flex", alignItems: "center", gap: phone ? 6 : 4, minWidth: 0 }}>
        <span
          aria-hidden="true"
          style={{
            width: phone ? 8 : 7,
            height: phone ? 8 : 7,
            borderRadius: "50%",
            backgroundColor: categoryColour(part.category),
            flexShrink: 0,
          }}
        />
        <span
          style={{
            fontFamily: FIGTREE,
            fontSize: phone ? 13 : 13,
            color: t.text,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {part.title}
        </span>
      </span>
      {meta ? (
        <span style={{ fontFamily: DM_MONO, fontSize: 13, color: part.gap ? t.catBreakage : t.text2 }}>{meta}</span>
      ) : (
        <span />
      )}
    </button>
  );
}

export function AnatomyDialog({
  open,
  onOpenChange,
  children,
  title = "Steps",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  title?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay data-motion="scrim" style={{ position: "fixed", inset: 0, background: t.sheetDim, zIndex: 40 }} />
        <Dialog.Content
          data-testid="build-anatomy-dialog"
          aria-describedby={undefined}
          style={{
            position: "fixed",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            zIndex: 41,
            width: "min(880px, calc(100vw - 28px))",
            maxHeight: "88dvh",
            overflowY: "auto",
            boxSizing: "border-box",
            padding: "12px 12px 16px",
            borderRadius: r.panel,
            background: t.window,
            border: `1px solid ${t.windowBorder}`,
            boxShadow: t.shadowSheet,
            color: t.text,
            fontFamily: FIGTREE,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <Dialog.Title style={{ margin: 0, fontFamily: FIGTREE, fontSize: 15, fontWeight: 500, color: t.text }}>{title}</Dialog.Title>
            <Dialog.Close asChild>
              <IconButton icon={X} label="Close" size={32} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function AnatomyPanel({ anatomy, phone, onSelect }: { anatomy: BuildAnatomyView; phone: boolean; onSelect: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { parts, gaps, selectedId } = anatomy;

  const selectedIndex = parts.findIndex((part) => part.id === selectedId);
  const all = !phone || expanded || selectedIndex >= PHONE_PARTS;
  const shown = all ? parts : parts.slice(0, PHONE_PARTS);
  const more = parts.length - shown.length;

  return (
    <Panel surface="glass" padding={phone ? "14px 10px" : "14px 12px"} style={phone ? undefined : { height: "100%" }}>
      <div data-testid="build-anatomy">
        <PanelHead
          headingLevel={2}
          title="Steps"
          subtitle={parts.length > 0 ? anatomySubtitle(parts.length, gaps) : undefined}
          right={
            phone ? undefined : (
              <IconButton icon={Maximize2} label="Show the full steps" size={32} onClick={() => setOpen(true)} disabled={parts.length === 0} />
            )
          }
        />
        {parts.length === 0 ? (
          <PageEmpty line="This build has no parts yet." testId="build-anatomy-empty" />
        ) : (
          <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 2 }}>
            {shown.map((part) => (
              <PartRow key={part.id} part={part} selected={part.id === selectedId} phone={phone} onSelect={onSelect} />
            ))}
          </div>
        )}
        {more > 0 ? (
          <button
            type="button"
            data-testid="build-anatomy-more"
            data-ring-inset=""
            onClick={() => setExpanded(true)}
            style={{
              display: "block",
              /* A 44px target around a 12px line: the padding is the target, the
                 negative margins keep the line where the reference draws it (7
                 under the list and 7 in since the density pass). The padding is
                 the touch target and does not take the table (UI-P59). */
              margin: "-8px 0 -16px",
              padding: "16px 0 16px 8px",
              border: 0,
              background: "transparent",
              fontFamily: FIGTREE,
              fontSize: 13,
              color: t.action,
              cursor: "pointer",
              textAlign: "left",
            }}
          >
            Show {more} more {more === 1 ? "part" : "parts"}
          </button>
        ) : null}
      </div>
      {phone ? null : (
        <AnatomyDialog open={open} onOpenChange={setOpen}>
          {anatomy.full}
        </AnatomyDialog>
      )}
    </Panel>
  );
}

export function Viewer({
  viewer,
  part,
  phone,
  announce,
}: {
  viewer: BuildViewerView;
  part: PartRowView | null;
  phone: boolean;
  announce: (text: string) => void;
}) {
  const copy = async () => {
    if (await viewer.onCopy()) announce(DONE.copied);
  };
  return (
    <div data-testid="build-viewer" style={{ height: phone ? undefined : "100%", minWidth: 0 }}>
      <PartViewer<BuildTabKey>
        variant={phone ? "phone" : "desktop"}
        number={part ? part.number : null}
        category={part?.category ?? ""}
        categoryLabel={part?.category ?? ""}
        name={part?.title ?? "Nothing placed yet"}
        tabs={viewer.tabs.map((tab) => ({ ...tab, id: tabId(tab.value), controls: VIEWER_PANEL }))}
        tab={viewer.tab}
        onTabChange={viewer.onTabChange}
        mode={viewer.mode}
        onModeChange={viewer.onModeChange}
        blurb={viewer.blurb}
        onCopy={() => void copy()}
        panelId={VIEWER_PANEL}
        tools={tabReadsPart(viewer.tab)}
      >
        {viewer.content}
      </PartViewer>
    </div>
  );
}

export function TimelinePanel({ timeline, phone, onPlay }: { timeline: BuildTimelineView; phone: boolean; onPlay: () => void }) {
  const { events, duration } = timeline;
  return (
    <Panel surface="glass" padding="14px 16px" style={phone ? undefined : { height: "100%" }}>
      <div data-testid="build-timeline">
        <PanelHead
          headingLevel={2}
          title="Watch it get built"
          subtitle={timelineSubtitle(duration, events.length)}
          right={<IconButton icon={Play} label="Play the build" size={phone ? 38 : 32} onClick={onPlay} disabled={events.length === 0} style={touchArea(phone, true)} />}
        />
        <div style={{ marginTop: 8 }}>
          {events.length > 0 ? (
            <Timeline events={events} size={phone ? "phone" : "desktop"} label="Kept steps" />
          ) : (
            <PageEmpty line="No events were kept for this build." testId="build-timeline-empty" style={{ padding: "12px 0" }} />
          )}
        </div>
      </div>
    </Panel>
  );
}

export const selectedPart = (anatomy: BuildAnatomyView): PartRowView | null =>
  anatomy.parts.find((part) => part.id === anatomy.selectedId) ?? anatomy.parts[0] ?? null;

/**
 * G4, G7, G8: the record did not load, or there is no build at this address. Inside the page's panel, under the page's kind
 * as its title ("Build": the build's own title is what did not load), PageState says which: "Couldn't load this build. Try
 * again." or "Nothing at this address." with Browse builds.
 */
export function BuildViewState({ read }: { read: ReadLike }) {
  return (
    <Panel padding="24px 24px">
      <h1 style={{ ...PAGE_TITLE, marginBottom: 16 }}>Build</h1>
      <PageState read={read} thing="this build" region="The build" skeleton={null} notFound={{ when: ([record]) => record === null, kind: "build", way: WAY_OUT.browseBuilds }}>
        {() => null}
      </PageState>
    </Panel>
  );
}

/* ── type and recipes ── */

const text = (px: number, weight: 400 | 500 | 600, color: string, extra: CSSProperties = {}): CSSProperties => ({
  fontFamily: FIGTREE,
  fontSize: px,
  fontWeight: weight,
  lineHeight: "normal",
  color,
  ...extra,
});



/* The rows of a wide column and a side column (`pair`, `wide`, `side`) are in BuildViewSkeleton.tsx, so the skeleton draws the same boxes. */

/* ── the hero ── */

/** One item of the action dock: 28 high, `0 12px`, 12.5/500, text only. */
function DockItem({
  label,
  first,
  phone,
  height,
  onClick,
  to,
  testId,
  primary = false,
}: {
  label: string;
  first: boolean;
  phone: boolean;
  /** Rebuild: the main button. */
  primary?: boolean;
  /** The item's height on a desktop: 28 on the hero's well, 30 in the thread's title block. A phone's is 44. */
  height: number;
  onClick?: () => void;
  to?: string;
  testId: string;
}) {
  const { state, handlers } = useInteractive<HTMLButtonElement & HTMLAnchorElement>();
  const style = dockItemStyle(first, phone, height, state, primary);
  if (to) {
    return (
      <Link to={to} data-testid={testId} {...handlers} style={style}>
        {label}
      </Link>
    );
  }
  return (
    <button type="button" data-testid={testId} onClick={onClick} {...handlers} style={style}>
      {label}
    </button>
  );
}

/** Synth 08: an action is a pill, 32 high (44 on a phone), `0 14px`, 13/600: Rebuild is the main button, the rest are secondary. */
function dockItemStyle(_first: boolean, phone: boolean, height: number, state: { hovered?: boolean; focusVisible?: boolean }, primary = false): CSSProperties {
  return {
    appearance: "none",
    boxSizing: "border-box",
    height: phone ? 44 : height,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "0 14px",
    margin: 0,
    borderRadius: 16,
    ...(primary ? { ...PRIMARY, ...(state.hovered ? { filter: "brightness(1.08)" } : null) } : { ...controlPaint({ hovered: state.hovered }), color: t.text }),
    ...text(13, 600, primary ? t.onBrandAccent : t.text),
    whiteSpace: "nowrap",
    textDecoration: "none",
    cursor: "pointer",
    minWidth: 0,
    flexShrink: 0,
    ...ring(state.focusVisible),
  };
}

export const DOWNLOAD_COPY = {
  /** BP-02: the Markdown file for an AI, first; the file the import page reads, second. */
  build: "The build, for an AI (.md)",
  import: "The build file, to import",
  setup: "The setup, as a folder",
  /** SV-28 P8: the same folder in another harness's layout. */
  rebuildIn: "Rebuild in",
  setupFor: (name: string) => `The setup for ${name}`,
} as const;

/** Download, always a menu (BP-02): the build for an AI, the build file to import, then, once the build has a session setup (CA-04 P4), the setup as a folder and "Rebuild in". */
function DownloadMenu({ phone, height, onBuild, onImport, onSetup }: { phone: boolean; height: number; onBuild: () => void; onImport: () => void; onSetup?: (harness?: string) => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <button type="button" data-testid="build-download" aria-haspopup="menu" {...handlers} style={dockItemStyle(false, phone, height, state)}>
          {HEAD_ACTIONS_COPY.download}
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={4} style={menuSurface()}>
          <Menu.Item onSelect={onBuild} style={menuItem(true, phone)}>
            {DOWNLOAD_COPY.build}
          </Menu.Item>
          <Menu.Item onSelect={onImport} style={menuItem(true, phone)}>
            {DOWNLOAD_COPY.import}
          </Menu.Item>
          {onSetup ? (
            <>
              <Menu.Item onSelect={() => onSetup()} style={menuItem(true, phone)}>
                {DOWNLOAD_COPY.setup}
              </Menu.Item>
              <Menu.Label style={{ ...menuItem(false, phone), cursor: "default" }}>{DOWNLOAD_COPY.rebuildIn}</Menu.Label>
              {mappedHarnesses()
                .filter((entry) => entry.harness !== "claude-code")
                .map((entry) => (
                  <Menu.Item key={entry.harness} onSelect={() => onSetup(entry.harness)} style={menuItem(true, phone)}>
                    {DOWNLOAD_COPY.setupFor(entry.name)}
                  </Menu.Item>
                ))}
            </>
          ) : null}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** BP-08: the head's actions, in one place for the desktop group and the phone row (BP README Decision 6). */
export const HEAD_ACTIONS_COPY = {
  group: "Take this build",
  rebuild: "Rebuild",
  copy: "Copy",
  download: "Download",
  save: "Save",
  saved: "Saved",
  share: "Share",
  lineage: "Lineage",
  compare: "Compare with the original",
} as const;

/** BP-01: Save and Share, two pills of the action group; both go through the hook the engagement row uses. */
function SaveShareItems({ saveShare, phone, height }: { saveShare: NonNullable<BuildActionsView["saveShare"]>; phone: boolean; height: number }) {
  const { saved, busy, toggleSave, share } = useSaveAndShare(saveShare.build, saveShare.saved);
  return (
    <>
      <DockItem label={saved ? HEAD_ACTIONS_COPY.saved : HEAD_ACTIONS_COPY.save} first={false} phone={phone} height={height} onClick={() => void (busy ? undefined : toggleSave())} testId="build-save" />
      <DockItem label={HEAD_ACTIONS_COPY.share} first={false} phone={phone} height={height} onClick={() => void share()} testId="build-share" />
    </>
  );
}

/** Rebuild, Copy, Download, Save, Share, Lineage, Compare: one control-recipe group on the hero, or the row under it on a phone. */
function ActionDock({
  actions,
  phone,
  announce,
  inline = false,
}: {
  actions: BuildActionsView;
  phone: boolean;
  announce: (text: string) => void;
  /** Kept so callers compile; the group is always in the flow now. */
  inline?: boolean;
}) {
  const [, confirmCopied] = useConfirmed();
  const copy = async () => {
    if (await actions.onCopy()) {
      confirmCopied();
      announce(DONE.copied);
    }
  };
  const frame: CSSProperties = phone ? { display: "flex", flexWrap: "wrap", gap: 8 } : { display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" };
  const height = 32;
  return (
    <div
      data-testid="build-action-dock"
      role="group"
      aria-label={HEAD_ACTIONS_COPY.group}
      style={{ ...frame, boxSizing: "border-box" }}
    >
      <DockItem label={HEAD_ACTIONS_COPY.rebuild} first phone={phone} height={height} onClick={actions.onRebuild} testId="build-rebuild" primary />
      <DockItem label={HEAD_ACTIONS_COPY.copy} first={false} phone={phone} height={height} onClick={() => void copy()} testId="build-copy-for-ai" />
      <DownloadMenu phone={phone} height={height} onBuild={actions.onDownload} onImport={actions.onDownloadImport} onSetup={actions.onDownloadSetup} />
      {actions.saveShare ? <SaveShareItems saveShare={actions.saveShare} phone={phone} height={height} /> : null}
      {actions.lineageTo ? <DockItem label={HEAD_ACTIONS_COPY.lineage} first={false} phone={phone} height={height} to={actions.lineageTo} testId="build-lineage" /> : null}
      {actions.compareTo ? <DockItem label={HEAD_ACTIONS_COPY.compare} first={false} phone={phone} height={height} to={actions.compareTo} testId="build-compare" /> : null}
    </div>
  );
}

/**
 * MC-15: the build page's line for a build a connected tool composed (picture 06-proposed-build-line.jpg), and the credit
 * for work copied from posted builds. Facts only, from `composed_line` and `created_via.reuse`: no score, no "verified".
 */
export const COMPOSED_LINE_COPY = {
  composed: (line: ComposedLine): string => {
    const head = line.composedBy ? `Composed with ${line.composedBy}` : "Composed by a connected tool";
    // RE-09: until the function says how the prompts came, the line doesn't either.
    if (line.written === null) return head;
    if (line.written > 0) {
      if (line.quoted === 0 && line.rebuilt === 0) return `${head} · ${line.written === 1 ? "prompt" : "prompts"} written from the output`;
      const kinds = ([[line.quoted, "quoted"], [line.written, "written from the output"], [line.rebuilt, "rebuilt"]] as const).filter(([n]) => n > 0);
      return `${head} · ${kinds.map(([n, how], at) => `${at === 0 ? plural(n, "prompt", "prompts") : n} ${how}`).join(", ")}`;
    }
    if (line.approach === "from_output" && line.quoted === 0 && line.rebuilt === 0) return head;
    const from =
      line.sessions > 0
        ? ` from ${plural(line.sessions, "session", "sessions")}${line.tools > 0 ? ` in ${plural(line.tools, "tool", "tools")}` : ""}`
        : "";
    const prompts =
      line.rebuilt > 0
        ? `${plural(line.rebuilt, "prompt", "prompts")} rebuilt`
        : line.sessions === 1
          ? "prompts quoted from its session"
          : "prompts quoted from their sessions";
    return `${head}${from} · ${prompts}`;
  },
  /** "From Inheritance tax desk calculator by @mel", one per build, at most three named. */
  copied: (sources: readonly ReuseSource[]): string => {
    const named = sources.slice(0, 3).map((source) => `From ${source.buildTitle ?? "a posted build"} ${source.handle ? `by @${source.handle}` : "by a builder"}`);
    const more = sources.length - named.length;
    return [...named, ...(more > 0 ? [`and ${plural(more, "more build", "more builds")}`] : [])].join(" · ");
  },
} as const;

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** MC-15: the composed line and the copied credit, under the builder. Nothing when there is neither. */
export function MadeFromLines({ composed, copiedFrom }: { composed?: ComposedLine | null; copiedFrom?: readonly ReuseSource[] }) {
  const line: CSSProperties = { ...text(13, 400, t.label), margin: "8px 0 0", maxWidth: 680, lineHeight: "16px", overflowWrap: "anywhere" };
  return (
    <>
      {composed ? (
        <p data-testid="build-composed-line" style={line}>
          {COMPOSED_LINE_COPY.composed(composed)}
        </p>
      ) : null}
      {copiedFrom && copiedFrom.length > 0 ? (
        <p data-testid="build-copied-from" style={line}>
          {COMPOSED_LINE_COPY.copied(copiedFrom)}
        </p>
      ) : null}
    </>
  );
}

function Hero({
  hero,
  actions,
  phone,
  announce,
}: {
  hero: BuildHeroView;
  actions: BuildActionsView;
  phone: boolean;
  announce: (text: string) => void;
}) {
  // UX-03 P2: no cover media, no picture area: the title block alone.
  const pictured = hero.hasCover !== false;
  return (
    <section data-testid="build-hero" data-pictured={pictured ? "true" : "false"} aria-label="The build" style={{ display: "flex", flexDirection: "column", gap: 24, minWidth: 0 }}>
      <TitleBlock hero={hero} actions={actions} phone={phone} announce={announce} />
      {pictured ? (
        <div
          data-testid="build-hero-picture"
          style={{
            position: "relative",
            height: 280,
            borderRadius: 12,
            background: t.well,
            backgroundImage: `radial-gradient(${t.dotGrid} 1px, transparent 1px)`,
            backgroundSize: "16px 16px",
            overflow: "hidden",
          }}
        >
          <ResultWindow label={`${hero.title} · Result`} style={{ position: "absolute", left: "calc(50% - 152px)", top: 64 }}>
            {hero.cover}
          </ResultWindow>
        </div>
      ) : null}
    </section>
  );
}

/**
 * The builder's byline, as the title block draws it: the avatar, the name, "@handle · posted 6 Oct", the contributors and Follow.
 */
export function BuildByline({ maker, thread, phone, links }: { maker?: BuildHeroView["maker"]; thread?: Pick<BuildThreadView, "follow" | "published">; phone: boolean; /** CN-02 H2, H22: the title block's byline only. */ links?: BuildHeroView["links"] }) {
  const follow = thread?.follow;
  const handle = (maker?.handle ?? "").trim();
  const name = (maker?.name ?? "").trim() || handle || "";
  const profileHref = handle ? `/profile/${encodeURIComponent(handle)}` : null;
  /* SV-16: "with @kit and @dax", the part of the credit line after the maker. */
  const withLine = (maker?.contributors?.length ?? 0) > 0 ? creditLine("", maker?.contributors ?? []).trim() : "";
  const published = thread?.published;
  const linked = (links?.length ?? 0) > 0;
  const nameNode = profileHref ? (
    <Link to={profileHref} data-testid="build-author-name" style={{ color: t.text, textDecoration: "none", ...(phone ? { display: "inline-flex", alignItems: "center", minHeight: 44 } : null) }}>
      {name}
    </Link>
  ) : (
    <span data-testid="build-author-name">{name}</span>
  );
  return (
    <>
      {name || handle || published || (links?.length ?? 0) > 0 ? (
        <div data-testid="build-author-row" style={{ display: "flex", alignItems: "center", gap: 8, minHeight: phone ? 44 : 28, marginTop: 8, minWidth: 0, maxWidth: 680, whiteSpace: "nowrap" }}>
          {maker ? <Avatar size={20} userId={maker.userId} name={name || "Builder"} src={maker.avatarUrl} /> : null}
          {/* CN-02: with links, the source's title gives way before the handle, and the handle before the name. */}
          {name ? <span style={{ ...text(15, 600, t.text), flex: linked ? "none" : "0 100 auto", minWidth: 0, ...ellipsis }}>{nameNode}</span> : null}
          <span style={{ ...text(15, 400, t.label), display: "flex", flex: linked ? "0 100 auto" : "0 1 auto", minWidth: 0 }}>
            {handle ? <span style={{ minWidth: 0, ...ellipsis }}>{`@${handle}`}</span> : null}
            {published ? <span style={{ flex: "none", whiteSpace: "pre" }}>{handle ? ` · posted ${published}` : `posted ${published}`}</span> : null}
            {withLine ? <span data-testid="build-contributors" style={{ minWidth: 0, whiteSpace: "pre", ...ellipsis }}>{` · ${withLine}`}</span> : null}
            {/* CN-02 H2, H22: the links after @builder, in this span's own type and colour. */}
            <BylineLinks links={links} phone={false} lead={Boolean(handle || published || withLine)} style={{ flex: "0 1000 auto" }} />
          </span>
          {follow ? (
            <Button data-testid="build-follow" variant="secondary" size={phone ? 44 : 32} fontSize={13} disabled={follow.busy} onClick={follow.onToggle} style={{ marginLeft: "auto" }}>
              {follow.following ? "Following" : "Follow"}
            </Button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/**
 * Synth 08: the head of the main panel. The build's title is the page's h1, Geist Serif 31/36; under it the maker ("Sun Tzu"
 * 15/600, then "@suntzu · published 19 Nov" 15 Text 3) and, for a rebuild, its source; at the right the actions, which wrap
 * under the title below 1101 and run full width on a phone, Rebuild first.
 */
function TitleBlock({ hero, thread, actions, phone, announce }: { hero: BuildHeroView; thread?: BuildThreadView; actions: BuildActionsView; phone: boolean; announce: (text: string) => void }) {
  return (
    <div data-testid="build-title-block" style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
      <div style={{ display: "flex", flexDirection: phone ? "column" : "row", flexWrap: phone ? "nowrap" : "wrap", alignItems: phone ? "stretch" : "flex-start", justifyContent: "space-between", gap: 16 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: "1 1 320px", minWidth: 0 }}>
          <TitleFold title={hero.title} titleStyle={WORK_TITLE} phone={phone}>
          <SummaryLine summary={hero.summary} />
          {hero.outcome ? <p style={{ ...text(15, 400, t.text2), margin: 0, maxWidth: 680, lineHeight: "20px" }}>{hero.outcome}</p> : null}
          {/* CN-02 H2: the credit is the byline's Rebuilt from link, so it is said once. */}
          <RebuildNote note={hero.note} line={hero.delta} testId="build-rebuild-own" />
          <BuildByline maker={hero.maker} thread={thread} phone={phone} links={hero.links} />
          <MadeFromLines composed={hero.composed} copiedFrom={hero.copiedFrom} />
          </TitleFold>
        </div>
        <ActionDock actions={actions} phone={phone} announce={announce} inline />
      </div>
    </div>
  );
}

/* ── the hero with the maker's thread (PT-08) ── */

const ellipsis: CSSProperties = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

/**
 * A build that has a thread opens with the title block (figure, meta, one byline, one action group) and the thread's
 * nothing under it (BP-01: no Like or Comment). CS-03: the post is a group of the List, drawn by `PostGroup` between this and The build.
 */
function ThreadHero({
  hero,
  thread,
  actions,
  phone,
  announce,
}: {
  hero: BuildHeroView;
  thread: BuildThreadView;
  actions: BuildActionsView;
  phone: boolean;
  announce: (text: string) => void;
}) {
  return (
    <section data-testid="build-hero" data-hero="thread" aria-label="The build" style={{ display: "flex", flexDirection: "column", gap: 24, minWidth: 0 }}>
      <TitleBlock hero={hero} thread={thread} actions={actions} phone={phone} announce={announce} />
      {/* BP-01: no Like or Comment here: the comments are the section at the foot of the page. The post is the group below (`PostGroup`). */}
    </section>
  );
}

/* ── The build and What you need ── */

const BUILD_PANEL = "build-tabpanel";

/** The tabs and The build. Exported for the dev page's Map board (UI-P91), which draws it on a bare surface. */
export function BuildPanel({
  viewer,
  steps,
  phone,
  announce,
  inColumn = false,
}: {
  viewer: BuildViewerView;
  steps: BuildStepsView;
  phone: boolean;
  announce: (text: string) => void;
  /** Inside the thread layout's left column, which sizes it: no flex basis of its own. */
  inColumn?: boolean;
}) {
  const onSteps = viewer.tab === "anatomy";
  const stacked = !useMinWidth(BETWEEN.stack);
  /* UX-03 follow-up P14: with Steps the only tab there is no tab bar; the section draws its own head. */
  const manyTabs = viewer.tabs.length > 1;
  return (
    <div data-testid="build-steps-panel" style={{ ...(phone || inColumn ? null : wide(stacked)), display: "flex", flexDirection: "column", gap: 16 }}>
      {phone || !manyTabs ? null : (
        <UnderlineTabs
          label="Sections of this build"
          fontSize={13}
          tabs={viewer.tabs.map((tab) => ({ ...tab, id: `build-tab-${tab.value}`, controls: BUILD_PANEL }))}
          value={viewer.tab}
          onChange={viewer.onTabChange}
        />
      )}
      <div role="tabpanel" id={BUILD_PANEL} aria-labelledby={`build-tab-${viewer.tab}`} style={{ minWidth: 0 }}>
        {onSteps ? <StepsList view={steps} phone={phone} announce={announce} titled={!manyTabs} /> : viewer.content}
      </div>
    </div>
  );
}

/** The side panel's steps part: What you need, with the dialog an "Other parts" row opens its own body in, then Before you send it. */
function StepsNeed({ steps, details }: { steps: BuildStepsView; details?: readonly { label: string; value: string }[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const row = open ? steps.need.flatMap((group) => group.rows).find((candidate) => candidate.id === open) : undefined;
  return (
    <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 32 }}>
      {steps.make ? <MakeThis make={steps.make} phone={false} /> : null}
      <NeedPanel view={steps} onOpenOther={setOpen} details={details} />
      <BeforeYouSendPanel
        steps={steps.steps}
        onSelect={(id) => document.getElementById(stepDomId(id))?.scrollIntoView?.({ behavior: scrollBehavior(), block: "start" })}
      />
      <AnatomyDialog open={Boolean(open)} onOpenChange={(next) => !next && setOpen(null)} title={row?.title ?? "Part"}>
        {open ? steps.otherBody(open) : null}
      </AnatomyDialog>
    </div>
  );
}

/* ── desktop ── */

/** Synth 08: a panel on the page shade: 12 radius, 20 of padding. */
/** BP-01: the frame draws the breadcrumb over the top of both columns (`PANEL_PAD` down, `CRUMB_BAND` tall), so each column starts a gap under it. */
const UNDER_CRUMB: CSSProperties = { paddingTop: PANEL_PAD + CRUMB_BAND + CRUMB_GAP };
const PANEL: CSSProperties = { background: t.surface, borderRadius: PANEL_RADIUS, minWidth: 0, boxSizing: "border-box", padding: 20 };

/** BP-07: the side column's names, with the List and with the Map. */
export const SIDE_COLUMN_COPY = { need: "What you need", details: "Details" } as const;

/**
 * The side column. BP-07 (BP README Decision 13): while the Map shows at 1024 and up it holds Details alone, is named Details,
 * and stays in view under the site's header as the page scrolls past the Map. Stuck under the header it is clear of the
 * breadcrumb, so it takes a panel's own 20 at its top.
 */
function SideColumn({ details, children }: { details: boolean; children: ReactNode }) {
  const shared = useSharedSelection();
  const onMap = details && Boolean(shared?.mapShown);
  const compact = useHeaderCompact();
  return (
    <aside
      data-testid="build-side-column"
      data-map={onMap ? "" : undefined}
      aria-label={onMap ? SIDE_COLUMN_COPY.details : SIDE_COLUMN_COPY.need}
      style={{ ...PANEL, ...UNDER_CRUMB, display: "flex", flexDirection: "column", gap: 32, ...(onMap ? { position: "sticky", top: (compact ? HEADER_COMPACT_HEIGHT : HEADER_HEIGHT) + PANEL_GUTTER, paddingTop: 20 } : null) }}
    >
      {children}
    </aside>
  );
}

/** The side panel's parts, in order: What you need and Before you send it (or the details),. */
function SideParts({ proof, steps, details = false }: { proof: BuildProofView; steps?: BuildStepsView; /** CS-02: 1024 and up, Details leads the side column. */ details?: boolean }) {
  /* BP-07: beside the Map, Details alone; What you need comes back with the List. */
  const shared = useSharedSelection();
  const onMap = details && Boolean(shared?.mapShown);
  if (steps && onMap) return <ReaderDetails steps={steps} />;
  return (
    <>
      {steps && details ? <ReaderDetails steps={steps} /> : null}
      {steps ? <StepsNeed steps={steps} details={proof.details} /> : <DetailsGroup details={proof.details} />}
    </>
  );
}

function DesktopBuild(props: BuildViewProps) {
  const { hero, actions, proof, anatomy, viewer, timeline, steps } = props;
  const tier = useWidthTier();
  const { announce, region } = useAnnouncer();
  useColumnPanels(true);
  /* From 1101 the side panel is 340; from 761 to 1100 it is 300 (`panelColumns`). */
  const wideSide = useMinWidth(1101);

  /* One layout, with a thread or without: the main panel holds the title block, the post when there is one, The build and the
     classification; the side panel holds What you need, and Before you send it. */
  const post = hero.thread && hero.thread.posts.length > 0 ? hero.thread : null;
  const title = hero.thread ? <ThreadHero hero={hero} thread={hero.thread} actions={actions} phone={false} announce={announce} /> : <Hero hero={hero} actions={actions} phone={false} announce={announce} />;
  return (
    <>
    <div data-testid="build-view" data-viewport="desktop" style={{ display: "flex", flexDirection: "column", gap: PANEL_GUTTER, lineHeight: "normal" }}>
      <ReaderSelectionProvider>
      <div data-testid="build-main-row" style={panelColumns("two", { between: !wideSide })}>
        <div data-testid="build-wide-column" {...{ [POST_PANEL]: "" }} style={{ ...PANEL, ...UNDER_CRUMB, display: "flex", flexDirection: "column", gap: 40 }}>
          {/* CS-03: with a post, the title block, the post group and The build are 24 apart, as two part groups are. */}
          {post && steps ? (
            <div data-testid="build-top" style={{ display: "flex", flexDirection: "column", gap: space[6], minWidth: 0 }}>
              {title}
              <PostGroup thread={post} phone={false} maker={hero.maker?.name} />
              <BuildPanel viewer={viewer} steps={steps} phone={false} announce={announce} inColumn />
            </div>
          ) : (
            <>
              {title}
              {post ? <PostGroup thread={post} phone={false} maker={hero.maker?.name} /> : null}
              {steps ? <BuildPanel viewer={viewer} steps={steps} phone={false} announce={announce} inColumn /> : null}
            </>
          )}
          {props.classification}
          {props.discussed}
        </div>
        <SideColumn details={Boolean(steps) && tier !== "stacked"}>
          <SideParts proof={proof} steps={steps} details={tier !== "stacked"} />
        </SideColumn>
      </div>
      </ReaderSelectionProvider>
      {steps ? null : (
        /* From 1280 up the page grid's feed template (3 / 6 / 3), so the right column keeps the upper row's 1072 edge. */
        <div style={tier === "full" ? { ...pageColumns("feed"), rowGap: 16, flexGrow: 1, minHeight: 0 } : { ...bottomRow(tier), gap: 16 }}>
          <div style={{ minHeight: 0 }}>
            <AnatomyPanel anatomy={anatomy} phone={false} onSelect={anatomy.onSelect} />
          </div>
          <div style={{ minHeight: 0, minWidth: 0 }}>
            <Viewer viewer={viewer} part={selectedPart(anatomy)} phone={false} announce={announce} />
          </div>
          <div style={{ minHeight: 0, ...dropped(tier) }}>
            <TimelinePanel timeline={timeline} phone={false} onPlay={timeline.onPlay} />
          </div>
        </div>
      )}
      {region}
    </div>
    </>
  );
}

/* ── phone ── */

/* Prompt 22: the phone's build page is its own view, `PhoneBuild.tsx`. */

/**
 * Prompt 19, 22: the phone's top bar More sheet holds only the actions the page does not show: the maker's Edit and Report
 * (the shell's sheet adds Copy link). Rebuild, Copy, Download, Save, Share, Lineage and Compare are on the page itself.
 */
function useBuildMore({ bar }: BuildViewProps) {
  useRegisterPageBar({
    more: [
      ...(bar?.editHref ? [{ label: "Edit build", to: bar.editHref }] : []),
      ...(bar?.onReport ? [{ label: "Report", tone: "danger" as const, onSelect: bar.onReport }] : []),
    ],
  });
}

export function BuildView(props: BuildViewProps) {
  const phone = useIsPhone();
  useBuildMore(props);
  // CA-03 P8: the line under the title, from what the build holds.
  const kind = props.hero.summary ?? (props.steps ? buildSummary(props.steps.steps.map((entry) => entry.step)) : "");
  // CA-13 P12: the patterns it uses, worked out from the build, join the facts line: "Uses a router · Long-running agent".
  const patterns = props.steps ? patternsLine(buildPatterns(props.steps.steps.map((entry) => entry.step), props.steps.groups ?? [])) : "";
  const summary = [kind, patterns].filter(Boolean).join(" · ");
  const view = { ...props, hero: { ...props.hero, summary } };
  return phone ? <PhoneBuild {...view} /> : <DesktopBuild {...view} />;
}

/**
 * CA-03 P8: what kind of build it is, directly under the title: 12.5 `--text2`, one line, cut with an ellipsis at the
 * column's width and said in full in its `title`. Nothing when the build holds nothing but a title.
 */
function SummaryLine({ summary }: { summary: string | undefined }) {
  if (!summary) return null;
  return (
    <p data-testid="build-summary" title={summary} style={{ ...text(13, 400, t.text2), margin: 0, minWidth: 0, maxWidth: "100%", ...ellipsis }}>
      {summary}
    </p>
  );
}

export default BuildView;
