/* CN-04: the bakery build as `getBuildBySlug` reads it, for the dev pages and tests that draw a piece read live (`useBuildReader`):
   an unfolded link, the embed, the steps a reference can name. */

import type { QueryClient } from "@tanstack/react-query";

import type { BuildRecord } from "@/lib/build/types";

import { connectedMaking, connectedTree } from "./connected";

export const BAKERY = { id: "connected-bakery", slug: "bakery-homepage", title: "Bakery homepage" } as const;

export const connectedRecord = (): BuildRecord =>
  ({
    build: { ...BAKERY, creator_id: "maya", status: "published", making: connectedMaking, outcome: "A homepage for a neighbourhood bakery." },
    tree: connectedTree,
    tray: [],
    events: [],
    nodeTypes: [],
    maker: { username: "maya", displayName: "Maya Kent", avatarUrl: null },
  }) as unknown as BuildRecord;

/** Put the bakery where `useBuildReader` looks, so nothing is asked of the server. */
export function seedBakery(client: QueryClient): void {
  client.setQueryData(["build", "getBuildBySlug", BAKERY.slug], connectedRecord());
  client.setQueryData(["build", "getMediaForBuild", BAKERY.id], []);
}
