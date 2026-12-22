/* UX-10: /dev/kit/pages/profile?theme=noon|dusk&viewport=desktop|mobile&state=…&own=1&reuse=0&show=suggestions.

   `ProfileView` with the sample data, inside the frame `KitPages` draws: someone else's profile, or your own with `own=1`. The old
   UI-P34 board is archived (design/reference/archive/), so there is nothing to compare this against. */

import { profileFixture } from "@/dev/fixtures/profile";
import { ProfileView } from "@/pages/site/profile/ProfileView";

import type { DesignPageProps } from "./KitPages";

export default function ProfileDemo({ state = "populated" }: DesignPageProps) {
  const params = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
  const own = params.get("own") === "1";
  // CN-10: `reuse=0` is a profile whose work went nowhere yet; `show=suggestions` is the Suggestions feed.
  const more = { reuse: params.get("reuse") !== "0", show: params.get("show") === "suggestions" ? ("suggestions" as const) : ("all" as const) };
  return (
    <div data-design-ready="true">
      <ProfileView {...profileFixture(state, own, more)} />
    </div>
  );
}
