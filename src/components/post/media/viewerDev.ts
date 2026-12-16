// viewerDev: `?viewer=phone|desktop&at=<index>` on the build page, development builds only (PV-00 Part 3).
//
// Opens the picture viewer on item `at` (from 0) as the page loads, in the layout named, so a prompt can draw any item
// without walking to it: `/b2/iht-desk-calculator?viewer=phone&at=2` (the BP fixture's walks) or
// `/dev/kit/pages/connected?shot=page&build=iht&viewer=phone&at=2` (its dev kit entry) opens on the third picture on a phone.
// Pure: it reads the query string it is given. `PostGroup` asks for it in development builds only.

export type ViewerLayout = "phone" | "desktop";

export interface ViewerDevRequest {
  layout: ViewerLayout;
  /** The item to open on, from 0. */
  at: number;
}

/** What the query string asks for, or null when it names no viewer or a layout that is not one. */
export function viewerDevOf(search: string): ViewerDevRequest | null {
  const params = new URLSearchParams(search);
  const layout = params.get("viewer");
  if (layout !== "phone" && layout !== "desktop") return null;
  const at = Number.parseInt(params.get("at") ?? "0", 10);
  return { layout, at: Number.isFinite(at) && at > 0 ? at : 0 };
}
