// RP-05: a piece chosen in a box, read once. Apart from its shape (ownWork.ts), so a page that only shows work never downloads this.

import { attachedWork } from "@/lib/openbuilds/attach";

import { dayOf, refOf, type OwnWork, type WorkInput } from "./ownWork";

const record = (value: unknown): Record<string, unknown> | null => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);

/** A piece in the box, made the way it will be when it is posted. Null when it isn't there any more. A piece that can't be copied is refused in words. */
export async function readOwnWork(input: WorkInput, now: number = Date.now()): Promise<OwnWork | null> {
  const { payload, build } = await attachedWork(input);
  if (!build) return null;
  const copy = record(payload.snapshot);
  const ref = refOf(input);
  return { key: `${input.kind}:${build.id}:${ref ?? ""}`, of: input.kind, ref, buildId: build.id, slug: copy ? null : (build.slug ?? null), title: build.title?.trim() || null, copy, day: copy ? dayOf(now, now) : null };
}
