// TR-00 Part 2: the tile rule's example builds for the CS dev page (`/dev/kit/pages/connected?shot=page&build=cli`, `&build=newsletter`).
// The data is the Map visualiser fixture under the tile rule (`e2e/fixtures/map-visualiser/builds.ts`), so the dev page and the TR walk
// read one build. Each opens on the state the TR pictures draw: Session 3 of the CLI build (Step 4 selected) and Step 7 of the
// newsletter build. DEV ONLY.

import { buildSteps, sessionGroups, type SessionGroup, type Step } from "@/lib/build/graph";
import { sessionOrderOf, sessionsMetaOf, storedWorkstreamsOf, type Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import type { GalleryMedia } from "@/lib/build/gallery";
import type { ThreadDoc } from "@/lib/build/thread";
import type { NodeTree } from "@/lib/build/types";

import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";
import { cliMissing } from "../../../e2e/fixtures/map-visualiser/missing";

/** LP-00: `cli` carries the LP series' sample data (`e2e/fixtures/map-visualiser/loops.ts`); `cli-plain` is the same build without it. */
export const TILE_RULE_NAMES = ["cli", "cli-plain", "newsletter", "missing"] as const;
export type TileRuleName = (typeof TILE_RULE_NAMES)[number];

/** The step each build opens on, by its title, and the session it sits in (1-based, as the page numbers it). */
const OPENS_ON: Readonly<Record<TileRuleName, { step: string; session: number }>> = {
  cli: { step: "Write the schema from the audit", session: 3 },
  "cli-plain": { step: "Write the schema from the audit", session: 3 },
  newsletter: { step: "Send the approved issue with its cover", session: 7 },
  // TR-09: the CLI build with pieces cut by their source, a secret taken out, and one whose step was not recorded.
  missing: { step: "Write the schema from the audit", session: 3 },
};

/**
 * LP-00 Part 3: `&group=<name>` with `&build=cli` opens the page or the List on the step each of the LP series' groups is about, in the
 * reference's order; with `&build=cli-plain`, on the step its making flow starts from. Named by title, so a step that moves is still found.
 */
export const LOOP_GROUPS = {
  planner: { step: "List every config read in the codebase", plain: "List every config read and its default", session: 1 },
  "fan-out": { step: "Find every open issue about config and say what each needs", plain: "Summarise the 40 config issues", session: 2 },
  parallel: { step: "Replace reads in build and serve", plain: "Replace reads in build and serve", session: 4 },
  join: { step: "Merge the three branches", plain: "312 tests pass", session: 5 },
  defines: { step: "Have an agent review every change before you stop", plain: "Write the schema from the audit", session: 3 },
  loop: { step: "Make every schema error name the file and the line", plain: "Turn schema errors into plain messages", session: 6 },
} as const;
export type LoopGroupName = keyof typeof LOOP_GROUPS;

/** The step and session (an index) a group's state opens on. Null for a build or a name with none. */
export function loopGroupOf(build: string | null, name: string | null): { step: string; session: number } | null {
  if ((build !== "cli" && build !== "cli-plain") || !name || !(name in LOOP_GROUPS)) return null;
  const at = LOOP_GROUPS[name as LoopGroupName];
  const row = MAP_VISUALISER_BUILDS[build].nodes.find((node) => node.title === (build === "cli" ? at.step : at.plain));
  return row ? { step: row.id as string, session: at.session - 1 } : null;
}

/** Neither build has a post of its own: the post group holds the build's outcome, one paragraph. */
const postOf = (outcome: string): ThreadDoc => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: outcome }] }] }) as unknown as ThreadDoc;

const count = (n: number): string => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][n] ?? String(n);

function tileRuleBuildOf(name: TileRuleName) {
  const one = name === "missing" ? cliMissing : MAP_VISUALISER_BUILDS[name];
  const tree = nestNodes(one.nodes as never) as NodeTree[];
  const steps = buildSteps(tree);
  const making = one.build.making as unknown as Making;
  const groups = sessionGroups(steps, making.sessions, making.session_tools ?? {}, sessionsMetaOf(making), sessionOrderOf(making), storedWorkstreamsOf(making));
  const opens = OPENS_ON[name];
  const step = one.nodes.find((row) => row.title === opens.step);
  if (!step) throw new Error(`TR-00: ${name} has no step "${opens.step}"`);
  const harnesses = [...new Set((one.build.made_with as string[] | undefined) ?? [])];
  return {
    read: { tree, steps, groups, making, post: postOf(String(one.build.outcome)) } as { tree: NodeTree[]; steps: Step[]; groups: SessionGroup[]; making: Making; post: ThreadDoc },
    ref: { id: one.build.id, slug: one.build.slug, title: one.build.title },
    line: `${harnesses.length} harnesses, in ${count(sessionOrderOf(making).length)} sessions · @amara`,
    media: new Map() as ReadonlyMap<string, GalleryMedia>,
    /** The step the page selects and the windows open. */
    step: step.id as string,
    /** The session the Session window opens: its index among the page's sessions. */
    session: opens.session - 1,
    /** Names the List shows for pieces with no title of their own. */
    names: Object.fromEntries(
      one.nodes.filter((row) => !row.title).flatMap((row) => {
        const payload = (row.payload ?? {}) as Record<string, unknown>;
        const named = [payload.title, payload.heading, payload.command, payload.service].find((value) => typeof value === "string" && value);
        return named ? [[row.id as string, named as string]] : [];
      }),
    ) as Readonly<Record<string, string>>,
  };
}

export type TileRuleBuild = ReturnType<typeof tileRuleBuildOf>;

/** Each build, read once. */
export const TILE_RULE_BUILDS: Readonly<Record<TileRuleName, TileRuleBuild>> = { cli: tileRuleBuildOf("cli"), "cli-plain": tileRuleBuildOf("cli-plain"), newsletter: tileRuleBuildOf("newsletter"), missing: tileRuleBuildOf("missing") };

export const isTileRuleName = (value: string | null): value is TileRuleName => value !== null && (TILE_RULE_NAMES as readonly string[]).includes(value);
