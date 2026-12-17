/* CM-09 Part 3: "Notifications" in the post's side panel. PURE: the reader's level in, the change out.

   Three radio rows (a 16 radio, the words at 15): All replies, Replies to me and mentions, Muted. Suggestions for my work is on with
   any of them, so it is a checkbox under the radios. Drawn only once following is live and the reader is signed in; with no row of
   their own yet, Replies to me and mentions is what they hear (a reply to them, a mention), so it shows chosen. */

import { useId, type CSSProperties } from "react";

import { SectionHead } from "@/components/vision/SectionHead";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { FollowLevel } from "@/lib/openbuilds/follows";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

export const POST_NOTIFICATIONS_COPY = {
  heading: "Notifications",
  levels: [
    { value: "all", label: "All replies" },
    { value: "direct", label: "Replies to me and mentions" },
    { value: "muted", label: "Muted" },
  ] as const satisfies readonly { value: FollowLevel; label: string }[],
  suggestions: "Suggestions for my work",
} as const;

const words: CSSProperties = { fontFamily: FIGTREE, fontSize: 15, lineHeight: "22px", color: t.text };

export interface PostNotificationsProps {
  level: FollowLevel;
  suggestions: boolean;
  onLevel: (level: FollowLevel) => void;
  onSuggestions: (on: boolean) => void;
}

export function PostNotifications({ level, suggestions, onLevel, onSuggestions }: PostNotificationsProps) {
  const id = useId();
  return (
    <section aria-label={POST_NOTIFICATIONS_COPY.heading} data-testid="post-notifications" style={{ display: "flex", flexDirection: "column" }}>
      <SectionHead title={POST_NOTIFICATIONS_COPY.heading} headingLevel={2} />
      <div style={{ padding: "0 16px", display: "flex", flexDirection: "column", gap: 8 }}>
        <RadioGroup aria-label={POST_NOTIFICATIONS_COPY.heading} value={level} onValueChange={(value) => onLevel(value as FollowLevel)} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {POST_NOTIFICATIONS_COPY.levels.map((row) => (
            <label key={row.value} htmlFor={`${id}-${row.value}`} style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer", ...words }}>
              <RadioGroupItem id={`${id}-${row.value}`} value={row.value} />
              {row.label}
            </label>
          ))}
        </RadioGroup>
        <label htmlFor={`${id}-suggestions`} style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer", paddingTop: 4, ...words }}>
          <Checkbox id={`${id}-suggestions`} checked={suggestions} onCheckedChange={(next) => onSuggestions(next === true)} />
          {POST_NOTIFICATIONS_COPY.suggestions}
        </label>
      </div>
    </section>
  );
}

export default PostNotifications;
