// Shared types for the notifications data layer.

/**
 * RC-P19 — the seven kinds the database writes about builds
 * (20261001200000_rc_build_notifications.sql). Their message is the stored
 * body: fixed text, never a reader's.
 */
export const BUILD_NOTIFICATION_KINDS = [
  "rebuilt",
  "published",
  "reproduced",
  "comment",
  "reply",
  "like",
  "follow",
  // CS-11 (20261206120000_cs11_notifications.sql): a suggestion on your build, your suggestion used, a step of yours used.
  "suggestion",
  "suggestion_used",
  "piece_used",
  // CN-09 (20270109120000_cn09_attention.sql): named in a comment on a build.
  "mentioned",
  // CN-12 (20270111120000_cn12_no_dead_ends.sql): a later edit to a step that holds your suggestion.
  "step_edited",
] as const;

export type BuildNotificationKind = (typeof BUILD_NOTIFICATION_KINDS)[number];

export type NotificationKind =
  | BuildNotificationKind
  | "reference_received"
  | "new_follower"
  | "engagement"
  | "new_message"
  | "mention"
  | "system"
  // Legacy / system-generated kinds we still want to surface.
  | "message_received"
  | string;

export type NotificationTargetType =
  | "blueprint"
  | "blog"
  | "stage"
  | "block"
  | "comment"
  | "message"
  | "thread"
  | "profile"
  // RC-P19: a build and a comment on one.
  | "build"
  | "build_comment"
  // SV-20: a tile on a build page, and a collection a reader kept.
  | "node"
  | "collection"
  // UX-04: a topic or a reply.
  | "post"
  | null;

/** CN-09 — the thread a notification is in: a build's (its address) or a post's (the post's id). */
export interface NotificationThread {
  kind: "build" | "post";
  key: string;
  /** Null: the levels are not there yet, so Mute is not offered. */
  muted: boolean | null;
  /** When the reader last opened the thread, anywhere. */
  readAt: string | null;
}

/** RC-P19 — the build a notification is about, as the page names and links it. */
export interface NotificationBuild {
  id: string;
  slug: string;
  title: string | null;
}

export interface NotificationActor {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

export interface NotificationTargetPreview {
  id: string;
  type: NonNullable<NotificationTargetType>;
  title: string | null;
  slug: string | null;
  cover_image_url?: string | null;
  // Resolver may attach extra hints (post_type for content_items, etc.)
  extra?: Record<string, any>;
}

export interface NotificationRow {
  id: string;
  recipient_id: string;
  actor_id: string | null;
  notification_type: string;
  body: string | null;
  target_type: NotificationTargetType;
  target_id: string | null;
  metadata: Record<string, any> | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  /** CS-11: how many repeated events this row stands for (1 until the migration is applied). */
  group_count?: number | null;

  // Legacy quick-link columns still used by the app.
  content_id?: string | null;
  project_id?: string | null;
  collection_id?: string | null;
}

export interface Notification extends NotificationRow {
  kind: NotificationKind;
  actor: NotificationActor | null;
  target: NotificationTargetPreview | null;
  /** RC-P19: the build it is about, when there is one and the reader can read it. */
  build: NotificationBuild | null;
  /** CS-11: the step number a suggestion or a used step names, worked out from the build as it is now; null when it cannot be. */
  step?: string | null;
  /** CS-11: the reader has muted this notification's build. */
  muted?: boolean;
  /** CN-09: the thread it is in; absent for one that is in none. */
  thread?: NotificationThread;
}

export interface CreateNotificationInput {
  recipientId: string;
  kind: NotificationKind;
  actorId?: string | null;
  targetType?: NotificationTargetType;
  targetId?: string | null;
  body?: string | null;
  metadata?: Record<string, any>;
}
