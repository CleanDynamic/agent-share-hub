// CS-01 Part 3: a strip of steps (a feed card's build, the post page's steps) and an attached step are drawn by the
// composer's tile: `StepTile` with `variant="strip"` (the strip) or `variant="map"` (an attached step), the key text on the
// notepad layer, never a second markup.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { cardAttachment, cardSteps, tilesOf } from "@/components/post/postCardModel";
import { AttachmentView } from "@/components/post/PostCard";
import type { CardNode, CardWork } from "@/lib/openbuilds/cardWork";
import type { PostAttachment } from "@/lib/openbuilds/types";

import { StepStripTiles } from "./StepStripTiles";

vi.mock("@/lib/build/media", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/build/media")>()), getMediaById: vi.fn(() => Promise.resolve(null)) }));

afterEach(cleanup);

const row = (id: string, position: number, over: Partial<CardNode> = {}): CardNode => ({ id, build_id: "b1", parent_id: null, type: "prompt", title: null, position, is_gap: false, tested: null, setup: null, step: null, text: null, session: null, ...over });

const NODES: CardNode[] = [
  row("n1", 1, { title: "Brief", text: "Write a one-page brand brief for a bakery." }),
  row("n2", 2, { title: "Homepage", text: "Build the homepage from this copy and this palette." }),
  row("n3", 3, { title: "Deploy", text: "Deploy it to Vercel and give me the link." }),
];

const draw = (node: JSX.Element) => render(<MemoryRouter>{node}</MemoryRouter>);

describe("the strip tile (CS-01)", () => {
  it("reads the card's nodes as the composer's steps", () => {
    const steps = cardSteps(NODES);
    expect([...steps.keys()]).toEqual(["n1", "n2", "n3"]);
    expect(steps.get("n2")?.text).toBe("Build the homepage from this copy and this palette.");
    const { tiles } = tilesOf(NODES, "n3");
    expect(tiles.map((tile) => [tile.number, tile.step?.id, tile.open])).toEqual([
      ["Step 1", "n1", false],
      ["Step 2", "n2", false],
      ["Step 3", "n3", true],
    ]);
  });

  it("draws each closed step with StepTile, its key text on the notepad layer cut at one line", () => {
    const { tiles } = tilesOf(NODES, "n3");
    draw(<StepStripTiles tiles={tiles} openLabel="Still open" />);
    const cards = screen.getAllByTestId("step-card");
    expect(cards).toHaveLength(2);
    const second = cards[1];
    expect(within(second).getByTestId("number-badge").textContent).toBe("2");
    const layer = within(second).getByTestId("key-text");
    expect(layer.textContent).toBe("Build the homepage from this copy and this palette.");
    expect(layer).toHaveAttribute("data-one-line");
    // The open step stays a dashed slot.
    expect((document.querySelector('[data-ui="dashed-slot"]') as HTMLElement).textContent).toBe("Step 3 · PromptStill open");
  });

  it("is not a focus stop of its own and has no menu: the strip's button holds focus", () => {
    const onPick = vi.fn();
    const { tiles } = tilesOf(NODES, null);
    draw(<StepStripTiles tiles={tiles} onPick={onPick} />);
    const button = screen.getByRole("button", { name: "Step 2 · Prompt, Homepage" });
    const card = within(button).getByTestId("step-card");
    expect(card).not.toHaveAttribute("tabindex");
    expect(within(card).queryByRole("button", { name: /options/ })).toBeNull();
    fireEvent.click(button);
    expect(onPick).toHaveBeenCalledWith("n2");
  });

  it("draws an attached step with the map's tile, numbered by its place in the build", () => {
    const work: CardWork = { builds: new Map(), nodes: new Map([["b1", NODES]]) };
    const attachment = { kind: "step", position: 0, buildId: "b1", nodeId: "n2", sessionKey: null, partKey: null, snapshot: null, mediaPath: null, mediaKind: null } as unknown as PostAttachment;
    const card = cardAttachment({ id: "p1", stillOpen: false, aboutNodeId: null }, attachment, work, new Map());
    expect(card?.kind).toBe("step");
    draw(<AttachmentView attachment={card as NonNullable<typeof card>} />);
    const tile = screen.getByRole("group", { name: "Prompt 2: Homepage" });
    expect(within(tile).getByTestId("key-text").textContent).toBe("Build the homepage from this copy and this palette.");
  });
});
