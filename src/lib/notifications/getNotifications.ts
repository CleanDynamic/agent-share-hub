import { supabase } from "@/integrations/supabase/client";
import { isHiddenNotification } from "./hidden";
import { getMutedBuilds } from "./mutes";
import { readInThread, resolveNotificationThreads } from "./threads";
import { resolveNotificationSteps, stepRefOf } from "./stepNumbers";
import { buildIdOf, resolveNotificationBuilds, resolveNotificationTargets } from "./resolveTarget";
import type {
  Notification,
  NotificationActor,
  NotificationRow,
  NotificationTargetType,
} from "./types";

export interface GetNotificationsArgs {
  userId: string;
  filter?: "all" | "unread";
  limit?: number;
  offset?: number;
}

export interface GetNotificationsResult {
  notifications: Notification[];
  total: number;
}

const SELECT_COLUMNS =
  "id, recipient_id, actor_id, notification_type, body, target_type, target_id, content_id, project_id, collection_id, metadata, is_read, read_at, created_at";

/** CS-11: the same columns plus the group's count, which exists once 20261206120000 is applied. */
const GROUPED_COLUMNS = `${SELECT_COLUMNS}, group_count`;

export async function getNotifications({
  userId,
  filter = "all",
  limit = 25,
  offset = 0,
}: GetNotificationsArgs): Promise<GetNotificationsResult> {
  const read = (columns: string) => {
    let query = supabase
      .from("notifications" as any)
      .select(columns, { count: "exact" })
      .eq("recipient_id", userId)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    if (filter === "unread") query = query.eq("is_read", false);
    return query;
  };

  // The column is read when it is there; until the migration is applied the read falls back to the columns it had.
  let { data, count, error } = await read(GROUPED_COLUMNS);
  if (error) ({ data, count, error } = await read(SELECT_COLUMNS));
  if (error) throw error;
  // Notifications about XP or a level are stored but not shown.
  const rows = ((data ?? []) as unknown as NotificationRow[]).filter((row) => !isHiddenNotification(row));

  // Batched actor lookup
  const actorIds = Array.from(
    new Set(rows.map((r) => r.actor_id).filter((v): v is string => !!v))
  );
  const actorById = new Map<string, NotificationActor>();
  if (actorIds.length) {
    const { data: actors } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .in("id", actorIds)
      .limit(actorIds.length);
    for (const a of (actors ?? []) as any[]) {
      actorById.set(a.id, {
        id: a.id,
        username: a.username ?? null,
        display_name: a.display_name ?? null,
        avatar_url: a.avatar_url ?? null,
      });
    }
  }

  // RC-P19: the builds are named alongside the legacy targets, in one request.
  const [targetMap, buildById, stepByRef, mutedBuilds] = await Promise.all([
    resolveNotificationTargets(rows),
    resolveNotificationBuilds(rows),
    resolveNotificationSteps(rows),
    getMutedBuilds(userId, [...new Set(rows.map(buildIdOf).filter((id): id is string => id !== null))]),
  ]);

  const threadOf = await resolveNotificationThreads(rows, buildById, targetMap);

  const notifications: Notification[] = rows.map((r) => {
    const effectiveType = (r.target_type ??
      (r.content_id ? "blueprint" : null)) as NotificationTargetType;
    const effectiveId = r.target_id ?? r.content_id ?? null;
    const target =
      effectiveType && effectiveId
        ? targetMap.get(`${effectiveType}:${effectiveId}`) ?? null
        : null;

    const buildId = buildIdOf(r);
    const ref = stepRefOf(r);
    return {
      ...r,
      // CN-09 H15: a thread opened on any page is read here too.
      is_read: readInThread(r, threadOf.get(r.id)),
      thread: threadOf.get(r.id),
      kind: r.notification_type,
      actor: r.actor_id ? actorById.get(r.actor_id) ?? null : null,
      target,
      build: buildId ? buildById.get(buildId) ?? null : null,
      step: ref ? stepByRef.get(`${ref.buildId}:${ref.nodeId}`) ?? null : null,
      muted: buildId ? mutedBuilds.has(buildId) : false,
    };
  });

  return { notifications, total: count ?? notifications.length };
}
