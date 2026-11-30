/* MS-14 — the map file in the editor (`12-map-from-a-chat.png`).

   COPY FOR CHAT. A toolbar menu: Copy to clipboard, or Download .md as `<slug>.for-chat.md`. The file is `forChat`: the
   build's titles, kinds, numbers and links, the rules for a map file, and the current map when one is stored. Copying says
   so through `announce` and the composer's short toast (`notify`), as its other copy actions do.

   OPEN FILE, DROP, PASTE. `useMapFileDrop` takes a file dropped anywhere while the Map view is open (the canvas shows a
   dashed `t.evidence` rectangle while one is dragged over), opened from the toolbar's Open file, or map file text pasted
   with the canvas focused. Each is parsed by `parseMapFile`, with the canvas's own measure.

   THE CHECK. A small window: the file's name, the result drawn small and read only, ticks for what is fine, then every change
   grouped as Fixed, Left out, Repaired and Ignored. Replace map applies the layout through the editor's `apply`, as one undo
   step, and saves; Cancel leaves the map alone. A refused file shows its reason, with only Close. */

import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check } from "lucide-react";
import { useCallback, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode, type Ref } from "react";

import { Button } from "@/components/brand/Button";
import type { SessionGroup, Step } from "@/lib/build/graph";
import { forChat, forChatFileName, mapFileCheck, parseMapFile, type MapFileBuild, type MapFileChange } from "@/lib/build/mapFile";
import type { MapLayout } from "@/lib/build/mapLayout";
import type { MapPieceLike } from "@/lib/build/sessionMap";
import { copyToClipboard } from "@/lib/deepLink";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import type { ListResult } from "./buildListModel";
import { MenuContent } from "./ComposeMenu";
import { MapCanvas } from "./MapCanvas";
import { RecipeButton } from "./modalRecipes";
import { menuItem, menuSurface, text } from "./refinedStyles";
import { SmallWindow } from "./removePieces";
import { MAP_FILE_EXTENSIONS, useMapFileDrop } from "./useMapFileDrop";
import type { MapEditor } from "./useMapEditor";

/** Every string the map file's controls say. */
export const MAP_FILE_UI_COPY = {
  copyForChat: "Copy for chat",
  copyToClipboard: "Copy to clipboard",
  download: "Download .md",
  openFile: "Open file",
  openFileLabel: "Open a map file",
  copied: "Copied. Paste it into any chat and describe the map you want.",
  copyFailed: "Couldn't copy. Try Download .md instead.",
  downloaded: (name: string) => `Downloaded ${name}.`,
  dropOverlay: "Drop a map file",
  replace: "Replace map",
  cancel: "Cancel",
  close: "Close",
  replaced: "Map replaced. Undo brings the old one back.",
  reading: "Reading the file.",
  groups: { fixed: "Fixed", "left-out": "Left out", repaired: "Repaired", ignored: "Ignored" } as Record<MapFileChange["kind"], string>,
  preview: "The map from the file",
};

/** The window is a little wider than a confirmation, so the map drawn small can be read. */
const WINDOW_WIDTH = 480;
/** The window's card padding on each side (`PAD.card`). */
const WINDOW_INSET = 36;
/** The small map's height before it is measured. */
const PREVIEW_HEIGHT = 200;
const GROUP_ORDER: MapFileChange["kind"][] = ["fixed", "left-out", "repaired", "ignored"];

export interface MapFileInput {
  editor: MapEditor;
  steps: Step[];
  groups: SessionGroup[];
  files: MapPieceLike[];
  making: unknown;
  results: ListResult[];
  /** The build's title, slug, id and the maker's handle: what the file names. */
  identity: Pick<MapFileBuild, "title" | "slug" | "id" | "maker">;
  announce: (message: string) => void;
  /** The composer's short toast. */
  notify?: (sentence: string) => void;
  /** On only while the Map view is open and can be edited. */
  enabled: boolean;
}

export interface MapFileTools {
  /** Copy for chat and Open file, for the toolbar. */
  toolbar: ReactNode;
  /** The drop overlay over the canvas while a file is dragged, else null. */
  overlay: ReactNode;
  /** The check window. */
  window: ReactNode;
  /** The canvas column's paste. */
  onPaste: ReturnType<typeof useMapFileDrop>["onPaste"];
}

export function useMapFile({ editor, steps, groups, files, making, results, identity, announce, notify, enabled }: MapFileInput): MapFileTools {
  const build = useMemo<MapFileBuild>(
    () => ({ ...identity, steps, groups, files, making, results, measure: editor.measure }),
    [identity, steps, groups, files, making, results, editor.measure],
  );
  const parse = useCallback((text: string) => parseMapFile(text, build), [build]);
  const drop = useMapFileDrop({ enabled, parse });
  const input = useRef<HTMLInputElement | null>(null);

  const copy = () => {
    void copyToClipboard(forChat(build)).then((done) => {
      const sentence = done ? MAP_FILE_UI_COPY.copied : MAP_FILE_UI_COPY.copyFailed;
      announce(sentence);
      notify?.(sentence);
    });
  };
  const download = () => {
    const name = forChatFileName(build);
    const url = URL.createObjectURL(new Blob([forChat(build)], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    announce(MAP_FILE_UI_COPY.downloaded(name));
  };

  const toolbar = (
    <>
      <Menu.Root modal={false}>
        <Menu.Trigger asChild>
          <ToolButton testId="map-copy-for-chat">{MAP_FILE_UI_COPY.copyForChat}</ToolButton>
        </Menu.Trigger>
        <Menu.Portal>
          <MenuContent align="start" sideOffset={4} style={menuSurface(200)} data-testid="map-copy-menu">
            <Menu.Item data-testid="map-copy-clipboard" onSelect={copy} style={menuItem(true, false)}>
              {MAP_FILE_UI_COPY.copyToClipboard}
            </Menu.Item>
            <Menu.Item data-testid="map-copy-download" onSelect={download} style={menuItem(true, false)}>
              {MAP_FILE_UI_COPY.download}
            </Menu.Item>
          </MenuContent>
        </Menu.Portal>
      </Menu.Root>
      <ToolButton testId="map-open-file" onClick={() => input.current?.click()}>
        {MAP_FILE_UI_COPY.openFile}
      </ToolButton>
      <input
        ref={input}
        type="file"
        accept={MAP_FILE_EXTENSIONS.join(",")}
        aria-label={MAP_FILE_UI_COPY.openFileLabel}
        data-testid="map-open-file-input"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void drop.acceptFile(file);
        }}
      />
    </>
  );

  const overlay = drop.isDragging ? (
    <div
      data-testid="map-drop-overlay"
      aria-hidden="true"
      style={{ position: "absolute", inset: 12, zIndex: 3, display: "flex", alignItems: "center", justifyContent: "center", border: `2px dashed ${t.evidence}`, borderRadius: r.panel, pointerEvents: "none" }}
    >
      <span style={{ ...text(textStep.body, 500, t.text), background: t.window, padding: "4px 10px", borderRadius: r.control }}>{MAP_FILE_UI_COPY.dropOverlay}</span>
    </div>
  ) : null;

  const state = drop.state;
  const checked = state.name === "checked" ? state : null;
  const replace = (layout: MapLayout) => {
    drop.reset();
    editor.apply({ ok: true, layout, changed: [] }, MAP_FILE_UI_COPY.replaced);
  };
  const window_ = (
    <SmallWindow
      open={state.name !== "idle"}
      onClose={drop.reset}
      title={state.name === "idle" ? "" : state.fileName}
      testId="map-file-check"
      width={WINDOW_WIDTH}
      buttons={
        checked?.parse.ok ? (
          <>
            <RecipeButton small data-testid="map-file-cancel" onClick={drop.reset}>
              {MAP_FILE_UI_COPY.cancel}
            </RecipeButton>
            <RecipeButton small variant="primary" data-testid="map-file-replace" onClick={() => checked.parse.ok && replace(checked.parse.layout)}>
              {MAP_FILE_UI_COPY.replace}
            </RecipeButton>
          </>
        ) : (
          <RecipeButton small data-testid="map-file-close" onClick={drop.reset}>
            {MAP_FILE_UI_COPY.close}
          </RecipeButton>
        )
      }
    >
      {state.name === "reading" ? <p style={{ ...text(textStep.meta, 400, t.text2), margin: 0 }}>{MAP_FILE_UI_COPY.reading}</p> : null}
      {checked && !checked.parse.ok ? (
        <p role="alert" data-testid="map-file-refused" style={{ ...text(textStep.body, 400, t.text), margin: 0 }}>
          {"reason" in checked.parse ? checked.parse.reason : ""}
        </p>
      ) : null}
      {checked?.parse.ok ? <CheckBody layout={checked.parse.layout} changes={checked.parse.changes} build={build} /> : null}
    </SmallWindow>
  );

  return { toolbar, overlay, window: window_, onPaste: drop.onPaste };
}

/** The small map, the ticks, and the changes in their groups. */
function CheckBody({ layout, changes, build }: { layout: MapLayout; changes: MapFileChange[]; build: MapFileBuild }) {
  const ticks = useMemo(() => mapFileCheck(layout, build), [layout, build]);
  const [height, setHeight] = useState<number | null>(null);
  const scale = (WINDOW_WIDTH - WINDOW_INSET) / layout.width;
  return (
    <>
      <div
        data-testid="map-file-preview"
        role="img"
        aria-label={MAP_FILE_UI_COPY.preview}
        style={{ width: WINDOW_WIDTH - WINDOW_INSET, height: (height ?? PREVIEW_HEIGHT / scale) * scale, overflow: "hidden", borderRadius: r.control, background: t.well, pointerEvents: "none" }}
      >
        <div aria-hidden="true" style={{ width: layout.width, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
          <MapCanvas
            layout={layout}
            steps={build.steps as Step[]}
            groups={build.groups as SessionGroup[]}
            files={(build.files ?? []) as MapPieceLike[]}
            making={build.making}
            results={(build.results ?? []) as ListResult[]}
            mode="reader"
            cull={false}
            onGeometry={(_layout, geometry) => setHeight(geometry.height)}
          />
        </div>
      </div>
      <ul data-testid="map-file-ticks" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
        {ticks.map((tick) => (
          <li key={tick} style={{ display: "flex", alignItems: "center", gap: 8, ...text(textStep.body, 400, t.text) }}>
            <Check aria-hidden="true" size={14} strokeWidth={2} color={t.evidence} style={{ flexShrink: 0 }} />
            {tick}
          </li>
        ))}
      </ul>
      {GROUP_ORDER.map((kind) => {
        const listed = changes.filter((change) => change.kind === kind);
        if (!listed.length) return null;
        return (
          <section key={kind} data-testid={`map-file-${kind}`} aria-labelledby={`map-file-${kind}-heading`} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <h3 id={`map-file-${kind}-heading`} style={{ ...text(textStep.meta, 500, t.text2), margin: 0 }}>
              {MAP_FILE_UI_COPY.groups[kind]}
            </h3>
            <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 2 }}>
              {listed.map((change, at) => (
                <li key={at} style={text(textStep.meta, 400, t.text)}>
                  {change.text}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

/** A toolbar button, as the editor's own. Any other prop (a trigger's ref and handlers) reaches the button. */
function ToolButton({ children, testId, ...rest }: { children: ReactNode; testId: string; ref?: Ref<HTMLButtonElement> } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
  return (
    <Button variant="ghost" size={28} fontSize={textStep.meta as 12 | 13} data-testid={testId} {...rest} style={{ padding: "0 10px" }}>
      {children}
    </Button>
  );
}
