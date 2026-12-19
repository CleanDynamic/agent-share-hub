// LC-08 Part 2: finds *_COPY keys nothing in src reads. Run from the repo root: node design/audits/lc/lc-08/deadcopy.cjs
const ts = require(process.cwd() + "/node_modules/typescript");
const fs = require("fs"), path = require("path");
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); const s = fs.statSync(p); if (s.isDirectory()) walk(p); else if (/\.(tsx?|jsx?)$/.test(f)) files.push(p); } })("src");
const text = Object.fromEntries(files.map((f) => [f, fs.readFileSync(f, "utf8")]));
const isTest = (f) => /\.test\.|__tests__|src\/test\//.test(f);
const defs = [];
for (const f of files) {
  if (!/_COPY\b/.test(text[f])) continue;
  const sf = ts.createSourceFile(f, text[f], ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const visit = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && /_COPY$/.test(n.name.text) && n.initializer) {
      let init = n.initializer;
      while (init && (ts.isAsExpression(init) || ts.isSatisfiesExpression?.(init) || ts.isParenthesizedExpression(init) || (ts.isCallExpression(init) && init.arguments.length === 1))) init = ts.isCallExpression(init) ? init.arguments[0] : init.expression;
      if (init && ts.isObjectLiteralExpression(init)) {
        for (const p of init.properties) {
          if (!p.name) continue;
          const key = ts.isIdentifier(p.name) || ts.isStringLiteral(p.name) ? p.name.text : null;
          if (key) defs.push({ file: f, obj: n.name.text, key, line: sf.getLineAndCharacterOfPosition(p.getStart()).line + 1 });
        }
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}
// objects used dynamically
const dynamic = new Set();
const objs = [...new Set(defs.map((d) => d.obj))];
for (const o of objs) {
  const re = new RegExp(`\\b${o}\\b(?!\\s*(\\??\\.)\\s*[A-Za-z_$])`, "g");
  for (const f of files) {
    const t = text[f];
    let m; while ((m = re.exec(t))) {
      const before = t.slice(Math.max(0, m.index - 20), m.index);
      if (/(const|let|var)\s+$/.test(before)) continue; // the declaration
      if (/import\s*\{[^}]*$/.test(t.slice(Math.max(0, m.index - 400), m.index)) ) continue;
      if (/export\s*\{[^}]*$/.test(t.slice(Math.max(0, m.index - 400), m.index)) ) continue;
      const after = t.slice(m.index + o.length, m.index + o.length + 3);
      if (/^\s*\[/.test(after) && /^\s*\[\s*["'`]/.test(t.slice(m.index + o.length, m.index + o.length + 5))) continue;
      if (!isTest(f)) { dynamic.add(o); }
    }
  }
}
const out = [];
for (const d of defs) {
  if (dynamic.has(d.obj)) continue;
  const re = new RegExp(`\\b${d.obj}\\s*(\\??\\.\\s*${d.key}\\b|\\[\\s*["'\`]${d.key}["'\`]\\s*\\])`);
  let src = 0, tst = 0;
  for (const f of files) if (re.test(text[f])) (isTest(f) ? tst++ : src++);
  if (src === 0) out.push(`${d.file}:${d.line} ${d.obj}.${d.key}${tst ? ` (tests: ${tst})` : ""}`);
}
console.log(out.join("\n"));
console.error("dynamic objects skipped:", [...dynamic].length, "of", objs.length);
