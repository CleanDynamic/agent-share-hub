/* CN-03 H16: a harness's or a model's name opens Builds filtered by it. Pure.

   The harness is a tool of the registry (`toolFor`), filtered as Builds' Tool (`galleryHref({ tool })`); the model a named version
   (`normaliseModel`), filtered as Builds' Model (`galleryHref({ model })`). A name the registries do not know has no filter to open,
   so it stays plain words. */

import { galleryHref } from "@/lib/build/galleryParams";
import { normaliseModel } from "@/lib/models/registry";
import { toolFor } from "@/lib/tools/registry";

export const BUILDS_LINK_COPY = {
  /** The hover title: what the link opens (H7). */
  harness: (name: string) => `Builds made with ${name}`,
  model: (name: string) => `Builds that use ${name}`,
} as const;

/** Builds filtered by this harness, or null when it is not one the registry names. */
export function harnessHref(name: string | null | undefined): string | null {
  const tool = toolFor(name);
  return tool ? galleryHref({ tool: tool.id }) : null;
}

/** Builds filtered by this model, or null when it is not a version the registry names. */
export function modelHref(raw: string | null | undefined): string | null {
  const version = normaliseModel(raw);
  return version ? galleryHref({ model: version.id }) : null;
}
