/* RE-13: what the choices hand over on the build's own page: the build's, or one piece's, from the steps the page already holds. */
import type { NodeTree } from "@/lib/build/types";
import { localMakings } from "@/lib/making/local";
import { makingText } from "@/lib/making/makingText";
import { asksOf, leansOn, pageMaking, type PageMaking } from "@/lib/making/pageSteps";
import { wholeText, type TextPart } from "@/lib/making/wholeText";
import type { MakingWhat } from "@/lib/making/makings";
import { toolFor } from "@/lib/tools/registry";

import type { MakeSource } from "./MakeMenu";
import { MAKE_COPY } from "./makeModel";
import type { MakingNow, MakingOnPage } from "./useMaking";

export interface SourceOf {
  build: { slug: string; title: string | null; outcome?: string | null };
  builder: string | null;
  tree: readonly NodeTree[];
  making: unknown;
  start: MakingOnPage["start"];
  /** What they typed for it in this browser. */
  variables?: Readonly<Record<string, string>>;
}

function pageText({ build, builder, variables = {} }: SourceOf, page: PageMaking, from?: number): TextPart[] {
  const setup = page.frame.setup ?? [];
  return wholeText({
    title: build.title ?? "",
    outcome: build.outcome ?? null,
    builder,
    slug: build.slug,
    size: page.what,
    name: page.what === "build" ? null : page.name,
    variables,
    asks: asksOf([...page.steps, ...setup.map((step) => ({ step }))]).map((ask) => ask.name),
    outline: page.steps.map(({ at, title, session }) => ({ at, title, session })),
    sessionName: (key) => page.frame.sessions?.[key]?.title ?? null,
    steps: page.steps.filter((step) => step.at >= (from ?? 1)).map(({ at, title, step }) => ({ at, title, step })),
    setup,
    from,
  });
}

/** A build's choices, or a piece's. Null when there is nothing there to make. */
export function makeSource(of: SourceOf, what: MakingWhat = "build", key: string | null = null): MakeSource | null {
  const page = pageMaking(of.tree, of.making, what, key);
  if (!page) return null;
  return {
    what: { slug: of.build.slug, size: page.what, ...(page.key ? { key: page.key } : null) },
    follow: () => void of.start(page.what, page.key),
    text: () => pageText(of, page),
    alsoNeeds: page.what === "build" ? null : leansOn(page, MAKE_COPY.fromStep),
  };
}

/** The same, for what they are part way through: from the step they are on, and in their own copy when it is in their account. */
export function carryOnSource(of: SourceOf, now: MakingNow): MakeSource | null {
  const source = makeSource(of, now.what, now.key);
  const page = pageMaking(of.tree, of.making, now.what, now.key);
  if (!source || !page) return null;
  const at = page.steps.find((step) => step.stepId === now.stepId)?.at ?? 1;
  return { ...source, what: { ...source.what, carryOn: { at: now.number, stepId: now.stepId } }, text: () => (now.id ? makingText(now.id) : pageText(of, page, at)) };
}

/** "You need a Claude account. Nothing to install.": only when every tool it was made with is a chat, and it names nothing else. */
export function nothingToInstall(need: readonly { key: string; rows: readonly { kind?: string; title: string }[] }[]): string | null {
  const rows = need.filter((group) => group.key === "tools").flatMap((group) => group.rows).filter((row) => row.kind !== "model");
  const chats = rows.filter((row) => row.kind === "harness" && toolFor(row.title)?.group === "chat").map((row) => row.title);
  if (chats.length === 0 || chats.length > 2 || chats.length !== rows.length) return null;
  const an = (name: string) => `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name} account`;
  return MAKE_COPY.nothingToInstall(chats.map(an).join(" and "));
}

/** What they typed for it, when it is kept in this browser. */
export const localVariablesOf = (buildId: string | undefined, now: MakingNow): Readonly<Record<string, string>> =>
  now.id ? {} : (localMakings().find((one) => one.buildId === buildId && one.what === now.what && one.key === now.key)?.variables ?? {});
