/* LP-10: Copy, for a group: the files that set it up, what a reader needs, what stays behind, and the text itself before it goes. What each
   says is `groupCopy.ts`'s. One window, opened from the group, from its own window and from a piece it is set up in. */

import * as Dialog from "@radix-ui/react-dialog";
import { useMemo, useRef, useState } from "react";

import { CodeLines } from "@/components/code/CodeLines";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { GROUP_COPY_COPY, groupCopyOf } from "@/lib/build/groupCopy";
import { copyText } from "@/lib/connect/copyText";
import { COPY_TEXT_FAILED, DONE } from "@/lib/copy/copy";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";
import { FactRow, IconSquare, LAYER, MODAL_WIDTH, RecipeButton, scrimAt, stepSheetStyle, TITLE, windowColumn, WindowFooter, WindowHeader, windowPlacement } from "@/pages/site/compose/modalRecipes";
import { text } from "@/pages/site/compose/refinedStyles";

import { useLinksHeld } from "./DefinedLinks";
import { partBody, QUIET, RULED, WindowSection } from "./windowParts";

export const GROUP_COPY_WINDOW_COPY = {
  downloading: "Getting the files…",
  downloaded: "Downloaded.",
  failed: "Couldn't download the files. Try again.",
  missing: (names: string) => `Downloaded without ${names}: it couldn't be fetched.`,
} as const;

const PREVIEW_LINES = 12;

export function GroupCopyWindow({ id, onClose, onCloseAutoFocus }: { id: string; onClose: () => void; onCloseAutoFocus?: (event: Event) => void }) {
  const phone = useIsPhone();
  const { groups, build } = useLinksHeld();
  const group = groups?.byId.get(id);
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const copy = useMemo(() => (group && groups ? groupCopyOf(group, { pieces: groups.pieces, tree: build?.tree, credit: build?.credit }) : null), [group, groups, build?.tree, build?.credit]);
  if (!group || !copy) return null;
  const { files, needs } = copy;
  const download = async () => {
    setBusy(true);
    setSaid(GROUP_COPY_WINDOW_COPY.downloading);
    try {
      const { downloadGroup } = await import("@/lib/build/groupDownload");
      const missing = await downloadGroup(copy);
      setSaid(missing.length > 0 ? GROUP_COPY_WINDOW_COPY.missing(missing.join(", ")) : GROUP_COPY_WINDOW_COPY.downloaded);
    } catch {
      setSaid(GROUP_COPY_WINDOW_COPY.failed);
    }
    setBusy(false);
  };
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay data-motion="scrim" style={scrimAt(LAYER.promptWindow)} />
        <Dialog.Content
          data-testid="group-copy"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            heading.current?.focus();
          }}
          onCloseAutoFocus={onCloseAutoFocus}
          data-motion={phone ? "sheet" : undefined}
          style={phone ? stepSheetStyle(0, LAYER.promptWindow) : windowPlacement(MODAL_WIDTH.standard, LAYER.promptWindow)}
        >
          <div style={windowColumn(phone)}>
            <WindowHeader
              phone={phone}
              eyebrow={GROUP_COPY_COPY.copy}
              title={<Dialog.Title ref={heading} tabIndex={-1} style={{ ...TITLE, outline: "none" }}>{copy.name}</Dialog.Title>}
              place={copy.credit ?? ""}
              placeTestId="group-copy-credit"
              close={<Dialog.Close asChild><IconSquare glyph="x" label="Close" phone={phone} /></Dialog.Close>}
            />
            <div data-testid="group-copy-body" style={partBody(phone)}>
              <WindowSection testId="group-copy-files" title={GROUP_COPY_COPY.get} count={String(files.length)}>
                <dl style={RULED}>
                  {files.map((file, at) => {
                    const cut = file.path.lastIndexOf("/") + 1;
                    return (
                      <FactRow key={file.path} label={file.path.slice(cut)} first={at === 0}>
                        {file.what}
                        {cut > 0 ? <span style={{ ...QUIET, display: "block" }}>{file.path.slice(0, cut)}</span> : null}
                      </FactRow>
                    );
                  })}
                </dl>
                {copy.runnable ? null : <p data-testid="group-copy-readable" style={QUIET}>{GROUP_COPY_COPY.readable}</p>}
              </WindowSection>
              {needs.length > 0 ? (
                <WindowSection testId="group-copy-needs" title={GROUP_COPY_COPY.need} count={String(needs.length)}>
                  <dl style={RULED}>
                    {needs.map((need, at) => <FactRow key={`${need.label}-${need.words}`} label={need.label} first={at === 0}>{need.words}</FactRow>)}
                  </dl>
                </WindowSection>
              ) : null}
              <WindowSection testId="group-copy-left" title={GROUP_COPY_COPY.left}>
                <p style={{ ...text(textStep.body, 400, t.text), lineHeight: "23px", margin: 0 }}>{copy.leftOut}</p>
                {copy.absent.map((line) => <p key={line} style={{ ...text(textStep.body, 400, t.text), lineHeight: "23px", margin: 0, overflowWrap: "anywhere" }}>{line}</p>)}
                <p style={QUIET}>{GROUP_COPY_COPY.own[group.kind]}</p>
              </WindowSection>
              <WindowSection testId="group-copy-preview" title={GROUP_COPY_COPY.preview}>
                <CodeLines text={copy.text} maxLines={PREVIEW_LINES} label={GROUP_COPY_COPY.preview} testId="group-copy-text" />
              </WindowSection>
            </div>
            <WindowFooter phone={phone} statusTestId="group-copy-status" status={said || (copy.credit ? GROUP_COPY_COPY.credit : null)}>
              <RecipeButton phone={phone} data-testid="group-copy-download" disabled={busy} onClick={() => void download()}>{GROUP_COPY_COPY.download(files.length)}</RecipeButton>
              <RecipeButton variant="primary" phone={phone} data-testid="group-copy-clipboard" onClick={() => void copyText(copy.text).then((done) => setSaid(done ? DONE.copied : COPY_TEXT_FAILED))}>{GROUP_COPY_COPY.clipboard}</RecipeButton>
            </WindowFooter>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
