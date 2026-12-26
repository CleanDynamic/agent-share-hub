/* UX-06 Part 1, Synth 11: the Thread's replies. PURE: typed props, no fetching, no `useAuth()`, no router hooks but `Link`.

   A reply has no box: `Avatar` 24, the name 15/600, the handle and age 15 in Text 3, the text 15, attachments as the post card
   draws them, then a row of text buttons (13 in Text 3, 16 apart). A `--hairline` between replies, none after the last. Replies
   to a reply sit 34 in; two levels are drawn, and a deeper branch is `View 3 more replies`. A pinned reply is the same reply
   inside a Card (the Card fill, radius 12, no border), with `Pinned by @maya` after its age. */

import { forwardRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { Avatar } from "@/components/brand/Avatar";
import { MobileIcon } from "@/components/brand/MobileIcon";
import { PhoneNameLink } from "@/components/phone/PhoneNameLink";
import type { MobileIconName } from "@/components/brand/mobileIcons";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { AttachmentView, PicturesBlock } from "@/components/post/PostCard";
import { ReferenceText } from "@/components/references/ReferenceText";
import { PostControl } from "@/components/post/postControls";
import type { CardAttachment } from "@/components/post/postCardModel";
import { useRemoveMyWork, type RemoveMyWork } from "@/components/reposts/useRemoveMyWork";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { DashedSlot } from "@/components/vision/DashedSlot";
import { PageLink } from "@/lib/routing/PageLink";
import { ring } from "@/lib/theme/controls";
import { TOUCH_MIN } from "@/lib/theme/density";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { replyAnchor } from "@/lib/reposts/threads";
import { BLOCK_COPY, isCollapsed } from "@/lib/settings/blocks";

import type { ReplyItem, StepSource } from "./postModel";

export { replyAnchor };

/** A menu opened from the page stands above the page's own layers. */
export const MENU_Z = 80;

/** The phone's pinned reply Card: padding 12 14 (prompt 21). */
const PHONE_CARD_PAD = "12px 14px";

/** The phone reply's 28 avatar and its text: a 10 gap (the avatar's 28 plus 10 is the 38 a reply to a reply indents). */
const PHONE_REPLY_GAP: CSSProperties = { columnGap: "10px" };

const plain: CSSProperties = { fontFamily: FIGTREE, margin: 0 };

/** What the Thread can do to a reply. */
export interface ReplyActions {
  onReply: (replyId: string) => void;
  onLike: (replyId: string, on: boolean) => void;
  onPin: (replyId: string) => void;
  onUnpin: (replyId: string) => void;
  onHide: (replyId: string, reason: string) => void;
  /** The address of a deeper branch: `View 3 more replies`. */
  branchHref: (replyId: string) => string;
  /** Part 4: `Add to a draft` for an attached step. Absent: not offered. */
  renderAddToDraft?: (step: StepSource) => ReactNode;
  /** UX-09 P8: Report a reply (everyone but its author). Absent: not offered. */
  onReport?: (replyId: string) => void;
  /** UX-15 P5: "Block @maya" in a reply's `···` (everyone but its author). Absent: not offered. */
  onBlock?: (replyId: string) => void;
  /** UX-15 P5: the people the reader blocked. Their replies collapse to one row; the thread around them reads as before. */
  blockedAuthors?: ReadonlySet<string>;
}

/** A text button: 13 in Text 3, no box, underlined at once under a fine pointer's hover. On a phone its hit area is 44 high. */
export const TextButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { icon?: MobileIconName }>(function TextButton({ children, style, type = "button", icon, ...rest }, ref) {
  const phone = useIsPhone();
  const { state, handlers } = useInteractive<HTMLButtonElement>({
    onMouseEnter: rest.onMouseEnter as never,
    onMouseLeave: rest.onMouseLeave as never,
    onFocus: rest.onFocus as never,
    onBlur: rest.onBlur as never,
    onPointerDown: rest.onPointerDown as never,
    onPointerUp: rest.onPointerUp as never,
  });
  const reach = phone ? (TOUCH_MIN - 16) / 2 : 0;
  return (
    <button
      ref={ref}
      type={type}
      {...rest}
      {...handlers}
      style={{
        ...plain,
        /* A text link button: 24 high with 4 either side; on a phone the padding reaches 44 and the margin keeps the line. */
        ...(phone && icon ? { display: "inline-flex", alignItems: "center", gap: 6, minHeight: TOUCH_MIN, padding: "0 8px", margin: 0 } : phone ? { padding: `${reach}px 0`, margin: `${-reach}px 0` } : { display: "inline-flex", alignItems: "center", height: 24, padding: "0 4px" }),
        background: "none",
        border: 0,
        borderRadius: r.control,
        fontSize: 13,
        lineHeight: "16px",
        color: state.hovered ? t.text2 : t.label,
        cursor: "pointer",
        whiteSpace: "nowrap",
        textDecoration: state.hovered ? "underline" : "none",
        textUnderlineOffset: 3,
        ...ring(state.focusVisible),
        ...style,
      }}
    >
      {phone && icon ? <MobileIcon name={icon} size={16} /> : null}
      {children}
    </button>
  );
});

/** The reply's `···` menu: Pin or Unpin for the post's author and moderators, Hide for moderators, Report for everyone but its author. RP-09: taking work out of it, for whoever built the work. */
function ReplyMenu({ reply, actions, onAsk, takeOut }: { reply: ReplyItem; actions: ReplyActions; onAsk: () => void; takeOut?: RemoveMyWork }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <TextButton aria-label="More for this reply">···</TextButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" style={{ zIndex: MENU_Z }}>
        {reply.canPin ? reply.pinnedBy ? <DropdownMenuItem onSelect={() => actions.onUnpin(reply.id)}>Unpin</DropdownMenuItem> : <DropdownMenuItem onSelect={() => actions.onPin(reply.id)}>Pin</DropdownMenuItem> : null}
        {reply.canHide ? <DropdownMenuItem onSelect={onAsk}>Hide</DropdownMenuItem> : null}
        {takeOut ? <DropdownMenuItem onSelect={takeOut.onSelect}>{takeOut.label}</DropdownMenuItem> : null}
        {reply.canReport && actions.onReport ? <DropdownMenuItem onSelect={() => actions.onReport?.(reply.id)}>Report</DropdownMenuItem> : null}
        {reply.canReport && actions.onBlock && reply.author.handle ? <DropdownMenuItem onSelect={() => actions.onBlock?.(reply.id)}>{BLOCK_COPY.action(reply.author.handle)}</DropdownMenuItem> : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function HideReason({ onHide, onCancel }: { onHide: (reason: string) => void; onCancel: () => void }) {
  const [reason, setReason] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onHide(reason.trim());
      }}
      style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8, flexWrap: "wrap" }}
    >
      <input
        aria-label="Reason for hiding"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="Why is it hidden?"
        style={{ flex: "1 1 200px", minWidth: 0, height: 32, boxSizing: "border-box", padding: "0 8px", borderRadius: r.control, border: `1px solid ${t.controlBorder}`, background: t.well, color: t.text, fontFamily: FIGTREE, fontSize: 15 }}
      />
      <PostControl type="submit">Hide</PostControl>
      <PostControl onClick={onCancel}>Cancel</PostControl>
    </form>
  );
}

function Attachments({ attachments }: { attachments: readonly CardAttachment[] }) {
  if (attachments.length === 0) return null;
  const pictures = attachments.filter((entry): entry is Extract<CardAttachment, { kind: "picture" }> => entry.kind === "picture");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
      {attachments.map((attachment) =>
        attachment.kind === "picture" ? (pictures[0] === attachment ? <PicturesBlock key={attachment.key} pictures={pictures} /> : null) : <AttachmentView key={attachment.key} attachment={attachment} />,
      )}
    </div>
  );
}

/** UX-07: a reply's anatomy (its author, words and attachments), with whatever sits under it: the Thread's actions, or nothing (Home's reply groups). */
export function ReplyAnatomy({ reply, children, phone = false }: { reply: ReplyItem; children?: ReactNode; phone?: boolean }) {
  const pinned = reply.pinnedBy !== null;
  const meta = [reply.author.handle ? `@${reply.author.handle}` : null, reply.age, pinned ? `Pinned by ${reply.pinnedBy}` : null].filter(Boolean).join(" · ");
  return (
    <div style={{ display: "grid", gridTemplateColumns: phone ? "28px minmax(0, 1fr)" : "24px minmax(0, 1fr)", ...(phone ? PHONE_REPLY_GAP : { columnGap: 12 }) }}>
      <Avatar size={phone ? 28 : 24} userId={reply.author.id} name={reply.author.name} src={reply.author.avatarUrl} />
      <div style={{ minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, minHeight: phone ? 20 : 24 }}>
          {/* Prompt 21: on a phone the name and the age share one line, cut with an ellipsis. */}
          <div style={{ flex: "1 1 auto", minWidth: 0, display: "flex", flexWrap: phone ? "nowrap" : "wrap", alignItems: "center", columnGap: phone ? 4 : 6, rowGap: 4 }}>
            {phone ? (
              <PhoneNameLink handle={reply.author.handle}>{reply.author.name}</PhoneNameLink>
            ) : (
              <span style={{ ...plain, fontSize: 15, fontWeight: 600, lineHeight: "20px" }}>{reply.author.name}</span>
            )}
            <span style={{ ...plain, fontSize: 15, lineHeight: "20px", color: t.label, ...(phone ? { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } : null) }}>{meta}</span>
            {reply.about ? (
              <>
                <span style={{ ...plain, fontSize: 15, lineHeight: "20px", color: t.label }}>· on</span>
                <DashedSlot data-testid="reply-about" style={{ display: "inline-flex", alignItems: "center", height: 20, padding: "0 6px", ...plain, fontSize: 13, color: t.text2 }}>
                  {reply.about}
                </DashedSlot>
              </>
            ) : null}
          </div>
        </div>
        {reply.answering ? (
          <p data-testid="reply-answering" style={{ ...plain, fontSize: 13, lineHeight: "18px", color: t.label }}>
            {reply.answering}
          </p>
        ) : null}
        {reply.body ? <p style={{ ...plain, marginTop: 4, fontSize: 15, lineHeight: "20px", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}><ReferenceText text={reply.body} /></p> : null}
        <Attachments attachments={reply.attachments} />
        {reply.aiLabel ? (
          <p data-testid="reply-ai-label" style={{ ...plain, marginTop: 8, fontSize: 13, lineHeight: "20px", color: t.label }}>
            {reply.aiLabel}
          </p>
        ) : null}
        {reply.checking ? (
          <div data-testid="reply-checking" role="status" style={{ ...plain, marginTop: 8, fontSize: 13, lineHeight: "20px", color: t.label }}>
            Checking
          </div>
        ) : null}
        {children}
      </div>
    </div>
  );
}

const NO_ONE: ReadonlySet<string> = new Set();

/** One reply, its actions, and (at the first level) its own replies. */
export function Reply({ reply, actions, last, box }: { reply: ReplyItem; actions: ReplyActions; last: boolean; box?: { at: string; node: ReactNode } }) {
  const [asking, setAsking] = useState(false);
  const phone = useIsPhone();
  const pinned = reply.pinnedBy !== null;
  const takeOut = useRemoveMyWork()(reply.id, reply.checking ? undefined : reply.takeOut);
  const collapsed = isCollapsed(reply.author.id, actions.blockedAuthors ?? NO_ONE);
  const content = collapsed ? (
    <p data-testid="reply-collapsed" style={{ ...plain, fontSize: 15, lineHeight: "20px", color: t.label }}>
      {BLOCK_COPY.collapsedReply}
    </p>
  ) : (
    <ReplyAnatomy reply={reply} phone={phone}>
        <div role="group" aria-label={`Actions for ${reply.author.name}'s reply`} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: phone ? 8 : 16, rowGap: 8, marginTop: phone ? 0 : 8 }}>
          <TextButton icon="reply" onClick={() => actions.onReply(reply.id)}>Reply</TextButton>
          <TextButton icon={reply.liked ? "heartf" : "heart"} aria-pressed={reply.liked} onClick={() => actions.onLike(reply.id, !reply.liked)} style={reply.liked ? { color: t.text } : undefined}>
            {reply.likes > 0 ? `Like ${reply.likes}` : "Like"}
          </TextButton>
          {reply.build ? (
            <>
              <LinkText to={reply.build.to}>Open build</LinkText>
              <LinkText to={reply.build.rebuildTo}>Rebuild</LinkText>
            </>
          ) : null}
          {reply.step && actions.renderAddToDraft ? actions.renderAddToDraft(reply.step) : null}
          {takeOut || reply.canPin || reply.canHide || (reply.canReport && (actions.onReport || actions.onBlock)) ? <ReplyMenu reply={reply} actions={actions} takeOut={takeOut} onAsk={() => setAsking(true)} /> : null}
        </div>
        {asking ? (
          <HideReason
            onHide={(reason) => {
              setAsking(false);
              actions.onHide(reply.id, reason);
            }}
            onCancel={() => setAsking(false)}
          />
        ) : null}
        {reply.more > 0 ? (
          <div style={{ marginTop: 8 }}>
            <LinkText to={actions.branchHref(reply.id)} same>{`View ${reply.more} more ${reply.more === 1 ? "reply" : "replies"}`}</LinkText>
          </div>
        ) : null}
    </ReplyAnatomy>
  );

  return (
    <li id={replyAnchor(reply.id)} data-testid="reply" data-depth={reply.depth} style={{ listStyle: "none", padding: phone ? "8px 0" : "16px 0", borderBottom: last || phone ? "none" : `1px solid ${t.hairline}` }}>
      {pinned && !collapsed ? <div data-testid="reply-pinned" style={{ background: t.module, borderRadius: 12, padding: phone ? PHONE_CARD_PAD : 16 }}>{content}</div> : content}
      {box?.at === reply.id ? <div style={{ marginTop: 16 }}>{box.node}</div> : null}
      {reply.children.length > 0 ? (
        <ol aria-label={`Replies to ${reply.author.name}`} style={{ margin: phone ? `0 0 0 ${reply.depth >= 1 ? 0 : 38}px` : "8px 0 0 34px", padding: 0 }}>
          {reply.children.map((child, index) => (
            <Reply key={child.id} reply={child} actions={actions} last={index === reply.children.length - 1} box={box} />
          ))}
        </ol>
      ) : null}
    </li>
  );
}

/** A link drawn as a text button: a reply's Open build and Rebuild (other pages, through `PageLink`), and `View 3 more replies`
    (this page with new parameters: a plain link, so nothing fades). */
function LinkText({ to, same = false, children }: { to: string; same?: boolean; children: ReactNode }) {
  const { state, handlers } = useInteractive<HTMLAnchorElement>();
  const Tag = same ? Link : PageLink;
  const phone = useIsPhone();
  return (
    <Tag to={to} {...handlers} style={{ ...plain, display: "inline-flex", alignItems: "center", height: phone ? TOUCH_MIN : 24, padding: "0 4px", fontSize: 13, lineHeight: "16px", color: state.hovered ? t.text2 : t.label, textDecoration: state.hovered ? "underline" : "none", textUnderlineOffset: 3, borderRadius: r.control, whiteSpace: "nowrap", ...ring(state.focusVisible) }}>
      {children}
    </Tag>
  );
}

/** The Thread's list. */
export function ReplyList({ items, actions, box }: { items: readonly ReplyItem[]; actions: ReplyActions; box?: { at: string; node: ReactNode } }) {
  return (
    <ol aria-label="Replies" style={{ margin: 0, padding: 0 }}>
      {items.map((reply, index) => (
        <Reply key={reply.id} reply={reply} actions={actions} last={index === items.length - 1} box={box} />
      ))}
    </ol>
  );
}
