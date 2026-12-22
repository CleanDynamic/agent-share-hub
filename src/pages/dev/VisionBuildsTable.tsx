/* SV-11: /dev/kit/pages/vision-builds-table?theme=noon|dusk&viewport=desktop|mobile

   `BuildsView` with the vision board's sample data, in the site frame with the board's page area. A vision page draws
   its own frame and its own `data-design-ready` (see `KitPages.tsx`): it says so once the fonts are in.

   CN-08: `arrive=1`, Builds from a harness's link; `topic=1` and `topic=steps`, a topic's page; `find=1`, the header's search (the
   phone's search page) with a file's name typed. */

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { PhoneSearchPage } from "@/components/shell/PhoneSearchPage";
import { CN08_FOUND, CN08_QUERY, CN08_STEPS, cn08ArriveProps, cn08TopicTabs } from "@/dev/fixtures/cn08Builds";
import { visionBuildsTableProps } from "@/dev/fixtures/vision/builds-table";
import { useDesignTheme } from "@/dev/useDesignTheme";
import { SiteFrameView } from "@/components/shell/SiteFrame";
import { TopicHeadContext } from "@/pages/site/builds/BuildsFrame";
import { BuildsView } from "@/pages/site/builds/BuildsView";
import { StepRows, TopicFollow, TopicPanel } from "@/pages/site/builds/TopicTabs";

import { devChrome } from "./frameChrome";
import type { DesignPageProps } from "./KitPages";

const noop = () => undefined;

/** Types the file's name into the open search, as a reader does. */
function useTyped(on: boolean, phone: boolean) {
  const client = useQueryClient();
  useEffect(() => {
    if (!on) return;
    for (const kind of ["builds", "steps", "topics", "people"]) {
      const group = CN08_FOUND.find(({ heading }) => (heading === "Posts" ? "topics" : heading.toLowerCase()) === kind);
      const rows = (group?.rows ?? []).map((row, index) => ({ id: `${kind}-${index}`, title: row.label, line: row.line, by: row.line, href: row.href }));
      client.setQueryData(["phone-search", kind, CN08_QUERY], { builds: [], rows, total: rows.length });
    }
    const type = () => {
      const field = document.querySelector<HTMLInputElement>(phone ? '[data-ui="phone-search-field"] input' : '[data-ui="header-jump-search"] input');
      if (!field) return;
      window.clearInterval(wait);
      field.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(field, CN08_QUERY);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const wait = window.setInterval(type, 50);
    return () => window.clearInterval(wait);
  }, [on, phone, client]);
}

export default function VisionBuildsTable({ viewport = "desktop", state = "populated" }: DesignPageProps) {
  const theme = useDesignTheme();
  const ask = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
  const topic = ask.get("topic");
  const find = ask.get("find") !== null;
  const phone = viewport === "mobile";
  useTyped(find, phone);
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

  return (
    <div
      data-design-ready={fontsReady ? "true" : "false"}
      data-design-page="vision-builds-table"
      data-design-theme={theme}
      data-design-viewport={viewport}
      data-design-state={state}
      style={{ width: ask.has("fluid") ? "100%" : viewport === "mobile" ? 390 : 1440 }}
    >
      <SiteFrameView viewport={viewport} fit="board" {...devChrome({ theme, current: "gallery", trail: [{ label: "Home", href: "/" }, ...(topic ? [{ label: "Builds", href: "/builds" }, { label: "Claude Code with Vercel" }] : [{ label: "Builds" }])], dockCurrent: null, search: find ? { onFind: async () => CN08_FOUND } : undefined })}>
        {topic ? (
          <TopicHeadContext.Provider value={{ name: "Claude Code with Vercel", action: <TopicFollow following={false} onFollow={noop} /> }}>
            <BuildsView
              {...cn08ArriveProps({ chips: [] })}
              {...(topic === "steps"
                ? { table: undefined, other: <TopicPanel tabs={cn08TopicTabs} tab="steps" onTab={noop} read={{ data: CN08_STEPS, error: null, status: "success", fetchStatus: "idle", refetch: noop }} empty={false} line=""><StepRows steps={CN08_STEPS} /></TopicPanel> }
                : { table: { ...cn08ArriveProps({ chips: [] }).table!, lenses: cn08TopicTabs } })}
            />
          </TopicHeadContext.Provider>
        ) : (
          <BuildsView {...(ask.get("arrive") !== null ? cn08ArriveProps() : visionBuildsTableProps())} />
        )}
      </SiteFrameView>
      {find && phone ? <PhoneSearchPage open onOpenChange={noop} /> : null}
    </div>
  );
}
