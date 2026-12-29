/* Prompt 22 — the build page on a phone (below 768), as the Synth mobile brand pack draws it at 390. Nothing here is drawn at
   768 and up: `BuildView` chooses this view with `useIsPhone()`, and the desktop view is untouched.

   ORDER, TOP TO BOTTOM. The top bar is the shell's (back, More: Edit for the maker, Report for everyone else; the shell's More
   sheet adds Copy link). Then, on the Page shade and never boxed:

     head         the build's title as the h1 in Geist Serif 26/30, the maker ("Sun Tzu" 15/600 and "@suntzu · published
                  19 Nov" 15 Text 3), the summary line (13 Text 2, one line, said in full in its `title`), and a rebuild's
                  credit line ("Rebuilt from <source in Geist Serif> by @maker" 13 Text 3)
     actions      Rebuild, a full-width main `BigButton`; under it one row on Card (radius 10, 48 tall) split in three by the
                  Panel shade: Copy, Download (the Download sheet, BP-02), Lineage; "Compare with
                  the original" as an underlined 13 link under it
     the post     the feed's post, with the thread's own "1 of 3 posts · Show more"
     sections     `PhonePills` "Sections of this build", only the ones with something to show; with Steps alone, no row
     the section  the chosen one, swapped in place
     lower        What you need, Before you send it, Classification, Discussed in OpenBuilds (the
                  page draws the comments and where next after this view)

   A build from before the steps keeps today's phone pieces (the anatomy, the viewer and the timeline) on the Page shade. */

import { RebuildNote } from "@/components/build/RebuildNote";
import { Fragment, useState, type CSSProperties, type ReactNode } from "react";

import { Avatar } from "@/components/brand/Avatar";
import { Button } from "@/components/brand/Button";
import { BigButton, PhoneBottomSheet, PhonePills, PhoneRow } from "@/components/phone";
import { pieceHash } from "@/lib/build/addresses";
import { PANEL_RADIUS, PHONE_MARGIN } from "@/components/shell/chromeSize";
import { useColumnPanels } from "@/components/shell/frameChrome";
import { PostGroup } from "./PostGroup";
import { useSaveAndShare } from "@/components/social/useSaveAndShare";
import { TitleFold } from "./TitleFold";
import { BylineLinks } from "./BylineLinks";
import { creditLine } from "@/lib/build/contributors";
import { mappedHarnesses } from "@/lib/build/harnessMap";
import type { NeedGroup, NeedRow, ReaderStep } from "@/lib/build/readerSteps";
import { DONE } from "@/lib/copy/copy";
import { PageLink as Link } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { scrollBehavior } from "@/lib/theme/motion";
import { hoverFill } from "@/lib/theme/refinedControl";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, SENTIENT } from "@/lib/theme/type";

import type { BuildActionsView, BuildHeroView, BuildStepsView, BuildThreadView, ProofDetailView } from "./buildModel";
import { MISSING } from "./buildModel";
import { BeforeYouSendPanel } from "./BeforeYouSend";
import { NEED_TILE_PHONE, NeedIcon, NeedName, NeedToUse, needKey, needKinds, needLine, noteGroupOf } from "./needIcon";
import { ReaderSelectionProvider, rowLit, useSharedSelection } from "./readerSelection";
import { MakeThis } from "@/components/build/make/MakeThis";
import { PICK_ROW_LIT, PICK_ROW_PAD, PICK_ROW_RADIUS } from "../compose/detailsRecipes";
import { DetailsGroup, StepsList, copyTextOf, needDomId, stepDomId } from "./BuildSteps";
import { AnatomyPanel, DOWNLOAD_COPY, HEAD_ACTIONS_COPY, MadeFromLines, TimelinePanel, Viewer, selectedPart, useAnnouncer, useConfirmed, type BuildViewProps } from "./BuildView";

/* ── type ── */

const type = (px: number, weight: 400 | 500 | 600, color: string, lineHeight: string, extra: CSSProperties = {}): CSSProperties => ({
  fontFamily: FIGTREE,
  fontSize: px,
  fontWeight: weight,
  lineHeight,
  color,
  ...extra,
});

const ellipsis: CSSProperties = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

/** The side margin every block on the page keeps. */
const side: CSSProperties = { paddingLeft: PHONE_MARGIN, paddingRight: PHONE_MARGIN };

/** A Panel module on the Page shade: radius 12, padding 16, margin 0 16. A shade, never a line. */
const panelModule: CSSProperties = { margin: `0 ${PHONE_MARGIN}px`, padding: 16, borderRadius: PANEL_RADIUS, background: t.surface, display: "flex", flexDirection: "column", gap: 10, minWidth: 0, boxSizing: "border-box" };

/** A section head that states the fact: 20/24 600 (tracking -0.01em), padding 20 16 8, and something small at its right. */
export function PhoneFact({ id, children, right }: { id?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 12, padding: `20px ${PHONE_MARGIN}px 8px` }}>
      <h2 id={id} style={{ ...type(20, 600, t.text, "24px", { letterSpacing: "-0.01em" }), flex: 1, minWidth: 0, margin: 0 }}>
        {children}
      </h2>
      {right}
    </div>
  );
}

/* ── the head ── */

function PhoneHead({ hero, thread }: { hero: BuildHeroView; thread?: BuildThreadView | null }) {
  const { maker } = hero;
  const handle = (maker?.handle ?? "").trim();
  const name = (maker?.name ?? "").trim() || handle;
  const published = thread?.published;
  const withLine = (maker?.contributors?.length ?? 0) > 0 ? creditLine("", maker?.contributors ?? []).trim() : "";
  const follow = thread?.follow;
  const profileHref = handle ? `/profile/${encodeURIComponent(handle)}` : null;
  const meta = [handle ? `@${handle}` : null, published ? `posted ${published}` : null, withLine || null].filter(Boolean).join(" · ");
  return (
    <div data-testid="build-phone-head" style={{ display: "flex", flexDirection: "column", gap: 4, padding: `4px ${PHONE_MARGIN}px 0`, minWidth: 0 }}>
      <TitleFold title={hero.title} phone titleStyle={{ margin: 0, fontFamily: SENTIENT, fontSize: 26, fontWeight: 400, lineHeight: "30px", letterSpacing: "-0.02em", color: t.text }}>
      {name || meta ? (
        <div data-testid="build-author-row" style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 44, minWidth: 0, whiteSpace: "nowrap" }}>
          {maker ? <Avatar size={20} userId={maker.userId} name={name || "Builder"} src={maker.avatarUrl} /> : null}
          {name ? (
            profileHref ? (
              <Link to={profileHref} data-testid="build-author-name" style={{ ...type(15, 600, t.text, "20px"), textDecoration: "none", flex: "0 100 auto", minWidth: 0, ...ellipsis }}>
                {name}
              </Link>
            ) : (
              <span data-testid="build-author-name" style={{ ...type(15, 600, t.text, "20px"), flex: "0 100 auto", minWidth: 0, ...ellipsis }}>
                {name}
              </span>
            )
          ) : null}
          {meta ? <span style={{ ...type(15, 400, t.label, "20px"), flex: "0 1 auto", minWidth: 0, ...ellipsis }}>{meta}</span> : null}
          {follow ? (
            <Button data-testid="build-follow" variant="secondary" size={32} fontSize={13} data-hit="" disabled={follow.busy} onClick={follow.onToggle} style={{ marginLeft: "auto", flexShrink: 0 }}>
              {follow.following ? "Following" : "Follow"}
            </Button>
          ) : null}
        </div>
      ) : null}
      {/* CN-02 H2, H22: the byline's second line: its links, in the meta's type. The credit is the Rebuilt from link, said once. */}
      <BylineLinks links={hero.links} phone style={type(15, 400, t.label, "20px")} />
      <MadeFromLines composed={hero.composed} copiedFrom={hero.copiedFrom} />
      {hero.summary ? (
        <p data-testid="build-summary" title={hero.summary} style={{ ...type(13, 400, t.text2, "16px"), margin: 0, minWidth: 0, ...ellipsis }}>
          {hero.summary}
        </p>
      ) : null}
      {/* Without a post the outcome is the only words about the build: it stays, under the summary. */}
      {!thread && hero.outcome ? <p style={{ ...type(15, 400, t.text2, "20px"), margin: 0 }}>{hero.outcome}</p> : null}
      <RebuildNote note={hero.note} line={hero.delta} testId="build-rebuild-own" />
      </TitleFold>
    </div>
  );
}

/* ── the actions ── */

/** One third of the row on Card: 48 tall, 13/500, a button or a link. */
function RowCell({ label, onClick, to, testId, haspopup }: { label: string; onClick?: () => void; to?: string; testId: string; haspopup?: "dialog" }) {
  const { state, handlers } = useInteractive<HTMLButtonElement & HTMLAnchorElement>();
  const style: CSSProperties = {
    appearance: "none",
    border: 0,
    margin: 0,
    padding: "0 8px",
    height: 48,
    minWidth: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: state.hovered ? hoverFill(t.module) : t.module,
    ...type(13, 500, t.text, "16px"),
    textDecoration: "none",
    whiteSpace: "nowrap",
    cursor: "pointer",
    ...ring(state.focusVisible),
  };
  if (to) {
    return (
      <Link to={to} data-testid={testId} {...handlers} style={style}>
        {label}
      </Link>
    );
  }
  return (
    <button type="button" data-testid={testId} aria-haspopup={haspopup} onClick={onClick} {...handlers} style={style}>
      {label}
    </button>
  );
}

/** The Download sheet: the build for an AI (.md) first, the build file to import, then, with a setup, the setup as a folder, "Rebuild in" and one row per harness. Each does what the desktop menu does. */
function DownloadSheet({ open, onOpenChange, onBuild, onImport, onSetup }: { open: boolean; onOpenChange: (open: boolean) => void; onBuild: () => void; onImport: () => void; onSetup?: (harness?: string) => void }) {
  const choose = (run: () => void) => () => {
    onOpenChange(false);
    run();
  };
  return (
    <PhoneBottomSheet open={open} onOpenChange={onOpenChange} title="Download" data-testid="build-download-sheet">
      <div role="group" aria-label="Download" style={{ display: "flex", flexDirection: "column", paddingBottom: 8 }}>
        <PhoneRow title={DOWNLOAD_COPY.build} lead={{ kind: "icon", icon: "download" }} onSelect={choose(onBuild)} />
        <PhoneRow title={DOWNLOAD_COPY.import} lead={{ kind: "icon", icon: "download" }} onSelect={choose(onImport)} />
        {onSetup ? (
          <>
            <PhoneRow title={DOWNLOAD_COPY.setup} lead={{ kind: "icon", icon: "sources" }} onSelect={choose(() => onSetup())} />
            <p style={{ ...type(13, 400, t.label, "16px"), margin: 0, padding: `12px ${PHONE_MARGIN}px 4px` }}>{DOWNLOAD_COPY.rebuildIn}</p>
            {/* Claude Code is the folder's own layout, as the desktop menu's "The setup, as a folder". */}
            {mappedHarnesses().map((entry) => (
              <PhoneRow key={entry.harness} title={entry.name} line="Harness" onSelect={choose(() => (entry.harness === "claude-code" ? onSetup() : onSetup(entry.harness)))} />
            ))}
          </>
        ) : null}
      </div>
    </PhoneBottomSheet>
  );
}

/** BP-01: Save and Share, two cells of the row, through the hook the engagement row uses. */
function PhoneSaveShare({ saveShare }: { saveShare: NonNullable<BuildActionsView["saveShare"]> }) {
  const { saved, busy, toggleSave, share } = useSaveAndShare(saveShare.build, saveShare.saved);
  return (
    <>
      <RowCell label={saved ? HEAD_ACTIONS_COPY.saved : HEAD_ACTIONS_COPY.save} testId="build-save" onClick={() => void (busy ? undefined : toggleSave())} />
      <RowCell label={HEAD_ACTIONS_COPY.share} testId="build-share" onClick={() => void share()} />
    </>
  );
}

function PhoneActions({ actions, announce }: { actions: BuildActionsView; announce: (text: string) => void }) {
  const [, confirmCopied] = useConfirmed();
  const [downloading, setDownloading] = useState(false);
  const copy = async () => {
    if (await actions.onCopy()) {
      confirmCopied();
      announce(DONE.copied);
    }
  };
  return (
    <div data-testid="build-action-dock" role="group" aria-label={HEAD_ACTIONS_COPY.group} style={{ display: "flex", flexDirection: "column", gap: 8, padding: `12px ${PHONE_MARGIN}px 0` }}>
      <BigButton main full data-testid="build-rebuild" onClick={actions.onRebuild}>
        {HEAD_ACTIONS_COPY.rebuild}
      </BigButton>
      {/* One row on Card, the Panel shade showing between its parts: a shade, never a line. The columns are counted from the cells shown. */}
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${2 + (actions.saveShare ? 2 : 0) + (actions.lineageTo ? 1 : 0)}, minmax(0, 1fr))`, gap: 2, borderRadius: 10, overflow: "hidden", background: t.surface }}>
        <RowCell label={HEAD_ACTIONS_COPY.copy} testId="build-copy-for-ai" onClick={() => void copy()} />
        <RowCell label={HEAD_ACTIONS_COPY.download} testId="build-download" haspopup="dialog" onClick={() => setDownloading(true)} />
        {actions.saveShare ? <PhoneSaveShare saveShare={actions.saveShare} /> : null}
        {actions.lineageTo ? <RowCell label={HEAD_ACTIONS_COPY.lineage} testId="build-lineage" to={actions.lineageTo} /> : null}
      </div>
      {actions.compareTo ? (
        <Link
          to={actions.compareTo}
          data-testid="build-compare"
          style={{ ...type(13, 400, t.text2, "16px"), alignSelf: "flex-start", display: "inline-flex", alignItems: "center", minHeight: 44, textDecoration: "underline", textUnderlineOffset: 3 }}
        >
          {HEAD_ACTIONS_COPY.compare}
        </Link>
      ) : null}
      <DownloadSheet open={downloading} onOpenChange={setDownloading} onBuild={actions.onDownload} onImport={actions.onDownloadImport} onSetup={actions.onDownloadSetup} />
    </div>
  );
}

/* ── the post ── */

/** Between the actions and the post under them. */
const HERO_GAP = 16;

function PhonePost({ thread, maker }: { thread: BuildThreadView; maker?: string }) {
  /* BP-01: no icon row: Save and Share are in the action row, and the comments are at the foot of the page. */
  return thread.posts.length > 0 ? <PostGroup thread={thread} phone gap={HERO_GAP} side={PHONE_MARGIN} maker={maker} /> : null;
}

/* ── What you need ── */

function SmallDownload({ href, name }: { href: string; name: string }) {
  return (
    <Button variant="secondary" size={44} fontSize={13} href={href} aria-label={`Download ${name}`} {...{ download: name }}>
      Download
    </Button>
  );
}

/** Every step, its sub-steps flattened in, by id: an Other parts row that is an agent or a team offers "Copy the agent" or "Copy the team". */
function findStep(steps: readonly ReaderStep[], id: string): ReaderStep | undefined {
  for (const entry of steps) {
    if (entry.step.id === id) return entry;
    const inner = findStep(entry.children, id);
    if (inner) return inner;
  }
  return undefined;
}

function PhoneNeed({ steps, details, announce }: { steps: BuildStepsView; details: readonly ProofDetailView[]; announce: (text: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const shared = useSharedSelection();
  const row = open ? steps.need.flatMap((group) => group.rows).find((candidate) => candidate.id === open) : undefined;
  const entry = open ? findStep(steps.steps, open) : undefined;
  const container = entry && (entry.step.kind === "agent" || entry.step.kind === "team") ? entry : undefined;
  const firstResult = details.find((detail) => detail.label === "First result" && detail.value !== MISSING);
  const rest = details.filter((detail) => detail.value !== MISSING && detail.label !== "Made with" && detail.label !== "First result");
  const groups = steps.need.filter((group) => group.rows.length > 0);
  /* BP-05 Part 1: Tools and models and Files by kind, then the other groups in the same head style. "Made with" goes: it
     repeats the harnesses as stored ids. */
  const kinds = needKinds(groups.filter((group) => group.key === "tools" || group.key === "files").flatMap((group) => group.rows));
  const noteUnder = noteGroupOf(kinds);
  const notes = groups.flatMap((group) => (group.note ? [group.note] : []));
  const others = groups.filter((group) => group.key !== "tools" && group.key !== "files").map((group) => ({ key: group.key as string, name: group.label, rows: group.rows }));
  const sections = [...kinds, ...others];
  if (!firstResult && groups.length === 0 && rest.length === 0) return null;
  const ruled = (index: number) => (index > 0 || firstResult ? { borderTop: `1px solid ${t.control}`, marginTop: 8 } : {});
  return (
    <section data-testid="build-need" aria-labelledby="build-need-heading" style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
      <PhoneFact id="build-need-heading">What you need</PhoneFact>
      <div style={{ ...panelModule, padding: "4px 0 8px" }}>
        {firstResult ? (
          <div style={{ display: "flex", alignItems: "baseline", gap: 12, minWidth: 0, padding: "12px 16px 4px" }}>
            <span style={{ ...type(13, 400, t.label, "16px"), flexShrink: 0 }}>{firstResult.label}</span>
            <span style={{ ...type(13, 400, t.text, "16px"), minWidth: 0, overflowWrap: "anywhere" }}>{firstResult.value}</span>
          </div>
        ) : null}
        {sections.map((group, index) => (
          <section key={group.key} aria-label={group.name} data-testid={index < kinds.length ? "need-kind" : undefined} style={{ display: "flex", flexDirection: "column", ...ruled(index) }}>
            <p style={{ ...type(13, 500, t.text2, "16px"), margin: 0, padding: "16px 16px 4px" }}>{group.name}</p>
            {group.rows.map((needRow, rowIndex) => {
              const file = needRow.kind === "file";
              const line = needLine(needRow);
              const key = `${needRow.kind ?? group.key}:${needRow.title}:${rowIndex}`;
              const lead = needRow.kind ? { kind: "avatar" as const, node: <NeedIcon row={needRow} size={NEED_TILE_PHONE} /> } : undefined;
              if (!needRow.kind && needRow.id) {
                const id = needRow.id;
                return (
                  <div key={key} id={needDomId(id)} data-testid="need-row">
                    <PhoneRow title={needRow.title} line={line || undefined} trail={{ kind: "chevron" }} onSelect={() => setOpen(id)} />
                  </div>
                );
              }
              /* BP-06 Part 2: a row with steps picks them, as on a computer; its Download stands beside the button, never in it. */
              const pickKey = needKey(needRow);
              const lit = rowLit(shared, pickKey, needRow.ids);
              const pickable = Boolean(shared && needRow.ids && needRow.ids.length > 0);
              const download = file && needRow.download ? <SmallDownload href={needRow.download} name={needRow.title} /> : null;
              return (
                <Fragment key={key}>
                <div id={needRow.pieceId ? needDomId(needRow.pieceId) : undefined} data-testid="need-row" data-lit={lit || undefined} style={{ display: "flex", alignItems: "center", minWidth: 0, margin: `0 ${PICK_ROW_PAD}px`, borderRadius: PICK_ROW_RADIUS, ...(lit ? PICK_ROW_LIT : null) }}>
                  <div style={{ flexGrow: 1, minWidth: 0, marginLeft: -PICK_ROW_PAD, marginRight: download ? 0 : -PICK_ROW_PAD }}>
                    <PhoneRow
                      title={<NeedName row={needRow} />}
                      line={[line, needRow.kind ? undefined : needRow.extra].filter(Boolean).join(" · ") || undefined}
                      lead={lead}
                      onSelect={pickable ? () => shared?.setPick(shared.pick === pickKey ? null : pickKey) : undefined}
                      to={needRow.kind === "workflow" && needRow.pieceId ? pieceHash({ kind: "node", id: needRow.pieceId }) : !pickable && file && needRow.steps?.length ? pieceHash({ kind: "node", id: needRow.steps[0].id }) : undefined}
                      aria-pressed={pickable ? shared?.pick === pickKey : undefined}
                    />
                  </div>
                  {download ? <span style={{ flexShrink: 0, display: "inline-flex", paddingRight: PHONE_MARGIN - PICK_ROW_PAD }}>{download}</span> : null}
                </div>
                <NeedToUse row={needRow} pad="4px 16px 8px" />
                </Fragment>
              );
            })}
            {group.key === noteUnder
              ? notes.map((note) => (
                  <p key={note.title} data-testid="need-note" style={{ ...type(13, 400, t.text2, "18px"), margin: 0, padding: "4px 16px 8px" }}>
                    <span style={{ fontWeight: 500, color: t.text }}>{note.title}</span> {note.line}
                  </p>
                ))
              : null}
          </section>
        ))}
        {rest.length > 0 ? (
          <div style={{ padding: "16px 16px 0", ...ruled(sections.length) }}>
            <DetailsGroup details={rest} />
          </div>
        ) : null}
      </div>
      <PhoneBottomSheet open={Boolean(open)} onOpenChange={(next) => !next && setOpen(null)} title={row?.title ?? "Part"} data-testid="build-part-sheet">
        <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: `0 ${PHONE_MARGIN}px 16px` }}>
          {open ? steps.otherBody(open) : null}
          {container ? (
            <BigButton
              full
              onClick={async () => {
                if (await steps.onCopy(copyTextOf(container))) announce(DONE.copied);
              }}
            >
              {container.step.kind === "team" ? "Copy the team" : "Copy the agent"}
            </BigButton>
          ) : null}
        </div>
      </PhoneBottomSheet>
    </section>
  );
}

/* ── the view ── */

export function PhoneBuild(props: BuildViewProps) {
  const { hero, actions, proof, anatomy, viewer, timeline, steps } = props;
  const { announce, region } = useAnnouncer();
  useColumnPanels(true);
  const manyTabs = viewer.tabs.length > 1;
  const onSteps = viewer.tab === "anatomy";

  const section: ReactNode = steps ? (
    onSteps ? (
      <StepsList view={steps} phone announce={announce} titled={!manyTabs} />
    ) : (
      viewer.content
    )
  ) : (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <AnatomyPanel anatomy={anatomy} phone onSelect={anatomy.onSelect} />
      <Viewer viewer={viewer} part={selectedPart(anatomy)} phone announce={announce} />
      <TimelinePanel timeline={timeline} phone onPlay={timeline.onPlay} />
    </div>
  );

  /* BP-06 Part 2: the phone picks too. A tap on a step still opens its window (CS Decision 7); the step stays picked behind it. */
  return (
    <ReaderSelectionProvider>
    <div data-testid="build-view" data-viewport="mobile" style={{ display: "flex", flexDirection: "column", lineHeight: "normal", minWidth: 0, paddingBottom: 24 }}>
      <section data-testid="build-hero" data-hero={hero.thread ? "thread" : undefined} aria-label="The build" style={{ display: "flex", flexDirection: "column", gap: HERO_GAP, minWidth: 0 }}>
        <div data-testid="build-title-block" style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
          <PhoneHead hero={hero} thread={hero.thread} />
          <PhoneActions actions={actions} announce={announce} />
        </div>
        {hero.thread ? <PhonePost thread={hero.thread} maker={hero.maker?.name} /> : null}
        {/* RE-13: here, and not over What you need, which is under every step. */}
        {steps?.make ? <div style={side}><MakeThis make={steps.make} phone /></div> : null}
      </section>

      <div data-testid="build-steps-panel" style={{ display: "flex", flexDirection: "column", minWidth: 0, paddingTop: manyTabs ? 8 : 20 }}>
        {manyTabs ? (
          <PhonePills
            label="Sections of this build"
            pills={viewer.tabs}
            value={viewer.tab}
            onChange={viewer.onTabChange}
            tabs={{ idOf: (value) => `build-tab-${value}`, controls: "build-tabpanel" }}
          />
        ) : null}
        <div role={manyTabs ? "tabpanel" : undefined} id="build-tabpanel" aria-labelledby={manyTabs ? `build-tab-${viewer.tab}` : undefined} style={{ ...side, paddingTop: manyTabs ? 8 : 0, minWidth: 0 }}>
          {section}
        </div>
      </div>

      {steps ? (
        <>
          <PhoneNeed steps={steps} details={proof.details} announce={announce} />
          <PhoneBeforeYouSend steps={steps} />
        </>
      ) : (
        <div style={{ ...side, paddingTop: 20 }}>
          <DetailsGroup details={proof.details} />
        </div>
      )}
      {props.classification}
      {props.discussed}
      {region}
    </div>
    </ReaderSelectionProvider>
  );
}

function PhoneBeforeYouSend({ steps }: { steps: BuildStepsView }) {
  return (
    <BeforeYouSendPanel
      phone
      steps={steps.steps}
      onSelect={(id) => document.getElementById(stepDomId(id))?.scrollIntoView?.({ behavior: scrollBehavior(), block: "start" })}
    />
  );
}

export default PhoneBuild;
