// A scan for keys and tokens in text a person is about to share (CS-07 outputs; CS-12 posting shares it).
//
// Leans towards catching: a missed key is not recoverable, a false alarm is one more look. It reports a KIND, never the value or any
// part of it, so a finding can be shown and logged without handing the secret on. Pure: text in, kinds out. The server's
// `supabase/functions/_shared/redact` is the stricter, redacting copy for imports; this is the check made in the browser first.

export interface SecretFinding {
  /** What it looks like, in words that fit "This looks like …": "an API key", "a private key". */
  kind: string;
}

const NOT_MID_WORD = "(?<![A-Za-z0-9_-])";

const PATTERNS: readonly { kind: string; pattern: RegExp }[] = [
  { kind: "a private key", pattern: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY(?: BLOCK)?-----/ },
  { kind: "an Anthropic or OpenAI key", pattern: new RegExp(`${NOT_MID_WORD}sk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}`) },
  { kind: "a GitHub token", pattern: new RegExp(`${NOT_MID_WORD}(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})`) },
  { kind: "an AWS access key", pattern: new RegExp(`${NOT_MID_WORD}(?:AKIA|ASIA)[A-Z0-9]{16}\\b`) },
  { kind: "a Google API key", pattern: new RegExp(`${NOT_MID_WORD}AIza[A-Za-z0-9_-]{35}`) },
  { kind: "a Stripe key", pattern: new RegExp(`${NOT_MID_WORD}(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{20,}`) },
  { kind: "a Slack token", pattern: new RegExp(`${NOT_MID_WORD}xox[abposre]-[A-Za-z0-9-]{20,}`) },
  { kind: "a login token (JWT)", pattern: new RegExp(`${NOT_MID_WORD}eyJ[A-Za-z0-9_-]{10,}\\.eyJ[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}`) },
  { kind: "a web address with a password in it", pattern: /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@]+:[^\s/@]{3,}@[^\s/]+/i },
  { kind: "a secret set in a line", pattern: /\b[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|API_?KEY|PRIVATE_?KEY)[A-Z0-9_]*\s*[=:]\s*["']?[A-Za-z0-9_\-+/=.]{16,}/ },
];

/** The kinds of secret in the text, each once, in the order they are checked. Empty when it finds none. */
export function scanForSecrets(text: string): SecretFinding[] {
  if (!text) return [];
  return PATTERNS.filter(({ pattern }) => pattern.test(text)).map(({ kind }) => ({ kind }));
}

/** Files read as text for the scan: by type, or by a name that says it is text. Pictures and video are not read. */
export const isReadableAsText = (file: Pick<File, "name" | "type" | "size">): boolean =>
  file.size <= 2 * 1024 * 1024 && (file.type.startsWith("text/") || file.type === "application/json" || /\.(txt|md|json|log|csv|env|ya?ml|toml|ini|js|ts|tsx|jsx|py|sh|sql|html|css)$/i.test(file.name));
