/* SV-09: /dev/kit/pages/vision-library?theme=noon|dusk&viewport=desktop|mobile&state=…

   `LibraryView` with the vision board's sample data, in the site frame with the board's page area. A vision page draws
   its own frame and its own `data-design-ready` (see `KitPages.tsx`): it says so once the fonts are in. */

import { useEffect, useState } from "react";

import { visionLibraryProps, visionMakings, visionMakingState } from "@/dev/fixtures/vision/library";
import { useDesignTheme } from "@/dev/useDesignTheme";
import { SiteFrameView } from "@/components/shell/SiteFrame";
import { Button } from "@/components/brand/Button";
import { LibraryView } from "@/pages/site/library/LibraryView";
import { MAKING_COPY, makingLine, makingPanel } from "@/pages/site/library/makingModel";

import { devChrome } from "./frameChrome";
import type { DesignPageProps } from "./KitPages";

export default function VisionLibrary({ viewport = "desktop", state = "populated" }: DesignPageProps) {
  const theme = useDesignTheme();
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    let live = true;
    const done = () => live && setFontsReady(true);
    if (typeof document !== "undefined" && document.fonts?.ready) void document.fonts.ready.then(done, done);
    else done();
    return () => {
      live = false;
    };
  }, []);

  /* RE-12: `&making=1` adds the builds you're making; `&making=page` is one of them on a phone. */
  const making = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("making");
  const now = Date.now();
  const lines = visionMakings(now).map((row) => makingLine(row, now));
  const action = (row: (typeof lines)[number], primary: boolean) => (
    <Button variant={primary ? "primary" : "secondary"} size={viewport === "mobile" ? 44 : 32}>{row.finished ? MAKING_COPY.postYours : MAKING_COPY.carryOn}</Button>
  );
  const props = visionLibraryProps(state);
  const phone = viewport === "mobile";
  const extra = making
    ? {
        selected: null,
        making: { rows: lines, selected: phone ? null : lines[0].id, onSelect: () => undefined, action },
        ...(phone && making !== "page" ? null : { makingPanel: { facts: makingPanel(visionMakingState(now)), buildHref: "/b2/inheritance-tax-desk-calculator", onPutAway: () => undefined, onCopyStep: () => undefined, ...(phone ? { onBack: () => undefined, action: action(lines[0], true) } : null) } }),
      }
    : null;

  return (
    <div
      data-design-ready={fontsReady ? "true" : "false"}
      data-design-page="vision-library"
      data-design-theme={theme}
      data-design-viewport={viewport}
      data-design-state={state}
      style={{ width: viewport === "mobile" ? 390 : 1440 }}
    >
      <SiteFrameView viewport={viewport} fit="board" {...devChrome({ theme, current: "library", trail: [{ label: "Home", href: "/" }, { label: "Library" }], dockCurrent: null })}>
        <LibraryView {...props} {...extra} />
      </SiteFrameView>
    </div>
  );
}
