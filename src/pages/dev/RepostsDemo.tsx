/* RP-00 — /dev/kit/pages/reposts?shot=<picture>&theme=noon|dusk.

   One state for each picture of the RP series (`repostsShots.ts`), at the window's own width, on the sample community
   (`src/dev/fixtures/reposts/`). It says which prompt draws the picture, and that the walk takes it on the site once one has.

   RP-01: `?shot=rows` is every action row as it is once reposts are live (`&live=0`: as they are until then), on a build, a rebuild, a
   post, a step and a session, reposted and not. `?shot=icons` is Repost beside Rebuild at 14, 16, 18, 20 and 22, in both sets.

   RP-03: `?shot=over` is a step that opens in the step viewer, and `reposts:open` on the window opens the repost window over it, as the
   viewer's own button will (RP-08). It reads the build as the site does, so it needs the walk's database.

   Without `?shot=`, the list of them all.

   DEV ONLY: registered in `KitPages.tsx`, which App.tsx mounts behind `import.meta.env.DEV`. */
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { Original } from "@/components/reposts/Original";
import { useReposts } from "@/components/reposts/repostsContext";
import { AMARA, CALCULATOR_ID, STEP, calculator } from "@/dev/fixtures/reposts";

import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import type { DesignPageProps } from "./KitPages";
import { IconsShot, RowsShot } from "./RepostsRows";
import { REPOSTS_SHOTS, type RepostsShot } from "./repostsShots";

const page = { minHeight: "100vh", background: t.bg, color: t.text, fontFamily: FIGTREE, fontSize: 15, lineHeight: "22px", padding: 16 } as const;

function Shot({ shot }: { shot: RepostsShot }) {
  return (
    <main data-reposts-shot={shot.picture} data-reposts-drawn={shot.drawn} style={page}>
      <h1 style={{ margin: 0, fontSize: 17, lineHeight: "24px", fontWeight: 600 }}>{shot.shows}</h1>
      <p style={{ margin: "4px 0 0", color: t.text2 }}>{shot.drawn ? `Drawn by ${shot.prompt}. The reposts walk takes it on the site: e2e/reposts/scenes.ts.` : `Drawn by ${shot.prompt}.`}</p>
    </main>
  );
}

function OverShot() {
  const reposts = useReposts();
  useEffect(() => {
    const open = () => reposts?.open({ target: { kind: "step", buildId: CALCULATOR_ID, nodeId: STEP[11] }, slug: calculator.slug });
    window.addEventListener("reposts:open", open);
    return () => window.removeEventListener("reposts:open", open);
  }, [reposts]);
  return (
    <main data-reposts-shot="over" style={page}>
      <div style={{ maxWidth: 560 }}>
        <Original work={{ of: "step", buildId: CALCULATOR_ID, slug: calculator.slug, title: calculator.title, nodeId: STEP[11], builder: { id: AMARA.id, handle: AMARA.username, name: AMARA.display_name, avatarUrl: null } }} size="desktop" />
      </div>
    </main>
  );
}

export default function RepostsDemo(_props: DesignPageProps) {
  const [params] = useSearchParams();
  const asked = params.get("shot");
  const shot = REPOSTS_SHOTS.find((one) => one.picture === asked);
  if (asked === "rows") return <RowsShot live={params.get("live") !== "0"} />;
  if (asked === "icons") return <IconsShot />;
  if (asked === "over") return <OverShot />;
  if (shot) return <Shot shot={shot} />;
  return (
    <main style={page}>
      <h1 style={{ margin: 0, fontSize: 17, lineHeight: "24px", fontWeight: 600 }}>Reposts</h1>
      <ul style={{ margin: "8px 0 0", padding: 0, listStyle: "none" }}>
        {REPOSTS_SHOTS.map((one) => (
          <li key={one.picture}>
            <Link to={`?shot=${one.picture}&theme=${one.theme}`} style={{ display: "inline-block", padding: "6px 0", color: t.text }}>{`${one.picture}: ${one.shows}`}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
