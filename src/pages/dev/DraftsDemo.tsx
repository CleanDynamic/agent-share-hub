/* UI-P46 — /dev/kit/pages/drafts?theme=noon|dusk&viewport=desktop|mobile.

   `DraftsView` with the sample data, inside the frame `KitPages` draws. No board
   is compared. */

import { draftsViewProps, sourcesFixture } from "@/dev/fixtures/drafts";
import { DraftsView } from "@/pages/site/drafts/DraftsView";

import type { DesignPageProps } from "./KitPages";

export default function DraftsDemo({ fit = "board", state = "populated" }: DesignPageProps) {
  /* MC-05: `&sources=1` draws the side panel with the builder's kept sources. */
  const sources = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("sources") === "1";
  return <DraftsView fit={fit} {...draftsViewProps(state)} {...(sources ? { sources: sourcesFixture, onDeleteSource: () => undefined } : {})} />;
}
