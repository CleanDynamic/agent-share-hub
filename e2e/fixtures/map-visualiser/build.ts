// MV-00: the inheritance tax desk calculator, as the Map visualiser draws it. Hypothetical data only.
// The build is BP's (`e2e/build-page/build.ts`), already in today's stored shape: the two datasets (nodes 4 and 5) are sent with
// Step 6 and the repository (node 8) with Step 9. This file adds only the Map's keys to its `making`, as
// `design/prompts/mv-series/source/build.ts.txt` has them, without `map_lines` (the MV README has no thicker lines).
// No Playwright import: the dev page reads this file too.
import { BUILD, ME, N, S, build as bpBuild, buildSessions, making as bpMaking, media, nodeTypes, nodes, postDoc } from "../../build-page/build";

export { BUILD, ME, N, S, buildSessions, media, nodeTypes, nodes, postDoc };

export const making = {
  ...bpMaking,
  /* Steps that happened at the same time share a number. */
  map_moments: { [N[1]]: 1, [N[4]]: 1, [N[2]]: 2, [N[6]]: 3, [N[9]]: 4, [N[11]]: 5, [N[12]]: 6, [N[13]]: 7, [N[15]]: 7, [N[17]]: 8, [N[20]]: 8, [N[19]]: 9, [N[22]]: 10, [N[23]]: 11, [N[24]]: 12, [N[25]]: 13 },
  map_with: { [N[5]]: N[4] },
  map_canvas: "#151A17",
  map_boxes: {
    [S.rules]: { fill: "green", align: "left", description: "Every rule an estate can meet in 2026/27, gathered with web search, each with its gov.uk page." },
    [S.data]: { fill: "none", align: "left", description: "240 made-up estates and 612 gifts in the shape of the desk's planning sheet, then checked against the rules." },
    [S.engine]: { fill: "green", description: "The engine as pure functions with every figure a named constant, checked against 40 estates worked by hand.", picture: "compare.jpg", layout: "picture" },
    [S.edges]: { fill: "none", description: "The estates a banker will meet at the edges of the taper." },
    [S.gifts]: { fill: "none", description: "Seven years of gifts with taper relief.", picture: "gifts.jpg", layout: "picture" },
    [S.artifact]: { fill: "green", description: "The calculator itself: an estate in, the bill and the April 2027 change out, saved to the client folder.", picture: "calculator.jpg", layout: "picture" },
    [S.chart]: { fill: "none", description: "A waterfall the client can read at a glance.", picture: "bill.jpg", layout: "picture" },
    [S.rollout]: { description: "Letters drafted by an agent, checked for compliance wording, then reviewed with the tax team.", align: "centre", fill: "green" },
  },
};

/** The build as its builder has it: a draft, as the source has it. */
export const build = { ...bpBuild, making };
/** The build as a reader finds it: published. */
export const posted = { ...build, status: "published", published_at: "2026-12-02T10:00:00Z" };
