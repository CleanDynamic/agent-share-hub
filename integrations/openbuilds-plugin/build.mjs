#!/usr/bin/env node
// =============================================================================
// OpenBuilds plugin — build.mjs (MC-10)
// =============================================================================
// Copies the server's secret scanner into the plugin's script, so the plugin
// removes secrets on the builder's computer with exactly the rules the server
// uses. The sources are
//   supabase/functions/_shared/secrets/kinds.ts   (the kinds and the finder)
//   supabase/functions/_shared/redact/index.ts    (redactSecrets)
//   supabase/functions/mcp/constants.ts           (the chunk size and the ceiling)
// Both TypeScript files are erasable TypeScript, so Node's own type stripper
// turns them into JavaScript: no dependency. The result goes between the two
// marker lines in skills/openbuilds/scripts/openbuilds-local.mjs, wrapped so
// its names stay its own.
//
//   node integrations/openbuilds-plugin/build.mjs           write the copy
//   node integrations/openbuilds-plugin/build.mjs --check   exit 1 if it is out of date
//
// src/test/openbuildsPlugin.test.ts fails when the copy differs.
// =============================================================================

import { readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const REPO = resolve(HERE, "..", "..");
export const SCRIPT = join(HERE, "skills", "openbuilds", "scripts", "openbuilds-local.mjs");

const BEGIN = "// >>> COPIED FROM supabase/functions (build.mjs). Do not edit by hand: run `node integrations/openbuilds-plugin/build.mjs`.";
const END = "// <<< END OF COPY";

/** The constants the script mirrors, read from mcp/constants.ts. */
const CONSTANTS = ["CHUNK_SIZE_CHARS", "MAX_CHUNK_CHARS", "MAX_TOTAL_CHARS"];

function read(path) {
  return readFileSync(join(REPO, path), "utf8");
}

/** Erasable TypeScript to JavaScript, then module syntax removed so it can sit inside a function. */
function toBody(path) {
  const js = stripTypeScriptTypes(read(path), { mode: "strip" });
  return js
    .replace(/^import [^;]+;\s*$/gm, "")
    .replace(/^export (?=(const|function|class|let) )/gm, "")
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The block that belongs between the markers. */
export function copyBlock() {
  const constants = read("supabase/functions/mcp/constants.ts");
  const lines = [BEGIN, "// From supabase/functions/mcp/constants.ts."];
  for (const name of CONSTANTS) {
    const m = constants.match(new RegExp(`^export const ${name} = ([\\d_]+);`, "m"));
    if (!m) throw new Error(`${name} is not in mcp/constants.ts`);
    lines.push(`const ${name} = ${m[1]};`);
  }
  lines.push(
    "// From supabase/functions/_shared/secrets/kinds.ts and _shared/redact/index.ts.",
    "const { findSecretSpans, redactSecrets, SECRET_KINDS } = (() => {",
    toBody("supabase/functions/_shared/secrets/kinds.ts"),
    "",
    toBody("supabase/functions/_shared/redact/index.ts"),
    "",
    "return { findSecretSpans, redactSecrets, SECRET_KINDS };",
    "})();",
    END,
  );
  return lines.join("\n");
}

/** The script as it is on disk, and as it would be with a fresh copy. */
export function scriptWithCopy() {
  const current = readFileSync(SCRIPT, "utf8");
  const start = current.indexOf(BEGIN);
  const end = current.indexOf(END);
  if (start < 0 || end < start) throw new Error("The copy markers are missing from openbuilds-local.mjs");
  const next = current.slice(0, start) + copyBlock() + current.slice(end + END.length);
  return { current, next };
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (invokedDirectly) {
  const { current, next } = scriptWithCopy();
  if (process.argv.includes("--check")) {
    if (current !== next) {
      process.stderr.write("The scanner copy in openbuilds-local.mjs is out of date. Run node integrations/openbuilds-plugin/build.mjs\n");
      process.exitCode = 1;
    } else process.stdout.write("The scanner copy is current.\n");
  } else if (current === next) process.stdout.write("The scanner copy was already current.\n");
  else {
    writeFileSync(SCRIPT, next);
    process.stdout.write("Copied the scanner into openbuilds-local.mjs.\n");
  }
}
