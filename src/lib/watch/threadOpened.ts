/* CN-09 H15: a thread was opened, wherever that was. Its read point moves once, and everything that says "new" about it is read
   again: Home's and OpenBuilds' Your threads, a step's count row, Activity's rows and the bell. A build's threads keep their point in
   `thread_reads`, a post's in `post_follows` (CM-09); the reads that follow are the same for both. */

import type { QueryClient } from "@tanstack/react-query";

import { refreshUnreadNotifications } from "@/hooks/useUnreadNotifications";
import { yourThreadsKeyRoot } from "@/lib/openbuilds/types";

import { markThreadRead } from "./threadReads";

/** Every read that says how much of a thread is new. */
const UNSEEN_KEYS: readonly (readonly string[])[] = [
  ["build", "readStepUnseen"],
  ["watch", "listStepThreads"],
  yourThreadsKeyRoot,
  ["notifications", "getNotifications"],
  ["notifications", "getUnreadCount"],
];

/** Read them again, after a read point moved. */
export function refreshUnseen(queryClient: QueryClient): void {
  for (const queryKey of UNSEEN_KEYS) void queryClient.invalidateQueries({ queryKey });
  refreshUnreadNotifications();
}

/** The reader opened a build's thread: a step's, a session's, a part's, or the build's comments. */
export async function openedThread(queryClient: QueryClient, address: string): Promise<void> {
  await markThreadRead(address);
  refreshUnseen(queryClient);
}
