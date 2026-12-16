// CM-02: a post or reply the author has sent and no one else can see yet. It exists only in the author's own lists until the check
// has passed and the database has written it, and its id is one the database never gives. No imports: a card can read it.

export const PENDING_ID_PREFIX = "pending-";

export const isChecking = (post: { id: string }): boolean => post.id.startsWith(PENDING_ID_PREFIX);
