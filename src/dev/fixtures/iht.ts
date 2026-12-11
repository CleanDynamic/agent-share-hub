// BP-00 — the inheritance tax desk calculator: the example build every BP prompt draws (`/dev/kit/pages/connected?shot=page&build=iht`).
// The data is `e2e/build-page/build.ts`, so the dev page and the Playwright walks read one build. DEV ONLY.

import { buildSteps, resultFactsOf, resultHoldsWord, sessionGroups, type SessionGroup, type Step } from "@/lib/build/graph";
import { sessionOrderOf, sessionsMetaOf, storedWorkstreamsOf, type Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import type { GalleryMedia } from "@/lib/build/gallery";
import type { ThreadDoc } from "@/lib/build/thread";
import type { NodeTree } from "@/lib/build/types";
import type { ListResult } from "@/pages/site/compose/buildListModel";
import { build, making, media, nodes, postDoc } from "../../../e2e/build-page/build";

const pictures = import.meta.glob("../../../design/reference/build-page/pictures/*.jpg", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

const tree = nestNodes(nodes as never) as NodeTree[];
const steps = buildSteps(tree);
const iht = making as unknown as Making;
const groups = sessionGroups(steps, iht.sessions, iht.session_tools ?? {}, sessionsMetaOf(iht), sessionOrderOf(iht), storedWorkstreamsOf(iht));

/** Names the List shows for steps that have no title of their own. */
export const IHT_NAMES: Readonly<Record<string, string>> = Object.fromEntries(
  nodes.filter((row) => !row.title).map((row) => [row.id, String(row.payload.title ?? row.payload.url ?? row.payload.service ?? "")] as const).filter(([, name]) => name),
);

/** Each picture's stored path to the file the page serves. */
export const IHT_PICTURES: ReadonlyMap<string, string> = new Map(media.map((one) => [one.path, pictures[`../../../design/reference/build-page/pictures/${one.path.split("/").pop()}`]] as const));

const read = { tree, steps, groups, making: iht, post: postDoc as unknown as ThreadDoc } as { tree: NodeTree[]; steps: Step[]; groups: SessionGroup[]; making: Making; post: ThreadDoc };

export const ihtBuild = {
  read,
  ref: { id: build.id, slug: build.slug, title: build.title },
  line: "Gemini, Claude, Claude Code, Cursor, Codex and ChatGPT, in eight sessions · @amara",
  media: new Map(media.map((one) => [one.id, one as unknown as GalleryMedia])) as ReadonlyMap<string, GalleryMedia>,
};

export const IHT_RESULTS: ListResult[] = tree
  .filter((node) => node.type === "result")
  .map((node) => ({ id: node.id, title: String(node.payload && (node.payload as Record<string, unknown>).summary), holds: resultHoldsWord(resultFactsOf(node)), facts: resultFactsOf(node), from: "26" }) as ListResult);
