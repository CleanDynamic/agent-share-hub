/* SW-05a Part 4: what a setup name opens. No setup kind (instructions, skill, MCP server, hook, workflow, plugin) has a window of its
   own anywhere on the site (Part 0): the composer edits them all in the session's whole Setup, and the build page counted them. So a
   setup item opens CS-04's read-only window, built here from its payload: its sections of label and value, and "Session 2 setup" in
   its place line. Edit on the window opens the session's whole Setup, for the builder only. */

import { HOOK_EVENTS, SETUP_KIND_LABEL, SETUP_LOADED_LABEL, setupItemsOf, type SetupItem } from "./setup";
import { isContextRepoNode, isSetupRepoNode, repoUsagesOf } from "./graph";
import { PLACEMENT_COPY, repoName } from "./placement";
import { REPO_USAGE_LABEL, type RepoUsage } from "./sourceTiles";
import type { NodeTree } from "./types";

export const SETUP_WINDOW_COPY = {
  kind: "Kind",
  loaded: "Read",
  path: "Where it sat",
  description: "Description",
  origin: "Where it came from",
  link: "Link",
  contents: "Contents",
  template: "Template",
  variables: "Variables",
  notShared: "The builder kept its contents to themselves.",
  files: "Files",
  when: "When it starts",
  matches: "Matches",
  command: "Command",
  transport: "Connection",
  address: "Address",
  install: "Install",
  source: "Source",
  back: (session: number) => `Back to Session ${session}`,
  edit: "Edit setup",
  usage: "Usage",
} as const;

export interface SetupSection {
  label: string;
  value: string;
}

/** One setup item as its read-only window shows it. */
export interface SetupItemView {
  id: string;
  name: string;
  /** "Instructions", "Skill", "MCP server". */
  kind: string;
  /** The session's key, for Back and Edit. */
  session: string;
  sessionNumber: number | null;
  /** "Instructions · Session 2 setup". */
  place: string;
  sections: SetupSection[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

/** The sections of one item, in a fixed order; an empty one is left out. */
export function setupSections(item: SetupItem, payload: Record<string, unknown>): SetupSection[] {
  const rows: [string, string | null][] = [
    [SETUP_WINDOW_COPY.kind, SETUP_KIND_LABEL[item.kind]],
    [SETUP_WINDOW_COPY.loaded, SETUP_LOADED_LABEL[item.loaded]],
    [SETUP_WINDOW_COPY.description, item.description],
    [SETUP_WINDOW_COPY.origin, item.registry ? `${item.registry}${item.skillName ? ` · ${item.skillName}` : ""}` : null],
    [SETUP_WINDOW_COPY.path, item.path],
    [SETUP_WINDOW_COPY.link, item.url],
    [SETUP_WINDOW_COPY.when, item.rule ? (HOOK_EVENTS[item.rule.when] ?? (item.rule.when || null)) : null],
    [SETUP_WINDOW_COPY.matches, item.rule?.filter ?? null],
    [SETUP_WINDOW_COPY.command, item.rule?.command || item.server?.command ? [item.rule?.command || item.server?.command, ...(item.server?.args ?? [])].join(" ") : null],
    [SETUP_WINDOW_COPY.transport, item.server?.type ?? null],
    [SETUP_WINDOW_COPY.address, item.server?.url ?? null],
    [SETUP_WINDOW_COPY.source, item.plugin?.source ?? null],
    [SETUP_WINDOW_COPY.install, item.plugin?.install ?? null],
    [SETUP_WINDOW_COPY.files, item.files.length ? item.files.map((file) => file.path ?? file.name).join("\n") : null],
    [SETUP_WINDOW_COPY.variables, item.variables.length ? item.variables.map((variable) => `{${variable.name}}${variable.description ? ` ${variable.description}` : ""}`).join("\n") : null],
    [SETUP_WINDOW_COPY.contents, item.notShared ? SETUP_WINDOW_COPY.notShared : (item.workflow?.source ?? item.template ?? str(payload.text))],
  ];
  return rows.flatMap(([label, value]) => (value && value.trim() ? [{ label, value }] : []));
}

/**
 * Every session's setup item as its window shows it, then each repository placed with the setup by its Usage. `sessionNumber` gives
 * a session's number by its key.
 */
export function setupItemViews(tree: readonly NodeTree[], sessionNumber: (key: string) => number | null): SetupItemView[] {
  const payloads = new Map(tree.map((node) => [node.id, isRecord(node.payload) ? node.payload : {}]));
  const repos = tree
    .filter((node) => isSetupRepoNode(node) || isContextRepoNode(node))
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((node): SetupItemView => {
      const payload = payloads.get(node.id) ?? {};
      const session = str(payload.session) ?? "";
      const number = sessionNumber(session);
      const usages = repoUsagesOf(node).map((use) => REPO_USAGE_LABEL[use as RepoUsage] ?? use);
      const rows: [string, string | null][] = [
        [SETUP_WINDOW_COPY.kind, PLACEMENT_COPY.repository],
        [SETUP_WINDOW_COPY.usage, usages.join("\n") || null],
        [SETUP_WINDOW_COPY.link, str(payload.url)],
        [SETUP_WINDOW_COPY.description, str(payload.description)],
      ];
      return {
        id: node.id,
        name: repoName(node),
        kind: PLACEMENT_COPY.repository,
        session,
        sessionNumber: number,
        place: [PLACEMENT_COPY.repository, number ? PLACEMENT_COPY.setupOf(number) : PLACEMENT_COPY.setup].join(" · "),
        sections: rows.flatMap(([label, value]) => (value ? [{ label, value }] : [])),
      };
    });
  return [...setupItemsOf(tree)
    .filter((item) => item.session)
    .map((item) => {
      const number = sessionNumber(item.session);
      const kind = SETUP_KIND_LABEL[item.kind];
      return {
        id: item.id,
        name: item.name || kind,
        kind,
        session: item.session,
        sessionNumber: number,
        place: [kind, number ? PLACEMENT_COPY.setupOf(number) : PLACEMENT_COPY.setup].join(" · "),
        sections: setupSections(item, payloads.get(item.id) ?? {}),
      };
    }), ...repos];
}
