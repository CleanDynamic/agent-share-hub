/* CM-03: the Start a post window, in the WD recipe (`ModalShell`: a full sheet on a phone).

   What would you like to do? (four kinds, nothing chosen unless the window was opened for one), Your post (a title, then the
   questions the kind asks), Work (attach work, add a file), Where (one home space), About this work (tools and model from the work,
   Explain terms, tags), the related posts that may already answer it, and the check's reminder. The footer says "Checked for keys
   before anyone sees it" and ends in Post. Post closes the window at once and the post is written into the lists ahead of the
   server's answer (`sendPost`); a refusal hands the window's content back, which is why the window can be opened with a draft. */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useReferenceField } from "@/components/references/useReferenceField";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { AttachmentView, PicturesBlock } from "@/components/post/PostCard";
import { cardAttachment, topicHref, type CardAttachment } from "@/components/post/postCardModel";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { fileKindFor, MEDIA_MAX_BYTES } from "@/lib/build/media";
import { reportError } from "@/lib/errors/report";
import {
  KIND_COPY,
  KIND_WORDS,
  POST_CHECK_COPY,
  POST_KINDS,
  listPostableSpaces,
  listRelatedCandidates,
  missingForPost,
  readNamedWork,
  relatedPosts,
  uploadEntryMedia,
  type AttachmentInput,
  type LabelledWork,
  type PostKind,
  type Space,
} from "@/lib/openbuilds";
import { NO_CARD_WORK, workNamedBy, type CardWork } from "@/lib/openbuilds/cardWork";
import { shortAge } from "@/lib/social/time";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { Alert, Block, BlockHead, FactList, FactRow, FieldArea, FieldInput, HINT, Hint, MODAL_WIDTH, PickerFieldButton, Tag, TextLink } from "../compose/modalRecipes";
import { ModalForm, ModalShell, missingLabels } from "../compose/ModalFrame";
import { POSTING_COPY } from "@/lib/build/secretScan";
import { isReadableAsText, locateSecrets } from "@/lib/secrets/scan";
import { AttachPicker } from "./AttachPicker";
import { EMPTY_DRAFT, attachmentOf, inputOf, sendPost, startDraft, wordsOf, type NewPostDraft } from "./sendPost";
import { postableKey } from "./spaceModel";

/** A menu opened from inside the window stands above it (the window is 71). */
const MENU_Z = 80;

/** What a picked row attaches (UX-06 moved it to sendPost, which the reply box shares without the composer's recipes). */
export { inputOf };

const keyOf = (input: AttachmentInput): string => JSON.stringify(input);

const mergeWork = (a: CardWork, b: CardWork): CardWork => ({ builds: new Map([...a.builds, ...b.builds]), nodes: new Map([...a.nodes, ...b.nodes]) });

/** The tools and models the attached work names, once each. */
export function aboutWork(draft: Pick<NewPostDraft, "attachments">, work: CardWork): { tools: string[]; models: string[] } {
  const tools = new Set<string>();
  const models = new Set<string>();
  for (const attachment of draft.attachments) {
    const input = attachment.input;
    if (!("buildId" in input)) continue;
    for (const tool of work.builds.get(input.buildId)?.madeWith?.split(",") ?? []) if (tool.trim()) tools.add(tool.trim());
    for (const node of work.nodes.get(input.buildId) ?? []) {
      if (node.tool?.trim()) tools.add(node.tool.trim());
      if (node.model?.trim()) models.add(node.model.trim());
    }
  }
  return { tools: [...tools], models: [...models] };
}

const kindName = (kind: PostKind | null): string => (kind ? KIND_COPY[kind].name : "");

/** CN-04: one answer's box, completing references. */
function AnswerField({ id, phone, value, onChange, buildSlug }: { id: string; phone: boolean; value: string; onChange: (text: string) => void; buildSlug: string | null }) {
  const { field, close, list } = useReferenceField({ value, onChange, buildSlug });
  return <FieldArea id={id} phone={phone} rows={3} titled={false} {...field} onBlur={close} under={list} />;
}

export function NewPostWindow({ spaceSlug, draft: restored, onClose, onReopen, onSent }: { spaceSlug?: string; draft?: NewPostDraft; onClose: () => void; onReopen: (draft: NewPostDraft) => void; /** RP-04: the post is in. */ onSent?: () => void }) {
  const phone = useIsPhone();
  const qc = useQueryClient();
  const { user, profile } = useAuth();
  const viewerId = user?.id ?? null;
  const spaces = useQuery({ queryKey: postableKey(viewerId), queryFn: listPostableSpaces, enabled: viewerId !== null });
  const postable: Space[] = spaces.data ?? [];

  const [draft, setDraft] = useState<NewPostDraft>(() => startDraft(restored ?? EMPTY_DRAFT));
  const [work, setWork] = useState<CardWork>(NO_CARD_WORK);
  const [notice, setNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [differs, setDiffers] = useState(false);
  const [detail, setDetail] = useState(false);
  // What the reader just added is shown from the file itself until it has an address of its own.
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const picked = useRef(restored !== undefined);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), []);
  const file = useRef<HTMLInputElement>(null);

  // Opened from a space: that space is the home. Once, and never over a choice the reader made.
  useEffect(() => {
    if (picked.current || !spaceSlug) return;
    const space = postable.find((entry) => entry.slug === spaceSlug);
    if (space) {
      picked.current = true;
      setDraft((current) => ({ ...current, spaceIds: [space.id] }));
    }
  }, [postable, spaceSlug]);

  // A restored draft's attachments need their work read again to be drawn.
  useEffect(() => {
    if (!restored) return;
    void readFor(restored.attachments.map((attachment) => attachment.input));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // CN-04: the first attached build whose address is known: its steps come first when a reference is typed.
  const buildSlug = draft.attachments.flatMap(({ input }) => ("buildId" in input && input.buildId ? [work.builds.get(input.buildId)?.slug ?? null] : [])).find(Boolean) ?? null;
  const home = postable.find((space) => draft.spaceIds.includes(space.id)) ?? null;
  const showDetail = () => {
    setDetail(true);
    // The link goes when it is pressed: the first field it brings takes the focus.
    const key = more[0]?.key;
    window.setTimeout(() => {
      const field = document.getElementById(`np-${key}`);
      field?.focus({ preventScroll: true });
      // Only the window's own content moves: `scrollIntoView` would shift its frame as well, and leave the field under the footer.
      let body = field?.parentElement ?? null;
      while (body && !/auto|scroll/.test(getComputedStyle(body).overflowY)) body = body.parentElement;
      if (field && body) body.scrollTop += field.getBoundingClientRect().top - body.getBoundingClientRect().top - body.clientHeight / 3;
    }, 0);
  };
  const change = (patch: Partial<NewPostDraft>) => {
    setNotice(null);
    // What the check found belongs to the words it read: once they change, it no longer applies.
    setDraft((current) => ({ ...current, ...patch, checkNotes: undefined }));
  };

  async function readFor(inputs: readonly AttachmentInput[]) {
    const fake = { attachments: inputs.map((input, index) => attachmentOf(input, index)) } as unknown as Parameters<typeof workNamedBy>[0][number];
    try {
      const read = await readNamedWork(workNamedBy([fake]));
      setWork((current) => mergeWork(current, read));
    } catch (error) {
      reportError(error, { source: "openbuilds", context: "readAttachedWork" });
    }
  }

  const choose = (kind: PostKind) => {
    // The first answer is kept when the kind changes: it is the same words, asked another way.
    const before = draft.kind ? KIND_COPY[draft.kind].questions[0].key : null;
    const first = before ? (draft.answers?.[before] ?? "") : "";
    const answers = first ? { [KIND_COPY[kind].questions[0].key]: first } : {};
    change({ kind, answers: { ...(draft.kind === kind ? draft.answers : answers) } });
  };

  const answer = (key: string, text: string) => change({ answers: { ...(draft.answers ?? {}), [key]: text } });

  const attach = (picked: LabelledWork) => {
    const input = inputOf(picked);
    if (draft.attachments.some((attachment) => attachment.key === keyOf(input))) return;
    change({ attachments: [...draft.attachments, { key: keyOf(input), input }] });
    void readFor([input]);
  };

  const remove = (key: string) => {
    const gone = draft.attachments.find((attachment) => attachment.key === key);
    const lostOpen = gone !== undefined && "buildId" in gone.input && draft.openNodeId !== null && draft.stillOpen && gone.input.kind === "build";
    change({ attachments: draft.attachments.filter((attachment) => attachment.key !== key), ...(lostOpen ? { stillOpen: false, openNodeId: null } : null) });
  };

  const toggleStep = (nodeId: string) => {
    if (draft.openNodeId === nodeId && draft.stillOpen) change({ openNodeId: null, stillOpen: false });
    else change({ openNodeId: nodeId, stillOpen: true });
  };

  const chooseSpace = (id: string | null) => {
    picked.current = true;
    change({ spaceIds: id ? [id] : [] });
  };

  const addFile = async (chosen: File | undefined) => {
    if (!chosen) return;
    const kind = fileKindFor(chosen);
    if ("refused" in kind) return setNotice(kind.refused);
    if (chosen.size > MEDIA_MAX_BYTES) return setNotice(`${chosen.name} is over 25 MB.`);
    // CS-12, CM-02: a text file with a key in it is not even uploaded. The kind is named, never the value or any part of it.
    if (isReadableAsText(chosen)) {
      const [found] = locateSecrets(await chosen.text());
      if (found) {
        if (file.current) file.current.value = "";
        return setNotice(POSTING_COPY.fileHasKind(chosen.name, found.kind));
      }
    }
    setUploading(true);
    try {
      const up = await uploadEntryMedia(chosen);
      const input: AttachmentInput = { kind: "media", mediaPath: up.path, mediaKind: up.mediaKind };
      if (up.mediaKind !== "file") {
        const url = URL.createObjectURL(chosen);
        urls.current.push(url);
        setPreviews((current) => ({ ...current, [up.path]: url }));
      }
      setDraft((current) => ({ ...current, attachments: [...current.attachments, { key: keyOf(input), input, name: chosen.name }] }));
    } catch (error) {
      reportError(error, { source: "openbuilds", context: "uploadEntryMedia" });
      setNotice(`${chosen.name} didn't upload. Try again.`);
    } finally {
      setUploading(false);
      if (file.current) file.current.value = "";
    }
  };

  const kind = draft.kind ?? null;
  const info = kind ? KIND_COPY[kind] : null;
  const title = draft.title ?? "";
  const answers = draft.answers ?? {};
  const first = info?.questions.find((question) => !question.optional) ?? null;
  // RE-11: what is asked for only once "Add more detail" is pressed, or once one of them has an answer.
  const more = info?.questions.filter((question) => question.more) ?? [];
  const detailed = detail || more.some((question) => (answers[question.key] ?? "").trim() !== "");
  const missing = missingLabels([
    [kind !== null, KIND_WORDS.choose],
    [title.trim() !== "", KIND_WORDS.title],
    [first === null || (answers[first.key] ?? "").trim() !== "", first?.label ?? ""],
    [!(info?.needsWork && draft.attachments.length === 0), KIND_WORDS.work],
  ]);
  const about = useMemo(() => aboutWork(draft, work), [draft, work]);

  const wordsForRelated = wordsOf(draft);
  const related = useQuery({ queryKey: ["posts", "relatedCandidates"], queryFn: listRelatedCandidates, enabled: viewerId !== null && title.trim().length >= 8, staleTime: 60_000 });
  const shown = useMemo(() => (differs || !related.data ? [] : relatedPosts(related.data, { title, text: wordsForRelated.body, tools: about.tools })), [differs, related.data, title, wordsForRelated.body, about.tools]);

  const post = () => {
    // The window cannot be submitted until what it needs is there; this is the same rule, in words, for anything that gets past it.
    const wanted = kind ? missingForPost({ kind, title, answers, explainTerms: draft.explainTerms ?? false, workCount: draft.attachments.length }) : KIND_WORDS.needKind;
    if (wanted) return setNotice(wanted);
    // CM-02: the words are checked with everything else, on the server, before the post is written (`createPost`).
    const sent = draft;
    onClose();
    void sendPost({
      qc,
      draft: sent,
      spaces: postable,
      sender: { id: viewerId ?? "", handle: profile?.username ?? null, name: profile?.display_name ?? null, avatarUrl: profile?.avatar_url ?? null },
      work,
      reopen: onReopen,
      onSent,
    });
  };

  /* ── what is drawn ── */

  const open = { id: "new-post", stillOpen: draft.stillOpen, aboutNodeId: draft.openNodeId };
  const drawn = draft.attachments.map((attachment): { key: string; card: CardAttachment | null; build: boolean } => {
    if (attachment.input.kind === "media") {
      const input = attachment.input;
      return { key: attachment.key, card: input.mediaKind === "file" ? { kind: "file", key: attachment.key, name: attachment.name ?? "File", href: null } : { kind: "picture", key: attachment.key, path: input.mediaPath, mediaKind: input.mediaKind, src: previews[input.mediaPath] ?? null }, build: false };
    }
    return { key: attachment.key, card: cardAttachment(open, attachmentOf(attachment.input, 0), work, new Map()), build: attachment.input.kind === "build" };
  });
  const pictures = drawn.flatMap(({ card }) => (card?.kind === "picture" ? [card] : []));
  const fromDraft = draft.attachments.some((attachment) => "buildId" in attachment.input && attachment.input.kind !== "build" && work.builds.get(attachment.input.buildId)?.status === "draft");

  const wellStyle = { display: "flex", flexDirection: "column", gap: 6, padding: 12, borderRadius: 8, background: t.well } as const;
  const line = (words: string, color: string = t.label): ReactNode => <span style={{ fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", color }}>{words}</span>;

  const form: ReactNode = (
    <ModalForm phone={phone} onSubmit={post} missing={missing} blocked={uploading} addLabel={KIND_WORDS.post_button} status={KIND_WORDS.footNote}>
      <Block noRule>
        <BlockHead heading label={KIND_WORDS.choose} id="np-kind-label" />
        <RadioGroup aria-labelledby="np-kind-label" value={kind ?? ""} onValueChange={(value) => choose(value as PostKind)} style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          {POST_KINDS.map((value, index) => {
            const on = kind === value;
            return (
              <label key={value} htmlFor={`np-kind-${value}`} style={{ display: "flex", gap: 12, padding: "8px 0", cursor: "pointer", borderTop: index ? `1px solid ${t.hairline}` : undefined }}>
                <RadioGroupItem id={`np-kind-${value}`} value={value} style={{ marginTop: 4 }} />
                <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                  <span style={{ fontFamily: FIGTREE, fontSize: 15, lineHeight: "22px", fontWeight: on ? 500 : 400, color: on ? t.text : t.text2 }}>{KIND_COPY[value].name}</span>
                  {line(KIND_COPY[value].line)}
                </span>
              </label>
            );
          })}
        </RadioGroup>
      </Block>

      <Block>
        <BlockHead heading label={KIND_WORDS.post} />
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <BlockHead label={KIND_WORDS.title} htmlFor="np-title" />
            <FieldInput id="np-title" phone={phone} maxLength={140} value={title} autoFocus={kind !== null} onChange={(event) => change({ title: event.target.value })} />
          </div>
          {info?.questions.filter((question) => !question.more || detailed).map((question) => (
            <div key={question.key} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <BlockHead label={question.label} htmlFor={`np-${question.key}`}>
                {question.optional ? <span style={HINT}>{KIND_WORDS.optional}</span> : null}
              </BlockHead>
              <AnswerField id={`np-${question.key}`} phone={phone} value={answers[question.key] ?? ""} onChange={(text) => answer(question.key, text)} buildSlug={buildSlug} />
              {question.hint ? <Hint>{question.hint}</Hint> : null}
            </div>
          ))}
          {more.length > 0 && !detailed ? (
            <div>
              <TextLink phone={phone} onClick={showDetail}>
                {KIND_WORDS.moreDetail}
              </TextLink>
            </div>
          ) : null}
          {notice ? <Alert>{notice}</Alert> : null}
          {draft.checkNotes?.length ? (
            <div data-testid="check-notes" role="alert" style={{ fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", color: t.text }}>
              {draft.checkNotes.map((words) => (
                <p key={words} style={{ margin: 0 }}>
                  {words}
                </p>
              ))}
            </div>
          ) : null}
        </div>
      </Block>

      <Block label={KIND_WORDS.work}>
        <BlockHead heading label={KIND_WORDS.work} count={draft.attachments.length || undefined}>
          {viewerId ? <AttachPicker userId={viewerId} onPick={attach} /> : null}
        </BlockHead>
        {pictures.length > 0 ? (
          <div>
            <PicturesBlock pictures={pictures} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 8 }}>
              {pictures.map((picture, index) => (
                <TextLink key={picture.key} phone={phone} aria-label={`Remove picture ${index + 1}`} onClick={() => remove(picture.key)}>
                  {`Remove picture ${index + 1}`}
                </TextLink>
              ))}
            </div>
          </div>
        ) : null}
        {drawn.map(({ key, card, build }) =>
          card && card.kind !== "picture" ? (
            <div key={key} style={wellStyle}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <AttachmentView attachment={card} onPickTile={build ? toggleStep : undefined} />
                </div>
                <TextLink phone={phone} aria-label={`Remove ${card.kind === "build" ? card.title : card.kind === "file" ? card.name : card.kind === "step" ? card.head : card.kind === "line" ? card.text : "attachment"}`} onClick={() => remove(key)}>
                  Remove
                </TextLink>
              </div>
              {build && card.kind === "build" && card.tiles.length > 0 ? line("Click a step to say the post is about it") : null}
            </div>
          ) : null,
        )}
        {fromDraft ? line(KIND_WORDS.draftScope, t.text2) : null}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16 }}>
          <TextLink phone={phone} onClick={() => file.current?.click()} disabled={uploading}>
            {KIND_WORDS.addFile}
          </TextLink>
          <input ref={file} type="file" aria-label="Choose an image or file" hidden onChange={(event) => void addFile(event.target.files?.[0])} />
        </div>
        {info?.needsWork && draft.attachments.length === 0 ? <Hint>{KIND_WORDS.needWork}</Hint> : null}
      </Block>

      <Block>
        <BlockHead heading label={KIND_WORDS.where} />
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <BlockHead label={KIND_WORDS.space} htmlFor="np-space" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <PickerFieldButton id="np-space" phone={phone} value={home?.name ?? KIND_WORDS.noSpace} placeholder={KIND_WORDS.noSpace} aria-label={`${KIND_WORDS.space}: ${home?.name ?? KIND_WORDS.noSpace}`} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" style={{ zIndex: MENU_Z }}>
              <DropdownMenuItem onSelect={() => chooseSpace(null)}>{KIND_WORDS.noSpace}</DropdownMenuItem>
              {postable.map((space) => (
                <DropdownMenuItem key={space.id} onSelect={() => chooseSpace(space.id)}>
                  {space.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {home ? <Hint>{KIND_WORDS.spaceNote(home.name)}</Hint> : null}
        </div>
      </Block>

      <Block>
        <BlockHead heading label={KIND_WORDS.aboutWork} />
        <FactList>
          <FactRow label={KIND_WORDS.tools} first testId="about-tools">
            {about.tools.length > 0 ? (
              <span style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                {about.tools.join(", ")}
                <Tag>{KIND_WORDS.fromWork}</Tag>
              </span>
            ) : (
              <span style={{ color: t.label }}>{KIND_WORDS.notRecorded}</span>
            )}
          </FactRow>
          <FactRow label={KIND_WORDS.model} testId="about-model">
            {about.models.length > 0 ? (
              <span style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                {about.models.join(", ")}
                <Tag>{KIND_WORDS.fromWork}</Tag>
              </span>
            ) : (
              <span style={{ color: t.label }}>{KIND_WORDS.notRecorded}</span>
            )}
          </FactRow>
          <FactRow label={KIND_WORDS.explain}>
            <label htmlFor="np-explain" style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <Checkbox id="np-explain" checked={draft.explainTerms ?? false} onCheckedChange={(next) => change({ explainTerms: next === true })} />
              <span style={{ display: "flex", flexDirection: "column" }}>
                {KIND_WORDS.explainValue}
                {line(KIND_WORDS.explainNote)}
              </span>
            </label>
          </FactRow>
          <FactRow label={KIND_WORDS.tags}>
            <FieldInput id="np-tags" phone={phone} aria-label={KIND_WORDS.tags} placeholder={KIND_WORDS.tagsPlaceholder} value={draft.tags} onChange={(event) => change({ tags: event.target.value })} />
          </FactRow>
        </FactList>
      </Block>

      {shown.length > 0 ? (
        <Block>
          <div data-testid="related-posts" style={wellStyle}>
            <span style={{ fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", fontWeight: 500, color: t.text2 }}>{KIND_WORDS.related}</span>
            {shown.map((match) => (
              <div key={match.id} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <a href={topicHref(match.id)} target="_blank" rel="noreferrer" style={{ fontFamily: FIGTREE, fontSize: 15, lineHeight: "22px", color: t.text }}>
                  {match.heading}
                </a>
                {line([kindName(match.kind), shortAge(match.createdAt, Date.now()), `matched on ${match.matched.join(", ")}`].filter(Boolean).join(" · "))}
              </div>
            ))}
            <TextLink phone={phone} onClick={() => setDiffers(true)}>
              {KIND_WORDS.different}
            </TextLink>
          </div>
        </Block>
      ) : null}

      <Block noRule>
        <p data-testid="check-reminder" style={{ margin: 0, fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", color: t.label }}>
          {POST_CHECK_COPY.reminder}
        </p>
      </Block>
    </ModalForm>
  );

  return (
    <ModalShell open onOpenChange={(next) => !next && onClose()} title={KIND_WORDS.start} eyebrow={KIND_WORDS.eyebrow} place={home ? KIND_WORDS.place(home.name) : KIND_WORDS.placeNone} width={MODAL_WIDTH.standard} testId="new-post-window">
      {form}
    </ModalShell>
  );
}

export default NewPostWindow;

