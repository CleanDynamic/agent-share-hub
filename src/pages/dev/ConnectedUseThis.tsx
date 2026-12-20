/* CS-08 — /dev/kit/pages/connected?shot=use-this[&versions=2|3][&merge=0][&from=source].

   Use this as the composer draws it: two versions (the step now and the suggestion) or three (as it was when suggested, the suggestion,
   the step now), with the buttons that `choicesOf` offers. `merge=0` makes the later edit touch the same words, so the combined button
   is not offered. DEV ONLY: reached through ConnectedDemo. */

import { useMemo, useState } from "react";

import type { NodeTree } from "@/lib/build";
import { USE_THIS_COPY, choicesOf, resultOf, versionsOf, type Choice } from "@/lib/build/useThis";
import { UseThisPanel } from "@/pages/site/compose/UseThisPanel";
import { sourceChangeWords } from "@/pages/site/compose/useSourceChange";

const WAS = "Stack: Next.js with the App Router and Tailwind.";
const SUGGESTED = "Stack: Next.js with the App Router and Tailwind 4. Put the theme in app/globals.css with @theme.";

/** CN-02 H22: `&from=source` draws the same panel with a rebuild's words: its source changed Step 4 after the rebuild. */
export function UseThisShot({ versions, merge, phone, source = false }: { versions: 2 | 3; merge: boolean; phone: boolean; source?: boolean }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const live = useMemo(
    () => ({ type: "prompt", title: "Build the homepage", payload: { text: versions === 2 ? WAS : merge ? `${WAS} Use the bakery's logo in the header.` : "Stack: Next.js with the App Router and Svelte." } }) as unknown as NodeTree,
    [versions, merge],
  );
  const comment = useMemo(
    () => ({ workKind: "suggestion" as const, snapshot: { type: "prompt", title: "Build the homepage", payload: { text: SUGGESTED }, was: { title: "Build the homepage", payload: { text: WAS } } } }) as never,
    [],
  );
  const view = versionsOf(comment, live);
  return (
    <div data-testid="use-this-shot" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <UseThisPanel
        versions={view}
        place="Step 4"
        badge="4"
        who="kofi"
        suggestedAt="2026-12-02T09:00:00Z"
        note={source ? null : "Tailwind 4 has no config file."}
        phone={phone}
        words={source ? sourceChangeWords("Corner café", "Step 4") : undefined}
        onChoose={(choice: Choice) => setChosen(view ? `${choice}: ${resultOf(view, choice)?.text ?? "nothing written"}` : choice)}
        onClose={() => setChosen("closed")}
      />
      {chosen ? (
        <p data-testid="use-this-chosen" role="status">
          {chosen}
        </p>
      ) : null}
      <span hidden>{view ? choicesOf(view).join(",") : USE_THIS_COPY.gone}</span>
    </div>
  );
}
