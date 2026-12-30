/* RE-09: a prompt an AI wrote from the finished project, in Details: the tag, the details it holds, and an exact value an edit took
   out, with Put back. The details are the builder's own and private; no reader's page asks for them. They are shown as text. */

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { detailsHeldBy } from "@/lib/breakdown/breakdowns";
import { lostValues } from "@/lib/breakdown/exactWords";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, textStep } from "@/lib/theme/type";
import { COMPOSED_COPY, WrittenByTag } from "./ComposedPanel";
import { PROSE_MUTED } from "./detailsRecipes";
import { TextButton } from "./composeControls";

/** How many earlier versions of a prompt are remembered while the composer is open. */
const REMEMBERED = 30;

/** What each prompt said before each change, while this page is open. Nothing is stored. */
export function useEarlierWords(prompts: readonly { id: string; text: string }[]): (id: string) => readonly string[] {
  const seen = useRef(new Map<string, string[]>());
  const now = useRef(new Map<string, string>());
  // Read while drawing, so the line shows with the change that caused it.
  for (const { id, text } of prompts) {
    const was = now.current.get(id);
    if (was !== undefined && was !== text) seen.current.set(id, [...(seen.current.get(id) ?? []), was].slice(-REMEMBERED));
    now.current.set(id, text);
  }
  return (id) => seen.current.get(id) ?? [];
}

export interface WrittenFromOutputProps {
  tool: string | null;
  /** The builder has not changed it since. */
  asWritten: boolean;
  breakdownId: string | null;
  /** The key the step was composed with. */
  stepKey: string | null;
  text: string;
  earlier: readonly string[];
  onPutBack?: (text: string) => void;
  phone: boolean;
}

export function WrittenFromOutput({ tool, asWritten, breakdownId, stepKey, text, earlier, onPutBack, phone }: WrittenFromOutputProps) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [stepKey]);
  const held = useQuery({ queryKey: ["breakdown", "heldBy", breakdownId, stepKey], queryFn: () => detailsHeldBy(breakdownId as string, stepKey as string), enabled: Boolean(breakdownId && stepKey), staleTime: 60_000 });
  const details = held.data ?? [];
  const lost = onPutBack && earlier.length > 0 ? lostValues(details.flatMap((detail) => detail.exact), earlier, text) : [];
  if (!asWritten && details.length === 0) return null;
  return (
    <div data-testid="from-output" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8, marginBottom: details.length > 0 ? 20 : 12 }}>
      {asWritten ? <WrittenByTag tool={tool} fromOutput /> : null}
      {lost.map(({ value, restored }) => (
        <p key={value} role="status" data-testid="lost-value" style={{ ...PROSE_MUTED, color: t.text2, overflowWrap: "anywhere" }}>
          {COMPOSED_COPY.lost} <code style={{ fontFamily: DM_MONO, fontSize: textStep.meta }}>{value}</code>{" "}
          <TextButton underline target={phone} onClick={() => onPutBack?.(restored)}>{COMPOSED_COPY.putBack}</TextButton>
        </p>
      ))}
      {details.length > 0 ? (
        <TextButton underline target={phone} aria-expanded={open} onClick={() => setOpen((was) => !was)}>{COMPOSED_COPY.holds(details.length)}</TextButton>
      ) : null}
      {open ? (
        <ul data-testid="held-details" style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
          {details.map((detail) => (
            <li key={detail.key} style={{ ...PROSE_MUTED, overflowWrap: "anywhere" }}>{detail.text}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
