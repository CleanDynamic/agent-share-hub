// CM-09 Part 4: replies that arrive while a post is open are counted, never drawn under the reader.

import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

type Listener = (payload: { new: Record<string, unknown> }) => void;
const listeners: Listener[] = [];
const removed: unknown[] = [];
vi.mock("@/integrations/supabase/client", () => {
  const channel = { on: (_kind: string, _filter: unknown, fn: Listener) => (listeners.push(fn), channel), subscribe: () => channel };
  return { supabase: { channel: () => channel, removeChannel: async (c: unknown) => removed.push(c) } };
});

import { useNewReplies } from "./liveReplies";

describe("new replies", () => {
  it("counts other people's replies once, not the reader's, not the post itself, and clears when seen", () => {
    const { result, unmount } = renderHook(() => useNewReplies("p1", "me"));
    const send = (row: Record<string, unknown>) => act(() => listeners.forEach((fn) => fn({ new: row })));
    send({ id: "a", parent_id: "p1", author_id: "sam" });
    send({ id: "a", parent_id: "p1", author_id: "sam" });
    send({ id: "b", parent_id: "p1", author_id: "me" });
    send({ id: "p1", parent_id: null, author_id: "sam" });
    send({ id: "c", parent_id: "a", author_id: "ana", hidden_by: "mod" });
    expect(result.current.count).toBe(1);
    act(() => result.current.seen());
    expect(result.current.count).toBe(0);
    unmount();
    expect(removed).toHaveLength(1);
  });
});
