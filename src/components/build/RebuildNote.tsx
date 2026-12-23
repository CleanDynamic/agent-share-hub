/* CS-09b: a rebuild's note and its first change, drawn the same wherever a rebuild is listed: its page, Home, the source's Rebuilds
   list, Activity, profiles. The note is the builder's words (what they changed and why); the line under it is the first change
   (`firstChangeLine`), in mono as data. Either may be missing: a rebuild posted before the migration has its note alone, one with no
   note has the line alone. The full list of changes stays one click away on the rebuild's page, so it is not repeated here. */

import type { CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";

import { ReferenceText } from "@/components/references/ReferenceText";
import { firstChangeLine, readRebuildStored, type NodeTree } from "@/lib/build";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

const NOTE: CSSProperties = { margin: 0, fontFamily: FIGTREE, fontSize: 15, lineHeight: "20px", color: t.text, overflowWrap: "anywhere" };
const LINE: CSSProperties = { margin: 0, fontFamily: "var(--font-mono, monospace)", fontSize: 13, lineHeight: "18px", color: t.text2, overflowWrap: "anywhere" };

export interface RebuildNoteProps {
  note: string | null | undefined;
  line: string | null | undefined;
  /** Replaces the note's type (Home draws it at the post text size). */
  noteStyle?: CSSProperties;
  testId?: string;
}

export function RebuildNote({ note, line, noteStyle, testId = "rebuild-note-line" }: RebuildNoteProps) {
  const words = note?.trim();
  if (!words && !line) return null;
  return (
    <div data-testid={testId} style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
      {words ? <p data-testid={`${testId}-note`} style={{ ...NOTE, ...noteStyle }}><ReferenceText text={words} /></p> : null}
      {line ? <p data-testid={`${testId}-line`} style={LINE}>{line}</p> : null}
    </div>
  );
}

/**
 * A rebuild's first change as a sentence: the stored one, worked out against `tree` when the page holds the rebuild's tree
 * (so the step's number is right as the build is now), else `fallback` (the line CS-09 computed from two records) until the
 * migration is applied. Never throws and never asks again once the database has said the columns are not there.
 */
export function useRebuildLine(buildId: string | null | undefined, tree: readonly NodeTree[] | null | undefined, fallback: string | null = null): string | null {
  const stored = useQuery({
    queryKey: ["build", "rebuildStored", buildId],
    queryFn: async () => (await readRebuildStored([buildId as string])).get(buildId as string) ?? null,
    enabled: Boolean(buildId),
    staleTime: 300_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const first = stored.data?.first ?? null;
  return first ? firstChangeLine(first, tree ?? []) : fallback;
}
