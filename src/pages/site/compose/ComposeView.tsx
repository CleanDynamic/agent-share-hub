/* UI-P47 / UI-P48 — the composer: the frame, Media, Text, Prompts, Your
   sessions, Made with, More details and Publish.

   PURE. Props in, markup out: no fetching, no `useAuth()`, no router hooks but
   `Link`. `ComposePage` supplies the build and the writes; the dev compare page
   supplies a fixture. The viewport is read here (768px) so both behave alike.

   ONE SIMPLE PAGE FOR ORDINARY DRAFTS. Every panel is flat — a place you work
   in is not a thing on display — so nothing on this page has `--glass` or a
   blur. Publish is the page's one primary; the header's "New build" draws as
   secondary here (SiteHeader reads the route).

   THE DROP ZONE IS A MOUSE'S SHORTCUT. On a phone there is no dropping, so the
   dashed box itself is the button that opens the file picker.

   TWO TRACKS ON DESKTOP: Media, Text, Prompts, Made with and More details on
   the left; Your sessions on the right (340), sticky under the header. In one
   column (a phone, and 768 to 1023) Your sessions follows Prompts, is not
   sticky, and More details stays last.

   DENSER SINCE UI-P58. No board draws the composer, so every size its files
   set is the old value through the density table
   (`design/prompts/README-density.md`), the workspace rule unchanged (flat
   panels, no glass). Two floors hold on a phone: a control that was 44 or
   taller stays 44 (the title field, the chips, the switches, the phone-only
   hit areas), and a field's text stays 16px (iOS zoom). Coupled values are
   not split: a hit area's padding and its negative margin, and the switch's
   track and knob, keep their sizes. The brand pieces (Button, IconButton,
   Panel, display()) take the drawn size and map it themselves. */

import { Image as ImageIcon } from "lucide-react";
import { useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { EditorLoadState } from "./EditorLoadState";

import { Button } from "@/components/brand/Button";
import { Panel, PanelHead } from "@/components/brand/Panel";
import { LoadingRegion, Skeleton } from "@/components/brand/Skeleton";
import type { CrumbNote } from "@/components/shell/breadcrumbTrail";
import { useFinePointer, useIsPhone, useWidthTier } from "@/components/shell/useMinWidth";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE, display, textStep } from "@/lib/theme/type";

import { Field, TextButton } from "./composeControls";
import { SaveLine } from "./SaveLine";
import { fieldBase, useRing } from "./composeFields";
import { DESCRIPTION_MAX, isUntitled, PUBLISH_WORDS, UNTITLED, type MadeWithChip, type PublishKey, type SaveState } from "./composeModel";
import { PUBLISH_NEED_ANCHOR } from "@/lib/build/publishCheck";
import type { SuggestionsFrom } from "@/lib/build/suggestionsFrom";
import { MadeWithLine } from "./MadeWithLine";
import { MoreDetails, type ComposeDetailKey, type ComposeDetails } from "./MoreDetails";
import { PromptsPanel, type ComposePromptRow, type PromptFocus } from "./PromptsPanel";
import { SessionsPanel, type ComposeSession } from "./SessionsPanel";
import { space, size } from "@/lib/theme/space";

/** CS-16: the line once a build is posted, as SandboxView words it. */
const COMPOSE_VIEW_COPY = { posted: "Posted. It is in the Gallery now." } as const;

export type { ComposeDetailKey, ComposeDetails } from "./MoreDetails";
export type { ComposePromptRow, PromptFocus } from "./PromptsPanel";
export type { ComposeSession, ComposeSessionPrompt } from "./SessionsPanel";

/* ── the view's props ── */

export type ComposeStatus = "loading" | "error" | "notFound" | "ready";

export interface ComposeCover {
  /** The picture's address once it is signed; null while it is on its way. */
  url: string | null;
  kind: "image" | "video";
}

export interface ComposePublished {
  slug: string;
  /** CN-12: the handle of the builder told that their build was rebuilt; null when nobody was. */
  told?: string | null;
}

export interface ComposeViewProps {
  /** CM-06 Part 4: "Replying to '<post title>'" when the build is made in reply to a post. */
  answering?: CrumbNote | null;
  fit?: "board" | "content";
  status: ComposeStatus;
  onRetry: () => void;

  title: string;
  onTitle: (value: string) => void;
  /** UX-01 P2: the line under the title field when a live build's title was refused. */
  titleError?: string | null;
  /** UX-01 P2: the build is published or in the Gallery, so its title cannot be left empty. */
  titleLive?: boolean;
  description: string;
  onDescription: (value: string) => void;
  /** The "Who it's for" input's text, as typed. */
  audience: string;
  onAudience: (value: string) => void;
  /** The gallery's existing audiences, for the datalist. */
  audienceOptions: readonly string[];

  save: SaveState;
  onRetrySave: () => void;
  /** CA-23: when the last write landed, and the writes waiting for a connection. */
  lastSavedAt?: Date | null;
  pendingWrites?: number;
  /** What posting still needs, in order: a title, a step. Each is one line under the Post button, linked to where it is fixed. */
  missing: readonly PublishKey[];

  /** On /compose/new: the text link to the paste-a-transcript and repo intake. */
  intakeHref?: string | null;
  /** The draft's slug once it exists: Preview is disabled until then. */
  slug: string | null;
  published: ComposePublished | null;
  publishing: boolean;
  onPublish: (options?: { reply?: boolean }) => void;

  cover: ComposeCover | null;
  /** 0 to 1 while a file is going up; null otherwise. */
  adding: number | null;
  mediaError: string | null;
  /** The image and video mime types the picker accepts. */
  accept: readonly string[];
  /** One or more files: dropped, or chosen. The page adds or replaces. */
  onFiles: (files: File[]) => void;
  onRemoveCover: () => void;

  /* ── UI-P48: Prompts ── */
  prompts: readonly ComposePromptRow[];
  /** The prompt field to focus: the one "write one" just made. */
  focusPrompt: PromptFocus | null;
  onPromptText: (key: string, text: string) => void;
  onMovePrompt: (key: string, direction: -1 | 1) => void;
  onRemovePrompt: (key: string) => void;
  onWritePrompt: () => void;
  /** A session prompt dropped on Prompts: its `text/plain`, "{importId}:{ordinal}". */
  onDropPrompt: (data: string) => void;

  /* ── UI-P48: Your sessions ── */
  sessionsStatus: "loading" | "error" | "ready";
  onRetrySessions: () => void;
  /** Every session on the account, newest first: the library, not this build's alone. */
  sessions: readonly ComposeSession[];
  /** Which sections are open: the page loads their prompts. */
  onSessionsOpen: (ids: readonly string[]) => void;
  onRetrySessionPrompts: (sessionId: string) => void;
  onAddSessionPrompt: (sessionId: string, ordinal: number) => void;
  onSetSessionModel: (sessionId: string, model: string) => void;

  /* ── UI-P48: Made with ── */
  madeWith: readonly MadeWithChip[];
  onToggleMadeWith: (chip: MadeWithChip, on: boolean) => void;
  onAddMadeWith: (name: string) => void;

  /* ── UI-P48: More details ── */
  details: ComposeDetails;
  onDetail: (key: ComposeDetailKey, value: string) => void;
  /** UX-07 P6: Others can start topics from this build. Absent: the setting is not offered. */
  onTopicSourceSwitch?: (on: boolean) => void;
  /** RE-16: who can suggest an edit of a step. */
  onSuggestionsFrom?: (from: SuggestionsFrom) => void;
}

/* ── shared pieces ── */

/** A link drawn as a button of the same size and type, for Preview. */
function LinkButton({ to, size, fontSize, variant, children }: { to: string | null; size: 42 | 48; fontSize: typeof textStep.body; variant: "secondary" | "ghost"; children: ReactNode }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  const common: CSSProperties = {
    height: size,
    padding: "0 10px",
    borderRadius: r.control,
    boxSizing: "border-box",
    fontFamily: FIGTREE,
    fontSize,
    fontWeight: 500,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    textDecoration: "none",
    border: variant === "secondary" ? `1px solid ${t.line}` : "1px solid transparent",
    background: variant === "secondary" ? t.glass2 : "transparent",
    color: variant === "secondary" ? t.text : t.text2,
    whiteSpace: "nowrap",
  };
  if (!to) {
    return (
      <span aria-disabled="true" style={{ ...common, opacity: 0.5, cursor: "not-allowed" }}>
        {children}
      </span>
    );
  }
  return (
    <Link to={to} {...handlers} style={{ ...common, ...ring(state.focusVisible) }}>
      {children}
    </Link>
  );
}

/* ── Media ── */

export function MediaPanel({
  phone,
  cover,
  adding,
  mediaError,
  accept,
  onFiles,
  onRemoveCover,
  heading = "Media",
}: Pick<ComposeViewProps, "cover" | "adding" | "mediaError" | "accept" | "onFiles" | "onRemoveCover"> & { phone: boolean; heading?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const pick = () => input.current?.click();
  const busy = adding !== null;

  const carriesFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files");
  const dropHandlers = {
    onDragEnter: (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setOver(true);
    },
    onDragOver: (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setOver(false);
      const files = Array.from(event.dataTransfer.files);
      if (files.length > 0 && !busy) onFiles(files);
    },
  };

  const pct = Math.round((adding ?? 0) * 100);

  return (
    <Panel surface="flat" padding={phone ? "16px" : "24px"}>
      <PanelHead title={heading} subtitle="What people see first in the Gallery." headingLevel={2} />
      <input
        ref={input}
        type="file"
        accept={accept.join(",")}
        hidden
        data-testid="compose-file"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length > 0) onFiles(files);
        }}
      />

      <div style={{ marginTop: 12 }}>
        {cover ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            <div style={{ aspectRatio: "16 / 9", borderRadius: r.media, overflow: "hidden", background: t.recess }}>
              {cover.url === null ? null : cover.kind === "video" ? (
                <video src={cover.url} controls muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              ) : (
                <img src={cover.url} alt="Cover" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              )}
            </div>
            {busy ? (
              <Adding pct={pct} />
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ flexGrow: 1, fontFamily: FIGTREE, fontSize: textStep.meta, color: t.text2 }}>Cover</span>
                <TextButton onClick={pick}>Replace</TextButton>
                <TextButton onClick={onRemoveCover}>Remove</TextButton>
              </div>
            )}
          </div>
        ) : busy ? (
          <div
            style={{
              aspectRatio: "16 / 9",
              borderRadius: r.media,
              border: `1.5px dashed ${t.line}`,
              background: t.recess,
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 17,
            }}
          >
            <div style={{ width: "100%", maxWidth: 360 }}>
              <Adding pct={pct} />
            </div>
          </div>
        ) : (
          <div
            data-testid="compose-dropzone"
            data-over={over ? "true" : undefined}
            {...dropHandlers}
            /* G25 (nested-interactive): the zone is a named drop target, not a button: "or browse your files" inside it is the real
               button a keyboard and a screen reader use. A tap anywhere on the zone still opens the picker on a phone. */
            {...(phone ? { role: "group", "aria-label": "Add a screenshot or a short video", onClick: pick } : null)}
            style={{
              aspectRatio: "16 / 9",
              borderRadius: r.media,
              border: `1.5px dashed ${over ? t.evidence : t.line}`,
              background: over ? t.rowHighlight : t.recess,
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              padding: 12,
              textAlign: "center",
              cursor: phone ? "pointer" : "default",
            }}
          >
            <ImageIcon size={28} strokeWidth={1.6} color="var(--text2)" aria-hidden="true" />
            <span style={{ fontFamily: FIGTREE, fontSize: textStep.body, fontWeight: 600, color: t.text }}>
              {phone ? "Add a screenshot or a short video" : "Drop a screenshot or a short video"}
            </span>
            <TextButton
              underline
              onClick={(event) => {
                event.stopPropagation();
                pick();
              }}
            >
              or browse your files
            </TextButton>
          </div>
        )}
        {mediaError ? (
          <p role="alert" style={{ margin: "7px 0 0", fontFamily: FIGTREE, fontSize: textStep.body, color: t.catBreakage }}>
            {mediaError}
          </p>
        ) : null}
      </div>
    </Panel>
  );
}

/** "Adding… 40%": the vocabulary never says "upload". */
function Adding({ pct }: { pct: number }) {
  return (
    <div role="status" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ height: 4, borderRadius: 2, background: t.barBase, overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", background: t.evidence }} />
      </div>
      <span style={{ fontFamily: DM_MONO, fontSize: textStep.meta, color: t.text2 }}>Adding… {pct}%</span>
    </div>
  );
}

/* ── Text ── */

function TextPanel({
  phone,
  title,
  onTitle,
  titleError,
  description,
  onDescription,
  audience,
  onAudience,
  audienceOptions,
}: Pick<ComposeViewProps, "title" | "onTitle" | "titleError" | "description" | "onDescription" | "audience" | "onAudience" | "audienceOptions"> & { phone: boolean }) {
  const titleRing = useRing<HTMLInputElement>();
  const descRing = useRing<HTMLTextAreaElement>();
  const forRing = useRing<HTMLInputElement>();
  return (
    <Panel surface="flat" padding={phone ? "16px" : "24px"}>
      <PanelHead title="Text" subtitle="Shown on your build's card." headingLevel={2} />
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 12 }}>
        <Field id="compose-title" label="Title">
          <input
            id="compose-title"
            type="text"
            value={title}
            placeholder="e.g. Fox poster"
            autoComplete="off"
            onChange={(event) => onTitle(event.target.value)}
            {...titleRing.handlers}
            style={{ ...fieldBase, height: phone ? 44 : 36, padding: "0 10px", fontSize: textStep.section, fontWeight: 600, ...titleRing.style }}
          />
          {titleError ? (
            <p role="alert" data-testid="title-error" style={{ margin: "7px 0 0", fontFamily: FIGTREE, fontSize: textStep.body, color: t.catBreakage }}>
              {titleError}
            </p>
          ) : null}
        </Field>

        <Field
          id="compose-description"
          label="Description"
          right={<span style={{ fontFamily: DM_MONO, fontSize: textStep.meta, color: t.text2 }}>{description.length} / {DESCRIPTION_MAX}</span>}
        >
          <textarea
            id="compose-description"
            rows={3}
            value={description}
            maxLength={DESCRIPTION_MAX}
            placeholder="What does it do, and who is it for? One or two sentences."
            onChange={(event) => onDescription(event.target.value)}
            {...descRing.handlers}
            style={{ ...fieldBase, padding: "9px 10px", fontSize: phone ? 16 : 15, lineHeight: 1.5, resize: "vertical", display: "block", ...descRing.style }}
          />
        </Field>

        <Field id="compose-audience" label="Who it's for" hint="Separate with commas">
          <input
            id="compose-audience"
            type="text"
            list="compose-audience-options"
            value={audience}
            autoComplete="off"
            onChange={(event) => onAudience(event.target.value)}
            {...forRing.handlers}
            style={{ ...fieldBase, height: size.control, padding: `0 ${space[3]}px`, fontSize: phone ? 16 : 14, ...forRing.style }}
          />
          <datalist id="compose-audience-options">
            {audienceOptions.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
        </Field>
      </div>
    </Panel>
  );
}

/* ── states ── */

function Skeletons({ phone }: { phone: boolean }) {
  return (
    <LoadingRegion what="the composer" announce>
      <div style={{ display: "flex", flexDirection: "column", gap: phone ? 9 : 12 }}>
        <Skeleton width={phone ? "70%" : 360} height={phone ? 25 : 33} radius={r.chip} />
        <Panel surface="flat" padding={phone ? "16px" : "24px"}>
          <Skeleton width={120} height={16} />
          <Skeleton height={phone ? 180 : 320} radius={r.media} style={{ marginTop: 12, aspectRatio: "16 / 9" }} />
        </Panel>
        <Panel surface="flat" padding={phone ? "16px" : "24px"}>
          <Skeleton width={120} height={16} />
          <Skeleton height={phone ? 44 : 36} radius={r.control} style={{ marginTop: 12 }} />
        </Panel>
      </div>
    </LoadingRegion>
  );
}


/* ── the view ── */

/** The plain list under Post: one line per missing thing ("Add a title"), each a link to where it is fixed. No number, no bar. */
function MissingLines({ keys }: { keys: readonly PublishKey[] }) {
  return (
    <ul data-testid="publish-missing" style={{ listStyle: "none", margin: "6px 0 0", padding: 0, fontFamily: FIGTREE, fontSize: textStep.meta }}>
      {keys.map((key) => (
        <li key={key} data-testid={`publish-missing-${key}`}>
          <a href={`#${PUBLISH_NEED_ANCHOR[key]}`} style={{ color: t.text2, textDecoration: "underline" }}>
            {PUBLISH_WORDS[key]}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function ComposeView(props: ComposeViewProps) {
  const phone = useIsPhone();
  const tier = useWidthTier();
  const fine = useFinePointer();
  const { status } = props;

  if (status === "loading") return <Skeletons phone={phone} />;
  if (status === "error" || status === "notFound") {
    return (
      <Panel surface="flat" padding={phone ? "16px" : "24px"}>
        <EditorLoadState status={status} onRetry={props.onRetry} />
      </Panel>
    );
  }

  const { title, published, missing, save } = props;
  const untitled = isUntitled(title);
  const needs = missing.length > 0;

  const statusLine = (
    <>
    <p data-testid="compose-status" style={{ margin: "4px 0 0", fontFamily: FIGTREE, fontSize: textStep.meta, color: t.text2 }}>
      {published ? "Posted" : "Draft"}
      <SaveLine save={save} lastSavedAt={props.lastSavedAt} pending={props.pendingWrites} onRetry={props.onRetrySave} />
    </p>
    {props.intakeHref ? (
      <Link to={props.intakeHref} style={{ display: "inline-block", marginTop: 6, fontFamily: FIGTREE, fontSize: textStep.body, color: t.text2 }}>
        Paste a transcript or a repo instead
      </Link>
    ) : null}
    </>
  );

  const publishLabel = published ? "Posted" : props.publishing ? "Posting…" : "Post";
  // The plain check (publishCheck.ts) blocks Post until a title and a step both exist.
  const publishDisabled = Boolean(published) || props.publishing || needs;
  const lines = needs && !published ? <MissingLines keys={missing} /> : null;

  const heading = (
    <h1
      data-testid="compose-heading"
      style={{
        ...display(phone ? 30 : 40, { mobilePageHeading: phone }),
        margin: 0,
        color: untitled ? t.text2 : t.text,
        overflowWrap: "anywhere",
      }}
    >
      {untitled ? UNTITLED : title.trim()}
    </h1>
  );

  const stacked = tier === "stacked";
  const oneColumn = phone || stacked;

  const promptsPanel = (
    <PromptsPanel
      phone={phone}
      fine={fine}
      prompts={props.prompts}
      focus={props.focusPrompt}
      onText={props.onPromptText}
      onMove={props.onMovePrompt}
      onRemove={props.onRemovePrompt}
      onWrite={props.onWritePrompt}
      onDrop={props.onDropPrompt}
    />
  );
  const sessionsPanel = (
    <SessionsPanel
      phone={phone}
      fine={fine}
      sticky={!oneColumn}
      status={props.sessionsStatus}
      onRetry={props.onRetrySessions}
      sessions={props.sessions}
      onOpenChange={props.onSessionsOpen}
      onRetryPrompts={props.onRetrySessionPrompts}
      onAdd={props.onAddSessionPrompt}
      onSetModel={props.onSetSessionModel}
    />
  );
  const madeWithLine = (
    <MadeWithLine
      phone={phone}
      chips={props.madeWith}
      hasSessions={props.madeWith.some((chip) => chip.kind !== "entry")}
      onToggle={props.onToggleMadeWith}
      onAdd={props.onAddMadeWith}
    />
  );
  const moreDetails = <MoreDetails phone={phone} details={props.details} onDetail={props.onDetail} />;

  const body = (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: oneColumn ? "minmax(0, 1fr)" : "minmax(0, 1fr) 340px",
        gap: phone ? 9 : 17,
        alignItems: "start",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: phone ? 9 : 12, minWidth: 0 }}>
        <MediaPanel
          phone={phone}
          cover={props.cover}
          adding={props.adding}
          mediaError={props.mediaError}
          accept={props.accept}
          onFiles={props.onFiles}
          onRemoveCover={props.onRemoveCover}
        />
        <TextPanel
          phone={phone}
          title={props.title}
          onTitle={props.onTitle}
          titleError={props.titleError}
          description={props.description}
          onDescription={props.onDescription}
          audience={props.audience}
          onAudience={props.onAudience}
          audienceOptions={props.audienceOptions}
        />
        <div id="compose-steps">{promptsPanel}</div>
        {oneColumn ? sessionsPanel : null}
        {madeWithLine}
        {moreDetails}
      </div>
      {oneColumn ? null : sessionsPanel}
    </div>
  );

  const banner = published ? (
    <div
      role="status"
      data-testid="compose-published"
      style={{
        padding: "9px 12px",
        borderRadius: 12,
        background: t.evidenceFill,
        color: t.onEvidenceFill,
        fontFamily: FIGTREE,
        fontSize: textStep.body,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "baseline",
        gap: 4,
      }}
    >
      <span>
        {COMPOSE_VIEW_COPY.posted}
      </span>
      <Link to={`/b2/${published.slug}`} style={{ color: "inherit", fontWeight: 600, textDecoration: "underline" }}>
        See it
      </Link>
    </div>
  ) : null;

  if (phone) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
        <div>
          {heading}
          {statusLine}
        </div>
        {banner}
        {body}
        <div
          role="group"
          aria-label="Actions"
          style={{
            position: "sticky",
            bottom: "calc(92px + env(safe-area-inset-bottom))",
            zIndex: 5,
            display: "flex",
            gap: 6,
            padding: 7,
            borderRadius: 16,
            background: t.solid,
            border: `1px solid ${t.line}`,
            boxShadow: t.shadowCard,
            boxSizing: "border-box",
          }}
        >
          <LinkButton to={props.slug ? `/b2/${props.slug}` : null} size={48} fontSize={textStep.body} variant="ghost">
            Preview
          </LinkButton>
          <div style={{ flexGrow: 1 }}>
            <Button size={48} fontSize={textStep.body} fullWidth disabled={publishDisabled} onClick={() => props.onPublish()}>
              {publishLabel}
            </Button>
            {lines}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          {heading}
          {statusLine}
        </div>
        <div style={{ display: "flex", gap: 7, flexShrink: 0 }}>
          <LinkButton to={props.slug ? `/b2/${props.slug}` : null} size={42} fontSize={textStep.body} variant="secondary">
            Preview
          </LinkButton>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <Button size={42} fontSize={textStep.body} disabled={publishDisabled} onClick={() => props.onPublish()}>
              {publishLabel}
            </Button>
            {lines}
          </div>
        </div>
      </div>
      {banner}
      {body}
    </div>
  );
}

export default ComposeView;
