/* CL-07: the build's title, edited in place in the composer, on a computer and on a phone (whose editor had it first). It is
   written when focus leaves it or on Enter; Escape puts back what was there. A live build keeps a title: emptied, the field goes
   back to the last one and says why. */

import { useEffect, useRef, useState, type CSSProperties } from "react";

import { LIVE_NEEDS_TITLE, refusesLiveTitle } from "@/lib/build/publish";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";

import { UNTITLED, isUntitled } from "./composeModel";
import { Alert } from "./modalRecipes";

/** What Add title in the checklist gives focus to. */
export const TITLE_FIELD_ID = "composer-title";

export function TitleField({ title, onTitle, live = false, testId, style }: { title: string; onTitle: (title: string) => void; live?: boolean; testId: string; style: CSSProperties }) {
  const untitled = isUntitled(title);
  const kept = untitled ? "" : title.trim();
  const [draft, setDraft] = useState(kept);
  const [refused, setRefused] = useState(false);
  const editing = useRef(false);
  useEffect(() => {
    if (!editing.current) setDraft(isUntitled(title) ? "" : title.trim());
  }, [title]);
  const { state, handlers } = useInteractive<HTMLInputElement>();
  const commit = () => {
    editing.current = false;
    const next = draft.trim();
    if (next === kept) return;
    if (live && refusesLiveTitle("published", next)) {
      setDraft(kept);
      setRefused(true);
      return;
    }
    onTitle(next);
  };
  return (
    <>
      {/* The page's heading, for the arrival focus and screen readers; the field below is what is seen. */}
      <h1 data-testid="sandbox-heading" className="sr-only">
        {untitled ? UNTITLED : kept}
      </h1>
      {/* index.css gives every input its parent's size (`font-size: inherit !important`), so the size is set here as well. */}
      <div style={{ fontSize: style.fontSize, minWidth: 0 }}>
        <input
          id={TITLE_FIELD_ID}
          aria-label="Title"
          data-testid={testId}
          /* The global field rule's opt-out: the title sits on the page, with no field edge or well. */
          data-notepad-field=""
          value={draft}
          placeholder={UNTITLED}
          title={draft || undefined}
          autoComplete="off"
          enterKeyHint="done"
          onFocus={(event) => {
            editing.current = true;
            setRefused(false);
            handlers.onFocus?.(event);
          }}
          onBlur={(event) => {
            commit();
            handlers.onBlur?.(event);
          }}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") {
              setDraft(kept);
              editing.current = false;
              event.currentTarget.blur();
            }
          }}
          style={{ display: "block", boxSizing: "border-box", width: "100%", minWidth: 0, margin: 0, padding: 0, border: 0, borderRadius: r.control, background: "transparent", color: t.text, textOverflow: "ellipsis", outline: "none", ...style, ...ring(state.focusVisible) }}
        />
      </div>
      {refused ? <Alert>{LIVE_NEEDS_TITLE}</Alert> : null}
    </>
  );
}
