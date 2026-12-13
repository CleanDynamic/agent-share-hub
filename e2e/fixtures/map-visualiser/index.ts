// MV-00: the four example builds the Map visualiser is drawn and filmed with, by name. Hypothetical data only.
// `seedFor(name)` is what `installFakeDb` (e2e/a11y/fakeDb.ts) takes, after which `signIn` (e2e/pagestate/network.ts) and
// `servePictures` (./storage) open the build at `/b2/<slug>`. No Playwright import: the dev page reads this file too.
import { AMARA } from "../../build-page/build";
import { buildSessions, media, nodeTypes, nodes, posted } from "./build";
import { cli, launch, newsletter } from "./builds";

export const MAP_VISUALISER_NAMES = ["iht", "newsletter", "cli", "launch"] as const;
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
};

/**
 * Box pictures the builds name that are not in the repo: the source's picture server read them from a scratch folder outside
 * it. Every other picture a build names is in `./pictures/`.
 */
export const MISSING_PICTURES: readonly string[] = ["newsletter.jpg", "cover.jpg", "mood.jpg", "labels.jpg", "poster.jpg"];

/** The rows `installFakeDb` is seeded with for one build. */
export function seedFor(name: MapVisualiserName): Record<string, unknown[]> {
  const one = MAP_VISUALISER_BUILDS[name];
  return { node_types: nodeTypes, profiles: [AMARA], builds: [one.build], build_nodes: [...one.nodes], build_sessions: [...one.sessions], build_media: [...one.media] };
}
