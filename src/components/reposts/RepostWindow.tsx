/* RP-03: the repost window. From 768 it is 600 wide, 48 from the top, in the step windows' own frame; below, the whole screen, with Close
   at the left and Repost at the right of its bar, so the keyboard never covers either, and the controls in a bar that rides above the
   keyboard. It stands over the step viewer and the session reader, and gives the focus back to what opened it.

   The tile is what the feed will show, and can't be pressed here. RP-04: with words it is a post, over what What says; leaving with words
   asks whether to keep them, and a kept draft is back the next time this is opened on the same thing.

   RP-05: Attach work puts the writer's own sessions, steps and tiles after it, from a draft or a posted build. With work and no words it is
   still a post. A draft's piece is copied when it is posted, and the box says so.

   RP-06: it can be a thread, up to ten posts (`ThreadBox`). What and Who are the whole thread's; Attach work is the post's being written.

   RP-09: a step that is edited meanwhile is drawn again as it is now, and the window says it changed. One that has gone can't be reposted. */

import * as Dialog from "@radix-ui/react-dialog";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { forwardRef, useMemo, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/brand/Button";
import { MobileIcon } from "@/components/brand/MobileIcon";
import { VISUALLY_HIDDEN } from "@/components/brand/VisuallyHidden";
import { useBuildReader } from "@/components/build/useBuildReader";
import { useKeyboardInset } from "@/components/phone/useKeyboardInset";
import { toCardData } from "@/components/post/postCardModel";
import { useIsPhone } from "@/components/shell/useMinWidth";
import type { XSize } from "@/components/gallery/xFeed";
import { useAuth } from "@/contexts/AuthContext";
import { getTopicSourceSetting } from "@/lib/build/topicSource";
import { NO_CARD_WORK } from "@/lib/openbuilds/cardWork";
import { listMySpaces } from "@/lib/openbuilds/spaces";
import { cardUnder, storedOf, workUnder, type WorkTarget } from "@/lib/reposts/chain";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { dropDraft, hasSome, keepDraft, newPost, newWritten, postsOf, readDraft, type Written, type WrittenPost } from "@/lib/reposts/draft";
import { isWork } from "@/lib/reposts/ownWork";
import { readPressed, type Pressed } from "@/lib/reposts/posts";
import { sameTarget, scopesOf, sessionSteps, type Scope } from "@/lib/reposts/scopes";
import { useRepostStates } from "@/lib/reposts/state";
import { targetKey, type LaterPost, type RepostTarget } from "@/lib/reposts/types";
import { THREAD_WORK_MAX } from "@/lib/reposts/writes";
import { useBackCloses } from "@/lib/routing/backLayers";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { LAYER } from "@/pages/site/compose/layers";
import { WINDOW_TOP, frameStyle, scrimAt } from "@/pages/site/compose/modalRecipes";
import { menuItem, menuSurface } from "@/pages/site/compose/refinedStyles";
import { ATTACH_MENU_COPY, AttachWorkMenu } from "@/pages/site/openbuilds/AttachWorkMenu";
import type { NewPostDraft } from "@/pages/site/openbuilds/sendPost";
import { REPLY_PIECES_MAX, pieceKey, type ReplyPiece } from "@/pages/site/openbuilds/sendReply";

import { Original, type Work } from "./Original";
import { KeepWords } from "./KeepWords";
import { PostOriginal } from "./PostOriginal";
import type { Posting } from "./RepostProvider";
import { Gone, small } from "./repostParts";
import type { RepostThing } from "./repostsContext";
import { spaceDraftOf } from "./spaceDraft";
import { ThreadBox } from "./ThreadBox";
import { useOwnWork } from "./useOwnWork";
import { useStepWatch } from "./useStepWatch";
import { WordsCard } from "./WordsCard";

const WIDTH = 600;
/** A phone's screen with the keyboard up, where the keyboard shrinks the page in place of covering it. */
const SHORT_SCREEN = 560;

export interface RepostWindowProps {
  thing: RepostThing;
  /** Why the last try didn't go. */
  notice?: string;
  /** RP-04: what was being written, back in the window. */
  written?: Written;
  onClose: () => void;
  onRepost: (thing: RepostThing) => void;
  /** RP-04: with words, it is a post. */
  onPost: (thing: RepostThing, written: Written, posting: Posting) => void;
  onSignIn: (thing: RepostThing, written?: Written) => void;
  /** RP-04: a space was chosen: Start a post, with this in it. */
  onStartPost: (thing: RepostThing, written: Written, draft: NewPostDraft) => void;
}

const CHIP: CSSProperties = { appearance: "none", border: 0, borderRadius: 999, background: t.control, color: t.text, height: 36, padding: "0 12px", display: "inline-flex", alignItems: "center", gap: 6, fontFamily: FIGTREE, fontSize: 14, fontWeight: 500, lineHeight: "20px", whiteSpace: "nowrap", cursor: "pointer" };

/** The controls' ground: a phone's bar is the page's own, so a chip there is a tile's. */
const chipStyle = (phone: boolean, focus: boolean): CSSProperties => ({ ...CHIP, ...(phone ? { height: 44, background: t.module } : null), ...ring(focus) });

/** Attach work, beside them. Its menu gives it its press. */
const AttachChip = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { phone: boolean }>(function AttachChip({ phone, ...rest }, ref) {
  const { state, handlers } = useInteractive<HTMLButtonElement>(rest);
  return (
    <button ref={ref} type="button" data-testid="repost-attach" {...rest} {...handlers} style={chipStyle(phone, state.focusVisible)}>
      {ATTACH_MENU_COPY.title}
    </button>
  );
});

export interface Choice {
  key: string;
  name: string;
  line: string | null;
  on: boolean;
  onPick: () => void;
}

/** One of the window's two controls: what is chosen, and a menu of the choices with a line each. */
export function ChoiceMenu({ label, value, choices, phone, testId }: { label: string; value: string; choices: readonly Choice[]; phone: boolean; testId: string }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <button type="button" data-testid={testId} aria-label={`${label}: ${value}`} {...handlers} style={chipStyle(phone, state.focusVisible)}>
          {value}
          <MobileIcon name="chev" size={14} />
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="start" side="top" sideOffset={6} collisionPadding={12} aria-label={label} style={{ ...menuSurface(), minWidth: 240, maxWidth: 320 }}>
          <Menu.RadioGroup value={choices.find((one) => one.on)?.key ?? ""}>
            {choices.map((one) => (
              <ChoiceRow key={one.key} choice={one} phone={phone} />
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

function ChoiceRow({ choice, phone }: { choice: Choice; phone: boolean }) {
  const [lit, setLit] = useState(false);
  return (
    <Menu.RadioItem
      value={choice.key}
      onSelect={choice.onPick}
      onFocus={() => setLit(true)}
      onBlur={() => setLit(false)}
      style={{ ...menuItem(true, phone), gap: 12, minHeight: 48, padding: "8px 12px", background: lit ? t.control : undefined }}
    >
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 15, lineHeight: "20px" }}>{choice.name}</span>
        {choice.line ? <span style={{ display: "block", ...small(), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{choice.line}</span> : null}
      </span>
      <span aria-hidden="true" style={{ width: 16, flex: "none", display: "inline-flex" }}>{choice.on ? <MobileIcon name="check" size={16} /> : null}</span>
    </Menu.RadioItem>
  );
}

function CloseButton({ phone, onClick }: { phone: boolean; onClick: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const box = phone ? 44 : 32;
  return (
    <button type="button" aria-label={REPOST_COPY.close} onClick={onClick} {...handlers} style={{ appearance: "none", border: 0, background: phone ? "none" : t.control, borderRadius: 8, color: t.text, width: box, height: box, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", marginLeft: phone ? -12 : 0, padding: 0, ...ring(state.focusVisible) }}>
      <MobileIcon name="close" size={phone ? 22 : 18} />
    </button>
  );
}

/** Everything in it, to tell whether a kept draft was touched. */
const wordsAndWork = (written: Written): string => JSON.stringify([written, ...written.later].map((post) => [post.words, post.own.map((piece) => pieceKey(piece.input))]));

/** The counts under a post's own card in the window: a picture of its row. */
const still = () => undefined;

/** A post being passed on: with words over something, its own card as the feed has it; on its own, the post. */
function PostPreview({ pressed, waiting, size, tight }: { pressed: Pressed | null | undefined; waiting: boolean; size: XSize; tight: boolean }) {
  const states = useRepostStates(useMemo(() => (pressed ? [{ kind: "post" as const, postId: pressed.post.id }] : []), [pressed]));
  if (waiting) return <div aria-busy="true" style={{ background: t.module, borderRadius: 14, minHeight: 96 }} />;
  if (!pressed) return <Gone>{REPOST_COPY.gone.post}</Gone>;
  const { post, words, card, thread } = pressed;
  if (!card || tight) return <PostOriginal words={words} live={false} tight={tight} />;
  const drawn = toCardData(post, { work: NO_CARD_WORK, signed: new Map(), digests: new Map(), reposts: new Map([[post.id, card]]), threads: new Map([[post.rootId, thread]]), now: Date.now(), hrefOf: () => "", strip: false });
  if (!drawn.repost) return <PostOriginal words={words} live={false} />;
  const counted = states[targetKey({ kind: "post", postId: post.id })];
  return (
    <WordsCard
      card={{ ...drawn, repost: drawn.repost }}
      size={size}
      live={false}
      topic={{ replies: post.replyCount, onReply: still, likes: post.likeCount, liked: false, onLike: still, repost: { on: counted?.on ?? false, count: counted?.count ?? 0, onPress: still }, save: { saved: false, onSave: still } }}
    />
  );
}

export function RepostWindow({ thing, notice, written: back, onClose, onRepost, onPost, onSignIn, onStartPost }: RepostWindowProps) {
  const phone = useIsPhone();
  const size: XSize = phone ? "phone" : "desktop";
  const { isLoggedIn, user, profile } = useAuth();
  const me = user?.id ?? null;
  const inset = useKeyboardInset();
  const content = useRef<HTMLDivElement>(null);
  /** The words of the post being written. */
  const wordsBox = () => content.current?.querySelectorAll<HTMLTextAreaElement>("[data-repost-words]")[at];

  /* What is written: back from a try that didn't go or from signing in, else the draft kept for this thing, else nothing yet. */
  const [start] = useState(() => {
    const kept = readDraft(me, thing.target);
    return { kept, written: back ?? kept ?? newWritten(thing.target) };
  });
  const [written, setWritten] = useState<Written>(start.written);
  const { target } = written;
  const setTarget = (next: RepostTarget) => setWritten((was) => ({ ...was, target: next }));
  const [asking, setAsking] = useState(false);

  /* RP-06: its posts, and the one being written. */
  const posts = useMemo<WrittenPost[]>(() => [{ id: "first", words: written.words, own: written.own }, ...written.later], [written.words, written.own, written.later]);
  const [writing, setWriting] = useState(posts.length - 1);
  const at = Math.min(writing, posts.length - 1);
  const put = (index: number, next: Partial<Pick<WrittenPost, "words" | "own">>) =>
    setWritten((was) => (index === 0 ? { ...was, ...next } : { ...was, later: was.later.map((post, i) => (i === index - 1 ? { ...post, ...next } : post)) }));

  /* RP-05: work of the writer's own, each piece once in a post, read as it will be posted. */
  const pieces = useMemo(() => posts.flatMap((post) => post.own), [posts]);
  const reads = useOwnWork(pieces);
  let read = 0;
  const readsOf = posts.map((post) => reads.slice(read, (read += post.own.length)));
  const { own } = posts[at];
  const chosen = useMemo(() => new Set(own.map((piece) => pieceKey(piece.input))), [own]);
  const [full, setFull] = useState<string | null>(null);
  const setOwn = (index: number, next: Written["own"]) => {
    setFull(null);
    put(index, { own: next });
  };
  const attach = ({ input, tag }: ReplyPiece) => {
    if (!isWork(input) || chosen.has(pieceKey(input))) return;
    if (own.length >= REPLY_PIECES_MAX) return setFull(REPOST_COPY.own.tooMany(REPLY_PIECES_MAX));
    if (pieces.length >= THREAD_WORK_MAX) return setFull(REPOST_COPY.tooMuchWork);
    setOwn(at, [...own, { input, name: tag ?? null }]);
  };
  const takeOut = (index: number, key: string) => setOwn(index, posts[index].own.filter((piece) => pieceKey(piece.input) !== key));

  /* What was pressed. A post says what its words are about, which gives the build whose choices there are. */
  const pressedId = thing.target.kind === "post" ? thing.target.postId : null;
  const { data: pressed, isPending: pressing } = useQuery({ queryKey: ["reposts", "pressed", pressedId], queryFn: () => readPressed(pressedId as string), enabled: pressedId !== null, staleTime: 60_000, refetchOnWindowFocus: false });
  const waiting = pressedId !== null && pressing;
  const about = useMemo(() => workUnder(pressed?.card), [pressed]);
  const under = pressed?.card?.original;
  const underWork = under && under.of !== "post" && under.state === "ok" ? under : null;
  const slug = thing.slug ?? underWork?.buildSlug ?? null;
  const reading = useBuildReader(slug, slug !== null);
  const watch = useStepWatch(target.kind === "step" ? target.nodeId : null, slug, reading);

  const scopes = useMemo<Scope[]>(() => scopesOf(thing.target, reading.view, about), [thing.target, reading.view, about]);
  const tight = phone && (inset > 0 || (typeof window !== "undefined" && window.innerHeight < SHORT_SCREEN));
  const builder = reading.build ? { id: reading.build.builderId ?? "", handle: reading.build.builder ?? null, name: reading.build.builderName ?? null, avatarUrl: reading.build.builderAvatar ?? null } : (underWork?.builder ?? { id: "", handle: null, name: null, avatarUrl: null });
  const work: Work | null =
    target.kind === "post"
      ? null
      : {
          of: target.kind,
          buildId: target.buildId,
          slug,
          title: reading.build?.title ?? underWork?.buildTitle ?? null,
          nodeId: target.kind === "step" ? target.nodeId : null,
          sessionKey: target.kind === "session" ? target.sessionKey : null,
          builder,
        };

  /* ── who it goes to ── */

  /* A space takes a build, a session or a step; and only a build whose builder lets others start posts from it. */
  const spaceWork = target.kind === "post" ? null : target;
  const mine = me !== null && builder.id === me;
  const { data: spaces } = useQuery({ queryKey: ["posts", "listMySpaces", me], queryFn: listMySpaces, enabled: me !== null && spaceWork !== null, staleTime: 60_000, refetchOnWindowFocus: false });
  const { data: allowed } = useQuery({ queryKey: ["reposts", "topicSource", spaceWork?.buildId ?? null], queryFn: () => getTopicSourceSetting((spaceWork as WorkTarget).buildId), enabled: me !== null && spaceWork !== null && !mine, staleTime: 60_000, refetchOnWindowFocus: false });
  const toSpaces = spaceWork && (mine || allowed === true) ? (spaces ?? []) : [];

  /* ── sending and leaving ── */

  const worded = hasSome(written);
  const send = () => {
    if (!isLoggedIn) return onSignIn({ ...thing, target: thing.target }, worded || !sameTarget(target, thing.target) ? written : undefined);
    if (!worded) {
      dropDraft(me, thing.target);
      return onRepost({ ...thing, target });
    }
    const original = work ? ({ state: "ok", of: work.of, buildId: work.buildId, buildSlug: work.slug, buildTitle: work.title, postedAt: null, nodeId: work.nodeId ?? null, sessionKey: work.sessionKey ?? null, seenSteps: null, snapshot: null, builder } as const) : null;
    const session = target.kind === "session" ? reading.view?.map.groups?.find((group) => group.key === target.sessionKey) : null;
    /* The card its writer sees meanwhile, from the posts as they go: an empty one is left out. */
    const work_ = new Map(reads.flatMap((read) => (read.work ? [[read.piece, read.work] as const] : [])));
    const [firstPost, ...rest] = postsOf(written).map((post) => ({ words: post.words, own: post.own.flatMap((piece) => work_.get(piece) ?? []) }));
    const later = rest.map((post, i): LaterPost => ({ id: `${written.clientId}:${i + 2}`, to: "", ...post }));
    onPost(thing, written, { words: firstPost.words, under: { ...cardUnder(target.kind === "post" ? (pressed ?? null) : null, original), own: firstPost.own, later }, stored: storedOf(target, pressed ?? null), seenSteps: session ? sessionSteps(session) : null });
  };
  const goOn = () => {
    setAsking(false);
    window.setTimeout(() => wordsBox()?.focus({ preventScroll: true }), 0);
  };
  /** A kept draft nobody touched is still kept; anything else with words or work in it is asked about. */
  const leave = () => {
    if (asking) return goOn();
    const same = !notice && start.kept !== null && sameTarget(start.kept.target, target) && wordsAndWork(start.kept) === wordsAndWork(written);
    if (worded && !same) return setAsking(true);
    if (!worded) dropDraft(me, thing.target);
    onClose();
  };
  /* RP-08: it can stand over a viewer, so Back closes it before what is under it; with the question up, Back goes on writing. */
  useBackCloses(leave, !asking);
  useBackCloses(goOn, asking);

  const act = (
    // The words need what they are over: a post's own card is read first. So is each piece, whose copy says it is one before it goes.
    <Button variant="primary" data-repost-send="" disabled={(worded && target.kind === "post" && !pressed) || watch.gone || reads.some((read) => read.waiting)} onClick={send}>
      {isLoggedIn ? REPOST_COPY.repost : REPOST_COPY.signIn}
    </Button>
  );
  const what = scopes.find((one) => sameTarget(one.target, target)) ?? scopes[0];
  const controls: ReactNode = (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, minWidth: 0 }}>
      {scopes.length > 1 ? (
        <ChoiceMenu
          testId="repost-what"
          label={REPOST_COPY.whatLabel}
          value={what.name}
          phone={phone}
          choices={scopes.map((one) => ({ key: one.name, name: one.name, line: one.line, on: one === what, onPick: () => setTarget(one.target) }))}
        />
      ) : null}
      <ChoiceMenu
        testId="repost-who"
        label={REPOST_COPY.whoLabel}
        value={REPOST_COPY.followers}
        phone={phone}
        choices={[
          { key: "followers", name: REPOST_COPY.followers, line: REPOST_COPY.followersLine, on: true, onPick: () => undefined },
          ...toSpaces.map((space) => ({ key: space.id, name: space.name, line: REPOST_COPY.spaceLine, on: false, onPick: () => onStartPost(thing, written, spaceDraftOf(spaceWork as WorkTarget, postsOf(written).map((post) => post.words).filter(Boolean).join("\n\n"), space.id, pieces)) })),
        ]}
      />
      {me ? <AttachWorkMenu userId={me} chosen={chosen} onToggle={(piece) => (chosen.has(pieceKey(piece.input)) ? takeOut(at, pieceKey(piece.input)) : attach(piece))} onAdd={attach} over={LAYER.promptWindow} trigger={<AttachChip phone={phone} />} /> : null}
    </div>
  );
  const name = profile?.display_name?.trim() || profile?.username || REPOST_COPY.you;
  const preview = (
    /* From 768 the window is one step up from the feed, so the tile's ground is too. A phone's window is the page's own ground. */
    <div data-window-preview={target.kind} style={phone ? undefined : { ["--module" as string]: t.control }}>
      {work ? <Original key={target.kind} work={work} size={size} live={false} tight={tight} /> : <PostPreview pressed={pressed} waiting={waiting} size={size} tight={tight} />}
    </div>
  );
  const body = (
    <ThreadBox
      posts={posts}
      reads={readsOf}
      writer={{ id: me ?? "signed-out", name, avatarUrl: profile?.avatar_url ?? null }}
      buildSlug={slug}
      phone={phone}
      original={preview}
      onWords={(index, words) => put(index, { words })}
      onTakeOut={takeOut}
      onAdd={() => {
        setWritten((was) => ({ ...was, later: [...was.later, newPost()] }));
        setWriting(posts.length);
      }}
      onRemove={(index) => {
        setFull(null);
        setWritten((was) => ({ ...was, later: was.later.filter((_, i) => i !== index - 1) }));
        setWriting(index - 1);
      }}
      onWriting={setWriting}
    />
  );
  const words = [full ?? notice, watch.changed && !watch.gone ? REPOST_COPY.changedHere : null].filter(Boolean).join("\n");
  const said = words ? (
    <p role="alert" data-testid="repost-notice" style={{ ...small(t.text), padding: phone ? "0 16px 10px" : "0 24px 12px", whiteSpace: "pre-line" }}>
      {words}
    </p>
  ) : null;

  return (
    <Dialog.Root open onOpenChange={(open) => !open && leave()}>
      <Dialog.Portal>
        <Dialog.Overlay style={scrimAt(LAYER.promptWindow)} />
        <Dialog.Content
          ref={content}
          data-testid="repost-window"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            // A phone's keyboard would cover the thing before it has been seen, so there the words wait for a press.
            if (phone) content.current?.querySelector<HTMLElement>("[data-repost-send]")?.focus({ preventScroll: true });
            else {
              const box = wordsBox();
              box?.focus({ preventScroll: true });
              box?.setSelectionRange(box.value.length, box.value.length);
            }
          }}
          // The provider gives the focus back to what opened it.
          onCloseAutoFocus={(event) => event.preventDefault()}
          style={
            phone
              ? { position: "fixed", inset: 0, bottom: inset, zIndex: LAYER.promptWindow, background: t.bg, color: t.text, fontFamily: FIGTREE, display: "flex", flexDirection: "column", outline: "none", paddingTop: "env(safe-area-inset-top)" }
              : { position: "fixed", top: WINDOW_TOP, left: "50%", transform: "translateX(-50%)", zIndex: LAYER.promptWindow, ...frameStyle(WIDTH), maxHeight: `calc(100dvh - ${2 * WINDOW_TOP}px)`, outline: "none" }
          }
        >
          <div inert={asking || undefined} style={{ flex: "1 1 auto", minHeight: 0, display: "flex", flexDirection: "column" }}>
            {phone ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 60, padding: "0 16px", flex: "none" }}>
                <CloseButton phone onClick={leave} />
                <Dialog.Title style={VISUALLY_HIDDEN}>{REPOST_COPY.repost}</Dialog.Title>
                {act}
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 24px 12px", flex: "none" }}>
                <Dialog.Title style={{ margin: 0, fontFamily: FIGTREE, fontSize: 20, fontWeight: 500, lineHeight: "26px", color: t.text }}>{REPOST_COPY.repost}</Dialog.Title>
                <CloseButton phone={false} onClick={leave} />
              </div>
            )}
            <div style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: phone ? "4px 16px 16px" : "4px 24px 20px" }}>{body}</div>
            {said}
            <div data-testid="repost-controls" style={{ flex: "none", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: phone ? "8px 16px calc(8px + env(safe-area-inset-bottom))" : "14px 24px 18px", borderTop: `1px solid ${t.hairlineModule}` }}>
              {controls}
              {phone ? null : act}
            </div>
          </div>
          {asking ? (
            <KeepWords
              onKeep={() => {
                keepDraft(me, thing.target, written);
                onClose();
              }}
              onDiscard={() => {
                dropDraft(me, thing.target);
                onClose();
              }}
              onContinue={goOn}
            />
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default RepostWindow;
