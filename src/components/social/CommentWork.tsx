/* CS-07: what a comment carries, in the comment box and in a posted comment.

   IN THE BOX (`WorkBox`): a quote (the piece as the composer's tile, with × to take it off), a suggested edit (the piece's key text in the
   notepad layer as an input, its model and tool as fields; changes marked against the original, struck words in `t.lit`, added words in
   `t.evidence`), an offer of Rebuild from here where an edit would span more than one piece, or an output (an image, a file or text,
   with the step it came from; files show name, size and kind before upload and are scanned for keys and tokens).

   IN A COMMENT (`WorkTile`, `OutputView`): the quote or suggestion as the tile with its piece menu, "Changed since this comment" when the
   piece no longer matches what the comment kept, and an output under the words. Nothing here reads the database: the page gives
   the directory of pieces and the comment gives its snapshot. */

import { groupChanges, groupChangesLine, NO_GROUP_EDIT, suggestedGroupOf, suggestionChanges, type SuggestedTile } from "@/lib/build/groupSnapshot";
import { outputChoiceLabel } from "@/lib/build/stepGroups";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { Suspense, lazy, useState, type CSSProperties, type MouseEvent } from "react";
import { Link } from "react-router-dom";

import { useOutputViewerGo } from "@/components/build/outputViewer/outputViewerGo";
import { PieceMenu } from "@/components/build/PieceMenu";
import { PieceView as PieceDrawing } from "@/components/build/PieceView";
import { RebuildLink } from "@/components/build/rebuildViewer/RebuildLink";
import { RebuildNote, useRebuildLine } from "@/components/build/RebuildNote";
import { readRebuildReplyTarget } from "@/lib/build/rebuildReply";
import { IMAGE_MAX_BYTES, VIDEO_MAX_BYTES } from "@/lib/media/uploadMedia";
import { formatSize } from "@/lib/build/readerSteps";
import { pieceAddress } from "@/lib/build/addresses";
import { signEntryMedia } from "@/lib/openbuilds/media";
import { isReadableAsText, locateSecrets } from "@/lib/secrets/scan";
import {
  OUTPUT_FILE_MAX_BYTES,
  WORK_COPY,
  changedSince,
  markChanges,
  readSnapshot,
  suggestionChanged,
  type BuildComment,
  type MediaKind,
  type PieceKey,
  type PieceSnapshot,
} from "@/lib/social";
import { fieldStyle, ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { SPACE_COMPACT as SPACE } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { body, label as labelType } from "@/lib/theme/type";
import { QUIET_LINE } from "@/pages/site/compose/tileRecipes";

import { IconAction, TextAction, TextBox, target } from "./commentControls";
import { GroupChangeMarks, GroupEditor } from "./GroupEditor";
import type { PieceDirectory, PieceView } from "./pieces";
import { ChangedSince, PieceGone, MarkedText } from "@/components/build/pieceParts";

/* ── The draft ── */

export type WorkDraft =
  | { kind: "quote"; piece: PieceKey }
  /** SW-03a P1: `added` and `takenOut` are the tiles the commenter adds to the step's group and takes out of it. */
  | { kind: "suggestion"; piece: PieceKey; text: string; model: string; tool: string; added?: SuggestedTile[]; takenOut?: string[] }
  /** The edit would span more than one piece: the box offers Rebuild from here instead of a suggestion. */
  | { kind: "offer"; piece: PieceKey }
  | { kind: "output"; mode: "file" | "text"; file: File | null; text: string; from: string; findings: readonly string[] };

export const emptyOutput = (mode: "file" | "text"): Extract<WorkDraft, { kind: "output" }> => ({ kind: "output", mode, file: null, text: "", from: "", findings: [] });

/** What kind of file it is, as the entries bucket records it. */
export const mediaKindOf = (mime: string): MediaKind => (mime.startsWith("image/") ? "image" : mime.startsWith("video/") ? "video" : "file");

/** The file an output uploads: the chosen file, or the pasted text as a text file. Null when there is nothing yet. */
export function outputFile(draft: Extract<WorkDraft, { kind: "output" }>): File | null {
  if (draft.mode === "file") return draft.file;
  return draft.text.trim() ? new File([draft.text], WORK_COPY.outputTextName, { type: "text/plain" }) : null;
}

/** The most a file of this kind may weigh. */
const limitFor = (kind: MediaKind): number => (kind === "image" ? IMAGE_MAX_BYTES : kind === "video" ? VIDEO_MAX_BYTES : OUTPUT_FILE_MAX_BYTES);

/** The edit's snapshot as posted: the piece with the commenter's text, model and tool, and the piece as it was beside it. */
export function suggestionSnapshot(live: PieceSnapshot, draft: Extract<WorkDraft, { kind: "suggestion" }>): PieceSnapshot {
  /* SW-03a P1: a tile added is stored as a `sent` tile at its place, a tile taken out is absent, and the group as it was is kept. */
  const group = suggestedGroupOf(live, { added: draft.added ?? NO_GROUP_EDIT.added, takenOut: draft.takenOut ?? NO_GROUP_EDIT.takenOut });
  return {
    ...live,
    payload: { ...live.payload, text: draft.text, ...(live.payload.model !== undefined || draft.model ? { model: draft.model || null } : null), ...(live.payload.tool !== undefined || draft.tool ? { tool: draft.tool || null } : null) },
    ...(group.children ? { children: group.children } : null),
    was: { title: live.title, payload: live.payload, ...(group.wasChildren ? { children: group.wasChildren } : null) },
  };
}

/** Has the commenter changed anything a suggestion can change: the words, the model, the tool, or a tile of the group? */
export function suggestionIsChange(live: PieceSnapshot, draft: Extract<WorkDraft, { kind: "suggestion" }>): boolean {
  const edited = suggestionSnapshot(live, draft);
  return suggestionChanged(live, edited) || suggestionChanges(edited).some((change) => change.role !== "instruction");
}

/** The draft as the box opens it for a request. */
export function draftFor(mode: "quote" | "suggest", view: PieceView): WorkDraft {
  if (mode === "quote") return { kind: "quote", piece: view.key };
  if (view.key.kind !== "step") return { kind: "offer", piece: view.key };
  const { text = "", model, tool } = view.snapshot.payload;
  return { kind: "suggestion", piece: view.key, text, model: model ?? "", tool: tool ?? "" };
}

/* ── The notepad input ── */

/** The key text as an input: the notepad layer is its surface (`KeyText` draws the layer; this is the field inside it). */
function NotepadInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const { state, handlers } = useInteractive<HTMLTextAreaElement>();
  return (
    <textarea
      aria-label={label}
      value={value}
      rows={4}
      onChange={(event) => onChange(event.target.value)}
      {...handlers}
      style={{ ...body, display: "block", width: "100%", boxSizing: "border-box", resize: "vertical", background: "transparent", color: t.text, border: "none", padding: 0, margin: 0, borderRadius: 4, ...ring(state.focusVisible) }}
    />
  );
}

/** One small text field with its name beside it: the suggestion's model and tool. */
function ControlField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const { state, handlers } = useInteractive<HTMLInputElement>();
  const phone = useIsPhone();
  return (
    <label style={{ display: "flex", alignItems: "center", gap: SPACE.xs, minWidth: 0 }}>
      <span style={{ ...labelType, color: t.text2, flexShrink: 0 }}>{label}</span>
      <input
        type="text"
        value={value}
        maxLength={120}
        onChange={(event) => onChange(event.target.value)}
        {...handlers}
        style={{ ...fieldStyle(state), ...body, flex: 1, minWidth: 0, minHeight: target(phone), padding: "0 9px" }}
      />
    </label>
  );
}

/* ── In the box ── */

export interface WorkBoxProps {
  draft: WorkDraft;
  directory: PieceDirectory | null;
  build: { id: string; slug: string };
  onChange: (draft: WorkDraft | null) => void;
  phone: boolean;
}

export function WorkBox({ draft, directory, build, onChange, phone }: WorkBoxProps) {
  if (draft.kind === "output") return <OutputBox draft={draft} directory={directory} onChange={onChange} phone={phone} />;

  const view = directory?.get(draft.piece) ?? null;
  const remove = (
    <IconAction label={WORK_COPY.quoteRemove} onPress={() => onChange(null)} phone={phone} testId="work-remove">
      <X size={14} strokeWidth={1.5} aria-hidden />
    </IconAction>
  );

  if (draft.kind === "offer") {
    const to = `/rebuild/${build.slug}#${draft.piece.kind}-${encodeURIComponent(draft.piece.kind === "step" ? draft.piece.id : draft.piece.key)}`;
    return (
      <div data-testid="work-offer" style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: SPACE.xs }}>
        <span style={{ ...body, color: t.text2 }}>{WORK_COPY.spansMore}</span>
        <Link to={to} style={{ ...body, color: t.text, textDecoration: "underline", textUnderlineOffset: 3 }}>
          {WORK_COPY.rebuildHere}
        </Link>
        <IconAction label={WORK_COPY.quoteRemove} onPress={() => onChange(null)} phone={phone} testId="work-remove">
          <X size={14} strokeWidth={1.5} aria-hidden />
        </IconAction>
      </div>
    );
  }

  if (!view) return null;

  if (draft.kind === "quote") {
    return <PieceDrawing testId="work-quote" piece={draft.piece} build={build} saved={view.snapshot} prefer="saved" badge={view.badge} name={view.name} phone={phone} menu={remove} noLink />;
  }

  const edited = suggestionSnapshot(view.snapshot, draft);
  const changed = suggestionIsChange(view.snapshot, draft);
  const hasModel = view.snapshot.payload.model !== undefined && view.snapshot.payload.model !== null;
  const hasTool = view.snapshot.payload.tool !== undefined && view.snapshot.payload.tool !== null;
  return (
    <PieceDrawing
      testId="work-suggestion"
      piece={draft.piece}
      build={build}
      saved={{ ...view.snapshot, payload: { ...view.snapshot.payload, model: undefined, tool: undefined } }}
      prefer="saved"
      badge={view.badge}
      name={view.name}
      mark={WORK_COPY.suggestion}
      phone={phone}
      /* CS-16: a suggestion's tile carries no remove control. */
      menu={null}
      noLink
      editor={<NotepadInput label={`${WORK_COPY.suggestText}, ${view.name}`} value={draft.text} onChange={(text) => onChange({ ...draft, text })} />}
      controls={
        hasModel || hasTool ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: SPACE.xs }}>
            {hasModel ? <ControlField label={WORK_COPY.suggestModel} value={draft.model} onChange={(model) => onChange({ ...draft, model })} /> : null}
            {hasTool ? <ControlField label={WORK_COPY.suggestTool} value={draft.tool} onChange={(tool) => onChange({ ...draft, tool })} /> : null}
          </div>
        ) : null
      }
      note={
        <>
          <p data-testid="work-note" style={QUIET_LINE}>
            {changed ? WORK_COPY.suggestingNote : WORK_COPY.suggestingNoChange}
          </p>
          {changed ? <MarkedText words={markChanges(view.snapshot.payload.text ?? "", edited.payload.text ?? "")} /> : null}
          <GroupEditor draft={draft} view={view} edited={edited} build={build} onChange={onChange} phone={phone} />
        </>
      }
    />
  );
}

/* ── Keys in what is about to be posted (CS-12) ── */

export interface CommentSecret {
  /** "Your comment", "Your suggestion", "The output". */
  where: string;
  /** Masked: "nfp_…4f2a". */
  preview: string;
}

/**
 * Every key in the comment as it stands: its words, a suggestion's edited text, model and tool, an output's pasted text, and (for a
 * file) what was found when it was picked. Post is held while there is any. Pure; the previews are masked.
 */
export function commentSecrets(words: string, work: WorkDraft | null): CommentSecret[] {
  const found = (where: string, text: string): CommentSecret[] => locateSecrets(text).map((hit) => ({ where, preview: hit.preview }));
  const out = found(WORK_COPY.secretWhere.words, words);
  if (work?.kind === "suggestion") out.push(...found(WORK_COPY.secretWhere.suggestion, [work.text, work.model, work.tool].join("\n")));
  if (work?.kind === "output") out.push(...(work.mode === "text" ? found(WORK_COPY.secretWhere.output, work.text) : work.findings.map((preview) => ({ where: WORK_COPY.secretWhere.output, preview }))));
  return out;
}

/** One alert line for each, in the words the Post step uses. */
export function SecretLines({ secrets }: { secrets: readonly CommentSecret[] }) {
  return (
    <>
      {secrets.map((secret, index) => (
        <p key={`${secret.where}-${secret.preview}-${index}`} role="alert" data-testid="work-secret" style={{ ...QUIET_LINE, color: t.text }}>
          {WORK_COPY.secretFound(secret.where, secret.preview)}
        </p>
      ))}
    </>
  );
}

/* ── An output, in the box ── */

/**
 * A file the person picked, as an output draft, or why it was not taken: too big for its kind. Text-like files are read for keys and
 * tokens (CS-12 shares `scanForSecrets`), and the findings are on the draft: Post is held until they are taken out.
 */
export async function pickedOutput(file: File, from: string): Promise<{ draft: Extract<WorkDraft, { kind: "output" }> } | { problem: string }> {
  const kind = mediaKindOf(file.type);
  if (file.size > limitFor(kind)) return { problem: WORK_COPY.tooBig(formatSize(limitFor(kind)) ?? "") };
  const findings = isReadableAsText(file) ? locateSecrets(await file.text()).map((finding) => finding.preview) : [];
  return { draft: { kind: "output", mode: "file", file, text: "", from, findings } };
}

function OutputBox({ draft, directory, onChange, phone }: { draft: Extract<WorkDraft, { kind: "output" }>; directory: PieceDirectory | null; onChange: (draft: WorkDraft | null) => void; phone: boolean }) {
  const { state, handlers } = useInteractive<HTMLSelectElement>();
  const file = draft.mode === "file" ? draft.file : null;
  const remove = (
    <IconAction label={WORK_COPY.removeOutput} onPress={() => onChange(null)} phone={phone} testId="work-remove">
      <X size={14} strokeWidth={1.5} aria-hidden />
    </IconAction>
  );

  return (
    <div data-testid="work-output" style={{ display: "flex", flexDirection: "column", gap: SPACE.xs }}>
      {file ? (
        // Name, size and kind, before anything is uploaded.
        <div data-testid="work-file" style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: SPACE.xs }}>
          <span style={{ ...body, color: t.text, overflowWrap: "anywhere" }}>{file.name}</span>
          <span style={{ ...body, color: t.text2 }}>{[formatSize(file.size), WORK_COPY.fileKind[mediaKindOf(file.type)]].filter(Boolean).join(" · ")}</span>
          {remove}
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "flex-start", gap: SPACE.xs }}>
          <TextBox label={WORK_COPY.outputText} placeholder={WORK_COPY.outputText} value={draft.text} onChange={(text) => onChange({ ...draft, text })} rows={4} maxLength={100_000} />
          {remove}
        </div>
      )}
      {directory && directory.steps.length > 0 ? (
        <label style={{ display: "flex", alignItems: "center", gap: SPACE.xs, minWidth: 0 }}>
          <span style={{ ...labelType, color: t.text2, flexShrink: 0 }}>{WORK_COPY.fromStep}</span>
          <select
            value={draft.from}
            data-testid="work-from"
            onChange={(event) => onChange({ ...draft, from: event.target.value })}
            {...handlers}
            style={{ ...fieldStyle(state), ...body, flex: 1, minWidth: 0, minHeight: target(phone), padding: "0 9px" }}
          >
            <option value="">{WORK_COPY.noStep}</option>
            {directory.steps.map((view) => (
              <option key={view.key.kind === "step" ? view.key.id : view.name} value={view.key.kind === "step" ? view.key.id : ""}>
                {outputChoiceLabel(view)}
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </div>
  );
}

/** SW-03 P2: the output picker's row; SW-03a P4 shares it with the attach picker (`stepGroups.ts`). */
export { outputChoiceLabel } from "@/lib/build/stepGroups";

/** The three ways to attach an output, as text actions beside Post: an image, a file, or pasted text. */
export function OutputActions({ onPick, phone }: { onPick: (how: "image" | "file" | "text") => void; phone: boolean }) {
  return (
    <div data-testid="work-attach" style={{ display: "flex", alignItems: "center", flexWrap: "wrap" }}>
      <TextAction label={WORK_COPY.attachImage} phone={phone} testId="attach-image" onPress={() => onPick("image")} />
      <TextAction label={WORK_COPY.attachFile} phone={phone} testId="attach-file" onPress={() => onPick("file")} />
      <TextAction label={WORK_COPY.attachText} phone={phone} testId="attach-text" onPress={() => onPick("text")} />
    </div>
  );
}

/* ── In a posted comment ── */

/** A quote or a suggestion in a comment: the piece as the comment kept it, with its piece menu, "Suggestion" or "Used", and "Changed since this comment". */
export function WorkTile({ comment, directory, slug, phone }: { comment: BuildComment; directory: PieceDirectory | null; slug: string; phone: boolean }) {
  const snapshot = readSnapshot(comment.snapshot);
  if (!snapshot || (comment.workKind !== "quote" && comment.workKind !== "suggestion")) return null;
  const key: PieceKey | null = comment.nodeId ? { kind: "step", id: comment.nodeId } : comment.sessionKey ? { kind: "session", key: comment.sessionKey } : comment.partKey ? { kind: "part", key: comment.partKey } : null;
  const view = key && directory ? directory.get(key) : null;
  const suggestion = comment.workKind === "suggestion";
  // The piece the comment was made from, to compare with the piece as it is: a suggestion kept it in `was`.
  const state = directory && key ? changedSince(snapshot, view?.snapshot ?? null) : "same";
  /* SW-03 P2: a step's line names what changed in its group, by the snapshot's numbers. */
  const detail = state === "changed" && key?.kind === "step" && view ? groupChangesLine(groupChanges(snapshot, view.snapshot)) : null;
  const name = view?.name ?? (snapshot.title ?? "this piece");
  const marked = suggestion ? markChanges(snapshot.was?.payload.text ?? "", snapshot.payload.text ?? "") : null;
  const to = key ? pieceAddress(slug, key.kind === "step" ? { kind: "node", id: key.id } : { kind: key.kind, id: key.key }) : null;
  const source = (comment.snapshot as { source?: { build_id?: string; build_title?: string | null } } | null)?.source;
  const changes = suggestion ? suggestionChanges(snapshot).filter((change) => change.role !== "instruction") : [];
  const tileMarks = changes.length > 0 ? changes : null;
  return (
    <PieceDrawing
      testId={suggestion ? "comment-suggestion" : "comment-quote"}
      piece={key ?? { kind: "step", id: "" }}
      build={{ id: source?.build_id ?? null, slug, title: source?.build_title ?? null }}
      saved={comment.snapshot}
      prefer="saved"
      badge={view?.badge ?? (snapshot.type === "session" ? "S" : snapshot.type === "part" ? "P" : "·")}
      name={view?.name ?? name}
      mark={suggestion ? (comment.usedAt ? WORK_COPY.used : WORK_COPY.suggestion) : undefined}
      marked={suggestion ? marked : undefined}
      phone={phone}
      opens
      suggestion={suggestion && comment.nodeId ? comment.id : undefined}
      menu={view ? <PieceMenu size={view.size} piece={view.ref} phone={phone} answersCommentId={comment.id} /> : null}
      note={
        tileMarks || state !== "same" ? (
          <>
            {/* SW-03a P1: the tiles a suggestion adds or takes out, with CS-09's marks. */}
            {tileMarks ? <GroupChangeMarks changes={tileMarks} snapshot={snapshot} /> : null}
            {state === "changed" ? <ChangedSince name={name} to={to} detail={detail} /> : state === "gone" ? <PieceGone /> : null}
          </>
        ) : null
      }
    />
  );
}

/**
 * CS-09b: a reply that carries a rebuild, drawn as the rebuild's card: its name as a link, the note (the reply's words) and the first
 * change under it, and the piece menu a rebuild has. Nothing is drawn but the words until the rebuild can be read.
 */
export function RebuildReplyCard({ comment, phone }: { comment: BuildComment; phone: boolean }) {
  const target = useQuery({
    queryKey: ["build", "rebuildReply", comment.id],
    queryFn: () => readRebuildReplyTarget(comment.id),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const found = target.data ?? null;
  const line = useRebuildLine(found?.rebuildId, null);
  if (comment.workKind !== "rebuild") return null;
  return (
    <div data-testid="comment-rebuild" style={{ display: "flex", flexDirection: "column", gap: SPACE.xs, padding: SPACE.sm, border: `1px solid ${t.line}`, borderRadius: 8, background: t.surface, minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: SPACE.xs }}>
        {found ? (
          <RebuildLink opens={found.slug} slug={found.slug} page="build" data-testid="comment-rebuild-link" style={{ ...labelType, color: t.text, fontWeight: 600 }}>
            {found.title}
          </RebuildLink>
        ) : (
          <span style={{ ...labelType, color: t.text2 }}>Rebuild</span>
        )}
        {found ? <PieceMenu size="build" piece={{ id: found.rebuildId, name: found.title }} build={{ id: found.rebuildId, slug: found.slug, title: found.title }} phone={phone} /> : null}
      </div>
      <RebuildNote note={comment.body} line={line} testId="comment-rebuild-note" />
    </div>
  );
}

/** The kind of file and its ending, for a file whose own name was not kept: "File · .pdf". */
const endingOf = (path: string): string => (path.includes(".") ? `.${path.split(".").pop()}` : "");

const OUTPUT_IMAGE: CSSProperties = { display: "block", maxWidth: "100%", maxHeight: 360, borderRadius: 8, objectFit: "contain", alignSelf: "flex-start" };

/** The output is its own button, with no box of its own. */
const OUTPUT_PRESS: CSSProperties = { appearance: "none", border: 0, margin: 0, padding: 0, background: "none", alignSelf: "flex-start", textAlign: "left", cursor: "pointer", borderRadius: 8 };
const BuildOutputViewer = lazy(() => import("@/components/build/outputViewer/BuildOutputViewer"));

/** An output under the comment's words, with "from Step 6 · Deploy" when a step was picked. VW-03: a press opens it in the output viewer; a video keeps its own controls, so its name under it is what is pressed. */
export function OutputView({ comment, directory, slug }: { comment: BuildComment; directory: PieceDirectory | null; slug: string }) {
  const inViewer = useOutputViewerGo();
  const [open, setOpen] = useState<HTMLElement | null>(null);
  const press = (event: MouseEvent<HTMLButtonElement>) => {
    if (!inViewer?.(slug, comment)) setOpen(event.currentTarget);
  };
  const path = comment.mediaPath ?? "";
  const kind = comment.mediaKind ?? "file";
  const signed = useQuery({
    queryKey: ["comment-output", path],
    queryFn: async () => (await signEntryMedia([{ path, mediaKind: kind }])).get(path) ?? null,
    enabled: Boolean(path),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
  if (!path) return null;
  const from = comment.nodeId && directory ? directory.get({ kind: "step", id: comment.nodeId }) : null;
  const url = signed.data ?? null;
  const name = `${WORK_COPY.fileKind[kind]}${endingOf(path) ? ` · ${endingOf(path)}` : ""}`;
  return (
    <div data-testid="comment-output" style={{ display: "flex", flexDirection: "column", gap: SPACE.xs, minWidth: 0 }}>
      {kind === "image" && url ? (
        <button type="button" onClick={press} aria-label={name} style={{ ...OUTPUT_PRESS, maxWidth: "100%" }}>
          <img src={url} alt="" data-testid="comment-output-image" style={OUTPUT_IMAGE} />
        </button>
      ) : null}
      {kind === "video" && url ? <video src={url} controls aria-label={name} style={OUTPUT_IMAGE} /> : null}
      {kind !== "image" || !url ? (
        url ? (
          <button type="button" onClick={press} data-testid="comment-output-file" style={{ ...OUTPUT_PRESS, ...body, color: t.text, textDecoration: "underline", textUnderlineOffset: 3 }}>
            {name}
          </button>
        ) : (
          <span style={{ ...body, color: t.text2 }}>{name}</span>
        )
      ) : null}
      {open ? (
        <Suspense fallback={null}>
          <BuildOutputViewer slug={slug} comment={comment} returnTo={open} onClose={() => setOpen(null)} />
        </Suspense>
      ) : null}
      {from ? (
        <span data-testid="comment-output-from" style={{ ...QUIET_LINE }}>
          {WORK_COPY.outputFrom(from.title ? `${from.name} · ${from.title}` : from.name)}
        </span>
      ) : null}
    </div>
  );
}
