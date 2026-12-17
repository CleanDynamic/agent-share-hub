/* WD-13 Part 3: the Code a manual step holds, written by hand: one row per code tile as its tab, "Attach code" on the head, Remove on
   each row. A manual step holds code and nothing else (`nestRefusal`), so this is the only thing a builder can attach to it here. */

import { useState } from "react";

import { CODE_INSIDE_COPY as COPY } from "@/lib/build/codeInside";

import { CodeRow } from "./CodeInsideDialog";
import type { DetailsHandlers, ManualView } from "./DetailsPanel";
import { Block, BlockHead, TextLink } from "./modalRecipes";

export const MANUAL_CODE_COPY = { head: "Code", byHand: "written by hand", kind: "Code" } as const;

export function ManualCodeBlock({ view, phone, handlers }: { view: ManualView; phone: boolean; handlers: Pick<DetailsHandlers, "onRemoveInside" | "onAttachCode"> }) {
  const [rows, setRows] = useState(view.code ?? []);
  if (rows.length === 0 && !handlers.onAttachCode) return null;
  return (
    <Block label={MANUAL_CODE_COPY.head} testId="edit-manual-code">
      <BlockHead label={MANUAL_CODE_COPY.head} heading count={`\u00b7 ${rows.length}`}>
        {handlers.onAttachCode ? <TextLink phone={phone} onClick={() => handlers.onAttachCode?.(view.id)}>{COPY.attachCode}</TextLink> : null}
      </BlockHead>
      {rows.map((row, at) => (
        <CodeRow
          key={row.id}
          testId="manual-code-row"
          name={row.name}
          order={at}
          line={[row.number, MANUAL_CODE_COPY.kind, MANUAL_CODE_COPY.byHand, ].filter(Boolean).join(" \u00b7 ")}
          action={
            <TextLink
              phone={phone}
              aria-label={`${COPY.remove} ${row.name}`}
              onClick={() => {
                setRows((now) => now.filter((entry) => entry.id !== row.id));
                handlers.onRemoveInside(row.id);
              }}
            >
              {COPY.remove}
            </TextLink>
          }
        />
      ))}
    </Block>
  );
}
