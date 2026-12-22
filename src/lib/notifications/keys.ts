// The stable keys of every notification the database writes (UX-09, for UX-15's Settings › Notifications).
//
// Each key is the `kind` argument public.rc_notify (20261001200000) is called with, stored in notifications.notification_type. A key
// never changes once written: rows already stored carry it, and UX-15's switches (one per key, read by rc_notify) are keyed on it.
// A new kind gets a new key here in the same change as the migration that writes it; `keys.test.ts` reads every migration and fails
// when a kind rc_notify or rc_notify_savers is called with is missing from this list.
//
// Saved-item notifications (SV-20, rc_notify_savers) reuse `rebuilt` and `reproduced`: the reader is told under the same
// key, and target_type ('node' or 'collection') says it reached them through something they kept.

export interface NotificationKey {
  /** The kind rc_notify writes. Stable. */
  key: string;
  /** Who is told, and of what: plain words for the settings page. */
  tells: string;
  /** The migration that first writes it. */
  since: string;
}

export const NOTIFICATION_KEYS = [
  // Builds (RC-P19, 20261001200000; SV-20 adds savers, 20261031120000)
  { key: "rebuilt", tells: "A build of yours, or one you kept, was rebuilt", since: "20261001200000_rc_build_notifications" },
  { key: "published", tells: "Someone you follow posted a build", since: "20261001200000_rc_build_notifications" },
  { key: "reproduced", tells: "A build of yours, or one you kept, was run", since: "20261001200000_rc_build_notifications" },
  { key: "comment", tells: "Someone commented on your build", since: "20261001200000_rc_build_notifications" },
  { key: "reply", tells: "Someone replied to your comment on a build", since: "20261001200000_rc_build_notifications" },
  { key: "like", tells: "Someone liked your build", since: "20261001200000_rc_build_notifications" },
  { key: "follow", tells: "Someone followed you", since: "20261001200000_rc_build_notifications" },
  // CS-11, 20261206120000_cs11_notifications
  { key: "suggestion", tells: "Someone suggested an edit to a step of your build", since: "20261206120000_cs11_notifications" },
  { key: "suggestion_used", tells: "The builder used your suggestion", since: "20261206120000_cs11_notifications" },
  { key: "piece_used", tells: "A step of your build was used in a build someone posted", since: "20261206120000_cs11_notifications" },
  // CN-09, 20270109120000_cn09_attention
  { key: "mentioned", tells: "Someone mentioned you in a comment on a build", since: "20270109120000_cn09_attention" },
  // CN-12, 20270111120000_cn12_no_dead_ends
  { key: "step_edited", tells: "The builder edited a step that uses your suggestion", since: "20270111120000_cn12_no_dead_ends" },
  // Topics and replies (UX-04, 20261107160000)
  { key: "post_reply", tells: "Someone replied to your post or your reply", since: "20261107160000_ux04_notifications" },
  { key: "post_thread", tells: "Someone replied in a post you started", since: "20261107160000_ux04_notifications" },
  { key: "post_mention", tells: "Someone mentioned you", since: "20261107160000_ux04_notifications" },
  { key: "post_like", tells: "Someone liked your post or your reply", since: "20261107160000_ux04_notifications" },
  { key: "post_started", tells: "Someone started a post from your build, part, session or step", since: "20261107160000_ux04_notifications" },
  { key: "post_pinned", tells: "Your post or reply was pinned", since: "20261107160000_ux04_notifications" },
  // CM-05, 20261216120000_cm05_answer_note
  { key: "reply_helped", tells: "The person who started a post said your reply helped", since: "20261216120000_cm05_answer_note" },
  // CM-09, 20261218120000_cm09_follow
  { key: "post_suggestion", tells: "Someone suggested an edit to a step of yours in a reply", since: "20261218120000_cm09_follow" },
  { key: "post_suggestion_used", tells: "The builder used the edit you suggested in a reply", since: "20261218120000_cm09_follow" },
  { key: "post_answered", tells: "A post you follow was marked answered, or that was undone", since: "20261218120000_cm09_follow" },
] as const satisfies ReadonlyArray<NotificationKey>;

export type NotificationKeyName = (typeof NOTIFICATION_KEYS)[number]["key"];

export function isNotificationKey(kind: string): kind is NotificationKeyName {
  return NOTIFICATION_KEYS.some((entry) => entry.key === kind);
}
