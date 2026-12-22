// RT-10 Part 1: the tools an import can say it came from.
//
// An edge function bundles its own folder and _shared/ alone, so it cannot read the registry. `_shared/clients.ts` is the
// registry's harness surfaces (job 1), written from it. After a change to those, write it again with
//   UPDATE_CLIENTS=1 npx vitest run src/test/importClients.test.ts
// and write a migration that widens the CHECK to the new ids.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { TOOLS } from "@/lib/tools/registry";
import { CLIENT_NAMES, KNOWN_CLIENTS, STORED_CLIENTS } from "../../supabase/functions/_shared/clients.ts";

const root = join(__dirname, "../..");
const PATH = "supabase/functions/_shared/clients.ts";
const START = "// <harnesses: written by src/test/importClients.test.ts>\n";
const END = "// </harnesses>";

const harnesses = () =>
  TOOLS.filter((tool) => tool.jobs.some((job) => job.job === 1))
    .map((tool) => [tool.id, tool.name] as const)
    .sort(([a], [b]) => (a < b ? -1 : 1));

const block = () => `${START}const HARNESSES: Record<string, string> = {\n${harnesses().map(([id, name]) => `  ${JSON.stringify(id)}: ${JSON.stringify(name)},`).join("\n")}\n};\n${END}`;

/** The newest migration that sets the CHECK. */
const checkedIds = (): string[] => {
  const dir = join(root, "supabase/migrations");
  const last = readdirSync(dir).sort().filter((name) => readFileSync(join(dir, name), "utf8").includes("CONSTRAINT import_sessions_client_check")).pop() as string;
  const sql = readFileSync(join(dir, last), "utf8");
  const list = /ADD CONSTRAINT import_sessions_client_check\s+CHECK \(client IN \(([\s\S]*?)\)\)/.exec(sql)?.[1] ?? "";
  return [...list.matchAll(/'([^']+)'/g)].map((match) => match[1]);
};

describe("RT-10 Part 1: the clients an import can name", () => {
  it("clients.ts holds the registry's harness surfaces", () => {
    const text = readFileSync(join(root, PATH), "utf8");
    const written = text.slice(0, text.indexOf(START)) + block() + text.slice(text.indexOf(END) + END.length);
    if (process.env.UPDATE_CLIENTS) writeFileSync(join(root, PATH), written);
    expect(process.env.UPDATE_CLIENTS ? written : text).toBe(written);
  });

  it("every id the CHECK has always taken is still taken, first", () => {
    expect(KNOWN_CLIENTS.slice(0, STORED_CLIENTS.length)).toEqual([...STORED_CLIENTS]);
    expect(new Set(KNOWN_CLIENTS).size).toBe(KNOWN_CLIENTS.length);
    expect(CLIENT_NAMES.unknown).toBeUndefined();
    expect(CLIENT_NAMES["gemini-cli"]).toBe("Gemini CLI");
  });

  it("the migration's CHECK takes the same ids", () => {
    expect(checkedIds().sort()).toEqual([...KNOWN_CLIENTS].sort());
  });
});
