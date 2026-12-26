/* UX-06 Part 2, Synth 11: the reply box. One is open at a time, at the foot of the Thread or under the reply it answers, and it
   carries the view's one primary, Reply.

   CM-06: one box. A Card (the Card fill, radius 12, 16 inside): `Avatar` 32, then `On Step 4 · Prompt` with a Remove link when the
   reply is about a step, a textarea saying "Explain your idea, ask a question or share work that may help.", each piece chosen as the
   tile readers will see (RP-05: where it is from, Remove, and once, while any is from a draft, "Readers get a copy. The rest of your
   draft stays private."), then Attach work (the four-way menu, `AttachWorkMenu`), Add a file and Add a step as buttons, Build a reply as a text action (the
   composer, replying to the post), and Reply. Add a step writes a step the reply owns: no draft is made to hold it (Decision 6),
   unless the database cannot keep it yet. Text or one piece is enough.

   Reply empties the box and the reply is in the Thread at once (`sendReply`); a refusal puts the content back and shows the
   database's words under the box, unchanged. Signed out, Reply goes to sign in and back. */

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { Avatar } from "@/components/brand/Avatar";
import { VisuallyHidden } from "@/components/brand/VisuallyHidden";
import type { XSize } from "@/components/gallery/xFeed";
import { PicturesBlock } from "@/components/post/PostCard";
import { PostControl, PostPrimary } from "@/components/post/postControls";
import { DraftStaysPrivate, OwnWorkInBox } from "@/components/reposts/OwnWork";
import { useOwnWork, type OwnWorkRead } from "@/components/reposts/useOwnWork";
import { useAuth } from "@/contexts/AuthContext";
import { fileKindFor, MEDIA_MAX_BYTES } from "@/lib/build/media";
import { reportError } from "@/lib/errors/report";
import { POST_CHECK_COPY, uploadEntryMedia } from "@/lib/openbuilds";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { isWork } from "@/lib/reposts/ownWork";
import { fieldStyle, ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import type { PieceSnapshot } from "@/lib/social/work";

import { AttachWorkMenu } from "./AttachWorkMenu";
import { RowTab } from "@/components/build/EdgeSections";
import { suggestionIsChange, suggestionSnapshot, WorkBox, type WorkDraft } from "@/components/social/CommentWork";
import type { PieceDirectory, PieceView } from "@/components/social/pieces";

/** CS-10: the reply's suggestion words; SW-11a: the editor itself is the comment box's `WorkBox`. */
export const SUGGEST_COPY = {
  open: (place: string) => `Suggest an edit to ${place}`,
  close: "Drop the suggestion",
  noChange: "Change the step's words first.",
} as const;

type SuggestionDraft = Extract<WorkDraft, { kind: "suggestion" }>;
import { makeReplyDraft, replyTileInput, type ReplyStepTile } from "@/lib/openbuilds/replyDraft";
import { replyStepInput, replyStepsLive } from "@/lib/openbuilds/replySteps";

import { EMPTY_REPLY, pieceKey, REPLY_PIECES_MAX, replyHasContent, sendReply, type ReplyDraft, type ReplyPiece } from "./sendReply";
import { StepTileEditor } from "./StepTileEditor";
import { PhoneReplyBar, attachmentLabel } from "./PhoneReplyBar";
import { useReferenceField } from "@/components/references/useReferenceField";
import { PageLink } from "@/lib/routing/PageLink";

/** CM-06 Part 1: the box's words. */
export const REPLY_BOX_COPY = {
  placeholder: "Explain your idea, ask a question or share work that may help.",
  attach: "Attach work",
  file: "Add a file",
  step: "Add a step",
  build: "Build a reply",
  reply: "Reply",
  remove: "Remove",
  tooMany: `A reply holds up to ${20} pieces.`,
} as const;
export const REPLY_PLACEHOLDER = REPLY_BOX_COPY.placeholder;
export const EMPTY_REPLY_SEND = "Write something or attach work.";
/** UX-09 P1: the open reply box's id, so `#reply-box` opens it from another page. */
export const REPLY_BOX_ID = "reply-box";

export interface ReplyBoxProps {
  /** The post whose page this is. */
  pageId: string;
  rootId: string;
  /** The post or reply this answers. */
  parentId: string;
  /** The step the reply is about, from Reply on this step. */
  about: ReplyDraft["about"];
  onRemoveAbout: () => void;
  /** Where Reply goes signed out. */
  signInTo: string;
  /** Part 3: what a step tile's draft is named: `Reply: <heading>`. */
  draftTitle: string;
  /** CM-06 Part 4: where Build a reply goes (the composer, with the post it answers). Absent: not offered. */
  buildReplyTo?: string;
  /** CM-07: open with Attach work's menu open (Shared work's "Have a step, session or build to share?"). */
  attachOpen?: boolean;
  /** CN-04: the build the post is about: its steps come first when a reference is typed. */
  buildSlug?: string | null;
  /** After a reply is in the Thread (the box goes back to the foot). */
  onSent?: () => void;
  /** RP-04: where the reply goes, when that is not the post above it: "Reply to Maya's question". It names the box and stands in it. */
  label?: string;
  /** RP-06: the box writes the next post of the reader's own thread: words and their own work, sent by `onPost`. It answers null, or what stopped it. */
  next?: { onPost: (draft: ReplyDraft, clientId: string) => Promise<string | null>; /** Back from Undo. */ start?: ReplyDraft };
  /** Prompt 21: the phone's pinned reply bar, in place of the Card. The logic below is the same. */
  bar?: boolean;
  /** CS-10: the step the reply is about, when a reader may suggest an edit to it (a published step, and the database can keep one). */
  suggest?: SuggestTarget | null;
}

/** CS-10: a step a reply can suggest an edit to. `snapshot` is the step as it is now. */
export interface SuggestTarget {
  buildId: string;
  nodeId: string;
  badge: string;
  place: string;
  /** The step as it is now. SW-11a: for a grouped step it carries its tiles (`children`), so a reply can add one and take one out. */
  snapshot: PieceSnapshot;
  /** The build's address, for "Rebuild from here" when a change would reach another step. */
  buildSlug?: string | null;
}

const textLine = (size: 13 | 15, color: string): CSSProperties => ({ fontFamily: FIGTREE, fontSize: size, lineHeight: size === 15 ? "20px" : "16px", color, margin: 0 });

function RemoveLink({ onClick, label }: { onClick: () => void; label: string }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button type="button" aria-label={label} onClick={onClick} {...handlers} style={{ ...textLine(13, t.text2), padding: 0, background: "none", border: 0, borderRadius: r.control, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3, ...(state.hovered ? { color: t.text } : null), ...ring(state.focusVisible) }}>
      Remove
    </button>
  );
}

const EMPTY_TILE: ReplyStepTile = { kind: "prompt", text: "", tool: null, model: null };

/** "Build a reply": a text action, 15 `--text2`, underlined. */
function BuildReplyLink({ to }: { to: string }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  return (
    <PageLink to={to} data-testid="build-a-reply" {...handlers} style={{ ...textLine(15, state.hovered ? t.text : t.text2), textDecoration: "underline", textUnderlineOffset: 3, borderRadius: r.control, ...ring(state.focusVisible) }}>
      {REPLY_BOX_COPY.build}
    </PageLink>
  );
}

/** A file in the box: its name and Remove. The control fill, radius 8. */
function FileWell({ name, onRemove }: { name: string; onRemove: () => void }) {
  return (
    <div data-testid="reply-file" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 12, borderRadius: 8, background: t.control, minWidth: 0 }}>
      <RowTab name={name} ink={t.brandAccent} />
      <RemoveLink onClick={onRemove} label={`Remove ${name}`} />
    </div>
  );
}

export function ReplyBox({ pageId, rootId, parentId, about, onRemoveAbout, signInTo, draftTitle, buildReplyTo, attachOpen = false, buildSlug = null, onSent, bar = false, suggest: suggesting = null, label: named, next }: ReplyBoxProps) {
  const qc = useQueryClient();
  const { user, profile } = useAuth();
  const viewerId = user?.id ?? null;
  const label = next ? REPOST_COPY.thread.next : named;
  const suggest = next ? null : suggesting;
  const act = next ? REPOST_COPY.thread.post : REPLY_BOX_COPY.reply;
  const [draft, setDraft] = useState<ReplyDraft>(next?.start ?? EMPTY_REPLY);
  /** One per post: the same one tried again never posts twice. */
  const clientId = useRef(crypto.randomUUID());
  const [notice, setNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [previews, setPreviews] = useState<ReadonlyMap<string, string>>(new Map());
  const [menuOpen, setMenuOpen] = useState(attachOpen);
  // Part 3: the step being written in the reply, or null. On Reply it is the reply's own step (no draft is made to hold it).
  const [tile, setTile] = useState<ReplyStepTile | null>(null);
  // CS-10: the words of a suggested edit being written, or null while none is. A suggestion is one whole: it is sent alone.
  const [edit, setEdit] = useState<SuggestionDraft | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const change = (next: Partial<ReplyDraft>) => {
    setNotice(null);
    setDraft((current) => ({ ...current, ...next }));
  };

  const reference = useReferenceField({ value: draft.body, onChange: (body) => change({ body }), buildSlug, above: bar });
  const field = useInteractive<HTMLTextAreaElement>({ onBlur: reference.close });

  /* RP-05: the reader's own work, read as it will be posted: a draft's piece is the copy readers get. */
  const works = useMemo(() => draft.attachments.flatMap(({ input, tag }) => (isWork(input) ? [{ input, name: tag ?? null }] : [])), [draft.attachments]);
  const reads = useOwnWork(works);
  const readOf = new Map(reads.map((read) => [pieceKey(read.piece.input), read]));

  const keys = new Set(draft.attachments.map((piece) => pieceKey(piece.input)));
  const add = (piece: ReplyPiece) => {
    setEdit(null);
    const key = pieceKey(piece.input);
    if (keys.has(key)) return;
    if (draft.attachments.length >= REPLY_PIECES_MAX) return setNotice(REPLY_BOX_COPY.tooMany);
    change({ attachments: [...draft.attachments, piece] });
  };
  const remove = (key: string) => change({ attachments: draft.attachments.filter((piece) => pieceKey(piece.input) !== key) });
  const toggle = (piece: ReplyPiece) => (keys.has(pieceKey(piece.input)) ? remove(pieceKey(piece.input)) : add(piece));

  const addFile = async (picked: File | undefined) => {
    if (!picked) return;
    const kind = fileKindFor(picked);
    if ("refused" in kind) return setNotice(kind.refused);
    if (picked.size > MEDIA_MAX_BYTES) return setNotice(`${picked.name} is over 25 MB.`);
    setUploading(true);
    try {
      const up = await uploadEntryMedia(picked);
      if (up.mediaKind !== "file") setPreviews((current) => new Map(current).set(up.path, URL.createObjectURL(picked)));
      add({ input: { kind: "media", mediaPath: up.path, mediaKind: up.mediaKind }, name: picked.name });
    } catch (error) {
      reportError(error, { source: "openbuilds", context: "uploadEntryMedia" });
      setNotice(`${picked.name} didn't upload. Try again.`);
    } finally {
      setUploading(false);
      if (file.current) file.current.value = "";
    }
  };

  const send = async () => {
    const made = tile && tile.text.trim() ? tile : null;
    const edited = suggest && edit !== null ? edit : null;
    if (suggest && edited && !suggestionIsChange(suggest.snapshot, edited)) return setNotice(SUGGEST_COPY.noChange);
    // A suggestion is one whole, sent alone; a step written here goes after the pieces, as the reply's own.
    const suggestion: ReplyPiece | null = suggest && edited ? { input: { kind: "suggestion", buildId: suggest.buildId, nodeId: suggest.nodeId, snapshot: suggestionSnapshot(suggest.snapshot, edited) as unknown as Record<string, unknown> } } : null;
    const own: ReplyPiece | null = made ? { input: replyStepInput(made, viewerId) } : null;
    // Each draft's piece goes with the copy the box has, which the Thread draws until the reply is read back.
    const chosen = draft.attachments.map((piece): ReplyPiece => ({ ...piece, copy: readOf.get(pieceKey(piece.input))?.work?.copy ?? undefined }));
    const pieces = suggestion ? [suggestion] : [...chosen, ...(own ? [own] : [])];
    const sent: ReplyDraft = { ...draft, about, attachments: pieces };
    if (!replyHasContent(sent)) return setNotice(EMPTY_REPLY_SEND);
    const kept = { draft, tile, edit };
    setDraft(EMPTY_REPLY);
    setTile(null);
    setEdit(null);
    setNotice(null);
    // Before CM-06's migration the database keeps no build-less step: the step goes in a draft first, as it did before.
    const fallback = made ? () => Promise.all(pieces.map(async (piece) => (piece.input.kind === "reply_step" ? replyTileInput(await makeReplyDraft(draftTitle, made, rootId)) : piece.input))) : undefined;
    const refused = next ? await next.onPost(sent, clientId.current) : await sendReply({
      qc,
      pageId,
      parentId,
      rootId,
      draft: sent,
      sender: { id: viewerId ?? "", handle: profile?.username ?? null, name: profile?.display_name ?? null, avatarUrl: profile?.avatar_url ?? null },
      fallback,
    });
    if (refused) {
      // The content comes back as it was, with the words under the box.
      setDraft((current) => (replyHasContent(current) ? current : { ...kept.draft, about: null }));
      if (kept.tile) setTile(kept.tile);
      if (kept.edit) setEdit(kept.edit);
      setNotice(refused);
      return;
    }
    clientId.current = crypto.randomUUID();
    // Only before the migration does a step written here make a draft; it is in Drafts like any other.
    if (made && !replyStepsLive()) void qc.invalidateQueries({ queryKey: ["build", "listDraftsWithSessions"] });
    onSent?.();
  };

  /* ── what is drawn ── */

  const wells = draft.attachments.map(({ input, name: called, tag }) => {
    const key = pieceKey(input);
    const picture = input.kind === "media" && input.mediaKind !== "file" ? { kind: "picture" as const, key, path: input.mediaPath, mediaKind: input.mediaKind, src: previews.get(input.mediaPath) ?? null } : null;
    return { key, picture, read: readOf.get(key) ?? null, name: tag ?? called ?? (picture ? attachmentLabel(picture) : "File") };
  });
  const tiles = (size: XSize) => (key: string, read: OwnWorkRead) => <OwnWorkInBox key={key} read={read} size={size} raised={size !== "phone"} onRemove={() => remove(key)} />;
  const fromDraft = draft.attachments.some((piece) => piece.fromDraft || readOf.get(pieceKey(piece.input))?.work?.copy);
  const name = profile?.display_name?.trim() || profile?.username || "You";
  /* SW-11a: the comment box's own editor draws the suggestion: the words, and a grouped step's tiles to add or take out. */
  const view: PieceView | null = suggest
    ? { key: { kind: "step", id: suggest.nodeId }, size: "step", name: suggest.place, badge: suggest.badge, title: suggest.snapshot.title, snapshot: suggest.snapshot, ref: { id: suggest.nodeId, name: suggest.place } }
    : null;
  const directory: PieceDirectory | null = view ? { get: (key) => (key.kind === "step" && key.id === suggest?.nodeId ? view : null), steps: [view] } : null;
  const suggestionEditor =
    suggest && edit !== null ? (
      <WorkBox
        draft={edit}
        directory={directory}
        build={{ id: suggest.buildId, slug: suggest.buildSlug ?? "" }}
        onChange={(next) => (setNotice(null), setEdit(next && next.kind === "suggestion" ? next : null))}
        phone={bar}
      />
    ) : null;
  const toggleSuggestion = () => {
    if (!suggest) return;
    if (edit !== null) return setEdit(null);
    setTile(null);
    change({ attachments: [] });
    const { text = "", model, tool } = suggest.snapshot.payload;
    setEdit({ kind: "suggestion", piece: { kind: "step", id: suggest.nodeId }, text, model: model ?? "", tool: tool ?? "" });
  };
  const toggleTile = () => {
    if (tile) return setTile(null);
    setEdit(null);
    setTile(EMPTY_TILE);
  };
  const menu = viewerId ? { userId: viewerId, chosen: keys, onToggle: toggle, onAdd: add, open: menuOpen, onOpenChange: setMenuOpen } : null;

  if (bar) {
    return (
      <>
        <PhoneReplyBar
          id={REPLY_BOX_ID}
          fieldId={`reply-box-${parentId}`}
          placeholder={label ?? REPLY_PLACEHOLDER}
          label={label}
          field={{ ...reference.field, onBlur: reference.close }}
          list={reference.list}
          area={area}
          viewerId={viewerId}
          signInTo={signInTo}
          hasContent={replyHasContent({ ...draft, about }) || Boolean(tile && tile.text.trim()) || edit !== null}
          uploading={uploading}
          onSend={() => void send()}
          menu={menu}
          onFile={() => file.current?.click()}
          onTile={toggleTile}
          act={act}
          workOnly={Boolean(next)}
          tileOpen={tile !== null}
          buildReplyTo={next ? undefined : buildReplyTo}
          suggestion={suggest ? { label: edit !== null ? SUGGEST_COPY.close : SUGGEST_COPY.open(suggest.place), onSelect: toggleSuggestion } : undefined}
          about={about}
          onRemoveAbout={onRemoveAbout}
          attachments={wells.filter((well) => !well.read).map((well) => ({ key: well.key, label: well.name, onRemove: () => remove(well.key) }))}
          work={works.length > 0 ? <>{wells.map((well) => (well.read ? tiles("phone")(well.key, well.read) : null))}{fromDraft ? <DraftStaysPrivate /> : null}</> : null}
          tile={tile ? <div style={{ maxHeight: "40dvh", overflowY: "auto" }}><StepTileEditor tile={tile} onChange={setTile} idPrefix={`reply-tile-${parentId}`} /></div> : suggestionEditor ? <div style={{ maxHeight: "40dvh", overflowY: "auto" }}>{suggestionEditor}</div> : null}
          notice={notice}
        />
        <input ref={file} type="file" aria-label="Choose a file" hidden onChange={(event) => void addFile(event.target.files?.[0])} />
      </>
    );
  }

  return (
    // UX-09 P1: `#reply-box` on a post's address brings this box into view, with its field focused (Reply on a gap).
    <div id={REPLY_BOX_ID} data-testid="reply-box" style={{ display: "grid", gridTemplateColumns: "32px minmax(0, 1fr)", columnGap: 12, background: t.module, borderRadius: 12, padding: 16 }}>
      <Avatar size={32} userId={viewerId ?? "signed-out"} name={name} src={profile?.avatar_url ?? null} />
      <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        {about ? (
          <p style={{ ...textLine(13, t.label), display: "flex", gap: 8, alignItems: "baseline" }}>
            <span>{`On ${about.label}`}</span>
            <RemoveLink onClick={onRemoveAbout} label={`Remove ${about.label}`} />
          </p>
        ) : null}
        <label htmlFor={`reply-box-${parentId}`}>
          <VisuallyHidden>{label ?? "Reply"}</VisuallyHidden>
        </label>
        <div style={{ position: "relative" }}>
        <textarea
          id={`reply-box-${parentId}`}
          ref={area}
          rows={3}
          placeholder={label ?? REPLY_PLACEHOLDER}
          {...reference.field}
          {...field.handlers}
          style={{ display: "block", boxSizing: "border-box", width: "100%", minHeight: 64, padding: "8px 12px", ...fieldStyle(field.state), fontFamily: FIGTREE, lineHeight: "20px", resize: "vertical", outline: "none" }}
        />
        {reference.list}
        </div>
        {wells.map((well) =>
          well.picture ? (
            <div key={well.key} style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <PicturesBlock pictures={[well.picture]} />
              </div>
              <PostControl aria-label={`Remove ${well.name}`} onClick={() => remove(well.key)}>
                {REPLY_BOX_COPY.remove}
              </PostControl>
            </div>
          ) : well.read ? (
            tiles("desktop")(well.key, well.read)
          ) : (
            <FileWell key={well.key} name={well.name} onRemove={() => remove(well.key)} />
          ),
        )}
        {fromDraft ? <DraftStaysPrivate /> : null}
        {tile ? <StepTileEditor tile={tile} onChange={setTile} idPrefix={`reply-tile-${parentId}`} owned={replyStepsLive()} /> : null}
        {suggestionEditor}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          {menu ? (
            <>
              <AttachWorkMenu {...menu} />
              {next ? null : (
                <>
                  <PostControl onClick={() => file.current?.click()} disabled={uploading}>
                    {REPLY_BOX_COPY.file}
                  </PostControl>
                  <input ref={file} type="file" aria-label="Choose a file" hidden onChange={(event) => void addFile(event.target.files?.[0])} />
                  <PostControl aria-pressed={tile !== null} onClick={toggleTile}>
                    {REPLY_BOX_COPY.step}
                  </PostControl>
                </>
              )}
              {suggest ? (
                <PostControl aria-pressed={edit !== null} onClick={toggleSuggestion}>
                  {edit !== null ? SUGGEST_COPY.close : SUGGEST_COPY.open(suggest.place)}
                </PostControl>
              ) : null}
            </>
          ) : null}
          <span style={{ flexGrow: 1 }} />
          {buildReplyTo && !next ? <BuildReplyLink to={viewerId ? buildReplyTo : signInTo} /> : null}
          {viewerId ? (
            <PostPrimary onClick={() => void send()} disabled={uploading}>
              {act}
            </PostPrimary>
          ) : (
            <PostPrimary to={signInTo}>{act}</PostPrimary>
          )}
        </div>
        {notice ? (
          <p role="alert" style={textLine(15, t.text)}>
            {notice}
          </p>
        ) : null}
        {viewerId ? <p style={textLine(13, t.label)}>{POST_CHECK_COPY.reminder}</p> : null}
      </div>
    </div>
  );
}

export default ReplyBox;
