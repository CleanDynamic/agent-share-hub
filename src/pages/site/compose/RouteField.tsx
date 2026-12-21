/* RT-05 Part 3: a step's route, in its edit window, under the model.

   The links in order, outermost first: each its mark, its name, how it was connected and what it is there (harness, tool or
   host), then a menu, Move up, Move down, Remove. "Add a link" asks what the link is, then opens the tool picker for that job. A
   tool the build has a tile for is added as that tile, so its connection is the tile's own.

   It opens on the route the page reads (`routeOf`), and writes the step's own only once that differs from what the build already
   says (`routeToStore`). The model is not a link: it is read beside the route. */

import * as Menu from "@radix-ui/react-dropdown-menu";
import { useState } from "react";

import type { CustomEntry } from "@/lib/build/customEntry";
import { connectionMarkOf, readRouteOf, routeOf, routeToStore, type RouteBuild } from "@/lib/build/route";
import { ROUTE_MAX, ROUTE_ROLES, refKey, toolRefOf, type RouteLink, type RouteRef, type RouteRole } from "@/lib/build/routeShape";
import type { Step } from "@/lib/build/graph";
import type { JobNumber } from "@/lib/tools/jobs";
import { toolFor } from "@/lib/tools/registry";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import { LAYER } from "./layers";
import { Block, BlockHead, Hint, IconSquare, PANEL_LIST, SegmentedField, TextLink } from "./modalRecipes";
import { menuItem, menuSurface, text } from "./refinedStyles";
import { ConnectionMark, MarkedName } from "./tileRecipes";
import { ToolPicker } from "./ToolPicker";
import { PICKER_JOBS } from "./toolPickerModel";

export const ROUTE_COPY = {
  label: "Route",
  add: "Add a link",
  role: "What the link is",
  roles: { harness: "Harness", tool: "Tool", host: "Host" } as Record<RouteRole, string>,
  pick: { harness: "Select a harness", tool: "Select a tool", host: "Select a host" } as Record<RouteRole, string>,
  menu: (name: string) => `Move or remove ${name}`,
  up: "Move up",
  down: "Move down",
  remove: "Remove",
  empty: "No harness or tool named",
} as const;

/** The jobs the picker ranks by for each kind of link. */
const JOBS_OF: Record<RouteRole, readonly JobNumber[]> = { harness: PICKER_JOBS.session, tool: PICKER_JOBS.addTool, host: PICKER_JOBS.routeHost };

const allSteps = (steps: readonly Step[]): Step[] => steps.flatMap((step) => [step, ...allSteps(step.children), ...allSteps(step.sentWith ?? [])]);

export interface RouteFieldProps {
  step: Step;
  build: RouteBuild;
  phone: boolean;
  /** The route to store on the step; null takes its own off, so it follows the build again. */
  onChange: (route: RouteLink[] | null) => void;
}

export function RouteField({ step, build, phone, onChange }: RouteFieldProps) {
  /** A link to a tile that has gone is left out, so every row has its place in the list. */
  const [links, setLinks] = useState<RouteLink[]>(() => (step.route ?? readRouteOf(step, build)).filter((link) => routeOf({ ...step, route: [link] }, build).length > 0));
  const [adding, setAdding] = useState<RouteRole | null>(null);

  const every = allSteps(build.steps);
  const tiles = every.filter((candidate) => candidate.kind === "tool" && candidate.tool);
  const inBuild = [...new Set([...build.groups.map((group) => group.tool), ...tiles.map((tile) => tile.tool)])].filter((name): name is string => Boolean(name));

  const write = (next: RouteLink[]) => {
    setLinks(next);
    onChange(routeToStore(next, step, build));
  };
  const move = (at: number, by: -1 | 1) => {
    const next = [...links];
    [next[at], next[at + by]] = [next[at + by], next[at]];
    write(next);
  };
  const add = (role: RouteRole, ref: RouteRef | null) => {
    setAdding(null);
    if (ref) write([...links, { role, ref }]);
  };
  /** A tool that has a tile here is that tile, unless the route names it already. */
  const tileFor = (name: string): string | null => {
    const id = toolFor(name)?.id;
    return tiles.find((tile) => (id ? toolFor(tile.tool)?.id === id : tile.tool?.toLowerCase() === name.trim().toLowerCase()) && !links.some((link) => link.ref === tile.id))?.id ?? null;
  };
  const picked = (role: RouteRole, name: string | null) => add(role, name ? ((role === "tool" ? tileFor(name) : null) ?? toolRefOf(name, role === "harness" ? "harness" : "tool")) : null);

  const rows = links.length > 0 ? routeOf({ ...step, route: links }, build) : [];

  return (
    <Block label={ROUTE_COPY.label} testId="route-field">
      <BlockHead label={ROUTE_COPY.label} />
      {rows.length > 0 ? (
        <ol aria-label={ROUTE_COPY.label} style={{ ...PANEL_LIST, listStyle: "none", margin: 0, padding: 0 }}>
          {rows.map((stop, at) => {
            const mark = connectionMarkOf(stop.connection);
            return (
              <li key={`${refKey(stop.ref)}-${at}`} data-testid="route-link" data-role={stop.role} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, minWidth: 0, ...text(textStep.meta, 400, t.text) }}>
                <MarkedName name={stop.name} after={<>{mark ? <ConnectionMark>{mark}</ConnectionMark> : null}<Hint>{ROUTE_COPY.roles[stop.role]}</Hint></>}>
                  {stop.name}
                </MarkedName>
                <Menu.Root>
                  <Menu.Trigger asChild>
                    <IconSquare glyph="more" label={ROUTE_COPY.menu(stop.name)} phone={phone} />
                  </Menu.Trigger>
                  <Menu.Portal>
                    <Menu.Content align="end" sideOffset={4} style={{ ...menuSurface(), zIndex: LAYER.floating }}>
                      <Menu.Item disabled={at === 0} onSelect={() => move(at, -1)} style={menuItem(at !== 0, phone)}>
                        {ROUTE_COPY.up}
                      </Menu.Item>
                      <Menu.Item disabled={at === rows.length - 1} onSelect={() => move(at, 1)} style={menuItem(at !== rows.length - 1, phone)}>
                        {ROUTE_COPY.down}
                      </Menu.Item>
                      <Menu.Item disabled={rows.length === 1} onSelect={() => write(links.filter((_, other) => other !== at))} style={menuItem(rows.length > 1, phone)}>
                        {ROUTE_COPY.remove}
                      </Menu.Item>
                    </Menu.Content>
                  </Menu.Portal>
                </Menu.Root>
              </li>
            );
          })}
        </ol>
      ) : (
        <Hint>{ROUTE_COPY.empty}</Hint>
      )}
      {adding ? (
        <div data-testid="route-add" style={PANEL_LIST}>
          <SegmentedField<RouteRole> label={ROUTE_COPY.role} phone={phone} items={ROUTE_ROLES.map((role) => ({ value: role, label: ROUTE_COPY.roles[role] }))} value={adding} onChange={setAdding} />
          <ToolPicker
            key={adding}
            label={ROUTE_COPY.pick[adding]}
            placeholder={ROUTE_COPY.pick[adding]}
            value={null}
            onChange={(name) => picked(adding, name)}
            onEntry={(entry: CustomEntry) => add(adding, entry)}
            inBuild={inBuild}
            phone={phone}
            jobs={JOBS_OF[adding]}
            field
          />
        </div>
      ) : links.length < ROUTE_MAX ? (
        <TextLink phone={phone} onClick={() => setAdding(links.some((link) => link.role === "harness") ? "tool" : "harness")}>
          {ROUTE_COPY.add}
        </TextLink>
      ) : null}
    </Block>
  );
}

export default RouteField;
