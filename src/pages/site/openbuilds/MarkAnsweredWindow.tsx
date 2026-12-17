/* CM-05 Part 2: Mark answered, in the WD recipe (`ModalShell`: a full sheet on a phone).

   Header: the eyebrow "<kind> · <space>", the title "Mark answered", the place line the post's title. Then "What helped?": the hint,
   each reply as a checkbox row (the author and age, then its first line or its attachment's name), and "Note", Optional, a growing
   box. Then "Shown above the replies": what readers will see. The footer says "Only you can mark or undo this", and Mark answered.

   Choosing nothing is fine: the starter may pick replies, add a note, or neither. Only the starter is offered it (the page decides),
   and never on Discuss. Before the CM-05 migration is applied the page opens no window: Answered works as it did, with no note. */

import { useState } from "react";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { Checkbox } from "@/components/ui/checkbox";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { Block, BlockHead, FieldArea, HINT, Hint, MODAL_WIDTH } from "../compose/modalRecipes";
import { ModalForm, ModalShell } from "../compose/ModalFrame";
import { AnswerNoteBox } from "./AnswerNote";

export const MARK_ANSWERED_COPY = {
  title: "Mark answered",
  eyebrow: (kind: string, space: string | null) => (space ? `${kind} · ${space}` : kind),
  helped: "What helped?",
  hint: "Choose replies, add a note, or mark answered without choosing.",
  note: "Note",
  optional: "Optional",
  preview: "Shown above the replies",
  footer: "Only you can mark or undo this",
  submit: "Mark answered",
  noReplies: "No replies yet. You can still mark it answered, with a note or without.",
} as const;

/** One reply as the window lists it. */
export interface AnswerChoice {
  id: string;
  author: string;
  age: string;
  /** Its first line, or its attachment's name when it has no words. */
  line: string;
}

export interface MarkAnsweredWindowProps {
  /** "Ask for help", the post's kind as a person reads it. */
  kind: string;
  space: string | null;
  title: string;
  /** The starter's name, for the preview. */
  starter: string;
  replies: readonly AnswerChoice[];
  /** What was chosen last time, when it is marked again. */
  initial?: { note: string | null; replyIds: readonly string[] };
  onClose: () => void;
  onMark: (what: { note: string | null; replyIds: string[] }) => void;
}

export function MarkAnsweredWindow({ kind, space, title, starter, replies, initial, onClose, onMark }: MarkAnsweredWindowProps) {
  const phone = useIsPhone();
  const [chosen, setChosen] = useState<string[]>(() => (initial?.replyIds ?? []).filter((id) => replies.some((reply) => reply.id === id)));
  const [note, setNote] = useState(initial?.note ?? "");
  const toggle = (id: string, on: boolean) => setChosen((was) => (on ? replies.map((reply) => reply.id).filter((one) => one === id || was.includes(one)) : was.filter((one) => one !== id)));
  const picked = replies.filter((reply) => chosen.includes(reply.id));

  const form = (
    <ModalForm phone={phone} onSubmit={() => onMark({ note: note.trim() || null, replyIds: chosen })} missing={null} addLabel={MARK_ANSWERED_COPY.submit} status={MARK_ANSWERED_COPY.footer}>
      <Block noRule>
        <BlockHead heading label={MARK_ANSWERED_COPY.helped} id="ma-helped" />
        <Hint>{MARK_ANSWERED_COPY.hint}</Hint>
        <div role="group" aria-labelledby="ma-helped" data-testid="ma-replies" style={{ display: "flex", flexDirection: "column", marginTop: 8 }}>
          {replies.length === 0 ? <Hint>{MARK_ANSWERED_COPY.noReplies}</Hint> : null}
          {replies.map((reply, index) => (
            <label key={reply.id} htmlFor={`ma-${reply.id}`} style={{ display: "flex", gap: 12, padding: "8px 0", cursor: "pointer", borderTop: index ? `1px solid ${t.hairline}` : undefined, minWidth: 0 }}>
              <Checkbox id={`ma-${reply.id}`} checked={chosen.includes(reply.id)} onCheckedChange={(next) => toggle(reply.id, next === true)} style={{ marginTop: 3 }} />
              <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                <span style={{ fontFamily: FIGTREE, fontSize: 15, lineHeight: "22px", fontWeight: 500, color: t.text }}>
                  {reply.author}
                  <span style={{ fontWeight: 400, color: t.label }}>{` · ${reply.age}`}</span>
                </span>
                <span style={{ fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", color: t.text2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{reply.line}</span>
              </span>
            </label>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 12 }}>
          <BlockHead label={MARK_ANSWERED_COPY.note} htmlFor="ma-note">
            <span style={HINT}>{MARK_ANSWERED_COPY.optional}</span>
          </BlockHead>
          <FieldArea id="ma-note" phone={phone} rows={2} titled={false} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />
        </div>
      </Block>

      <Block>
        <BlockHead heading label={MARK_ANSWERED_COPY.preview} />
        <AnswerNoteBox starter={starter} note={note.trim() || null} helped={picked.map((reply) => ({ id: reply.id, label: `${reply.author}, ${reply.age}` }))} />
      </Block>
    </ModalForm>
  );

  return (
    <ModalShell open onOpenChange={(next) => !next && onClose()} title={MARK_ANSWERED_COPY.title} eyebrow={MARK_ANSWERED_COPY.eyebrow(kind, space)} place={title} width={MODAL_WIDTH.standard} testId="mark-answered-window">
      {form}
    </ModalShell>
  );
}

export default MarkAnsweredWindow;
