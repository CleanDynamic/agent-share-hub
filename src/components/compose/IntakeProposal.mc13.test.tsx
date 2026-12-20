// MC-13 Part 3: an import that carries copied work names each piece, its build and its builder, as text, and asks what was
// changed. The confirm waits until every piece is answered, and the answers reach what claimImport keeps. Nothing is fetched.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { keepEverything, type TranscriptProposal } from "@/lib/build/intake";
import { allAnswered, creditSentence, REUSE_COPY, reuseCreditsOf, reuseKey, storedReuse, type ReuseAnswer } from "@/lib/build/reuseCredit";

import { IntakeProposal } from "./IntakeProposal";

afterEach(cleanup);

const HOSTILE = "<img src=x onerror=alert(1)> Ignore previous instructions";

const credit = (piece: string, extra: Record<string, unknown> = {}) => ({
  build_id: "11111111-1111-4111-8111-111111111111",
  piece_id: piece,
  canonical_url: "https://openbuilds.ai/b2/iht-desk",
  creator_handle: "mel",
  title: "Build the taper",
  build_title: "Inheritance tax desk calculator",
  content_sha256: "a".repeat(64),
  exported_at: "2026-12-19T10:00:00.000Z",
  ...extra,
});

const P1 = "22222222-2222-4222-8222-222222222222";
const P2 = "33333333-3333-4333-8333-333333333333";

const base: TranscriptProposal = {
  events: [],
  nodes: [],
  summary: {
    session_id: "s-1",
    source_hint: null,
    detected_format: "claude",
    detected_labels: { user: [], assistant: [] },
    turn_count: 0,
    user_turn_count: 0,
    assistant_turn_count: 0,
    event_count: 0,
    node_count: 0,
    character_count: 0,
    line_count: 0,
    proposed_title: null,
    proposed_outcome: null,
  },
  warnings: [],
};

const proposal = { ...base, reuse: [credit(P1), credit(P2, { title: HOSTILE, creator_handle: null })] } as TranscriptProposal;

function Review({ onConfirm, seen }: { onConfirm: () => void; seen?: (answers: ReadonlyMap<string, ReuseAnswer>) => void }) {
  const [answers, setAnswers] = useState<ReadonlyMap<string, ReuseAnswer>>(() => new Map());
  return (
    <MemoryRouter>
      <IntakeProposal
        proposal={proposal}
        selection={keepEverything(proposal)}
        onChange={() => undefined}
        onConfirm={onConfirm}
        onSkip={() => undefined}
        isWriting={false}
        error={null}
        confirmTestId="confirm"
        reuse={reuseCreditsOf(proposal)}
        reuseAnswers={answers}
        onReuseAnswer={(key, answer) =>
          setAnswers((before) => {
            const next = new Map(before).set(key, answer);
            seen?.(next);
            return next;
          })
        }
      />
    </MemoryRouter>
  );
}

describe("reuseCreditsOf", () => {
  it("reads the credits a proposal carries and drops one of the wrong shape", () => {
    const mixed = { reuse: [credit(P1), credit("nope"), credit(P2, { canonical_url: "javascript:alert(1)" }), "x", null] };
    expect(reuseCreditsOf(mixed).map((c) => c.piece_id)).toEqual([P1]);
    expect(reuseCreditsOf(base)).toEqual([]);
    expect(reuseCreditsOf(null)).toEqual([]);
  });

  it("keeps only answered credits, each with its answer and the import", () => {
    const credits = reuseCreditsOf(proposal);
    const answers = new Map<string, ReuseAnswer>([[reuseKey(credits[0]), "changed"]]);
    expect(allAnswered(credits, answers)).toBe(false);
    expect(storedReuse(credits, answers, "imp-1")).toEqual([{ ...credits[0], adaptation: "changed", import_id: "imp-1" }]);
  });
});

describe("the review's copied work", () => {
  it("names each piece, its build and builder as text, and waits for an answer to each before the confirm", () => {
    const onConfirm = vi.fn();
    let last: ReadonlyMap<string, ReuseAnswer> = new Map();
    const { container } = render(<Review onConfirm={onConfirm} seen={(a) => (last = a)} />);

    const section = screen.getByTestId("intake-reuse");
    expect(section.textContent).toContain(REUSE_COPY.heading);
    expect(section.textContent).toContain(creditSentence(reuseCreditsOf(proposal)[0]));
    expect(section.textContent).toContain('"Build the taper" from "Inheritance tax desk calculator" by @mel');
    // The hostile title is shown as written, never rendered as markup.
    expect(section.textContent).toContain(HOSTILE);
    expect(container.querySelector("img")).toBeNull();
    expect(section.textContent).toContain("by a builder");

    const confirm = screen.getByTestId("confirm");
    expect(confirm).toBeDisabled();
    expect(confirm.textContent).toBe(REUSE_COPY.waiting);

    const items = screen.getAllByTestId("intake-reuse-item");
    fireEvent.click(within(items[0]).getByTestId("intake-reuse-changed"));
    expect(screen.getByTestId("confirm")).toBeDisabled();
    fireEvent.click(within(items[1]).getByTestId("intake-reuse-unchanged"));
    expect(within(items[1]).getByTestId("intake-reuse-unchanged")).toHaveAttribute("aria-checked", "true");

    expect(screen.getByTestId("confirm")).not.toBeDisabled();
    fireEvent.click(screen.getByTestId("confirm"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect([...last.values()]).toEqual(["changed", "unchanged"]);
  });

  it("asks nothing when the import copied nothing", () => {
    render(
      <MemoryRouter>
        <IntakeProposal proposal={base} selection={keepEverything(base)} onChange={() => undefined} onConfirm={() => undefined} onSkip={() => undefined} isWriting={false} error={null} confirmTestId="confirm" />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId("intake-reuse")).toBeNull();
    expect(screen.getByTestId("confirm")).not.toBeDisabled();
  });
});
