/* CN-00 Part 1: /dev/kit/pages/vision-openbuilds?theme=noon|dusk (`&view=space` for a space).
   CN-06: `&spaces=1` draws Spaces in the right column, `&scope=everyone` and `&unanswered=1` the other lists, and a space takes
   `&tab=shared` (Work) and `&work=none`.

   The real `OpenBuildsFeedView` (with `YourThreads` in its right column) and `SpaceView`, with sample posts, in the site frame. It
   replaces the connectivity reference's scratch page, and is drawn at the window's own width so the fit check can film it at 1440,
   1180, 900 and 390. A vision page draws its own frame and its own `data-design-ready` (see `KitPages.tsx`). */

import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { SiteFrameView } from "@/components/shell/SiteFrame";
import { SITE_NAV } from "@/components/shell/siteNav";
import { OPENBUILDS_SPACES, OPENBUILDS_THREADS, OPENBUILDS_WAITING, visionOpenBuildsProps, visionSpaceProps } from "@/dev/fixtures/vision/openbuilds";
import { useDesignTheme } from "@/dev/useDesignTheme";
import { OpenBuildsFeedView } from "@/pages/site/openbuilds/OpenBuildsFeedView";
import { SpaceView } from "@/pages/site/openbuilds/SpaceView";
import { SpacesPanel } from "@/pages/site/openbuilds/SpacesPanel";
import { YourThreads } from "@/pages/site/openbuilds/YourThreads";

import { devChrome } from "./frameChrome";
import type { DesignPageProps } from "./KitPages";

export default function VisionOpenBuilds({ viewport = "desktop", state = "populated" }: DesignPageProps) {
  const theme = useDesignTheme();
  const [params] = useSearchParams();
  const space = params.get("view") === "space";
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

  const spaceProps = visionSpaceProps(params.get("tab") === "shared" ? "shared" : "posts", params.get("work") === "none");
  const show = params.get("unanswered") === "1" ? "unanswered" : params.get("scope") === "everyone" ? "everyone" : "mine";
  const trail = space ? [{ label: "OpenBuilds", href: SITE_NAV.openbuilds }, { label: spaceProps.name }] : [{ label: "OpenBuilds" }];

  return (
    <div
      data-design-ready={fontsReady ? "true" : "false"}
      data-design-page="vision-openbuilds"
      data-design-theme={theme}
      data-design-viewport={viewport}
      data-design-state={state}
      style={{ width: "100%" }}
    >
      <SiteFrameView viewport={viewport} fit="board" {...devChrome({ theme, current: "openbuilds", trail, dockCurrent: null })}>
        {space ? (
          <SpaceView {...spaceProps} />
        ) : (
          <OpenBuildsFeedView 
            {...visionOpenBuildsProps(show)}
            right={
              <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                <YourThreads threads={OPENBUILDS_THREADS} waiting={OPENBUILDS_WAITING} notificationsTo={SITE_NAV.activity} />
                <SpacesPanel rows={params.get("spaces") === "1" ? OPENBUILDS_SPACES : []} onJoin={() => undefined} />
              </div>
            }
          />
        )}
      </SiteFrameView>
    </div>
  );
}
