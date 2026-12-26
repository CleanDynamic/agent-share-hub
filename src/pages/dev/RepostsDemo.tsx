/* RP-00 — /dev/kit/pages/reposts?shot=<picture>&theme=noon|dusk.

   One state for each picture of the RP series (`repostsShots.ts`), at the window's own width. It says what the picture shows and which
   prompt drew it: the walk takes the picture itself on the site, over the sample community (`src/dev/fixtures/reposts/`).

   Without `?shot=`, the list of them all.

   DEV ONLY: registered in `KitPages.tsx`, which App.tsx mounts behind `import.meta.env.DEV`. */
import { Link, useSearchParams } from "react-router-dom";

import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import type { DesignPageProps } from "./KitPages";
import { REPOSTS_SHOTS, type RepostsShot } from "./repostsShots";

const page = { minHeight: "100vh", background: t.bg, color: t.text, fontFamily: FIGTREE, fontSize: 15, lineHeight: "22px", padding: 16 } as const;

function Shot({ shot }: { shot: RepostsShot }) {
  return (
    <main data-reposts-shot={shot.picture} style={page}>
      <h1 style={{ margin: 0, fontSize: 17, lineHeight: "24px", fontWeight: 600 }}>{shot.shows}</h1>
      <p style={{ margin: "4px 0 0", color: t.text2 }}>{`Drawn by ${shot.prompt}. The reposts walk takes it on the site: e2e/reposts/scenes.ts.`}</p>
    </main>
  );
}

export default function RepostsDemo(_props: DesignPageProps) {
  const [params] = useSearchParams();
  const asked = params.get("shot");
  const shot = REPOSTS_SHOTS.find((one) => one.picture === asked);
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
