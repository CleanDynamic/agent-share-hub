/* Prompt 21: the reply bar on a phone's topic. Pinned to the bottom on Panel, padding 10 16 plus the bottom inset, riding above
   the keyboard: a 44 round plus ("Attach work", a half sheet with Add a file, Add a step, Build a reply and CM-06's Attach work menu), the field
   (40 tall, growing to 5 lines, radius 20, Card fill, 16px text) and Reply (main, small). ONLY THE CONTAINER IS NEW: `ReplyBox`
   keeps the logic (what is sent, refused, attached, uploaded) and hands this its state and its handlers. */

import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

import { MobileIcon } from "@/components/brand/MobileIcon";
import { VisuallyHidden } from "@/components/brand/VisuallyHidden";
import { PhoneBottomSheet } from "@/components/phone/BottomSheet";
import { PhoneRow } from "@/components/phone/PhoneRow";
import { useKeyboardInset } from "@/components/phone/useKeyboardInset";
import type { ReferenceField } from "@/components/references/useReferenceField";
import type { CardAttachment } from "@/components/post/postCardModel";
import { PostPrimary } from "@/components/post/postControls";
import { PHONE_MARGIN } from "@/components/shell/chromeSize";
import { ring } from "@/lib/theme/controls";
import { TOUCH_MIN } from "@/lib/theme/density";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { POST_CHECK_COPY } from "@/lib/openbuilds/postCheck";
import { FIGTREE } from "@/lib/theme/type";

import { AttachWorkContent, type AttachWorkMenuProps } from "./AttachWorkMenu";

/** The bar's own height, published for the page so the last reply is never hidden behind it. */
export const REPLY_BAR_VAR = "--reply-bar-h";

const FIELD_MIN = 40;
const FIELD_MAX_LINES = 5;
const LINE = 20;

/** What a card says about the one attachment: its name, in one line. */
export function attachmentLabel(attachment: CardAttachment): string {
  switch (attachment.kind) {
    case "build":
      return attachment.title;
    case "step":
      return attachment.head;
    case "piece":
      return attachment.piece.place;
    case "link":
      return "Link";
    case "picture":
      return "Picture";
    case "file":
      return attachment.name;
    default:
      return attachment.text;
  }
}

/** The phone's words for the box's actions (the wide box's, CM-06 Part 1). */
export const REPLY_BOX_WORDS = { attach: "Attach work", file: "Add a file", step: "Add a step", closeStep: "Close the step", build: "Build a reply" } as const;

function RemovePiece({ label, onRemove }: { label: string; onRemove: () => void }) {
  const remove = useInteractive<HTMLButtonElement>();
  return (
    <button type="button" aria-label={label} onClick={onRemove} {...remove.handlers} style={{ flex: "none", width: TOUCH_MIN, height: TOUCH_MIN, padding: 0, border: 0, borderRadius: r.full, background: "none", color: t.text2, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", ...ring(remove.state.focusVisible) }}>
      <MobileIcon name="close" size={20} />
    </button>
  );
}

function RoundPlus({ onPress }: { onPress: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      aria-label="Attach work"
      aria-haspopup="dialog"
      onClick={onPress}
      {...handlers}
      style={{ flex: "none", width: TOUCH_MIN, height: TOUCH_MIN, padding: 0, border: 0, borderRadius: r.full, background: t.control, color: t.text, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", ...ring(state.focusVisible) }}
    >
      <MobileIcon name="new" size={24} />
    </button>
  );
}

export interface PhoneReplyBarProps {
  id: string;
  fieldId: string;
  placeholder: string;
  /** RP-04: the field's name, when the reply goes somewhere other than this post. */
  label?: string;
  /** The field's value and handlers (CN-04: it completes references). */
  field: ReferenceField["field"] & { onBlur: () => void };
  /** The references offered, over the field. */
  list: ReactNode;
  area: RefObject<HTMLTextAreaElement>;
  /** The signed-in reader; null: Reply goes to sign in. */
  viewerId: string | null;
  signInTo: string;
  hasContent: boolean;
  uploading: boolean;
  onSend: () => void;
  /** CM-06: Attach work's menu, the same as the wide box's, in the sheet. */
  menu: AttachWorkMenuProps | null;
  onFile: () => void;
  onTile: () => void;
  /** RP-06: the bar's button, "Post" for the next post of a thread. */
  act?: string;
  /** RP-06: only the reader's own work can go in: no file and no step written here. */
  workOnly?: boolean;
  tileOpen: boolean;
  /** CM-06 Part 4: Build a reply's address. Absent: not offered. */
  buildReplyTo?: string;
  /** CS-10: Suggest an edit to the step the reply is about. Absent: not offered. */
  suggestion?: { label: string; onSelect: () => void };
  /** "On Step 4 · Prompt" with its Remove. */
  about: { label: string } | null;
  onRemoveAbout: () => void;
  /** RP-05: the reader's own work in the reply, as the tiles readers will see. */
  work?: ReactNode;
  /** CM-06: every file in the reply, each with Remove. */
  attachments: readonly { key: string; label: string; onRemove: () => void }[];
  /** The step tile's editor, when open. */
  tile: ReactNode;
  notice: string | null;
}

export function PhoneReplyBar(props: PhoneReplyBarProps) {
  const keyboard = useKeyboardInset();
  const [sheet, setSheet] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const aboutRemove = useInteractive<HTMLButtonElement>();

  // The page's replies keep this much room under them.
  useLayoutEffect(() => {
    const node = bar.current;
    if (!node) return;
    const publish = () => document.documentElement.style.setProperty(REPLY_BAR_VAR, `${node.getBoundingClientRect().height}px`);
    publish();
    if (typeof ResizeObserver === "undefined") return () => document.documentElement.style.removeProperty(REPLY_BAR_VAR);
    const observer = new ResizeObserver(publish);
    observer.observe(node);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty(REPLY_BAR_VAR);
    };
  }, []);

  // The field grows to five lines, then scrolls.
  const grow = (node: HTMLTextAreaElement | null) => {
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(Math.max(node.scrollHeight, FIELD_MIN), FIELD_MAX_LINES * LINE + 20)}px`;
  };
  useLayoutEffect(() => grow(props.area.current), [props.field.value, props.area]);

  const small = (color: string) => ({ margin: 0, fontFamily: FIGTREE, fontSize: 13, lineHeight: "16px", color });
  return (
    <div
      ref={bar}
      id={props.id}
      data-testid="reply-box"
      data-bar=""
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: keyboard,
        zIndex: 30,
        boxSizing: "border-box",
        padding: `10px ${PHONE_MARGIN}px ${keyboard > 0 ? 10 : "calc(10px + env(safe-area-inset-bottom))"}`,
        background: t.surface,
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      {props.about ? (
        <p style={{ ...small(t.label), display: "flex", alignItems: "center", gap: 8 }}>
          <span>{`On ${props.about.label}`}</span>
          <button type="button" aria-label={`Remove ${props.about.label}`} onClick={props.onRemoveAbout} {...aboutRemove.handlers} style={{ ...small(t.text2), minHeight: TOUCH_MIN, padding: "0 8px", background: "none", border: 0, cursor: "pointer", ...ring(aboutRemove.state.focusVisible) }}>
            Remove
          </button>
        </p>
      ) : null}
      {props.tile}
      {props.work ? <div data-testid="reply-work" style={{ display: "flex", flexDirection: "column", gap: 14, maxHeight: "40dvh", overflowY: "auto", overscrollBehavior: "contain" }}>{props.work}</div> : null}
      {props.attachments.map((piece) => (
        <div key={piece.key} data-testid="reply-attachment" style={{ display: "flex", alignItems: "center", gap: 8, minHeight: TOUCH_MIN, padding: "0 0 0 14px", background: t.module, borderRadius: 12 }}>
          <span style={{ flex: 1, minWidth: 0, fontFamily: FIGTREE, fontSize: 15, lineHeight: "20px", color: t.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{piece.label}</span>
          <RemovePiece label={`Remove ${piece.label}`} onRemove={piece.onRemove} />
        </div>
      ))}
      {props.notice ? (
        <p role="alert" style={{ ...small(t.text), fontSize: 15, lineHeight: "20px" }}>
          {props.notice}
        </p>
      ) : null}
      <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
        {props.viewerId ? <RoundPlus onPress={() => setSheet(true)} /> : null}
        <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
          <label htmlFor={props.fieldId}>
            <VisuallyHidden>{props.label ?? "Reply"}</VisuallyHidden>
          </label>
          <textarea
            id={props.fieldId}
            ref={props.area}
            rows={1}
            className="!border-0 !shadow-none focus-visible:!outline-none"
            placeholder={props.placeholder}
            {...props.field}
            style={{ display: "block", boxSizing: "border-box", width: "100%", minHeight: FIELD_MIN, padding: "10px 16px", border: 0, borderRadius: 20, background: t.module, color: t.text, fontFamily: FIGTREE, fontSize: 16, lineHeight: `${LINE}px`, resize: "none", outline: "none" }}
          />
          {props.list}
        </div>
        {props.viewerId ? (
          <PostPrimary onClick={props.onSend} disabled={!props.hasContent || props.uploading}>
            {props.act ?? "Reply"}
          </PostPrimary>
        ) : (
          <PostPrimary to={props.signInTo}>{props.act ?? "Reply"}</PostPrimary>
        )}
      </div>
      {props.viewerId ? <p style={{ ...small(t.label), margin: 0 }}>{POST_CHECK_COPY.reminder}</p> : null}
      {props.viewerId ? (
        <PhoneBottomSheet open={sheet} onOpenChange={setSheet} title={REPLY_BOX_WORDS.attach} height="half" dirty={false}>
          <div data-testid="attach-sheet" style={{ paddingBottom: 8 }}>
            {props.workOnly ? null : (
              <>
                <PhoneRow title={REPLY_BOX_WORDS.file} lead={{ kind: "icon", icon: "image" }} onSelect={() => { setSheet(false); props.onFile(); }} />
                <PhoneRow title={props.tileOpen ? REPLY_BOX_WORDS.closeStep : REPLY_BOX_WORDS.step} lead={{ kind: "icon", icon: "session" }} onSelect={() => { setSheet(false); props.onTile(); }} />
              </>
            )}
            {props.buildReplyTo ? <PhoneRow title={REPLY_BOX_WORDS.build} lead={{ kind: "icon", icon: "new" }} to={props.buildReplyTo} /> : null}
            {props.suggestion ? <PhoneRow title={props.suggestion.label} lead={{ kind: "icon", icon: "session" }} onSelect={() => { setSheet(false); props.suggestion?.onSelect(); }} /> : null}
            {props.menu ? (
              <div style={{ padding: `8px ${PHONE_MARGIN - 8}px 0` }}>
                <AttachWorkContent {...props.menu} onAdd={(piece) => (setSheet(false), props.menu?.onAdd(piece))} />
              </div>
            ) : null}
          </div>
        </PhoneBottomSheet>
      ) : null}
    </div>
  );
}
