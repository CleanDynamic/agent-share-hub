/* RE-13: Make this with my AI (`design/reference/your-ai/pictures/06-make-this-with-my-ai.jpg`): the button over What you need, and in
   its place, for someone part way through, the step they are on and Carry on. */
import { Button } from "@/components/brand/Button";
import type { MakeOnPage } from "@/pages/site/build/buildModel";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { MakeMenu } from "./MakeMenu";
import { MAKE_COPY } from "./makeModel";

export function MakeThis({ make, phone }: { make: MakeOnPage; phone: boolean }) {
  const small = { margin: 0, fontFamily: FIGTREE, fontSize: 13, lineHeight: "20px", color: t.label } as const;
  return (
    <div data-testid="make-this" style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      {make.now ? <p data-testid="make-now" style={{ margin: 0, fontFamily: FIGTREE, fontSize: 15, fontWeight: 600, lineHeight: "20px", color: t.text, overflowWrap: "anywhere" }}>{make.now}</p> : null}
      <MakeMenu source={make.source} phone={phone} wide trigger={<Button size={44} fullWidth>{make.now ? MAKE_COPY.carryOn : MAKE_COPY.button}</Button>} />
      {phone && make.line && !make.now ? <p style={small}>{make.line}</p> : null}
    </div>
  );
}
