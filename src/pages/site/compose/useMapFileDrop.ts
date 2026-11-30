/* MS-14 — a map file dropped on the Map view, opened from the toolbar, or pasted: read it, check it, and stop there.

   Written the way `useBuildFileDrop` is, and for the same reasons:

   WINDOW-LEVEL, VIEW-SCOPED. The listeners go on `window`, because a maker dragging a file at the Map tab aims at the tab,
   not at one box. The scoping is `enabled`: the map editor turns it on only while the Map view is open, so nothing survives
   leaving it and the List never inherits a drop it didn't ask for.

   A NEARER HANDLER WINS. React's listeners sit below `window`, so a nearer drop zone (an attachment field, the composer's own
   transcript drop) has already called preventDefault when it claimed the file. `defaultPrevented` is the check that keeps
   one file from being taken twice.

   SIZE IS CHECKED BEFORE THE READ. `file.size` is the only measure there is before the bytes are in memory, and refusing a
   40 MB file after loading it isn't refusing it. The cap is the parser's own, `MAP_FILE_MAX_BYTES`.

   STOPS AT A PROPOSAL. The hook ends holding the parse: a layout with its changes, or a refusal. It never applies anything;
   the check window does that, on Replace map, through the editor's `apply`. */

import { useCallback, useEffect, useRef, useState, type ClipboardEvent } from "react";

import { looksLikeMapFile, MAP_FILE_COPY, MAP_FILE_MAX_BYTES, type MapFileParse } from "@/lib/build/mapFile";

import { takesKeys } from "./useBuildSelection";

/** What the maker can drop or open: the extensions a chat's file comes as. */
export const MAP_FILE_EXTENSIONS = [".md", ".txt"] as const;

export const MAP_FILE_DROP_COPY = {
  wrongKind: "Drop one .md or .txt map file.",
  unreadable: "Couldn't read that file. Try again.",
  /** The heading for text pasted onto the canvas, which has no file name. */
  pasted: "Pasted map file",
};

export type MapFileDropState =
  | { name: "idle" }
  | { name: "reading"; fileName: string }
  | { name: "checked"; fileName: string; parse: MapFileParse };

export interface MapFileDrop {
  state: MapFileDropState;
  /** A file is being dragged over the window: the canvas shows the drop overlay. */
  isDragging: boolean;
  /** The path a drop takes, for the toolbar's Open file. */
  acceptFile: (file: File) => Promise<void>;
  /** Pasted text, already known to be a map file. */
  acceptText: (text: string, fileName?: string) => void;
  /** The canvas's paste: map file text is checked; anything else is left alone, without a word. */
  onPaste: (event: ClipboardEvent<HTMLElement>) => void;
  /** Back to idle, forgetting what was read. */
  reset: () => void;
}

const extensionOf = (name: string): string => {
  const cut = name.lastIndexOf(".");
  return cut === -1 ? "" : name.slice(cut).toLowerCase();
};

/** Whether what is dragged is a file at all, rather than selected text or a box. */
function draggingFiles(transfer: DataTransfer | null): boolean {
  const types = transfer?.types;
  return Boolean(types) && Array.from(types as ArrayLike<string>).includes("Files");
}

export function useMapFileDrop({ enabled, parse }: { enabled: boolean; parse: (text: string) => MapFileParse }): MapFileDrop {
  const [state, setState] = useState<MapFileDropState>({ name: "idle" });
  const [isDragging, setDragging] = useState(false);
  /** dragenter and dragleave fire per element crossed; counting them keeps the overlay from flickering. */
  const depth = useRef(0);
  /** One file at a time, whatever lands while a read is in flight. */
  const busy = useRef(false);
  const latest = useRef(parse);
  latest.current = parse;

  const reset = useCallback(() => {
    depth.current = 0;
    setDragging(false);
    setState({ name: "idle" });
  }, []);

  const refuse = useCallback((fileName: string, reason: string) => setState({ name: "checked", fileName, parse: { ok: false, reason } }), []);

  const acceptText = useCallback((text: string, fileName: string = MAP_FILE_DROP_COPY.pasted) => {
    setState({ name: "checked", fileName, parse: latest.current(text) });
  }, []);

  const acceptFile = useCallback(
    async (file: File) => {
      if (busy.current) return;
      if (!(MAP_FILE_EXTENSIONS as readonly string[]).includes(extensionOf(file.name))) return refuse(file.name, MAP_FILE_DROP_COPY.wrongKind);
      // Before the read, deliberately. See the header.
      if (file.size > MAP_FILE_MAX_BYTES) return refuse(file.name, MAP_FILE_COPY.tooLarge);
      busy.current = true;
      setState({ name: "reading", fileName: file.name });
      let text: string;
      try {
        text = await file.text();
      } catch {
        busy.current = false;
        return refuse(file.name, MAP_FILE_DROP_COPY.unreadable);
      }
      busy.current = false;
      acceptText(text, file.name);
    },
    [refuse, acceptText],
  );

  const onPaste = useCallback(
    (event: ClipboardEvent<HTMLElement>) => {
      if (!enabled || event.defaultPrevented || takesKeys(event.target)) return;
      const text = event.clipboardData?.getData("text/plain") ?? "";
      if (!looksLikeMapFile(text)) return;
      event.preventDefault();
      acceptText(text);
    },
    [enabled, acceptText],
  );

  useEffect(() => {
    if (!enabled) {
      depth.current = 0;
      setDragging(false);
      return;
    }
    const onDragEnter = (event: DragEvent) => {
      if (!draggingFiles(event.dataTransfer)) return;
      depth.current += 1;
      setDragging(true);
    };
    const onDragOver = (event: DragEvent) => {
      if (!draggingFiles(event.dataTransfer)) return;
      // Without this the drop never fires: the browser opens the file instead.
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    };
    const onDragLeave = (event: DragEvent) => {
      if (!draggingFiles(event.dataTransfer)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    };
    const onDrop = (event: DragEvent) => {
      depth.current = 0;
      setDragging(false);
      // A nearer handler already claimed this file. See the header.
      if (event.defaultPrevented || !draggingFiles(event.dataTransfer)) return;
      event.preventDefault();
      const files = event.dataTransfer?.files;
      if (!files || files.length === 0) return;
      if (files.length > 1) return refuse(files[0].name, MAP_FILE_DROP_COPY.wrongKind);
      void acceptFile(files[0]);
    };
    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [enabled, acceptFile, refuse]);

  return { state, isDragging, acceptFile, acceptText, onPaste, reset };
}
