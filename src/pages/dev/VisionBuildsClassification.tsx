/* SV-13: /dev/kit/pages/vision-builds-classification?theme=noon|dusk&viewport=desktop|mobile

   `BuildsClassificationView` with the vision board's sample data, in the site frame with the board's page area. A vision
   page draws its own frame and its own `data-design-ready` (see `KitPages.tsx`): it says so once the fonts are in. */

import { useEffect, useState } from "react";

import { visionBuildsClassificationProps, visionClassificationPanel } from "@/dev/fixtures/vision/builds-classification";
import { useDesignTheme } from "@/dev/useDesignTheme";
import { SiteFrameView } from "@/components/shell/SiteFrame";
import type { LabelId } from "@/lib/classify/labels";
import BuildsClassificationView from "@/pages/site/builds/BuildsClassificationView";
import { DEFAULT_LABELS } from "@/pages/site/builds/classificationModel";

import { devChrome } from "./frameChrome";
import type { DesignPageProps } from "./KitPages";

export default function VisionBuildsClassification({ viewport = "desktop", state = "populated" }: DesignPageProps) {
  const theme = useDesignTheme();
  const [fontsReady, setFontsReady] = useState(false);
  const [labels, setLabels] = useState<readonly LabelId[]>(DEFAULT_LABELS);
  useEffect(() => {
    let live = true;
    const done = () => live && setFontsReady(true);
    if (typeof document !== "undefined" && document.fonts?.ready) void document.fonts.ready.then(done, done);
    else done();
    return () => {
      live = false;
    };
  }, []);

  return (
    <div
      data-design-ready={fontsReady ? "true" : "false"}
      data-design-page="vision-builds-classification"
      data-design-theme={theme}
      data-design-viewport={viewport}
      data-design-state={state}
      style={{ width: viewport === "mobile" ? 390 : 1440 }}
    >
      <SiteFrameView viewport={viewport} fit="board" {...devChrome({ theme, current: "gallery", trail: [{ label: "Home", href: "/" }, { label: "Builds" }], dockCurrent: null })}>
        <BuildsClassificationView {...visionBuildsClassificationProps({ labels, onLabels: setLabels, filters: visionClassificationPanel() })} />
      </SiteFrameView>
    </div>
  );
}
