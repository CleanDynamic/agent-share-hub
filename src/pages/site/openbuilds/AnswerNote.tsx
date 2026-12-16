/* CM-05 Part 3: what readers see above the replies once the starter marked the post answered.

   A box in the control fill, radius 8, padding 12 16: "<Name> marked this answered" at 15/22 500; the note in quotes at 15/22
   `--text2`; "These replies helped:" at 13 `--label` with a text link to each chosen reply, which jumps to it. Replies stay in time
   order below it: none moves and none is labelled best, accepted or correct. The starter sees "Undo answered" beside it.

   The same box is the window's preview (`MarkAnsweredWindow`), with no links to follow and no Undo. */

import { PostControl } from "@/components/post/postControls";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { replyAnchor } from "./PostReplies";

export const ANSWER_NOTE_COPY = {
  marked: (name: string) => `${name} marked this answered`,
  helped: "These replies helped:",
  undo: "Undo answered",
} as const;

export interface AnswerNoteBoxProps {
  /** The starter's first name. */
  starter: string;
  note: string | null;
  /** The chosen replies, in the starter's order: their id and the link's words ("Kit Ward, 5h"). */
  helped: readonly { id: string; label: string }[];
  /** The starter's own: Undo answered. */
  onUndo?: () => void;
  /** On the page, links jump to the reply; in the window's preview they are words. */
  links?: boolean;
}

export function AnswerNoteBox({ starter, note, helped, onUndo, links = false }: AnswerNoteBoxProps) {
  return (
    <section data-testid="answer-note" aria-label={ANSWER_NOTE_COPY.marked(starter)} style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "8px 16px", background: t.control, borderRadius: 8, padding: "12px 16px", fontFamily: FIGTREE, minWidth: 0 }}>
      {/* Undo sits beside the words, and goes under them when the words would have less than 240 (a phone). */}
      <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: "1 1 240px", minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 15, lineHeight: "22px", fontWeight: 500, color: t.text }}>{ANSWER_NOTE_COPY.marked(starter)}</p>
        {note ? <p data-testid="answer-note-words" style={{ margin: 0, fontSize: 15, lineHeight: "22px", color: t.text2, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{`“${note}”`}</p> : null}
        {helped.length > 0 ? (
          <p style={{ margin: 0, fontSize: 13, lineHeight: "20px", color: t.label }}>
            {ANSWER_NOTE_COPY.helped}
            {helped.map((reply) => (
              <span key={reply.id} style={{ marginLeft: 12 }}>
                {links ? (
                  <a href={`#${replyAnchor(reply.id)}`} data-testid="answer-note-reply" style={{ color: t.text2, textDecoration: "underline", textUnderlineOffset: 3 }}>
                    {reply.label}
                  </a>
                ) : (
                  <span style={{ color: t.text2, textDecoration: "underline", textUnderlineOffset: 3 }}>{reply.label}</span>
                )}
              </span>
            ))}
          </p>
        ) : null}
      </div>
      {onUndo ? <PostControl onClick={onUndo}>{ANSWER_NOTE_COPY.undo}</PostControl> : null}
    </section>
  );
}
