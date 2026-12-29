/* RE-13: a step's words while its build is being made: the ones the bar copies, with what they typed marked where it goes. Anywhere
   else, and on any other step, what it is given. */
import type { ReactNode } from "react";

import { splitVariables } from "@/lib/build/tileExtras";
import { t } from "@/lib/theme/tokens";
import { wordsOf } from "../../../../supabase/functions/_shared/making/text.ts";

import { useFollow } from "./followContext";

export function MakingText({ id, text, children }: { id: string; /** The words as the page has them. */ text: string; children: ReactNode }) {
  const follow = useFollow();
  if (!follow || follow.step.stepId !== id || !follow.copy) return children;
  const words = wordsOf(follow.copy);
  if (!words) return children;
  const typedFor = (name: string): string => (Object.prototype.hasOwnProperty.call(follow.values, name) ? follow.values[name] : "").trim();
  const parts = splitVariables(words.text);
  // Nothing of theirs in it, and the builder's words unchanged: as the page draws it, with the words to change outlined.
  if (words.text === text && !parts.some((part) => part.variable && typedFor(part.text))) return children;
  return parts.map((part, at) =>
    part.variable && typedFor(part.text) ? (
      <mark key={at} data-testid="filled-in" title={part.text} style={{ background: t.control, color: "inherit", borderRadius: 4, padding: "0 2px" }}>{follow.values[part.text]}</mark>
    ) : (
      <span key={at}>{part.variable ? `{${part.text}}` : part.text}</span>
    ),
  );
}
