/* CA-17 P4 — the map's column: its head ("9 sessions in 2 parts", the stages and where it shows, Fit to screen and Map
   options) over the map. MS-05, MS-06: the map under the head is the map editor in the composer and the canvas, read-only,
   on the build page. MS-15: the old drawing of sessions (one box per session, the stage strip and the legend) and its
   direction switch are gone; the Builds page's Maps draw their own (`BuildsMapsView`). The panel beside the Architecture
   view is `SessionMapPanel`.

   The head's Map options are the maker's; a reader's head has Fit to screen only, when the canvas is wider than the column. */

import { NO_HARNESS } from "@/lib/build/harnessWords";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Maximize2, MoreHorizontal } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { IconButton } from "@/components/brand/IconButton";
import { Glyph } from "@/components/brand/Glyph";
import { MAP_WIDTH } from "@/lib/build/mapGeometry";
import { mapSummary, type SessionMapModel } from "@/lib/build/sessionMap";
import { t } from "@/lib/theme/tokens";

import { MenuContent } from "./ComposeMenu";
import { MAP_COLUMN, MAP_HEAD, MAP_HEAD_CONTROLS, MAP_HEAD_TEXT, MAP_NONE, MAP_NONE_BODY, MAP_NONE_TITLE, MAP_SCROLL, MAP_SUB, MAP_TITLE } from "./mapRecipes";
import { RecipeButton, iconButtonSide } from "./modalRecipes";
import { menuItem, menuSurface } from "./refinedStyles";
import { size } from "@/lib/theme/space";

export const MAP_COPY = {
  fit: "Fit to screen",
  options: "Map options",
  showOnBuildPage: "Show on build page",
  remove: "Remove map",
  /** MS-12: the plain arrangement again, keeping what the maker wrote. */
  startFromBuild: "Start from the build",
  shown: "Shown on build page",
  notShown: "Not on build page",
  noMap: "No map for this build.",
  noMapBody: "A map shows how the sessions connect across parts and stages. It is built from the sessions you already have.",
  create: "Create a map",
  untitled: "untitled",
  noApp: NO_HARNESS,
} as const;

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** "6 sessions in 2 parts", or "6 sessions" with one part. */
export function mapTitle(model: Pick<SessionMapModel, "sessions" | "parts" | "hasParts">): string {
  const sessions = plural(model.sessions.length, "session");
  return model.hasParts ? `${sessions} in ${plural(model.parts.length, "part")}` : sessions;
}

/** A session's name in the panel: its title, else its app's, else "untitled". */
export const sessionTitle = (session: { title?: string; app: string | null }): string => session.title ?? session.app ?? MAP_COPY.untitled;

/** What the maker can do to the map from its head. Absent: a reader's head. */
export interface MapControls {
  /** Whether readers see the map. */
  onBuildPage: boolean;
  onToggleBuildPage: (next: boolean) => void;
  onRemove: () => void;
  /** MS-12: Start from the build, which asks first. Absent: not offered (the old sessions drawing). */
  onStartFromBuild?: () => void;
}

export interface SessionMapColumnProps {
  model: SessionMapModel;
  controls?: MapControls;
  /** The head's second line ends with this ("Shown on build page"). Absent for a reader. */
  shownLine?: string;
  /**
   * MS-05: the map canvas, read-only, drawn under the head at `width`. Fit to screen scales it to the column, and is offered
   * only when the canvas is wider than the column (MS-13).
   */
  canvas?: { width: number; node: ReactNode };
  /**
   * MS-06: the map editor, drawn under the head. It has its own toolbar (zoom and Fit among it), so the head keeps only the
   * shown line and Map options.
   */
  editor?: ReactNode;
}

function MapOptionsMenu({ controls }: { controls: MapControls }) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild>
        <IconButton style={iconButtonSide()} icon={MoreHorizontal} glyph="more" label={MAP_COPY.options} size={26} />
      </Menu.Trigger>
      <Menu.Portal>
        <MenuContent align="end" sideOffset={4} style={menuSurface(220)}>
          <Menu.CheckboxItem
            checked={controls.onBuildPage}
            onCheckedChange={(next) => controls.onToggleBuildPage(next)}
            onSelect={(event) => event.preventDefault()}
            style={{ ...menuItem(true, false), gap: 8 }}
          >
            <span style={{ width: 16, display: "inline-flex" }}>
              <Menu.ItemIndicator>
                <Glyph name="check" size={size.icon} />
              </Menu.ItemIndicator>
            </span>
            {MAP_COPY.showOnBuildPage}
          </Menu.CheckboxItem>
          {controls.onStartFromBuild ? (
            <Menu.Item onSelect={controls.onStartFromBuild} data-testid="map-start-from-build" style={menuItem(true, false)}>
              {MAP_COPY.startFromBuild}
            </Menu.Item>
          ) : null}
          <Menu.Separator style={{ height: 1, margin: "4px 0", background: t.hairline }} />
          <Menu.Item onSelect={controls.onRemove} data-tone="danger" style={{ ...menuItem(true, false), color: t.breakage }}>
            {MAP_COPY.remove}
          </Menu.Item>
        </MenuContent>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** The map column: the head over the editor or the canvas. */
export function SessionMapColumn({ model, controls, shownLine, canvas, editor }: SessionMapColumnProps) {
  const [fit, setFit] = useState(false);
  const scroller = useRef<HTMLDivElement | null>(null);
  const [room, setRoom] = useState(0);

  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const read = () => setRoom(box.clientWidth);
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  // MS-13: a reader's canvas is drawn at the column's width, never above the maker's and never under the minimum.
  const drawnWidth = canvas ? Math.max(MAP_WIDTH.min, Math.min(canvas.width, room > 0 ? room : canvas.width)) : 0;
  const wider = room > 0 && drawnWidth > room;
  const scale = fit && wider ? room / drawnWidth : 1;

  const summary = [model.stages.stages.length > 0 ? mapSummary(model) : "", shownLine].filter(Boolean).join(" · ");

  return (
    <div data-testid="session-map" style={MAP_COLUMN}>
      <div data-testid="map-head" style={MAP_HEAD}>
        <div style={MAP_HEAD_TEXT}>
          <h2 data-testid="map-title" style={MAP_TITLE}>
            {mapTitle(model)}
          </h2>
          <p data-testid="map-sub" style={MAP_SUB}>
            {summary}
          </p>
        </div>
        <div style={MAP_HEAD_CONTROLS}>
          {canvas && wider && !editor ? <IconButton style={iconButtonSide()} icon={Maximize2} glyph="fit" label={MAP_COPY.fit} size={26} aria-pressed={fit} onClick={() => setFit((on) => !on)} /> : null}
          {controls ? <MapOptionsMenu controls={controls} /> : null}
        </div>
      </div>
      {editor ??
        (canvas ? (
          <div ref={scroller} data-testid="map-scroll" style={MAP_SCROLL}>
            <div data-testid="map-canvas-fit" style={{ transform: scale === 1 ? undefined : `scale(${scale})`, transformOrigin: "0 0", width: scale === 1 ? undefined : drawnWidth }}>
              {canvas.node}
            </div>
          </div>
        ) : null)}
    </div>
  );
}

/** "No map for this build." and the way to make one. */
export function NoMap({ onCreate }: { onCreate: () => void }) {
  return (
    <div data-testid="no-map" style={MAP_NONE}>
      <p style={MAP_NONE_TITLE}>{MAP_COPY.noMap}</p>
      <p style={MAP_NONE_BODY}>{MAP_COPY.noMapBody}</p>
      <RecipeButton variant="primary" small onClick={onCreate}>
        {MAP_COPY.create}
      </RecipeButton>
    </div>
  );
}
