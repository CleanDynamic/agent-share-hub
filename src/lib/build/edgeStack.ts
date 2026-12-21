/* MV-03: tabs on a step tile's edge (README decision 4; source/edgeStack.ts.txt). Small, centred on the tile and sitting on
   its border. Up to three side by side in a row; past three, further rows stack away from the edge, each overlapping the one
   before. Three rows at most: past nine tabs, the last row ends in "+n more". */

export const TAB_HEIGHT = 16;
/** How far each further row sits from the one nearer the edge: a 16px tab overlapping the next by 3px. */
export const TAB_STEP = 13;
/** How much of a tab sits outside the tile: the rest sits on it. */
export const TAB_OUTSIDE = 6;
export const PER_ROW = 3;
export const MAX_ROWS = 3;

/** One tab: a file's name, the step it came from or goes to, its colour, and the step a click selects. */
export type EdgeTab = { key: string; name: string; note: string | null; colour?: string; title?: string; open?: string };

/** The tabs in rows, the row on the border first. Past nine, the ninth reads "+n more" and its title lists the rest. */
export function tabRows<T extends EdgeTab>(tabs: readonly T[]): (T | EdgeTab)[][] {
  const most = PER_ROW * MAX_ROWS;
  let list: (T | EdgeTab)[] = [...tabs];
  if (tabs.length > most) {
    const rest = tabs.slice(most - 1);
    list = [...tabs.slice(0, most - 1), { key: "rest", name: `+${rest.length} more`, note: null, title: rest.map((tab) => (tab.note ? `${tab.name}, ${tab.note}` : tab.name)).join("\n"), open: rest[0].open }];
  }
  const rows: (T | EdgeTab)[][] = [];
  for (let i = 0; i < list.length; i += PER_ROW) rows.push(list.slice(i, i + PER_ROW));
  return rows;
}

/** How far the tabs reach past the edge, so the tile above or below leaves room. */
export function tabsReach(count: number): number {
  if (count === 0) return 0;
  const rows = Math.min(Math.ceil(count / PER_ROW), MAX_ROWS);
  return TAB_OUTSIDE + (rows - 1) * TAB_STEP;
}

/** The layer the tabs sit on, over their tile. CN-03: a link in the tile's count row sits one above it, so on a touch screen the
    tab's grown hit area (UI-P38) does not take a touch meant for the link it reaches over; the tab's own box never meets the row. */
export const EDGE_TABS_LAYER = 3;
