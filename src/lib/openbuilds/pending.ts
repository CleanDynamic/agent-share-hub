// CM-02: a post or reply the author has sent and no one else can see yet. It exists only in the author's own lists until the check
// has passed and the database has written it, and its id is one the database never gives. No imports: a card can read it.

export const PENDING_ID_PREFIX = "pending-";

export const isChecking = (post: { id: string }): boolean => post.id.startsWith(PENDING_ID_PREFIX);

/** Only the ids the database has written: a pending id is not a uuid, so a read that names one fails (22P02). */
export const savedIds = (ids: readonly string[]): string[] => ids.filter((id) => !id.startsWith(PENDING_ID_PREFIX));
