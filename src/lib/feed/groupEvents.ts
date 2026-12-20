/* CN-00 Part 3 (H3): acts written together are one card or one row.

   A build posted and the reply that shares it (Post and reply) are two rows today: a `published` notification and a `post_reply`, a
   build card and a post card. The migration (20270102120000_cn00_relations_reads_watches.sql) gives such rows one `group_id`, on
   builds, openbuild_posts and notifications. `groupEvents` is what Home and Activity will draw from: one group per id, and one per row
   that has none.

   Feeds stay in time order (Decision 8): a group stands where its first row stands in the list it was given, so a later row of the
   group never moves it up. Pure: no reads. Nothing on screen uses it yet (CN-05 and CN-09 do). */

export interface GroupableEvent {
  id: string;
  /** Null or absent: the row stands alone (and does, until the migration is applied). */
  groupId?: string | null;
}

export interface EventGroup<T extends GroupableEvent> {
  /** The group id, or the lone row's own id. */
  key: string;
  /** The row the card or row is drawn from. */
  lead: T;
  /** Every row of the group, in the order given. */
  events: T[];
}

export interface GroupOptions<T> {
  /** Which row leads: the one that sorts first (a build before the reply that shares it). Default: the first given. */
  leadOrder?: (a: T, b: T) => number;
}

export function groupEvents<T extends GroupableEvent>(events: readonly T[], options: GroupOptions<T> = {}): EventGroup<T>[] {
  const groups: EventGroup<T>[] = [];
  const byKey = new Map<string, EventGroup<T>>();
  for (const event of events) {
    const key = event.groupId ? `group:${event.groupId}` : `event:${event.id}`;
    const held = byKey.get(key);
    if (held) {
      held.events.push(event);
      continue;
    }
    const group: EventGroup<T> = { key: event.groupId ?? event.id, lead: event, events: [event] };
    byKey.set(key, group);
    groups.push(group);
  }
  if (options.leadOrder) for (const group of groups) group.lead = [...group.events].sort(options.leadOrder)[0];
  return groups;
}
