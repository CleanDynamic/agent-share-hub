/* CN-00 Part 5: the links of the connected fixture (the bakery build, `src/dev/fixtures/connected.ts`), as `piece_relations` returns
   them: one row of every kind, with the build's own session, part, step and comment ids. Its source is "Corner café"; Maya's rebuild
   of it took Step b4; two posts discuss and answer it. DEV AND TESTS ONLY. */

import { CONNECTED_A, CONNECTED_COMMENTS, CONNECTED_S } from "@/dev/fixtures/connected";

import type { RelationRow } from "./relations";

export const CONNECTED_SLUG = "crumb-homepage";
export const CONNECTED_BUILD_ID = "c0000000-0000-4000-8000-000000000001";
const SOURCE = { slug: "corner-cafe", id: "c0000000-0000-4000-8000-000000000002" };
const REBUILD = { slug: "crumb-homepage-tailwind-4", id: "c0000000-0000-4000-8000-000000000003" };

const crumb = (hash = "") => `/b2/${CONNECTED_SLUG}${hash}`;
const [k1, k2, k3] = CONNECTED_COMMENTS;

export const CONNECTED_RELATIONS: readonly RelationRow[] = [
  { kind: "rebuilt_from", from_address: crumb(), to_address: `/b2/${SOURCE.slug}`, at: "2026-11-18T09:00:00Z", by: "maya", from_build_id: CONNECTED_BUILD_ID, to_build_id: SOURCE.id },
  { kind: "rebuilt_from", from_address: `/b2/${REBUILD.slug}`, to_address: crumb(), at: "2026-11-25T09:00:00Z", by: "lee", from_build_id: REBUILD.id, to_build_id: CONNECTED_BUILD_ID },
  { kind: "quoted_in", from_address: crumb(`#node-${k1.nodeId}`), to_address: crumb(`#comment-${k2.id}`), at: k2.at, by: k2.handle, from_build_id: CONNECTED_BUILD_ID, to_build_id: CONNECTED_BUILD_ID },
  { kind: "suggested_in", from_address: crumb(`#node-${k3.nodeId}`), to_address: crumb(`#comment-${k3.id}`), at: k3.at, by: k3.handle, from_build_id: CONNECTED_BUILD_ID, to_build_id: CONNECTED_BUILD_ID },
  { kind: "used_in", from_address: crumb(`#comment-${k3.id}`), to_address: crumb(`#node-${k3.nodeId}`), at: "2026-11-23T09:00:00Z", by: "maya", from_build_id: CONNECTED_BUILD_ID, to_build_id: CONNECTED_BUILD_ID },
  { kind: "used_in", from_address: crumb("#node-b4"), to_address: `/b2/${REBUILD.slug}#node-r4`, at: "2026-11-25T09:00:00Z", by: "lee", from_build_id: CONNECTED_BUILD_ID, to_build_id: REBUILD.id },
  { kind: "discussed_in", from_address: crumb(`#session-${CONNECTED_S[3]}`), to_address: "/openbuilds/topics/t1", at: "2026-11-24T09:00:00Z", by: "ana", from_build_id: CONNECTED_BUILD_ID, to_build_id: null },
  { kind: "discussed_in", from_address: crumb(`#part-${CONNECTED_A}`), to_address: "/openbuilds/topics/t1#reply-r2", at: "2026-11-24T10:00:00Z", by: "sam", from_build_id: CONNECTED_BUILD_ID, to_build_id: null },
  { kind: "answers", from_address: crumb(), to_address: "/openbuilds/topics/t3", at: "2026-11-19T09:00:00Z", by: "maya", from_build_id: CONNECTED_BUILD_ID, to_build_id: null },
  { kind: "mentioned_in", from_address: crumb("#node-b6"), to_address: "/openbuilds/topics/t2#reply-r5", at: "2026-11-26T09:00:00Z", by: "sam", from_build_id: CONNECTED_BUILD_ID, to_build_id: null },
];
