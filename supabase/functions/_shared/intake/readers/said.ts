// =============================================================================
// What a stored command says of where it ran and what was removed (TR-05)
// =============================================================================
// Two small readers of text, on their own so the app can use them (a command
// made by hand goes through ../../format/command.ts) without the session readers.
//
// PURE. No I/O.
// =============================================================================

const REDACTED = /\[REDACTED:([a-z_]+)\]/g;

/** Secrets removed from these strings, by kind: the markers `redactSecrets` left. */
export function secretsIn(...texts: (string | null | undefined)[]): { kind: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const text of texts) {
    if (!text) continue;
    for (const m of text.matchAll(REDACTED)) counts.set(m[1], (counts.get(m[1]) ?? 0) + 1);
  }
  return [...counts].map(([kind, count]) => ({ kind, count }));
}

/**
 * Where a command ran, without a full path: "project root" when it is the
 * session's folder, the path below it when inside, else the folder's own name.
 */
export function whereOf(workdir: string | null | undefined, sessionCwd: string | null): string | null {
  if (!workdir) return null;
  const clean = (p: string) => p.replace(/\/+$/, "");
  const w = clean(workdir);
  if (sessionCwd) {
    const c = clean(sessionCwd);
    if (w === c) return "project root";
    if (w.startsWith(`${c}/`)) return w.slice(c.length + 1);
  }
  if (!w.startsWith("/") && !/^[A-Za-z]:/.test(w) && !w.startsWith("~")) return w;
  return w.split(/[\\/]/).filter(Boolean).pop() ?? null;
}
