/* SW-07 Part 1: what a tool could do, and whose account it acted as. PURE.

   A tool's `payload.permissions` asked two questions in one: what it could do (read, or read and write) and, with "delegated",
   whose account it used (the builder's own). The Tool progression asks them apart: `permissions` keeps `read` or `write`, and
   a new key `account` says whose account. A tool stored with `permissions: "delegated"` reads as Read and write with "The
   builder's own account". The stored value is never rewritten: every reader goes through `toolAccessOf`. */

import { TOOL_PERMISSIONS, registerCleaners, type ToolPermission } from "./tileExtras";

type Raw = Record<string, unknown>;

/** What it could do. */
export const TOOL_ACCESSES = ["read", "write"] as const;
export type ToolAccess = (typeof TOOL_ACCESSES)[number];
export const TOOL_ACCESS_LABEL: Record<ToolAccess, string> = { read: "Read only", write: "Read and write" };

/** Whose account it used. */
export const TOOL_ACCOUNTS = ["own", "shared", "service", "none"] as const;
export type ToolAccount = (typeof TOOL_ACCOUNTS)[number];
export const TOOL_ACCOUNT_LABEL: Record<ToolAccount, string> = {
  own: "The builder's own account",
  shared: "A shared or team account",
  service: "A separate service account",
  none: "No account",
};

export const TOOL_ACCESS_COPY = {
  access: "What it could do",
  account: "Whose account",
  /** SW-07 P4: an MCP server's `runs_at`, for the export. */
  transport: "Where the server ran",
  local: "Local (stdio)",
  remote: "Remote (HTTP)",
} as const;

export interface ToolAccessFacts {
  access: ToolAccess | null;
  account: ToolAccount | null;
}

const isRecord = (value: unknown): value is Raw => Boolean(value) && typeof value === "object" && !Array.isArray(value);

/** A stored permission and account, as two answers. `delegated` is Read and write with the builder's own account. */
export function accessOfPermission(permission: unknown, account: unknown): ToolAccessFacts {
  const stored = TOOL_PERMISSIONS.includes(permission as ToolPermission) ? (permission as ToolPermission) : null;
  const said = TOOL_ACCOUNTS.includes(account as ToolAccount) ? (account as ToolAccount) : null;
  if (stored === "delegated") return { access: "write", account: said ?? "own" };
  return { access: stored, account: said };
}

/** A tool's two answers, from its payload. */
export function toolAccessOf(payload: unknown): ToolAccessFacts {
  const raw = isRecord(payload) ? payload : {};
  return accessOfPermission(raw.permissions, raw.account);
}

/** "Read and write · The builder's own account"; empty when neither is said. */
export function toolAccessLine(facts: ToolAccessFacts): string {
  return [facts.access ? TOOL_ACCESS_LABEL[facts.access] : null, facts.account ? TOOL_ACCOUNT_LABEL[facts.account] : null].filter(Boolean).join(" · ");
}

/** Whether a tool acted as the builder: Read and write with the builder's own account (what `delegated` meant). */
export const actsAsBuilder = (facts: ToolAccessFacts): boolean => facts.access === "write" && facts.account === "own";

/**
 * The patch that stores two answers over what is stored: only what changed, so a `delegated` tool saved unchanged keeps
 * `delegated`. Null for each key that is taken off. Empty when nothing changed.
 */
export function accessPatch(payload: unknown, next: ToolAccessFacts): Record<string, ToolAccess | ToolAccount | null> {
  const raw = isRecord(payload) ? payload : {};
  const before = toolAccessOf(raw);
  if (before.access === next.access && before.account === next.account) return {};
  const patch: Record<string, ToolAccess | ToolAccount | null> = {};
  if (before.access !== next.access || raw.permissions === "delegated") patch.permissions = next.access;
  if (before.account !== next.account || (raw.permissions === "delegated" && raw.account === undefined)) patch.account = next.account;
  return patch;
}

registerCleaners("integration", {
  account: (value) => (TOOL_ACCOUNTS.includes(value as ToolAccount) ? (value as ToolAccount) : null),
});
