/* RP-03: the repost window. From 768 it is 600 wide, 48 from the top, in the step windows' own frame; below, the whole screen, with Close
   at the left and Repost at the right of its bar, so the keyboard never covers either, and the controls in a bar that rides above the
   keyboard. It stands over the step viewer and the session reader, and gives the focus back to what opened it.

   The tile is what the feed will show, and can't be pressed here. */

import * as Dialog from "@radix-ui/react-dialog";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/brand/Button";
import { MobileIcon } from "@/components/brand/MobileIcon";
import { VISUALLY_HIDDEN } from "@/components/brand/VisuallyHidden";
import { useBuildReader } from "@/components/build/useBuildReader";
import { useKeyboardInset } from "@/components/phone/useKeyboardInset";
import { splitPost } from "@/components/post/postCardModel";
import { useIsPhone } from "@/components/shell/useMinWidth";
import type { XSize } from "@/components/gallery/xFeed";
import { useAuth } from "@/contexts/AuthContext";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { readPostAlone } from "@/lib/reposts/posts";
import { sameTarget, scopesOf, type Scope } from "@/lib/reposts/scopes";
import type { RepostTarget } from "@/lib/reposts/types";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { LAYER } from "@/pages/site/compose/layers";
import { WINDOW_TOP, frameStyle, scrimAt } from "@/pages/site/compose/modalRecipes";
import { menuItem, menuSurface } from "@/pages/site/compose/refinedStyles";

import { Gone, Original, type Work } from "./Original";
import { By, small } from "./repostParts";
import type { RepostThing } from "./repostsContext";

const WIDTH = 600;
/** A phone's screen with the keyboard up, where the keyboard shrinks the page in place of covering it. */
const SHORT_SCREEN = 560;

export interface RepostWindowProps {
  thing: RepostThing;
  /** Why the last try didn't go. */
  notice?: string;
  onClose: () => void;
  onRepost: (thing: RepostThing) => void;
  onSignIn: (thing: RepostThing) => void;
}

const CHIP: CSSProperties = { appearance: "none", border: 0, borderRadius: 999, background: t.control, color: t.text, height: 36, padding: "0 12px", display: "inline-flex", alignItems: "center", gap: 6, fontFamily: FIGTREE, fontSize: 14, fontWeight: 500, lineHeight: "20px", whiteSpace: "nowrap", cursor: "pointer" };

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
        <button type="button" data-testid={testId} aria-label={`${label}: ${value}`} {...handlers} style={{ ...CHIP, ...(phone ? { height: 44, background: t.module } : null), ...ring(state.focusVisible) }}>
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

/** A post being passed on: whose it is, its title and its first words. */
function PostTile({ postId, tight }: { postId: string; tight: boolean }) {
  const { data, isPending } = useQuery({ queryKey: ["reposts", "post", postId], queryFn: () => readPostAlone(postId), staleTime: 60_000, refetchOnWindowFocus: false });
  if (isPending) return <div aria-busy="true" style={{ background: t.module, borderRadius: 14, minHeight: 96 }} />;
  if (!data) return <Gone>{REPOST_COPY.gone.post}</Gone>;
  const { heading, text } = splitPost(data);
  const author = data.author ?? { id: data.authorId, handle: null, name: null, avatarUrl: null };
  return (
    <div inert data-testid="original-post" style={{ background: t.module, borderRadius: 14, padding: 14 }}>
      <By person={author} live={false} />
      <p style={{ margin: "6px 0 0", fontFamily: FIGTREE, fontSize: 15, fontWeight: text ? 600 : 400, lineHeight: "20px", color: t.text, overflowWrap: "anywhere" }}>{heading}</p>
      {text && !tight ? <p style={{ margin: "4px 0 0", fontFamily: FIGTREE, fontSize: 15, lineHeight: "20px", color: t.text2, overflowWrap: "anywhere", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 4, overflow: "hidden" }}>{text}</p> : null}
    </div>
  );
}

export function RepostWindow({ thing, notice, onClose, onRepost, onSignIn }: RepostWindowProps) {
  const phone = useIsPhone();
  const size: XSize = phone ? "phone" : "desktop";
  const { isLoggedIn } = useAuth();
  const inset = useKeyboardInset();
  const content = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<RepostTarget>(thing.target);
  const reading = useBuildReader(thing.slug, target.kind !== "post");

  const scopes = useMemo<Scope[]>(() => scopesOf(thing.target, reading.view), [thing.target, reading.view]);
  const tight = phone && (inset > 0 || (typeof window !== "undefined" && window.innerHeight < SHORT_SCREEN));
  const work: Work | null =
    target.kind === "post"
      ? null
      : {
          of: target.kind,
          buildId: target.buildId,
          slug: thing.slug ?? null,
          title: reading.build?.title ?? null,
          nodeId: target.kind === "step" ? target.nodeId : null,
          sessionKey: target.kind === "session" ? target.sessionKey : null,
          builder: { id: reading.build?.builderId ?? "", handle: reading.build?.builder ?? null, name: reading.build?.builderName ?? null, avatarUrl: reading.build?.builderAvatar ?? null },
        };

  const send = () => (isLoggedIn ? onRepost({ ...thing, target }) : onSignIn({ ...thing, target }));
  const act = (
    <Button variant="primary" data-repost-send="" onClick={send}>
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
      <ChoiceMenu testId="repost-who" label={REPOST_COPY.whoLabel} value={REPOST_COPY.followers} phone={phone} choices={[{ key: "followers", name: REPOST_COPY.followers, line: REPOST_COPY.followersLine, on: true, onPick: () => undefined }]} />
    </div>
  );
  const body = (
    /* From 768 the window is one step up from the feed, so the tile's ground is too. A phone's window is the page's own ground. */
    <div data-window-preview={target.kind} style={phone ? undefined : { ["--module" as string]: t.control }}>
      {work ? <Original key={target.kind} work={work} size={size} live={false} tight={tight} /> : target.kind === "post" ? <PostTile postId={target.postId} tight={tight} /> : null}
    </div>
  );
  const said = notice ? (
    <p role="alert" data-testid="repost-notice" style={{ ...small(t.text), padding: phone ? "0 16px 10px" : "0 24px 12px" }}>
      {notice}
    </p>
  ) : null;

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay style={scrimAt(LAYER.promptWindow)} />
        <Dialog.Content
          ref={content}
          data-testid="repost-window"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            content.current?.querySelector<HTMLElement>("[data-repost-send]")?.focus({ preventScroll: true });
          }}
          // The provider gives the focus back to what opened it.
          onCloseAutoFocus={(event) => event.preventDefault()}
          style={
            phone
              ? { position: "fixed", inset: 0, bottom: inset, zIndex: LAYER.promptWindow, background: t.bg, color: t.text, fontFamily: FIGTREE, display: "flex", flexDirection: "column", outline: "none", paddingTop: "env(safe-area-inset-top)" }
              : { position: "fixed", top: WINDOW_TOP, left: "50%", transform: "translateX(-50%)", zIndex: LAYER.promptWindow, ...frameStyle(WIDTH), maxHeight: `calc(100dvh - ${2 * WINDOW_TOP}px)`, outline: "none" }
          }
        >
          {phone ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 60, padding: "0 16px", flex: "none" }}>
              <CloseButton phone onClick={onClose} />
              <Dialog.Title style={VISUALLY_HIDDEN}>{REPOST_COPY.repost}</Dialog.Title>
              {act}
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 24px 12px", flex: "none" }}>
              <Dialog.Title style={{ margin: 0, fontFamily: FIGTREE, fontSize: 20, fontWeight: 500, lineHeight: "26px", color: t.text }}>{REPOST_COPY.repost}</Dialog.Title>
              <CloseButton phone={false} onClick={onClose} />
            </div>
          )}
          <div style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: phone ? "4px 16px 16px" : "4px 24px 20px" }}>{body}</div>
          {said}
          <div data-testid="repost-controls" style={{ flex: "none", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: phone ? "8px 16px calc(8px + env(safe-area-inset-bottom))" : "14px 24px 18px", borderTop: `1px solid ${t.hairlineModule}` }}>
            {controls}
            {phone ? null : act}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default RepostWindow;
