// UX-14 P4. The connector's tools are named openbuilds_*, exactly these (MC-04 adds the two format tools, MC-06 the four draft tools, MC-08 the four hub tools, MC-13 the five public reading tools, MC-14 the two prepare tools and the inbox, RE-03 the five breakdown tools, RE-06 get_draft). The connector's own tests run under Deno,
// which the repo's Vitest run does not have, so this reads the source: a later edit cannot rename or drop a tool by accident.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const MCP = "supabase/functions/mcp";
const TOOLS = [
  "openbuilds_append_chunk",
  "openbuilds_begin_import",
  "openbuilds_check_breakdown",
  "openbuilds_check_build",
  "openbuilds_create_draft",
  "openbuilds_export_reuse",
  "openbuilds_finish_import",
  "openbuilds_get_breakdown",
  "openbuilds_get_build",
  "openbuilds_get_build_format",
  "openbuilds_get_draft",
  "openbuilds_get_feed",
  "openbuilds_get_import_status",
  "openbuilds_get_notification_context",
  "openbuilds_get_piece",
  "openbuilds_get_setup",
  "openbuilds_get_source",
  "openbuilds_group_sources",
  "openbuilds_list_drafts",
  "openbuilds_list_imports",
  "openbuilds_list_my_work",
  "openbuilds_list_notifications",
  "openbuilds_list_sources",
  "openbuilds_next_pass",
  "openbuilds_next_step",
  "openbuilds_prepare_help_post",
  "openbuilds_prepare_reply",
  "openbuilds_prepare_suggestion",
  "openbuilds_preview_draft",
  "openbuilds_record_findings",
  "openbuilds_record_step",
  "openbuilds_search",
  "openbuilds_start_breakdown",
  "openbuilds_start_making",
  "openbuilds_update_draft",
  "openbuilds_upload_files",
  "openbuilds_whoami",
];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
}

describe("UX-14 P4 · the connector's tool names", () => {
  it("registers exactly the thirty-seven openbuilds_ tools", () => {
    const source = readFileSync(join(MCP, "index.ts"), "utf8");
    const registered = [...source.matchAll(/server\.registerTool\(\s*"([^"]+)"/g)].map((m) => m[1]).sort();
    expect(registered).toEqual(TOOLS);
  });

  it("names itself openbuilds-mcp-server", () => {
    const constants = readFileSync(join(MCP, "constants.ts"), "utf8");
    expect(constants).toContain('export const SERVER_NAME = "openbuilds-mcp-server";');
  });

  it("leaves no buildgallery_ tool name in supabase/ or src/", () => {
    const old = /buildgallery_(begin_import|append_chunk|finish_import|get_import_status|list_drafts|list_imports|whoami)/;
    const hits = [...walk("supabase"), ...walk("src")]
      .filter((f) => /\.(ts|tsx|md|json)$/.test(f) && f !== join("src", "test", "connectorTools.test.ts"))
      .filter((f) => old.test(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });
});
