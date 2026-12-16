// =============================================================================
// check-post: reading a file for keys (CM-02)
// =============================================================================
// Pure TypeScript, no Deno API and no I/O, so Vitest can load it. A file's bytes in, what the scanner found out.
//
//   text         read as text (by its type or its name, or because it holds no NUL), and its JSON strings one by one
//   a PNG        its text chunks (tEXt, iTXt, zTXt): where ComfyUI keeps the "prompt" and "workflow" of a picture
//   anything else  the runs of readable characters in it, which is where plain-text metadata (XMP, EXIF comments) sits
//   can't check  an encrypted file, an archive it cannot open, or a file over the limit
//
// It reports kinds only, and where in the file: never a value, a fragment or an offset. Scanning can't find everything (a PDF's
// compressed text, a picture of a key); the boxes say so in a line.

import { redactSecrets } from "../_shared/redact/index.ts";

/** A text file over this is "too large" to check, as the browser's own scan (secrets/scan.ts) has it. */
export const TEXT_MAX_BYTES = 2 * 1024 * 1024;
/** The upload limit of the bucket. A file over it was never accepted. */
export const FILE_MAX_BYTES = 25 * 1024 * 1024;
/** A PNG text chunk, once inflated, over this is not read. */
const INFLATED_MAX_BYTES = 4 * 1024 * 1024;

export type FileCheck =
  | { status: "checked"; found: { kind: string; in: "content" | "metadata" }[] }
  | { status: "unchecked" };

const TEXT_NAME = /\.(txt|md|markdown|json|jsonl|ipynb|log|csv|tsv|env|ya?ml|toml|ini|cfg|conf|xml|js|mjs|cjs|ts|tsx|jsx|py|rb|go|rs|java|sh|sql|html|css|svg)$/i;
const ENCRYPTED_NAME = /\.(gpg|pgp|age|aes|enc|kdbx|p12|pfx)$/i;
const ARCHIVE_NAME = /\.(zip|7z|rar|tar|gz|tgz|bz2|xz|zst)$/i;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const startsWith = (bytes: Uint8Array, prefix: readonly number[]): boolean => prefix.every((byte, index) => bytes[index] === byte);
const asciiAt = (bytes: Uint8Array, at: number, text: string): boolean => [...text].every((char, index) => bytes[at + index] === char.charCodeAt(0));

function indexOfAscii(bytes: Uint8Array, text: string, from = 0, to = bytes.length): number {
  const first = text.charCodeAt(0);
  const last = Math.min(to, bytes.length) - text.length;
  for (let at = from; at <= last; at += 1) if (bytes[at] === first && asciiAt(bytes, at, text)) return at;
  return -1;
}

/** An encrypted file, as far as its name or its first bytes say. A file that hides its contents is not shared unread. */
export function looksEncrypted(name: string, bytes: Uint8Array): boolean {
  if (ENCRYPTED_NAME.test(name)) return true;
  if (asciiAt(bytes, 0, "Salted__") || asciiAt(bytes, 0, "age-encryption.org/") || asciiAt(bytes, 0, "-----BEGIN PGP MESSAGE-----")) return true;
  // A zip entry whose general purpose flag has bit 0 set is encrypted (PK\x03\x04, version, flags).
  for (let at = indexOfAscii(bytes, "PK\u0003\u0004"); at >= 0 && at + 7 < bytes.length; at = indexOfAscii(bytes, "PK\u0003\u0004", at + 4)) {
    if ((bytes[at + 6] & 1) === 1) return true;
  }
  if (asciiAt(bytes, 0, "%PDF") && (indexOfAscii(bytes, "/Encrypt", 0, 65536) >= 0 || indexOfAscii(bytes, "/Encrypt", Math.max(0, bytes.length - 65536)) >= 0)) return true;
  return false;
}

const scan = (text: string): string[] => redactSecrets(text).findings.map((finding) => finding.kind);

/** Every string in a JSON value, keys included, to a limit: a key wrapped inside a string is read as the string it is. */
export function stringsOf(value: unknown, limit = 20_000): string[] {
  const out: string[] = [];
  const walk = (node: unknown, depth: number) => {
    if (out.length >= limit || depth > 64) return;
    if (typeof node === "string") out.push(node);
    else if (Array.isArray(node)) for (const child of node) walk(child, depth + 1);
    else if (node && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) {
        out.push(key);
        walk(child, depth + 1);
      }
    }
  };
  walk(value, 0);
  return out;
}

/** The kinds found in a text, read whole and, when it is JSON, string by string. */
export function scanText(text: string): string[] {
  const kinds = new Set(scan(text));
  const head = text.trimStart()[0];
  if (head === "{" || head === "[") {
    try {
      for (const piece of stringsOf(JSON.parse(text))) for (const kind of scan(piece)) kinds.add(kind);
    } catch {
      // Not JSON after all: the whole-text scan stands.
    }
  }
  return [...kinds];
}

/** Runs of readable characters 16 or longer, joined by a line: what `strings` would print. */
export function readableRuns(bytes: Uint8Array): string {
  const runs: string[] = [];
  let start = -1;
  for (let at = 0; at <= bytes.length; at += 1) {
    const byte = at < bytes.length ? bytes[at] : 0;
    const readable = (byte >= 0x20 && byte < 0x7f) || byte === 0x09;
    if (readable) {
      if (start < 0) start = at;
    } else if (start >= 0) {
      if (at - start >= 16) runs.push(String.fromCharCode(...bytes.subarray(start, Math.min(at, start + 8192))));
      start = -1;
    }
  }
  return runs.join("\n");
}

async function inflate(bytes: Uint8Array): Promise<Uint8Array | null> {
  try {
    const source = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    });
    const reader = source.pipeThrough(new DecompressionStream("deflate") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>).getReader();
    const parts: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > INFLATED_MAX_BYTES) {
        await reader.cancel();
        return null;
      }
      parts.push(value);
    }
    const out = new Uint8Array(total);
    let at = 0;
    for (const part of parts) {
      out.set(part, at);
      at += part.length;
    }
    return out;
  } catch {
    return null;
  }
}

const latin1 = (bytes: Uint8Array): string => Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
const utf8 = (bytes: Uint8Array): string => new TextDecoder("utf-8").decode(bytes);

/**
 * The texts in a PNG's tEXt, zTXt and iTXt chunks, or null when one cannot be read (a chunk that will not inflate, or one too long).
 * The keyword ("prompt", "workflow") is dropped: it is the name of the field, not what is in it.
 */
export async function pngTexts(bytes: Uint8Array): Promise<string[] | null> {
  const texts: string[] = [];
  let at = 8;
  while (at + 8 <= bytes.length) {
    const length = ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
    const type = String.fromCharCode(bytes[at + 4], bytes[at + 5], bytes[at + 6], bytes[at + 7]);
    const data = bytes.subarray(at + 8, at + 8 + length);
    if (at + 8 + length > bytes.length) return null;
    if (type === "tEXt") {
      const nul = data.indexOf(0);
      if (nul >= 0) texts.push(latin1(data.subarray(nul + 1)));
    } else if (type === "zTXt") {
      const nul = data.indexOf(0);
      if (nul < 0) return null;
      const inflated = await inflate(data.subarray(nul + 2));
      if (!inflated) return null;
      texts.push(latin1(inflated));
    } else if (type === "iTXt") {
      const nul = data.indexOf(0);
      if (nul < 0 || nul + 2 >= data.length) return null;
      const compressed = data[nul + 1] === 1;
      // keyword NUL flag method language NUL translated-keyword NUL text
      const languageEnd = data.indexOf(0, nul + 3);
      const translatedEnd = languageEnd < 0 ? -1 : data.indexOf(0, languageEnd + 1);
      if (translatedEnd < 0) return null;
      const body = data.subarray(translatedEnd + 1);
      const inflated = compressed ? await inflate(body) : body;
      if (!inflated) return null;
      texts.push(utf8(inflated));
    } else if (type === "IEND") {
      break;
    }
    at += 12 + length;
  }
  return texts;
}

/** Whether the bytes are text: no NUL in the first 8 KiB. */
const holdsNoNul = (bytes: Uint8Array): boolean => !bytes.subarray(0, 8192).includes(0);

/** Read one file and say which kinds of key it holds, or that it cannot be checked. */
export async function checkFile(name: string, mediaKind: string | null, bytes: Uint8Array): Promise<FileCheck> {
  if (bytes.length > FILE_MAX_BYTES) return { status: "unchecked" };
  if (looksEncrypted(name, bytes) || ARCHIVE_NAME.test(name)) return { status: "unchecked" };

  const textual = TEXT_NAME.test(name) || (mediaKind === "file" && holdsNoNul(bytes) && !asciiAt(bytes, 0, "%PDF"));
  if (textual) {
    if (bytes.length > TEXT_MAX_BYTES) return { status: "unchecked" };
    return { status: "checked", found: scanText(utf8(bytes)).map((kind) => ({ kind, in: "content" as const })) };
  }

  if (startsWith(bytes, PNG_SIGNATURE)) {
    const texts = await pngTexts(bytes);
    if (texts === null) return { status: "unchecked" };
    const kinds = new Set(texts.flatMap(scanText));
    for (const kind of scan(readableRuns(bytes))) kinds.add(kind);
    return { status: "checked", found: [...kinds].map((kind) => ({ kind, in: "metadata" as const })) };
  }

  return { status: "checked", found: scan(readableRuns(bytes)).map((kind) => ({ kind, in: "metadata" as const })) };
}
