// TR-09: the CLI build as an import can leave it: the first test run's output cut by its source, a file of code with two secrets taken
// out and one line changed by the builder since, a plan of which only part was pasted, and a script whose producing step the import
// could not tell, on Session 3 with no `made_by`. The CLI fixture itself stays whole: the other TR pictures are taken on it.
import { MAP_VISUALISER_BUILDS, seedFor, type MapVisualiserBuild } from "./index";

const cli = MAP_VISUALISER_BUILDS["cli-plain"];
type Row = Record<string, unknown> & { id: string; type: string; title: string | null; payload: Record<string, unknown>; source_ref: Record<string, unknown> | null };
const rows = cli.nodes as readonly Row[];
const found = (what: string, is: (row: Row) => boolean): Row => {
  const row = rows.find(is);
  if (!row) throw new Error(`TR-09: the CLI build has no ${what}`);
  return row;
};
const schema = found("schema", (row) => row.title === "src/config/schema.ts");
const command = found("failed test run", (row) => row.type === "command" && (row.payload.end as { code?: number } | undefined)?.code === 1);
const plan = found("plan", (row) => row.type === "text");

/** 200 lines the source kept, of 640 it printed. */
export const CUT_OUTPUT = Array.from({ length: 200 }, (_, at) => ` ✓ test/fixtures/v1/case-${String(at + 1).padStart(3, "0")}.yaml loads`).join("\n");
const importedCode = ['import { z } from "zod";', "", "export const config = z.object({", '  outDir: z.string().default("dist"),', "  apiKey: z.string().default(\"[REDACTED:openai_key]\"),", "  deployKey: z.string().default(\"[REDACTED:openai_key]\"),", "});", ""].join("\n");
const editedCode = importedCode.replace('default("dist")', 'default("build")');
const log = (line: number) => ({ source: "transcript", session_id: schema.payload.session, index: 3, record_index: line });

/** The piece with no recorded step. */
export const UNPLACED_ID = "7a000009-0000-4000-8000-000000000901";
export const MISSING_IDS = { schema: schema.id, command: command.id, plan: plan.id, unplaced: UNPLACED_ID, session: schema.payload.session as string } as const;

const changed: Readonly<Record<string, Partial<Row>>> = {
  [command.id]: { payload: { ...command.payload, output: { text: CUT_OUTPUT, lines: 640, truncated_by_source: true }, completeness: { cut_by_source: { lines: 440 } } } },
  [schema.id]: { payload: { ...schema.payload, source: editedCode, as_imported: { source: importedCode }, completeness: { secrets_removed: [{ kind: "openai_key", count: 2 }] } }, source_ref: log(176) },
  [plan.id]: { payload: { ...plan.payload, completeness: { cut_by_source: {} } } },
};

export const cliMissing: MapVisualiserBuild = {
  ...cli,
  nodes: [
    ...rows.map((row) => ({ ...row, ...changed[row.id] })),
    {
      ...schema,
      id: UNPLACED_ID,
      position: rows.length,
      title: "scripts/check-config.sh",
      payload: { session: schema.payload.session, unplaced: true, filename: "scripts/check-config.sh", language: "bash", source: "#!/usr/bin/env bash\nset -euo pipefail\nnode scripts/print-config.js\n" },
      source_ref: log(240),
    },
  ],
};

/** The rows `installFakeDb` is seeded with. */
export function missingSeed(status: "published" | "draft" = "published"): Record<string, unknown[]> {
  const seed = seedFor("cli-plain");
  return { ...seed, build_nodes: [...cliMissing.nodes], ...(status === "draft" ? { builds: (seed.builds as Record<string, unknown>[]).map((row) => ({ ...row, status, published_at: null })) } : null) };
}
