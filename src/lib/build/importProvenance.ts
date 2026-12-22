// What a connector send says about itself (MC-03), as the review page says it.
//
// The connector stores five facts beside the reader's envelope, under
// `proposal.provenance` (supabase/functions/mcp/provenance.ts): how the sender
// had the source and whether it says it is the whole source (the sender's word),
// and whether every chunk arrived and what was removed (the server's). The
// review shows one plain line from them: "Sent by Claude from what it was given
// · coverage not known", or "From a session file". Never a score, never
// "verified", and nothing for an import from before the facts were recorded.

/** How the sender had what it sent. */
export type ImportSourceKind = "export_file" | "session_log" | "paste" | "model_supplied";

/** Whether it is the whole source, as the sender says. */
export type ImportCoverage = "whole" | "part" | "unknown";

export interface ImportProvenance {
  source_kind: ImportSourceKind | null;
  declared_coverage: ImportCoverage | null;
  source_coverage: ImportCoverage;
  transport_complete: boolean;
  known_losses: string[];
  /** RT-10: the tool the sender named, when the import's row could only say "unknown". */
  client?: string;
}

const KINDS: readonly string[] = ["export_file", "session_log", "paste", "model_supplied"];
const COVERAGES: readonly string[] = ["whole", "part", "unknown"];

/** A stored value read back, or null when it is absent or not the shape the connector writes. */
export function asImportProvenance(value: unknown): ImportProvenance | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.transport_complete !== "boolean" || !COVERAGES.includes(v.source_coverage as string)) return null;
  return {
    source_kind: KINDS.includes(v.source_kind as string) ? (v.source_kind as ImportSourceKind) : null,
    declared_coverage: COVERAGES.includes(v.declared_coverage as string) ? (v.declared_coverage as ImportCoverage) : null,
    source_coverage: v.source_coverage as ImportCoverage,
    transport_complete: v.transport_complete,
    known_losses: Array.isArray(v.known_losses) ? v.known_losses.filter((code): code is string => typeof code === "string") : [],
    ...(typeof v.client === "string" && v.client ? { client: v.client } : null),
  };
}

/** A file is its own record of what it holds; text a tool supplied or a paste is only as whole as the sender says. */
const FILE_KINDS: readonly ImportSourceKind[] = ["export_file", "session_log"];

/**
 * The one line, or null when there are no facts to state. `tool` is the
 * sender's name ("Claude"), or null when it did not say what it was.
 */
export function importSendLine(provenance: ImportProvenance | null | undefined, tool: string | null): string | null {
  if (!provenance) return null;
  const sender = tool ?? "an AI tool";
  const kind = provenance.source_kind;
  const head =
    kind === "export_file"
      ? "From an export file"
      : kind === "session_log"
        ? "From a session file"
        : kind === "paste"
          ? `Pasted into ${sender}`
          : kind === "model_supplied"
            ? `Sent by ${sender} from what it was given`
            : `Sent by ${sender}`;

  const parts = [head];
  if (provenance.source_coverage === "unknown") parts.push("coverage not known");
  else if (provenance.source_coverage === "part") parts.push("part of the source");
  else if (!kind || !FILE_KINDS.includes(kind)) parts.push("the whole source, as declared");
  if (!provenance.transport_complete) parts.push("not every chunk arrived");
  return parts.join(" · ");
}
