/* MV-00 — /dev/map-visualiser: the Map visualiser's example builds (e2e/fixtures/map-visualiser/), drawn through the build
   page's Map as main has it today (`ReaderMap`, the stack on a phone), from the build page's own view of a build
   (`readerViewOf`). MV-02 to MV-07 screenshot this page as the Map changes.

   DEV ONLY: registered behind `import.meta.env.DEV` in App.tsx. `?build=iht|newsletter|cli|launch|cli-plain` picks the build (the IHT
   desk calculator when absent or unknown), `?theme=noon|dusk` the theme. `?shot=` is carried on the page as `data-shot`;
   MV-02: `?shot=map` draws the series' Map (`MomentMap`) in place of `ReaderMap`. MV-03: `?shot=list` draws the build page's
   List (`StepsList`), for its file tabs. Nothing is written. */

import { useSaidCheck } from "@/lib/build/saidAbove";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { useIsPhone } from "@/components/shell/useMinWidth";
import { useDesignTheme } from "@/dev/useDesignTheme";
import { nestNodes } from "@/lib/build/nodes";
import { r } from "@/lib/theme/radius";
import { space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, textStep } from "@/lib/theme/type";
import type { BuildStepsView } from "@/pages/site/build/buildModel";
import { StepsList } from "@/pages/site/build/BuildSteps";
import { MomentMap } from "@/pages/site/build/MomentMap";
import ReaderMap from "@/pages/site/build/ReaderMap";
import { ReaderSelectionProvider } from "@/pages/site/build/readerSelection";
import { readerViewOf } from "@/pages/site/build/readerView";

import { MAP_VISUALISER_BUILDS, MAP_VISUALISER_NAMES, type MapVisualiserName } from "../../../e2e/fixtures/map-visualiser";

export const MAP_VISUALISER_DEMO_COPY = {
  build: "Build",
  none: "This build has no steps to draw.",
  opened: (title: string) => `Opened ${title}`,
};

const isName = (value: string | null): value is MapVisualiserName => MAP_VISUALISER_NAMES.includes(value as MapVisualiserName);

/** The build page's view of a fixture, as `BuildPage` makes it. */
function viewOf(name: MapVisualiserName): BuildStepsView | null {
  const one = MAP_VISUALISER_BUILDS[name];
  const read = readerViewOf({ making: one.build.making } as never, nestNodes(one.nodes as never), new Map());
  if (!read) return null;
  return {
    ...read,
    groups: read.map.groups,
    focus: null,
    onCopy: async () => true,
    resolveMedia: () => undefined,
    otherBody: () => null,
  } as BuildStepsView;
}

export default function MapVisualiserDemo() {
  useSaidCheck(); // LC-00: `?said=1` outlines every line R1 would leave out.
  const theme = useDesignTheme();
  const [params, setParams] = useSearchParams();
  const asked = params.get("build");
  const shot = params.get("shot");
  const name: MapVisualiserName = isName(asked) ? asked : "iht";
  const view = useMemo(() => viewOf(name), [name]);
  const phone = useIsPhone();
  const [picked, setPicked] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const titleOf = (id: string) => view?.steps.find((entry) => entry.step.id === id)?.title ?? id;

  const choose = (value: string) => {
    const next = new URLSearchParams(params);
    next.set("build", value);
    setParams(next);
    setPicked(null);
    setOpened(null);
  };

  return (
    <main
      data-design-page="map-visualiser"
      data-design-theme={theme}
      data-build={name}
      data-shot={shot ?? undefined}
      style={{ minHeight: "100vh", background: t.bg, color: t.text, fontFamily: FIGTREE, padding: phone ? space[3] : space[6], boxSizing: "border-box", display: "flex", flexDirection: "column", gap: space[4] }}
    >
      <label style={{ display: "flex", alignItems: "center", gap: space[2], fontSize: textStep.body, color: t.text2, minWidth: 0 }}>
        {MAP_VISUALISER_DEMO_COPY.build}
        <select
          data-testid="map-visualiser-build"
          value={name}
          onChange={(event) => choose(event.target.value)}
          style={{ fontFamily: FIGTREE, fontSize: textStep.body, color: t.text, background: t.control, border: `1px solid ${t.hairline}`, borderRadius: r.control, padding: `${space[1]}px ${space[2]}px`, minWidth: 0, maxWidth: "100%" }}
        >
          {MAP_VISUALISER_NAMES.map((option) => (
            <option key={option} value={option}>
              {MAP_VISUALISER_BUILDS[option].build.title}
            </option>
          ))}
        </select>
      </label>

      <h1 style={{ fontSize: textStep.section, fontWeight: 500, lineHeight: "24px", margin: 0, color: t.text }}>{MAP_VISUALISER_BUILDS[name].build.title}</h1>

      <p data-testid="map-visualiser-opened" role="status" style={{ margin: 0, minHeight: 20, fontSize: textStep.body, color: t.text2 }}>
        {opened ? MAP_VISUALISER_DEMO_COPY.opened(titleOf(opened)) : null}
      </p>

      {view ? (
        <ReaderSelectionProvider>
          <div style={{ minWidth: 0 }}>
            {shot === "map" ? (
              <MomentMap key={name} view={view} phone={phone} onRead={setOpened} />
            ) : shot === "list" ? (
              <StepsList key={name} view={view} phone={phone} announce={() => undefined} />
            ) : (
              <ReaderMap key={name} view={view} announce={() => undefined} onRead={setOpened} onPick={setPicked} phone={phone} selected={picked ? [picked] : undefined} />
            )}
          </div>
        </ReaderSelectionProvider>
      ) : (
        <p style={{ margin: 0, fontSize: textStep.body, color: t.text2 }}>{MAP_VISUALISER_DEMO_COPY.none}</p>
      )}
    </main>
  );
}
