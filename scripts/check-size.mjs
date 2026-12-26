// SV-26 P6: the download budgets. Reads the built `dist/` and fails when
//   - the first download (index.html's scripts, preloads and styles, gzipped, signed out on `/`) is over 200 KB, or
//   - the composer's own chunk (SandboxPage-*.js, gzipped) is over 120 KB, or
//   - MS-15: the map editor (MapEditorHost-*.js) or the canvas it shares with the build page's map (MapStack-*.js) is not its own
//     chunk, or the composer's chunk imports either up front: both load only when the Map view opens, or
//   - RP-10: the session reader (SessionScroll-*.js) is not its own chunk, or the first download or Home brings it: it loads
//     when a session is first pressed.
// KB here is 1000 bytes, as `vite build` prints it. Run after `vite build` (npm run audit:pages does).

import fs from "node:fs";
import zlib from "node:zlib";

const DIST = process.argv[2] ?? "dist";
const FIRST_MAX = 200 * 1000;
const COMPOSER_MAX = 120 * 1000;

const gz = (file) => zlib.gzipSync(fs.readFileSync(file)).length;
const html = fs.readFileSync(`${DIST}/index.html`, "utf8");
const files = [...new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]))];
const first = files.reduce((sum, f) => sum + gz(`${DIST}${f}`), 0);
const composerFile = fs.readdirSync(`${DIST}/assets`).find((f) => /^SandboxPage-.*\.js$/.test(f));
const composer = composerFile ? gz(`${DIST}/assets/${composerFile}`) : 0;

const kb = (n) => (n / 1000).toFixed(1);
console.log(`first download ${kb(first)} KB (budget ${kb(FIRST_MAX)}), ${files.length} files`);
console.log(`composer chunk ${kb(composer)} KB (budget ${kb(COMPOSER_MAX)})${composerFile ? "" : " NOT FOUND"}`);

// MS-15: the map's chunks, and what imports them before the Map view opens.
const chunk = (name) => fs.readdirSync(`${DIST}/assets`).find((f) => f.startsWith(`${name}-`) && f.endsWith(".js"));
const staticImports = (file) => new Set([...fs.readFileSync(`${DIST}/assets/${file}`, "utf8").matchAll(/(?:^|[;\n}])import\s*(?:[^"]*?from\s*)?"\.\/([^"]+)"/g)].map((m) => m[1]));
const mapChunks = ["MapEditorHost", "MapStack", "ReaderMap"].map((name) => ({ name, file: chunk(name) }));
for (const { name, file } of mapChunks) console.log(`${name} chunk ${file ? `${kb(gz(`${DIST}/assets/${file}`))} KB` : "NOT FOUND"}`);

const failures = [];
for (const { name, file } of mapChunks) if (!file) failures.push(`the map's ${name} chunk is not in dist`);
if (composerFile) {
  const upFront = staticImports(composerFile);
  for (const { name, file } of mapChunks) if (file && upFront.has(file)) failures.push(`the composer's chunk imports ${name} up front`);
}
// RP-10: everything the first download and Home bring with them, followed through their own imports.
const reader = chunk("SessionScroll");
console.log(`session reader chunk ${reader ? `${kb(gz(`${DIST}/assets/${reader}`))} KB` : "NOT FOUND"}`);
const brought = new Set([...files.filter((f) => f.endsWith(".js")).map((f) => f.replace("/assets/", "")), chunk("HomePage")].filter(Boolean));
for (const file of brought) for (const next of staticImports(file)) if (next.endsWith(".js")) brought.add(next);
if (!reader) failures.push("the session reader's chunk is not in dist");
else if (brought.has(reader)) failures.push("the session reader comes with the first download or with Home");
if (first > FIRST_MAX) failures.push(`the first download is ${kb(first)} KB, over ${kb(FIRST_MAX)} KB`);
if (!composerFile) failures.push("the composer's chunk (SandboxPage-*.js) is not in dist");
else if (composer > COMPOSER_MAX) failures.push(`the composer's chunk is ${kb(composer)} KB, over ${kb(COMPOSER_MAX)} KB`);
if (failures.length) {
  console.error(`SIZE BUDGET FAILED: ${failures.join("; ")}`);
  process.exit(1);
}
