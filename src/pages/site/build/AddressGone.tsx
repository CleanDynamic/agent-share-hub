/* CS-06: a link named a piece that is no longer in the build. One line at the top of the page, and the page is where it always is. */

import type { AddressKind } from "@/lib/build/addresses";
import { FIGTREE } from "@/lib/theme/type";
import { t } from "@/lib/theme/tokens";

export const ADDRESS_COPY = {
  gone: (kind: AddressKind) => `That ${kind === "node" ? "step" : kind} is no longer in this build`,
} as const;

export function AddressGone({ kind }: { kind: AddressKind }) {
  return (
    <p role="status" data-testid="address-gone" style={{ margin: "0 0 9px", fontFamily: FIGTREE, fontSize: 15, fontWeight: 500, lineHeight: 1.4, color: t.text }}>
      {ADDRESS_COPY.gone(kind)}
    </p>
  );
}
