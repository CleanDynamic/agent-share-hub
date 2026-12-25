/* RP-00 — /dev/kit/pages/reposts?shot=<picture>&theme=noon|dusk.

   One state for each picture of the RP series (`repostsShots.ts`), at the window's own width, on the sample community
   (`src/dev/fixtures/reposts/`). A picture whose prompt has not run says which one draws it.

   RP-01: `?shot=rows` is every action row as it is once reposts are live (`&live=0`: as they are until then), on a build, a rebuild, a
   post, a step and a session, reposted and not. `?shot=icons` is Repost beside Rebuild at 14, 16, 18, 20 and 22, in both sets.

   Without `?shot=`, the list of them all.

   DEV ONLY: registered in `KitPages.tsx`, which App.tsx mounts behind `import.meta.env.DEV`. */
import { Link, useSearchParams } from "react-router-dom";

import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import type { DesignPageProps } from "./KitPages";
import { IconsShot, RowsShot } from "./RepostsRows";
import { REPOSTS_SHOTS, type RepostsShot } from "./repostsShots";

const page = { minHeight: "100vh", background: t.bg, color: t.text, fontFamily: FIGTREE, fontSize: 15, lineHeight: "22px", padding: 16 } as const;

function Later({ shot }: { shot: RepostsShot }) {
  return (
    <main data-reposts-shot={shot.picture} data-reposts-drawn="false" style={page}>
      <h1 style={{ margin: 0, fontSize: 17, lineHeight: "24px", fontWeight: 600 }}>{shot.shows}</h1>
      <p style={{ margin: "4px 0 0", color: t.text2 }}>{`Drawn by ${shot.prompt}.`}</p>
    </main>
  );
}

export default function RepostsDemo(_props: DesignPageProps) {
  const [params] = useSearchParams();
  const asked = params.get("shot");
  const shot = REPOSTS_SHOTS.find((one) => one.picture === asked);
  if (asked === "rows") return <RowsShot live={params.get("live") !== "0"} />;
  if (asked === "icons") return <IconsShot />;
  if (shot) return <Later shot={shot} />;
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
