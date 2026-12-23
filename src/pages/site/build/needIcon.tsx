/* BP-05: What you need, grouped by kind. The tile in front of each row, the one line under its name, and the groups by kind.
   A harness, model or tool shows its logo through `markFor`; a file shows a file or picture glyph; anything else shows its first
   letter. RT-08: how a tool was connected is a mark after its name (`NeedName`), never a logo in place of its own. Every logo is matched through the registry, never by name here. */

import type { ReactElement } from "react";
import { Glyph } from "@/components/brand/Glyph";
import { ModelMark } from "@/components/brand/ModelMark";
import { fileKindOf } from "@/lib/build/graph";
import type { NeedRow } from "@/lib/build/readerSteps";
import { WORKFLOW_COPY } from "@/lib/build/workflowFacts";
import { markFor } from "@/lib/models/marks";
import { toolName } from "@/lib/tools/registry";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { ConnectionMark, ROUTE } from "../compose/tileRecipes";

/** The tile: 36 in the side column, 40 on a phone (`PhoneRow`'s avatar slot). */
export const NEED_TILE = 36;
export const NEED_TILE_PHONE = 40;
const LOGO = 20;

export const NEED_COPY = {
  kinds: {
    harness: ["harness", "harnesses"],
    model: ["model", "models"],
    tool: ["tool", "tools"],
    workflow: ["workflow", "workflows"],
    file: ["file", "files"],
  },
} as const;

export type NeedKind = keyof typeof NEED_COPY.kinds;

/** The order the groups stand in. */
export const NEED_KINDS: readonly NeedKind[] = ["harness", "model", "tool", "workflow", "file"];

export interface NeedKindGroup {
  key: NeedKind;
  /** "6 harnesses", "1 model". */
  name: string;
  rows: NeedRow[];
}

/** Tools and models and Files, regrouped by kind, each headed by its count. A row with no kind (a prerequisite) is a tool. */
export function needKinds(rows: readonly NeedRow[]): NeedKindGroup[] {
  return NEED_KINDS.map((kind) => {
    const of = rows.filter((row) => (row.kind ?? "tool") === kind);
    const [one, many] = NEED_COPY.kinds[kind];
    return { key: kind, name: `${of.length} ${of.length === 1 ? one : many}`, rows: of };
  }).filter((group) => group.rows.length > 0);
}

/** The group "Before you connect" sits under: the last that is not workflows or files, since it is about a tool. */
export function noteGroupOf(groups: readonly NeedKindGroup[]): NeedKind | undefined {
  return [...groups].reverse().find((group) => group.key !== "file" && group.key !== "workflow")?.key ?? groups[groups.length - 1]?.key;
}

/** A stored type read as words: "system_prompt" is "System prompt". Anything that is not a stored type is left as it is. */
export function plainType(words: string): string {
  if (!/^[a-z]+(_[a-z]+)*$/.test(words)) return words;
  const spaced = words.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** The one line under a row's name: only what its group does not already say. */
export function needLine(row: NeedRow): string {
  switch (row.kind) {
    case "harness":
      return row.model ?? "";
    case "model":
      return "";
    case "tool":
      return row.extra ?? "";
    case "workflow":
    case "file":
      return row.detail;
    default: {
      const line = plainType(row.detail);
      return line.toLowerCase() === row.title.trim().toLowerCase() ? "" : line;
    }
  }
}

/** The letters that stand in for a logo the registry lacks. */
const LETTERS = { fontFamily: FIGTREE, fontSize: 14, fontWeight: 600, lineHeight: "20px" } as const;

function inner(row: NeedRow): ReactElement {
  if (row.kind === "file") return <Glyph name={fileKindOf(row.title) === "picture" ? "image" : "file"} size={18} />;
  /* TR-07: a workflow's platform: its logo, or its name when there is none. */
  if (row.kind === "workflow") {
    const tool = row.platform ?? "";
    if (markFor({ tool }) !== null) return <ModelMark tool={tool} size={LOGO} />;
    return <span style={LETTERS}>{(toolName(tool) ?? tool).slice(0, 3)}</span>;
  }
  /* A row with no kind (a prerequisite: "Vercel, an account") is listed as a tool (`needKinds`), so it asks the same lookup as one. */
  const kind = row.kind ?? "tool";
  const query = kind === "model" ? { model: row.title } : { tool: row.title, model: kind === "harness" ? (row.model ?? null) : null };
  if (markFor(query) !== null) return <ModelMark {...query} size={LOGO} />;
  return <span style={LETTERS}>{row.title.trim().charAt(0).toUpperCase()}</span>;
}

/** The tile in front of a row: on `--control`, radius 10. A mono logo takes the tile's ink. Decorative: the name is the label. */
export function NeedIcon({ row, size = NEED_TILE }: { row: NeedRow; size?: number }) {
  return (
    <span
      aria-hidden="true"
      data-testid="need-icon"
      style={{
        flexShrink: 0,
        width: size,
        height: size,
        borderRadius: 10,
        background: t.control,
        color: row.kind === "file" ? t.text2 : t.text,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {inner(row)}
    </span>
  );
}

/** TR-07: what a reader does to use a workflow, under its row. `pad` is the phone's own. */
export function NeedToUse({ row, pad = 0 }: { row: NeedRow; pad?: string | number }) {
  if (!row.toUse) return null;
  return (
    <p data-testid="need-to-use" style={{ margin: 0, padding: pad, fontFamily: FIGTREE, fontSize: 13, fontWeight: 400, lineHeight: "20px", color: t.text2, overflowWrap: "anywhere" }}>
      <span style={{ fontWeight: 500, color: t.text }}>{WORKFLOW_COPY.toUse}</span> {row.toUse}
    </p>
  );
}

/** RT-08: a row's name, with how a tool was connected after it. */
export function NeedName({ row }: { row: Pick<NeedRow, "title" | "connection"> }) {
  if (!row.connection) return <>{row.title}</>;
  return (
    <span style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: ROUTE.line.gap }}>
      {row.title}
      <ConnectionMark connection={row.connection} />
    </span>
  );
}

/** BP-06: a row's name for picking: its kind and its title ("harness:Claude Code"). A row with no kind is "other". */
export const needKey = (row: Pick<NeedRow, "kind" | "title">): string => `${row.kind ?? "other"}:${row.title}`;
