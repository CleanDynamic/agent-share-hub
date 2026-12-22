/* AG-03: the keys taken out of a pasted agent file, before anything reads, shows or stores it. PURE: text in, text out.

   The shared finder (`redactSecrets`) takes out every key and token it knows, anywhere. In the settings part of the file (the front
   matter, or all of a TOML file) every value under `env` or `headers`, after a flag whose name says key or token, or in a link's
   query under such a name goes too, whatever it looks like. A plain reference to a variable (`${GITHUB_TOKEN}`) holds no value and
   stays. What went is read back from the text itself, by name only. */

import { redactSecrets } from "@/lib/secrets/scan";

export const REMOVED = "[removed]";

const HOLDER = "(?:env|environment|headers|http_headers|env_http_headers)";
const SECRET_NAME = "[a-z0-9_-]*(?:key|token|secret|password|passwd|pwd|auth)[a-z0-9_-]*";
/** `$NAME`, `${NAME}` or `${{ secrets.NAME }}` alone: it says where the value is, not what it is. */
const REFERENCE = /^["']?(?:\$\w+|\$\{\w+\}|\$\{\{\s*[\w.]+\s*\}\})["']?$/;

const removedOr = (value: string): string => {
  const said = value.trim();
  // Only the mark alone is left: a value typed on after it was taken out goes too.
  if (!said || said.replace(/^["']|["']$/g, "") === REMOVED || REFERENCE.test(said)) return value;
  const quote = /^["']/.exec(said)?.[0] ?? "";
  return value.replace(said, `${quote}${REMOVED}${quote}`);
};

/** The end of the `{…}` that opens at `from`, past quotes and inner braces; the text's end when it never closes. */
function closingBrace(text: string, from: number): number {
  let depth = 0;
  let quote = "";
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === "\\" && quote === '"') i++;
      else if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return i;
  }
  return text.length;
}

/** `env: { NAME: value }` and `env = { NAME = "value" }`, on one line or several. */
function inlineHolders(text: string): string {
  const open = new RegExp(`(?<![\\w-])["']?${HOLDER}["']?\\s*[:=]\\s*\\{`, "gi");
  let out = "";
  let from = 0;
  for (let match = open.exec(text); match; match = open.exec(text)) {
    const start = match.index + match[0].length;
    if (start <= from) continue;
    const end = closingBrace(text, start - 1);
    const inside = text.slice(start, end).replace(/(["']?[\w.-]+["']?\s*[:=]\s*)("(?:\\.|[^"\\])*"|'[^']*'|\$\{\{[^}]*\}\}|\$\{[^}]*\}|[^,\n]+)/g, (_all, name: string, value: string) => name + removedOr(value));
    out += text.slice(from, start) + inside;
    from = end;
    open.lastIndex = end;
  }
  return out + text.slice(from);
}

const indentOf = (line: string): number => /^\s*/.exec(line)?.[0].length ?? 0;

/** `env:` with its values on the lines under it, further in. */
function yamlHolders(text: string): string {
  const holder = new RegExp(`^\\s*(?:-\\s+)?["']?${HOLDER}["']?:\\s*(?:#.*)?$`, "i");
  const out: string[] = [];
  let inside: number | null = null;
  /** How far in the names under the holder sit; a line further in still carries on a value. */
  let names: number | null = null;
  for (const line of text.split("\n")) {
    if (inside !== null && line.trim() && indentOf(line) <= inside) inside = names = null;
    if (inside === null) {
      if (holder.test(line)) inside = indentOf(line) + (/^\s*(-\s+)/.exec(line)?.[1].length ?? 0);
      out.push(line);
      continue;
    }
    if (!line.trim()) {
      out.push(line);
      continue;
    }
    names ??= indentOf(line);
    const pair = /^(\s*(?:-\s+)?["']?[\w.-]+["']?\s*[:=]\s*)(.*)$/.exec(line);
    if (indentOf(line) > names) continue;
    if (pair) out.push(pair[1] + (/^[|>]/.test(pair[2]) ? REMOVED : removedOr(pair[2])));
    else out.push(`${line.slice(0, indentOf(line))}${/^\s*-\s/.test(line) ? "- " : ""}${REMOVED}`);
  }
  return out.join("\n");
}

const TOML_VALUE = `("""[\\s\\S]*?(?:"""|$(?![\\s\\S]))|'''[\\s\\S]*?(?:'''|$(?![\\s\\S]))|"(?:\\\\.|[^"\\\\\\n])*"|'[^'\\n]*'|[^\\n]*)`;

/** `[mcp_servers.docs.env]` with its values under it, and `env.NAME = "value"`. */
function tomlHolders(text: string): string {
  const pair = new RegExp(`^([ \\t]*["']?[\\w.-]+["']?[ \\t]*=[ \\t]*)${TOML_VALUE}`, "gm");
  const clean = (_all: string, name: string, value: string) => name + (/^("""|''')/.test(value) ? `"${REMOVED}"` : removedOr(value));
  const table = new RegExp(`^([ \\t]*\\[[^\\]\\n]*\\b${HOLDER}["']?\\s*\\][^\\n]*\\n)((?:(?![ \\t]*\\[)[^\\n]*(?:\\n|$(?![\\s\\S])))*)`, "gim");
  const dotted = new RegExp(`^([ \\t]*(?:[\\w"'-]+\\.)*${HOLDER}\\.[\\w"'-]+[ \\t]*=[ \\t]*)${TOML_VALUE}`, "gim");
  return text.replace(table, (_all, head: string, body: string) => head + body.replace(pair, clean)).replace(dotted, clean);
}

/** A value after `--api-key`, `--token=`, or `?key=` in a link. */
const flagged = (text: string): string =>
  text
    .replace(new RegExp(`(--?${SECRET_NAME})(=|["']?[ \\t]*,?[ \\t]*(?:\\n[ \\t]*-[ \\t]+)?["']?)(\\[removed\\][^\\s"',\\]]*|[^\\s"',\\]]+)`, "gi"), (all, flag: string, between: string, value: string) => (!between || value === REMOVED || /^[-${]/.test(value) ? all : `${flag}${between}${REMOVED}`))
    .replace(new RegExp(`([?&]${SECRET_NAME}=)([^&\\s"']+)`, "gi"), (all, name: string, value: string) => (value === REMOVED || value.startsWith("$") ? all : name + REMOVED));

/** Where the front matter ends (the start of its closing line), or null when the text has none. */
export function frontMatterEnd(text: string): { start: number; end: number; body: number } | null {
  const open = /^\uFEFF?\s*---[ \t]*\r?\n/.exec(text);
  if (!open) return null;
  const close = /^---[ \t]*(?:\r?\n|$(?![\s\S]))/m.exec(text.slice(open[0].length));
  if (!close) return null;
  const end = open[0].length + close.index;
  return { start: open[0].length, end, body: end + close[0].length };
}

/** The pasted text with every key in it taken out. The same text again when it holds none. */
export function redactAgentFile(text: string): string {
  const front = frontMatterEnd(text);
  // A front matter still being typed or cut short has no closing line: all of it is settings until one comes.
  const start = front?.start ?? 0;
  const end = front?.end ?? text.length;
  const clean = flagged(tomlHolders(yamlHolders(inlineHolders(text.slice(start, end)))));
  return redactSecrets(text.slice(0, start) + clean + text.slice(end));
}

/** What was taken out, by name: the setting, the flag or the link's own name for it; null for one with no name. */
export function removedFrom(text: string): (string | null)[] {
  const names = new Set<string | null>();
  let before = "";
  for (const line of text.split("\n")) {
    for (let at = line.indexOf(REMOVED); at >= 0; at = line.indexOf(REMOVED, at + 1)) {
      const lead = line.slice(0, at);
      const own = /([\w.-]+)["']?\s*[:=]\s*(?:bearer\s+)?["']?$/i.exec(lead)?.[1] ?? /(--?[\w-]+)["']?[\s,]*["']?$/.exec(lead)?.[1];
      const above = /^\s*-\s+["']?$/.test(lead) ? /^\s*-\s+["']?(--?[\w-]+)["']?\s*$/.exec(before)?.[1] : undefined;
      names.add(own ?? above ?? null);
    }
    before = line;
  }
  return [...names];
}
