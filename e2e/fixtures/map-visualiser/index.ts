// MV-00: the example builds the Map visualiser is drawn and filmed with, by name. Hypothetical data only.
// `seedFor(name)` is what `installFakeDb` (e2e/a11y/fakeDb.ts) takes, after which `signIn` (e2e/pagestate/network.ts) and
// `servePictures` (./storage) open the build at `/b2/<slug>`. No Playwright import: the dev page reads this file too.
import { AMARA } from "../../build-page/build";
import { buildSessions, media, nodeTypes, nodes, posted } from "./build";
import { cliPlain, launch, legacyBuilds, newsletter } from "./builds";
import { cli } from "./loops";

/** LP-00: `cli` holds the LP series' sample data (./loops.ts); `cli-plain` is the same build without it. */
export const MAP_VISUALISER_NAMES = ["iht", "newsletter", "cli", "launch", "cli-plain"] as const;
export type MapVisualiserName = (typeof MAP_VISUALISER_NAMES)[number];

export interface MapVisualiserBuild {
  name: MapVisualiserName;
  build: { id: string; slug: string; title: string; making: Record<string, unknown> } & Record<string, unknown>;
  nodes: readonly Record<string, unknown>[];
  sessions: readonly Record<string, unknown>[];
  media: readonly Record<string, unknown>[];
}

export const MAP_VISUALISER_BUILDS: Readonly<Record<MapVisualiserName, MapVisualiserBuild>> = {
  iht: { name: "iht", build: posted as MapVisualiserBuild["build"], nodes, sessions: buildSessions, media },
  newsletter: { name: "newsletter", build: newsletter.build, nodes: newsletter.nodes, sessions: newsletter.sessions, media: [] },
  cli: { name: "cli", build: cli.build, nodes: cli.nodes, sessions: cli.sessions, media: [] },
  launch: { name: "launch", build: launch.build, nodes: launch.nodes, sessions: launch.sessions, media: [] },
  "cli-plain": { name: "cli-plain", build: cliPlain.build, nodes: cliPlain.nodes, sessions: cliPlain.sessions, media: [] },
};

/**
 * TR-00 Part 1: the newsletter, CLI and launch builds in the shape main stored before the tile rule (made files as tiles of their own, no
 * `order`, no commands, plans, workflow or `tried_with`), under ids of their own. TR-02 reads them to show old builds still read.
 */
export const MAP_VISUALISER_LEGACY: Readonly<Record<LegacyName, MapVisualiserBuild>> = {
  newsletter: { name: "newsletter", build: legacyBuilds.newsletter.build, nodes: legacyBuilds.newsletter.nodes, sessions: legacyBuilds.newsletter.sessions, media: [] },
  cli: { name: "cli", build: legacyBuilds.cli.build, nodes: legacyBuilds.cli.nodes, sessions: legacyBuilds.cli.sessions, media: [] },
  launch: { name: "launch", build: legacyBuilds.launch.build, nodes: legacyBuilds.launch.nodes, sessions: legacyBuilds.launch.sessions, media: [] },
};

/** The builds the legacy fixture holds: every one TR-00 made, not the IHT build, which BP wrote and the tile rule leaves as it is, nor LP-00's plain copy. */
export type LegacyName = Exclude<MapVisualiserName, "iht" | "cli-plain">;
const isLegacyName = (name: MapVisualiserName): name is LegacyName => name in MAP_VISUALISER_LEGACY;

/**
 * Box pictures the builds name that are not in the repo: the source's picture server read them from a scratch folder outside
 * it. Every other picture a build names is in `./pictures/`.
 */
export const MISSING_PICTURES: readonly string[] = ["newsletter.jpg", "cover.jpg", "mood.jpg", "labels.jpg", "poster.jpg"];

/** The rows `installFakeDb` is seeded with for one build. */
export function seedFor(name: MapVisualiserName, shape: "rule" | "legacy" = "rule"): Record<string, unknown[]> {
  const one = shape === "legacy" && isLegacyName(name) ? MAP_VISUALISER_LEGACY[name] : MAP_VISUALISER_BUILDS[name];
  return { node_types: nodeTypes, profiles: [AMARA], builds: [one.build], build_nodes: [...one.nodes], build_sessions: [...one.sessions], build_media: [...one.media] };
}
