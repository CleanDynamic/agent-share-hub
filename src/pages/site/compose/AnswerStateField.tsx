/* AG-04 Part 2: under a question's own controls, the answers that are no value. Not shared is always there; the others are one link
   away. While one that stands in place of the value is chosen, the controls above are dimmed and can't be used, and hold what they
   held: taking the state off brings the answer back. */

import { useState, type ReactNode } from "react";

import { Checkbox } from "@/components/brand/Checkbox";
import { ANSWER_COPY, CHOSEN_STATES, hidesValue, type ChosenState } from "@/lib/agents/answerSource";
import { t } from "@/lib/theme/tokens";

import { BODY_TEXT, Block, Inline, TextLink } from "./modalRecipes";

export function AnswerStateField({ label, state, onChange, children, phone }: { label: string; state: ChosenState | null; onChange: (next: ChosenState | null) => void; children: ReactNode; phone: boolean }) {
  const [open, setOpen] = useState(false);
  const all = open || (state !== null && state !== "not_shared");
  const off = hidesValue(state);
  return (
    <>
      <div inert={off} style={off ? { filter: t.dimFilter } : undefined}>
        {children}
      </div>
      <Block noRule label={ANSWER_COPY.group(label)} testId="answer-state">
        {(all ? CHOSEN_STATES : CHOSEN_STATES.slice(0, 1)).map((value) => (
          <label key={value} style={BODY_TEXT}>
            <Inline>
              <Checkbox checked={state === value} onChange={(event) => onChange(event.target.checked ? value : null)} />
              {ANSWER_COPY.state[value]}
            </Inline>
          </label>
        ))}
        {all ? null : (
          <span>
            <TextLink phone={phone} onClick={() => setOpen(true)}>
              {ANSWER_COPY.others}
            </TextLink>
          </span>
        )}
      </Block>
    </>
  );
}
